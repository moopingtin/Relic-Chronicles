'use strict';
// Game loop, input, screens and saving.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---------- input ----------
const Input = { keys: {}, pressed: {}, mouse: { x: 0, y: 0, clicked: false, moved: false } };
const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
addEventListener('keydown', e => {
  if (G.state === 'title' && G.code.focus) { codeKey(e); return; } // typing into the secret code bar
  if (PREVENT.has(e.code)) e.preventDefault();
  if (!Input.keys[e.code]) Input.pressed[e.code] = true;
  Input.keys[e.code] = true;
});
addEventListener('keyup', e => { Input.keys[e.code] = false; });
addEventListener('blur', () => { Input.keys = {}; });
function mousePos(e) {
  const r = canvas.getBoundingClientRect();
  Input.mouse.x = (e.clientX - r.left) * VW / r.width;
  Input.mouse.y = (e.clientY - r.top) * VH / r.height;
}
canvas.addEventListener('mousemove', e => { mousePos(e); Input.mouse.moved = true; });
canvas.addEventListener('mousedown', e => { mousePos(e); Input.mouse.clicked = true; canvas.focus(); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
const anyDown = list => list.some(c => Input.keys[c]);
const anyPressed = list => list.some(c => Input.pressed[c]);
const CONFIRM = ['Enter', 'Space', 'KeyJ'];
const inRect = (m, r) => m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h;

// ---------- saving ----------
// Collected eyes live in this browser (localStorage) and in the page's hot-reload snapshot.
const SAVE_KEY = 'relicChronicles.save.v1';
function cleanSave(s) {
  const eyes = {};
  if (s && s.eyes) for (const id of ALL_EYES) if (s.eyes[id]) eyes[id] = true;
  const look = {};
  if (s && s.look) for (const k of ['head', 'back', 'cloak', 'pet']) if (typeof s.look[k] === 'string') look[k] = s.look[k];
  return { eyes, look, beaten: !!(s && s.beaten), hue: !!(s && s.hue), ireneBeaten: !!(s && s.ireneBeaten) };
}
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) return cleanSave(s); } catch (e) { /* storage unavailable */ }
  return cleanSave(null);
}
function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) { /* storage unavailable */ }
}

const G = {
  state: 'intro', stateT: 0, time: 0, save: loadSave(), level: null, levelId: null, player: null,
  enemies: [], allies: [], projectiles: [], particles: [], effects: [], texts: [], boss: null,
  sel: 0, dialog: null, banner: null, darkT: 0, resetArm: 0, msg: null, checkpoint: null, freed: null, lastPower: null,
  code: { text: '', focus: false }, scene: null, victory: 'king', credits: null, titleFade: 0,
};

// ---------- level flow ----------
function startLevel(id) {
  G.levelId = id;
  G.level = id === 'king' ? buildKingArena() : id === 'irene' ? buildIreneArena() : buildLevel(id);
  const L = G.level;
  G.enemies = []; G.allies = []; G.projectiles = []; G.particles = []; G.effects = []; G.texts = [];
  G.boss = null; G.darkT = 0; G.freed = null;
  G.player = makePlayer(L.start.x, L.start.y);
  setupPlayer(G.player);
  G.checkpoint = L.start;
  Cam.minX = 0; Cam.shake = 0;
  if (id === 'king') {
    const k = makeKing(L.kingSpawn.x, L.kingSpawn.y);
    G.enemies.push(k); G.boss = k;
    G.banner = { text: 'The Demon King', sub: 'He wears the power he tore from all six deities. Turn their Eyes against him.', t: 3.5, max: 3.5 };
  } else if (id === 'irene') {
    const b = makeIrene(L.bossSpawn.x, L.bossSpawn.y);
    G.enemies.push(b); G.boss = b;
  } else {
    for (const s of L.spawns) G.enemies.push(makeEnemy(s.type, s.x, s.y, id));
    const d = DEITIES[id];
    G.banner = id === 'pink' && !G.save.eyes.pink
      ? { text: d.level, sub: 'A faint, sad melody drifts through the garden. Someone is waiting beyond Cacophon, the Song Thief.', t: 3.5, max: 3.5 }
      : { text: d.level, sub: `Demons carry ${d.name}'s stolen power. Reach the shrine and defeat the ${d.champion}.`, t: 3.5, max: 3.5 };
  }
  snapCamera(G.player, L);
  G.state = 'level';
  if (id === 'irene') startIreneIntro();
}

