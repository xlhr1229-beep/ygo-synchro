/**
 * Master-Duel Grade 60/120FPS Canvas Optical Particle VFX Engine (V4)
 * - Additive blending ('lighter') for luminous bloom, Bezier crescent blade slashes,
 *   5D's emerald Synchro tuning rings + vertical light beam, dual-helix Fusion vortex
 * - Iconic Master-Duel Chain Link energy chains + rotating metallic CHAIN N emblems
 * - Theme-matched 2.5D board ambient particle layer (Stardust / Fireflies / Arcane / Embers)
 */

let canvas = null;
let ctx = null;
let dpr = 1;
let running = false;
let lastTime = 0;

const effects = [];
const particles = [];
const activeChainNodes = [];
let chainFadeTimer = 0;
let chainClearing = false;

// --- Ambient Board Particle System (Opt-in for max 120FPS smoothness by default!) ---
const AMBIENT_PREF_KEY = 'ygo_synchro_ambient_v1';
let ambEnabled = false;
try { ambEnabled = localStorage.getItem(AMBIENT_PREF_KEY) === '1'; } catch {}
let ambCanvas = null;
let ambCtx = null;
let ambRunning = false;
let ambRafId = 0;
let ambLastTime = 0;
let ambLastDraw = 0;
let ambTheme = 'synchro';
const ambParticles = [];
const ambSpriteCache = new Map();

export function isAmbientEnabled() {
  return ambEnabled;
}

export function setAmbientEnabled(on) {
  ambEnabled = Boolean(on);
  try { localStorage.setItem(AMBIENT_PREF_KEY, ambEnabled ? '1' : '0'); } catch {}
  if (!ambEnabled) {
    ambRunning = false;
    if (ambRafId) { cancelAnimationFrame(ambRafId); ambRafId = 0; }
    if (ambCtx && ambCanvas) ambCtx.clearRect(0, 0, ambCanvas.width, ambCanvas.height);
    if (ambCanvas) ambCanvas.style.display = 'none';
  } else {
    if (ambCanvas) ambCanvas.style.display = 'block';
    initAmbientParticles(ambTheme);
  }
  return ambEnabled;
}

const AMBIENT_CONFIGS = {
  synchro: {
    count: 16,
    colors: ['#38bdf8', '#2fd8f7', '#bae6fd', '#ffd94d'],
    vxRange: [-10, 10],
    vyRange: [-26, -10],
    sizeRange: [2.2, 4.2],
  },
  forest: {
    count: 16,
    colors: ['#4ade80', '#fde047', '#86efac', '#fef08a'],
    vxRange: [-12, 12],
    vyRange: [-14, 6],
    sizeRange: [2.6, 4.8],
  },
  dark: {
    count: 16,
    colors: ['#c084fc', '#e879f9', '#facc15', '#a855f7'],
    vxRange: [-10, 10],
    vyRange: [-18, -6],
    sizeRange: [2.4, 4.6],
  },
  crimson: {
    count: 18,
    colors: ['#fb923c', '#ef4444', '#fde047', '#f97316'],
    vxRange: [-14, 14],
    vyRange: [-40, -16],
    sizeRange: [2.2, 4.2],
  },
};

function getAmbSprite(color) {
  if (ambSpriteCache.has(color)) return ambSpriteCache.get(color);
  const s = 24;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.32, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  ambSpriteCache.set(color, c);
  return c;
}

function spawnAmbientParticle(w, h, randomY = true) {
  const cfg = AMBIENT_CONFIGS[ambTheme] || AMBIENT_CONFIGS.synchro;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rand = (a, b) => a + Math.random() * (b - a);
  return {
    x: Math.random() * Math.max(w, 240),
    y: randomY ? Math.random() * Math.max(h, 160) : Math.max(h, 160) + 10,
    vx: rand(cfg.vxRange[0], cfg.vxRange[1]),
    vy: rand(cfg.vyRange[0], cfg.vyRange[1]),
    size: rand(cfg.sizeRange[0], cfg.sizeRange[1]),
    color: pick(cfg.colors),
    phase: Math.random() * Math.PI * 2,
    pulseSpd: 1.4 + Math.random() * 2.0,
    driftAmp: 8 + Math.random() * 12,
  };
}

