'use strict';
// All drawing. Every sprite is drawn with canvas shapes, so there are no image files.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
// A colour that cycles through the rainbow over time (offset in degrees)
function hueAt(t, off = 0) { return `hsl(${(((t * 90 + off) % 360) + 360) % 360},100%,62%)`; }
function hash01(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function glow(ctx, x, y, r, color, blur) {
  ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = blur; ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = '600', font = 'Cinzel') {
  ctx.font = `${weight} ${size}px ${font === 'Cinzel' ? '"Cinzel", Georgia, serif' : '"Nunito Sans", system-ui, sans-serif'}`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function body(ctx, str, x, y, size, color, align = 'left', weight = '600') { text(ctx, str, x, y, size, color, align, weight, 'sans'); }
function wrapLines(ctx, str, maxW) {
  const words = str.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

// ---------- the squid deities ----------
function squidMantle(ctx, s) {
  ctx.beginPath(); ctx.moveTo(0, -42 * s);
  ctx.bezierCurveTo(15 * s, -32 * s, 17 * s, -6 * s, 13 * s, 8 * s);
  ctx.quadraticCurveTo(0, 15 * s, -13 * s, 8 * s);
  ctx.bezierCurveTo(-17 * s, -6 * s, -15 * s, -32 * s, 0, -42 * s);
  ctx.closePath();
}
// o.body / o.limb recolour the squid (Irene is white); o.rainbow gives a rainbow Eye.
function drawSquid(ctx, x, y, s, color, t, lit = true, o = {}) {
  ctx.save(); ctx.translate(x, y + Math.sin(t * 2) * 4 * s);
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const long = i === 2 || i === 5;
    const bx = (-11 + i * 22 / 7) * s, len = (long ? 48 : 32) * s;
    ctx.strokeStyle = o.limb || '#08080c'; ctx.lineWidth = (long ? 2.4 : 3.6) * s;
    ctx.beginPath(); ctx.moveTo(bx, 6 * s);
    let ex = bx, ey = 6 * s;
    for (let k = 1; k <= 8; k++) {
      const f = k / 8;
      ex = bx * (1 + f * 0.6) + Math.sin(t * 3 + i * 0.9 + k * 0.7) * 5 * s * f; ey = 6 * s + len * f;
      ctx.lineTo(ex, ey);
    }
    ctx.stroke();
    if (long) { ctx.fillStyle = o.limb || '#08080c'; ctx.beginPath(); ctx.ellipse(ex, ey, 2.6 * s, 4.5 * s, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  if (o.rainbow) color = hueAt(t);
  ctx.fillStyle = o.body || '#0b0b10';
  squidMantle(ctx, s); ctx.fill();
  if (o.core) { // a solid, darker middle, leaving a rim of the body colour around the edge
    ctx.save(); ctx.translate(0, -14 * s); ctx.scale(0.86, 0.9); ctx.translate(0, 14 * s);
    ctx.fillStyle = o.core; squidMantle(ctx, s); ctx.fill(); ctx.restore();
  }
  for (const k of [-1, 1]) { // fins
    ctx.beginPath(); ctx.moveTo(0, -42 * s); ctx.lineTo(k * 15 * s, -36 * s); ctx.lineTo(k * 11 * s, -24 * s); ctx.closePath(); ctx.fill();
  }
  ctx.save();
  if (o.outline) { // a stronger, glowing outline (Daisynth)
    ctx.strokeStyle = o.outline; ctx.globalAlpha = lit ? 0.95 : 0.3; ctx.lineWidth = 2 * s;
    ctx.shadowColor = o.outline; ctx.shadowBlur = lit ? 6 * s : 0;
  } else { ctx.strokeStyle = color; ctx.globalAlpha = lit ? 0.4 : 0.15; ctx.lineWidth = 1.3 * s; }
  squidMantle(ctx, s); ctx.stroke();
  ctx.restore();
  const ey = -6 * s;
  if (o.eye) color = o.eye; // a separate Eye colour (the outline above keeps the main colour)
  if (lit) {
    const g = ctx.createRadialGradient(0, ey, 0, 0, ey, 28 * s);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 3); ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, ey, 28 * s, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = lit ? 18 * s : 0; ctx.fillStyle = lit ? color : '#26262c';
  if (o.rainbow && ctx.createConicGradient) { // every colour at once, slowly turning
    const cg = ctx.createConicGradient(t * 1.5, 0, ey);
    for (let i = 0; i <= 6; i++) cg.addColorStop(i / 6, `hsl(${i * 60},100%,60%)`);
    ctx.fillStyle = cg;
  }
  ctx.beginPath(); ctx.ellipse(0, ey, 7 * s, 6.2 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#050505'; ctx.beginPath(); ctx.ellipse(0, ey, 1.8 * s, 4.8 * s, 0, 0, Math.PI * 2); ctx.fill();
  if (lit) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(-2.5 * s, ey - 2.4 * s, 1.4 * s, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// Irene: clean white, with a rainbow Eye
function drawIreneSquid(ctx, x, y, s, t, flash) {
  drawSquid(ctx, x, y, s, '#ffffff', t, true, { body: flash ? '#ffc9d2' : '#f7f8ff', limb: flash ? '#ffb3c0' : '#dfe3f2', rainbow: true });
}

// Any deity's squid: the six are black, Irene is white, Daisynth is light pink
function drawDeitySquid(ctx, id, x, y, s, t, lit = true) {
  if (id === 'irene') { drawIreneSquid(ctx, x, y, s, t); return; }
  const d = DEITIES[id];
  drawSquid(ctx, x, y, s, d.color, t, lit, { body: d.body, limb: d.limb, core: d.core, eye: d.eye, outline: d.outline }); // anything left out uses the normal black squid
}

// ---------- demons ----------
function paintDemon(ctx, x, y, w, h, f, color, o = {}) {
  const t = o.t || 0;
  ctx.save();
  if (o.windup) { ctx.shadowColor = color; ctx.shadowBlur = 16 + Math.sin(t * 30) * 6; }
  const bodyC = o.flash ? '#ffffff' : (o.body || '#1c0f16');
  const hy = y + h * 0.24, hr = Math.min(w * 0.42, h * 0.22), cx = x + w / 2;
  ctx.fillStyle = bodyC;
  const step = o.moving ? Math.sin(t * 12) * 3 : 0;
  ctx.fillRect(x + w * 0.18 + step, y + h * 0.8, w * 0.22, h * 0.2);
  ctx.fillRect(x + w * 0.6 - step, y + h * 0.8, w * 0.22, h * 0.2);
  rr(ctx, x + w * 0.08, y + h * 0.32, w * 0.84, h * 0.52, 6); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color; ctx.globalAlpha *= 0.65; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha /= 0.65;
  ctx.fillStyle = bodyC; ctx.beginPath(); ctx.arc(cx, hy, hr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = o.hornColor || '#4a1c26';
  const hs = o.hornSize || 1;
  for (const k of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(cx + k * hr * 0.7, hy - hr * 0.45);
    ctx.lineTo(cx + k * hr * 1.25, hy - hr * 1.7 * hs); ctx.lineTo(cx + k * hr * 0.15, hy - hr * 0.85); ctx.closePath(); ctx.fill();
  }
  ctx.shadowColor = color; ctx.shadowBlur = 10; ctx.fillStyle = color;
  const ex = cx + f * hr * 0.25;
  ctx.fillRect(ex - hr * 0.55, hy - 2, hr * 0.34, 3.5);
  ctx.fillRect(ex + hr * 0.2, hy - 2, hr * 0.34, 3.5);
  ctx.restore();
}

function drawAccessory(ctx, e, x, y, w, h, f, c, t) {
  const cx = x + w / 2, hand = f > 0 ? x + w : x;
  ctx.save();
  switch (e.t.acc) {
    case 'rock':
      ctx.fillStyle = '#5c4b44';
      for (const k of [0.15, 0.6]) { ctx.beginPath(); ctx.moveTo(x + w * k, y + h * 0.34); ctx.lineTo(x + w * (k + 0.12), y + h * 0.22); ctx.lineTo(x + w * (k + 0.28), y + h * 0.36); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#ff7a1a'; ctx.fillRect(x + w * 0.3, y + h * 0.55, w * 0.4, 2);
      break;
    case 'fire':
      ctx.shadowColor = '#ff7a1a'; ctx.shadowBlur = 12;
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i % 2 ? '#ffb02e' : '#ff5a1a'; const fx = cx - 6 + i * 6, fh = 8 + Math.sin(t * 14 + i) * 3; ctx.beginPath(); ctx.moveTo(fx - 4, y + 4); ctx.lineTo(fx, y - fh); ctx.lineTo(fx + 4, y + 4); ctx.fill(); }
      break;
    case 'cells':
      ctx.fillStyle = 'rgba(125,255,106,0.5)';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + w * (0.25 + 0.17 * i), y + h * (0.45 + 0.12 * Math.sin(i * 2 + t * 3)), 3 + (i % 2) * 2, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'mut':
      ctx.strokeStyle = '#6a7a5a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hand, y + h * 0.9); ctx.lineTo(hand, y + h * 0.1); ctx.stroke();
      glow(ctx, hand, y + h * 0.1, 5, '#7dff6a', 14);
      break;
    case 'acid':
      ctx.fillStyle = '#8dff4a'; ctx.beginPath(); ctx.ellipse(cx + f * 4, y + h * 0.36, 3, 4 + Math.sin(t * 6) * 2, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'eye':
      glow(ctx, cx, y - 8 + Math.sin(t * 3) * 3, 5, '#a46bff', 14);
      ctx.fillStyle = '#000'; ctx.fillRect(cx - 1, y - 12 + Math.sin(t * 3) * 3, 2, 8);
      break;
    case 'strings':
      ctx.strokeStyle = 'rgba(224,92,255,0.6)'; ctx.lineWidth = 1;
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + k * w * 0.5, y + h * 0.5); ctx.lineTo(cx + k * w * 0.4, y - 30); ctx.stroke(); }
      ctx.fillStyle = '#e05cff'; ctx.fillRect(cx - w * 0.5, y - 32, w, 3);
      break;
    case 'ice':
      ctx.fillStyle = '#bfe9ff'; ctx.shadowColor = '#bfe9ff'; ctx.shadowBlur = 8;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 7 - 3, y + 4); ctx.lineTo(cx + i * 7, y - 9 + Math.abs(i) * 3); ctx.lineTo(cx + i * 7 + 3, y + 4); ctx.fill(); }
      break;
    case 'shield':
      if (e.shieldHp > 0) {
        const sx = e.shieldFace > 0 ? x + w - 4 : x - 8;
        ctx.fillStyle = 'rgba(160,220,255,0.85)'; ctx.strokeStyle = '#eaf8ff'; ctx.lineWidth = 2;
        rr(ctx, sx, y + h * 0.15, 12, h * 0.75, 4); ctx.fill(); ctx.stroke();
      }
      break;
    case 'staff':
      ctx.strokeStyle = '#c9d6e3'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hand, y + h); ctx.lineTo(hand, y + h * 0.05); ctx.stroke();
      ctx.fillStyle = '#7dffb0'; ctx.shadowColor = '#7dffb0'; ctx.shadowBlur = 12;
      ctx.fillRect(hand - 6, y + h * 0.05 - 2, 12, 4); ctx.fillRect(hand - 2, y + h * 0.05 - 6, 4, 12);
      break;
    case 'axe':
      ctx.strokeStyle = '#6b5040'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hand, y + h * 0.85); ctx.lineTo(hand + f * 4, y + h * 0.15); ctx.stroke();
      ctx.fillStyle = '#b8b8c0'; ctx.beginPath(); ctx.moveTo(hand + f * 4, y + h * 0.1); ctx.lineTo(hand + f * 20, y + h * 0.05); ctx.lineTo(hand + f * 20, y + h * 0.4); ctx.lineTo(hand + f * 4, y + h * 0.32); ctx.fill();
      break;
    case 'horns':
      ctx.fillStyle = '#c23a2a';
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + k * 4, y + h * 0.16); ctx.lineTo(cx + k * w * 0.75, y - 4); ctx.lineTo(cx + k * 9, y + h * 0.26); ctx.fill(); }
      break;
    case 'banner':
      ctx.strokeStyle = '#6b5040'; ctx.lineWidth = 3; const bx = x + (f > 0 ? 3 : w - 3);
      ctx.beginPath(); ctx.moveTo(bx, y + h * 0.7); ctx.lineTo(bx, y - 22); ctx.stroke();
      ctx.fillStyle = '#c4231a'; ctx.beginPath(); ctx.moveTo(bx, y - 22); ctx.lineTo(bx - f * (18 + Math.sin(t * 6) * 3), y - 16); ctx.lineTo(bx, y - 8); ctx.fill();
      break;
    case 'bow':
      ctx.strokeStyle = '#e9d9a0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(hand, y + h * 0.45, h * 0.32, f > 0 ? -1.2 : Math.PI - 1.2, f > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hand + f * h * 0.11, y + h * 0.15); ctx.lineTo(hand + f * h * 0.11, y + h * 0.75); ctx.stroke();
      break;
    case 'book':
      ctx.strokeStyle = '#ffd83a'; ctx.globalAlpha *= 0.7; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, y - 4, w * 0.45, 4, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha /= 0.7;
      ctx.fillStyle = '#fff2b0'; ctx.shadowColor = '#ffd83a'; ctx.shadowBlur = 12;
      ctx.fillRect(hand + f * 4 - 7, y + h * 0.35 + Math.sin(t * 3) * 3, 14, 10);
      break;
    case 'crown':
      ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(cx - 14, y + 4);
      for (let i = 0; i <= 4; i++) { ctx.lineTo(cx - 14 + i * 7, y - (i % 2 ? 2 : 12)); }
      ctx.lineTo(cx + 14, y + 4); ctx.closePath(); ctx.fill();
      break;
  }
  ctx.restore();
}

function drawSlime(ctx, x, y, w, h, f, t, flash) {
  ctx.save();
  const squash = 1 + Math.sin(t * 8) * 0.08;
  ctx.fillStyle = flash ? '#fff' : '#2a120a'; ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + h - h * 0.5 / squash, w * 0.55 * squash, h * 0.6 / squash, 0, Math.PI, 0); ctx.lineTo(x + w + 2, y + h); ctx.lineTo(x - 2, y + h); ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + w * 0.25, y + h * 0.7); ctx.lineTo(x + w * 0.45, y + h * 0.5); ctx.lineTo(x + w * 0.6, y + h * 0.75); ctx.stroke();
  ctx.fillStyle = '#ffb02e'; ctx.fillRect(x + w / 2 + f * 4 - 6, y + h * 0.3, 4, 3); ctx.fillRect(x + w / 2 + f * 4 + 2, y + h * 0.3, 4, 3);
  ctx.restore();
}
function drawGhost(ctx, x, y, w, h, f, t, flash, color) {
  ctx.save();
  ctx.fillStyle = flash ? '#fff' : 'rgba(60,30,100,0.85)'; ctx.shadowColor = color; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(x + w, y + h);
  for (let i = 3; i >= 0; i--) ctx.lineTo(x + w * i / 4 + Math.sin(t * 6 + i) * 2, y + h - (i % 2 ? 0 : 7));
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 8; ctx.fillStyle = color;
  ctx.fillRect(x + w / 2 + f * 3 - 7, y + w * 0.45, 5, 4); ctx.fillRect(x + w / 2 + f * 3 + 2, y + w * 0.45, 5, 4);
  ctx.restore();
}
function drawFlyer(ctx, x, y, w, h, f, t, flash, color, diving) {
  ctx.save();
  const flap = Math.sin(t * (diving ? 6 : 16)) * 10;
  ctx.fillStyle = flash ? '#fff' : '#2a1a10';
  for (const k of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(x + w / 2, y + h * 0.45);
    ctx.lineTo(x + w / 2 + k * w * 0.95, y + h * 0.1 - flap); ctx.lineTo(x + w / 2 + k * w * 0.7, y + h * 0.7); ctx.closePath(); ctx.fill();
  }
  paintDemon(ctx, x + w * 0.2, y, w * 0.6, h, f, color, { t, flash, body: '#2a1a10' });
  ctx.restore();
}
function drawMutant(ctx, x, y, w, h, f, c, t, flash) {
  ctx.save();
  ctx.fillStyle = flash ? '#fff' : '#1d3a18'; ctx.shadowColor = c; ctx.shadowBlur = 14;
  ctx.strokeStyle = '#13260f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) { // tentacles
    const bx = x + w * (0.1 + i * 0.2);
    ctx.beginPath(); ctx.moveTo(bx, y + h * 0.7);
    ctx.quadraticCurveTo(bx + Math.sin(t * 5 + i) * 8, y + h * 0.85, bx + Math.sin(t * 4 + i * 2) * 6, y + h); ctx.stroke();
  }
  const blobs = [[0.5, 0.5, 0.42], [0.3, 0.35, 0.25], [0.72, 0.3, 0.22], [0.5, 0.2, 0.2], [0.25, 0.62, 0.2], [0.78, 0.6, 0.2]];
  for (const [bx, by, br] of blobs) {
    const r = br * w * (1 + Math.sin(t * 4 + bx * 9) * 0.06);
    ctx.beginPath(); ctx.arc(x + w * bx, y + h * by, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowBlur = 8; ctx.fillStyle = c;
  for (const [ex, ey] of [[0.35, 0.3], [0.6, 0.22], [0.7, 0.45], [0.45, 0.5]]) {
    ctx.beginPath(); ctx.arc(x + w * ex + f * 2, y + h * ey, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawDemon(ctx, e, t) {
  const x = e.x - Cam.x, y = e.y, w = e.w, h = e.h, f = e.face, c = e.color;
  if (x + w < -80 || x > VW + 80) return;
  const tt = t + e.anim, flash = e.flash > 0;
  ctx.save();
  ctx.globalAlpha = e.invisible ? 0.12 : e.fake ? 0.72 : 1;
  if (e.buffed) { ctx.save(); ctx.globalAlpha *= 0.35; glow(ctx, x + w / 2, y + h / 2, w * 0.75, '#ff3b30', 20); ctx.restore(); }
  if (e.transformed) {
    drawMutant(ctx, x, y, w, h, f, c, tt, flash);
  } else if (e.t.acc === 'slime') drawSlime(ctx, x, y, w, h, f, tt, flash);
  else if (e.t.acc === 'ghost') drawGhost(ctx, x, y, w, h, f, tt, flash, c);
  else if (e.t.acc === 'wings') drawFlyer(ctx, x, y, w, h, f, tt, flash, c, e.state === 'dive');
  else {
    paintDemon(ctx, x, y, w, h, f, c, { t: tt, flash, windup: e.state === 'windup' || e.state === 'charge', moving: Math.abs(e.vx) > 10 });
    drawAccessory(ctx, e, x, y, w, h, f, c, tt);
  }
  if (e.season) { // Garden of Seasons: a seasonal headpiece, drifting petals/leaves/snow, and a note beside the head
    drawSeasonDrift(ctx, e.season, x, y, w, h, tt);
    drawSeasonHat(ctx, e.season, x + w / 2, y + h * 0.24 - Math.min(w * 0.42, h * 0.22), Math.min(w * 0.42, h * 0.22), tt);
    drawNoteShape(ctx, x + w / 2 - f * (w * 0.55 + 6), y + 4 + Math.sin(tt * 4) * 4, 5, '#ffd1e6');
  }
  if (e.mutBuff) { ctx.strokeStyle = '#7dff6a'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); rr(ctx, x - 3, y - 3, w + 6, h + 6, 6); ctx.stroke(); ctx.setLineDash([]); }
  if (e.frozen > 0) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#bfe9ff'; rr(ctx, x - 3, y - 3, w + 6, h + 6, 4); ctx.fill(); }
  if (e.confused > 0) { ctx.globalAlpha = 1; body(ctx, '?', x + w / 2 + Math.sin(tt * 6) * 6, y - 10, 14, '#d8b8ff', 'center', '800'); }
  if ((e.state === 'windup' || e.state === 'charge') && !e.invisible) { ctx.globalAlpha = 1; body(ctx, '!', x + w / 2, y - 12, 16, c, 'center', '900'); }
  ctx.restore();
  if (!e.fake && !e.invisible && e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y - 9, w, 4);
    ctx.fillStyle = c; ctx.fillRect(x, y - 9, w * clamp(e.hp / e.maxHp, 0, 1), 4);
  }
}

const CHAMP_ACC = { blue: 'ice', yellow: 'book', red: 'axe', orange: 'rock', green: 'cells', purple: 'strings', pink: 'strings' };
// ---- the cursed orchestra (Daisynth's level) ----
function drawNoteShape(ctx, x, y, r, color) {
  ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, r * 0.3);
  ctx.shadowColor = color; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.72, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + r * 0.85, y - 1); ctx.lineTo(x + r * 0.85, y - r * 3);
  ctx.quadraticCurveTo(x + r * 2.2, y - r * 2.4, x + r * 1.7, y - r * 1.3); ctx.stroke();
  ctx.restore();
}
// ---- the seasons (Daisynth's level) ----
function drawFlower(ctx, x, y, r, petal, centre = '#ffe36a') {
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = centre; ctx.beginPath(); ctx.arc(x, y, r * 0.38, 0, Math.PI * 2); ctx.fill();
}
function drawLeaf(ctx, x, y, r, rot, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.8, 0, 0, r); ctx.quadraticCurveTo(-r * 0.8, 0, 0, -r); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, r * 0.8); ctx.stroke();
  ctx.restore();
}
function drawSnowflake(ctx, x, y, r, color = '#ffffff') {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, r * 0.25); ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke(); }
  ctx.restore();
}
function drawSun(ctx, x, y, r, t) {
  ctx.save(); ctx.strokeStyle = '#ffc23a'; ctx.lineWidth = Math.max(1.5, r * 0.22); ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 0.8; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25); ctx.lineTo(x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75); ctx.stroke(); }
  ctx.restore(); glow(ctx, x, y, r, '#ffd84a', 12);
}
// A headpiece sitting on top of the head: spring flower crown, summer sun, autumn leaves, winter snow cap
function drawSeasonHat(ctx, season, cx, top, r, t) {
  ctx.save();
  if (season === 'spring') { for (let i = -1; i <= 1; i++) drawFlower(ctx, cx + i * r * 0.75, top + Math.abs(i) * r * 0.2, r * 0.34, i ? '#ffb3d9' : '#ffffff'); }
  else if (season === 'summer') drawSun(ctx, cx, top - r * 0.35, r * 0.38, t);
  else if (season === 'autumn') { [-0.7, 0, 0.7].forEach((k, i) => drawLeaf(ctx, cx + k * r, top + Math.abs(k) * r * 0.25, r * 0.42, k * 1.2, i === 1 ? '#c8442a' : '#ff8a3a')); }
  else if (season === 'winter') {
    ctx.fillStyle = '#f4fbff'; ctx.beginPath(); ctx.ellipse(cx, top + r * 0.15, r * 0.95, r * 0.45, 0, Math.PI, 0); ctx.fill();
    drawSnowflake(ctx, cx + r * 0.55, top - r * 0.35, r * 0.3, '#ffffff');
  }
  ctx.restore();
}
// Three little things drifting around a body: falling petals, rising sparkles, falling leaves, falling snow
function drawSeasonDrift(ctx, season, x, y, w, h, t) {
  for (let i = 0; i < 3; i++) {
    const k = ((t * 0.45 + i / 3) % 1), px = x + w * (0.1 + 0.8 * ((i * 0.37 + 0.2) % 1)) + Math.sin(t * 2 + i * 2) * 6;
    const py = season === 'summer' ? y + h - k * (h + 20) : y - 10 + k * (h + 10);
    ctx.save(); ctx.globalAlpha *= Math.sin(k * Math.PI);
    if (season === 'spring') { ctx.fillStyle = '#ffb3d9'; ctx.beginPath(); ctx.ellipse(px, py, 3.5, 2, t * 2 + i, 0, Math.PI * 2); ctx.fill(); }
    else if (season === 'summer') glow(ctx, px, py, 1.6, '#fff2a8', 8);
    else if (season === 'autumn') drawLeaf(ctx, px, py, 4, t * 3 + i, i % 2 ? '#c8442a' : '#ff8a3a');
    else drawSnowflake(ctx, px, py, 3);
    ctx.restore();
  }
}
// Cacophon's wreath: all four seasons, with the season of his current attack bigger and glowing
function drawSeasonWreath(ctx, cx, top, r, current, t) {
  const order = ['spring', 'summer', 'autumn', 'winter'];
  order.forEach((sn, i) => {
    const a = Math.PI + (i + 0.5) * Math.PI / 4, on = sn === current, px = cx + Math.cos(a) * r * 1.05, py = top + r * 0.35 + Math.sin(a) * r * 0.75;
    const s = r * (on ? 0.42 : 0.28);
    if (on) { ctx.save(); ctx.globalAlpha *= 0.5; glow(ctx, px, py, s * 1.2, SEASONS[sn].color, 18); ctx.restore(); }
    if (sn === 'spring') drawFlower(ctx, px, py, s, '#ffb3d9');
    else if (sn === 'summer') drawSun(ctx, px, py, s * 0.7, t);
    else if (sn === 'autumn') drawLeaf(ctx, px, py, s, 0.5, '#ff8a3a');
    else drawSnowflake(ctx, px, py, s);
  });
}
// Cacophon: a cloak behind the body in the colour of his current season, shedding petals/leaves/snow
function drawConductorBack(ctx, e, x, y, w, h, f, t) {
  const sn = CACOPHON_SEASON[e.cur] || 'spring', S = SEASONS[sn];
  ctx.save(); ctx.globalAlpha = 0.3; glow(ctx, x + w / 2, y + h / 2, w * 0.75, S.color, 30); ctx.restore();
  drawSeasonDrift(ctx, sn, x - w * 0.3, y, w * 1.6, h, t);
  const sway = Math.sin(t * 3) * 4, bx = x + w / 2 - f * w * 0.1;
  ctx.fillStyle = sn === 'winter' ? '#cfe9f5' : S.accent;
  for (const k of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(bx + k * w * 0.12, y + h * 0.5); ctx.lineTo(bx - f * w * 0.45 + k * 6 + sway, y + h * 1.02);
    ctx.lineTo(bx - f * w * 0.18 + k * 6, y + h * 0.98); ctx.closePath(); ctx.fill();
  }
}
// Cacophon: a four-season wreath, a sash of vines, a baton that beats time, and notes circling him
function drawConductorFront(ctx, e, x, y, w, h, f, c, t) {
  const cx = x + w / 2, hy = y + h * 0.24, hr = Math.min(w * 0.42, h * 0.22), sn = CACOPHON_SEASON[e.cur] || 'spring', S = SEASONS[sn];
  ctx.strokeStyle = '#4f8a3a'; ctx.lineWidth = 3; // a vine sash across the body, with a bloom of the current season
  ctx.beginPath(); ctx.moveTo(x + w * 0.15, y + h * 0.36); ctx.quadraticCurveTo(cx, y + h * 0.55, x + w * 0.85, y + h * 0.7); ctx.stroke();
  drawLeaf(ctx, x + w * 0.32, y + h * 0.45, 4, 1, '#6fbf4a'); drawLeaf(ctx, x + w * 0.66, y + h * 0.6, 4, -1, '#6fbf4a');
  drawSeasonWreath(ctx, cx, hy - hr, hr, sn, t);
  // baton: a lazy beat while waiting, frantic while winding up an attack
  const fast = e.state === 'tele', a = -0.9 + Math.sin(t * (fast ? 16 : 4)) * (fast ? 0.7 : 0.4);
  const hx = f > 0 ? x + w * 0.95 : x + w * 0.05, hyand = y + h * 0.52, len = w * 0.75;
  const tx = hx + f * Math.cos(a) * len, ty = hyand + Math.sin(a) * len;
  ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx, hyand); ctx.lineTo(tx, ty); ctx.stroke();
  glow(ctx, tx, ty, 2.5, '#ffffff', 10);
  for (let i = 0; i < 3; i++) { // sour notes in a slow circle
    const ang = t * 1.4 + i * Math.PI * 2 / 3;
    drawNoteShape(ctx, cx + Math.cos(ang) * w * 0.95, y + h * 0.4 + Math.sin(ang) * h * 0.35, 5, S.color);
  }
}