function lockArena() {
  const L = G.level, d = DEITIES[L.id];
  L.locked = true;
  const wx = L.arenaX / TILE - 1;
  for (let y = 0; y < L.h; y++) setTile(L, wx, y, T.SOLID);
  Cam.minX = L.arenaX - TILE;
  G.checkpoint = L.arenaCheckpoint;
  spawnChampion();
  G.banner = { text: d.champion, sub: `Champion of ${d.name}'s stolen power`, t: 2.6, max: 2.6 };
  shake(8); sfx('boom');
}
function spawnChampion() {
  const L = G.level, c = makeChampion(L.id, L.champion.x, L.champion.y);
  G.enemies.push(c); G.boss = c;
}

function respawn() {
  const P = G.player, L = G.level, cp = G.checkpoint || L.start;
  if (P.transform) endTransform(P);
  Object.assign(P, { x: cp.x, y: cp.y - P.h - 2, vx: 0, vy: 0, hp: P.maxHp, dead: false, inv: 1.5, frozen: 0, burn: 0, shieldT: 0, dashT: 0, dashShadow: false, noGrav: false });
  G.projectiles = []; G.effects = []; G.darkT = 0; G.allies = [];
  if (G.boss && !G.boss.dead) { // the fight starts over
    const old = G.boss;
    G.enemies = G.enemies.filter(e => e !== old && !e.summoned);
    if (old.isKing) { const k = makeKing(L.kingSpawn.x, L.kingSpawn.y); G.enemies.push(k); G.boss = k; }
    else if (old.isIrene) { const b = makeIrene(L.bossSpawn.x, L.bossSpawn.y); G.enemies.push(b); G.boss = b; }
    else spawnChampion();
  }
  snapCamera(P, L);
  G.state = 'level';
}

function onChampionDefeated(e) {
  G.boss = null; sfx('eye'); shake(12);
  for (const o of G.enemies) if (o !== e && !o.dead) { o.dead = true; addParticles(o.x + o.w / 2, o.y + o.h / 2, o.color, 10, 160); }
  G.projectiles = G.projectiles.filter(p => !p.hostile);
  G.darkT = 0;
  const L = G.level;
  G.freed = { id: L.id, x: L.shrine.x, y: -80, ty: L.shrine.y - 150, t: 0 };
  G.state = 'freeing'; G.stateT = 0;
}
function onKingDefeated() {
  G.boss = null; sfx('eye'); shake(16);
  for (const o of G.enemies) if (!o.dead) o.dead = true;
  G.projectiles = []; G.darkT = 0;
  G.freed = { id: 'all', x: 0, y: -80, ty: 190, t: 0 };
  G.state = 'freeing'; G.stateT = 0;
}
function afterFreeing() {
  const F = G.freed;
  if (F.id === 'irene') { afterIrene(); return; }
  if (F.id === 'pink') { afterDaisynth(); return; }
  if (F.id === 'all') {
    const lines = SUGGESTED_ORDER.map(id => ({ who: DEITIES[id].name, color: DEITIES[id].color, text: DEITIES[id].kingLine, squid: id }));
    lines.push({ who: '', color: '#ffffff', text: 'With the six Eyes returned, the Demon King is gone. The deities shine again, and the Chronicle is complete.' });
    startDialog(lines, () => {
      G.save.beaten = true; writeSave(); G.freed = null;
      startCredits(() => { G.victory = 'king'; G.state = 'victory'; G.stateT = 0; });
    });
    return;
  }
  const d = DEITIES[F.id];
  const lines = d.lines.map(text => ({ who: `${d.name}, ${d.epithet}`, color: d.color, text, squid: F.id }));
  lines.push({ who: '', color: d.color, text: `You received the ${d.colorName} Eye of ${d.name}! ${d.powerName}: ${d.powerDesc}.`, squid: F.id });
  startDialog(lines, () => {
    const first = !G.save.eyes[F.id];
    G.save.eyes[F.id] = true; G.lastPower = F.id; writeSave();
    G.freed = null; toSanctum();
    G.sel = Math.min(5, SUGGESTED_ORDER.indexOf(F.id) + 1);
    const n = ownedEyes().length;
    G.msg = { text: first ? (n === 6 ? 'All six Eyes are yours. The Demon King\'s gate is open!' : `${d.colorName} Eye obtained! ${n} of 6 Eyes.`) : `${d.name} thanks you again.`, t: 4 };
  });
}

