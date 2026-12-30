/**
 * Custom Deck Builder + .ydk Import / Export for YGO Synchro Era.
 * Uses the worker's embedded 4,770-card database (741 fully scripted / playable cards).
 */

const STORAGE_KEY = 'ygo_synchro_custom_decks_v1';

const TYPE_MONSTER = 1;
const TYPE_SPELL = 2;
const TYPE_TRAP = 4;
const TYPE_EXTRA = 8192 | 64; // Synchro | Fusion

function loadSavedDecks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveCustomDecksToStorage(map) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

function cardImgUrl(code) {
  return `https://cdn.233.momobako.com/ygopro/pics/${code}.jpg`;
}

function cardTypeLabel(c) {
  if (!c) return '';
  if (c.type & 8192) return `同调 ★${c.level} ATK ${c.atk}`;
  if (c.type & 64) return `融合 ★${c.level} ATK ${c.atk}`;
  if (c.type & TYPE_MONSTER) {
    const tuner = c.type & 4096 ? '调整 ' : '';
    return `${tuner}★${c.level} ATK ${c.atk}/DEF ${c.def}`;
  }
  if (c.type & TYPE_SPELL) return '魔法卡';
  if (c.type & TYPE_TRAP) return '陷阱卡';
  return '';
}

export function initDeckBuilder() {
  const overlay = document.getElementById('deckbuilder-overlay');
  if (!overlay) return;

  let pool = [];
  let poolMap = new Map();
  let savedDecks = loadSavedDecks();

  // Current editing deck
  let editingId = null;
  let editingName = '我的自定义卡组';
  let mainCards = [];
  let extraCards = [];

  // Sync saved custom decks into core bridge immediately when ready
  function syncToBridge() {
    window.YgoBridge?.setCustomDecks?.(savedDecks);
  }

  async function ensurePool() {
    if (pool.length) return;
    const raw = await window.YgoBridge.requestCardPool();
    // Sort scripted cards first, then by ATK desc
    pool = [...raw].sort((a, b) => {
      if (a.hasScript !== b.hasScript) return a.hasScript ? -1 : 1;
      if (a.playable !== b.playable) return a.playable ? -1 : 1;
      return (b.atk || 0) - (a.atk || 0);
    });
    poolMap = new Map(pool.map((c) => [c.id, c]));
  }

  function countCode(code) {
    let n = 0;
    for (const c of mainCards) if (c === code) n++;
    for (const c of extraCards) if (c === code) n++;
    return n;
  }

  function addCard(code) {
    const info = poolMap.get(code);
    if (!info) return;
    if (countCode(code) >= 3) {
      window.YgoBridge.toast('同名卡最多投入 3 张');
      return;
    }
    if (info.isExtra) {
      if (extraCards.length >= 15) {
        window.YgoBridge.toast('额外卡组最多 15 张');
        return;
      }
      extraCards.push(code);
    } else {
      if (mainCards.length >= 60) {
        window.YgoBridge.toast('主卡组最多 60 张');
        return;
      }
      mainCards.push(code);
    }
    renderDeckZones();
  }

  function removeCard(code, isExtra) {
    const arr = isExtra ? extraCards : mainCards;
    const idx = arr.lastIndexOf(code);
    if (idx >= 0) arr.splice(idx, 1);
    renderDeckZones();
  }

  function showPreview(code) {
    const box = document.getElementById('db-preview');
    const c = poolMap.get(code);
    if (!box || !c) return;
    box.innerHTML = `<strong>${c.name}</strong> <span style="color:#ffc21c">(${cardTypeLabel(c)})</span> ${
      c.hasScript ? '<span class="tag-s">效果实装</span>' : c.playable ? '<span class="tag-s">通常怪兽</span>' : '<span style="color:#f87171">[未内嵌脚本]</span>'
    }<br>${(c.desc || '无效果文本').replace(/\n/g, ' ')}`;
  }

  function groupCards(arr) {
    const map = new Map();
    for (const code of arr) map.set(code, (map.get(code) || 0) + 1);
    return [...map.entries()];
  }

  function renderDeckZones() {
    document.getElementById('db-main-count').textContent = `${mainCards.length} / 40~60`;
    document.getElementById('db-extra-count').textContent = `${extraCards.length} / 0~15`;

    const renderGrid = (elId, arr, isExtra) => {
      const el = document.getElementById(elId);
      el.innerHTML = '';
      for (const [code, cnt] of groupCards(arr)) {
        const c = poolMap.get(code);
        const div = document.createElement('div');
        div.className = 'bcard';
        div.title = `${c?.name || code}（点击移除 1 张）`;
        div.innerHTML = `
          <img src="${cardImgUrl(code)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='https://images.ygoprodeck.com/images/cards_small/${code}.jpg'">
          <span class="bc-cnt">×${cnt}</span>
          <span class="bc-name">${c?.name || '#' + code}</span>
        `;
        div.onmouseenter = () => showPreview(code);
        div.onclick = () => removeCard(code, isExtra);
        el.appendChild(div);
      }
    };

    renderGrid('db-main-grid', mainCards, false);
    renderGrid('db-extra-grid', extraCards, true);
  }

  function renderPoolList() {
    const q = (document.getElementById('db-search').value || '').trim().toLowerCase();
    const typeFilter = document.getElementById('db-type-filter').value;
    const onlyPlayable = document.getElementById('db-only-playable').checked;

    const listEl = document.getElementById('db-pool-list');
    const filtered = pool.filter((c) => {
      if (onlyPlayable && !c.playable) return false;
      if (typeFilter === 'scripted' && !c.hasScript) return false;
      if (typeFilter === 'monster' && (!(c.type & TYPE_MONSTER) || c.isExtra)) return false;
      if (typeFilter === 'extra' && !c.isExtra) return false;
      if (typeFilter === 'spell' && !(c.type & TYPE_SPELL)) return false;
      if (typeFilter === 'trap' && !(c.type & TYPE_TRAP)) return false;
      if (q) {
        const hay = `${c.name} ${c.desc || ''} ${c.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    document.getElementById('db-pool-stat').textContent = `匹配 ${filtered.length} 张（点击加入卡组）`;
    listEl.innerHTML = '';

    const frag = document.createDocumentFragment();
    for (const c of filtered.slice(0, 120)) {
      const row = document.createElement('div');
      row.className = 'pool-row';
      row.innerHTML = `
        <img src="${cardImgUrl(c.id)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='https://images.ygoprodeck.com/images/cards_small/${c.id}.jpg'">
        <div class="pool-row-info">
          <div class="pool-row-name">
            <span>${c.name}</span>
            ${c.isExtra ? '<span class="tag-s tag-extra">额外</span>' : ''}
            ${c.hasScript ? '<span class="tag-s">实装特效</span>' : ''}
          </div>
          <div class="pool-row-meta">${cardTypeLabel(c)}</div>
        </div>
        <button type="button" style="min-height:34px;padding:4px 10px;font-size:13px;">＋ 加入</button>
      `;
      row.onmouseenter = () => showPreview(c.id);
      row.onclick = () => addCard(c.id);
      frag.appendChild(row);
    }
    listEl.appendChild(frag);
  }

  function renderDeckSelectorDropdown() {
    const sel = document.getElementById('db-load-select');
    const allDecks = window.YgoBridge.getDecks();
    sel.innerHTML = '<option value="">-- 从现有卡组载入模板 --</option>';
    for (const [id, d] of Object.entries(allDecks)) {
      const opt = document.createElement('option');
      opt.value = id;
      const prefix = savedDecks[id] ? '★ [自定义] ' : '[预设] ';
      opt.textContent = `${prefix}${d.name} (${d.main.length}/${d.extra.length})`;
      sel.appendChild(opt);
    }
  }

  function saveCurrentDeck(andPlay = false) {
    const nameInput = document.getElementById('db-deck-name');
    editingName = (nameInput.value || '').trim() || '我的同调卡组';
    if (mainCards.length < 40 || mainCards.length > 60) {
      window.YgoBridge.toast(`主卡组需要 40~60 张（当前 ${mainCards.length} 张）`);
      return;
    }
    const id = editingId || `custom_${Date.now()}`;
    editingId = id;
    savedDecks[id] = {
      name: editingName,
      main: [...mainCards],
      extra: [...extraCards],
      main_names: mainCards.map((c) => poolMap.get(c)?.name || `#${c}`),
      extra_names: extraCards.map((c) => poolMap.get(c)?.name || `#${c}`),
    };
    saveCustomDecksToStorage(savedDecks);
    syncToBridge();
    renderDeckSelectorDropdown();
    window.YgoBridge.selectDecks(id, null);
    window.YgoBridge.toast(`已保存自定义卡组「${editingName}」`);
    if (andPlay) {
      overlay.classList.remove('show');
      window.YgoBridge.startDuel({ playerDeck: savedDecks[id] });
    }
  }

  function exportYdk() {
    const lines = [
      '#created by ExamBlitz/YGO-Synchro',
      '#main',
      ...mainCards.map(String),
      '#extra',
      ...extraCards.map(String),
      '!side',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(document.getElementById('db-deck-name').value || 'my-deck').replace(/[\\/:*?"<>|]/g, '_')}.ydk`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    window.YgoBridge.toast('已导出 .ydk 卡组文件');
  }

  function parseYdk(text, filename) {
    let section = 'main';
    const nextMain = [];
    const nextExtra = [];
    let skipped = 0;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('#main')) { section = 'main'; continue; }
      if (line.startsWith('#extra')) { section = 'extra'; continue; }
      if (line.startsWith('!side')) { section = 'side'; continue; }
      if (line.startsWith('#')) continue;
      const code = parseInt(line, 10);
      if (!code || section === 'side') continue;
      const info = poolMap.get(code);
      if (!info) { skipped++; continue; }
      if (section === 'extra' || info.isExtra) {
        if (nextExtra.length < 15) nextExtra.push(code);
      } else {
        if (nextMain.length < 60) nextMain.push(code);
      }
    }
    mainCards = nextMain;
    extraCards = nextExtra;
    editingId = null;
    editingName = filename.replace(/\.ydk$/i, '') || '导入卡组';
    document.getElementById('db-deck-name').value = editingName;
    renderDeckZones();
    window.YgoBridge.toast(
      `已导入主卡组 ${mainCards.length} 张、额外 ${extraCards.length} 张` + (skipped ? `（跳过 ${skipped} 张非同调时代卡）` : '')
    );
  }

  async function openBuilder() {
    overlay.classList.add('show');
    window.YgoBridge.closeDeckSelect?.();
    await ensurePool();
    renderDeckSelectorDropdown();
    if (mainCards.length === 0) {
      const all = window.YgoBridge.getDecks();
      const first = all.yusei || Object.values(all)[0];
      if (first) {
        mainCards = [...first.main];
        extraCards = [...first.extra];
        editingName = `${first.name} · 改`;
        document.getElementById('db-deck-name').value = editingName;
      }
    }
    renderDeckZones();
    renderPoolList();
  }

  // Bind UI events
  document.getElementById('builder-btn')?.addEventListener('click', openBuilder);
  document.getElementById('db-close')?.addEventListener('click', () => overlay.classList.remove('show'));
  document.getElementById('db-save')?.addEventListener('click', () => saveCurrentDeck(false));
  document.getElementById('db-save-play')?.addEventListener('click', () => saveCurrentDeck(true));
  document.getElementById('db-export-ydk')?.addEventListener('click', exportYdk);

  document.getElementById('db-clear')?.addEventListener('click', () => {
    mainCards = [];
    extraCards = [];
    editingId = null;
    renderDeckZones();
  });

  document.getElementById('db-delete')?.addEventListener('click', () => {
    if (!editingId || !savedDecks[editingId]) {
      window.YgoBridge.toast('只能删除已保存的自定义卡组');
      return;
    }
    if (!confirm(`确定删除自定义卡组「${savedDecks[editingId].name}」吗？`)) return;
    delete savedDecks[editingId];
    saveCustomDecksToStorage(savedDecks);
    editingId = null;
    syncToBridge();
    renderDeckSelectorDropdown();
    window.YgoBridge.toast('已删除自定义卡组');
  });

  const ydkInput = document.getElementById('db-ydk-file');
  document.getElementById('db-import-ydk')?.addEventListener('click', () => ydkInput.click());
  ydkInput?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    await ensurePool();
    parseYdk(await f.text(), f.name);
    ydkInput.value = '';
  });

  document.getElementById('db-load-select')?.addEventListener('change', (e) => {
    const id = e.target.value;
    if (!id) return;
    const d = window.YgoBridge.getDecks()[id];
    if (!d) return;
    editingId = savedDecks[id] ? id : null;
    editingName = savedDecks[id] ? d.name : `${d.name} · 改`;
    document.getElementById('db-deck-name').value = editingName;
    mainCards = [...d.main];
    extraCards = [...d.extra];
    renderDeckZones();
  });

  document.getElementById('db-search')?.addEventListener('input', renderPoolList);
  document.getElementById('db-type-filter')?.addEventListener('change', renderPoolList);
  document.getElementById('db-only-playable')?.addEventListener('change', renderPoolList);

  return { syncToBridge, openBuilder };
}
