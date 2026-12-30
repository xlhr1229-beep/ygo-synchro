import { YgoAudio, BGM_PLAYLIST } from './audio.js';
import { initPvpSystem, openPvpLobby, disconnectPvp } from './pvp.js';
import { playAceCutIn, ACE_CUTINS } from './cutin.js';
import { initDeckBuilder } from './deckbuilder.js';
import { DUEL_THEMES, loadTheme, applyTheme } from './themes.js';
import {
  DUEL_CHARACTERS,
  DUEL_EMOTES,
  loadSelectedCharacter,
  saveSelectedCharacter,
  getCharacterById,
  getNpcCharacterForDeck,
  renderPortraitImgHtml,
  showEmoteBubble,
} from './characters.js';
import {
  initAmbientParticles,
  setAmbientTheme,
  isAmbientEnabled,
  setAmbientEnabled,
  playSummonVFX,
  playAttackImpactVFX,
  pushChainLink,
  solveChainLink,
  negateChainLink,
  clearChainLinks,
} from './vfx.js';

/**
 * V4 Unified Controller:
 * - Fullscreen Main Menu + Local Duelist Career Stats + Return-to-Menu anytime
 * - 4 HD Illustrated 2.5D Arena Boards with Theme Ambient Particles
 * - 6 Classic Anime Duelist Portraits + Emote Bubbles (PvP-ready event hook)
 * - Studio Stereo SFX + 4-Track Battle BGM with independent volume sliders
 * - 120FPS Canvas Optical Particle VFX + Iconic Chain Link Energy Lines + Turn Slash Banner + Ace Cut-in
 */

const CAREER_STORAGE_KEY = 'ygo_synchro_career_v1';
let deckBuilder = null;
let selectedCharId = loadSelectedCharacter();
let currentThemeId = applyTheme(loadTheme());
let lastDuelMeta = { playerName: '', npcName: '', npcDeckId: 'blackwing' };
let turnBannerTimer = 0;

function loadCareerStats() {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      return {
        wins: Number(s.wins) || 0,
        losses: Number(s.losses) || 0,
        draws: Number(s.draws) || 0,
        streak: Number(s.streak) || 0,
        bestStreak: Number(s.bestStreak) || 0,
      };
    }
  } catch {}
  return { wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0 };
}

function recordCareerResult(winner) {
  const st = loadCareerStats();
  if (winner === 0) {
    st.wins += 1;
    st.streak += 1;
    if (st.streak > st.bestStreak) st.bestStreak = st.streak;
  } else if (winner === 1) {
    st.losses += 1;
    st.streak = 0;
  } else {
    st.draws += 1;
  }
  try {
    localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(st));
  } catch {}
  return st;
}

function renderCareerPillsHtml(st) {
  const total = st.wins + st.losses + st.draws;
  if (total === 0) {
    return `<span class="career-pill">🆕 决斗新星 · 等待首战</span>`;
  }
  const winRate = Math.round((st.wins / total) * 100);
  const pills = [
    `<span class="career-pill gold">🏆 胜率 ${winRate}%</span>`,
    `<span class="career-pill">⚔ ${st.wins}胜 ${st.losses}负${st.draws ? ` ${st.draws}平` : ''}</span>`,
  ];
  if (st.streak >= 2) {
    pills.push(`<span class="career-pill hot">🔥 ${st.streak} 连胜</span>`);
  } else if (st.bestStreak >= 2) {
    pills.push(`<span class="career-pill">⭐ 最高 ${st.bestStreak} 连胜</span>`);
  }
  return pills.join('');
}

function syncQuickChainPill() {
  const pill = document.getElementById('md-chain-pill');
  if (!pill) return;
  const mode = window.YgoBridge?.getChainMode?.() || 'auto';
  pill.className = mode === 'on' ? 'mode-on' : mode === 'off' ? 'mode-off' : '';
  pill.textContent = mode === 'on' ? '⚡ ON 全提示' : mode === 'off' ? '⚡ OFF 关闭' : '⚡ AUTO 自动';
}

function playTurnSlashBanner(show) {
  const el = document.getElementById('turn-banner');
  if (!el) return;
  const isOpp = show.controller === 1;
  document.body.classList.toggle('my-turn', !isOpp);
  document.body.classList.toggle('opp-turn', isOpp);
  const enTitle = isOpp ? 'OPPONENT TURN' : 'YOUR TURN';
  const subText = show.text || (isOpp ? '对手的回合' : '你的回合');
  el.className = isOpp ? 'opp' : 'mine';
  el.innerHTML = `
    <div class="tb-band">
      <div class="tb-inner">
        <div class="tb-en">${enTitle}</div>
        <div class="tb-sub">${subText}</div>
      </div>
    </div>
  `;
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(turnBannerTimer);
  turnBannerTimer = setTimeout(() => el.classList.remove('show'), 1080);
}

