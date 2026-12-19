'use strict';
// Champions (one per deity level) and the Demon King.
// Bosses pick moves from a list. Dumb bosses (Orange) run a fixed pattern with
// long telegraphs; smart ones pick moves to suit where you are, with short telegraphs.

const CHAMPIONS = {
  orange: { name: 'Molten Colossus', w: 70, h: 90, hp: 300, speed: 38, contact: 16, moves: ['lavaWave', 'slam', 'boulders'] },
  green:  { name: 'Abomination', w: 60, h: 76, hp: 300, speed: 70, contact: 12, ranged: true, moves: ['acidSpray', 'summonSplitters', 'slam'], tmoves: ['leap', 'tentacleLash', 'acidSpray', 'leap'] },
  // Floats just above the ground (no flying). Splits into shadow clones: 2 at first, 4 below half health.
  purple: { name: 'Phantom Puppeteer', w: 50, h: 76, hp: 300, speed: 110, contact: 12, float: 16, moves: ['shadowBolts', 'shadowClones', 'teleport', 'darkness'] },
  blue:   { name: 'Glacier Warden', w: 60, h: 80, hp: 300, speed: 60, contact: 14, moves: ['iceVolley', 'slam', 'shieldWall', 'summonHealers'] },
  red:    { name: 'Warbringer', w: 62, h: 84, hp: 300, speed: 95, contact: 18, moves: ['combo', 'shockSlam', 'charge'] },
  // Glides low on its wings instead of flying high and teleporting, so you can reach it.
  yellow: { name: 'Storm Scribe', w: 52, h: 74, hp: 300, speed: 150, contact: 14, float: 22, moves: ['arrowFan', 'lightning', 'orbs'] },
};

const KING_PHASES = [null,
  { name: 'Infernal Armor', moves: ['boulders', 'lavaWave', 'arrowFan', 'slam', 'iceVolley'],
    hint: 'Fire armor blocks most damage. Raise the Blue Eye\'s frost shield close to him to crack it.' },
  { name: 'Shadow Veil', moves: ['shadowBolts', 'clones', 'lightning', 'darkness'],
    hint: 'He hides in shadow. Use the Purple Eye (tap E to shadow-dash, or hold E for shadow clones) to drag him out.' },
  { name: 'Colossus of Stolen Power', moves: ['charge', 'shockSlam', 'summonSplitters', 'lightning', 'acidSpray', 'iceVolley'],
    hint: 'His true form. Yellow sky power deals double damage, Red strength 1.5x.' },
];

function bossBase(o) {
  return Object.assign({
    isBoss: true, t: { ai: 'boss' }, vx: 0, vy: 0, face: -1, side: 1, state: 'intro', timer: 1.4, moveIdx: 0, cur: null,
    active: true, frozen: 0, confused: 0, burn: 0, burnTick: 0, flash: 0, anim: 0, shieldT: 0, shieldHp: 0,
    transformed: false, dead: false, hover: 0, ranged: false,
  }, o);
}

function makeChampion(id, x, groundTop) {
  const d = DEITIES[id], c = CHAMPIONS[id];
  return bossBase({
    isChampion: true, type: 'champion', def: c, deity: id, minionDeity: id, color: d.color, name: c.name,
    x, y: groundTop - c.h - (c.hover || c.float || 0), w: c.w, h: c.h, hp: c.hp * d.diff, maxHp: c.hp * d.diff,
    iq: d.iq, mult: d.brute, speed: c.speed, contact: c.contact, ranged: !!c.ranged, hover: c.hover || 0, float: c.float || 0,
    moves: c.moves.slice(), groundY: groundTop, update: updateChampion,
  });
}

function makeKing(x, groundTop) {
  return bossBase({
    isKing: true, type: 'king', deity: 'king', color: '#ff2a4a', name: 'The Demon King',
    x, y: groundTop - 116, w: 84, h: 116, hp: 1500, maxHp: 1500, iq: 0.85, mult: 1.4, speed: 80, contact: 16,
    timer: 2.0, moves: KING_PHASES[1].moves.slice(), groundY: groundTop, phase: 1, armorT: 0, revealT: 0,
    update: updateKing, onDamage: kingOnDamage,
  });
}

