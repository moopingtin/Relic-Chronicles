'use strict';
// Demons that carry a stolen deity power. Each level's demons read that
// deity's `iq`, which decides:
//   reaction delay  dumb demons react late and chase where you WERE
//   aim             dumb demons shoot where you were; smart ones lead you; Yellow predicts landings
//   hazards         iq < 0.3 walks into lava and pits and gets stuck on walls
//   dodging         iq >= 0.7 dodges your shots
//   teamwork        iq >= 0.7 flanks; Yellow archers fire volleys together

const PROJ = {
  fire:    { r: 7, color: '#ff7a1a', burn: 1.5 },
  acid:    { r: 6, color: '#8dff4a' },
  shadow:  { r: 6, color: '#a46bff' },
  hex:     { r: 8, color: '#e05cff', homing: 1.6 },
  ice:     { r: 6, color: '#a8e6ff', freeze: 0.7 },
  arrow:   { r: 4, color: '#fff0a8', grav: 160 },
  orb:     { r: 7, color: '#ffd83a', homing: 1.8 },
  note:    { r: 6, color: '#d63a8a' },
  seed:    { r: 5, color: '#8ee07a' },
  leaf:    { r: 6, color: '#ff8a3a' },
};

const ETYPES = {
  // Orange: dumb, slow, long telegraphs, heavy hits
  rockbrute:   { name: 'Rock Brute', w: 34, h: 44, hp: 50, dmg: 20, speed: 48, ai: 'melee', range: 44, windup: 1.0, armor: 0.3, acc: 'rock' },
  firespitter: { name: 'Fire Spitter', w: 26, h: 34, hp: 26, dmg: 16, speed: 35, ai: 'ranged', range: 460, cd: 2.6, proj: 'fire', projSpeed: 250, acc: 'fire' },
  magmaslime:  { name: 'Magma Slime', w: 30, h: 20, hp: 24, dmg: 14, speed: 45, ai: 'crawler', acc: 'slime' },
  // Green: smart, splitting and mutating
  splitter:    { name: 'Splitter', w: 30, h: 34, hp: 38, dmg: 12, speed: 85, ai: 'melee', range: 34, windup: 0.35, split: true, acc: 'cells' },
  mutator:     { name: 'Mutator', w: 26, h: 36, hp: 32, dmg: 10, speed: 65, ai: 'mutator', cd: 4, acc: 'mut' },
  acidspitter: { name: 'Acid Spitter', w: 26, h: 32, hp: 28, dmg: 11, speed: 60, ai: 'ranged', range: 380, cd: 2.0, proj: 'acid', projSpeed: 330, lob: true, keep: 220, acc: 'acid' },
  // Purple: smart, ambushes, illusions, mind tricks
  ghost:       { name: 'Ghost', w: 26, h: 34, hp: 28, dmg: 12, speed: 100, ai: 'ghost', fly: true, acc: 'ghost' },
  illusionist: { name: 'Illusionist', w: 26, h: 36, hp: 30, dmg: 11, speed: 60, ai: 'ranged', range: 420, cd: 2.4, proj: 'shadow', projSpeed: 300, keep: 240, clones: true, acc: 'eye' },
  manipulator: { name: 'Manipulator', w: 26, h: 36, hp: 28, dmg: 8, speed: 55, ai: 'ranged', range: 420, cd: 4.5, proj: 'hex', projSpeed: 200, keep: 260, acc: 'strings' },
  // Blue: average, freeze, shields, healers
  frostdemon:  { name: 'Frost Demon', w: 26, h: 36, hp: 34, dmg: 12, speed: 60, ai: 'ranged', range: 420, cd: 2.3, proj: 'ice', projSpeed: 330, keep: 220, acc: 'ice' },
  shielddemon: { name: 'Shield Demon', w: 30, h: 40, hp: 48, dmg: 13, speed: 55, ai: 'melee', range: 40, windup: 0.5, shield: 45, acc: 'shield' },
  healer:      { name: 'Healer', w: 26, h: 36, hp: 28, dmg: 6, speed: 60, ai: 'healer', cd: 2.4, acc: 'staff' },
  // Red: reckless, rush in and hit each other by accident, huge hits and lots of HP
  warbrute:    { name: 'War Brute', w: 36, h: 46, hp: 80, dmg: 18, speed: 70, ai: 'melee', range: 54, windup: 0.6, friendly: true, acc: 'axe' },
  berserker:   { name: 'Berserker', w: 28, h: 38, hp: 52, dmg: 16, speed: 90, ai: 'charger', acc: 'horns' },
  warlord:     { name: 'Warlord', w: 32, h: 44, hp: 66, dmg: 14, speed: 65, ai: 'melee', range: 46, windup: 0.5, aura: true, acc: 'banner' },
  // Yellow: extreme intelligence
  archer:      { name: 'Sky Archer', w: 26, h: 36, hp: 38, dmg: 12, speed: 110, ai: 'ranged', range: 600, cd: 1.6, proj: 'arrow', projSpeed: 520, keep: 300, sync: true, acc: 'bow' },
  flyer:       { name: 'Winged Demon', w: 30, h: 26, hp: 34, dmg: 13, speed: 160, ai: 'flyer', fly: true, acc: 'wings' },
  sage:        { name: 'Sage', w: 26, h: 38, hp: 44, dmg: 11, speed: 80, ai: 'ranged', range: 520, cd: 2.2, proj: 'orb', projSpeed: 240, keep: 260, teleport: true, acc: 'book' },
};