export function sendPlayerEmote(emoteId) {
  showEmoteBubble(0, emoteId);
  YgoAudio.playSfx('click', 1.08);
  document.getElementById('emote-picker')?.classList.remove('show');

  if (window.YgoNet?.isActive?.()) {
    window.YgoNet.sendEmote(emoteId);
  } else if (Math.random() < 0.72) {
    const npcChar = getNpcCharacterForDeck(lastDuelMeta.npcDeckId);
    const reply = npcChar.npcReplies[Math.floor(Math.random() * npcChar.npcReplies.length)];
    setTimeout(() => showEmoteBubble(1, reply), 900 + Math.random() * 500);
  }
}

function updateMainMenuUI() {
  const ch = getCharacterById(selectedCharId);
  const decks = window.YgoBridge?.getDecks?.() || {};
  const ids = window.YgoBridge?.getSelectedDeckIds?.() || { player: 'yusei', npc: 'blackwing' };
  const pDeck = decks[ids.player]?.name || '游星同调';
  const nDeck = decks[ids.npc]?.name || '黑羽同调';
  const themeName = DUEL_THEMES.find((t) => t.id === currentThemeId)?.name || '星尘赛博';

  const avatarHost = document.getElementById('mm-profile-avatar');
  if (avatarHost) {
    avatarHost.style.background = ch.bg;
    avatarHost.style.borderColor = ch.accent;
    avatarHost.innerHTML = renderPortraitImgHtml(ch);
  }
  const heroHost = document.getElementById('mm-hero-portrait-wrap');
  if (heroHost) {
    heroHost.innerHTML = renderPortraitImgHtml(ch, 'mm-hero-portrait');
  }
  const nameEl = document.getElementById('mm-profile-name');
  if (nameEl) nameEl.textContent = `${ch.name} · ${ch.title}`;
  const subEl = document.getElementById('mm-profile-sub');
  if (subEl) subEl.textContent = `卡组：${pDeck}  VS  ${nDeck} ｜ 场地：${themeName}`;
  const careerEl = document.getElementById('mm-career-row');
  if (careerEl) careerEl.innerHTML = renderCareerPillsHtml(loadCareerStats());
}

export function openMainMenu() {
  YgoAudio.pauseBgm();
  clearChainLinks();
  disconnectPvp(false);
  document.body.classList.remove('low-lp-danger', 'my-turn', 'opp-turn');
  document.getElementById('result-overlay')?.classList.remove('show');
  document.getElementById('v2-settings-overlay')?.classList.remove('show');
  document.getElementById('emote-picker')?.classList.remove('show');
  window.YgoBridge?.closeDeckSelect?.();
  updateMainMenuUI();
  document.getElementById('main-menu-overlay')?.classList.add('show');
}

export function closeMainMenu() {
  document.getElementById('main-menu-overlay')?.classList.remove('show');
}

function mountAvatarInInfoBar(playerIdx, barEl) {
  if (!barEl) return;
  const pvpOppCharId = playerIdx === 1 ? window.YgoNet?.getOppCharacterId?.() : null;
  const char =
    playerIdx === 0
      ? getCharacterById(selectedCharId)
      : pvpOppCharId
        ? getCharacterById(pvpOppCharId)
        : getNpcCharacterForDeck(lastDuelMeta.npcDeckId);

  let avatar = barEl.querySelector('.duelist-avatar');
  if (!avatar) {
    avatar = document.createElement('div');
    avatar.className = 'duelist-avatar';
    barEl.prepend(avatar);
  }
  avatar.style.background = char.bg;
  avatar.style.borderColor = char.accent;
  avatar.title = `${char.name} · ${char.title}`;
  avatar.innerHTML = renderPortraitImgHtml(char);

  if (playerIdx === 0 && !barEl.querySelector('.emote-trigger-btn')) {
    const btn = document.createElement('button');
    btn.className = 'emote-trigger-btn';
    btn.type = 'button';
    btn.textContent = '😊 表情';
    btn.title = '发送决斗互动表情气泡';
    btn.onclick = (e) => {
      e.stopPropagation();
      YgoAudio.playSfx('click');
      document.getElementById('emote-picker')?.classList.toggle('show');
    };
    barEl.appendChild(btn);
  }
}