function updateChampion(e, dt) {
  const d = DEITIES[e.deity];
  if (e.def.tmoves && !e.transformed && e.hp < e.maxHp * 0.5) {
    // Green and Purple champions spend their second half transformed
    e.transformed = true; e.moves = e.def.tmoves.slice(); e.moveIdx = 0; e.cur = null;
    e.mult = d.transformed; e.hover = 0; e.ranged = false; e.speed *= 1.3;
    const ow = e.w, oh = e.h;
    e.w = Math.round(e.w * 1.2); e.h = Math.round(e.h * 1.15); e.x -= (e.w - ow) / 2; e.y -= e.h - oh;
    e.state = 'roar'; e.timer = 1.0;
    G.banner = { text: 'The Abomination mutates!', sub: d.formName, t: 2.2, max: 2.2 };
    addParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 40, 280); shake(10); sfx('boom');
  }
  if (e.deity === 'purple' && !e.split && e.hp < e.maxHp * 0.5) {
    // Second half: the Puppeteer splits into four shadow clones that hit as hard as he does
    e.split = true; e.cur = null; e.state = 'roar'; e.timer = 1.0;
    G.banner = { text: 'The Puppeteer splits into shadows!', sub: 'Only one of them is real', t: 2.4, max: 2.4 };
    shake(10); sfx('boom');
    castShadowClones(e);
  }
  bossCore(e, dt);
}

// ---- Phantom Puppeteer shadow clones ----
// Clones look and fight like the real one but vanish from a single hit.
// Before half health they deal half damage; after, full damage.
function maxShadowClones(owner) { return owner.split ? 4 : 2; }
function shadowClonesOf(owner) { return G.enemies.filter(o => o.isClone && o.owner === owner && !o.dead); }
function makeShadowClone(owner, x) {
  const c = owner.def;
  return bossBase({
    isClone: true, owner, type: 'shadowclone', def: c, deity: owner.deity, minionDeity: owner.deity, color: owner.color, name: owner.name,
    x, y: owner.y, w: owner.w, h: owner.h, hp: 1, maxHp: 1, iq: owner.iq, mult: owner.mult * 0.5,
    speed: owner.speed, contact: owner.contact, float: owner.float, ranged: owner.ranged,
    moves: ['shadowBolts', 'teleport'], groundY: owner.groundY, summoned: true,
    state: 'idle', timer: rand(0.6, 1.4), side: Math.random() < 0.5 ? -1 : 1, keep: rand(180, 320),
    update: updateShadowClone,
  });
}
function updateShadowClone(e, dt) {
  const o = e.owner;
  if (!o || o.dead || G.boss !== o) { e.dead = true; addParticles(e.x + e.w / 2, e.y + e.h / 2, '#a46bff', 14, 160); return; }
  e.mult = o.mult * (o.split ? 1 : 0.5);
  bossCore(e, dt);
}
// Real Puppeteer and its clones all vanish and reappear spread across the arena.
function castShadowClones(e) {
  const L = G.level, P = G.player;
  const minX = L.arenaX + TILE * 2, maxX = L.w * TILE - TILE * 3 - e.w;
  const clones = shadowClonesOf(e);
  while (clones.length < maxShadowClones(e)) { const c = makeShadowClone(e, e.x); G.enemies.push(c); clones.push(c); }
  const all = [e, ...clones], n = all.length;
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  all.forEach((b, i) => {
    addParticles(b.x + b.w / 2, b.y + b.h / 2, '#a46bff', 12, 160);
    let nx = minX + (maxX - minX) * (i + 0.5) / n + rand(-30, 30);
    if (Math.abs(nx + b.w / 2 - (P.x + P.w / 2)) < 110) nx += (nx < P.x ? -1 : 1) * 120; // don't land on the player
    b.x = clamp(nx, minX, maxX); b.vx = 0; b.vy = 0;
    b.side = b.x + b.w / 2 < P.x + P.w / 2 ? -1 : 1;
    b.face = -b.side;
    addParticles(b.x + b.w / 2, b.y + b.h / 2, '#a46bff', 12, 160);
  });
  sfx('power');
}