function resizeAmbientCanvas() {
  if (!ambCanvas) return;
  const host = ambCanvas.parentElement;
  if (!host) return;
  const rect = host.getBoundingClientRect();
  // Render soft glow particles at 0.5x scale (4x fewer GPU pixels, zero visible sharpness loss!)
  const scale = 0.5;
  ambCanvas.width = Math.max(1, Math.floor(rect.width * scale));
  ambCanvas.height = Math.max(1, Math.floor(rect.height * scale));
  ambCanvas._w = Math.max(1, rect.width);
  ambCanvas._h = Math.max(1, rect.height);
  ambCanvas._scale = scale;
}

function tickAmbient(now) {
  if (!ambRunning || !ambCanvas || !ambCtx) return;
  const menuOpen = document.getElementById('main-menu-overlay')?.classList.contains('show');
  if (document.hidden || menuOpen) {
    ambRunning = false;
    ambRafId = 0;
    return;
  }

  // Cap ambient background dust to ~30fps so main UI & cards keep full 60/120fps headroom
  if (now - ambLastDraw < 32) {
    ambRafId = requestAnimationFrame(tickAmbient);
    return;
  }
  const dt = Math.min(0.06, Math.max(0.001, (now - ambLastTime) / 1000));
  ambLastTime = now;
  ambLastDraw = now;

  const w = ambCanvas._w || 800;
  const h = ambCanvas._h || 500;
  const sc = ambCanvas._scale || 0.5;
  const cfg = AMBIENT_CONFIGS[ambTheme] || AMBIENT_CONFIGS.synchro;

  ambCtx.setTransform(sc, 0, 0, sc, 0, 0);
  ambCtx.clearRect(0, 0, w, h);
  ambCtx.globalCompositeOperation = 'lighter';

  while (ambParticles.length < cfg.count) {
    ambParticles.push(spawnAmbientParticle(w, h, true));
  }
  if (ambParticles.length > cfg.count) {
    ambParticles.length = cfg.count;
  }

  for (let i = 0; i < ambParticles.length; i++) {
    const p = ambParticles[i];
    p.phase += dt * p.pulseSpd;
    p.x += (p.vx + Math.sin(p.phase) * p.driftAmp * 0.45) * dt;
    p.y += p.vy * dt;

    if (p.y < -14) {
      Object.assign(p, spawnAmbientParticle(w, h, false));
    } else if (p.y > h + 18) {
      p.y = -10;
    }
    if (p.x < -14) p.x = w + 10;
    if (p.x > w + 14) p.x = -10;

    const pulse = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase));
    const drawSz = p.size * 4.4;
    ambCtx.globalAlpha = pulse * 0.72;
    ambCtx.drawImage(getAmbSprite(p.color), p.x - drawSz * 0.5, p.y - drawSz * 0.5, drawSz, drawSz);
  }
  ambCtx.globalAlpha = 1;

  ambRafId = requestAnimationFrame(tickAmbient);
}

export function initAmbientParticles(themeId) {
  ambTheme = themeId || document.documentElement.dataset.theme || 'synchro';
  if (!ambEnabled) {
    if (ambCanvas) ambCanvas.style.display = 'none';
    return;
  }
  const board = document.querySelector('.arena-board-3d');
  if (!board) return;
  if (!ambCanvas) {
    ambCanvas = document.createElement('canvas');
    ambCanvas.id = 'ambient-canvas';
    ambCanvas.setAttribute('aria-hidden', 'true');
    board.prepend(ambCanvas);
    ambCtx = ambCanvas.getContext('2d', { alpha: true });
    resizeAmbientCanvas();
    window.addEventListener('resize', resizeAmbientCanvas, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && ambEnabled && !document.getElementById('main-menu-overlay')?.classList.contains('show')) {
        initAmbientParticles(ambTheme);
      }
    });
  }
  ambCanvas.style.display = 'block';
  const menuOpen = document.getElementById('main-menu-overlay')?.classList.contains('show');
  if (menuOpen) return;
  if (!ambParticles.length) {
    const w = ambCanvas._w || 800;
    const h = ambCanvas._h || 500;
    const cfg = AMBIENT_CONFIGS[ambTheme] || AMBIENT_CONFIGS.synchro;
    for (let i = 0; i < cfg.count; i++) ambParticles.push(spawnAmbientParticle(w, h, true));
  }
  if (!ambRunning) {
    ambRunning = true;
    ambLastTime = performance.now();
    ambLastDraw = 0;
    ambRafId = requestAnimationFrame(tickAmbient);
  }
}