function renderCharacterPickerInDeckSelect() {
  const host = document.getElementById('char-picker-grid');
  if (!host) return;
  host.innerHTML = '';
  for (const ch of DUEL_CHARACTERS) {
    const card = document.createElement('div');
    card.className = 'char-card' + (ch.id === selectedCharId ? ' sel' : '');
    card.innerHTML = `
      <div class="char-card-icon" style="background:${ch.bg};border-color:${ch.accent}">${renderPortraitImgHtml(ch)}</div>
      <div>
        <div class="char-card-name">${ch.name}</div>
        <div class="char-card-sub">${ch.title}</div>
      </div>
    `;
    card.onclick = () => {
      selectedCharId = ch.id;
      saveSelectedCharacter(ch.id);
      YgoAudio.playSfx('click', 1.05);
      renderCharacterPickerInDeckSelect();
      updateMainMenuUI();
      const myBar = document.getElementById('my-info');
      if (myBar && myBar.children.length) mountAvatarInInfoBar(0, myBar);
    };
    host.appendChild(card);
  }
}

function initEmotePicker() {
  const picker = document.getElementById('emote-picker');
  if (!picker) return;
  picker.innerHTML = '';
  for (const em of DUEL_EMOTES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = `${em.icon} ${em.text}`;
    btn.onclick = () => sendPlayerEmote(em.id);
    picker.appendChild(btn);
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#emote-picker') && !e.target.closest('.emote-trigger-btn')) {
      picker.classList.remove('show');
    }
  });
}