function updateKing(e, dt) {
  if (e.armorT > 0) e.armorT -= dt;
  if (e.revealT > 0) e.revealT -= dt;
  const r = e.hp / e.maxHp;
  if (e.phase === 1 && r <= 0.66) kingPhase(e, 2);
  else if (e.phase === 2 && r <= 0.33) kingPhase(e, 3);
  bossCore(e, dt);
}
function kingPhase(e, n) {
  e.phase = n; e.moves = KING_PHASES[n].moves.slice(); e.cur = null; e.state = 'roar'; e.timer = 1.8;
  if (n === 2) { e.hover = 60; e.revealT = 0; e.speed = 110; }
  if (n === 3) {
    e.hover = 0; const ow = e.w, oh = e.h;
    e.w = 100; e.h = 136; e.x -= (e.w - ow) / 2; e.y -= e.h - oh; e.speed = 110; e.mult = 1.6;
  }
  G.banner = { text: KING_PHASES[n].name, sub: KING_PHASES[n].hint, t: 4, max: 4 };
  G.projectiles = G.projectiles.filter(p => !p.hostile);
  shake(12); sfx('boom');
}
function kingOnDamage(e, dmg, src) {
  if (e.phase === 1 && e.armorT <= 0) { if (Math.random() < 0.25) floatText(e.x + e.w / 2, e.y - 10, 'FIRE ARMOR', '#ff8a3a', 12); return dmg * 0.15; }
  if (e.phase === 2 && e.revealT <= 0) { if (Math.random() < 0.3) floatText(e.x + e.w / 2, e.y - 10, 'VEILED', '#b78cff', 12); return 0; }
  if (e.phase === 3) { if (src === 'yellow') return dmg * 2; if (src === 'red') return dmg * 1.5; }
  return dmg;
}
function kingFrost(e, P) {
  if (e.phase !== 1) return;
  if (Math.abs(e.x + e.w / 2 - (P.x + P.w / 2)) < 340) {
    e.armorT = 6; floatText(e.x + e.w / 2, e.y - 20, 'ARMOR CRACKED!', '#9fe3ff', 18);
    addParticles(e.x + e.w / 2, e.y + e.h / 2, '#9fe3ff', 30, 260); shake(6);
  } else floatText(P.x + P.w / 2, P.y - 20, 'Get closer to him!', '#9fe3ff', 13);
}
function kingReveal(e) {
  if (e.phase !== 2) return;
  e.revealT = 5; floatText(e.x + e.w / 2, e.y - 20, 'REVEALED!', '#c9a6ff', 18);
  addParticles(e.x + e.w / 2, e.y + e.h / 2, '#c9a6ff', 30, 260);
}

// Shared boss brain: idle -> telegraph -> (active) -> recover
function bossCore(e, dt) {
  const P = G.player, L = G.level;
  e.anim += dt; e.timer -= dt;
  if (e.flash > 0) e.flash -= dt;
  if (e.shieldT > 0) e.shieldT -= dt;
  if (e.burn > 0) { e.burn -= dt; e.burnTick -= dt; if (e.burnTick <= 0) { e.burnTick = 0.5; damageEnemy(e, 4, 'burn', {}); if (e.dead) return; } }
  const dx = P.x + P.w / 2 - (e.x + e.w / 2), dy = P.y + P.h / 2 - (e.y + e.h / 2);
  const m = e.cur ? BOSS_MOVES[e.cur] : null;
  switch (e.state) {
    case 'intro': case 'roar':
      e.vx = approach(e.vx, 0, 800 * dt);
      if (e.timer <= 0) { e.state = 'idle'; e.timer = 0.8; }
      break;
    case 'idle':
      bossMoveAround(e, dt, dx);
      e.face = sign(dx) || e.face;
      if (e.timer <= 0) bossPickMove(e, Math.abs(dx));
      break;
    case 'tele':
      e.vx = approach(e.vx, 0, 900 * dt);
      if (!m.lockFace) e.face = sign(dx) || e.face;
      if (e.timer <= 0) { m.run(e); if (m.active) { e.state = 'active'; e.timer = m.active; } else { e.state = 'rec'; e.timer = m.rec; } }
      break;
    case 'active':
      m.step(e, dt);
      if (e.timer <= 0) { e.state = 'rec'; e.timer = m.rec; }
      break;
    case 'rec':
      e.vx = approach(e.vx, 0, 900 * dt);
      if (e.timer <= 0) { e.state = 'idle'; e.timer = rand(0.5, 1.0) * (1.4 - e.iq * 0.6); }
      break;
  }
  const leaping = e.state === 'active' && m && m.leap;
  e.noGrav = (e.hover > 0 || e.float > 0) && !leaping;
  if (e.float && e.noGrav) { // ghostly low float: stays near the ground with a gentle bob
    const ty = e.groundY - e.h - e.float + Math.sin(e.anim * 2.5) * 5;
    e.vy = approach(e.vy, clamp((ty - e.y) * 4, -220, 220), 900 * dt);
  } else if (e.noGrav && e.state !== 'active') {
    const ty = e.groundY - e.h - e.hover + Math.sin(e.anim * 2) * 18;
    e.vy = approach(e.vy, clamp((ty - e.y) * 3, -220, 220), 900 * dt);
  } else if (e.noGrav) e.vy = approach(e.vy, 0, 900 * dt);
  moveBody(e, dt, L);
  e.x = clamp(e.x, L.arenaX, L.w * TILE - TILE - e.w);
  if (e.inHazard) e.vy = -520;
  const veiled = e.isKing && e.phase === 2 && e.revealT <= 0;
  if (e.state !== 'intro' && !veiled && overlap(e, P)) hurtPlayer(e.contact * e.mult, { src: e, kbx: (sign(dx) || 1) * 400 });
}