function makeEnemy(type, x, groundTop, deity) {
  const t = ETYPES[type], d = DEITIES[deity];
  const e = {
    type, t, deity, color: d.color, x, y: groundTop - t.h, w: t.w, h: t.h, vx: 0, vy: 0, face: -1,
    hp: t.hp * d.diff, maxHp: t.hp * d.diff, baseDmg: t.dmg, speed: t.speed, iq: d.iq,
    state: 'chase', timer: 0, cd: rand(0.5, 1.5), cd2: 0, cd3: rand(2, 4), think: 0, active: false,
    frozen: 0, confused: 0, burn: 0, burnTick: 0, flash: 0, anim: rand(0, 10), invisible: false,
    shieldHp: (t.shield || 0) * d.diff, shieldFace: -1, turnT: 0, transformed: false, canTransform: !!d.transformed,
    size: 1, seenX: x, seenY: groundTop, dodgeCd: 0, buffed: false, mutBuff: false, fake: false, dead: false,
    wdir: 1, side: Math.random() < 0.5 ? -1 : 1, lastBeat: -1, trailT: 0, contact: true, contactMul: 0.6,
  };
  if (d.demonSeasons && d.demonSeasons[type]) { e.season = d.demonSeasons[type]; e.color = SEASONS[e.season].color; }
  if (t.fly) { e.noGrav = true; e.y -= 90; }
  if (t.ai === 'ghost') e.noclip = true;
  return e;
}

// Damage of one hit. Green/Purple demons hit softer than Orange until they transform.
function edmg(e) {
  const d = DEITIES[e.deity];
  let m = e.transformed ? d.transformed : d.brute;
  if (e.buffed) m *= 1.3;
  if (e.mutBuff) m *= 1.3;
  return e.baseDmg * m;
}

