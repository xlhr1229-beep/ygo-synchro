/**
 * 4 High-Craft Duel Arena Themes (2.5D perspective board + atmosphere)
 * Stored in localStorage and designed to sync easily in future PvP mode.
 */

const THEME_KEY = 'ygo_synchro_theme_v2';

export const DUEL_THEMES = [
  {
    id: 'forest',
    name: '森林遗迹',
    desc: '经典青石遗迹棋盘 · 金翠灵光',
    swatch: 'linear-gradient(135deg,#1d4ed8,#059669,#d97706)',
  },
  {
    id: 'synchro',
    name: '星尘赛博',
    desc: '5D\'s 新童实野霓虹蓝金科技盘面',
    swatch: 'linear-gradient(135deg,#0284c7,#2fd8f7,#facc15)',
  },
  {
    id: 'dark',
    name: '暗黑神殿',
    desc: '黑魔导紫金大理石 · 秘术符文',
    swatch: 'linear-gradient(135deg,#581c87,#a855f7,#eab308)',
  },
  {
    id: 'crimson',
    name: '炽焰红莲',
    desc: '黑曜石熔岩战盘 · 红莲王者气场',
    swatch: 'linear-gradient(135deg,#7f1d1d,#ef4444,#f59e0b)',
  },
];

export function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved && DUEL_THEMES.some((t) => t.id === saved)) return saved;
  } catch {}
  return 'synchro';
}

export function applyTheme(themeId) {
  const valid = DUEL_THEMES.some((t) => t.id === themeId) ? themeId : 'synchro';
  document.documentElement.dataset.theme = valid;
  try {
    localStorage.setItem(THEME_KEY, valid);
  } catch {}
  return valid;
}
