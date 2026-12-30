import { YgoAudio } from './audio.js';
import { getCharacterById, loadSelectedCharacter, renderPortraitImgHtml, showEmoteBubble } from './characters.js';

/**
 * V6 Zero-Server 1v1 Online PvP via WebRTC DataChannel (PeerJS)
 * - Host-Authoritative ocgcore-wasm (zero desync, strict anti-cheat fog-of-war)
 * - 4-digit Room Code (works cross-network on mobile/PC, even inside standalone file:// HTML!)
 * - Supports all 7 preset decks + Custom Decks from Deck Builder + Anime Avatars + Live Emotes + Rematch
 */

const PVP_PREFIX = 'ygo-synchro-v5-';
const PVP_ICE_SERVERS = [
  { urls: 'stun:stun.miwifi.com:3478' },
  { urls: 'stun:stun.chat.bilibili.com:3478' },
  { urls: 'stun:stun.qq.com:3478' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

const pvpState = {
  role: null, // 'host' | 'guest' | null
  roomCode: '',
  peer: null,
  conn: null,
  connected: false,
  inDuel: false,
  oppInfo: null, // { charId, charName, deckName, deck, chainMode }
  heartbeatTimer: 0,
  lastPong: 0,
  activeTab: 'host',
};

function pvpGetMyDeckObj() {
  const decks = window.YgoBridge?.getDecks?.() || {};
  const ids = window.YgoBridge?.getSelectedDeckIds?.() || { player: 'yusei' };
  const d = decks[ids.player] || decks.yusei || Object.values(decks)[0];
  if (!d) return { name: '游星同调', main: [], extra: [] };
  return { name: d.name, main: [...d.main], extra: [...d.extra] };
}

function pvpGetMyProfile() {
  const charId = loadSelectedCharacter();
  const ch = getCharacterById(charId);
  const deck = pvpGetMyDeckObj();
  return {
    charId,
    charName: ch.name,
    charTitle: ch.title,
    deckName: deck.name,
    deck,
    chainMode: window.YgoBridge?.getChainMode?.() || 'auto',
  };
}

function pvpSendPacket(pkt) {
  if (pvpState.conn && pvpState.conn.open) {
    try {
      pvpState.conn.send(pkt);
      return true;
    } catch (err) {
      console.error('[PvP send]', err);
    }
  }
  return false;
}

function pvpUpdateHudPill(text, cls = '') {
  const pill = document.getElementById('pvp-hud-pill');
  if (!pill) return;
  if (!pvpState.role || !pvpState.inDuel) {
    pill.classList.remove('show', 'warn', 'waiting');
    return;
  }
  pill.textContent = text;
  pill.className = 'show' + (cls ? ' ' + cls : '');
}

function pvpSetStatus(msg, tone = 'info') {
  const el = document.getElementById('pvp-status-msg');
  if (!el) return;
  el.textContent = msg;
  el.dataset.tone = tone;
}

function pvpStopHeartbeat() {
  if (pvpState.heartbeatTimer) {
    clearInterval(pvpState.heartbeatTimer);
    pvpState.heartbeatTimer = 0;
  }
}

function pvpStartHeartbeat() {
  pvpStopHeartbeat();
  pvpState.lastPong = Date.now();
  pvpState.heartbeatTimer = setInterval(() => {
    if (!pvpState.conn || !pvpState.conn.open) return;
    pvpSendPacket({ kind: 'ping', t: Date.now() });
  }, 5000);
}

export function disconnectPvp(silent = false) {
  pvpStopHeartbeat();
  try { pvpState.conn?.close?.(); } catch {}
  try { pvpState.peer?.destroy?.(); } catch {}
  const wasConnected = pvpState.connected || pvpState.inDuel;
  pvpState.role = null;
  pvpState.roomCode = '';
  pvpState.peer = null;
  pvpState.conn = null;
  pvpState.connected = false;
  pvpState.inDuel = false;
  pvpState.oppInfo = null;
  window.YgoBridge?.exitPvpMode?.();
  pvpUpdateHudPill('');
  if (!silent && wasConnected) {
    window.YgoBridge?.toast?.('已断开好友联机房间');
  }
}

function pvpStartMatchAsHost() {
  if (pvpState.role !== 'host' || !pvpState.connected || !pvpState.oppInfo) {
    window.YgoBridge?.toast?.('请等待好友加入房间后再开战');
    return;
  }
  const me = pvpGetMyProfile();
  const opp = pvpState.oppInfo;
  pvpState.inDuel = true;

  // Notify guest first so guest clears board & prepares receiver
  pvpSendPacket({
    kind: 'duelStart',
    hostCharId: me.charId,
    hostCharName: me.charName,
    hostDeckName: me.deckName,
    guestDeckName: opp.deckName,
  });

  document.getElementById('pvp-overlay')?.classList.remove('show');
  document.getElementById('main-menu-overlay')?.classList.remove('show');
  document.getElementById('result-overlay')?.classList.remove('show');
  pvpUpdateHudPill(`🟢 联机房 ${pvpState.roomCode} · VS ${opp.charName}`);

  setTimeout(() => {
    window.YgoBridge?.startDuel?.({
      pvpRole: 'host',
      playerDeck: me.deck,
      npcDeck: opp.deck,
      myDeckName: me.deckName,
      oppDeckName: opp.deckName,
      oppLabel: opp.charName,
      chainMode1: opp.chainMode || 'auto',
    });
  }, 160);
}

function pvpHandlePacket(pkt) {
  if (!pkt || typeof pkt !== 'object') return;
  if (pkt.kind === 'ping') {
    pvpSendPacket({ kind: 'pong', t: pkt.t });
    return;
  }
  if (pkt.kind === 'pong') {
    pvpState.lastPong = Date.now();
    return;
  }
  if (pkt.kind === 'emote') {
    showEmoteBubble(1, pkt.emoteId);
    YgoAudio.playSfx('click', 1.12);
    return;
  }

  // Host receives from Guest
  if (pvpState.role === 'host') {
    if (pkt.kind === 'guestHello') {
      pvpState.oppInfo = {
        charId: pkt.charId || 'crimson',
        charName: pkt.charName || '好友',
        deckName: pkt.deckName || '好友卡组',
        deck: pkt.deck,
        chainMode: pkt.chainMode || 'auto',
      };
      YgoAudio.playSfx('chain', 1.1);
      pvpSetStatus(`⚡ 好友【${pvpState.oppInfo.charName} · ${pvpState.oppInfo.deckName}】已加入房间！`, 'ok');
      pvpRenderModalBody();
      // Sync host info back
      const me = pvpGetMyProfile();
      pvpSendPacket({
        kind: 'hostHello',
        charId: me.charId,
        charName: me.charName,
        deckName: me.deckName,
      });
    } else if (pkt.kind === 'resp') {
      window.YgoBridge?.postGuestResponse?.(pkt.response);
    } else if (pkt.kind === 'chainMode') {
      window.YgoBridge?.postGuestChainMode?.(pkt.mode);
    } else if (pkt.kind === 'surrender') {
      window.YgoBridge?.toast?.(`🏳 ${pvpState.oppInfo?.charName || '好友'} 投降了！`);
      window.YgoBridge?.triggerPvpSurrender?.(0);
    } else if (pkt.kind === 'rematchReq') {
      YgoAudio.playSfx('click', 1.15);
      showEmoteBubble(1, '⚔ 再来一局！');
      window.YgoBridge?.toast?.(`⚔ ${pvpState.oppInfo?.charName || '好友'} 请求再来一局！点「再来一局」立刻开打`);
    }
    return;
  }

  // Guest receives from Host
  if (pvpState.role === 'guest') {
    if (pkt.kind === 'hostHello') {
      pvpState.oppInfo = {
        charId: pkt.charId || 'stardust',
        charName: pkt.charName || '房主',
        deckName: pkt.deckName || '房主卡组',
      };
      YgoAudio.playSfx('chain', 1.08);
      pvpSetStatus(`🟢 已连接房主【${pvpState.oppInfo.charName} · ${pvpState.oppInfo.deckName}】，等待房主点击开战…`, 'ok');
      pvpRenderModalBody();
    } else if (pkt.kind === 'duelStart') {
      pvpState.inDuel = true;
      pvpState.oppInfo = {
        charId: pkt.hostCharId || pvpState.oppInfo?.charId || 'stardust',
        charName: pkt.hostCharName || pvpState.oppInfo?.charName || '房主',
        deckName: pkt.hostDeckName || '房主卡组',
      };
      document.getElementById('pvp-overlay')?.classList.remove('show');
      document.getElementById('main-menu-overlay')?.classList.remove('show');
      document.getElementById('result-overlay')?.classList.remove('show');
      pvpUpdateHudPill(`🟢 联机房 ${pvpState.roomCode} · VS ${pvpState.oppInfo.charName}`);
      window.YgoBridge?.startDuel?.({
        pvpRole: 'guest',
        oppLabel: pvpState.oppInfo.charName,
        myDeckName: pkt.guestDeckName || pvpGetMyDeckObj().name,
        oppDeckName: pkt.hostDeckName || '房主卡组',
      });
    } else if (pkt.kind === 'workerMsg') {
      window.YgoBridge?.feedPvpMessage?.(pkt.msg);
    }
  }
}

function pvpBindConnection(conn) {
  pvpState.conn = conn;
  conn.on('open', () => {
    pvpState.connected = true;
    pvpStartHeartbeat();
    if (pvpState.role === 'guest') {
      const me = pvpGetMyProfile();
      pvpSendPacket({
        kind: 'guestHello',
        charId: me.charId,
        charName: me.charName,
        deckName: me.deckName,
        deck: me.deck,
        chainMode: me.chainMode,
      });
      pvpSetStatus('🟢 已连上房间，正在同步卡组与角色信息…', 'ok');
      pvpRenderModalBody();
    }
  });

  conn.on('data', (data) => pvpHandlePacket(data));

  conn.on('close', () => {
    pvpStopHeartbeat();
    const wasDuel = pvpState.inDuel;
    pvpState.connected = false;
    pvpState.oppInfo = null;
    if (wasDuel) {
      pvpUpdateHudPill('🔴 好友已断开连接', 'warn');
      window.YgoBridge?.toast?.('🔴 好友已断开连接，可点左上角「主菜单」返回');
    } else {
      pvpSetStatus('好友已离开房间', 'warn');
      pvpRenderModalBody();
    }
  });

  conn.on('error', (err) => {
    console.error('[PvP conn error]', err);
    pvpSetStatus('连接中断：' + (err?.message || err?.type || '网络波动'), 'err');
  });
}

function pvpCreateRoom(retryCount = 0) {
  if (!window.Peer) {
    pvpSetStatus('❌ WebRTC 联机模块未加载，请刷新页面重试', 'err');
    return;
  }
  disconnectPvp(true);
  const code = String(Math.floor(1000 + Math.random() * 9000));
  pvpState.role = 'host';
  pvpState.roomCode = code;
  pvpState.activeTab = 'host';
  pvpRenderModalBody();
  pvpSetStatus('🟡 正在连接联机大厅并生成 4 位房号…', 'info');

  const peer = new window.Peer(PVP_PREFIX + code, {
    debug: 0,
    config: { iceServers: PVP_ICE_SERVERS },
  });
  pvpState.peer = peer;

  peer.on('open', () => {
    YgoAudio.playSfx('click', 1.15);
    pvpSetStatus(`🟢 房间 ${code} 已创建！把房号发给同学，等对方加入即可开打`, 'ok');
    pvpRenderModalBody();
  });

  peer.on('connection', (conn) => {
    if (pvpState.conn && pvpState.conn.open) {
      conn.close();
      return;
    }
    pvpBindConnection(conn);
  });

  peer.on('error', (err) => {
    if (err?.type === 'unavailable-id' && retryCount < 4) {
      pvpCreateRoom(retryCount + 1);
      return;
    }
    console.error('[PvP peer error]', err);
    pvpSetStatus(`❌ 联机服务器连接失败（${err?.type || '请检查网络'}），可重试`, 'err');
  });
}

function pvpJoinRoom(rawCode) {
  const code = String(rawCode || '').replace(/\D/g, '').slice(0, 4);
  if (code.length !== 4) {
    pvpSetStatus('⚠ 请输入房主发给你的 4 位数字房号', 'warn');
    return;
  }
  if (!window.Peer) {
    pvpSetStatus('❌ WebRTC 联机模块未加载，请刷新页面重试', 'err');
    return;
  }
  disconnectPvp(true);
  pvpState.role = 'guest';
  pvpState.roomCode = code;
  pvpState.activeTab = 'guest';
  pvpRenderModalBody();
  pvpSetStatus(`🟡 正在搜索并连接房间 ${code}…`, 'info');

  const peer = new window.Peer({
    debug: 0,
    config: { iceServers: PVP_ICE_SERVERS },
  });
  pvpState.peer = peer;

  peer.on('open', () => {
    const conn = peer.connect(PVP_PREFIX + code, { reliable: true });
    pvpBindConnection(conn);
  });

  peer.on('error', (err) => {
    console.error('[PvP join error]', err);
    if (err?.type === 'peer-unavailable') {
      pvpSetStatus(`❌ 找不到房间 ${code}，请确认房主已创建房间且房号无误`, 'err');
    } else {
      pvpSetStatus(`❌ 加入失败（${err?.type || '网络异常'}），请重试`, 'err');
    }
  });
}

function pvpRenderModalBody() {
  const body = document.getElementById('pvp-modal-body');
  if (!body) return;
  const me = pvpGetMyProfile();
  const myCh = getCharacterById(me.charId);
  const opp = pvpState.oppInfo;
  const oppCh = opp ? getCharacterById(opp.charId) : null;
  const statusEl = document.getElementById('pvp-status-msg');
  const prevStatusText = statusEl?.textContent || '';
  const prevStatusTone = statusEl?.dataset?.tone || 'info';

  body.innerHTML = `
    <div class="pvp-my-strip">
      <div class="pvp-mini-ava" style="background:${myCh.bg};border-color:${myCh.accent}">${renderPortraitImgHtml(myCh)}</div>
      <div style="flex:1;min-width:0;">
        <div class="pvp-strip-name">${me.charName} · ${me.deckName}</div>
        <div class="pvp-strip-sub">主卡组 ${me.deck.main.length} 张 · 额外 ${me.deck.extra.length} 张（支持自组卡组）</div>
      </div>
      <button type="button" id="pvp-change-deck" class="seg-btn">换角色/卡组</button>
    </div>

    <div class="pvp-tabs">
      <button type="button" class="pvp-tab ${pvpState.activeTab === 'host' ? 'active' : ''}" data-pvp-tab="host">🏠 创建房间（当房主）</button>
      <button type="button" class="pvp-tab ${pvpState.activeTab === 'guest' ? 'active' : ''}" data-pvp-tab="guest">🔗 输入房号加入</button>
    </div>

    ${
      pvpState.activeTab === 'host'
        ? `
      <div class="pvp-pane">
        ${
          pvpState.role === 'host' && pvpState.roomCode
            ? `
          <div class="pvp-code-card">
            <div class="pvp-code-label">把下面 4 位房号发给好友（跨网/手机/电脑通用）</div>
            <div class="pvp-code-digits">${pvpState.roomCode.split('').join(' ')}</div>
            <div class="pvp-code-actions">
              <button type="button" id="pvp-copy-code" class="seg-btn">📋 复制房号</button>
              <button type="button" id="pvp-reset-room" class="seg-btn">🔄 换个房号</button>
            </div>
          </div>
          ${
            opp
              ? `
            <div class="pvp-opp-ready">
              <div class="pvp-mini-ava" style="background:${oppCh.bg};border-color:${oppCh.accent}">${renderPortraitImgHtml(oppCh)}</div>
              <div style="flex:1;">
                <div class="pvp-strip-name">⚔ 好友已就绪：${opp.charName}</div>
                <div class="pvp-strip-sub">对方卡组：${opp.deckName} · 无倒计时休闲局</div>
              </div>
            </div>
            <button type="button" id="pvp-start-duel" class="main pvp-big-btn">⚔ 立刻开始 1v1 决斗！</button>
          `
              : `<div class="pvp-wait-hint">⏳ 等待好友输入 <strong>${pvpState.roomCode}</strong> 加入房间…（房主先攻，双方可随时发表情/投降/再来一局）</div>`
          }
        `
            : `
          <div class="pvp-intro">
            一键生成 <strong>4 位房间码</strong>，发给微信/QQ 里的同学即可全球直连 1v1 决斗！<br>
            <small>无需服务器、不限回合倒计时，双方自选动漫角色与卡组（含自定义组卡器卡组）。</small>
          </div>
          <button type="button" id="pvp-create-btn" class="main pvp-big-btn">✨ 创建 4 位联机房号</button>
        `
        }
      </div>
    `
        : `
      <div class="pvp-pane">
        <div class="pvp-join-row">
          <input id="pvp-code-input" class="pvp-code-input" type="text" inputmode="numeric" maxlength="4" placeholder="输入 4 位房号" value="${pvpState.role === 'guest' ? pvpState.roomCode : ''}">
          <button type="button" id="pvp-join-btn" class="main" style="min-height:52px;padding:0 22px;font-size:16px;">⚡ 加入房间</button>
        </div>
        ${
          pvpState.role === 'guest' && opp
            ? `
          <div class="pvp-opp-ready">
            <div class="pvp-mini-ava" style="background:${oppCh.bg};border-color:${oppCh.accent}">${renderPortraitImgHtml(oppCh)}</div>
            <div style="flex:1;">
              <div class="pvp-strip-name">🟢 已连上房主：${opp.charName}</div>
              <div class="pvp-strip-sub">房主卡组：${opp.deckName} · 等待房主点击「立刻开始」…</div>
            </div>
          </div>
        `
            : `<div class="pvp-wait-hint">输入房主分享的 4 位数字房号后点击加入，系统会自动同步你的角色与当前所选卡组。</div>`
        }
      </div>
    `
    }

    <div id="pvp-status-msg" class="pvp-status" data-tone="${prevStatusTone}">${prevStatusText || '提示：请确保双方都已联网（无需同一 Wi-Fi）'}</div>
  `;

  body.querySelectorAll('[data-pvp-tab]').forEach((btn) => {
    btn.onclick = () => {
      pvpState.activeTab = btn.dataset.pvpTab;
      YgoAudio.playSfx('click');
      pvpRenderModalBody();
    };
  });

  body.querySelector('#pvp-change-deck')?.addEventListener('click', () => {
    YgoAudio.playSfx('click');
    document.getElementById('pvp-overlay')?.classList.remove('show');
    window.YgoBridge?.openDeckSelect?.();
  });

  body.querySelector('#pvp-create-btn')?.addEventListener('click', () => {
    YgoAudio.playSfx('click', 1.08);
    pvpCreateRoom(0);
  });

  body.querySelector('#pvp-reset-room')?.addEventListener('click', () => {
    YgoAudio.playSfx('click');
    pvpCreateRoom(0);
  });

  body.querySelector('#pvp-copy-code')?.addEventListener('click', async () => {
    const txt = `来一把游戏王 1v1！打开游戏点「好友联机」输入房号：${pvpState.roomCode}`;
    try {
      await navigator.clipboard.writeText(txt);
      window.YgoBridge?.toast?.(`已复制房号邀请：${pvpState.roomCode}`);
    } catch {
      window.YgoBridge?.toast?.(`房号：${pvpState.roomCode}`);
    }
  });

  body.querySelector('#pvp-start-duel')?.addEventListener('click', () => {
    YgoAudio.playSfx('click', 1.12);
    pvpStartMatchAsHost();
  });

  const codeInput = body.querySelector('#pvp-code-input');
  body.querySelector('#pvp-join-btn')?.addEventListener('click', () => {
    YgoAudio.playSfx('click', 1.08);
    pvpJoinRoom(codeInput?.value);
  });
  codeInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') pvpJoinRoom(codeInput.value);
  });
}