function updateEnemy(e, dt) {
  const P = G.player, L = G.level;
  if (!e.active) { if (Math.abs(e.x - P.x) < 640) e.active = true; else return; }
  e.anim += dt; e.cd -= dt; e.cd2 -= dt; e.cd3 -= dt; e.dodgeCd -= dt; e.timer -= dt;
  if (e.flash > 0) e.flash -= dt;
  if (e.bumped > 0) e.bumped -= dt;
  if (e.fake) { e.life -= dt; if (e.life <= 0) { e.dead = true; addParticles(e.x + e.w / 2, e.y + e.h / 2, '#a46bff', 10, 120); return; } }
  if (e.burn > 0) { e.burn -= dt; e.burnTick -= dt; if (e.burnTick <= 0) { e.burnTick = 0.5; damageEnemy(e, 4, 'burn', {}); if (e.dead) return; } }
  if (e.frozen > 0) {
    e.frozen -= dt;
    if (e.noGrav) { e.vx = 0; e.vy = 0; } else { e.vx *= 0.8; moveBody(e, dt, L); }
    return;
  }

  e.think -= dt;
  if (e.think <= 0) {
    e.think = 0.06 + (1 - e.iq) * 0.8 * rand(0.7, 1.3);
    e.seenX = P.x + P.w / 2; e.seenY = P.y + P.h / 2;
  }
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  const dx = P.x + P.w / 2 - cx, dy = P.y + P.h / 2 - cy, dist = Math.hypot(dx, dy);
  e.contact = true; e.contactMul = 0.6;

  if (e.confused > 0) {
    e.confused -= dt;
    if (Math.random() < dt * 1.5) e.wdir = -e.wdir;
    if (e.noGrav) { e.vx = e.wdir * 40; e.vy = Math.sin(e.anim * 3) * 30; } else walk(e, e.wdir, e.speed * 0.5, dt);
    moveBody(e, dt, L);
    return;
  }
  if (e.iq >= 0.7 && e.dodgeCd <= 0 && !e.fake) tryDodge(e);
  if (e.canTransform && !e.transformed && !e.fake &&
      (e.hp < e.maxHp * 0.5 || (e.iq >= 0.7 && P.hp < P.maxHp * 0.4 && dist < 180))) transformEnemy(e);

  AI[e.transformed ? 'beast' : e.t.ai](e, dt, dx, dy, dist);
  moveBody(e, dt, L);
  if (e.inHazard) { damageEnemy(e, 25, 'hazard', {}); e.vy = -520; if (e.dead) return; }
  if (e.y > L.h * TILE + 40) { killEnemy(e, true); return; }
  if (!e.fake && e.contact && overlap(e, P)) hurtPlayer(edmg(e) * e.contactMul, { src: e, kbx: (sign(dx) || 1) * 320 });
}

// Walk with this demon's level of sense: dumb ones walk off ledges and push into walls.
function walk(e, dir, spd, dt) {
  const L = G.level;
  if (dir && e.onGround) {
    if (!groundAhead(e, dir, L) && e.iq >= 0.3) {
      if (e.iq >= 0.6 && gapJumpable(e, dir, L)) e.vy = -640; else dir = 0;
    }
    if (dir && wallAhead(e, dir, L) && e.iq >= 0.3) e.vy = -640;
  }
  e.vx = approach(e.vx, dir * spd, 1400 * dt);
}
function gapJumpable(e, dir, L) {
  const fy = Math.floor((e.y + e.h + 4) / TILE), fx = Math.floor((dir > 0 ? e.x + e.w : e.x) / TILE);
  for (let k = 2; k <= 4; k++) for (let oy = -1; oy <= 1; oy++) {
    const t = tileAt(L, fx + dir * k, fy + oy);
    if (isSolid(t) || t === T.PLAT) return true;
  }
  return false;
}