function bossMoveAround(e, dt, dx) {
  const sp = e.speed * (e.transformed ? 1.35 : 1);
  if (e.hover || e.float) {
    const tx = G.player.x + G.player.w / 2 + e.side * (e.keep || 230) - e.w / 2;
    e.vx = approach(e.vx, clamp((tx - e.x) * 2, -sp, sp), 500 * dt);
    if (e.hover && Math.random() < dt * 0.3) e.side = -e.side; // floaters stay on their side instead of drifting through you
    return;
  }
  const want = e.ranged ? 260 : 70, adx = Math.abs(dx);
  if (adx > want + 30) e.vx = approach(e.vx, sign(dx) * sp, 700 * dt);
  else if (e.ranged && adx < want - 80) e.vx = approach(e.vx, -sign(dx) * sp * 0.7, 700 * dt);
  else e.vx = approach(e.vx, 0, 700 * dt);
}

function bossPickMove(e, adx) {
  let name;
  if (e.iq < 0.3) { name = e.moves[e.moveIdx % e.moves.length]; e.moveIdx++; } // fixed pattern
  else {
    const near = adx < 170;
    let opts = e.moves.filter(n => { const r = BOSS_MOVES[n].range || 'any'; return n !== e.cur && (r === 'any' || (r === 'near') === near); });
    if (!opts.length) opts = e.moves.filter(n => n !== e.cur);
    if (!opts.length) opts = e.moves;
    name = opts[Math.floor(Math.random() * opts.length)];
  }
  const m = BOSS_MOVES[name];
  e.cur = name; e.state = 'tele'; e.timer = m.tele * (1.5 - e.iq * 0.8);
  if (m.start) m.start(e);
}

// ---- helpers ----
function bossMouth(e) { return { x: e.x + e.w / 2 + e.face * e.w * 0.3, y: e.y + e.h * 0.35 }; }
function angTo(e, lead = 0, spd = 400) {
  const P = G.player, s = bossMouth(e);
  let tx = P.x + P.w / 2;
  const ty = P.y + P.h / 2;
  if (lead) tx += P.vx * (Math.hypot(tx - s.x, ty - s.y) / spd) * lead;
  return Math.atan2(ty - s.y, tx - s.x);
}
function bossShoot(e, kind, a, spd, o = {}) {
  const pd = PROJ[kind], s = bossMouth(e);
  G.projectiles.push({
    x: s.x, y: s.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: pd.r + 1, color: pd.color, kind, hostile: true,
    dmg: (o.dmg || 10) * e.mult, life: 5, grav: o.grav !== undefined ? o.grav : (pd.grav || 0),
    freeze: o.freeze !== undefined ? o.freeze : pd.freeze, burn: o.burn !== undefined ? o.burn : pd.burn,
    homing: o.homing !== undefined ? o.homing : (pd.homing || 0),
  });
}
function bossLob(e, tx, dmg) {
  const s = bossMouth(e), P = G.player, tt = 0.9, ty = P.y + P.h;
  G.projectiles.push({ x: s.x, y: s.y, vx: (tx - s.x) / tt, vy: (ty - s.y - 0.5 * 900 * tt * tt) / tt, r: 7, color: PROJ.acid.color, kind: 'acid', hostile: true, dmg: dmg * e.mult, life: 4, grav: 900 });
}
function spawnMinion(type, x, deity) {
  const L = G.level;
  const nx = clamp(x, L.arenaX + 64, L.w * TILE - 96);
  const gy = findGroundY(L, nx, 0);
  if (gy === null) return;
  const m = makeEnemy(type, nx, gy, deity);
  m.active = true; m.summoned = true;
  G.enemies.push(m);
  addParticles(nx, gy - 20, DEITIES[deity].color, 14, 160);
}
function countAlive(type) { return G.enemies.filter(o => !o.dead && o.type === type).length; }
function groundWaves(e, speed, dmg, h, opts) {
  const gy = e.y + e.h;
  fxShockwave(e.x + e.w / 2, gy, 1, speed, dmg, true, opts.color || e.color, h, opts);
  fxShockwave(e.x + e.w / 2, gy, -1, speed, dmg, true, opts.color || e.color, h, opts);
}