function renderSettingsModal() {
  const body = document.getElementById('v2-settings-body');
  if (!body) return;
  const prefs = YgoAudio.prefs;
  const speedIdx = window.YgoBridge?.getSpeedIndex?.() ?? 1;
  const chainMode = window.YgoBridge?.getChainMode?.() ?? 'auto';
  const rotated = window.YgoBridge?.isRotated?.() ?? false;

  const bgmPct = Math.round((prefs.bgmMuted ? 0 : prefs.bgmVol) * 100);
  const sfxPct = Math.round((prefs.sfxMuted ? 0 : prefs.sfxVol) * 100);

  const boardImgMap = {
    synchro: (window.__INLINE_ASSETS__?.['./assets/boards/board-synchro.jpg']) || './assets/boards/board-synchro.jpg',
    forest: (window.__INLINE_ASSETS__?.['./assets/boards/board-forest.jpg']) || './assets/boards/board-forest.jpg',
    dark: (window.__INLINE_ASSETS__?.['./assets/boards/board-dark.jpg']) || './assets/boards/board-dark.jpg',
    crimson: (window.__INLINE_ASSETS__?.['./assets/boards/board-crimson.jpg']) || './assets/boards/board-crimson.jpg',
  };
  const curTrack = YgoAudio.getCurrentTrack();

  body.innerHTML = `
    <div class="v2-set-group">
      <div class="v2-set-label">🎵 音乐与音效（4 首战斗 BGM 自动轮换播放）</div>
      <div class="vol-row">
        <span class="vname">当前曲目</span>
        <span style="flex:1;font-size:13px;font-weight:800;color:#e0f2fe;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">♪ ${YgoAudio.trackIndex + 1}/${BGM_PLAYLIST.length} · ${curTrack.name}</span>
        <button id="btn-next-bgm" class="seg-btn">⏭ 切下一首</button>
      </div>
      <div class="vol-row">
        <span class="vname">战斗音乐</span>
        <input id="sl-bgm" type="range" min="0" max="100" value="${bgmPct}">
        <span class="vpct" id="val-bgm">${bgmPct}%</span>
        <button id="btn-mute-bgm" class="seg-btn">${prefs.bgmMuted || bgmPct === 0 ? '🔇' : '🔊'}</button>
      </div>
      <div class="vol-row">
        <span class="vname">决斗音效</span>
        <input id="sl-sfx" type="range" min="0" max="100" value="${sfxPct}">
        <span class="vpct" id="val-sfx">${sfxPct}%</span>
        <button id="btn-mute-sfx" class="seg-btn">${prefs.sfxMuted || sfxPct === 0 ? '🔇' : '🔊'}</button>
      </div>
    </div>

    <div class="v2-set-group">
      <div class="v2-set-label">🎨 高清决斗棋盘主题（实时切换）</div>
      <div class="theme-grid">
        ${DUEL_THEMES.map(
          (t) => `
          <button type="button" class="theme-btn ${t.id === currentThemeId ? 'active' : ''}" data-pick-theme="${t.id}">
            <span class="theme-swatch" style="background-image:url('${boardImgMap[t.id]}')"></span>
            <span>
              <strong style="display:block;font-size:14px;">${t.name}</strong>
              <small style="color:var(--muted);font-size:11.5px;">${t.desc}</small>
            </span>
          </button>
        `
        ).join('')}
      </div>
    </div>

    <div class="v2-set-group">
      <div class="v2-set-label">⚡ 对局节奏与规则确认</div>
      <div class="seg-row">
        <span>播放速度</span>
        ${['慢', '正常', '极速']
          .map(
            (lbl, idx) =>
              `<button type="button" class="seg-btn ${speedIdx === idx ? 'active' : ''}" data-set-speed="${idx}">${lbl}</button>`
          )
          .join('')}
      </div>
      <div class="seg-row">
        <span>发动确认</span>
        ${[
          ['auto', '自动'],
          ['on', '全部提示'],
          ['off', '关闭'],
        ]
          .map(
            ([val, lbl]) =>
              `<button type="button" class="seg-btn ${chainMode === val ? 'active' : ''}" data-set-chain="${val}">${lbl}</button>`
          )
          .join('')}
      </div>
      <div class="seg-row">
        <span>背景粒子</span>
        <button type="button" class="seg-btn ${!isAmbientEnabled() ? 'active' : ''}" data-set-amb="0">关（高帧流畅）</button>
        <button type="button" class="seg-btn ${isAmbientEnabled() ? 'active' : ''}" data-set-amb="1">开（炫彩氛围）</button>
      </div>
    </div>

    <div class="v2-set-group">
      <div class="v2-set-label">🛠 对局与界面控制</div>
      <div class="quick-ops-grid">
        <button type="button" id="set-skip-opp">⏩ 跳过对手本回合</button>
        <button type="button" id="set-rotate">${rotated ? '📱 恢复竖屏' : '⇄ 切换手机横屏'}</button>
        <button type="button" id="set-open-log">📜 查看决斗日志</button>
        <button type="button" id="set-open-field">ℹ 查看场地状态</button>
        <button type="button" id="set-restart">🔄 重新开局</button>
        <button type="button" id="set-home">🏠 返回主菜单</button>
        <button type="button" id="set-surrender" class="surrender-btn" style="grid-column:1 / -1;">🏳 本局投降</button>
      </div>
    </div>
  `;

  body.querySelector('#btn-next-bgm').onclick = () => {
    const t = YgoAudio.nextTrack(true);
    window.YgoBridge?.toast?.(`♪ 已切换战斗曲：${t.name}`);
    renderSettingsModal();
  };

  const slBgm = body.querySelector('#sl-bgm');
  const valBgm = body.querySelector('#val-bgm');
  slBgm.oninput = () => {
    const v = Number(slBgm.value);
    valBgm.textContent = `${v}%`;
    YgoAudio.setBgmVolume(v / 100);
    body.querySelector('#btn-mute-bgm').textContent = v === 0 ? '🔇' : '🔊';
  };
  body.querySelector('#btn-mute-bgm').onclick = () => {
    YgoAudio.toggleBgmMute();
    renderSettingsModal();
  };

  const slSfx = body.querySelector('#sl-sfx');
  const valSfx = body.querySelector('#val-sfx');
  slSfx.oninput = () => {
    const v = Number(slSfx.value);
    valSfx.textContent = `${v}%`;
    YgoAudio.setSfxVolume(v / 100);
    body.querySelector('#btn-mute-sfx').textContent = v === 0 ? '🔇' : '🔊';
  };
  slSfx.onchange = () => YgoAudio.playSfx('chain');
  body.querySelector('#btn-mute-sfx').onclick = () => {
    YgoAudio.toggleSfxMute();
    renderSettingsModal();
  };

  body.querySelectorAll('[data-pick-theme]').forEach((btn) => {
    btn.onclick = () => {
      currentThemeId = applyTheme(btn.dataset.pickTheme);
      setAmbientTheme(currentThemeId);
      YgoAudio.playSfx('click', 1.05);
      updateMainMenuUI();
      renderSettingsModal();
    };
  });

  body.querySelectorAll('[data-set-speed]').forEach((btn) => {
    btn.onclick = () => {
      window.YgoBridge.setSpeedIndex(Number(btn.dataset.setSpeed));
      YgoAudio.playSfx('click');
      renderSettingsModal();
    };
  });

  body.querySelectorAll('[data-set-chain]').forEach((btn) => {
    btn.onclick = () => {
      window.YgoBridge.setChainMode(btn.dataset.setChain);
      syncQuickChainPill();
      YgoAudio.playSfx('click');
      renderSettingsModal();
    };
  });

  body.querySelectorAll('[data-set-amb]').forEach((btn) => {
    btn.onclick = () => {
      setAmbientEnabled(btn.dataset.setAmb === '1');
      YgoAudio.playSfx('click');
      renderSettingsModal();
    };
  });

  const closeSettings = () => document.getElementById('v2-settings-overlay')?.classList.remove('show');
  body.querySelector('#set-skip-opp').onclick = () => {
    window.YgoBridge.skipOpponentTurn();
    closeSettings();
  };
  body.querySelector('#set-rotate').onclick = () => {
    window.YgoBridge.toggleRotate();
    closeSettings();
  };
  body.querySelector('#set-open-log').onclick = () => {
    closeSettings();
    window.YgoBridge.toggleLog();
  };
  body.querySelector('#set-open-field').onclick = () => {
    closeSettings();
    window.YgoBridge.openFieldStatus();
  };
  body.querySelector('#set-restart').onclick = () => {
    closeSettings();
    closeMainMenu();
    if (window.YgoNet?.isActive?.()) window.YgoNet.requestRematch();
    else window.YgoBridge.startDuel();
  };
  body.querySelector('#set-home').onclick = () => {
    closeSettings();
    openMainMenu();
  };
  body.querySelector('#set-surrender').onclick = () => {
    closeSettings();
    window.YgoBridge.surrender();
  };
}