export function openPvpLobby() {
  pvpRenderModalBody();
  document.getElementById('pvp-overlay')?.classList.add('show');
}

export function initPvpSystem() {
  window.YgoNet = {
    isActive: () => Boolean(pvpState.role && pvpState.inDuel),
    getRole: () => pvpState.role,
    getRoomCode: () => pvpState.roomCode,
    getOppCharacterId: () => (pvpState.inDuel ? pvpState.oppInfo?.charId || null : null),
    getOppName: () => (pvpState.inDuel ? pvpState.oppInfo?.charName || '好友' : null),
    relayToGuest(msg) {
      if (pvpState.role === 'host' && pvpState.connected) {
        pvpSendPacket({ kind: 'workerMsg', msg });
      }
    },
    onHostWaiting(waiting) {
      if (pvpState.role === 'host' && pvpState.inDuel && pvpState.connected) {
        pvpUpdateHudPill(
          waiting
            ? `⏳ 房号 ${pvpState.roomCode} · 等待 ${pvpState.oppInfo?.charName || '好友'} 操作…`
            : `🟢 房号 ${pvpState.roomCode} · VS ${pvpState.oppInfo?.charName || '好友'}`,
          waiting ? 'waiting' : ''
        );
      }
    },
    sendResponse(response) {
      if (pvpState.role === 'guest') {
        pvpSendPacket({ kind: 'resp', response });
      }
    },
    sendChainMode(mode) {
      if (pvpState.role === 'guest') {
        pvpSendPacket({ kind: 'chainMode', mode });
      }
    },
    sendEmote(emoteId) {
      if (pvpState.connected) {
        pvpSendPacket({ kind: 'emote', emoteId });
      }
    },
    sendSurrender() {
      if (pvpState.role === 'host') {
        window.YgoBridge?.triggerPvpSurrender?.(1);
      } else if (pvpState.role === 'guest') {
        pvpSendPacket({ kind: 'surrender' });
      }
    },
    requestRematch() {
      if (pvpState.role === 'host') {
        pvpStartMatchAsHost();
      } else if (pvpState.role === 'guest') {
        pvpSendPacket({ kind: 'rematchReq' });
        window.YgoBridge?.toast?.('⚔ 已向房主发送「再来一局」请求，等待房主开局…');
      }
    },
    disconnect: (silent) => disconnectPvp(silent),
    openLobby: () => openPvpLobby(),
  };

  const overlay = document.getElementById('pvp-overlay');
  document.getElementById('pvp-close-btn')?.addEventListener('click', () => {
    overlay?.classList.remove('show');
  });
  overlay?.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.classList.remove('show');
  });
}
