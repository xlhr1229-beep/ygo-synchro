import { YgoAudio } from './audio.js';

/**
 * Master Duel style Ace Monster Cut-in overlay for classic 5D's & DM/GX monsters.
 */

export const ACE_CUTINS = {
  44508094: {
    name: '星尘龙',
    tag: '同调召唤 · SYNCHRO',
    quote: '聚集的祈愿将成为新生的闪耀之星！化作光芒闪耀的道路吧！同调召唤！飞翔吧，星尘龙！',
    color: '#2fd8f7',
    glow: 'rgba(47,216,247,.75)',
  },
  61257789: {
    name: '星尘龙 / 爆裂体',
    tag: '爆裂召唤 · ASSAULT MODE',
    quote: '超越极限的光辉啊，以爆裂之力粉碎一切阻碍！降临吧，星尘龙/爆裂体！',
    color: '#7dd3fc',
    glow: 'rgba(125,211,252,.82)',
  },
  70902743: {
    name: '红莲魔龙',
    tag: '同调召唤 · SYNCHRO',
    quote: '王者的鼓动，现在就在此刻列阵！天地鸣动之力，尽收眼底！同调召唤！吾之灵魂，红莲魔龙！',
    color: '#ef4444',
    glow: 'rgba(239,68,68,.8)',
  },
  73580471: {
    name: '黑蔷薇龙',
    tag: '同调召唤 · SYNCHRO',
    quote: '冰冷的火焰将世界尽数吞噬，漆黑之花啊，绽放吧！同调召唤！显现吧，黑蔷薇龙！',
    color: '#f43f5e',
    glow: 'rgba(244,63,94,.78)',
  },
  52687916: {
    name: '冰结界之龙 三叉龙',
    tag: '同调召唤 · SYNCHRO',
    quote: '极寒的封印解开，三首冰龙冻结天地万物！同调召唤！冰结界之龙 三叉龙！',
    color: '#38bdf8',
    glow: 'rgba(56,189,248,.82)',
  },
  50321796: {
    name: '冰结界之龙 光枪龙',
    tag: '同调召唤 · SYNCHRO',
    quote: '贯通冰原的绝对零度之枪！同调召唤！冰结界之龙 光枪龙！',
    color: '#0ea5e9',
    glow: 'rgba(14,165,233,.78)',
  },
  76774528: {
    name: '废铁龙',
    tag: '同调召唤 · SYNCHRO',
    quote: '钢铁残骸中苏醒的狂暴巨龙！以破灭为代价撕裂战场！同调召唤！废铁龙！',
    color: '#f59e0b',
    glow: 'rgba(245,158,11,.78)',
  },
  60800381: {
    name: '废品战士',
    tag: '同调召唤 · SYNCHRO',
    quote: '聚集的星光将唤起新的力量！化作光芒闪耀的道路吧！同调召唤！现身吧，废品战士！',
    color: '#fbbf24',
    glow: 'rgba(251,191,36,.75)',
  },
  33236860: {
    name: '黑羽 - 孤高之银风鸦',
    tag: '同调召唤 · SYNCHRO',
    quote: '漆黑之旋风啊，化作秘藏于心的翼之刃！同调召唤！黑羽-孤高之银风鸦！',
    color: '#a855f7',
    glow: 'rgba(168,85,247,.78)',
  },
  25862681: {
    name: '古代妖精龙',
    tag: '同调召唤 · SYNCHRO',
    quote: '神圣的守护之光，此刻交织成永恒的生命！同调召唤！降临吧，古代妖精龙！',
    color: '#4ade80',
    glow: 'rgba(74,222,128,.75)',
  },
  89631139: {
    name: '青眼白龙',
    tag: '王牌降临 · LEGEND',
    quote: '以高傲的毁灭疾风白光席卷一切！现身吧，我最强的仆人——青眼白龙！',
    color: '#60a5fa',
    glow: 'rgba(96,165,250,.85)',
  },
  23995346: {
    name: '青眼究极龙',
    tag: '融合召唤 · FUSION',
    quote: '三头青眼融为一体，凌驾于所有怪兽之上的究极传说！融合召唤！青眼究极龙！',
    color: '#38bdf8',
    glow: 'rgba(56,189,248,.9)',
  },
  99267150: {
    name: '五神龙',
    tag: '融合召唤 · FUSION',
    quote: '五龙之力汇聚于此，超越神域的 5000 攻击力！降临吧，五神龙！',
    color: '#facc15',
    glow: 'rgba(250,204,21,.85)',
  },
  46986414: {
    name: '黑魔术师',
    tag: '王牌降临 · LEGEND',
    quote: '黑魔导的奥义在此显现！出来吧，我最信赖的伙伴——黑魔术师！',
    color: '#c084fc',
    glow: 'rgba(192,132,252,.82)',
  },
  98502113: {
    name: '超魔导剑士 - 黑魔导剑士',
    tag: '融合召唤 · FUSION',
    quote: '黑魔术与屠龙之剑的终极融合！融合召唤！超魔导剑士-黑魔导剑士！',
    color: '#a855f7',
    glow: 'rgba(168,85,247,.85)',
  },
  40737112: {
    name: '混沌之黑魔术师',
    tag: '混沌降临 · CHAOS',
    quote: '从混沌的彼岸苏醒，统御一切魔法的终极贤者！混沌之黑魔术师！',
    color: '#818cf8',
    glow: 'rgba(129,140,248,.82)',
  },
  74677422: {
    name: '真红眼黑龙',
    tag: '王牌降临 · LEGEND',
    quote: '沉睡于漆黑中的无限可能性，燃烧吧黑炎！真红眼黑龙！',
    color: '#dc2626',
    glow: 'rgba(220,38,38,.82)',
  },
  88264978: {
    name: '真红眼暗钢龙',
    tag: '龙族统帅 · SPECIAL',
    quote: '覆盖漆黑装甲的龙族霸主，号令墓地与手牌的巨龙齐鸣！真红眼暗钢龙！',
    color: '#ef4444',
    glow: 'rgba(239,68,68,.82)',
  },
  90660762: {
    name: '流星黑龙',
    tag: '融合召唤 · FUSION',
    quote: '真红眼黑龙与流星之龙的炽热共鸣！融合召唤！流星黑龙！',
    color: '#f97316',
    glow: 'rgba(249,115,22,.85)',
  },
  35809262: {
    name: '元素英雄 火焰翼侠',
    tag: '融合召唤 · FUSION',
    quote: '羽翼侠与爆热女郎的英雄融合！天空的烈焰啊，融合召唤！元素英雄 火焰翼侠！',
    color: '#f97316',
    glow: 'rgba(249,115,22,.82)',
  },
  25366484: {
    name: '元素英雄 闪光火焰翼侠',
    tag: '融合召唤 · FUSION',
    quote: '闪耀吧，突破天际的英雄之光！融合召唤！元素英雄 闪光火焰翼侠！',
    color: '#fbbf24',
    glow: 'rgba(251,191,36,.85)',
  },
  40854197: {
    name: '元素英雄 绝对零度侠',
    tag: '融合召唤 · FUSION',
    quote: '将战场彻底冰封的绝对寒气！融合召唤！元素英雄 绝对零度侠！',
    color: '#22d3ee',
    glow: 'rgba(34,211,238,.85)',
  },
  3642509: {
    name: '元素英雄 大龙卷侠',
    tag: '融合召唤 · FUSION',
    quote: '席卷一切敌军的狂暴风暴！融合召唤！元素英雄 大龙卷侠！',
    color: '#34d399',
    glow: 'rgba(52,211,153,.82)',
  },
};