function drawBoss(ctx, e, t) {
  const x = e.x - Cam.x, y = e.y, w = e.w, h = e.h, f = e.face, c = e.color, flash = e.flash > 0;
  ctx.save();
  if (e.isIrene) {
    const s = h / 96, cx = x + w / 2, cy = y + 42 * s;
    ctx.save(); ctx.globalAlpha = 0.3; glow(ctx, cx, cy, w * 0.8, c, 40); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#000'; // shadow under her
    ctx.beginPath(); ctx.ellipse(cx, e.groundY - 2, w * 0.5, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.strokeStyle = c; ctx.globalAlpha = 0.55; ctx.lineWidth = 3; // halo in her current colour
    ctx.beginPath(); ctx.arc(cx, cy - 20 * s, 30 * s + Math.sin(t * 3) * 3, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    drawIreneSquid(ctx, cx, cy, s, t, flash);
    if (e.shieldT > 0) {
      ctx.globalAlpha = 0.45; ctx.fillStyle = '#a8e6ff'; ctx.strokeStyle = '#eaf8ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, y + h / 2, w * 0.95, h * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
    }
  } else if (e.isKing) {
    const veiled = e.phase === 2 && e.revealT <= 0;
    ctx.globalAlpha = veiled ? 0.2 + Math.sin(t * 4) * 0.05 : 1;
    if (e.phase === 1 && e.armorT <= 0) { // fire armor
      ctx.save(); ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 24;
      for (let i = 0; i < 7; i++) {
        const fx = x + w * (i + 0.5) / 7, fh = 26 + Math.sin(t * 12 + i * 1.7) * 10;
        ctx.fillStyle = i % 2 ? 'rgba(255,176,46,0.8)' : 'rgba(255,74,18,0.8)';
        ctx.beginPath(); ctx.moveTo(fx - 9, y + h * 0.4); ctx.lineTo(fx, y + h * 0.4 - fh - 30); ctx.lineTo(fx + 9, y + h * 0.4); ctx.fill();
      }
      ctx.restore();
    }
    ctx.fillStyle = '#4a0812'; // cape
    ctx.beginPath(); ctx.moveTo(x + w * 0.15, y + h * 0.3); ctx.lineTo(x - f * 14 + (f > 0 ? 0 : w), y + h); ctx.lineTo(x + w * 0.85, y + h * 0.3); ctx.fill();
    paintDemon(ctx, x, y, w, h, f, c, { t, flash, windup: e.state === 'tele', body: '#14060a', hornSize: 1.8, hornColor: '#5a0d18' });
    const cy = y + h * 0.24 - Math.min(w * 0.42, h * 0.22) - 4, cx = x + w / 2; // crown of stolen eyes
    ctx.fillStyle = '#d4a017';
    ctx.beginPath(); ctx.moveTo(cx - 24, cy + 8);
    for (let i = 0; i <= 6; i++) ctx.lineTo(cx - 24 + i * 8, cy - (i % 2 ? 2 : 14));
    ctx.lineTo(cx + 24, cy + 8); ctx.closePath(); ctx.fill();
    POWER_ORDER.forEach((id, i) => glow(ctx, cx - 20 + i * 8, cy + 3, 2.6, DEITIES[id].color, 8));
    if (e.phase === 3) { ctx.strokeStyle = `hsl(${(t * 200) % 360},100%,60%)`; ctx.lineWidth = 2; rr(ctx, x - 4, y - 4, w + 8, h + 8, 10); ctx.stroke(); }
    if (e.armorT > 0 && e.phase === 1) {
      ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h * 0.4); ctx.lineTo(x + w * 0.45, y + h * 0.55); ctx.lineTo(x + w * 0.35, y + h * 0.75); ctx.moveTo(x + w * 0.45, y + h * 0.55); ctx.lineTo(x + w * 0.75, y + h * 0.5); ctx.stroke();
    }
  } else {
    if (e.transformed) {
      drawMutant(ctx, x, y, w, h, f, c, t, flash);
    } else {
      ctx.save(); ctx.globalAlpha = 0.25; glow(ctx, x + w / 2, y + h / 2, w * 0.7, c, 30); ctx.restore();
      if (e.deity === 'yellow') { // wings
        ctx.fillStyle = '#3a2a10'; const flap = Math.sin(t * 6) * 8;
        for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + w / 2, y + h * 0.4); ctx.lineTo(x + w / 2 + k * w * 1.1, y - flap); ctx.lineTo(x + w / 2 + k * w * 0.8, y + h * 0.6); ctx.fill(); }
      }
      if (e.float) { // faint shadow on the ground under a floating boss
        ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(x + w / 2, e.groundY - 2, w * 0.45, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      if (e.deity === 'purple') { // floating puppeteer robes
        ctx.fillStyle = '#1a0c2c'; ctx.beginPath(); ctx.moveTo(x, y + h * 0.4); ctx.lineTo(x + w, y + h * 0.4); ctx.lineTo(x + w * 0.8 + Math.sin(t * 4) * 4, y + h * 1.1); ctx.lineTo(x + w * 0.2 + Math.sin(t * 4 + 1) * 4, y + h * 1.1); ctx.fill();
      }
      if (e.deity === 'pink') drawConductorBack(ctx, e, x, y, w, h, f, t);
      paintDemon(ctx, x, y, w, h, f, c, { t, flash, windup: e.state === 'tele', hornSize: 1.5, body: '#170b12' });
      if (e.deity === 'pink') drawConductorFront(ctx, e, x, y, w, h, f, c, t);
      else {
        drawAccessory(ctx, { t: { acc: CHAMP_ACC[e.deity] }, shieldHp: 0 }, x, y, w, h, f, c, t);
        drawAccessory(ctx, { t: { acc: 'crown' } }, x, y + h * 0.24 - Math.min(w * 0.42, h * 0.22) - 2, w, h, f, c, t);
      }
    }
    if (e.shieldT > 0) {
      ctx.globalAlpha = 0.45; ctx.fillStyle = '#a8e6ff'; ctx.strokeStyle = '#eaf8ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w * 0.85, h * 0.65, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  if (e.state === 'tele') body(ctx, '!', x + w / 2, y - 18, 22, c, 'center', '900');
  ctx.restore();
}

// ---------- the player ----------
function drawPlayer(ctx, P, t) {
  const x = P.x - Cam.x, y = P.y, w = P.w, h = P.h, f = P.face;
  const col = P.power ? DEITIES[P.power].color : '#cfd8e3';
  const sh = P.isShadow; // a shadow clone from the Purple Eye
  ctx.save();
  if (P.inv > 0 && !P.dashShadow && Math.floor(t * 25) % 2) ctx.globalAlpha = 0.45;
  if (P.dashShadow) { ctx.globalAlpha = 0.5; glow(ctx, x + w / 2, y + h / 2, 20, '#a46bff', 20); }
  if (sh) { ctx.globalAlpha = 0.7 * clamp(P.life, 0, 1); glow(ctx, x + w / 2, y + h / 2, 16, '#a46bff', 18); }
  const look = sh ? null : currentLook(); // cosmetics from the Wardrobe (not on shadow clones)
  const mut = P.transform === 'mutated';
  if (look && !mut) drawLookBehind(ctx, look, x, y, w, h, f, t, P);
  const lc = look && lookCloakColors(look, t);
  if (mut) drawMutant(ctx, x, y, w, h, f, '#7dff6a', t, P.hurtFlash > 0);
  else {
    const run = Math.abs(P.vx) > 20 && P.onGround ? Math.sin(t * 16) : 0;
    ctx.fillStyle = '#262a36';
    ctx.fillRect(x + 4 + run * 3, y + h - 10, 5, 10); ctx.fillRect(x + w - 9 - run * 3, y + h - 10, 5, 10);
    const bare = look && look.cloak === 'none', flashC = P.hurtFlash > 0; // "No Cloak": tunic and bare head
    if (bare) {
      ctx.fillStyle = flashC ? '#ffffff' : '#5a4632'; // tunic and sleeves
      rr(ctx, x + 5, y + 12, w - 10, h - 20, 3); ctx.fill();
      ctx.fillRect(x + 2, y + 14, 4, 11); ctx.fillRect(x + w - 6, y + 14, 4, 11);
      ctx.fillStyle = '#e8bf94'; ctx.fillRect(x + 2, y + 25, 4, 3); ctx.fillRect(x + w - 6, y + 25, 4, 3); // hands
      ctx.fillStyle = '#2a1d14'; ctx.fillRect(x + 5, y + 25, w - 10, 3); // belt
      ctx.fillStyle = '#c9a24a'; ctx.fillRect(x + w / 2 - 1.5, y + 25, 3, 3);
    } else {
      ctx.fillStyle = sh ? '#24163a' : flashC ? '#ffffff' : lc ? lc.cloak : '#3b4560'; // cloak
      ctx.beginPath(); ctx.moveTo(x + 1, y + h - 8); ctx.lineTo(x + 5, y + 12); ctx.lineTo(x + w - 5, y + 12); ctx.lineTo(x + w - 1, y + h - 8); ctx.closePath(); ctx.fill();
      if (lc && lc.trim && !flashC) { ctx.fillStyle = lc.trim; ctx.fillRect(x + 1, y + h - 10, w - 2, 2); } // cloak trim
    }
    ctx.fillStyle = col; // scarf in the colour of the equipped Eye
    ctx.fillRect(x + 3, y + 14, w - 6, 4);
    ctx.beginPath(); ctx.moveTo(x + w / 2 - f * 6, y + 15); ctx.lineTo(x + w / 2 - f * (18 + Math.sin(t * 10) * 3), y + 20 + Math.abs(P.vx) * 0.01); ctx.lineTo(x + w / 2 - f * 6, y + 19); ctx.fill();
    if (bare) { // face and hair
      const hx = x + w / 2;
      ctx.fillStyle = flashC ? '#ffffff' : '#e8bf94'; ctx.beginPath(); ctx.arc(hx, y + 10, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2618'; // hair, swept toward the back
      ctx.beginPath(); ctx.arc(hx, y + 9, 8, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx - f * 8, y + 7); ctx.lineTo(hx - f * 9, y + 14); ctx.lineTo(hx - f * 4, y + 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a1410'; ctx.fillRect(hx + f * 3 - 3, y + 9.5, 2, 2); ctx.fillRect(hx + f * 3 + 1, y + 9.5, 2, 2); // eyes
    } else {
      ctx.fillStyle = sh ? '#33205a' : flashC ? '#ffffff' : lc ? lc.hood : '#4b5878'; // hood
      ctx.beginPath(); ctx.arc(x + w / 2, y + 9, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10131c'; ctx.beginPath(); ctx.ellipse(x + w / 2 + f * 3, y + 10, 5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = sh ? '#d6b8ff' : '#e8f6ff'; ctx.fillRect(x + w / 2 + f * 3 - 3, y + 9, 2, 2); ctx.fillRect(x + w / 2 + f * 3 + 1, y + 9, 2, 2);
    }
    if (look) drawLookHead(ctx, look, x, y, w, h, f, t);
    glow(ctx, x + w / 2, y + 24, 2.6, col, 10); // relic amulet
    if (P.atkT > 0) { // blade
      ctx.strokeStyle = sh ? '#c9a6ff' : '#e8f0ff'; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(x + w / 2 + f * 6, y + 22); ctx.lineTo(x + w / 2 + f * 30, y + 14); ctx.stroke();
    }
  }
  if (look) drawLookFront(ctx, look, x, y, w, h, f, t);
  ctx.restore();
  if (P.shieldT > 0) {
    ctx.save(); ctx.globalAlpha = 0.35 + Math.sin(t * 10) * 0.08; ctx.fillStyle = '#7fd4ff'; ctx.strokeStyle = '#eaf8ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w * 1.2, h * 0.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (P.frozen > 0) {
    ctx.save(); ctx.globalAlpha = 0.6; ctx.fillStyle = '#bfe9ff'; rr(ctx, x - 4, y - 4, w + 8, h + 8, 4); ctx.fill();
    body(ctx, 'mash A D', x + w / 2, y - 10, 11, '#eaf8ff', 'center'); ctx.restore();
  }
}

// ---------- world ----------
function drawProp(ctx, kind, x, hsh, layer, t) {
  const base = VH - (layer === 1 ? 90 : 40);
  switch (kind) {
    case 'clouds': ctx.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x + i * 34, 90 + hsh * 140 + (i % 2) * 10, 40, 18, 0, 0, Math.PI * 2); ctx.fill(); } break;
    case 'ruins': { ctx.fillStyle = '#c2ad7f'; const h = 120 + hsh * 160; ctx.fillRect(x, base - h, 26, h); ctx.fillRect(x - 6, base - h, 38, 10); if (hsh > 0.5) { ctx.fillRect(x + 60, base - h * 0.6, 26, h * 0.6); ctx.fillRect(x - 6, base - h - 20, 100, 12); } break; }
    case 'towers': { ctx.fillStyle = '#2a0c0a'; const h = 150 + hsh * 200; ctx.fillRect(x, base - h, 50, h); for (let i = 0; i < 4; i++) ctx.fillRect(x - 4 + i * 16, base - h - 12, 10, 12); ctx.fillStyle = '#ff7a3a'; ctx.fillRect(x + 20, base - h + 30, 8, 12); break; }
    case 'banners': ctx.fillStyle = '#5a1410'; ctx.fillRect(x, 0, 30, 160 + hsh * 80); ctx.beginPath(); ctx.moveTo(x, 160 + hsh * 80); ctx.lineTo(x + 15, 180 + hsh * 80); ctx.lineTo(x + 30, 160 + hsh * 80); ctx.fill(); break;
    case 'mountains': ctx.fillStyle = '#26507a'; ctx.beginPath(); ctx.moveTo(x - 120, base); ctx.lineTo(x + 20, base - 200 - hsh * 120); ctx.lineTo(x + 160, base); ctx.fill(); ctx.fillStyle = '#e9f6ff'; ctx.beginPath(); ctx.moveTo(x - 10, base - 160 - hsh * 96); ctx.lineTo(x + 20, base - 200 - hsh * 120); ctx.lineTo(x + 52, base - 160 - hsh * 96); ctx.fill(); break;
    case 'crystals': ctx.fillStyle = '#9fd8f5'; for (let i = 0; i < 3; i++) { const h = 40 + hash01(x + i) * 70; ctx.beginPath(); ctx.moveTo(x + i * 18, base + 40); ctx.lineTo(x + i * 18 + 8, base + 40 - h); ctx.lineTo(x + i * 18 + 16, base + 40); ctx.fill(); } break;
    case 'volcano': ctx.fillStyle = '#2a0e05'; ctx.beginPath(); ctx.moveTo(x - 140, base); ctx.lineTo(x - 20, base - 190 - hsh * 60); ctx.lineTo(x + 20, base - 190 - hsh * 60); ctx.lineTo(x + 140, base); ctx.fill(); glow(ctx, x, base - 195 - hsh * 60, 12, '#ff6a1a', 30); break;
    case 'stalag': ctx.fillStyle = '#24140e'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 18, 80 + hsh * 120); ctx.lineTo(x + 36, 0); ctx.fill(); break;
    case 'cells': ctx.strokeStyle = '#2f7a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, 120 + hsh * 260, 26 + hsh * 30, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#2f7a2a'; ctx.beginPath(); ctx.arc(x + 6, 120 + hsh * 260, 8, 0, Math.PI * 2); ctx.fill(); break;
    case 'veins': ctx.strokeStyle = '#3d8a33'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 40, 120, x - 30, 240, x + 20 + Math.sin(t + x) * 6, 360 + hsh * 60); ctx.stroke(); break;
    case 'graves': ctx.fillStyle = '#1c1430'; ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base - 50); ctx.arc(x + 18, base - 50, 18, Math.PI, 0); ctx.lineTo(x + 36, base); ctx.fill(); if (hsh > 0.6) { ctx.fillRect(x + 80, base - 90, 8, 90); ctx.fillRect(x + 66, base - 70, 36, 8); } break;
    case 'arches': ctx.strokeStyle = '#2a1f48'; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(x + 60, base, 90 + hsh * 40, Math.PI, 0); ctx.stroke(); break;
    case 'spires': ctx.fillStyle = '#1a0408'; ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x + 25, base - 220 - hsh * 140); ctx.lineTo(x + 50, base); ctx.fill(); break;
    case 'prisms': { // beams of rainbow light falling through the hall
      const top = 30 + hsh * 60;
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = `hsla(${i * 60},90%,65%,0.3)`;
        ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x - 70 + i * 24, base + 40); ctx.lineTo(x - 50 + i * 24, base + 40); ctx.fill();
      }
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x, top - 18); ctx.lineTo(x - 14, top + 6); ctx.lineTo(x + 14, top + 6); ctx.fill();
      break;
    }
    case 'motes': glow(ctx, x, 90 + hsh * 300 + Math.sin(t + x) * 10, 2.5, hueAt(t * 0.5, hsh * 360), 12); break;
    case 'blossoms': { // trees in bloom
      const h = 110 + hsh * 90;
      ctx.fillStyle = '#3b2230'; ctx.fillRect(x + 16, base - h, 10, h);
      ctx.fillStyle = '#f7a8cf';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + 21 + (i - 1.5) * 22, base - h - (i % 2) * 14, 28, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'notes': { // floating music notes
      const ny = 120 + hsh * 260 + Math.sin(t * 1.5 + x) * 12;
      ctx.fillStyle = '#ffd1e6'; ctx.strokeStyle = '#ffd1e6'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, ny, 6, 4.5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 5, ny); ctx.lineTo(x + 5, ny - 18); ctx.quadraticCurveTo(x + 13, ny - 14, x + 10, ny - 8); ctx.stroke();
      break;
    }
    case 'eyes': glow(ctx, x, 80 + hsh * 200, 3, '#ff2a4a', 16); glow(ctx, x + 14, 80 + hsh * 200, 3, '#ff2a4a', 16); break;
  }
}
function drawBackground(ctx, th, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  [[th.far, 0.2, 0.35, 1, 260], [th.near, 0.5, 0.55, 2, 190]].forEach(([kind, par, alpha, layer, spacing]) => {
    const off = Cam.x * par, start = Math.floor(off / spacing) - 1;
    ctx.save(); ctx.globalAlpha = alpha;
    for (let i = start; i < start + VW / spacing + 3; i++) {
      const hsh = hash01(i * 7.13 + layer * 101);
      drawProp(ctx, kind, i * spacing - off + hsh * 60, hsh, layer, t);
    }
    ctx.restore();
  });
}
function drawHazard(ctx, kind, sx, sy, t, tx) {
  if (kind === 'lava' || kind === 'acid') {
    const c1 = kind === 'lava' ? '#ff5a12' : '#4cd62a', c2 = kind === 'lava' ? '#ffb02e' : '#b6ff6a';
    ctx.save(); ctx.shadowColor = c1; ctx.shadowBlur = 16; ctx.fillStyle = c1;
    const wave = Math.sin(t * 3 + tx) * 3;
    ctx.fillRect(sx, sy + 10 + wave, TILE + 1, TILE - 10 - wave);
    ctx.fillStyle = c2; ctx.fillRect(sx, sy + 10 + wave, TILE + 1, 3);
    ctx.restore();
  } else {
    ctx.fillStyle = kind === 'icicles' ? '#dff4ff' : '#b9b3c9';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(sx + i * 11, sy + TILE); ctx.lineTo(sx + i * 11 + 5.5, sy + 8); ctx.lineTo(sx + i * 11 + 11, sy + TILE); ctx.fill(); }
  }
}
function drawTiles(ctx, L, th, t) {
  const x0 = Math.max(0, Math.floor(Cam.x / TILE)), x1 = Math.min(L.w - 1, x0 + Math.ceil(VW / TILE) + 1);
  for (let ty = 0; ty < L.h; ty++) for (let tx = x0; tx <= x1; tx++) {
    const v = L.grid[ty * L.w + tx]; if (!v) continue;
    const sx = Math.floor(tx * TILE - Cam.x), sy = ty * TILE;
    if (v === T.SOLID || v === T.ICE) {
      ctx.fillStyle = th.tile; ctx.fillRect(sx, sy, TILE + 1, TILE);
      const hh = hash01(tx * 13 + ty * 7);
      ctx.fillStyle = th.dark; ctx.fillRect(sx + 4 + hh * 16, sy + 10 + hh * 12, 8, 4);
      const above = tileAt(L, tx, ty - 1);
      if (!isSolid(above)) { ctx.fillStyle = v === T.ICE ? '#f2fbff' : th.top; ctx.fillRect(sx, sy, TILE + 1, 7); }
    } else if (v === T.PLAT) {
      ctx.fillStyle = th.top; ctx.fillRect(sx, sy, TILE + 1, 6);
      ctx.fillStyle = th.dark; ctx.fillRect(sx, sy + 6, TILE + 1, 4);
    } else if (v === T.HAZ) drawHazard(ctx, th.hazard, sx, sy, t, tx);
  }
}
function drawShrine(ctx, L, t) {
  const x = L.shrine.x - Cam.x, y = L.shrine.y, c = DEITIES[L.id].color, got = G.save.eyes[L.id];
  ctx.fillStyle = '#3a3440'; ctx.fillRect(x - 22, y - 40, 44, 40); ctx.fillRect(x - 30, y - 46, 60, 8);
  ctx.save(); ctx.globalAlpha = got ? 1 : 0.4 + Math.sin(t * 3) * 0.15;
  glow(ctx, x, y - 22, 7, c, 18); ctx.restore();
}
function drawCheckpoint(ctx, cp, t) {
  const x = cp.x - Cam.x, y = cp.y;
  if (x < -40 || x > VW + 40) return;
  ctx.fillStyle = '#2d2a38'; ctx.fillRect(x - 6, y - 46, 12, 46);
  ctx.beginPath(); ctx.moveTo(x - 6, y - 46); ctx.lineTo(x, y - 56); ctx.lineTo(x + 6, y - 46); ctx.fill();
  if (cp.hit) glow(ctx, x, y - 34, 4, '#9fffe0', 14 + Math.sin(t * 4) * 4);
  else { ctx.fillStyle = '#555'; ctx.fillRect(x - 2, y - 36, 4, 4); }
}
function drawProjectile(ctx, p) {
  const x = p.x - Cam.x, y = p.y;
  ctx.save(); ctx.shadowColor = p.color; ctx.shadowBlur = 12; ctx.fillStyle = p.color; ctx.strokeStyle = p.color;
  const a = Math.atan2(p.vy, p.vx);
  if (p.kind === 'arrow') {
    ctx.translate(x, y); ctx.rotate(a); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(6, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(2, -3.5); ctx.lineTo(2, 3.5); ctx.fill();
  } else if (p.kind === 'ice') {
    ctx.translate(x, y); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(0, -4); ctx.lineTo(-8, 0); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
  } else if (p.kind === 'note') { // a music note that bobs as it flies
    ctx.translate(x, y + Math.sin(G.time * 12 + (p.bob || 0)) * 3);
    ctx.beginPath(); ctx.ellipse(0, 3, p.r, p.r * 0.72, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.r - 1, 2); ctx.lineTo(p.r - 1, -12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.r - 1, -12); ctx.quadraticCurveTo(p.r + 7, -8, p.r + 4, -2); ctx.stroke();
  } else if (p.kind === 'leaf') {
    ctx.restore(); drawLeaf(ctx, x, y, 7, G.time * 8 + x * 0.05, p.color); return;
  } else if (p.kind === 'seed') {
    ctx.translate(x, y); ctx.rotate(G.time * 10);
    ctx.beginPath(); ctx.ellipse(0, 0, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb3d9'; ctx.beginPath(); ctx.arc(3, -2, 2, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'skybolt') {
    ctx.translate(x, y); ctx.rotate(a); ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(6, 0); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x - p.r * 0.3, y - p.r * 0.3, p.r * 0.35, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawDarkness(ctx, strength, radius) {
  const P = G.player, px = P.x + P.w / 2 - Cam.x, py = P.y + P.h / 2;
  const g = ctx.createRadialGradient(px, py, radius * 0.3, px, py, radius);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(2,0,6,${strength})`);
  ctx.fillStyle = g; ctx.fillRect(-20, -20, VW + 40, VH + 40);
  // demon eyes still glow in the dark
  for (const e of G.enemies) {
    if (e.dead || e.invisible || (e.isKing && e.phase === 2 && e.revealT <= 0)) continue;
    const ex = e.x + e.w / 2 - Cam.x;
    if (ex < -20 || ex > VW + 20) continue;
    glow(ctx, ex - 3 + e.face * 2, e.y + e.h * 0.24, 1.8, e.color, 8);
    glow(ctx, ex + 3 + e.face * 2, e.y + e.h * 0.24, 1.8, e.color, 8);
  }
}

function renderLevel(ctx, t) {
  const L = G.level, th = L.theme;
  ctx.save(); ctx.translate(Cam.sx, Cam.sy);
  drawBackground(ctx, th, t);
  drawTiles(ctx, L, th, t);
  if (L.shrine) drawShrine(ctx, L, t);
  for (const cp of L.checkpoints) drawCheckpoint(ctx, cp, t);
  for (const f of G.effects) if (f.ground && f.draw) f.draw(ctx);
  for (const e of G.enemies) if (!e.dead) (e.isBoss ? drawBoss : drawDemon)(ctx, e, t);
  for (const a of G.allies) drawPlayer(ctx, a, t);
  if (!G.player.dead) drawPlayer(ctx, G.player, t);
  for (const p of G.projectiles) drawProjectile(ctx, p);
  for (const f of G.effects) if (!f.ground && f.draw) f.draw(ctx);
  for (const p of G.particles) { ctx.globalAlpha = clamp(p.life / p.max, 0, 1); ctx.fillStyle = p.color; ctx.fillRect(p.x - Cam.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
  ctx.globalAlpha = 1;
  if (L.dark) drawDarkness(ctx, 0.9, 330);
  if (G.darkT > 0) drawDarkness(ctx, 0.97, 190);
  if (G.freed) drawFreedSquid(ctx, t);
  for (const tx of G.texts) {
    ctx.globalAlpha = clamp(tx.life / 0.4, 0, 1);
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.font = `800 ${tx.size}px "Nunito Sans", system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.strokeText(tx.text, tx.x - Cam.x, tx.y); ctx.fillStyle = tx.color; ctx.fillText(tx.text, tx.x - Cam.x, tx.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawHUD(ctx, t);
}

function drawFreedSquid(ctx, t) {
  const F = G.freed;
  if (F.id === 'irene') {
    const x = F.x - Cam.x, y = F.y;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 110);
    g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 110, y - 110, 220, 220);
    drawIreneSquid(ctx, x, y, 1.4, t);
    return;
  }
  const ids = F.id === 'all' ? SUGGESTED_ORDER : [F.id];
  ids.forEach((id, i) => {
    const x = (F.id === 'all' ? VW / 2 - 250 + i * 100 : F.x - Cam.x), y = F.y;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 90);
    g.addColorStop(0, DEITIES[id].color + '55'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 90, y - 90, 180, 180);
    drawDeitySquid(ctx, id, x, y, 1.1, t + i);
  });
}

// ---------- HUD ----------
function drawEyeIcon(ctx, x, y, r, color, lit, t) {
  ctx.fillStyle = '#0b0b10'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = lit ? color : '#3a3a44'; ctx.lineWidth = 1.5; ctx.stroke();
  if (!lit) return;
  glow(ctx, x, y, r * 0.55, color, 12 + Math.sin(t * 3) * 3);
  ctx.fillStyle = '#050505'; ctx.beginPath(); ctx.ellipse(x, y, r * 0.15, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
}
function drawHUD(ctx, t) {
  const P = G.player, L = G.level;
  const eyeRow = [...POWER_ORDER, ...EXTRA_EYES.filter(id => G.save.eyes[id])]; // secret Eyes only show once you have them
  ctx.fillStyle = 'rgba(8,6,14,0.62)'; rr(ctx, 10, 10, Math.max(300, 26 + eyeRow.length * 46), 96, 10); ctx.fill();
  const r = clamp(P.hp / P.maxHp, 0, 1);
  ctx.fillStyle = '#2a1016'; rr(ctx, 20, 20, 220, 14, 5); ctx.fill();
  ctx.fillStyle = r > 0.35 ? '#e8394a' : '#ff7a3a'; rr(ctx, 20, 20, Math.max(6, 220 * r), 14, 5); ctx.fill();
  body(ctx, `${Math.ceil(Math.max(0, P.hp))} / ${P.maxHp}`, 250, 32, 13, '#f2eef8', 'left', '800');
  eyeRow.forEach((id, i) => {
    const cx = 34 + i * 46, cy = 60, owned = !!G.save.eyes[id];
    drawEyeIcon(ctx, cx, cy, 14, id === 'rainbow' ? hueAt(t) : DEITIES[id].color, owned, t + i);
    if (owned) {
      const cd = (P.cd[id] || 0) / POWERS[id].cd;
      if (cd > 0) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 14, -Math.PI / 2, -Math.PI / 2 + cd * Math.PI * 2); ctx.closePath(); ctx.fill(); }
    }
    if (P.power === id) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.stroke(); }
    body(ctx, String(ALL_EYES.indexOf(id) + 1), cx, cy + 30, 11, owned ? '#cfc8dc' : '#55505e', 'center', '700');
  });
  // equipped power and status
  let line = 'No Eye relic yet: free a deity to earn one';
  if (P.power) {
    const d = DEITIES[P.power], pw = POWERS[P.power];
    line = `E: ${d.powerName}`;
    if (pw.transform) line += P.transform ? ` · ${d.formName} ${Math.ceil(P.transformT)}s` : (P.tcd[P.power] > 0 ? ` · transform in ${Math.ceil(P.tcd[P.power])}s` : ' · hold E to transform');
    else if (pw.hold) {
      const left = G.allies.reduce((m, a) => Math.max(m, a.life), 0);
      line += left > 0 ? ` · ${pw.holdName} ${Math.ceil(left)}s` : (P.tcd[P.power] > 0 ? ` · ${pw.holdName} in ${Math.ceil(P.tcd[P.power])}s` : ` · hold E for ${pw.holdName}`);
    }
  }
  body(ctx, line, 18, 124, 13, P.power ? DEITIES[P.power].color : '#b9b2c6', 'left', '700');
  const st = [];
  if (P.frozen > 0) st.push(['FROZEN', '#bfe9ff']);
  if (P.burn > 0) st.push(['BURNING', '#ff8a3a']);
  if (P.shieldT > 0) st.push(['FROST WARD', '#7fd4ff']);
  st.forEach(([s, c], i) => body(ctx, s, 18 + i * 96, 144, 12, c, 'left', '800'));

  const name = G.levelId === 'king' ? 'The Demon King\'s Throne' : G.levelId === 'irene' ? 'The Prism Hall' : DEITIES[G.levelId].level;
  text(ctx, name, VW - 18, 32, 18, '#f2eef8', 'right', '700');
  if (DEITIES[G.levelId]) body(ctx, `Free ${DEITIES[G.levelId].name}, ${DEITIES[G.levelId].epithet}`, VW - 18, 50, 12, DEITIES[G.levelId].color, 'right', '700');

  const B = G.boss;
  if (B && !B.dead) {
    const bw = 440, bx = VW / 2 - bw / 2, by = VH - 46;
    ctx.fillStyle = 'rgba(8,6,14,0.7)'; rr(ctx, bx - 12, by - 30, bw + 24, 52, 10); ctx.fill();
    text(ctx, B.name + (B.isKing ? ` · ${KING_PHASES[B.phase].name}` : B.isIrene ? ` · ${IRENE_PHASES[B.phase].name}` : ''), VW / 2, by - 10, 16, '#f2eef8', 'center', '700');
    ctx.fillStyle = '#2a1016'; rr(ctx, bx, by, bw, 12, 5); ctx.fill();
    ctx.fillStyle = B.color; rr(ctx, bx, by, Math.max(6, bw * clamp(B.hp / B.maxHp, 0, 1)), 12, 5); ctx.fill();
    if (B.isKing) {
      const hint = B.phase === 1 ? (B.armorT > 0 ? 'Armor cracked! Strike now!' : KING_PHASES[1].hint)
        : B.phase === 2 ? (B.revealT > 0 ? 'Revealed! Strike now!' : KING_PHASES[2].hint) : KING_PHASES[3].hint;
      ctx.fillStyle = 'rgba(8,6,14,0.7)'; rr(ctx, VW / 2 - 330, by - 62, 660, 26, 8); ctx.fill();
      body(ctx, hint, VW / 2, by - 44, 13, '#ffd6dc', 'center', '700');
    } else if (B.isIrene) {
      ctx.fillStyle = 'rgba(8,6,14,0.7)'; rr(ctx, VW / 2 - 330, by - 62, 660, 26, 8); ctx.fill();
      body(ctx, IRENE_PHASES[B.phase].hint, VW / 2, by - 44, 13, '#ffffff', 'center', '700');
    }
  }
  if (G.banner && G.banner.t > 0) {
    const a = clamp(Math.min(G.banner.t, G.banner.max - G.banner.t + 0.3) / 0.4, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(5,3,10,0.6)'; ctx.fillRect(0, 168, VW, G.banner.sub ? 92 : 64);
    text(ctx, G.banner.text, VW / 2, 212, 34, '#ffffff', 'center', '700');
    if (G.banner.sub) {
      ctx.font = '700 15px "Nunito Sans", system-ui, sans-serif';
      wrapLines(ctx, G.banner.sub, 760).slice(0, 2).forEach((ln, i) => body(ctx, ln, VW / 2, 238 + i * 18, 15, '#e6dcf5', 'center', '700'));
    }
    ctx.restore();
  }
}
