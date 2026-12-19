'use strict';
// Character customization. Open it from the icon in the top-right of the Sanctum (or press C there).
// Freeing deities unlocks cosmetics. Most are just for looks; a few also do something.

const LOOK_SLOTS = ['head', 'back', 'cloak', 'pet'];
const SLOT_NAMES = { head: 'Head', back: 'Back', cloak: 'Cloak', pet: 'Floating' };
const COSMETICS = {
  head: [
    { id: 'hood', name: 'Wanderer\'s Hood', desc: 'Your trusty hood.' },
    { id: 'volcano', name: 'Volcano Helmet', need: 'orange', desc: 'A smouldering helmet of rock. You can\'t be set on fire.', perk: true },
    { id: 'frostcrown', name: 'Frost Crown', need: 'blue', desc: 'A crown of living ice. Being frozen wears off twice as fast.', perk: true },
    { id: 'warhelm', name: 'War Helm', need: 'red', desc: 'Horned and dented. Just for looking tough.' },
    { id: 'stormcirclet', name: 'Storm Circlet', need: 'yellow', desc: 'A golden band with a crackling bolt. Just for looks.' },
    { id: 'antennae', name: 'Mutant Antennae', need: 'green', desc: 'Two wiggly stalks with glowing tips. Just for looks.' },
    { id: 'phantommask', name: 'Phantom Mask', need: 'purple', desc: 'Nyxshade\'s mask. Nobody knows who you are. Just for looks.' },
    { id: 'flowers', name: 'Flower Crown', need: 'pink', desc: 'Blooms that never wilt. Just for looks.' },
    { id: 'kingcrown', name: 'Crown of Stolen Eyes', need: 'king', desc: 'The Demon King\'s crown, now yours. Just for looks.' },
    { id: 'prismtiara', name: 'Prism Tiara', need: 'rainbow', desc: 'Irene\'s tiara, with a gem of every color. Just for looks.' },
  ],
  back: [
    { id: 'none', name: 'Nothing', desc: 'Travel light.' },
    { id: 'wings', name: 'Sky Wings', need: 'yellow', desc: 'Golden wings. Jump once more in mid-air.', perk: true },
  ],
  cloak: [
    { id: 'wanderer', name: 'Wanderer\'s Cloak', desc: 'Worn from a long journey.' },
    { id: 'none', name: 'No Cloak', desc: 'Hood down, cloak off: just your tunic. Just for looks.' },
    { id: 'sunlit', name: 'Sunlit Cloak', need: 'yellow', desc: 'Auryx\'s gold, with a bright trim. Just for looks.' },
    { id: 'crimson', name: 'Crimson Cloak', need: 'red', desc: 'Kragmor\'s war red. Just for looks.' },
    { id: 'glacier', name: 'Glacier Cloak', need: 'blue', desc: 'Hesha\'s icy blue, trimmed with frost. Just for looks.' },
    { id: 'ember', name: 'Ember Cloak', need: 'orange', desc: 'Pyrok\'s smouldering orange. Just for looks.' },
    { id: 'cells', name: 'Cell Cloak', need: 'green', desc: 'Living cells knit your wounds. Slowly regain health.', perk: true },
    { id: 'shadow', name: 'Shadow Cloak', need: 'purple', desc: 'Nyxshade\'s deep violet. Just for looks.' },
    { id: 'blossom', name: 'Blossom Cloak', need: 'pink', desc: 'Daisynth\'s spring pink. Goes with the Flower Crown. Just for looks.' },
    { id: 'prism', name: 'Prism Cloak', need: 'rainbow', desc: 'Shimmers through every color. Just for looks.' },
    { id: 'kingcloak', name: 'Demon King\'s Mantle', need: 'king', desc: 'Black and red, trimmed in fire. Just for looks.' },
  ],
  pet: [
    { id: 'none', name: 'Nothing', desc: 'Nothing floating around you.' },
    { id: 'eyes', name: 'Floating Eyes', need: 'any', desc: 'Every Eye you have earned floats around you. Just for looks.' },
    { id: 'puppet', name: 'Puppeteer\'s Cross', need: 'purple', desc: 'Nyxshade\'s strings, tied to your arms and legs. Just for looks.' },
    { id: 'notes', name: 'Song of Seasons', need: 'pink', desc: 'Music notes drift around you. Just for looks.' },
  ],
};
const DEFAULT_LOOK = { head: 'hood', back: 'none', cloak: 'wanderer', pet: 'none' };