const AI = {
  melee(e, dt, dx, dy) {
    const P = G.player;
    e.contactMul = 0.5;
    if (e.shieldHp > 0) { // shields turn to face you, but slowly
      const want = sign(dx) || 1;
      if (want !== e.shieldFace) { e.turnT += dt; if (e.turnT > 0.2 + (1 - e.iq) * 1.0) { e.shieldFace = want; e.turnT = 0; } }
      else e.turnT = 0;
    }
    if (e.t.aura) for (const o of G.enemies) if (!o.dead && o !== e && Math.abs(o.x - e.x) < 230) o.buffed = true;
    if (e.state === 'windup') {
      e.vx = approach(e.vx, 0, 900 * dt);
      if (e.timer <= 0) { enemyStrike(e); e.state = 'recover'; e.timer = 0.45 + (1 - e.iq) * 0.5; }
      return;
    }
    if (e.state === 'feint') { e.vx = -e.face * e.speed; if (e.timer <= 0) e.state = 'chase'; return; }
    if (e.state === 'recover') { e.vx = approach(e.vx, 0, 900 * dt); if (e.timer <= 0) e.state = 'chase'; return; }

    let goal = e.seenX;
    if (e.iq >= 0.7) { // flank: come at you from the side a packmate is not on
      const mate = G.enemies.find(o => o !== e && !o.dead && o.active && !o.fake && !o.isBoss &&
        Math.abs(o.x - P.x) < 260 && (o.t.ai === 'melee' || o.transformed));
      if (mate) goal = P.x + P.w / 2 + (mate.x < P.x ? 1 : -1) * 34;
    }
    const gdx = goal - (e.x + e.w / 2);
    walk(e, Math.abs(gdx) > e.t.range * 0.5 ? sign(gdx) : 0, e.speed, dt);
    if (e.shieldHp > 0) e.face = e.shieldFace;
    else e.face = Math.abs(e.vx) > 5 ? sign(e.vx) : (sign(dx) || e.face);

    if (Math.abs(dx) < e.t.range + 12 && Math.abs(dy) < 56 && e.cd <= 0) {
      if (e.shieldHp <= 0) e.face = sign(dx) || e.face;
      if (e.iq >= 0.7 && e.deity === 'purple' && Math.random() < 0.3) { e.state = 'feint'; e.timer = 0.3; e.cd = 0.5; return; }
      e.state = 'windup'; e.timer = e.t.windup * (e.iq < 0.3 ? 1.25 : 1); e.cd = 1.1;
    }
  },

  ranged(e, dt, dx, dy, dist) {
    const P = G.player;
    e.contactMul = 0.4;
    let keep = e.t.keep || 0;
    if (e.t.teleport && e.iq >= 0.9 && P.power === 'red') keep += 120; // reads which Eye you carry
    let dir = 0;
    const adx = Math.abs(dx);
    if (keep) { if (adx < keep - 70 && e.iq >= 0.4) dir = -sign(dx); else if (adx > keep + 140) dir = sign(dx); }
    else if (adx > e.t.range * 0.6) dir = sign(e.seenX - (e.x + e.w / 2));
    if (e.t.teleport && dist < 130 && e.cd2 <= 0) { teleportAway(e); e.cd2 = 2.5; }
    walk(e, dir, e.speed, dt);
    e.face = sign(dx) || e.face;

    let ready = e.cd <= 0 && dist < e.t.range && Math.abs(dy) < 260;
    if (ready && e.t.sync && e.iq >= 0.9) { // focus fire: archers loose on a shared beat
      const beat = Math.floor(G.time / e.t.cd);
      if (beat === e.lastBeat) ready = false; else e.lastBeat = beat;
    }
    if (ready) { fireEnemyProj(e); e.cd = e.t.cd * (e.t.sync ? 0.7 : rand(0.85, 1.15)); }
    if (e.t.clones && !e.fake && e.cd3 <= 0 && dist < 420) { spawnIllusions(e); e.cd3 = 8; }
  },

  crawler(e, dt) {
    e.contactMul = 0.8;
    walk(e, sign(e.seenX - (e.x + e.w / 2)), e.speed, dt);
    e.face = sign(e.vx) || e.face;
    e.trailT -= dt;
    if (e.trailT <= 0 && e.onGround) { e.trailT = 0.5; fxBurnPatch(e.x + e.w / 2, e.y + e.h, edmg(e) * 0.4, true, 3); }
  },

  mutator(e, dt, dx) {
    const P = G.player;
    e.contactMul = 0.4;
    const adx = Math.abs(dx);
    walk(e, adx < 180 ? -sign(dx) : adx > 330 ? sign(dx) : 0, e.speed, dt);
    e.face = sign(dx) || e.face;
    if (e.cd > 0) return;
    // boost whichever demon is closest to you
    let best = null, bd = 1e9;
    for (const o of G.enemies) {
      if (o === e || o.dead || o.fake || o.isBoss || o.mutBuff || !o.active) continue;
      const dd = Math.abs(o.x - P.x);
      if (dd < bd && Math.abs(o.x - e.x) < 460) { bd = dd; best = o; }
    }
    if (best) {
      const amt = 15 * DEITIES[e.deity].diff;
      best.mutBuff = true; best.hp += amt; best.maxHp += amt;
      fxBeam(e.x + e.w / 2, e.y + 10, best.x + best.w / 2, best.y + best.h / 2, '#7dff6a');
      floatText(best.x + best.w / 2, best.y - 10, 'MUTATED+', '#7dff6a', 12);
      e.cd = e.t.cd;
    } else e.cd = 1;
  },

  healer(e, dt, dx) {
    const P = G.player;
    e.contact = false;
    let dir = 0;
    if (Math.abs(dx) < 190 && e.iq >= 0.4) dir = -sign(dx); // back away from you
    else { // stay behind a shield demon
      const sh = G.enemies.find(o => !o.dead && o.type === 'shielddemon' && Math.abs(o.x - e.x) < 400);
      const goal = sh ? sh.x + sh.w / 2 - sign(dx) * 60 : P.x + P.w / 2 - sign(dx) * 240;
      const gdx = goal - (e.x + e.w / 2);
      if (Math.abs(gdx) > 20) dir = sign(gdx);
    }
    walk(e, dir, e.speed, dt);
    e.face = sign(dx) || e.face;
    if (e.cd > 0) return;
    let best = null, br = 0.95;
    for (const o of G.enemies) {
      if (o.dead || o.fake || o.isBoss || !o.active) continue;
      const r = o.hp / o.maxHp;
      if (r < br && Math.abs(o.x - e.x) < 340) { br = r; best = o; }
    }
    if (best) {
      const amt = 14 * DEITIES[e.deity].diff;
      best.hp = Math.min(best.maxHp, best.hp + amt);
      fxBeam(e.x + e.w / 2, e.y + 8, best.x + best.w / 2, best.y + best.h / 2, '#9fe3ff');
      floatText(best.x + best.w / 2, best.y - 10, '+' + Math.round(amt), '#7dffb0', 12);
      e.cd = e.t.cd;
    } else e.cd = 0.6;
  },

  charger(e, dt, dx, dy, dist) {
    e.contactMul = 0.5;
    if (e.state === 'windup') { e.vx = approach(e.vx, 0, 1200 * dt); if (e.timer <= 0) { e.state = 'charge'; e.timer = 1.3; } return; }
    if (e.state === 'charge') { // charges blindly: off ledges, into walls
      e.vx = e.face * 340; e.contact = false;
      if (overlap(e, G.player)) hurtPlayer(edmg(e) * 1.2, { src: e, kbx: e.face * 520 });
      for (const o of G.enemies) {
        if (o === e || o.dead || o.isBoss || o.bumped > 0 || !overlap(e, o)) continue;
        o.bumped = 0.8; o.vx = e.face * 300; o.vy = -260; damageEnemy(o, 6, 'friendly', {});
      }
      if (e.hitWall) { e.state = 'recover'; e.timer = 1.3; floatText(e.x + e.w / 2, e.y - 10, 'DAZED', '#ff9a8a', 12); shake(3); }
      else if (e.timer <= 0) { e.state = 'recover'; e.timer = 0.7; }
      return;
    }
    if (e.state === 'recover') { e.vx = approach(e.vx, 0, 1200 * dt); if (e.timer <= 0) e.state = 'chase'; return; }
    walk(e, sign(dx), e.speed, dt);
    e.face = sign(dx) || e.face;
    if (dist < 360 && Math.abs(dy) < 60 && e.cd <= 0) { e.state = 'windup'; e.timer = 0.6; e.cd = 2.6; }
  },

  ghost(e, dt, dx, dy, dist) {
    const P = G.player;
    e.noclip = true; e.noGrav = true; e.contact = e.state === 'dash'; e.contactMul = 1;
    const sp = e.speed;
    if (e.state === 'dash') { e.invisible = false; if (e.timer <= 0) { e.state = 'retreat'; e.timer = 0.9; } return; }
    if (e.state === 'retreat') {
      e.vx = approach(e.vx, -sign(dx) * sp * 1.2, 900 * dt); e.vy = approach(e.vy, -60, 600 * dt);
      if (e.timer <= 0) e.state = 'stalk';
      return;
    }
    const lowHp = e.hp < e.maxHp * 0.3 && e.iq >= 0.7; // smart ghosts keep away when hurt
    const hx = P.x + P.w / 2 + e.side * (lowHp ? 320 : 130), hy = P.y - 30;
    e.vx = approach(e.vx, clamp((hx - (e.x + e.w / 2)) * 2.5, -sp, sp), 700 * dt);
    e.vy = approach(e.vy, clamp((hy - e.y) * 2.5, -sp, sp), 700 * dt);
    e.invisible = e.iq >= 0.5 && dist > 90;
    e.face = sign(dx) || e.face;
    if (!lowHp && dist < 190 && e.cd <= 0) {
      if (e.iq >= 0.7 && Math.random() < 0.35) { // feint
        e.state = 'retreat'; e.timer = 0.4; e.cd = 0.5; e.invisible = false; e.vx = sign(dx) * sp * 1.6;
        return;
      }
      const a = Math.atan2(dy, dx);
      e.vx = Math.cos(a) * 380; e.vy = Math.sin(a) * 380;
      e.state = 'dash'; e.timer = 0.42; e.cd = 2.2; e.side = -e.side;
    }
  },

  flyer(e, dt, dx, dy, dist) {
    const P = G.player;
    e.noGrav = true; e.contact = e.state === 'dive'; e.contactMul = 1;
    if (e.state === 'dive') {
      const gx = e.diveX - (e.x + e.w / 2), gy = e.diveY - (e.y + e.h / 2), gd = Math.hypot(gx, gy) || 1;
      e.vx = gx / gd * 430; e.vy = gy / gd * 430;
      if (gd < 20 || e.timer <= 0 || e.onGround || e.hitWall) { e.state = 'rise'; e.timer = 0.7; }
      return;
    }
    if (e.state === 'rise') { e.vy = -220; e.vx *= 0.96; if (e.timer <= 0) e.state = 'hover'; return; }
    const hx = P.x + P.w / 2 + e.side * 150, hy = Math.max(40, P.y - 150);
    e.vx = approach(e.vx, clamp((hx - (e.x + e.w / 2)) * 2.5, -e.speed, e.speed), 600 * dt);
    e.vy = approach(e.vy, clamp((hy - e.y) * 2.5, -e.speed, e.speed), 600 * dt);
    e.face = sign(dx) || e.face;
    if (e.cd <= 0 && dist < 380) { // dives at where you are going
      e.diveX = P.x + P.w / 2 + P.vx * 0.4 * e.iq; e.diveY = P.y + P.h / 2;
      e.state = 'dive'; e.timer = 1.0; e.cd = 2.3; e.side = -e.side;
    }
  },

  // Transformed Green (Mutated) demons
  beast(e, dt, dx, dy, dist) {
    const P = G.player;
    e.contactMul = 1;
    if (e.t.fly) {
      e.noGrav = true; e.noclip = true; e.invisible = false;
      if (e.state === 'dash') { if (e.timer <= 0) e.state = 'stalk'; return; }
      const sp = e.speed * 1.5;
      e.vx = approach(e.vx, clamp(dx * 3, -sp, sp), 900 * dt);
      e.vy = approach(e.vy, clamp((dy - 20) * 3, -sp, sp), 900 * dt);
      if (dist < 220 && e.cd <= 0) { const a = Math.atan2(dy, dx); e.vx = Math.cos(a) * 480; e.vy = Math.sin(a) * 480; e.state = 'dash'; e.timer = 0.4; e.cd = 1.3; }
      e.face = sign(dx) || e.face;
      return;
    }
    if (e.state === 'leap') { if (e.timer <= 0 && e.onGround) { e.state = 'chase'; e.vx *= 0.3; } return; }
    walk(e, sign(dx), e.speed * 1.45, dt);
    e.face = sign(dx) || e.face;
    if (dist < 230 && e.onGround && e.cd <= 0) {
      const tx = dx + P.vx * 0.4 * e.iq;
      e.state = 'leap'; e.timer = 0.2; e.vy = -520; e.vx = clamp(tx / 0.6, -420, 420); e.cd = 1.4;
    }
  },
};

