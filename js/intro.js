'use strict';
// The opening splash (Radiation Ink presents → the big title) and the end credits.

// ---------- the radiation symbol, drawn with shapes ----------
function drawTrefoil(ctx, x, y, r, t = 0, fg = '#111111', bg = '#ffd21f') {
  ctx.save(); ctx.translate(x, y);
  ctx.shadowColor = bg; ctx.shadowBlur = r * 0.5; ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = fg;
  ctx.rotate(t);
  for (let i = 0; i < 3; i++) { // three blades, 60 degrees wide
    const mid = -Math.PI / 2 + i * Math.PI * 2 / 3 + Math.PI / 3, a0 = mid - Math.PI / 6, a1 = mid + Math.PI / 6;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, a0, a1); ctx.arc(0, 0, r * 0.3, a1, a0, true); ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// A floating squid Eye: glowing iris with a slit pupil
function drawFloatingEye(ctx, x, y, r, color, t, rainbow) {
  const c = rainbow ? hueAt(t) : color;
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
  g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha *= 0.45; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha /= 0.45;
  ctx.shadowColor = c; ctx.shadowBlur = r * 1.6; ctx.fillStyle = c;
  if (rainbow && ctx.createConicGradient) {
    const cg = ctx.createConicGradient(t * 1.5, x, y);
    for (let i = 0; i <= 6; i++) cg.addColorStop(i / 6, `hsl(${i * 60},100%,60%)`);
    ctx.fillStyle = cg;
  }
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.88, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = '#050505';
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.26, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- opening splash ----------
// 0 - 3.8s   "Radiation Ink ☢", the symbol big in the middle, "presents" below; then it fades away
// 4.3 - 9s   the game's name, really big, with the Eyes floating around it; then the screen fades to the title
const INTRO = { splashEnd: 3.8, titleStart: 4.3, titleEnd: 9.0 };
function updateIntro() {
  if (G.stateT > 0.3 && (anyPressed(['Enter', 'Space', 'KeyJ', 'Escape']) || Input.mouse.clicked)) { endIntro(); return; }
  if (G.stateT >= INTRO.titleEnd) endIntro();
}
function endIntro() { G.state = 'title'; G.stateT = 0; G.titleFade = 0.8; }
function fadeAlpha(t, a, b, fin = 0.7, fout = 0.7) { return clamp(Math.min((t - a) / fin, (b - t) / fout), 0, 1); }

function drawIntro(t) {
  const s = G.stateT;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH);
  if (s < INTRO.splashEnd) {
    ctx.save(); ctx.globalAlpha = fadeAlpha(s, 0, INTRO.splashEnd, 0.8, 0.8);
    // "Radiation Ink" followed by a small radiation symbol
    ctx.font = '800 40px "Cinzel", Georgia, serif';
    const tw = ctx.measureText('Radiation Ink').width, small = 18, total = tw + 14 + small * 2;
    const lx = VW / 2 - total / 2;
    ctx.save(); ctx.shadowColor = '#ffd21f'; ctx.shadowBlur = 18;
    text(ctx, 'Radiation Ink', lx, 150, 40, '#f4f1e6', 'left', '800'); ctx.restore();
    drawTrefoil(ctx, lx + tw + 14 + small, 136, small, s * 0.6);
    // the big symbol in the middle, with a slow pulse
    const pr = 82 + Math.sin(s * 3) * 3;
    const halo = ctx.createRadialGradient(VW / 2, 282, 0, VW / 2, 282, 190);
    halo.addColorStop(0, 'rgba(255,210,31,0.28)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo; ctx.fillRect(VW / 2 - 190, 92, 380, 380);
    drawTrefoil(ctx, VW / 2, 282, pr, s * 0.35);
    text(ctx, 'presents', VW / 2, 420, 30, '#e8e2cf', 'center', '700');
    ctx.restore();
    return;
  }
  if (s < INTRO.titleStart) return; // a beat of black between the two
  const a = fadeAlpha(s, INTRO.titleStart, INTRO.titleEnd, 1.0, 1.0);
  ctx.save(); ctx.globalAlpha = a;
  drawBigTitle(t, s - INTRO.titleStart);
  ctx.restore();
}

// The game's name, really big in the middle, with the six Eyes (and Irene's in secret mode) circling it
function drawBigTitle(t, k) {
  const hue = G.save.hue, name = gameTitle(), cx = VW / 2, cy = 272;
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 520);
  bg.addColorStop(0, hue ? '#26204a' : '#1d0d24'); bg.addColorStop(1, '#000');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 50; i++) { // drifting motes
    const px = hash01(i * 3.7) * VW, py = (hash01(i * 9.1) * VH - k * (12 + hash01(i) * 24) + VH * 4) % VH;
    ctx.fillStyle = `rgba(255,255,255,${0.15 + hash01(i * 5.3) * 0.4})`; ctx.fillRect(px, py, 2, 2);
  }
  const eyes = [...POWER_ORDER, ...(G.save.eyes.pink ? ['pink'] : [])].map(id => ({ color: DEITIES[id].color, rainbow: false }));
  if (hue) eyes.push({ color: '#ffffff', rainbow: true }); // Irene's rainbow Eye
  const orbit = eyes.map((e, i) => {
    const ang = t * 0.6 + i * Math.PI * 2 / eyes.length;
    return { ...e, x: cx + Math.cos(ang) * 410, y: cy + Math.sin(ang) * 120 + Math.sin(t * 2 + i) * 8, depth: Math.sin(ang) };
  });
  const drawEyes = front => orbit.filter(o => (o.depth >= 0) === front).forEach((o, i) => {
    ctx.save(); ctx.globalAlpha *= 0.55 + 0.45 * (o.depth + 1) / 2;
    drawFloatingEye(ctx, o.x, o.y, 11 + 7 * (o.depth + 1) / 2, o.color, t + i, o.rainbow);
    ctx.restore();
  });
  drawEyes(false); // eyes behind the words
  // fit the name to the screen, and let it settle from slightly larger
  ctx.font = '800 100px "Cinzel", Georgia, serif';
  const size = Math.min(112, 100 * 860 / ctx.measureText(name).width) * (1 + 0.12 * Math.max(0, 1 - k / 1.2));
  let fill = '#fff4d6';
  if (hue) {
    fill = ctx.createLinearGradient(cx - 430, 0, cx + 430, 0);
    for (let i = 0; i <= 6; i++) fill.addColorStop(i / 6, hueAt(t, i * 60));
  }
  ctx.save(); ctx.shadowColor = hue ? hueAt(t * 1.5) : '#ffd83a'; ctx.shadowBlur = 30 + Math.sin(t * 3) * 10;
  text(ctx, name, cx, cy + size * 0.33, size, fill, 'center', '800'); ctx.restore();
  drawEyes(true); // eyes in front of the words
}