function cosmetic(slot, id) { return COSMETICS[slot].find(c => c.id === id); }
function unlocked(c) {
  if (!c.need) return true;
  if (c.need === 'any') return ALL_EYES.some(id => G.save.eyes[id]);
  if (c.need === 'king') return !!G.save.beaten;
  return !!G.save.eyes[c.need];
}
function unlockHint(c) {
  if (c.need === 'any') return 'Free any deity to unlock';
  if (c.need === 'king') return 'Defeat the Demon King to unlock';
  if (c.need === 'pink') return G.save.eyes.pink ? '' : 'Unlocked by ??? (a secret)';
  if (c.need === 'rainbow') return G.save.hue ? 'Beat Irene to unlock' : 'Unlocked by ??? (a secret)';
  return `Free ${DEITIES[c.need].name} to unlock`;
}
// What you're actually wearing: anything not (or no longer) unlocked falls back to the default
function currentLook() {
  const out = {}, L = G.save.look || {};
  for (const s of LOOK_SLOTS) { const c = cosmetic(s, L[s]); out[s] = c && unlocked(c) ? c.id : DEFAULT_LOOK[s]; }
  return out;
}
function lookOn(slot, id) { return currentLook()[slot] === id; }

// ---------- drawing the cosmetics on the player (called from drawPlayer) ----------
const CLOAK_COLORS = {
  sunlit: { cloak: '#a8821c', hood: '#c9a12c', trim: '#ffe36a' },
  crimson: { cloak: '#86201c', hood: '#a5322b' },
  glacier: { cloak: '#2e6c96', hood: '#4a8ebd', trim: '#e6f8ff' },
  ember: { cloak: '#94461a', hood: '#b86024', trim: '#ff8a1f' },
  cells: { cloak: '#356b33', hood: '#4a8a44' },
  shadow: { cloak: '#3c2463', hood: '#543488' },
  blossom: { cloak: '#c86a97', hood: '#e48db6', trim: '#ffd1e6' },
  kingcloak: { cloak: '#1e0a0e', hood: '#2e0e15', trim: '#ff2a4a' },
};
function lookCloakColors(look, t) {
  if (CLOAK_COLORS[look.cloak]) return CLOAK_COLORS[look.cloak];
  if (look.cloak === 'prism') { const h = ((t * 90) % 360 + 360) % 360; return { cloak: `hsl(${h},60%,40%)`, hood: `hsl(${(h + 30) % 360},60%,52%)` }; }
  return null;
}
function orbitEyes(look) { return look.pet === 'eyes' ? ALL_EYES.filter(id => G.save.eyes[id]) : []; }
// Behind the body: wings, and the floating eyes on the far side of their orbit
function drawLookBehind(ctx, look, x, y, w, h, f, t, P) {
  if (look.back === 'wings') {
    const flap = Math.sin(t * (P.onGround === false ? 14 : 4)) * 0.35, cx = x + w / 2, cy = y + 16;
    for (const k of [-1, 1]) {
      ctx.save(); ctx.translate(cx + k * 3, cy); ctx.rotate(k * (-0.5 + flap)); ctx.scale(k, 1);
      ctx.shadowColor = '#ffd83a'; ctx.shadowBlur = 8;
      [[16, 5, 0.25], [13, 4, 0.6], [10, 3.5, 0.95]].forEach(([len, wd, a], i) => {
        ctx.fillStyle = i === 0 ? '#fff4c2' : '#ffe27a';
        ctx.beginPath(); ctx.ellipse(len * 0.55, len * 0.35 * a, len * 0.6, wd, a * 0.6, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
  }
  drawOrbitEyes(ctx, look, x, y, w, h, t, false);
}
function drawOrbitEyes(ctx, look, x, y, w, h, t, front) {
  const ids = orbitEyes(look);
  ids.forEach((id, i) => {
    const a = t * 1.6 + i * Math.PI * 2 / ids.length, depth = Math.sin(a);
    if ((depth >= 0) !== front) return;
    ctx.save(); ctx.globalAlpha *= 0.6 + 0.4 * (depth + 1) / 2;
    drawFloatingEye(ctx, x + w / 2 + Math.cos(a) * 24, y + h * 0.45 + depth * 8, 3 + (depth + 1), DEITIES[id].color, t + i, id === 'rainbow');
    ctx.restore();
  });
}
// On the head (drawn after the face)
function drawLookHead(ctx, look, x, y, w, h, f, t) {
  const cx = x + w / 2;
  if (look.head === 'volcano' || look.head === 'warhelm') {
    const volcano = look.head === 'volcano';
    ctx.fillStyle = volcano ? '#3a2a23' : '#7d8290';
    ctx.beginPath(); ctx.arc(cx, y + 7, 10.5, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 11, y + 6, 22, 2.5);
    if (volcano) {
      ctx.fillStyle = '#2a1d18'; // the crater
      ctx.beginPath(); ctx.moveTo(cx - 6, y - 1); ctx.lineTo(cx - 3.5, y - 6); ctx.lineTo(cx + 3.5, y - 6); ctx.lineTo(cx + 6, y - 1); ctx.closePath(); ctx.fill();
      glow(ctx, cx, y - 6, 2.6, '#ff7a1a', 12);
      ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 1.2; ctx.globalAlpha *= 0.8; // glowing cracks
      ctx.beginPath(); ctx.moveTo(cx - 6, y + 2); ctx.lineTo(cx - 3, y + 4); ctx.lineTo(cx - 4, y + 6); ctx.moveTo(cx + 5, y + 1); ctx.lineTo(cx + 3, y + 4); ctx.stroke();
      ctx.globalAlpha /= 0.8;
      for (let i = 0; i < 3; i++) { // smoke puffs
        const k = (t * 0.7 + i / 3) % 1;
        ctx.fillStyle = `rgba(120,110,105,${0.45 * (1 - k)})`;
        ctx.beginPath(); ctx.arc(cx + Math.sin(t * 2 + i * 2) * 3, y - 8 - k * 16, 2 + k * 3, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#e8dcc0'; // horns
      for (const k of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(cx + k * 8, y + 3); ctx.quadraticCurveTo(cx + k * 17, y + 1, cx + k * 15, y - 9); ctx.lineTo(cx + k * 10, y - 1); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#5c606b'; ctx.fillRect(cx + f * 2 - 1, y + 4, 2, 7); // nose guard
    }
  } else if (look.head === 'frostcrown') {
    ctx.save(); ctx.fillStyle = '#bfe9ff'; ctx.shadowColor = '#bfe9ff'; ctx.shadowBlur = 8;
    for (let i = -2; i <= 2; i++) { const hh = i % 2 ? 6 : 10 - Math.abs(i) * 1.5; ctx.beginPath(); ctx.moveTo(cx + i * 4 - 2.5, y + 2); ctx.lineTo(cx + i * 4, y + 2 - hh); ctx.lineTo(cx + i * 4 + 2.5, y + 2); ctx.fill(); }
    ctx.fillRect(cx - 10, y + 1, 20, 2.5); ctx.restore();
  } else if (look.head === 'stormcirclet') {
    ctx.save(); ctx.fillStyle = '#d4a017'; ctx.fillRect(cx - 10, y + 2, 20, 3);
    ctx.fillStyle = '#ffe45c'; ctx.shadowColor = '#ffe45c'; ctx.shadowBlur = 8 + Math.sin(t * 9) * 3; // the bolt
    ctx.beginPath(); ctx.moveTo(cx + 1, y - 7); ctx.lineTo(cx - 3, y); ctx.lineTo(cx, y); ctx.lineTo(cx - 2, y + 4); ctx.lineTo(cx + 3, y - 2); ctx.lineTo(cx, y - 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (look.head === 'antennae') {
    ctx.save(); ctx.strokeStyle = '#4a8a44'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const k of [-1, 1]) {
      const tx = cx + k * 7 + Math.sin(t * 5 + k) * 2, ty = y - 9 + Math.cos(t * 4 + k) * 1.5;
      ctx.beginPath(); ctx.moveTo(cx + k * 3, y + 1); ctx.quadraticCurveTo(cx + k * 6, y - 4, tx, ty); ctx.stroke();
      glow(ctx, tx, ty, 2.2, '#7dff6a', 10);
    }
    ctx.restore();
  } else if (look.head === 'phantommask') {
    ctx.save(); ctx.fillStyle = '#3c2463'; // a half-mask over the eyes, with glowing slits
    ctx.beginPath(); ctx.ellipse(cx + f * 3, y + 9.5, 7, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9c2ff'; ctx.shadowColor = '#a46bff'; ctx.shadowBlur = 6;
    ctx.fillRect(cx + f * 3 - 4, y + 9, 3, 1.4); ctx.fillRect(cx + f * 3 + 1, y + 9, 3, 1.4);
    ctx.restore();
  } else if (look.head === 'kingcrown') {
    ctx.save(); ctx.fillStyle = '#d4a017';
    ctx.beginPath(); ctx.moveTo(cx - 10, y + 3);
    for (let i = 0; i <= 6; i++) ctx.lineTo(cx - 10 + i * 20 / 6, y - (i % 2 ? 1 : 7));
    ctx.lineTo(cx + 10, y + 3); ctx.closePath(); ctx.fill();
    POWER_ORDER.forEach((id, i) => glow(ctx, cx - 8 + i * 3.2, y + 0.5, 1, DEITIES[id].color, 5)); // six stolen eyes
    ctx.restore();
  } else if (look.head === 'prismtiara') {
    ctx.save(); ctx.strokeStyle = '#f2f4ff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, y + 8, 10, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.fillStyle = '#f2f4ff'; ctx.beginPath(); ctx.moveTo(cx - 3, y - 1); ctx.lineTo(cx, y - 6); ctx.lineTo(cx + 3, y - 1); ctx.closePath(); ctx.fill();
    glow(ctx, cx, y - 1.5, 2.2, hueAt(t), 10);
    ctx.restore();
  } else if (look.head === 'flowers') {
    for (let i = -2; i <= 2; i++) drawFlower(ctx, cx + i * 4.2, y + 1 + Math.abs(i) * 1.3, 2.4, i % 2 ? '#ffffff' : '#ffb3d9');
  }
}
// In front: bubbles on the cell cloak, the near-side floating eyes, the puppeteer's cross, drifting notes
function drawLookFront(ctx, look, x, y, w, h, f, t) {
  if (look.cloak === 'cells') {
    ctx.save(); ctx.strokeStyle = 'rgba(160,255,140,0.6)'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 6 + i * 5, y + 20 + ((t * 6 + i * 4) % 10), 1.6 + (i % 2), 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  drawOrbitEyes(ctx, look, x, y, w, h, t, true);
  if (look.pet === 'puppet') {
    // Nyxshade's control cross floats above you, with a string to each arm and leg
    const cx = x + w / 2, cy = y - 24 + Math.sin(t * 2) * 3, rot = Math.sin(t * 1.3) * 0.15;
    const end = (dx, dy) => ({ x: cx + dx * Math.cos(rot) - dy * Math.sin(rot), y: cy + dx * Math.sin(rot) + dy * Math.cos(rot) });
    const L = end(-14, 0), R = end(14, 0), T = end(0, -8), B = end(0, 8);
    const sway = Math.sin(t * 2.5) * 1.5;
    ctx.save(); ctx.strokeStyle = 'rgba(201,166,255,0.75)'; ctx.lineWidth = 1;
    [[L, x + 2, y + 23 + sway], [R, x + w - 2, y + 23 - sway], [T, x + 7, y + h - 3], [B, x + w - 7, y + h - 3]].forEach(([p, lx, ly]) => {
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(lx, ly); ctx.stroke();
      ctx.fillStyle = '#c9a6ff'; ctx.beginPath(); ctx.arc(lx, ly, 1.3, 0, Math.PI * 2); ctx.fill();
    });
    ctx.strokeStyle = '#a46bff'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.shadowColor = '#a46bff'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(R.x, R.y); ctx.moveTo(T.x, T.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    ctx.fillStyle = '#d9c2ff'; ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (look.pet === 'notes') {
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.5 + i / 3) % 1;
      ctx.save(); ctx.globalAlpha *= Math.sin(k * Math.PI);
      drawNoteShape(ctx, x + w / 2 + Math.sin(t * 1.5 + i * 2.1) * 20, y + h - k * (h + 26), 3.5, i === 1 ? '#ffffff' : '#ff9ccf');
      ctx.restore();
    }
  }
}

// ---------- the wardrobe screen ----------
const LOOK_ICON = { x: VW - 78, y: 12, w: 64, h: 64 }; // in the Sanctum's top-right
const LOOK_BACK = { x: 40, y: VH - 54, w: 130, h: 34 };
const lookRow = i => ({ x: 420, y: 96 + i * 96, w: 500, h: 84 });
const lookArrow = (i, dir) => { const r = lookRow(i); return { x: dir < 0 ? r.x + 10 : r.x + r.w - 46, y: r.y + 8, w: 36, h: 36 }; };

function openWardrobe() {
  G.state = 'wardrobe'; G.stateT = 0;
  const look = currentLook();
  G.wardrobe = { slot: 0, view: Object.fromEntries(LOOK_SLOTS.map(s => [s, COSMETICS[s].findIndex(c => c.id === look[s])])) };
  sfx('click');
}
function closeWardrobe() { G.wardrobe = null; toSanctum(); sfx('click'); }
function wardrobeCycle(slot, dir) {
  const W = G.wardrobe, list = COSMETICS[slot];
  W.view[slot] = (W.view[slot] + dir + list.length) % list.length;
  const c = list[W.view[slot]];
  if (unlocked(c)) { G.save.look = Object.assign({}, currentLook(), { [slot]: c.id }); writeSave(); }
  sfx('click');
}
function updateWardrobe() {
  if (G.stateT < 0.2) return;
  const W = G.wardrobe, m = Input.mouse;
  if (anyPressed(['Escape', 'Enter', 'KeyC'])) { closeWardrobe(); return; }
  if (anyPressed(['ArrowUp', 'KeyW'])) W.slot = (W.slot + LOOK_SLOTS.length - 1) % LOOK_SLOTS.length;
  if (anyPressed(['ArrowDown', 'KeyS'])) W.slot = (W.slot + 1) % LOOK_SLOTS.length;
  if (anyPressed(['ArrowLeft', 'KeyA'])) wardrobeCycle(LOOK_SLOTS[W.slot], -1);
  if (anyPressed(['ArrowRight', 'KeyD'])) wardrobeCycle(LOOK_SLOTS[W.slot], 1);
  if (m.moved) LOOK_SLOTS.forEach((s, i) => { if (inRect(m, lookRow(i))) W.slot = i; });
  if (m.clicked) {
    if (inRect(m, LOOK_BACK)) { closeWardrobe(); return; }
    LOOK_SLOTS.forEach((s, i) => {
      if (inRect(m, lookArrow(i, -1))) wardrobeCycle(s, -1);
      else if (inRect(m, lookArrow(i, 1))) wardrobeCycle(s, 1);
    });
  }
}

// The player figure drawn big for previews, standing on a little spot
function drawPlayerPreview(ctx, cx, feetY, scale, t, facing = 1) {
  ctx.save(); ctx.translate(cx, feetY); ctx.scale(scale, scale);
  const fake = { x: Cam.x - 11, y: -36, w: 22, h: 36, vx: 0, face: facing, onGround: true, power: G.lastPower && G.save.eyes[G.lastPower] ? G.lastPower : null,
    inv: 0, hurtFlash: 0, shieldT: 0, frozen: 0, transform: null, dashShadow: false, atkT: 0 };
  drawPlayer(ctx, fake, t);
  ctx.restore();
}

function drawWardrobe(t) {
  const W = G.wardrobe, look = currentLook();
  ctx.fillStyle = '#0c0a14'; ctx.fillRect(0, 0, VW, VH);
  text(ctx, 'Wardrobe', VW / 2, 50, 32, '#fff4d6', 'center', '700');
  body(ctx, 'Free deities to unlock more. Gold ones also do something.', VW / 2, 74, 14, '#a79cba', 'center');
  // preview
  ctx.fillStyle = '#15121f'; rr(ctx, 40, 96, 350, 372, 12); ctx.fill();
  const g = ctx.createRadialGradient(215, 400, 10, 215, 400, 170);
  g.addColorStop(0, 'rgba(164,107,255,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(40, 96, 350, 372);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(215, 420, 60, 9, 0, 0, Math.PI * 2); ctx.fill();
  drawPlayerPreview(ctx, 215, 420, 5, t, Math.floor(t / 3) % 2 ? -1 : 1);
  // the four slots
  LOOK_SLOTS.forEach((s, i) => {
    const r = lookRow(i), sel = W.slot === i, c = COSMETICS[s][W.view[s]], open = unlocked(c), worn = look[s] === c.id;
    ctx.fillStyle = sel ? '#221d33' : '#16131f'; rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.strokeStyle = sel ? '#c9a6ff' : '#2e2a3a'; ctx.lineWidth = sel ? 2.5 : 1.5; ctx.stroke();
    for (const dir of [-1, 1]) {
      const a = lookArrow(i, dir);
      ctx.fillStyle = '#2a2440'; rr(ctx, a.x, a.y, a.w, a.h, 8); ctx.fill();
      body(ctx, dir < 0 ? '◀' : '▶', a.x + a.w / 2, a.y + 24, 16, '#e6dcf5', 'center', '800');
    }
    body(ctx, SLOT_NAMES[s].toUpperCase(), r.x + r.w / 2, r.y + 18, 11, '#8d84a0', 'center', '800');
    text(ctx, (open ? '' : '🔒 ') + c.name, r.x + r.w / 2, r.y + 40, 19, !open ? '#6f6880' : c.perk ? '#f2d27a' : '#ffffff', 'center', '700');
    body(ctx, open ? c.desc : unlockHint(c), r.x + r.w / 2, r.y + 62, 13, open ? '#c9bfd8' : '#ff8a9a', 'center', '700');
    body(ctx, `${W.view[s] + 1}/${COSMETICS[s].length}` + (worn ? ' · wearing' : ''), r.x + r.w - 14, r.y + r.h - 10, 11, worn ? '#8cffb0' : '#6f6880', 'right', '700');
  });
  ctx.fillStyle = '#1a1724'; rr(ctx, LOOK_BACK.x, LOOK_BACK.y, LOOK_BACK.w, LOOK_BACK.h, 8); ctx.fill();
  body(ctx, '◀ Back', LOOK_BACK.x + LOOK_BACK.w / 2, LOOK_BACK.y + 22, 14, '#e6dcf5', 'center', '800');
  body(ctx, 'Up/Down choose · Left/Right change · Esc to go back', VW - 20, VH - 22, 12, '#6f6880', 'right', '600');
}

// The icon in the Sanctum's top-right corner
function drawLookIcon(t) {
  const R = LOOK_ICON, m = Input.mouse, hover = inRect(m, R);
  ctx.fillStyle = hover ? '#2a2440' : '#1a1726'; rr(ctx, R.x, R.y, R.w, R.h, 12); ctx.fill();
  ctx.strokeStyle = hover ? '#c9a6ff' : '#3a3350'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); rr(ctx, R.x, R.y, R.w, R.h, 12); ctx.clip();
  drawPlayerPreview(ctx, R.x + R.w / 2, R.y + R.h - 8, 1.25, t);
  ctx.restore();
  body(ctx, 'Customize (C)', R.x - 8, R.y + 38, 12, hover ? '#e6dcf5' : '#8d84a0', 'right', '700');
}