const BOSS_MOVES = {
  iceVolley: { tele: 0.6, rec: 0.6, range: 'far', run(e) { const a = angTo(e); for (let i = -2; i <= 2; i++) bossShoot(e, 'ice', a + i * 0.16, 340, { dmg: 10, freeze: 0.7 }); sfx('shoot'); } },
  slam: {
    tele: 0.7, rec: 0.7, range: 'near',
    run(e) {
      groundWaves(e, 300, 10 * e.mult, 34, {});
      const P = G.player;
      if (Math.abs(P.x + P.w / 2 - (e.x + e.w / 2)) < e.w / 2 + 50 && P.y + P.h > e.y + e.h - 60) hurtPlayer(14 * e.mult, { src: e, kbx: sign(P.x - e.x) * 420 });
      addParticles(e.x + e.w / 2, e.y + e.h, e.color, 20, 220); shake(8); sfx('boom');
    },
  },
  shockSlam: {
    tele: 0.6, rec: 0.8, range: 'any',
    run(e) { groundWaves(e, 380, 12 * e.mult, 44, {}); addParticles(e.x + e.w / 2, e.y + e.h, e.color, 26, 260); shake(10); sfx('boom'); },
  },
  shieldWall: {
    tele: 0.3, rec: 0.4, active: 3,
    run(e) { e.shieldT = 3; floatText(e.x + e.w / 2, e.y - 14, 'ICE WALL', '#bfe9ff', 15); },
    step(e, dt) { e.vx = 0; if (Math.random() < dt * 1.5) bossShoot(e, 'ice', angTo(e), 300, { dmg: 8, freeze: 0.6 }); },
  },
  summonHealers: {
    tele: 0.6, rec: 0.5,
    run(e) {
      if (countAlive('healer') < 2) spawnMinion('healer', e.x - 70, e.minionDeity || 'blue');
      if (countAlive('shielddemon') < 2) spawnMinion('shielddemon', e.x + e.w + 70, e.minionDeity || 'blue');
    },
  },
  arrowFan: { tele: 0.4, rec: 0.4, range: 'far', run(e) { const a = angTo(e, e.iq, 520); for (let i = -2; i <= 2; i++) bossShoot(e, 'arrow', a + i * 0.1, 520, { dmg: 10 }); sfx('shoot'); } },
  lightning: {
    tele: 0.3, rec: 0.6, range: 'any',
    run(e) { const P = G.player, px = P.x + P.w / 2 + P.vx * 0.6 * e.iq; for (let i = -1; i <= 1; i++) fxLightning(px + i * 80, 0.75, 14 * e.mult, true); },
  },
  orbs: { tele: 0.5, rec: 0.5, run(e) { const a = angTo(e); for (let i = 0; i < 3; i++) bossShoot(e, 'orb', a + (i - 1) * 0.6, 200, { dmg: 10, homing: 2.2 }); } },
  teleport: {
    tele: 0.3, rec: 0.3,
    run(e) {
      const L = G.level, P = G.player, minX = L.arenaX + TILE * 2, maxX = L.w * TILE - TILE * 3 - e.w;
      addParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 20, 200);
      e.x = P.x < (minX + maxX) / 2 ? maxX - rand(0, 100) : minX + rand(0, 100);
      e.side = e.x < P.x ? -1 : 1;
      addParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 20, 200);
    },
  },
  combo: {
    tele: 0.35, rec: 0.6, active: 0.95, range: 'near', lockFace: true,
    run(e) { e.comboT = 0; e.comboN = 0; },
    step(e, dt) {
      e.comboT -= dt;
      if (e.comboT <= 0 && e.comboN < 3) {
        e.comboN++; e.comboT = 0.3; e.vx = e.face * 260;
        const box = { x: e.face > 0 ? e.x + e.w - 10 : e.x - 60, y: e.y + 10, w: 70, h: e.h - 10 };
        if (overlap(box, G.player)) hurtPlayer(12 * e.mult, { src: e, kbx: e.face * 360 });
        fxSlash(box, e.face, '#ff5a4a', true); sfx('hit');
      } else e.vx *= 0.9;
    },
  },
  charge: {
    tele: 0.6, rec: 0.8, active: 1.1, lockFace: true,
    run(e) { e.chargeDir = e.face; },
    step(e) {
      e.vx = e.chargeDir * 430;
      if (overlap(e, G.player)) hurtPlayer(16 * e.mult, { src: e, kbx: e.chargeDir * 520 });
      if (e.hitWall) { e.timer = 0; shake(8); addParticles(e.x + (e.chargeDir > 0 ? e.w : 0), e.y + e.h / 2, '#aaa', 16, 200); }
    },
  },
  lavaWave: {
    tele: 1.0, rec: 0.8,
    run(e) { groundWaves(e, 260, 12 * e.mult, 40, { burn: 1.5, color: '#ff7a1a' }); shake(8); sfx('boom'); },
  },
  boulders: {
    tele: 0.8, rec: 0.8,
    run(e) { // dropped at random, not aimed
      const L = G.level, span = L.w * TILE - L.arenaX - TILE * 5;
      for (let i = 0; i < 6; i++) fxBoulder(L.arenaX + TILE * 2 + Math.random() * span, 14 * e.mult);
      shake(4);
    },
  },
  acidSpray: {
    tele: 0.5, rec: 0.6,
    run(e) { const P = G.player; for (let i = 0; i < 5; i++) bossLob(e, P.x + P.w / 2 + (i - 2) * 60 + P.vx * 0.5 * e.iq, 10); sfx('shoot'); },
  },
  summonSplitters: {
    tele: 0.6, rec: 0.6,
    run(e) { if (countAlive('splitter') < 3) { spawnMinion('splitter', e.x - 60, e.isKing ? 'green' : e.minionDeity); spawnMinion('splitter', e.x + e.w + 60, e.isKing ? 'green' : e.minionDeity); } },
  },
  tentacleLash: {
    tele: 0.55, rec: 0.6, lockFace: true,
    start(e) { e.face = sign(G.player.x - e.x) || e.face; },
    run(e) {
      const box = { x: e.face > 0 ? e.x + e.w : e.x - 240, y: e.y + e.h * 0.35, w: 240, h: 28 };
      if (overlap(box, G.player)) hurtPlayer(14 * e.mult, { src: e, kbx: e.face * 400 });
      fxLash(box, e.color); sfx('hit');
    },
  },
  leap: {
    tele: 0.4, rec: 0.6, active: 1.3, leap: true, lockFace: true,
    run(e) { const P = G.player, tx = P.x + P.w / 2 + P.vx * 0.5 * e.iq; e.vy = -760; e.vx = (tx - (e.x + e.w / 2)) / 0.85; e.leapT = 0.15; },
    step(e, dt) {
      e.leapT -= dt;
      if (e.leapT <= 0 && e.onGround) { groundWaves(e, 300, 10 * e.mult, 30, {}); shake(8); sfx('boom'); e.vx = 0; e.timer = 0; }
    },
  },
  shadowBolts: { tele: 0.4, rec: 0.5, run(e) { const a = angTo(e); for (let i = 0; i < 4; i++) bossShoot(e, 'shadow', a + (i - 1.5) * 0.22, 320, { dmg: 9, homing: 1 }); sfx('shoot'); } },
  clones: {
    tele: 0.5, rec: 0.4,
    run(e) { if (G.enemies.filter(o => o.fake && !o.dead).length < 3) spawnIllusions(e, e.isKing ? 'purple' : e.minionDeity); },
  },
  shadowClones: { tele: 0.5, rec: 0.4, run(e) { castShadowClones(e); } },
  darkness: { tele: 0.4, rec: 0.3, run(e) { G.darkT = 4; floatText(e.x + e.w / 2, e.y - 14, 'DARKNESS', '#b78cff', 15); } },
};