function showResultOverlay(winData, updatedStats) {
  const overlay = document.getElementById('result-overlay');
  const box = document.getElementById('result-box');
  if (!overlay || !box) return;

  const isWin = winData.winner === 0;
  const isDraw = winData.winner !== 0 && winData.winner !== 1;
  const title = isWin ? 'VICTORY · 决斗胜利！' : isDraw ? 'DRAW · 决斗平局' : 'DEFEAT · 决斗败北';
  const reason =
    winData.reason === 1 ? 'LP 归零' : winData.reason === 2 ? '卡组抽完' : winData.reason === 0 ? '决斗投降' : '决斗终结';

  const myLP = Math.max(0, winData.lp?.[0] ?? 0);
  const oppLP = Math.max(0, winData.lp?.[1] ?? 0);
  const stats = updatedStats || loadCareerStats();
  const isPvp = Boolean(window.YgoNet?.isActive?.());
  const pvpRole = window.YgoNet?.getRole?.();
  const oppDisplayChar = isPvp && window.YgoNet?.getOppCharacterId?.()
    ? getCharacterById(window.YgoNet.getOppCharacterId()).name
    : getNpcCharacterForDeck(lastDuelMeta.npcDeckId).name;

  box.className = `result-card ${isWin ? 'win' : isDraw ? 'draw' : 'lose'}`;
  box.innerHTML = `
    <div class="res-tag">${isPvp ? 'ONLINE 1V1 DUEL RESULT · 联机结算' : 'DUEL RESULT · 同调时代'}</div>
    <h2 class="res-title">${title}</h2>
    <div class="res-reason">${reason}</div>
    <div class="res-career-strip">${renderCareerPillsHtml(stats)}</div>
    <div class="res-scores">
      <div class="res-side">
        <span class="res-label">${getCharacterById(selectedCharId).name} · ${lastDuelMeta.playerName || '玩家'}</span>
        <strong class="res-lp">${myLP} LP</strong>
      </div>
      <div class="res-vs">VS</div>
      <div class="res-side">
        <span class="res-label">${oppDisplayChar} · ${lastDuelMeta.npcName || (isPvp ? '好友' : 'NPC')}</span>
        <strong class="res-lp">${oppLP} LP</strong>
      </div>
    </div>
    <div class="res-actions">
      <button id="res-rematch" class="main">${isPvp && pvpRole === 'guest' ? '⚔ 请求再来一局' : '⚔ 再来一局'}</button>
      <button id="res-home">🏠 主菜单</button>
      ${isPvp ? '' : '<button id="res-decks">换卡组</button>'}
      <button id="res-close">查看场面</button>
    </div>
  `;

  overlay.classList.add('show');

  box.querySelector('#res-rematch').onclick = () => {
    overlay.classList.remove('show');
    if (isPvp) window.YgoNet?.requestRematch?.();
    else window.YgoBridge.startDuel();
  };
  box.querySelector('#res-home').onclick = () => openMainMenu();
  box.querySelector('#res-decks')?.addEventListener('click', () => {
    overlay.classList.remove('show');
    window.YgoBridge.openDeckSelect();
  });
  box.querySelector('#res-close').onclick = () => overlay.classList.remove('show');
}