function startDialog(lines, onEnd) { G.dialog = { lines, idx: 0, chars: 0, lineT: 0, onEnd }; G.state = 'dialog'; }
function toSanctum() { G.state = 'sanctum'; G.stateT = 0; }

// ---------- update ----------
function update(dt) {
  G.time += dt; G.stateT += dt;
  if (G.banner) G.banner.t -= dt;
  if (G.msg) { G.msg.t -= dt; if (G.msg.t <= 0) G.msg = null; }
  switch (G.state) {
    case 'intro': updateIntro(); break;
    case 'credits': updateCredits(dt); break;
    case 'title':
      updateTitle();
      break;
    case 'sanctum': updateSanctum(dt); break;
    case 'wardrobe': updateWardrobe(); break;
    case 'level': updateLevel(dt); break;
    case 'freeing': {
      const F = G.freed;
      F.y += (F.ty - F.y) * Math.min(1, dt * 2.5);
      if (Math.random() < 0.5) addParticles(F.id === 'all' ? VW / 2 + Cam.x + rand(-260, 260) : F.x, F.y + 30, F.id === 'all' ? '#ffffff' : F.id === 'irene' ? hueAt(G.time * 3) : DEITIES[F.id].color, 1, 80, 1, 3, -40);
      updateFx(dt);
      if (G.stateT > 2) afterFreeing();
      break;
    }
    case 'dialog': {
      const D = G.dialog;
      D.chars += dt * 60; D.lineT += dt;
      updateFx(dt);
      if (D.lineT > 0.35 && (anyPressed(CONFIRM) || Input.mouse.clicked)) { // brief guard so attack-mashing doesn't skip lines
        const len = D.lines[D.idx].text.length;
        if (D.chars < len) D.chars = len;
        else { D.idx++; D.chars = 0; D.lineT = 0; sfx('click'); if (D.idx >= D.lines.length) { G.dialog = null; D.onEnd(); } }
      }
      break;
    }
    case 'paused':
      if (anyPressed(['Escape', 'KeyP', 'Enter'])) G.state = 'level';
      else if (anyPressed(['KeyX'])) toSanctum();
      break;
    case 'gameover':
      updateFx(dt);
      if (G.stateT > 0.8 && (anyPressed(['Enter', 'Space']) || Input.mouse.clicked)) respawn();
      else if (anyPressed(['Escape'])) toSanctum();
      break;
    case 'victory':
      if (G.stateT > 1 && (anyPressed(CONFIRM) || Input.mouse.clicked)) toSanctum();
      break;
  }
}

function updateLevel(dt) {
  if (anyPressed(['Escape', 'KeyP'])) { G.state = 'paused'; return; }
  const P = G.player, L = G.level;
  updatePlayer(dt);
  if (G.state !== 'level') return;
  for (const e of G.enemies) e.buffed = false;
  for (const e of G.enemies) { // splits and summons may be appended mid-loop; they update this frame too
    if (e.dead) continue;
    if (e.isBoss) e.update(e, dt); else updateEnemy(e, dt);
    if (G.state !== 'level') break;
  }
  if (G.state === 'level') updateAllies(dt);
  updateProjectiles(dt);
  updateFx(dt);
  G.enemies = G.enemies.filter(e => !e.dead);
  if (G.darkT > 0) G.darkT -= dt;
  for (const cp of L.checkpoints) if (!cp.hit && P.x > cp.x) {
    cp.hit = true; G.checkpoint = cp; healPlayer(30);
    floatText(cp.x, cp.y - 64, 'Checkpoint', '#9fffe0', 15); sfx('power');
  }
  if (!L.locked && L.id !== 'king' && P.x > L.arenaX + TILE * 3) lockArena();
  updateCamera(dt, P, L);
}

