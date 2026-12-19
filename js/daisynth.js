'use strict';
// Hidden deity: Daisynth, the light-pink deity of seasons and music.
// Her level (Garden of Seasons) is only reachable with the code FLEV. Until you beat it she is just "???".
// Beating it gives you her Pink Eye (hotkey 7) and the code FCOM, which plays a reunion of every deity.

const LEVEL_CODE = 'FLEV';
const REUNION_CODE = 'FCOM';

// ---------- her champion: Cacophon, the Song Thief, a cursed conductor who drowned out her song ----------
CHAMPIONS.pink = { name: 'Cacophon, the Song Thief', w: 56, h: 80, hp: 300, speed: 80, contact: 14, moves: ['discord', 'iceVolley', 'lavaWave', 'summonSprouts'] };

// Spring: calls up two Bloom Sprites (at most two of its own at a time)
BOSS_MOVES.summonSprouts = {
  tele: 0.6, rec: 0.6,
  run(e) { if (G.enemies.filter(o => !o.dead && o.summoned && o.type === 'bloomsprite').length < 2) { spawnMinion('bloomsprite', e.x - 60, 'pink'); spawnMinion('bloomsprite', e.x + e.w + 60, 'pink'); } },
};

// ---------- her level's demons: one per season, each with a seasonal power ----------
ETYPES.bloomsprite = { name: 'Bloom Sprite', w: 26, h: 34, hp: 34, dmg: 11, speed: 70, ai: 'season', power: 'seeds', range: 460, keep: 230, cd: 2.6, windup: 0.45 };
ETYPES.sunsinger = { name: 'Sun Singer', w: 26, h: 38, hp: 36, dmg: 12, speed: 60, ai: 'season', power: 'sunbeam', range: 520, keep: 280, cd: 3.0, windup: 0.5 };
ETYPES.leafdrummer = { name: 'Leaf Drummer', w: 32, h: 42, hp: 56, dmg: 13, speed: 75, ai: 'season', power: 'leafGust', range: 380, keep: 170, cd: 2.4, windup: 0.5 };
ETYPES.frostchimer = { name: 'Frost Chimer', w: 30, h: 40, hp: 50, dmg: 12, speed: 65, ai: 'season', power: 'frostChime', range: 150, keep: 70, cd: 3.2, windup: 0.4 };

// Keep their distance, wind up (shows "!"), then use their season's power
AI.season = function (e, dt, dx, dy, dist) {
  e.contactMul = 0.5;
  if (e.state === 'windup') { e.vx = approach(e.vx, 0, 900 * dt); if (e.timer <= 0) { SEASON_POWERS[e.t.power](e); e.state = 'recover'; e.timer = 0.5; } return; }
  if (e.state === 'recover') { e.vx = approach(e.vx, 0, 900 * dt); if (e.timer <= 0) e.state = 'chase'; return; }
  const adx = Math.abs(dx), keep = e.t.keep;
  let dir = 0;
  if (adx < keep - 60 && e.iq >= 0.4) dir = -sign(dx); else if (adx > keep + 80) dir = sign(dx);
  walk(e, dir, e.speed, dt);
  e.face = sign(dx) || e.face;
  if (e.cd <= 0 && dist < e.t.range && Math.abs(dy) < 220) { e.state = 'windup'; e.timer = e.t.windup; e.cd = e.t.cd * rand(0.85, 1.15); }
};