function renderVisualDeckPreview(deckId, deck) {
  const modal = document.getElementById('modal');
  const box = document.getElementById('modal-box');
  if (!modal || !box || !deck) return;

  const infos = window.YgoBridge?.getCardInfos?.() || {};
  const cardImg = (code) =>
    window.YgoBridge?.getCardImg?.(code) || `https://cdn.233.momobako.com/ygopro/pics/${code}.jpg`;

  const groupList = (codes, names) => {
    const map = new Map();
    codes.forEach((code, idx) => {
      const cur = map.get(code) || {
        code,
        name: infos[code]?.name || (names && names[idx]) || `#${code}`,
        count: 0,
      };
      cur.count += 1;
      map.set(code, cur);
    });
    return [...map.values()];
  };

  const mainGrouped = groupList(deck.main || [], deck.main_names);
  const extraGrouped = groupList(deck.extra || [], deck.extra_names);

  box.innerHTML = `
    <h3>${deck.name}（主卡组 ${deck.main.length} · 额外 ${deck.extra.length}）</h3>
    <div class="sub">悬停或点击任意卡片，右侧实时显示高清牌面与完整中文效果。</div>
    <div class="dvp-wrap">
      <div class="dvp-left">
        <div>
          <div class="dvp-sec-title">主卡组（${deck.main.length} 张）</div>
          <div class="dvp-grid" id="dvp-main-grid"></div>
        </div>
        ${
          extraGrouped.length
            ? `<div>
                <div class="dvp-sec-title">额外卡组 · 同调 / 融合（${deck.extra.length} 张）</div>
                <div class="dvp-grid" id="dvp-extra-grid"></div>
              </div>`
            : ''
        }
      </div>
      <div class="dvp-right" id="dvp-detail"></div>
    </div>
    <div class="mfoot">
      <button id="dvp-use-mine">设为我的卡组</button>
      <button id="dvp-close" class="main">关闭</button>
    </div>
  `;

  const detailEl = box.querySelector('#dvp-detail');

  function formatCardMeta(info) {
    if (!info) return '卡片信息加载中';
    const t = info.type || 0;
    if (t & 1) {
      const tags = [];
      if (t & 8192) tags.push('同调');
      else if (t & 64) tags.push('融合');
      if (t & 4096) tags.push('调整');
      if (t & 16 && !(t & 32)) tags.push('通常怪兽');
      else if (t & 32) tags.push('效果怪兽');
      return `${tags.join(' · ') || '怪兽'} ｜ ★${info.level ?? '?'} ｜ ATK ${info.atk ?? '?'} / DEF ${info.def ?? '?'}`;
    }
    if (t & 2) return '魔法卡';
    if (t & 4) return '陷阱卡';
    return '';
  }

  function showCardDetail(item, el) {
    box.querySelectorAll('.dvp-card.active').forEach((n) => n.classList.remove('active'));
    if (el) el.classList.add('active');
    const info = infos[item.code];
    const name = info?.name || item.name;
    const desc = info?.desc || '（无效果文本 / 通常怪兽）';
    detailEl.innerHTML = `
      <div class="dvp-detail-top">
        <img class="dvp-big-img" src="${cardImg(item.code)}" alt="${name}"
          onerror="this.onerror=null;this.src='https://images.ygoprodeck.com/images/cards_small/${item.code}.jpg'">
        <div>
          <div class="dvp-detail-name">${name}</div>
          <div class="dvp-detail-stat">${formatCardMeta(info)}</div>
          <div style="margin-top:6px;font-size:12px;color:var(--muted);">投入数量：×${item.count} ｜ 卡号 #${item.code}</div>
        </div>
      </div>
      <div class="dvp-detail-desc">${desc}</div>
    `;
  }

  let firstCardTuple = null;
  const fillGrid = (gridId, list) => {
    const grid = box.querySelector(gridId);
    if (!grid) return;
    for (const item of list) {
      const div = document.createElement('div');
      div.className = 'dvp-card';
      div.innerHTML = `
        <img src="${cardImg(item.code)}" alt="${item.name}" loading="lazy"
          onerror="this.onerror=null;this.src='https://images.ygoprodeck.com/images/cards_small/${item.code}.jpg'">
        <span class="dvp-cnt">×${item.count}</span>
        <span class="dvp-cname">${item.name}</span>
      `;
      div.onmouseenter = () => showCardDetail(item, div);
      div.onclick = (e) => {
        e.stopPropagation();
        YgoAudio.playSfx('click', 1.05);
        showCardDetail(item, div);
      };
      grid.appendChild(div);
      if (!firstCardTuple) firstCardTuple = [item, div];
    }
  };

  fillGrid('#dvp-main-grid', mainGrouped);
  fillGrid('#dvp-extra-grid', extraGrouped);

  // Default preview: first Extra deck ace if present, else first Main deck card
  const firstExtraCard = box.querySelector('#dvp-extra-grid .dvp-card');
  if (extraGrouped.length && firstExtraCard) {
    showCardDetail(extraGrouped[0], firstExtraCard);
  } else if (firstCardTuple) {
    showCardDetail(firstCardTuple[0], firstCardTuple[1]);
  }

  box.querySelector('#dvp-use-mine').onclick = () => {
    window.YgoBridge?.selectDecks?.(deckId, null);
    updateMainMenuUI();
    YgoAudio.playSfx('click', 1.1);
    window.YgoBridge?.toast?.(`已选用「${deck.name}」作为你的卡组`);
    modal.style.display = 'none';
  };
  box.querySelector('#dvp-close').onclick = () => {
    modal.style.display = 'none';
  };

  modal.style.display = 'flex';
}