export function playAceCutIn(code, { controller = 0, sound = true, cardImg } = {}) {
  const meta = ACE_CUTINS[code];
  if (!meta) return Promise.resolve();

  const overlay = document.getElementById('ace-cutin');
  if (!overlay) return Promise.resolve();

  if (sound) {
    if (meta.tag.includes('SYNCHRO') || meta.tag.includes('FUSION') || meta.tag.includes('ASSAULT')) {
      YgoAudio.playSfx('synchro', 1.0);
    } else {
      YgoAudio.playSfx('summon', 0.96);
    }
  }

  overlay.style.setProperty('--cutin-color', meta.color);
  overlay.style.setProperty('--cutin-glow', meta.glow);

  const imgSrc = cardImg ? cardImg(code) : `https://cdn.233.momobako.com/ygopro/pics/${code}.jpg`;
  const sideLabel = controller === 0 ? 'YOUR ACE MONSTER' : 'OPPONENT ACE MONSTER';

  overlay.innerHTML = `
    <div class="cutin-ring"></div>
    <div class="cutin-slash">
      <div class="cutin-card-wrap">
        <img src="${imgSrc}" alt="${meta.name}" onerror="this.onerror=null;this.src='https://images.ygoprodeck.com/images/cards_small/${code}.jpg'" />
      </div>
      <div class="cutin-info">
        <div class="cutin-meta">${sideLabel} · ${meta.tag}</div>
        <div class="cutin-name">${meta.name}</div>
        <div class="cutin-quote">「${meta.quote}」</div>
        <div class="cutin-skip">点击任意处跳过</div>
      </div>
    </div>
  `;

  overlay.classList.add('show');

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      overlay.classList.remove('show');
      overlay.removeEventListener('click', finish);
      resolve();
    };
    overlay.addEventListener('click', finish);
    setTimeout(finish, 1700);
  });
}