const SEASON_POWERS = {
  // Spring: lob a seed that sprouts thorny brambles where it lands
  seeds(e) {
    const P = G.player, sx = e.x + e.w / 2, sy = e.y + e.h * 0.3, tx = P.x + P.w / 2 + P.vx * 0.4 * e.iq, tt = 0.9;
    G.projectiles.push({ x: sx, y: sy, vx: (tx - sx) / tt, vy: (P.y + P.h - sy - 0.5 * 900 * tt * tt) / tt, r: 5, color: PROJ.seed.color, kind: 'seed',
      hostile: true, dmg: edmg(e) * 0.6, life: 3, grav: 900, onLand: (p, gy) => fxBramble(p.x, gy !== undefined ? gy : Math.floor(p.y / TILE) * TILE, edmg(e) * 0.5, 3.2) });
    playTone(1047, 0, 0.18, 0.05); playTone(1319, 0.08, 0.2, 0.05);
  },
  // Summer: a sung note, then a sunbeam on where you are heading
  sunbeam(e) {
    const P = G.player;
    fxLightning(P.x + P.w / 2 + P.vx * 0.45 * e.iq, 0.8, edmg(e) * 1.2, true, 'yellow', { style: 'sun' });
    playTone(784, 0, 0.7, 0.05, 'sine');
  },
  // Autumn: a drum beat and a fluttering gust of leaves that knocks you back
  leafGust(e) {
    const sx = e.x + e.w / 2 + e.face * 14;
    [0.3, 0.55, 0.8].forEach((k, i) => G.projectiles.push({ x: sx, y: e.y + e.h * k, vx: e.face * (300 + i * 30), vy: 0, r: 6, color: i === 1 ? '#c8442a' : PROJ.leaf.color,
      kind: 'leaf', hostile: true, dmg: edmg(e) * 0.8, life: 2.2, wave: 70 + i * 20, kb: 460 }));
    playTone(110, 0, 0.12, 0.09, 'square'); playTone(98, 0.14, 0.12, 0.09, 'square');
  },
  // Winter: ring a chime, and a ring of frost spreads out around it
  frostChime(e) {
    fxFrostRing(e.x + e.w / 2, e.y + e.h * 0.6, 135, 0.55, edmg(e));
    playTone(1568, 0, 0.6, 0.05, 'sine'); playTone(2093, 0.05, 0.5, 0.03, 'sine');
  },
};

// Which season each of Cacophon's attacks belongs to (his wreath and cloak follow it)
const CACOPHON_SEASON = { summonSprouts: 'spring', lavaWave: 'summer', discord: 'autumn', iceVolley: 'winter' };

// A ring of sour notes
BOSS_MOVES.discord = {
  tele: 0.5, rec: 0.6,
  run(e) {
    for (let i = 0; i < 10; i++) bossShoot(e, 'note', i * Math.PI / 5 + e.anim, 230, { dmg: 9 });
    [233, 247, 262].forEach((f, i) => playTone(f, i * 0.06, 0.25, 0.05, 'sawtooth')); // a clashing chord
  },
};

// ---------- her Eye power: Song of Seasons ----------
// Each use fires three notes (10 damage each) and plays the next three notes of her tune.
const DAISY_TUNE = [659, 784, 880, 784, 659, 587, 523, 587, 659, 784, 659, 587, 523, 587, 523, 440, 494, 523];
POWERS.pink = {
  cd: 0.45,
  use(P) {
    const base = P.face > 0 ? 0 : Math.PI;
    [-0.13, 0, 0.13].forEach((da, i) => {
      playerShot(P, base + da, 470 + i * 25, { dmg: 10, color: '#ff9ccf', kind: 'note', src: 'pink', life: 1.3, r: 6, bob: Math.random() * 6 });
      const n = P.tuneIdx || 0;
      playTone(DAISY_TUNE[n % DAISY_TUNE.length], i * 0.09, 0.26, 0.07, 'triangle');
      P.tuneIdx = n + 1;
    });
  },
};

// ---------- after her level ----------
function afterDaisynth() {
  const d = DEITIES.pink, pink = d.color, firstTime = !G.save.eyes.pink;
  const L = (who, text) => ({ who, color: pink, text, squid: 'pink' });
  const lines = [
    L('???', 'Is it... over? The noise has stopped. I can hear the seasons changing again.'),
    L('???', 'Thank you, seeker. Cacophon drowned out my song for so long that the others forgot I was ever here.'),
    L('???', 'Oh! Where are my manners? I have not even told you who I am.'),
    L('Daisynth, the Songkeeper', 'I am Daisynth, the deity of seasons and music. Spring\'s first bloom, winter\'s last snowfall, and every song in between.'),
    L('Daisynth, the Songkeeper', 'Long ago I drifted away from the other six. I miss them terribly. I want to reconnect with all of them and sing together again.'),
    L('Daisynth, the Songkeeper', 'Take my Eye. When you use it, my notes will fly three at a time, and my song will play.'),
    { who: '', color: pink, text: `You received the Pink Eye of Daisynth! ${d.powerName}: ${d.powerDesc}. Press 7 to equip it.`, squid: 'pink' },
    L('Daisynth, the Songkeeper', 'And take this, too. When you are ready, enter the code FCOM on the title screen, and we will all meet again at last.'),
  ];
  startDialog(lines, () => {
    G.save.eyes.pink = true; G.lastPower = 'pink'; writeSave();
    G.freed = null; toSanctum();
    G.msg = { text: firstTime ? 'Pink Eye obtained! Press 7 to equip it. New code: FCOM' : 'Daisynth hums you a thank-you. (Code: FCOM)', t: 5 };
  });
}