function enemyStrike(e) {
  const P = G.player, r = e.t.range + 10;
  const box = { x: e.face > 0 ? e.x + e.w - 6 : e.x - r + 6, y: e.y, w: r, h: e.h };
  fxSlash(box, e.face, e.color, e.baseDmg >= 18);
  if (overlap(box, P)) hurtPlayer(edmg(e), { src: e, kbx: e.face * 360 });
  if (e.t.friendly) { // war brutes swing wide and hit their own side
    for (const o of G.enemies) {
      if (o === e || o.dead || o.isBoss || !overlap(box, o)) continue;
      damageEnemy(o, edmg(e) * 0.6, 'friendly', {});
      floatText(o.x + o.w / 2, o.y - 16, 'OOPS', '#ff8a7a', 11);
    }
  }
  if (e.baseDmg >= 18) shake(4);
  sfx('hit');
}

function aimPoint(e, sx, sy, spd) {
  const P = G.player;
  if (e.iq < 0.45) return { x: e.seenX, y: e.seenY }; // shoots where you were
  let tx = P.x + P.w / 2, ty = P.y + P.h / 2;
  const t = Math.hypot(tx - sx, ty - sy) / spd, lead = (e.iq - 0.4) / 0.6;
  tx += P.vx * t * lead;
  if (e.iq >= 0.9 && !P.onGround) { // predicts where your jump will land
    const land = findGroundY(G.level, P.x + P.w / 2 + P.vx * t, P.y + P.h);
    ty += (P.vy * t + 0.5 * GRAV * t * t) * lead;
    if (land !== null) ty = Math.min(ty, land - P.h / 2);
  }
  return { x: tx, y: ty };
}