window.YgoHooks = {
  onPreviewDeck(deckId, deck) {
    renderVisualDeckPreview(deckId, deck);
  },

  onDecksReady() {
    deckBuilder?.syncToBridge();
    renderCharacterPickerInDeckSelect();
    updateMainMenuUI();
  },

  onDuelStart({ playerName, npcName, customCfg }) {
    const ids = window.YgoBridge?.getSelectedDeckIds?.() || {};
    lastDuelMeta = { playerName, npcName, npcDeckId: ids.npc || 'blackwing' };
    clearChainLinks();
    closeMainMenu();
    initAmbientParticles(currentThemeId);
    document.getElementById('result-overlay')?.classList.remove('show');
    YgoAudio.playBgm(true);
    YgoAudio.playSfx('draw');
    if (!customCfg?.pvpRole) {
      setTimeout(() => showEmoteBubble(1, '⚡ 决斗吧！'), 750);
    }
  },

  onInfoRendered(playerIdx, barEl) {
    mountAvatarInInfoBar(playerIdx, barEl);
  },

  async onShow(show, { skip, cardImg }) {
    if (show.kind === 'turn') {
      clearChainLinks();
      const isOpp = show.controller === 1;
      document.body.classList.toggle('my-turn', !isOpp);
      document.body.classList.toggle('opp-turn', isOpp);
    }
    if (!skip) {
      if (show.kind === 'turn') {
        playTurnSlashBanner(show);
        YgoAudio.playSfx('click', show.controller === 0 ? 1.12 : 0.88);
      } else if (show.kind === 'draw') {
        YgoAudio.playSfx('draw', 0.96 + Math.random() * 0.08);
      } else if (show.kind === 'set') {
        YgoAudio.playSfx('place');
      } else if (show.kind === 'summon') {
        YgoAudio.playSfx('summon');
        playSummonVFX(show.loc, 'normal');
      } else if (show.kind === 'spsummon') {
        const isSynchro = show.summonKind === '同调召唤';
        const isFusion = show.summonKind === '融合召唤';
        playSummonVFX(show.loc, isSynchro ? 'synchro' : isFusion ? 'fusion' : 'normal');
        if (!ACE_CUTINS[show.code]) {
          YgoAudio.playSfx(isSynchro || isFusion ? 'synchro' : 'summon');
        }
      } else if (show.kind === 'activate') {
        YgoAudio.playSfx('chain', 1 + Math.min((show.chain || 1) - 1, 5) * 0.07);
        pushChainLink(show.loc, show.chain || 1, show.code || 0);
      } else if (show.kind === 'solving') {
        solveChainLink(show.chain || 1);
      } else if (show.kind === 'negated') {
        negateChainLink(show.chain || 1);
        YgoAudio.playSfx('destroy', 1.15);
      } else if (show.kind === 'attack') {
        YgoAudio.playSfx('attack', 1.0);
      } else if (show.kind === 'battle') {
        playAttackImpactVFX(show.to, show.direct, show.controller, show.from);
        if (show.targetDestroyed || show.attackerDestroyed) {
          YgoAudio.playSfx('destroy');
        }
      } else if (show.kind === 'destroy') {
        YgoAudio.playSfx('destroy');
      }
    }

    if (!skip && (show.kind === 'spsummon' || show.kind === 'summon') && show.code && ACE_CUTINS[show.code]) {
      if (show.controller === 1) {
        showEmoteBubble(1, '🔥 见识我的王牌吧！');
      }
      await playAceCutIn(show.code, {
        controller: show.controller,
        sound: true,
        cardImg,
      });
    }
  },

  onEvent(player, amount, isHeal) {
    if (isHeal) {
      YgoAudio.playSfx('heal');
    } else {
      YgoAudio.playSfx('damage', amount >= 2000 ? 0.92 : 1.04);
      if (amount >= 1500 && player === 1 && !window.YgoNet?.isActive?.()) {
        showEmoteBubble(1, '😱 纳尼？！好痛！');
      }
    }
  },

  onWin(winData) {
    clearChainLinks();
    document.body.classList.remove('low-lp-danger');
    const updatedStats = recordCareerResult(winData.winner);
    updateMainMenuUI();
    if (winData.winner === 0) YgoAudio.playSfx('victory');
    else YgoAudio.playSfx('defeat');
    setTimeout(() => showResultOverlay(winData, updatedStats), 450);
  },
};