function nearestEnemy(x, y, range, skip) {
  let best = null, bd = range;
  for (const e of G.enemies) {
    if (e.dead || e.fake || (skip && skip.has(e))) continue;
    const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function updateProjectiles(dt) {
  const P = G.player, L = G.level;
  for (const p of G.projectiles) {
    p.life -= dt;
    if (p.life <= 0) { p.dead = true; continue; }
    if (p.homing) {
      let tx, ty;
      if (p.hostile) { tx = P.x + P.w / 2; ty = P.y + P.h / 2; }
      else { const e = nearestEnemy(p.x, p.y, 520, p.hit); if (e) { tx = e.x + e.w / 2; ty = e.y + e.h / 2; } }
      if (tx !== undefined) {
        const sp = Math.hypot(p.vx, p.vy), cur = Math.atan2(p.vy, p.vx);
        let da = Math.atan2(ty - p.y, tx - p.x) - cur;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        const na = cur + clamp(da, -p.homing * dt, p.homing * dt);
        p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
      }
    }
    if (p.wave) { p.wt = (p.wt || 0) + dt; p.vy = Math.cos(p.wt * 9) * p.wave; } // leaves flutter up and down
    if (p.grav) p.vy += p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (isSolid(tileAt(L, Math.floor(p.x / TILE), Math.floor(p.y / TILE)))) { if (p.onLand) p.onLand(p); p.dead = true; addParticles(p.x, p.y, p.color, 5, 120, 0.3); continue; }
    if (p.y > VH + 40 || p.y < -240) { p.dead = true; continue; }
    if (p.hostile) {
      if (!P.dead && circleRect(p, P)) {
        if (p.dmg <= 0) { p.dead = true; addParticles(p.x, p.y, p.color, 6, 100, 0.3); continue; } // an illusion's bolt
        if (p.onLand) { p.onLand(p, P.y + P.h); p.dead = true; continue; } // a seed bursts into brambles at your feet
        if (hurtPlayer(p.dmg, { freeze: p.freeze, burn: p.burn, kbx: sign(p.vx) * (p.kb || 220) })) { p.dead = true; addParticles(p.x, p.y, p.color, 8, 160, 0.4); }
      }
    } else {
      for (const e of G.enemies) {
        if (e.dead || (p.hit && p.hit.has(e)) || !circleRect(p, e)) continue;
        damageEnemy(e, p.dmg, p.src, { fromX: p.x - p.vx * 0.05, kb: sign(p.vx) * (p.kbPow || 60) });
        if (p.onHit && !e.dead) p.onHit(e);
        addParticles(p.x, p.y, p.color, 6, 140, 0.3);
        if (p.pierce) p.hit.add(e); else { p.dead = true; break; }
      }
    }
  }
  G.projectiles = G.projectiles.filter(p => !p.dead);
}

// ---------- the Sanctum (level select) ----------
function sanctumCards() {
  const cw = 292, ch = 148, gap = 18, x0 = (VW - (cw * 3 + gap * 2)) / 2;
  const out = SUGGESTED_ORDER.map((id, i) => ({ id, i, x: x0 + (i % 3) * (cw + gap), y: 92 + Math.floor(i / 3) * (ch + gap), w: cw, h: ch }));
  if (G.save.hue) { // secret mode: Irene's card sits beside the King's
    const hw = (cw * 3 + gap * 2 - gap) / 2;
    out.push({ id: 'king', i: 6, x: x0, y: 430, w: hw, h: 56 });
    out.push({ id: 'irene', i: 7, x: x0 + hw + gap, y: 430, w: hw, h: 56 });
  } else out.push({ id: 'king', i: 6, x: VW / 2 - 210, y: 430, w: 420, h: 56 });
  return out;
}
const RESET_RECT = { x: VW - 162, y: VH - 42, w: 148, h: 30 };

function updateSanctum() {
  if (G.stateT < 0.5) return; // ignore keys still held from the last screen
  const cards = sanctumCards(), m = Input.mouse;
  const hue = G.save.hue;
  if (G.sel > 6 && !hue) G.sel = 6;
  const side = () => { if (G.sel >= 6) G.sel = hue ? 13 - G.sel : 6; };
  if (anyPressed(['ArrowLeft', 'KeyA'])) { if (G.sel >= 6) side(); else G.sel = G.sel % 3 === 0 ? G.sel + 2 : G.sel - 1; }
  if (anyPressed(['ArrowRight', 'KeyD'])) { if (G.sel >= 6) side(); else G.sel = G.sel % 3 === 2 ? G.sel - 2 : G.sel + 1; }
  if (anyPressed(['ArrowDown', 'KeyS'])) G.sel = G.sel < 3 ? G.sel + 3 : G.sel >= 6 ? G.sel : (hue && G.sel === 5 ? 7 : 6);
  if (anyPressed(['ArrowUp', 'KeyW'])) G.sel = G.sel === 7 ? 5 : G.sel === 6 ? (hue ? 3 : 4) : (G.sel >= 3 ? G.sel - 3 : G.sel);
  if (m.moved) for (const c of cards) if (inRect(m, c)) G.sel = c.i;
  if (G.resetArm > 0) G.resetArm -= 1 / 60;
  const doReset = () => {
    if (G.resetArm > 0) { G.save = cleanSave(null); writeSave(); G.lastPower = null; G.resetArm = 0; G.msg = { text: 'Progress reset. All six Eyes are back with the demons.', t: 3 }; }
    else { G.resetArm = 3; }
    sfx('click');
  };
  if (anyPressed(['KeyC'])) { openWardrobe(); return; }
  if (m.clicked) {
    if (inRect(m, LOOK_ICON)) { openWardrobe(); return; }
    if (inRect(m, RESET_RECT)) { doReset(); return; }
    for (const c of cards) if (inRect(m, c)) { chooseCard(c); return; }
  }
  if (anyPressed(['KeyR'])) doReset();
  if (anyPressed(['Enter', 'Space', 'KeyJ'])) chooseCard(cards[G.sel]);
}
function chooseCard(c) {
  sfx('click');
  if (c.id === 'irene') { startLevel('irene'); return; }
  if (c.id !== 'king') { startLevel(c.id); return; }
  const n = ownedEyes().length;
  if (n === 6) startLevel('king');
  else G.msg = { text: `The gate is sealed. Collect all six Eyes first (${n} of 6).`, t: 3 };
}

// ---------- screens ----------
function updateTitle() {
  const m = Input.mouse, C = G.code;
  if (G.titleFade > 0 && G.stateT < 0.4) return; // don't let a key that skipped the intro also skip the title
  if (m.clicked) {
    if (inRect(m, CODE_RECT)) { C.focus = true; return; }
    if (C.focus) { C.focus = false; return; }
    toSanctum(); sfx('click'); return;
  }
  if (anyPressed(CONFIRM)) { toSanctum(); sfx('click'); }
}

function drawTitle(t) {
  const hue = G.save.hue;
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, hue ? '#0d0b1c' : '#07050d'); g.addColorStop(1, hue ? '#2a2350' : '#1b0c22');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 60; i++) { ctx.fillStyle = `rgba(255,255,255,${0.2 + hash01(i) * 0.5})`; ctx.fillRect(hash01(i * 3.1) * VW, hash01(i * 7.7) * VH * 0.6, 2, 2); }
  SUGGESTED_ORDER.slice().sort((a, b) => POWER_ORDER.indexOf(a) - POWER_ORDER.indexOf(b)).forEach((id, i) => {
    const x = VW / 2 + (i - 2.5) * 130, y = 330 + Math.abs(i - 2.5) * 14;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, 80);
    gr.addColorStop(0, DEITIES[id].color + '40'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - 80, y - 80, 160, 160);
    drawSquid(ctx, x, y, 1.15, DEITIES[id].color, t + i * 0.7, true);
  });
  if (hue) {
    const gr = ctx.createRadialGradient(VW / 2, 250, 0, VW / 2, 250, 110);
    gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(VW / 2 - 110, 140, 220, 220);
    drawIreneSquid(ctx, VW / 2, 248, 1.25, t);
    const tg = ctx.createLinearGradient(VW / 2 - 300, 0, VW / 2 + 300, 0);
    for (let i = 0; i <= 6; i++) tg.addColorStop(i / 6, hueAt(t, i * 60));
    ctx.save(); ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 20;
    text(ctx, 'The Hue Chromacles', VW / 2, 104, 56, tg, 'center', '800'); ctx.restore();
    body(ctx, 'The Demon King is gone, and the six Eyes shine again.', VW / 2, 140, 17, '#e6dcf5', 'center');
    body(ctx, 'Now Irene, mother of Blue, Red and Yellow, wants to see if you are worthy of them.', VW / 2, 164, 17, '#e6dcf5', 'center');
  } else {
    ctx.save(); ctx.shadowColor = '#ffd83a'; ctx.shadowBlur = 24;
    text(ctx, 'RelicChronicles', VW / 2, 118, 60, '#fff4d6', 'center', '800'); ctx.restore();
    body(ctx, 'The Demon King has stolen the powers of the six squid deities.', VW / 2, 162, 17, '#e6dcf5', 'center');
    body(ctx, 'Free each deity, earn its glowing Eye, and gather all six relics to face him.', VW / 2, 186, 17, '#e6dcf5', 'center');
  }
  drawCodeBar(t);
  if (G.msg) body(ctx, G.msg.text, VW / 2, 472, 15, '#fff4d6', 'center', '800');
  else if (Math.floor(t * 2) % 2 === 0) text(ctx, 'Press Enter or click to begin', VW / 2, 474, 20, hue ? '#ffffff' : '#ffd83a', 'center', '700');
  if (G.titleFade > 0 && G.stateT < G.titleFade) { ctx.fillStyle = `rgba(0,0,0,${1 - G.stateT / G.titleFade})`; ctx.fillRect(0, 0, VW, VH); } // fade in after the intro
  body(ctx, 'A/D move · W or Space jump · J or click attack · E Eye power · Shift dash · ← → or 1-6 switch Eye · Esc pause', VW / 2, 516, 13, '#9d94ad', 'center');
}

