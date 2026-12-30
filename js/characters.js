/**
 * Classic Anime Duelist Characters (Official Duel Links transparent portraits
 * with local bundled PNGs + Yugipedia fallback) + Interactive Emote Bubbles.
 * Pre-structured with { type: 'emote', sender, emoteId } for future PvP multiplayer!
 */

const CHAR_KEY = 'ygo_synchro_char_v3';

export const DUEL_CHARACTERS = [
  {
    id: 'stardust',
    name: '不动游星',
    title: '5D\'s · 星尘同调骑手',
    accent: '#2fd8f7',
    bg: 'linear-gradient(135deg,#0f294a,#1d4ed8)',
    avatar: './assets/avatars/stardust.png',
    fallbackUrl: 'https://img.yugipedia.com/0/09/YuseiFudo-DULI.png',
    npcReplies: ['加速同调，绝不退缩！', '这羁绊的力量不会输！', '精彩的一步，接招吧！'],
  },
  {
    id: 'crimson',
    name: '杰克·阿特拉斯',
    title: '5D\'s · 红莲王者',
    accent: '#ef4444',
    bg: 'linear-gradient(135deg,#450a0a,#b91c1c)',
    avatar: './assets/avatars/crimson.png',
    fallbackUrl: 'https://img.yugipedia.com/e/ef/JackAtlas-DULI.png',
    npcReplies: ['哼，王者只需用绝对力量碾碎一切！', '区区小计，休想拦住吾之灵魂！', '来吧，让我见识你的全力！'],
  },
  {
    id: 'rose',
    name: '十六夜秋',
    title: '5D\'s · 黑蔷薇魔女',
    accent: '#f43f5e',
    bg: 'linear-gradient(135deg,#4c0519,#be123c)',
    avatar: './assets/avatars/rose.png',
    fallbackUrl: 'https://img.yugipedia.com/0/0e/AkizaIzinski-DULI.png',
    npcReplies: ['漆黑之花，即将绽放。', '小心荆棘的反噬…', '不错的应对呢。'],
  },
  {
    id: 'blueeyes',
    name: '海马濑人',
    title: 'DM · 青眼白龙社长',
    accent: '#60a5fa',
    bg: 'linear-gradient(135deg,#0f172a,#1e40af)',
    avatar: './assets/avatars/blueeyes.png',
    fallbackUrl: 'https://img.yugipedia.com/b/b3/SetoKaiba-DULI.png',
    npcReplies: ['哼，无聊的把戏！全速前进！', '见识一下最强之龙的咆哮吧！', '你倒是有点决斗者的骨气。'],
  },
  {
    id: 'magician',
    name: '暗游戏',
    title: 'DM · 决斗之王',
    accent: '#c084fc',
    bg: 'linear-gradient(135deg,#2e1065,#6b21a8)',
    avatar: './assets/avatars/magician.png',
    fallbackUrl: 'https://img.yugipedia.com/c/c4/YamiYugi-DULI.png',
    npcReplies: ['我相信我的卡组与伙伴！', '正合我意，我的回合抽卡！', '真是一场令人热血沸腾的决斗！'],
  },
  {
    id: 'hero',
    name: '游城十代',
    title: 'GX · 元素英雄',
    accent: '#fb923c',
    bg: 'linear-gradient(135deg,#431407,#c2410c)',
    avatar: './assets/avatars/hero.png',
    fallbackUrl: 'https://img.yugipedia.com/a/af/JadenYuki-DULI.png',
    npcReplies: ['太燃了，这才叫真正的决斗！', 'Gotcha！这回合我上了！', '好险好险，差点就中招了！'],
  },
];

export const DUEL_EMOTES = [
  { id: 'duel', icon: '⚡', text: '决斗吧！' },
  { id: 'draw', icon: '🃏', text: '我的回合，抽卡！' },
  { id: 'ace', icon: '🔥', text: '见识我的王牌吧！' },
  { id: 'nice', icon: '👏', text: '好一招！' },
  { id: 'calc', icon: '😏', text: '正合我意！' },
  { id: 'shock', icon: '😱', text: '纳尼？！这也能行？' },
  { id: 'bringit', icon: '🛡', text: '放马过来！' },
  { id: 'gg', icon: '🤝', text: '承让了，精彩的决斗！' },
];

const DECK_TO_CHAR = {
  yusei: 'stardust',
  blackwing: 'crimson',
  plant: 'rose',
  blueeyes: 'blueeyes',
  darkmagician: 'magician',
  hero: 'hero',
  redeyes: 'crimson',
};

export function loadSelectedCharacter() {
  try {
    const id = localStorage.getItem(CHAR_KEY);
    if (id && DUEL_CHARACTERS.some((c) => c.id === id)) return id;
  } catch {}
  return 'stardust';
}

export function saveSelectedCharacter(id) {
  if (!DUEL_CHARACTERS.some((c) => c.id === id)) return;
  try {
    localStorage.setItem(CHAR_KEY, id);
  } catch {}
}

export function getCharacterById(id) {
  return DUEL_CHARACTERS.find((c) => c.id === id) || DUEL_CHARACTERS[0];
}

export function getNpcCharacterForDeck(deckId) {
  return getCharacterById(DECK_TO_CHAR[deckId] || 'crimson');
}

export function renderPortraitImgHtml(char, cls = 'char-portrait-img') {
  const src = (window.__INLINE_ASSETS__ && window.__INLINE_ASSETS__[char.avatar]) || char.avatar;
  return `<img class="${cls}" src="${src}" alt="${char.name}" referrerpolicy="no-referrer" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${char.fallbackUrl}';}else{this.style.display='none';}" />`;
}

const bubbleTimers = { 0: null, 1: null };

export function showEmoteBubble(controller, emoteOrText) {
  const bar = document.getElementById(controller === 0 ? 'my-info' : 'opp-info');
  if (!bar) return;

  const preset = DUEL_EMOTES.find((e) => e.id === emoteOrText);
  const label = preset ? `${preset.icon} ${preset.text}` : String(emoteOrText);

  let bubble = bar.querySelector('.emote-bubble');
  if (!bubble) {
    bubble = document.createElement('div');
    bubble.className = `emote-bubble ${controller === 0 ? 'mine' : 'opp'}`;
    bar.appendChild(bubble);
  }

  bubble.textContent = label;
  bubble.classList.remove('show');
  void bubble.offsetWidth;
  bubble.classList.add('show');

  clearTimeout(bubbleTimers[controller]);
  bubbleTimers[controller] = setTimeout(() => {
    bubble.classList.remove('show');
  }, 3000);
}
