'use strict';
// The Relic Seeker: movement, melee, and the six Eye powers.

const KEYS = {
  left: ['KeyA'], right: ['KeyD'], up: ['KeyW', 'Space'], down: ['KeyS'], // arrow keys switch Eyes
  attack: ['KeyJ'], power: ['KeyE'], dash: ['ShiftLeft', 'ShiftRight', 'KeyL'],
};

function makePlayer(x, groundY) {
  return {
    x, y: groundY - 36, w: 22, h: 36, vx: 0, vy: 0, face: 1, onGround: false, coyote: 0, jumpBuf: 0, jumpHeld: false,
    hp: 100, maxHp: 100, inv: 0, atkCd: 0, atkT: 0, dashT: 0, dashCd: 0, dashShadow: false, dashHit: null,
    frozen: 0, burn: 0, burnTick: 0, power: null, cd: {}, tcd: {}, kHeld: false, kHold: 0,
    transform: null, transformT: 0, shieldT: 0,
    safeX: x, safeY: groundY - 36, anim: 0, hurtFlash: 0, dropT: 0, dead: false,
  };
}
function ownedEyes() { return POWER_ORDER.filter(id => G.save.eyes[id]); } // the six (HP, the King's gate)
function ownedPowers() { return ALL_EYES.filter(id => G.save.eyes[id]); }  // every Eye you can equip
function setupPlayer(P) {
  // Each Eye adds HP; with all six sanctums finished (and always against the Demon King) you have 200
  const n = ownedEyes().length;
  P.maxHp = n >= 6 || G.levelId === 'king' || G.levelId === 'irene' ? 200 : 100 + n * 15;
  P.hp = P.maxHp;
  P.power = G.lastPower && G.save.eyes[G.lastPower] ? G.lastPower : (ownedPowers()[0] || null);
}
function cyclePower(P, dir) {
  const owned = ownedPowers(); if (!owned.length) return;
  const i = owned.indexOf(P.power);
  P.power = owned[(i + dir + owned.length) % owned.length];
  G.lastPower = P.power; sfx('click');
}
function healPlayer(n) { const P = G.player; P.hp = Math.min(P.maxHp, P.hp + n); }
function damagePlayerRaw(n) { const P = G.player; P.hp -= n; if (P.hp <= 0) playerDie(); }

// Returns 'hit', 'blocked', or false (ignored because of i-frames).
function hurtPlayer(dmg, o = {}) {
  const P = G.player;
  if (!P || P.dead || G.state !== 'level') return false;
  if (P.shieldT > 0 && !o.force) {
    if (o.src && !o.src.dead && !o.src.isBoss) o.src.frozen = Math.max(o.src.frozen || 0, 1.6);
    addParticles(P.x + P.w / 2, P.y + P.h / 2, '#bfe9ff', 6, 160);
    return 'blocked';
  }
  if (P.inv > 0 && !o.force) return false;
  if (P.dashShadow) return false;
  dmg = Math.max(1, Math.round(dmg));
  P.hp -= dmg; P.inv = 0.75; P.hurtFlash = 0.25; shake(5); sfx('hurt');
  floatText(P.x + P.w / 2, P.y - 6, '-' + dmg, '#ff5a5a', 16);
  if (o.freeze) { P.frozen = Math.max(P.frozen, o.freeze); floatText(P.x + P.w / 2, P.y - 22, 'FROZEN!', '#bfe9ff', 13); }
  if (o.burn) P.burn = Math.max(P.burn, o.burn);
  if (o.kbx) { P.vx = o.kbx; P.vy = Math.min(P.vy, -260); }
  if (P.hp <= 0) playerDie();
  return 'hit';
}
function playerDie() {
  const P = G.player; if (P.dead) return;
  P.dead = true; P.hp = 0;
  addParticles(P.x + P.w / 2, P.y + P.h / 2, '#cfd8e3', 30, 260);
  G.state = 'gameover'; G.stateT = 0;
}

function standingOnPlat(P) {
  const ty = Math.floor((P.y + P.h + 2) / TILE);
  return tileAt(G.level, Math.floor((P.x + 2) / TILE), ty) === T.PLAT || tileAt(G.level, Math.floor((P.x + P.w - 2) / TILE), ty) === T.PLAT;
}