function fireEnemyProj(e) {
  const kind = e.t.proj, pd = PROJ[kind], spd = e.t.projSpeed || 300;
  const sx = e.x + e.w / 2 + e.face * 12, sy = e.y + e.h * 0.35;
  const aim = aimPoint(e, sx, sy, spd);
  let vx, vy;
  if (e.t.lob) {
    const tt = clamp(Math.abs(aim.x - sx) / spd * 1.3, 0.45, 1.4);
    vx = (aim.x - sx) / tt; vy = (aim.y - sy - 0.5 * 900 * tt * tt) / tt;
  } else {
    const a = Math.atan2(aim.y - sy, aim.x - sx);
    vx = Math.cos(a) * spd; vy = Math.sin(a) * spd;
    if (pd.grav) vy -= pd.grav * (Math.hypot(aim.x - sx, aim.y - sy) / spd) * 0.5;
  }
  G.projectiles.push({
    x: sx, y: sy, vx, vy, r: pd.r, color: pd.color, kind, hostile: true, dmg: e.fake ? 0 : edmg(e), life: 4,
    grav: e.t.lob ? 900 : (pd.grav || 0), freeze: pd.freeze, burn: pd.burn, homing: pd.homing || 0,
  });
  sfx('shoot');
}

function tryDodge(e) {
  for (const p of G.projectiles) {
    if (p.hostile) continue;
    const rx = e.x + e.w / 2 - p.x, ry = e.y + e.h / 2 - p.y;
    if (Math.abs(rx) < 170 && Math.abs(ry) < 70 && sign(p.vx) === sign(rx)) {
      e.dodgeCd = 1.0;
      if (Math.random() < e.iq * 0.6) {
        if (e.t.teleport) teleportAway(e);
        else if (e.noGrav) e.vy = ry > 0 ? 320 : -320;
        else if (e.onGround) e.vy = -620;
        floatText(e.x + e.w / 2, e.y - 10, 'dodge', '#ffffff', 11);
      }
      return;
    }
  }
}