// ---------- the reunion (code FCOM) ----------
function startReunion() {
  const N = id => DEITIES[id].name, C = id => DEITIES[id].color;
  const S = (id, text) => ({ who: N(id), color: C(id), text, squid: id });
  const lines = [
    { who: '', color: '#ffd6ea', text: 'The six deities gather in the Sanctum. A soft melody drifts in on a warm breeze.' },
    S('pink', 'Hello, everyone. It has been... a very long time. Do you remember me?'),
    S('yellow', 'Daisynth. Of course. I foresaw this reunion nine thousand years ago. You are humming a different song than I predicted, though.'),
    S('red', 'DAISYNTH! Where have you BEEN? I would have charged through every season to find you!'),
    S('pink', 'I know you would have, Kragmor. That is exactly why I never told you where I was.'),
    S('blue', 'Come here, let me look at you. You sound tired. Have you been resting? Eating? Singing?'),
    S('pink', 'Not singing. Cacophon sealed my song away. The seasons kept turning, but nobody could hear them change.'),
    S('orange', 'Me remember you! You make flowers grow. Then me burn flowers by accident. Sorry.'),
    S('pink', 'Oh, Pyrok. Ash makes the best soil. Spring always forgave you.'),
    S('green', 'Fascinating. The seasons are a cycle of change, and change is my specialty. We should collaborate. I have... questions.'),
    S('purple', 'I knew where you were all along, of course. I simply wanted to see who would come looking.'),
    S('pink', 'And someone did. A seeker with six borrowed Eyes and a very stubborn heart.'),
  ];
  if (G.save.hue) lines.push({ who: IRENE_NAME, color: '#ffffff', text: 'My children, and my children\'s dearest friend. It warms me to see every color in one place again.', squid: 'irene' });
  lines.push(
    S('pink', 'Then let us never drift apart again. Every season, every song, all of us together.'),
    { who: 'Everyone', color: '#ffffff', text: 'Together!' },
    { who: '', color: '#ffd6ea', text: 'And for the first time in an age, the Sanctum filled with music.' },
  );
  G.scene = 'reunion';
  startDialog(lines, () => { G.scene = null; G.state = 'title'; G.stateT = 0; G.titleFade = 0.8; });
  DAISY_TUNE.slice(0, 6).forEach((f, i) => playTone(f, 0.3 + i * 0.22, 0.3, 0.05));
}

const REUNION_SPOTS = { yellow: -3, red: -2, blue: -1, pink: 0, orange: 1, green: 2, purple: 3 };
function drawReunion(t) {
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#1d0f2a'); g.addColorStop(1, '#6b3a63');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 40; i++) { // drifting petals
    const px = (hash01(i * 2.3) * VW + t * (10 + hash01(i) * 20)) % VW, py = (hash01(i * 6.1) * VH + t * (18 + hash01(i * 4) * 14)) % VH;
    ctx.fillStyle = `rgba(255,190,220,${0.25 + hash01(i * 7) * 0.4})`;
    ctx.beginPath(); ctx.ellipse(px, py, 4, 2.2, t + i, 0, Math.PI * 2); ctx.fill();
  }
  const D = G.dialog, speaking = D && D.lines[D.idx] ? D.lines[D.idx].squid : null;
  if (G.save.hue) drawDeitySquid(ctx, 'irene', VW / 2, 95, speaking === 'irene' ? 1.1 : 0.9, t);
  for (const id in REUNION_SPOTS) {
    const k = REUNION_SPOTS[id], x = VW / 2 + k * 118, y = 250 + Math.abs(k) * 12, on = speaking === id;
    if (on) { ctx.save(); ctx.globalAlpha = 0.35; glow(ctx, x, y, 46, DEITIES[id].color, 40); ctx.restore(); }
    drawDeitySquid(ctx, id, x, y, on ? 1.25 : 1.0, t + k);
  }
}