function updatePlayer(dt) {
  const P = G.player, L = G.level;
  P.anim += dt;
  for (const k of ['inv', 'atkCd', 'atkT', 'dashCd', 'hurtFlash', 'dropT']) if (P[k] > 0) P[k] -= dt;
  for (const id in P.cd) if (P.cd[id] > 0) P.cd[id] -= dt;
  for (const id in P.tcd) if (P.tcd[id] > 0) P.tcd[id] -= dt;
  if (P.burn > 0) { P.burn -= dt; P.burnTick -= dt; if (P.burnTick <= 0) { P.burnTick = 0.5; damagePlayerRaw(3); if (P.dead) return; } }
  if (P.shieldT > 0) { P.shieldT -= dt; healPlayer(5 * dt); }
  // Wardrobe perks
  if (lookOn('head', 'volcano')) P.burn = 0;          // Volcano Helmet: can't be set on fire
  if (lookOn('cloak', 'cells')) healPlayer(0.6 * dt);  // Cell Cloak: slowly regain health
  if (P.transform) { P.transformT -= dt; if (P.transform === 'mutated') healPlayer(5 * dt); if (P.transformT <= 0) endTransform(P); }

  const left = anyDown(KEYS.left), right = anyDown(KEYS.right);
  const dir = (right ? 1 : 0) - (left ? 1 : 0);

  if (P.frozen > 0) {
    P.frozen -= dt * (lookOn('head', 'frostcrown') ? 2 : 1); // Frost Crown: thaw twice as fast
    if (anyPressed(KEYS.left) || anyPressed(KEYS.right) || anyPressed(KEYS.up)) P.frozen -= 0.12; // mash to break free
    P.vx = approach(P.vx, 0, 2000 * dt); P.noGrav = false;
    moveBody(P, dt, L); postMove(P);
    return;
  }

  const mut = P.transform === 'mutated';
  const spd = 235 * (mut ? 0.92 : 1);
  if (P.dashT > 0) {
    P.dashT -= dt; P.vx = P.face * (P.dashShadow ? 720 : 560); P.vy = 0; P.noGrav = true;
    if (P.dashShadow) {
      for (const e of G.enemies) {
        if (e.dead || P.dashHit.has(e) || !overlap(P, e)) continue;
        P.dashHit.add(e); damageEnemy(e, 6, 'purple', { fromX: P.x + P.w / 2 });
        if (!e.isBoss) e.confused = 2.2;
      }
    }
    if (P.dashT <= 0) { P.noGrav = false; P.dashShadow = false; P.vx *= 0.4; }
  } else {
    const acc = P.onGround ? (P.onIce ? 520 : 2600) : 1700;
    const fric = P.onGround ? (P.onIce ? 240 : 2400) : 900;
    if (dir) { P.vx = approach(P.vx, dir * spd, acc * dt); P.face = dir; }
    else P.vx = approach(P.vx, 0, fric * dt);

    P.coyote = P.onGround ? 0.1 : P.coyote - dt;
    if (anyPressed(KEYS.up)) P.jumpBuf = 0.12; else P.jumpBuf -= dt;
    if (anyDown(KEYS.down) && P.jumpBuf > 0 && P.onGround && standingOnPlat(P)) { P.dropT = 0.25; P.jumpBuf = 0; }
    if (P.jumpBuf > 0 && P.coyote > 0) { P.vy = -650; P.jumpBuf = 0; P.coyote = 0; P.jumpHeld = true; sfx('jump'); }
    if (P.onGround) P.airJumps = lookOn('back', 'wings') ? 1 : 0; // Sky Wings: one extra jump in mid-air
    else if (P.jumpBuf > 0 && P.coyote <= 0 && P.airJumps > 0) {
      P.vy = -600; P.jumpBuf = 0; P.airJumps--; P.jumpHeld = true; sfx('jump');
      addParticles(P.x + P.w / 2, P.y + P.h * 0.4, '#ffe27a', 10, 140);
    }
    if (P.jumpHeld && !anyDown(KEYS.up)) { if (P.vy < 0) P.vy *= 0.45; P.jumpHeld = false; }
    if (P.vy >= 0) P.jumpHeld = false;

    if (anyPressed(KEYS.dash) && P.dashCd <= 0) {
      P.dashT = 0.15; P.dashCd = 0.65; P.inv = Math.max(P.inv, 0.15); P.dashShadow = false;
      if (dir) P.face = dir;
    }
  }
  P.dropping = P.dropT > 0;

  if ((anyPressed(KEYS.attack) || Input.mouse.clicked) && P.atkCd <= 0) playerMelee(P);
  if (anyPressed(['ArrowLeft', 'ArrowUp'])) cyclePower(P, -1);
  if (anyPressed(['ArrowRight', 'ArrowDown'])) cyclePower(P, 1);
  for (let i = 0; i < ALL_EYES.length; i++) if (Input.pressed['Digit' + (i + 1)] && G.save.eyes[ALL_EYES[i]]) { P.power = ALL_EYES[i]; G.lastPower = P.power; sfx('click'); }
  handlePowerKey(P, dt);

  moveBody(P, dt, L);
  postMove(P);
}