function drawSanctum(t) {
  ctx.fillStyle = '#0c0a14'; ctx.fillRect(0, 0, VW, VH);
  const g = ctx.createRadialGradient(VW / 2, 470, 20, VW / 2, 470, 420);
  g.addColorStop(0, ownedEyes().length === 6 ? 'rgba(255,42,74,0.25)' : 'rgba(120,80,200,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  text(ctx, 'The Sanctum of the Six', VW / 2, 50, 32, '#fff4d6', 'center', '700');
  drawLookIcon(t);
  body(ctx, 'Choose a deity to free. Cards run from easiest to hardest.', VW / 2, 74, 14, '#a79cba', 'center');
  const cards = sanctumCards();
  for (const c of cards) {
    const sel = G.sel === c.i;
    if (c.id === 'irene') {
      ctx.fillStyle = '#1c1a2c'; rr(ctx, c.x, c.y, c.w, c.h, 10); ctx.fill();
      ctx.strokeStyle = sel ? hueAt(t) : '#3a3552'; ctx.lineWidth = sel ? 3 : 1.5; ctx.stroke();
      drawIreneSquid(ctx, c.x + 34, c.y + 26, 0.5, t);
      text(ctx, 'Face Irene, Mother of Colors', c.x + c.w / 2 + 16, c.y + 25, 18, '#ffffff', 'center', '700');
      body(ctx, G.save.ireneBeaten ? 'Her Rainbow Eye is yours (you can face her again).' : 'Blue, Red and Yellow were born from her colors.', c.x + c.w / 2 + 16, c.y + 45, 13, '#d9d4ec', 'center');
      continue;
    }
    if (c.id === 'king') {
      const n = ownedEyes().length, open = n === 6;
      ctx.fillStyle = open ? '#2a0a12' : '#16131e'; rr(ctx, c.x, c.y, c.w, c.h, 10); ctx.fill();
      ctx.strokeStyle = sel ? (open ? '#ff2a4a' : '#8a8396') : '#2e2a3a'; ctx.lineWidth = sel ? 3 : 1.5; ctx.stroke();
      text(ctx, open ? 'Face the Demon King' : 'The Demon King\'s Gate', c.x + c.w / 2, c.y + 25, 19, open ? '#ff8a9a' : '#a79cba', 'center', '700');
      body(ctx, G.save.beaten ? 'Defeated. The Chronicle is complete (you can fight him again).' : (open ? 'All six Eyes are yours. The gate is open.' : `Sealed: ${n} of 6 Eyes collected`), c.x + c.w / 2, c.y + 45, 13, open ? '#ffd6dc' : '#7d748d', 'center');
      continue;
    }
    const d = DEITIES[c.id], got = !!G.save.eyes[c.id];
    ctx.fillStyle = got ? '#1a1726' : '#141220'; rr(ctx, c.x, c.y, c.w, c.h, 10); ctx.fill();
    ctx.strokeStyle = sel ? d.color : '#2e2a3a'; ctx.lineWidth = sel ? 3 : 1.5; ctx.stroke();
    const sx = c.x + 52, sy = c.y + 72;
    const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, 60);
    gr.addColorStop(0, d.color + (got ? '55' : '22')); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(sx - 60, sy - 60, 120, 120);
    drawSquid(ctx, sx, sy, 0.95, d.color, t + c.i, got);
    if (!got) { // a demon seal holds the deity
      ctx.save(); ctx.strokeStyle = 'rgba(255,42,74,0.6)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(sx, sy - 4, 42, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    body(ctx, String(c.i + 1), c.x + c.w - 14, c.y + 22, 13, '#6f6880', 'right', '800');
    text(ctx, d.name, c.x + 104, c.y + 28, 19, d.color, 'left', '700');
    body(ctx, `${d.colorName} · ${d.epithet}`, c.x + 104, c.y + 45, 12, '#c9bfd8', 'left', '700');
    body(ctx, d.domains, c.x + 104, c.y + 63, 12, '#a79cba', 'left', '600');
    body(ctx, 'Power ' + '★'.repeat(d.stars) + '☆'.repeat(6 - d.stars), c.x + 104, c.y + 84, 13, '#f2d27a', 'left', '700');
    body(ctx, 'Mind: ' + d.mind, c.x + 104, c.y + 102, 12, '#c9bfd8', 'left', '700');
    body(ctx, d.level, c.x + 104, c.y + 120, 12, '#8d84a0', 'left', '600');
    body(ctx, got ? 'Eye obtained ✓' : `Eye held by the ${d.champion}`, c.x + 104, c.y + 137, 12, got ? '#8cffb0' : '#ff8a9a', 'left', '800');
  }
  ctx.fillStyle = G.resetArm > 0 ? '#5a1420' : '#1a1724'; rr(ctx, RESET_RECT.x, RESET_RECT.y, RESET_RECT.w, RESET_RECT.h, 8); ctx.fill();
  body(ctx, G.resetArm > 0 ? 'Click again to reset' : 'Reset progress (R)', RESET_RECT.x + RESET_RECT.w / 2, RESET_RECT.y + 20, 12, G.resetArm > 0 ? '#ffd6dc' : '#8d84a0', 'center', '700');
  body(ctx, 'Arrows or mouse to choose · Enter or click to play', 16, VH - 22, 12, '#6f6880', 'left', '600');
  if (G.msg) {
    ctx.fillStyle = 'rgba(5,3,10,0.85)'; rr(ctx, VW / 2 - 300, VH - 50, 600, 34, 8); ctx.fill();
    body(ctx, G.msg.text, VW / 2, VH - 28, 14, '#fff4d6', 'center', '700');
  }
}

function drawDialog(t) {
  const D = G.dialog; if (!D) return;
  const line = D.lines[D.idx];
  const x = 40, y = VH - 150, w = VW - 80, h = 128;
  ctx.fillStyle = 'rgba(6,4,12,0.92)'; rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = line.color; ctx.lineWidth = 2; ctx.stroke();
  let tx = x + 24;
  if (line.squid) { drawDeitySquid(ctx, line.squid, x + 62, y + 70, 0.9, t); tx = x + 120; }
  if (line.who) text(ctx, line.who, tx, y + 32, 18, line.color, 'left', '700');
  ctx.font = '600 17px "Nunito Sans", system-ui, sans-serif';
  const shown = line.text.slice(0, Math.floor(D.chars));
  wrapLines(ctx, shown, w - (tx - x) - 24).slice(0, 3).forEach((ln, i) => body(ctx, ln, tx, y + (line.who ? 60 : 44) + i * 22, 17, '#f2eef8'));
  if (D.chars >= line.text.length && Math.floor(t * 2) % 2 === 0) body(ctx, 'Enter ▸', x + w - 18, y + h - 14, 13, '#a79cba', 'right', '700');
}

function overlay(title, lines, color) {
  ctx.fillStyle = 'rgba(4,2,8,0.72)'; ctx.fillRect(0, 0, VW, VH);
  text(ctx, title, VW / 2, VH / 2 - 30, 42, color, 'center', '700');
  lines.forEach((l, i) => body(ctx, l, VW / 2, VH / 2 + 12 + i * 26, 17, '#e6dcf5', 'center', '700'));
}

function drawVictory(t) {
  ctx.fillStyle = '#07050d'; ctx.fillRect(0, 0, VW, VH);
  if (G.victory === 'irene') {
    SUGGESTED_ORDER.forEach((id, i) => {
      const a = t * 0.5 + i * Math.PI / 3, x = VW / 2 + Math.cos(a) * 250, y = 300 + Math.sin(a) * 90;
      drawSquid(ctx, x, y, 1.1, DEITIES[id].color, t + i, true);
    });
    drawIreneSquid(ctx, VW / 2, 290, 1.5, t);
    const tg = ctx.createLinearGradient(VW / 2 - 320, 0, VW / 2 + 320, 0);
    for (let i = 0; i <= 6; i++) tg.addColorStop(i / 6, hueAt(t, i * 60));
    ctx.save(); ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 20;
    text(ctx, 'The Hue Chromacles is complete', VW / 2, 110, 42, tg, 'center', '700'); ctx.restore();
    body(ctx, 'Irene has given you her blessing, and every color shines a little brighter.', VW / 2, 148, 17, '#e6dcf5', 'center');
    if (G.stateT > 1) body(ctx, 'Press Enter or click to return to the Sanctum', VW / 2, 500, 16, '#ffffff', 'center', '700');
    return;
  }
  SUGGESTED_ORDER.forEach((id, i) => {
    const a = t * 0.5 + i * Math.PI / 3, x = VW / 2 + Math.cos(a) * 250, y = 290 + Math.sin(a) * 90;
    drawSquid(ctx, x, y, 1.2, DEITIES[id].color, t + i, true);
  });
  ctx.save(); ctx.shadowColor = '#ffd83a'; ctx.shadowBlur = 24;
  text(ctx, 'The Chronicle is complete', VW / 2, 120, 44, '#fff4d6', 'center', '700'); ctx.restore();
  body(ctx, 'The Demon King has fallen and the six Eyes shine again.', VW / 2, 158, 17, '#e6dcf5', 'center');
  if (G.stateT > 1) body(ctx, 'Press Enter or click to return to the Sanctum', VW / 2, 500, 16, '#ffd83a', 'center', '700');
}

function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (G.state === 'dialog' && G.scene === 'reunion') { drawReunion(t); drawDialog(t); return; } // the FCOM reunion has its own backdrop
  switch (G.state) {
    case 'intro': drawIntro(t); break;
    case 'credits': drawCredits(t); break;
    case 'title': drawTitle(t); break;
    case 'sanctum': drawSanctum(t); break;
    case 'wardrobe': drawWardrobe(t); break;
    case 'victory': drawVictory(t); break;
    default:
      renderLevel(ctx, t);
      if (G.state === 'dialog') drawDialog(t);
      if (G.state === 'paused') overlay('Paused', ['Esc or Enter to resume', 'X to return to the Sanctum'], '#fff4d6');
      if (G.state === 'gameover' && G.stateT > 0.6) overlay('You have fallen', ['Enter or click to rise again at the last checkpoint', 'Esc to return to the Sanctum'], '#ff6a7a');
  }
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  render(G.time);
  Input.pressed = {}; Input.mouse.clicked = false; Input.mouse.moved = false;
  requestAnimationFrame(frame);
}

// Keep collected eyes across page updates (claude.ai hot reload), as well as in localStorage.
function boot(data) {
  if (data && data.save) {
    const s = cleanSave(data.save);
    for (const id of ALL_EYES) if (s.eyes[id]) G.save.eyes[id] = true;
    if (s.beaten) G.save.beaten = true;
    if (s.hue) G.save.hue = true;
    if (Object.keys(s.look).length) G.save.look = s.look;
    if (s.ireneBeaten) G.save.ireneBeaten = true;
    writeSave();
  }
  if (data && data.lastPower) G.lastPower = data.lastPower;
  applyTitle();
  window.claude?.hot?.snapshot?.(() => ({ save: G.save, lastPower: G.lastPower }));
  canvas.focus();
  requestAnimationFrame(frame);
}
if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
else boot(window.claude?.hot?.data ?? {});