function teleportAway(e) {
  const P = G.player, L = G.level;
  for (let tries = 0; tries < 6; tries++) {
    const nx = P.x + (Math.random() < 0.5 ? -1 : 1) * rand(240, 340);
    if (nx < Cam.minX + 20 || nx > L.w * TILE - 80) continue;
    let ny;
    if (e.noGrav) ny = Math.max(30, P.y - rand(60, 140));
    else { const gy = findGroundY(L, nx + e.w / 2, 0); if (gy === null) continue; ny = gy - e.h; }
    addParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 12, 160);
    e.x = nx; e.y = ny; e.vx = 0; e.vy = 0;
    addParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 12, 160);
    return;
  }
}

// Fake copies. Smart illusionists put them where you are heading.
function spawnIllusions(e, deity) {
  const P = G.player;
  for (const k of [-1, 1]) {
    const nx = P.x + (e.iq >= 0.7 ? P.vx * 0.8 : 0) + k * rand(110, 170);
    const gy = findGroundY(G.level, nx, 0);
    if (gy === null || nx < Cam.minX + 20) continue;
    const f = makeEnemy('illusionist', nx, gy, deity || e.deity);
    Object.assign(f, { fake: true, hp: 1, maxHp: 1, life: 7, active: true, summoned: true, canTransform: false, cd3: 99 });
    G.enemies.push(f);
    addParticles(nx, gy - 20, '#a46bff', 10, 120);
  }
}