export function setAmbientTheme(themeId) {
  ambTheme = themeId || 'synchro';
  ambParticles.length = 0;
  if (!ambCanvas) {
    initAmbientParticles(ambTheme);
    return;
  }
  resizeAmbientCanvas();
  initAmbientParticles(ambTheme);
}

// --- Foreground Combat / Summon / Chain Link VFX Canvas ---
function ensureCanvas() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.id = 'vfx-canvas';
  canvas.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100dvh;z-index:260;pointer-events:none;display:none;';
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d', { alpha: true });
  resize();
  window.addEventListener('resize', resize, { passive: true });
}

function resize() {
  if (!canvas) return;
  dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}

function startLoop() {
  if (running) return;
  ensureCanvas();
  canvas.style.display = 'block';
  running = true;
  lastTime = performance.now();
  requestAnimationFrame(tick);
}

function getTargetCenter(loc) {
  if (!loc) return { x: window.innerWidth / 2, y: window.innerHeight * 0.46 };
  const key = `${loc.controller}-${loc.location}-${loc.sequence}`;
  const el =
    document.querySelector(`#board .card[data-key="${key}"]`) ||
    document.querySelector(`#hand .card[data-key="${key}"]`);
  if (!el) {
    // Fallback for Graveyard / Extra / Banish / Hand cards
    const zoneSel = loc.controller === 0 ? '#my-zones' : '#opp-zones';
    const pileName = loc.location === 16 ? '墓地' : loc.location === 64 ? '额外' : loc.location === 32 ? '除外' : null;
    if (pileName) {
      const pile = [...document.querySelectorAll(`${zoneSel} .pile`)].find((n) => n.textContent.includes(pileName));
      if (pile) {
        const r = pile.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
    }
    return {
      x: window.innerWidth / 2 + ((loc.sequence || 0) - 2) * 48,
      y: loc.controller === 0 ? window.innerHeight * 0.62 : window.innerHeight * 0.28,
    };
  }
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export function triggerScreenShake(heavy = false) {
  const stage = document.getElementById('arena-stage') || document.getElementById('board');
  if (!stage) return;
  stage.classList.remove('vfx-shake', 'vfx-shake-heavy');
  void stage.offsetWidth;
  stage.classList.add(heavy ? 'vfx-shake-heavy' : 'vfx-shake');
  setTimeout(() => stage.classList.remove('vfx-shake', 'vfx-shake-heavy'), heavy ? 420 : 280);
}

function spawnParticle(p) {
  particles.push({
    x: p.x,
    y: p.y,
    px: p.x,
    py: p.y,
    vx: p.vx || 0,
    vy: p.vy || 0,
    drag: p.drag ?? 0.94,
    gravity: p.gravity ?? 0,
    size: p.size ?? 4,
    color: p.color || '#ffd94d',
    life: 0,
    maxLife: p.maxLife ?? 0.55,
    kind: p.kind || 'spark',
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 14,
  });
}

// --- Iconic Chain Link Drawing ---
function drawActiveChains(c, dt, nowSec) {
  if (activeChainNodes.length === 0) return;

  if (chainClearing) {
    chainFadeTimer -= dt;
    if (chainFadeTimer <= 0) {
      activeChainNodes.length = 0;
      chainClearing = false;
      return;
    }
  }

  const globalFade = chainClearing ? Math.max(0, Math.min(1, chainFadeTimer / 0.55)) : 1;

  // Refresh live coordinates for each node
  const pts = activeChainNodes.map((node) => {
    const live = getTargetCenter(node.loc);
    if (node.lastPt && Math.hypot(live.x - node.lastPt.x, live.y - node.lastPt.y) > 4) {
      node.lastPt = live;
    } else if (!node.lastPt) {
      node.lastPt = live;
    }
    return node.lastPt;
  });

  // 1. Draw glowing energy chain links between consecutive nodes
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 1; i < activeChainNodes.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const node = activeChainNodes[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) continue;

    const mx = (a.x + b.x) / 2 - (dy / dist) * Math.min(36, dist * 0.14);
    const my = (a.y + b.y) / 2 + (dx / dist) * Math.min(36, dist * 0.14);
    const isSolving = node.state === 'solving' || activeChainNodes[i - 1].state === 'solving';

    c.save();
    c.globalAlpha = globalFade * (node.state === 'done' ? 0.35 : 0.92);

    // Outer luminous beam
    c.strokeStyle = isSolving ? 'rgba(255, 217, 77, 0.55)' : 'rgba(47, 216, 247, 0.45)';
    c.lineWidth = isSolving ? 11 : 8;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.quadraticCurveTo(mx, my, b.x, b.y);
    c.stroke();

    // Marching segmented chain links
    c.strokeStyle = isSolving ? '#fef08a' : '#7dd3fc';
    c.lineWidth = 3.2;
    c.setLineDash([12, 8]);
    c.lineDashOffset = -nowSec * 90;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.quadraticCurveTo(mx, my, b.x, b.y);
    c.stroke();

    // Secondary counter-marching inner core
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.6;
    c.setLineDash([5, 15]);
    c.lineDashOffset = -nowSec * 130;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.quadraticCurveTo(mx, my, b.x, b.y);
    c.stroke();
    c.restore();
  }
  c.restore();

  // 2. Draw spinning metallic CHAIN N emblem at each card
  for (let i = 0; i < activeChainNodes.length; i++) {
    const node = activeChainNodes[i];
    node.age += dt;
    node.rot += dt * (node.state === 'solving' ? 4.2 : 1.65);

    const pt = pts[i];
    const pop = Math.min(1, node.age / 0.18);
    const scale = 0.65 + 0.35 * (1 - Math.pow(1 - pop, 3)) + (node.state === 'solving' ? 0.16 * Math.sin(node.age * 16) : 0);
    const nodeAlpha = globalFade * (node.state === 'done' ? 0.42 : 1);

    const isSolving = node.state === 'solving';
    const isNegated = node.state === 'negated';
    const primary = isNegated ? '#ef4444' : isSolving ? '#ffd94d' : '#2fd8f7';
    const secondary = isNegated ? '#fca5a5' : isSolving ? '#fef08a' : '#ffd94d';

    c.save();
    c.translate(pt.x, pt.y);
    c.scale(scale, scale);
    c.globalAlpha = nodeAlpha;

    // Dark translucent disc backing (source-over for crisp legibility over bright art)
    c.globalCompositeOperation = 'source-over';
    const bgGrad = c.createRadialGradient(0, 0, 6, 0, 0, 32);
    bgGrad.addColorStop(0, 'rgba(6, 12, 32, 0.92)');
    bgGrad.addColorStop(0.75, 'rgba(10, 18, 46, 0.78)');
    bgGrad.addColorStop(1, 'rgba(10, 18, 46, 0)');
    c.fillStyle = bgGrad;
    c.beginPath();
    c.arc(0, 0, 32, 0, Math.PI * 2);
    c.fill();

    // Glowing rings (additive)
    c.globalCompositeOperation = 'lighter';
    c.save();
    c.rotate(node.rot);
    c.strokeStyle = primary;
    c.lineWidth = 3;
    c.setLineDash([14, 7]);
    c.beginPath();
    c.arc(0, 0, 27, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    c.save();
    c.rotate(-node.rot * 1.4);
    c.strokeStyle = secondary;
    c.lineWidth = 2;
    c.setLineDash([6, 10]);
    c.beginPath();
    c.arc(0, 0, 21, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    // Crisp CHAIN + Number typography
    c.globalCompositeOperation = 'source-over';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = secondary;
    c.font = '900 9px system-ui, -apple-system, sans-serif';
    c.fillText('CHAIN', 0, -10);

    c.fillStyle = '#ffffff';
    c.shadowColor = primary;
    c.shadowBlur = 12;
    c.font = '900 22px system-ui, -apple-system, sans-serif';
    c.fillText(String(node.chain), 0, 6);
    c.shadowBlur = 0;

    c.restore();
  }
}

export function pushChainLink(loc, chainNum = 1, code = 0) {
  startLoop();
  chainClearing = false;
  chainFadeTimer = 0;
  // If a brand new Chain 1 starts, clear any lingering previous chain
  if (chainNum <= 1) {
    activeChainNodes.length = 0;
  }
  const existing = activeChainNodes.find((n) => n.chain === chainNum);
  const pt = getTargetCenter(loc);
  if (existing) {
    existing.loc = loc;
    existing.lastPt = pt;
    existing.state = 'active';
  } else {
    activeChainNodes.push({
      chain: chainNum,
      loc,
      code,
      lastPt: pt,
      state: 'active',
      age: 0,
      rot: chainNum * 0.7,
    });
  }
  playChainRippleVFX(loc, chainNum);
}

export function solveChainLink(chainNum) {
  if (!activeChainNodes.length) return;
  startLoop();
  const node = activeChainNodes.find((n) => n.chain === chainNum);
  if (node) {
    // Mark any higher chain links as done
    for (const n of activeChainNodes) {
      if (n.chain > chainNum) n.state = 'done';
    }
    node.state = 'solving';
    const pt = node.lastPt || getTargetCenter(node.loc);
    // Golden resolution pulse
    effects.push({
      age: 0,
      dur: 0.55,
      draw(c, t) {
        c.save();
        c.translate(pt.x, pt.y);
        c.strokeStyle = '#ffd94d';
        c.globalAlpha = Math.max(0, 1 - t) * 0.95;
        c.lineWidth = 4.5 * (1 - t) + 1;
        c.beginPath();
        c.arc(0, 0, 24 + t * 95, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      },
    });
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 85 + Math.random() * 165;
      spawnParticle({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.8 + Math.random() * 2.4,
        color: i % 2 === 0 ? '#ffd94d' : '#38bdf8',
        maxLife: 0.42 + Math.random() * 0.2,
        kind: 'spark',
      });
    }
  }
  if (chainNum <= 1) {
    chainClearing = true;
    chainFadeTimer = 0.85;
  }
}

export function negateChainLink(chainNum) {
  if (!activeChainNodes.length) return;
  startLoop();
  const node = activeChainNodes.find((n) => n.chain === chainNum);
  if (node) {
    node.state = 'negated';
    const pt = node.lastPt || getTargetCenter(node.loc);
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 200;
      spawnParticle({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3.4,
        color: i % 2 === 0 ? '#ef4444' : '#fca5a5',
        maxLife: 0.45,
        kind: 'shard',
      });
    }
  }
  if (chainNum <= 1) {
    chainClearing = true;
    chainFadeTimer = 0.7;
  }
}

export function clearChainLinks() {
  activeChainNodes.length = 0;
  chainClearing = false;
  chainFadeTimer = 0;
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  // Draw persistent active chain links & spinning badges first
  drawActiveChains(ctx, dt, now * 0.001);

  ctx.globalCompositeOperation = 'lighter';

  for (let i = effects.length - 1; i >= 0; i--) {
    const ef = effects[i];
    ef.age += dt;
    const t = Math.min(1, ef.age / ef.dur);
    ef.draw(ctx, t, dt);
    if (ef.age >= ef.dur) effects.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      particles.splice(i, 1);
      continue;
    }
    p.px = p.x;
    p.py = p.y;
    const step = dt * 60;
    p.vx *= Math.pow(p.drag, step);
    p.vy = p.vy * Math.pow(p.drag, step) + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;

    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, p.size * alpha);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.px - p.vx * 0.018, p.py - p.vy * 0.018);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    } else if (p.kind === 'shard') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      const s = p.size * (0.4 + 0.6 * alpha);
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.4);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(0, s * 1.2);
      ctx.lineTo(-s * 0.7, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.2);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, p.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (effects.length === 0 && particles.length === 0 && activeChainNodes.length === 0) {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    canvas.style.display = 'none';
    running = false;
    return;
  }
  requestAnimationFrame(tick);
}

