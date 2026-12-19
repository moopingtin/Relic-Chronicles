'use strict';
// Secret mode: The Hue Chromacles.
// Type the code on the title screen after the Demon King has fallen to unlock it.
// It adds a fight against Irene, the clean-white mother of Blue, Red and Yellow, whose Eye shines every colour.

const SECRET_CODE = 'RINKGAMEZ'; // spaces and letter case are ignored when checking
const CREDITS_CODE = 'FEDITS';    // plays the end credits from the title screen, any time
const IRENE_NAME = 'Irene, Mother of Colors';
const IRENE_THEME = { sky: ['#120f24', '#3d3570'], tile: '#cfd3e6', top: '#ffffff', dark: '#a9aec8', hazard: 'none', far: 'prisms', near: 'motes' };

// She fights with the colours of her three children, one after another.
const IRENE_PHASES = [null,
  { name: 'Azure Grace', color: '#4fc3ff', minion: 'blue', moves: ['iceVolley', 'shieldWall', 'summonHealers', 'prismBurst'],
    hint: 'Blue, like Hesha: ice and shields. Wait out her ice wall, then strike.' },
  { name: 'Crimson Fury', color: '#ff3b30', minion: 'red', moves: ['charge', 'combo', 'shockSlam', 'prismBurst'],
    hint: 'Red, like Kragmor: she rushes in. Jump her shockwaves and hit her after a charge.' },
  { name: 'Golden Storm', color: '#ffd83a', minion: 'yellow', moves: ['arrowFan', 'lightning', 'orbs', 'prismBurst'],
    hint: 'Yellow, like Auryx: she sees where you are going. Keep changing direction.' },
];

const IRENE_INTRO = [
  'So you are the one who carried my children\'s light back out of the dark.',
  'I am Irene. Hesha, Kragmor and Auryx were born from my colors, and every hue in this world began with me.',
  'Their Eyes are strong in your hands. But borrowed strength is not proven strength.',
  'Show me. Face all three of my colors, one after another, and we will see if you are worthy of them.',
];
const IRENE_OUTRO = [
  'Enough. You did not flinch, not once.',
  'Hesha\'s patience, Kragmor\'s fire, Auryx\'s foresight. I saw all three in you today.',
  'Take my Eye. It holds all three of my children\'s colors: Hesha\'s frost, Kragmor\'s force, and Auryx\'s aim.',
  'Go with my blessing, little seeker. The world is brighter for having you in it.',
];

// ---------- the code bar ----------
const CODE_RECT = { x: VW / 2 - 160, y: 410, w: 320, h: 32 };
function normCode(s) { return s.toUpperCase().replace(/\s+/g, ''); }
function gameTitle() { return G.save.hue ? 'The Hue Chromacles' : 'RelicChronicles'; }
function applyTitle() { document.title = gameTitle(); }

// Called from the keydown listener while the code bar has focus.
function codeKey(e) {
  const C = G.code;
  if (e.key === 'Enter') submitCode();
  else if (e.key === 'Escape') C.focus = false;
  else if (e.key === 'Backspace') C.text = C.text.slice(0, -1);
  else if (e.key.length === 1 && /[a-z0-9 ]/i.test(e.key) && C.text.length < 24) C.text += e.key.toUpperCase();
  e.preventDefault();
}
function submitCode() {
  const C = G.code, v = normCode(C.text);
  C.text = '';
  if (!v) return;
  sfx('click');
  if (v === LEVEL_CODE) { // Daisynth's hidden level
    C.focus = false; G.msg = null;
    startLevel('pink');
    return;
  }
  if (v === REUNION_CODE) {
    if (!G.save.eyes.pink) { G.msg = { text: 'The code hums softly, then goes quiet. It has not been earned yet.', t: 3.5 }; return; }
    C.focus = false; G.msg = null;
    startReunion();
    return;
  }
  if (v === CREDITS_CODE) {
    C.focus = false; G.msg = null;
    startCredits(() => { G.state = 'title'; G.stateT = 0; G.titleFade = 0.8; });
    return;
  }
  if (v !== SECRET_CODE) { G.msg = { text: 'Nothing happens. That is not a code.', t: 3 }; return; }
  if (!G.save.beaten) { G.msg = { text: 'The code flickers, then fades. Defeat the Demon King first.', t: 3.5 }; return; }
  if (G.save.hue) { G.msg = { text: 'The Hue Chromacles is already unlocked.', t: 3 }; return; }
  G.save.hue = true; writeSave(); applyTitle(); C.focus = false;
  G.msg = { text: 'The colors awaken. Welcome to The Hue Chromacles. Irene waits in the Sanctum.', t: 5 };
  sfx('eye');
}