function postMove(P) {
  const L = G.level;
  if (P.onGround && !P.inHazard) {
    const ty = Math.floor((P.y + P.h + 2) / TILE);
    const a = tileAt(L, Math.floor((P.x + 1) / TILE), ty), b = tileAt(L, Math.floor((P.x + P.w - 1) / TILE), ty);
    if ((isSolid(a) || a === T.PLAT) && (isSolid(b) || b === T.PLAT)) { P.safeX = P.x; P.safeY = P.y; }
  }
  if (P.inHazard) {
    if (P.inv <= 0) {
      const dmg = Math.round(10 * Math.sqrt(DEITIES[G.levelId] ? DEITIES[G.levelId].diff : 2));
      P.inv = 0;
      hurtPlayer(dmg, { force: true });
      if (P.dead) return;
      P.burn = Math.max(P.burn, G.level.theme.hazard === 'lava' ? 1 : 0);
    }
    P.vy = -720;
  }
  if (P.y > L.h * TILE + 40) {
    P.x = P.safeX; P.y = P.safeY - 4; P.vx = 0; P.vy = 0;
    floatText(P.x + P.w / 2, P.y - 10, '-20', '#ff5a5a', 16);
    damagePlayerRaw(20); P.inv = 1;
  }
}

function hitBox(box, dmg, src, kb) {
  let n = 0;
  for (const e of G.enemies) if (!e.dead && overlap(box, e)) { damageEnemy(e, dmg, src, { fromX: G.player.x + G.player.w / 2, kb }); n++; }
  return n;
}

function playerMelee(P) {
  const mut = P.transform === 'mutated';
  let dmg = 12, w = 48, h = 38, cd = 0.3; // owning the Red Eye doubles this (see damageEnemy)
  if (mut) { dmg = 34; w = 72; h = 56; cd = 0.36; }
  P.atkCd = cd; P.atkT = 0.14;
  const box = { x: P.face > 0 ? P.x + P.w - 4 : P.x - w + 4, y: P.y + P.h / 2 - h / 2, w, h };
  hitBox(box, dmg, 'melee', P.face * 160);
  fxSlash(box, P.face, mut ? '#7dff6a' : '#e8f0ff', mut);
  sfx('hit');
}

function playerShot(P, a, spd, o) {
  G.projectiles.push(Object.assign({ x: P.x + P.w / 2, y: P.y + P.h * 0.4, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, hostile: false, life: 1.5, r: 5 }, o));
}