function bootEnhancements() {
  deckBuilder = initDeckBuilder();
  deckBuilder?.syncToBridge();
  initEmotePicker();
  initPvpSystem();
  renderCharacterPickerInDeckSelect();
  initAmbientParticles(currentThemeId);
  updateMainMenuUI();

  // Boot into Main Menu instead of deck popup!
  document.getElementById('main-menu-overlay')?.classList.add('show');

  // Main Menu button wiring
  document.getElementById('mm-play-btn')?.addEventListener('click', () => {
    YgoAudio.playSfx('click', 1.08);
    closeMainMenu();
    window.YgoBridge?.startDuel?.();
  });
  document.getElementById('mm-deck-btn')?.addEventListener('click', () => {
    YgoAudio.playSfx('click');
    renderCharacterPickerInDeckSelect();
    window.YgoBridge?.openDeckSelect?.();
  });
  document.getElementById('mm-builder-btn')?.addEventListener('click', () => {
    YgoAudio.playSfx('click');
    deckBuilder?.openBuilder?.();
  });
  document.getElementById('mm-settings-btn')?.addEventListener('click', () => {
    YgoAudio.playSfx('click');
    renderSettingsModal();
    document.getElementById('v2-settings-overlay')?.classList.add('show');
  });
  document.getElementById('mm-pvp-btn')?.addEventListener('click', () => {
    YgoAudio.playSfx('click', 1.08);
    openPvpLobby();
  });

  // Quick Master-Duel Chain Toggle Pill (AUTO -> ON -> OFF)
  document.getElementById('md-chain-pill')?.addEventListener('click', () => {
    const order = ['auto', 'on', 'off'];
    const cur = window.YgoBridge?.getChainMode?.() || 'auto';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    window.YgoBridge?.setChainMode?.(next);
    syncQuickChainPill();
    YgoAudio.playSfx('click', 1.06);
    window.YgoBridge?.toast?.(
      next === 'on' ? '连锁开关：ON（每个时点都提示）' : next === 'off' ? '连锁开关：OFF（不弹出连锁）' : '连锁开关：AUTO（有可发动时提示）'
    );
  });
  syncQuickChainPill();

  // Top bar Home button
  document.getElementById('home-btn')?.addEventListener('click', () => {
    YgoAudio.playSfx('click');
    openMainMenu();
  });

  // Refresh Main Menu subtitle whenever Deck Select modal closes
  document.getElementById('ds-close')?.addEventListener('click', () => {
    updateMainMenuUI();
  });

  // Settings Modal wiring
  const settingsOverlay = document.getElementById('v2-settings-overlay');
  document.getElementById('v2-settings-btn')?.addEventListener('click', () => {
    YgoAudio.playSfx('click');
    renderSettingsModal();
    settingsOverlay?.classList.add('show');
  });
  document.getElementById('v2-settings-close')?.addEventListener('click', () => {
    settingsOverlay?.classList.remove('show');
  });
  settingsOverlay?.addEventListener('click', (e) => {
    if (e.target === settingsOverlay) settingsOverlay.classList.remove('show');
  });
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootEnhancements);
} else {
  bootEnhancements();
}