export function playSummonVFX(loc, kind = 'normal') {
  startLoop();
  const pt = getTargetCenter(loc);

  if (kind === 'synchro') {
    triggerScreenShake(true);
    effects.push({
      age: 0,
      dur: 0.95,
      draw(c, t) {
        c.save();
        const beamAlpha = t < 0.25 ? t / 0.25 : Math.max(0, 1 - (t - 0.25) / 0.75);
        const bw = 96 * (0.4 + 0.8 * Math.sin(Math.min(1, t * 2) * Math.PI * 0.5));
        const gBeam = c.createLinearGradient(pt.x - bw, 0, pt.x + bw, 0);
        gBeam.addColorStop(0, 'rgba(47,216,247,0)');
        gBeam.addColorStop(0.25, `rgba(74,222,128,${0.55 * beamAlpha})`);
        gBeam.addColorStop(0.5, `rgba(255,255,255,${0.95 * beamAlpha})`);
        gBeam.addColorStop(0.75, `rgba(47,216,247,${0.55 * beamAlpha})`);
        gBeam.addColorStop(1, 'rgba(47,216,247,0)');
        c.fillStyle = gBeam;
        c.fillRect(pt.x - bw, 0, bw * 2, window.innerHeight);

        const colors = ['#4ade80', '#2fd8f7', '#fef08a'];
        for (let r = 0; r < 3; r++) {
          const rt = Math.max(0, Math.min(1, (t - r * 0.08) / 0.78));
          if (rt <= 0) continue;
          const a = Math.sin(rt * Math.PI);
          const rx = 55 + rt * 135;
          const ry = rx * 0.36;
          c.save();
          c.translate(pt.x, pt.y - r * 14);
          c.strokeStyle = colors[r];
          c.globalAlpha = a * 0.92;
          c.lineWidth = 4.5 - rt * 2.5;
          c.beginPath();
          c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }

        const flareR = 120 * Math.sin(t * Math.PI);
        const gf = c.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, Math.max(1, flareR));
        gf.addColorStop(0, `rgba(255,255,255,${0.95 * (1 - t)})`);
        gf.addColorStop(0.4, `rgba(74,222,128,${0.65 * (1 - t)})`);
        gf.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gf;
        c.beginPath();
        c.arc(pt.x, pt.y, Math.max(1, flareR), 0, Math.PI * 2);
        c.fill();
        c.restore();
      },
    });
    for (let i = 0; i < 36; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 270;
      spawnParticle({
        x: pt.x + (Math.random() - 0.5) * 40,
        y: pt.y + (Math.random() - 0.5) * 20,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.55 - 120,
        size: 3 + Math.random() * 4,
        color: i % 2 === 0 ? '#4ade80' : '#38bdf8',
        maxLife: 0.65 + Math.random() * 0.4,
        kind: i % 3 === 0 ? 'orb' : 'spark',
      });
    }
    return;
  }

  if (kind === 'fusion') {
    triggerScreenShake(true);
    effects.push({
      age: 0,
      dur: 0.88,
      draw(c, t) {
        c.save();
        c.translate(pt.x, pt.y);
        const alpha = Math.sin(t * Math.PI);
        for (let arm = 0; arm < 2; arm++) {
          c.strokeStyle = arm === 0 ? '#c084fc' : '#38bdf8';
          c.globalAlpha = alpha * 0.9;
          c.lineWidth = 4;
          c.beginPath();
          for (let s = 0; s < 26; s++) {
            const p = s / 25;
            const r = (1 - t * 0.55) * (15 + p * 125);
            const ang = p * Math.PI * 2.5 + t * 9 + arm * Math.PI;
            const x = Math.cos(ang) * r;
            const y = Math.sin(ang) * r * 0.62;
            if (s === 0) c.moveTo(x, y);
            else c.lineTo(x, y);
          }
          c.stroke();
        }
        c.restore();
      },
    });
    for (let i = 0; i < 28; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 220;
      spawnParticle({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.65,
        size: 3.5 + Math.random() * 3.5,
        color: i % 2 === 0 ? '#c084fc' : '#60a5fa',
        maxLife: 0.55 + Math.random() * 0.35,
        kind: 'orb',
      });
    }
    return;
  }

  effects.push({
    age: 0,
    dur: 0.62,
    draw(c, t) {
      const a = 1 - t;
      c.save();
      c.translate(pt.x, pt.y);
      c.strokeStyle = '#ffd94d';
      c.globalAlpha = a * 0.9;
      c.lineWidth = 4 * a + 1;
      c.beginPath();
      c.ellipse(0, 0, 26 + t * 100, (26 + t * 100) * 0.52, 0, 0, Math.PI * 2);
      c.stroke();

      const pw = 48 * (1 - t * 0.4);
      const gp = c.createLinearGradient(0, 30, 0, -170);
      gp.addColorStop(0, `rgba(255,217,77,${0.6 * a})`);
      gp.addColorStop(0.5, `rgba(47,216,247,${0.28 * a})`);
      gp.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gp;
      c.fillRect(-pw / 2, -170, pw, 200);
      c.restore();
    },
  });
  for (let i = 0; i < 20; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 60 + Math.random() * 170;
    spawnParticle({
      x: pt.x + (Math.random() - 0.5) * 30,
      y: pt.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.5 - 60,
      size: 2.5 + Math.random() * 3,
      color: i % 3 === 0 ? '#2fd8f7' : '#ffd94d',
      maxLife: 0.48 + Math.random() * 0.3,
      kind: 'spark',
    });
  }
}