function drawCodeBar(t) {
  const R = CODE_RECT, C = G.code;
  ctx.fillStyle = C.focus ? 'rgba(30,22,48,0.95)' : 'rgba(16,12,26,0.85)'; rr(ctx, R.x, R.y, R.w, R.h, 8); ctx.fill();
  ctx.strokeStyle = C.focus ? (G.save.hue ? hueAt(t) : '#ffd83a') : '#3a3350'; ctx.lineWidth = C.focus ? 2 : 1.5; ctx.stroke();
  body(ctx, 'CODE', R.x + 12, R.y + 21, 12, '#8d84a0', 'left', '800');
  const shown = C.text || (C.focus ? '' : 'Click to enter a secret code');
  body(ctx, shown, R.x + 58, R.y + 21, 14, C.text ? '#fff4d6' : '#5f5870', 'left', '800');
  if (C.focus && Math.floor(t * 2.5) % 2 === 0) {
    ctx.font = '800 14px "Nunito Sans", system-ui, sans-serif';
    ctx.fillStyle = '#fff4d6'; ctx.fillRect(R.x + 59 + ctx.measureText(C.text).width, R.y + 8, 2, 17);
  }
}

// ---------- the arena ----------
function buildIreneArena() {
  const W = 34, H = 17, g = 13;
  const L = newLevel('irene', W, H, IRENE_THEME);
  for (let x = 0; x < W; x++) fillCol(L, x, g, T.SOLID);
  for (let i = 0; i < 4; i++) { setTile(L, 6 + i, 10, T.PLAT); setTile(L, 24 + i, 10, T.PLAT); setTile(L, 15 + i, 7, T.PLAT); }
  L.start = { x: 3 * TILE, y: g * TILE };
  L.arenaX = 0; L.locked = true;
  L.arenaCheckpoint = L.start;
  L.bossSpawn = { x: (W - 9) * TILE, y: g * TILE };
  return L;
}

// ---------- the boss ----------
function makeIrene(x, groundTop) {
  const P1 = IRENE_PHASES[1], w = 60, h = 134;
  return bossBase({
    isIrene: true, type: 'irene', deity: 'irene', color: P1.color, name: IRENE_NAME,
    x, y: groundTop - h - 20, w, h, hp: 4400, maxHp: 4400, iq: 0.9, mult: 1.5, speed: 120, contact: 16,
    float: 20, timer: 1.6, moves: P1.moves.slice(), minionDeity: P1.minion, groundY: groundTop, phase: 1,
    update: updateIrene,
  });
}
function updateIrene(e, dt) {
  const r = e.hp / e.maxHp;
  if (e.phase === 1 && r <= 0.66) irenePhase(e, 2);
  else if (e.phase === 2 && r <= 0.33) irenePhase(e, 3);
  bossCore(e, dt);
}
function irenePhase(e, n) {
  const ph = IRENE_PHASES[n];
  e.phase = n; e.moves = ph.moves.slice(); e.cur = null; e.state = 'roar'; e.timer = 1.6;
  e.color = ph.color; e.minionDeity = ph.minion; e.shieldT = 0;
  if (n === 3) e.speed = 150;
  G.banner = { text: ph.name, sub: ph.hint, t: 3.5, max: 3.5 };
  G.projectiles = G.projectiles.filter(p => !p.hostile);
  for (const c of ['#4fc3ff', '#ff3b30', '#ffd83a']) addParticles(e.x + e.w / 2, e.y + e.h / 2, c, 16, 280);
  shake(12); sfx('boom');
}