// Eye powers, strongest to weakest: Yellow > Red > Blue > Green = Purple > Orange
const POWERS = {
  yellow: {
    cd: 2.6,
    use(P) {
      const base = P.face > 0 ? 0 : Math.PI;
      for (let i = -2; i <= 2; i++) playerShot(P, base + i * 0.24, 620, { dmg: 45, color: '#ffe45c', kind: 'skybolt', pierce: true, homing: 7, src: 'yellow', hit: new Set(), life: 1.6 });
      const cx = P.x + P.w / 2;
      const targets = G.enemies.filter(e => !e.dead && !e.fake && Math.abs(e.x - cx) < VW * 0.6)
        .sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx)).slice(0, 5);
      targets.forEach((e, i) => fxLightning(e.x + e.w / 2, 0.25 + i * 0.12, 60, false, 'yellow'));
      sfx('zap');
    },
  },
  red: {
    cd: 1.1,
    use(P) {
      const w = 110, h = 86;
      const box = { x: P.face > 0 ? P.x + P.w - 10 : P.x - w + 10, y: P.y + P.h - h, w, h };
      hitBox(box, 75, 'red', P.face * 420);
      fxSlash(box, P.face, '#ff4a3a', true); shake(6); sfx('boom');
    },
  },
  blue: {
    cd: 7,
    use(P) {
      P.shieldT = 3.2; sfx('power');
      fxRing(P.x + P.w / 2, P.y + P.h / 2, '#9fe3ff', 90);
      for (const e of G.enemies) if (!e.dead && !e.isBoss && Math.hypot(e.x - P.x, e.y - P.y) < 130) e.frozen = Math.max(e.frozen, 1.5);
      if (G.boss && G.boss.isKing) kingFrost(G.boss, P);
    },
  },
  orange: {
    cd: 3.4,
    use(P) {
      const w = 96, h = 70;
      const box = { x: P.face > 0 ? P.x + P.w : P.x - w, y: P.y + P.h - h, w, h };
      hitBox(box, 28, 'orange', P.face * 200);
      for (let i = 0; i < 3; i++) fxBurnPatch(box.x + 16 + i * 32, P.y + P.h, 4, false, 2.2);
      fxEruption(box); shake(4); sfx('boom');
    },
  },
  green: {
    cd: 0.6, transform: 'mutated',
    use(P) {
      const base = P.face > 0 ? 0 : Math.PI;
      for (let i = -1; i <= 1; i++) playerShot(P, base + i * 0.18, 520, { dmg: 6, color: '#7dff6a', kind: 'cell', src: 'green', life: 0.9, r: 4 });
      sfx('shoot');
    },
  },
  purple: {
    cd: 0.9, hold: summonShadowAllies, holdCd: 22, holdName: 'shadow clones',
    use(P) {
      P.dashT = 0.24; P.dashShadow = true; P.dashHit = new Set(); P.inv = Math.max(P.inv, 0.26);
      sfx('power');
      if (G.boss && G.boss.isKing) kingReveal(G.boss);
    },
  },
};

function handlePowerKey(P, dt) {
  const id = P.power;
  if (!id) { if (anyPressed(KEYS.power)) floatText(P.x + P.w / 2, P.y - 10, 'No Eye relic yet', '#ccc', 12); return; }
  const pw = POWERS[id];
  const tap = () => { if (P.cd[id] > 0) return; pw.use(P); P.cd[id] = pw.cd; };
  if (!pw.transform && !pw.hold) { if (anyPressed(KEYS.power)) tap(); return; }
  // Green: tap for the normal power, hold to transform. Purple: tap to shadow-dash, hold for shadow clones.
  if (anyPressed(KEYS.power)) { P.kHeld = true; P.kHold = 0; }
  if (!P.kHeld) return;
  if (anyDown(KEYS.power)) {
    P.kHold += dt;
    if (P.kHold >= 0.4) {
      P.kHeld = false;
      if (pw.hold) {
        if (P.tcd[id] > 0) floatText(P.x + P.w / 2, P.y - 10, 'Shadow clones not ready (' + Math.ceil(P.tcd[id]) + 's)', '#aaa', 12);
        else { pw.hold(P); P.tcd[id] = pw.holdCd; }
        return;
      }
      if (P.transform) return;
      if (P.tcd[id] > 0) floatText(P.x + P.w / 2, P.y - 10, 'Transform not ready (' + Math.ceil(P.tcd[id]) + 's)', '#aaa', 12);
      else startTransform(P, pw.transform, id);
    }
  } else { P.kHeld = false; tap(); }
}

function resizePlayer(P, w, h) { P.x -= (w - P.w) / 2; P.y -= h - P.h; P.w = w; P.h = h; }
function startTransform(P, kind, id) {
  P.transform = kind; P.transformT = 8; P.tcd[id] = 8 + 14;
  if (kind === 'mutated') { resizePlayer(P, 30, 46); P.maxHp += 30; P.hp += 30; }
  const c = DEITIES[id].color;
  addParticles(P.x + P.w / 2, P.y + P.h / 2, c, 30, 240);
  fxRing(P.x + P.w / 2, P.y + P.h / 2, c, 80);
  floatText(P.x + P.w / 2, P.y - 14, 'MUTATED FORM!', c, 16);
  sfx('power'); shake(4);
}
function endTransform(P) {
  if (P.transform === 'mutated') { resizePlayer(P, 22, 36); P.maxHp -= 30; P.hp = Math.min(P.hp, P.maxHp); }
  P.transform = null; P.transformT = 0;
}