function transformEnemy(e) {
  e.transformed = true;
  const ow = e.w, oh = e.h;
  e.w = Math.round(e.w * 1.25); e.h = Math.round(e.h * 1.2); e.x -= (e.w - ow) / 2; e.y -= e.h - oh;
  e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25);
  e.state = 'chase'; e.cd = 0.6; e.shieldHp = 0; e.invisible = false;
  if (!e.t.fly) { e.noGrav = false; e.noclip = false; }
  floatText(e.x + e.w / 2, e.y - 12, 'MUTATES!', e.color, 15);
  addParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 24, 220);
  sfx('power');
}

// Damage sources that come from the player (and their shadow clones)
const PLAYER_SRC = new Set(['melee', 'yellow', 'red', 'blue', 'orange', 'green', 'purple', 'pink']);
function damageEnemy(e, dmg, src, o = {}) {
  if (e.dead) return 0;
  if (PLAYER_SRC.has(src) && G.save.eyes.red) dmg *= 2; // just owning the Red Eye doubles all your damage
  if (e.isBoss) {
    if (e.state === 'intro' || e.state === 'roar') return 0;
    if (e.shieldT > 0) { if (Math.random() < 0.3) floatText(e.x + e.w / 2, e.y - 10, 'IMMUNE', '#bfe9ff', 12); return 0; }
    if (e.onDamage) dmg = e.onDamage(e, dmg, src);
    if (dmg <= 0) return 0;
  } else if (e.shieldHp > 0 && o.fromX !== undefined && src !== 'burn' && src !== 'hazard' && src !== 'friendly') {
    const from = sign(o.fromX - (e.x + e.w / 2)) || 1;
    if (from === e.shieldFace) { // hit the shield: go around it or break it
      e.shieldHp -= dmg;
      addParticles(e.x + e.w / 2 + from * e.w / 2, e.y + e.h / 2, '#bfe9ff', 5, 140);
      if (e.shieldHp <= 0) { floatText(e.x + e.w / 2, e.y - 12, 'SHIELD BROKEN', '#bfe9ff', 13); shake(3); }
      else floatText(e.x + e.w / 2, e.y - 12, 'BLOCK', '#bfe9ff', 11);
      return 0;
    }
  }
  if (e.t && e.t.armor && src !== 'hazard') dmg *= 1 - e.t.armor;
  e.active = true;
  e.hp -= dmg; e.flash = 0.1;
  if (src !== 'burn') floatText(e.x + e.w / 2 + rand(-6, 6), e.y - 4, String(Math.round(dmg)), src === 'friendly' ? '#ff9a8a' : '#ffffff', dmg >= 30 ? 17 : 13);
  if (o.kb && !e.isBoss) { e.vx = o.kb; if (!e.noGrav && e.onGround) e.vy = -160; }
  if (e.hp <= 0) killEnemy(e);
  return dmg;
}

function killEnemy(e, silent) {
  if (e.dead) return;
  e.dead = true; e.hp = 0;
  if (e.isClone) { addParticles(e.x + e.w / 2, e.y + e.h / 2, '#a46bff', 22, 200); floatText(e.x + e.w / 2, e.y - 10, 'ILLUSION', '#c9a6ff', 13); return; }
  addParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, e.isBoss ? 60 : 16, 240, 0.8);
  addParticles(e.x + e.w / 2, e.y + e.h / 2, '#1a0d12', 10, 180);
  if (e.isChampion) { onChampionDefeated(e); return; }
  if (e.isKing) { onKingDefeated(e); return; }
  if (e.isIrene) { onIreneDefeated(e); return; }
  if (e.fake || silent) return;
  if (e.t.split && e.size > 0.55) { // splitters break into two smaller demons
    for (const k of [-1, 1]) {
      const c = makeEnemy(e.type, e.x, e.y + e.h, e.deity);
      c.size = e.size * 0.7;
      c.w = Math.round(e.t.w * c.size); c.h = Math.round(e.t.h * c.size);
      c.x = e.x + e.w / 2 - c.w / 2; c.y = e.y + e.h - c.h;
      c.maxHp = c.hp = e.maxHp * 0.45; c.baseDmg = e.baseDmg * 0.8;
      c.active = true; c.canTransform = false; c.summoned = e.summoned;
      c.vx = k * (e.iq >= 0.7 ? 280 : 120); c.vy = -320; c.cd = 0.8; // smart halves spread apart
      G.enemies.push(c);
    }
    floatText(e.x + e.w / 2, e.y - 10, 'SPLIT!', '#7dff6a', 13);
  }
}