// ---------- end credits ----------
// Everything says Luca. One of the twenty coders says Claude, until it gets crossed out halfway up the screen.
const CREDIT_ROLES = [
  ['Directed by', 1], ['Produced by', 1], ['Executive Producer', 1], ['Game Design', 1], ['Story & Dialogue', 1],
  ['Lead Programmer', 1], ['Coders', 20], ['Art Direction', 1], ['Character Art', 3], ['Squid Deity Design', 1],
  ['Demon Design', 2], ['Level Design', 2], ['Boss Design', 1], ['Sound Design', 1], ['Music', 1], ['Editor', 1],
  ['Quality Assurance', 6], ['Catering', 1], ['Special Thanks', 1],
];
// After "Thank you for playing!" stops in the middle, the editor's credit appears below it.
const CREDITS_PS_AT = 2.5, CREDITS_END = 8.5;
function startCredits(onEnd) {
  const rows = [];
  let y = 0;
  rows.push({ kind: 'title', text: 'RelicChronicles', y }); y += 60;
  rows.push({ kind: 'studio', text: 'A Radiation Ink Game', y }); y += 110;
  const claudeAt = Math.floor(Math.random() * 20);
  for (const [role, n] of CREDIT_ROLES) {
    rows.push({ kind: 'role', text: role, y }); y += 40;
    for (let i = 0; i < n; i++) {
      const claude = role === 'Coders' && i === claudeAt, zap = role === 'Editor';
      if (claude) y += 22; // room for the correction above it
      rows.push({ kind: 'name', text: claude ? 'Claude' : zap ? 'Filomena' : 'Luca', claude, zap, y }); y += 34;
    }
    y += 46;
  }
  y += 120;
  rows.push({ kind: 'end', text: 'Thank you for playing!', y });
  G.credits = { rows, scroll: -VH, endY: y, hold: 0, strikeT: -1, zapT: -1, onEnd };
  G.state = 'credits'; G.stateT = 0;
}
// The Filomena gag, in seconds after the name reaches the middle of the screen
const ZAP = { arrive: 0.7, charge: 0.55, bolt: 0.85, boltEnd: 1.15, luca: 1.45, leave: 1.7, gone: 2.4, sparksEnd: 3.1 };
function drawZapCredit(C, r, y, t) {
  const z = C.zapT, cx = VW / 2;
  if (z < ZAP.bolt) body(ctx, r.text, cx, y, 20, '#f2eef8', 'center', '700');
  else {
    // the scorched name shakes, then fades away
    const k = clamp((z - ZAP.bolt) / 0.9, 0, 1);
    if (k < 1) {
      const j = (1 - k) * 3;
      ctx.save(); ctx.globalAlpha = 1 - k;
      body(ctx, r.text, cx + (hash01(z * 61) - 0.5) * j * 2, y + (hash01(z * 61 + 7) - 0.5) * j * 2, 20, k < 0.12 ? '#ffffff' : '#4d4237', 'center', '700');
      ctx.restore();
    }
    // Luca glows in where it was
    const a = clamp((z - ZAP.luca) / 0.5, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a; ctx.shadowColor = '#ffd83a'; ctx.shadowBlur = 4 + 14 * (1 - a);
      body(ctx, 'Luca', cx, y, 20, '#f2eef8', 'center', '700'); ctx.restore();
    }
    // sparks crackle off the word, then die out
    const sa = 1 - clamp((z - ZAP.bolt) / (ZAP.sparksEnd - ZAP.bolt), 0, 1);
    if (sa > 0) {
      const slot = Math.floor(z * 14);
      ctx.save(); ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.shadowColor = '#ffd83a'; ctx.shadowBlur = 8;
      for (let i = 0; i < 12; i++) {
        const h1 = hash01(slot * 13.7 + i * 3.1), h2 = hash01(slot * 7.3 + i * 5.9), h3 = hash01(slot * 2.9 + i * 11.3);
        if (h3 > 0.25 + 0.6 * sa) continue; // fewer sparks as they fade
        const sx = cx - 50 + h1 * 100, sy = y - 16 + h2 * 20, len = 4 + h3 * 8, ang = h2 * Math.PI * 2;
        ctx.strokeStyle = `rgba(255,${200 + Math.floor(h1 * 55)},90,${sa})`;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len); ctx.stroke();
      }
      ctx.restore();
    }
  }
  // Auryx glides in from the right, charges its Eye, fires, and glides back out
  if (z >= 0 && z < ZAP.gone) {
    const inK = clamp(z / ZAP.arrive, 0, 1), outK = clamp((z - ZAP.leave) / (ZAP.gone - ZAP.leave), 0, 1);
    const ease = q => 1 - Math.pow(1 - q, 3);
    const home = cx + 230, off = VW + 70, sx = off + (home - off) * ease(inK) + (off - home) * outK * outK, sy = y - 40;
    if (z >= ZAP.charge && z < ZAP.boltEnd) { ctx.save(); ctx.globalAlpha = 0.6; glow(ctx, sx, sy - 6, 8 + (z - ZAP.charge) * 30, '#ffe45c', 30); ctx.restore(); }
    drawDeitySquid(ctx, 'yellow', sx, sy, 0.85, t);
    if (z >= ZAP.bolt && z < ZAP.boltEnd) { // the bolt, from Auryx's Eye to the name
      const x0 = sx, y0 = sy - 5, x1 = cx + 18, y1 = y - 8, seed = Math.floor(z * 40);
      ctx.save(); ctx.globalAlpha = 1 - (z - ZAP.bolt) / (ZAP.boltEnd - ZAP.bolt) * 0.6;
      ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 4; ctx.shadowColor = '#ffe45c'; ctx.shadowBlur = 24; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0);
      for (let i = 1; i < 7; i++) { const q = i / 7; ctx.lineTo(x0 + (x1 - x0) * q + (hash01(seed + i) - 0.5) * 18, y0 + (y1 - y0) * q + (hash01(seed + i * 3) - 0.5) * 18); }
      ctx.lineTo(x1, y1); ctx.stroke();
      ctx.globalAlpha = 0.18 * (1 - (z - ZAP.bolt) / (ZAP.boltEnd - ZAP.bolt)); ctx.fillStyle = '#fff6c0'; ctx.fillRect(0, 0, VW, VH); // flash
      ctx.restore();
    }
  }
}