// ---------- her Rainbow Eye: Prism Ray ----------
// Three bolts at once, one per child: blue freezes, red hits hard and knocks back, yellow homes in and pierces.
// Each uses its own colour as the damage source, so the Demon King's weak spots still apply.
POWERS.rainbow = {
  cd: 1.3,
  use(P) {
    const base = P.face > 0 ? 0 : Math.PI;
    playerShot(P, base - 0.12, 560, { dmg: 18, color: '#4fc3ff', kind: 'prism', src: 'blue', life: 1.4, r: 7,
      onHit: e => { if (!e.isBoss) e.frozen = Math.max(e.frozen || 0, 1.5); } });
    playerShot(P, base, 600, { dmg: 30, color: '#ff3b30', kind: 'prism', src: 'red', life: 1.4, r: 8, kbPow: 320 });
    playerShot(P, base + 0.12, 620, { dmg: 20, color: '#ffd83a', kind: 'prism', src: 'yellow', life: 1.6, r: 7, homing: 6, pierce: true, hit: new Set() });
    [523, 659, 784].forEach((f, i) => playTone(f, i * 0.05, 0.3, 0.05, 'sine'));
  },
};

// A ring of ice, fire and arrows: all three of her children's colours at once.
BOSS_MOVES.prismBurst = {
  tele: 0.6, rec: 0.6,
  run(e) {
    const kinds = ['ice', 'fire', 'arrow'];
    for (let i = 0; i < 12; i++) bossShoot(e, kinds[i % 3], i * Math.PI / 6 + e.anim, 250, { dmg: 9, grav: 0 });
    addParticles(e.x + e.w / 2, e.y + e.h * 0.35, '#ffffff', 20, 220); sfx('zap');
  },
};

function startIreneIntro() {
  const lines = IRENE_INTRO.map(text => ({ who: IRENE_NAME, color: '#ffffff', text, squid: 'irene' }));
  startDialog(lines, () => {
    G.state = 'level';
    G.banner = { text: IRENE_NAME, sub: IRENE_PHASES[1].name + ': ' + IRENE_PHASES[1].hint, t: 3.5, max: 3.5 };
  });
}
function onIreneDefeated(e) {
  G.boss = null; sfx('eye'); shake(16);
  for (const o of G.enemies) if (!o.dead) o.dead = true;
  G.projectiles = []; G.darkT = 0; G.allies = [];
  G.freed = { id: 'irene', x: e.x + e.w / 2, y: -80, ty: 200, t: 0 };
  G.state = 'freeing'; G.stateT = 0;
}
function afterIrene() {
  const lines = IRENE_OUTRO.map(text => ({ who: IRENE_NAME, color: '#ffffff', text, squid: 'irene' }));
  const R = DEITIES.rainbow;
  lines.splice(lines.length - 1, 0, { who: '', color: '#ffffff', text: `You received the Rainbow Eye of Irene! ${R.powerName}: ${R.powerDesc}. Press 8 to equip it.`, squid: 'irene' });
  lines.push({ who: '', color: '#ffffff', text: 'Irene\'s light washes over the land, and every color shines a little brighter. The Hue Chromacles is complete.', squid: 'irene' });
  startDialog(lines, () => { G.save.ireneBeaten = true; G.save.eyes.rainbow = true; G.lastPower = 'rainbow'; writeSave(); G.freed = null; G.victory = 'irene'; G.state = 'victory'; G.stateT = 0; });
}