export function playAttackImpactVFX(toLoc, direct = false, controller = 0, fromLoc = null) {
  startLoop();
  const pt = direct
    ? {
        x: window.innerWidth / 2,
        y: controller === 0 ? window.innerHeight * 0.14 : window.innerHeight * 0.72,
      }
    : getTargetCenter(toLoc);

  triggerScreenShake(true);

  if (fromLoc) {
    const fp = getTargetCenter(fromLoc);
    effects.push({
      age: 0,
      dur: 0.28,
      draw(c, t) {
        const a = 1 - t;
        c.save();
        const grad = c.createLinearGradient(fp.x, fp.y, pt.x, pt.y);
        grad.addColorStop(0, 'rgba(255,217,77,0)');
        grad.addColorStop(0.65, `rgba(239,68,68,${0.85 * a})`);
        grad.addColorStop(1, `rgba(255,255,255,${a})`);
        c.strokeStyle = grad;
        c.lineWidth = 7 * a + 1.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(fp.x, fp.y);
        c.lineTo(pt.x, pt.y);
        c.stroke();
        c.restore();
      },
    });
  }

  const slashAngle = (Math.random() - 0.5) * 0.5 - 0.45;
  effects.push({
    age: 0,
    dur: 0.52,
    draw(c, t) {
      const a = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      c.save();
      c.translate(pt.x, pt.y);

      const rad = 35 + t * 125;
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rad);
      g.addColorStop(0, `rgba(255,255,255,${0.95 * a})`);
      g.addColorStop(0.32, `rgba(254,240,138,${0.75 * a})`);
      g.addColorStop(0.62, `rgba(239,68,68,${0.45 * a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, rad, 0, Math.PI * 2);
      c.fill();

      c.rotate(slashAngle);
      const len = 135 * (0.55 + 0.65 * t);
      c.globalAlpha = a;
      c.fillStyle = '#ffffff';
      c.shadowColor = '#ef4444';
      c.shadowBlur = 22;
      c.beginPath();
      c.moveTo(-len, 0);
      c.quadraticCurveTo(0, -34 * a, len, 0);
      c.quadraticCurveTo(0, -8 * a, -len, 0);
      c.fill();

      c.rotate(1.38);
      c.fillStyle = '#fde047';
      c.beginPath();
      c.moveTo(-len * 0.72, 0);
      c.quadraticCurveTo(0, -16 * a, len * 0.72, 0);
      c.quadraticCurveTo(0, -4 * a, -len * 0.72, 0);
      c.fill();

      c.shadowBlur = 0;
      c.strokeStyle = `rgba(255,217,77,${0.85 * a})`;
      c.lineWidth = 3.5 * a;
      c.beginPath();
      c.arc(0, 0, 20 + t * 145, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    },
  });

  for (let i = 0; i < 36; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 140 + Math.random() * 440;
    spawnParticle({
      x: pt.x,
      y: pt.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      gravity: 220,
      drag: 0.92,
      size: i % 4 === 0 ? 5.5 : 3.2,
      color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : '#fb7185',
      maxLife: 0.42 + Math.random() * 0.36,
      kind: i % 4 === 0 ? 'shard' : 'spark',
    });
  }
}

export function playChainRippleVFX(loc, chainNum = 1) {
  startLoop();
  const pt = getTargetCenter(loc);
  effects.push({
    age: 0,
    dur: 0.65,
    draw(c, t) {
      c.save();
      c.translate(pt.x, pt.y);
      for (let k = 0; k < 2; k++) {
        const kt = Math.max(0, t - k * 0.14);
        if (kt <= 0) continue;
        const r = 18 + kt * 115;
        c.strokeStyle = k === 0 ? '#2fd8f7' : '#ffd94d';
        c.globalAlpha = Math.max(0, 1 - kt) * 0.9;
        c.lineWidth = 3.5 * (1 - kt) + 1;
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    },
  });
  for (let i = 0; i < 14 + Math.min(chainNum * 3, 12); i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 70 + Math.random() * 160;
    spawnParticle({
      x: pt.x,
      y: pt.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: 2.8 + Math.random() * 2.5,
      color: '#38bdf8',
      maxLife: 0.45 + Math.random() * 0.25,
      kind: 'orb',
    });
  }
}