function updateCredits(dt) {
  const C = G.credits;
  if (anyPressed(['Escape'])) { C.onEnd(); return; }
  const fast = anyDown(['Enter', 'Space', 'KeyJ']) || Input.mouse.clicked;
  const stopAt = C.endY - VH / 2; // the last line stops in the middle of the screen
  if (C.scroll < stopAt) C.scroll = Math.min(stopAt, C.scroll + dt * (fast ? 320 : 62));
  else { C.hold += dt; if (C.hold > CREDITS_END) { C.onEnd(); return; } }
  const cl = C.rows.find(r => r.claude);
  if (C.strikeT < 0 && cl && cl.y - C.scroll <= VH / 2) { C.strikeT = 0; sfx('hit'); }
  if (C.strikeT >= 0) { const before = C.strikeT; C.strikeT += dt; if (before < 0.6 && C.strikeT >= 0.6) sfx('zap'); }
  // Filomena: Auryx flies in and zaps the name halfway up the screen
  const zr = C.rows.find(r => r.zap);
  if (C.zapT < 0 && zr && zr.y - C.scroll <= VH / 2) { C.zapT = 0; sfx('power'); }
  if (C.zapT >= 0) {
    const b = C.zapT; C.zapT += dt;
    if (b < ZAP.bolt && C.zapT >= ZAP.bolt) { sfx('zap'); sfx('boom'); }
    if (b < ZAP.luca && C.zapT >= ZAP.luca) playTone(880, 0, 0.25, 0.05, 'sine');
  }
}
function drawCredits(t) {
  const C = G.credits;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH);
  for (const r of C.rows) {
    const y = r.y - C.scroll;
    if (y < -60 || y > VH + 60) continue;
    if (r.kind === 'title') { ctx.save(); ctx.shadowColor = '#ffd83a'; ctx.shadowBlur = 20; text(ctx, r.text, VW / 2, y, 46, '#fff4d6', 'center', '800'); ctx.restore(); }
    else if (r.kind === 'studio') {
      ctx.font = '700 22px "Nunito Sans", system-ui, sans-serif';
      const tw = ctx.measureText(r.text).width;
      body(ctx, r.text, VW / 2 - 14, y, 22, '#e8e2cf', 'center', '700');
      drawTrefoil(ctx, VW / 2 - 14 + tw / 2 + 18, y - 8, 11, t * 0.6);
    }
    else if (r.kind === 'role') text(ctx, r.text, VW / 2, y, 20, '#f2d27a', 'center', '700');
    else if (r.kind === 'end') { ctx.save(); ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 16; text(ctx, r.text, VW / 2, y, 34, '#ffffff', 'center', '700'); ctx.restore(); }
    else if (r.zap) drawZapCredit(C, r, y, t);
    else {
      body(ctx, r.text, VW / 2, y, 20, r.claude && C.strikeT >= 0 ? '#9a96a6' : '#f2eef8', 'center', '700');
      if (r.claude && C.strikeT >= 0) {
        ctx.font = '700 20px "Nunito Sans", system-ui, sans-serif';
        const w = ctx.measureText(r.text).width + 12, p = clamp(C.strikeT / 0.5, 0, 1);
        ctx.strokeStyle = '#ff4a4a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(VW / 2 - w / 2, y - 7); ctx.lineTo(VW / 2 - w / 2 + w * p, y - 7); ctx.stroke();
        const a = clamp((C.strikeT - 0.6) / 0.4, 0, 1);
        if (a > 0) {
          ctx.save(); ctx.globalAlpha = a; ctx.shadowColor = '#7dff3a'; ctx.shadowBlur = 12;
          text(ctx, 'Luca', VW / 2, y - 26 - (1 - a) * 8, 20, '#7dff3a', 'center', '800', 'sans'); ctx.restore();
        }
      }
    }
  }
  const fadeIn = clamp(G.stateT / 1.0, 0, 1), fadeOut = C.hold > CREDITS_END - 1 ? clamp((C.hold - (CREDITS_END - 1)) / 1.0, 0, 1) : 0;
  if (fadeIn < 1 || fadeOut > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.max(1 - fadeIn, fadeOut)})`; ctx.fillRect(0, 0, VW, VH); }
  body(ctx, 'Hold Enter to speed up · Esc to skip', VW - 14, VH - 12, 11, '#4a4656', 'right', '700');
}