// ---- Purple Eye: shadow clones of the player that fight alongside you ----
const ALLY_LIFE = 10, ALLY_DMG = 10;
function summonShadowAllies(P) {
  for (const k of [-1, 1]) {
    G.allies.push({
      isShadow: true, k, x: P.x + k * 26, y: P.y, w: P.w, h: P.h, vx: k * 220, vy: -300, face: P.face,
      life: ALLY_LIFE, atkCd: rand(0.2, 0.5), atkT: 0, anim: rand(0, 5), onGround: false,
      power: 'purple', inv: 0, hurtFlash: 0, shieldT: 0, frozen: 0, transform: null, dashShadow: false,
    });
    addParticles(P.x + P.w / 2 + k * 26, P.y + P.h / 2, '#a46bff', 16, 200);
  }
  fxRing(P.x + P.w / 2, P.y + P.h / 2, '#a46bff', 80);
  floatText(P.x + P.w / 2, P.y - 14, 'SHADOW CLONES!', '#c9a6ff', 16);
  sfx('power'); shake(3);
  if (G.boss && G.boss.isKing) kingReveal(G.boss);
}
// Picks a demon the shadow can actually reach. In a boss arena it ignores anything left
// outside the arena walls and goes for the boss unless a summoned minion is much closer.
function allyTarget(a) {
  const L = G.level, cx = a.x + a.w / 2, cy = a.y + a.h / 2;
  const inArena = !!(G.boss && !G.boss.dead);
  let best = null, bd = inArena ? Infinity : 460;
  for (const e of G.enemies) {
    if (e.dead || e.fake || (!e.active && !e.isBoss)) continue;
    const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
    if (inArena && L.arenaX !== undefined && ex < L.arenaX) continue; // behind the arena wall
    if (!e.isBoss && Math.abs(ey - cy) > 170) continue; // up on a ledge or down a pit
    let d = Math.hypot(ex - cx, ey - cy);
    if (e === G.boss) d -= 160;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function updateAllies(dt) {
  const P = G.player, L = G.level;
  for (const a of G.allies) {
    a.life -= dt; a.anim += dt;
    if (a.atkCd > 0) a.atkCd -= dt;
    if (a.atkT > 0) a.atkT -= dt;
    if (a.life <= 0) { a.dead = true; addParticles(a.x + a.w / 2, a.y + a.h / 2, '#a46bff', 14, 160); continue; }
    // lost or fell off: blink back beside the player
    if (a.y > L.h * TILE + 40 || Math.abs(a.x - P.x) > 700) {
      a.x = P.x + a.k * 30; a.y = P.y; a.vx = 0; a.vy = 0;
      addParticles(a.x + a.w / 2, a.y + a.h / 2, '#a46bff', 10, 140);
    }
    const tgt = allyTarget(a);
    const tx = tgt ? tgt.x + tgt.w / 2 : P.x + P.w / 2 + a.k * 44;
    const ty = tgt ? tgt.y + tgt.h / 2 : P.y + P.h / 2;
    const dx = tx - (a.x + a.w / 2), dy = ty - (a.y + a.h / 2);
    const reach = tgt ? tgt.w / 2 + 22 : 16;
    const want = Math.abs(dx) > reach ? sign(dx) * Math.min(250, Math.abs(dx) * 5) : 0;
    a.vx = approach(a.vx, want, (a.onGround ? 2400 : 1500) * dt);
    if (Math.abs(dx) > 4) a.face = sign(dx);
    if (a.onGround && (a.hitWall || dy < -60 || (want && !groundAhead(a, sign(want), L) && Math.abs(dx) > 60))) a.vy = -650;
    moveBody(a, dt, L);
    if (a.inHazard) a.vy = -720; // shadows aren't hurt by hazards
    const w = 48, h = a.h + 28;
    const box = { x: a.face > 0 ? a.x + a.w - 4 : a.x - w + 4, y: a.y + a.h / 2 - h / 2, w, h };
    if (tgt && a.atkCd <= 0 && overlap(box, tgt)) { // swings in mid-air too, so jumping shadows hit tall or floating bosses
      for (const e of G.enemies) if (!e.dead && overlap(box, e)) damageEnemy(e, ALLY_DMG, 'purple', { fromX: a.x + a.w / 2, kb: a.face * 140 });
      fxSlash(box, a.face, '#b07cff');
      a.atkCd = 0.45; a.atkT = 0.14; sfx('hit');
    }
  }
  G.allies = G.allies.filter(a => !a.dead);
}
