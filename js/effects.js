'use strict';
// Particles, floating text, sound, and short-lived attack effects
// (slashes, lightning, shockwaves, burning ground, falling boulders).

function addParticles(x, y, color, n, spd = 200, life = 0.6, size = 3, grav = 400) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * spd;
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - spd * 0.3, life: life * rand(0.6, 1.2), max: life, color, size: size * rand(0.6, 1.4), grav });
  }
  if (G.particles.length > 900) G.particles.splice(0, G.particles.length - 900);
}
function floatText(x, y, text, color = '#fff', size = 14) {
  G.texts.push({ x, y, text, color, size, life: 0.9 });
  if (G.texts.length > 60) G.texts.shift();
}
function shake(a) { Cam.shake = Math.max(Cam.shake, a); }
function addFx(o) { G.effects.push(o); return o; }

function updateFx(dt) {
  for (const f of G.effects) { f.life -= dt; if (f.update) f.update(dt); }
  G.effects = G.effects.filter(f => f.life > 0);
  for (const p of G.particles) { p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  G.particles = G.particles.filter(p => p.life > 0);
  for (const t of G.texts) { t.y -= 34 * dt; t.life -= dt; }
  G.texts = G.texts.filter(t => t.life > 0);
}

// ---- sound: tiny synth blips, no files ----
let AC = null, lastSfx = {};
const SFX = {
  hit: [260, 90, 'square', 0.08, 0.05], jump: [300, 520, 'sine', 0.1, 0.04], shoot: [700, 300, 'triangle', 0.1, 0.035],
  hurt: [180, 60, 'sawtooth', 0.2, 0.07], power: [400, 900, 'sine', 0.25, 0.06], zap: [1100, 120, 'sawtooth', 0.2, 0.05],
  eye: [500, 1200, 'sine', 0.7, 0.08], boom: [140, 40, 'square', 0.3, 0.08], click: [600, 800, 'sine', 0.05, 0.04],
};
function sfx(name) {
  try {
    const S = SFX[name]; if (!S) return;
    const now = performance.now();
    if (lastSfx[name] && now - lastSfx[name] < 45) return;
    lastSfx[name] = now;
    if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; AC = new C(); }
    if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime;
    o.type = S[2];
    o.frequency.setValueAtTime(S[0], t0);
    o.frequency.exponentialRampToValueAtTime(S[1], t0 + S[3]);
    g.gain.setValueAtTime(S[4], t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + S[3]);
    o.connect(g); g.connect(AC.destination);
    o.start(t0); o.stop(t0 + S[3] + 0.02);
  } catch (e) { /* audio is optional */ }
}

// A single musical tone (for Daisynth's song). delay and dur in seconds.
function playTone(freq, delay = 0, dur = 0.25, vol = 0.07, type = 'triangle') {
  try {
    if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; AC = new C(); }
    if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(AC.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) { /* audio is optional */ }
}

// ---- attack effects ----
function fxSlash(box, face, color, big) {
  return addFx({
    life: 0.15, max: 0.15, top: true,
    draw(ctx) {
      const a = this.life / this.max;
      const cx = (face > 0 ? box.x : box.x + box.w) - Cam.x, cy = box.y + box.h / 2;
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.lineWidth = big ? 7 : 3.5;
      ctx.shadowColor = color; ctx.shadowBlur = 12; ctx.beginPath();
      const r = Math.max(box.w * 0.85, 12), s = face > 0 ? -1.1 : Math.PI - 1.1, e = face > 0 ? 1.1 : Math.PI + 1.1;
      ctx.arc(cx, cy, r, s, e); ctx.stroke(); ctx.restore();
    },
  });
}

function fxLightning(x, delay, dmg, hostile, src = 'yellow', o = {}) { // o.style 'sun' draws a sunbeam instead
  const gy = findGroundY(G.level, x, 0);
  const groundY = gy === null ? VH : gy;
  return addFx({
    life: delay + 0.3, struck: false, top: true, seed: Math.random() * 100,
    update() {
      if (this.struck || this.life > 0.3) return;
      this.struck = true; shake(4); sfx('zap');
      const box = { x: x - 22, y: 0, w: 44, h: groundY };
      if (hostile) { if (overlap(box, G.player)) hurtPlayer(dmg, {}); }
      else for (const e of G.enemies) if (!e.dead && overlap(box, e)) damageEnemy(e, dmg, src, { fromX: x });
      addParticles(x, groundY, '#fff6a0', 14, 260);
    },
    draw(ctx) {
      const sx = x - Cam.x;
      if (o.style === 'sun') {
        ctx.save();
        if (!this.struck) { ctx.fillStyle = 'rgba(255,200,60,0.18)'; ctx.fillRect(sx - 22, 0, 44, groundY); glow(ctx, sx, groundY - 3, 10, 'rgba(255,210,80,0.6)', 20); }
        else {
          const g = ctx.createLinearGradient(sx - 26, 0, sx + 26, 0);
          g.addColorStop(0, 'rgba(255,200,60,0)'); g.addColorStop(0.5, 'rgba(255,248,200,0.95)'); g.addColorStop(1, 'rgba(255,200,60,0)');
          ctx.globalAlpha = clamp(this.life / 0.3, 0, 1); ctx.fillStyle = g; ctx.fillRect(sx - 26, 0, 52, groundY);
        }
        ctx.restore(); return;
      }
      if (!this.struck) {
        ctx.fillStyle = hostile ? 'rgba(255,220,60,0.22)' : 'rgba(255,240,150,0.14)';
        ctx.fillRect(sx - 22, 0, 44, groundY);
        ctx.strokeStyle = hostile ? 'rgba(255,220,60,0.7)' : 'rgba(255,240,150,0.4)';
        ctx.strokeRect(sx - 22, groundY - 6, 44, 6);
      } else {
        ctx.save(); ctx.globalAlpha = clamp(this.life / 0.3, 0, 1);
        ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 5; ctx.shadowColor = '#ffe45c'; ctx.shadowBlur = 24;
        ctx.beginPath(); ctx.moveTo(sx, 0);
        for (let y = 40, k = 0; y < groundY; y += 40, k++) ctx.lineTo(sx + Math.sin(this.seed + k * 2.3) * 14, y);
        ctx.lineTo(sx, groundY); ctx.stroke(); ctx.restore();
      }
    },
  });
}

// A wave that runs along the ground. Jump over it.
function fxShockwave(x, y, dir, speed, dmg, hostile, color, h = 34, opts = {}) {
  return addFx({
    life: opts.life || 1.6, x, hit: new Set(), top: true,
    update(dt) {
      this.x += dir * speed * dt;
      if (isSolid(tileAt(G.level, Math.floor(this.x / TILE), Math.floor((y - 6) / TILE)))) { this.life = 0; return; }
      const box = { x: this.x - 14, y: y - h, w: 28, h };
      if (hostile) {
        if (!this.hit.has('p') && overlap(box, G.player) && hurtPlayer(dmg, { kbx: dir * 300, burn: opts.burn, freeze: opts.freeze })) this.hit.add('p');
      } else {
        for (const e of G.enemies) if (!e.dead && !this.hit.has(e) && overlap(box, e)) { damageEnemy(e, dmg, opts.src || 'melee', { fromX: this.x - dir * 20 }); this.hit.add(e); }
      }
      if (Math.random() < 0.5) addParticles(this.x, y - 4, color, 1, 80, 0.4, 3, 300);
    },
    draw(ctx) {
      const sx = this.x - Cam.x;
      ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.moveTo(sx - 16, y); ctx.lineTo(sx - dir * 4, y - h); ctx.lineTo(sx + 16, y); ctx.closePath(); ctx.fill();
      ctx.restore();
    },
  });
}

// Thorny brambles sprouting from a seed (Daisynth's level). Hurts the player standing in them.
function fxBramble(x, y, dmg, life = 3, w = 56) {
  return addFx({
    life, max: life, tick: 0.3, ground: true,
    update(dt) {
      this.tick -= dt; if (this.tick > 0) return; this.tick = 0.45;
      if (overlap({ x: x - w / 2, y: y - 22, w, h: 22 }, G.player)) hurtPlayer(dmg, {});
    },
    draw(ctx) {
      const sx = x - Cam.x, grow = clamp((this.max - this.life) / 0.3, 0, 1), a = Math.min(1, this.life / 0.5);
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#3f7a2e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const bx = sx - w / 2 + 6 + i * (w - 12) / 4, bh = (14 + (i % 2) * 8) * grow;
        ctx.beginPath(); ctx.moveTo(bx, y); ctx.quadraticCurveTo(bx + (i % 2 ? 6 : -6), y - bh * 0.6, bx, y - bh); ctx.stroke();
        ctx.fillStyle = '#2d5a20'; ctx.beginPath(); ctx.moveTo(bx - 3, y - bh * 0.5); ctx.lineTo(bx - 8, y - bh * 0.6); ctx.lineTo(bx - 2, y - bh * 0.35); ctx.fill();
        ctx.fillStyle = '#ffb3d9'; ctx.beginPath(); ctx.arc(bx, y - bh, 2.5 * grow, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    },
  });
}

// A ring of frost spreading from a chime (Daisynth's level). Freezes the player if inside when it pulses.
function fxFrostRing(x, y, r, delay, dmg) {
  return addFx({
    life: delay + 0.35, struck: false, top: true,
    update() {
      if (this.struck || this.life > 0.35) return;
      this.struck = true; sfx('zap');
      const P = G.player;
      if (Math.hypot(P.x + P.w / 2 - x, P.y + P.h / 2 - y) < r) hurtPlayer(dmg, { freeze: 1.0 });
      for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; addParticles(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, '#dff4ff', 1, 60); }
    },
    draw(ctx) {
      const sx = x - Cam.x;
      ctx.save();
      if (!this.struck) {
        const k = 1 - (this.life - 0.35) / delay;
        ctx.strokeStyle = 'rgba(190,235,255,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.ellipse(sx, y, r, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]); ctx.fillStyle = 'rgba(170,225,255,0.18)';
        ctx.beginPath(); ctx.ellipse(sx, y, r * k, r * 0.5 * k, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = clamp(this.life / 0.35, 0, 1); ctx.fillStyle = 'rgba(220,245,255,0.55)'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(sx, y, r, r * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    },
  });
}

// Burning ground. Hostile patches hurt the player; friendly ones set demons alight.
function fxBurnPatch(x, y, dmg, hostile, life = 3, w = 34) {
  return addFx({
    life, max: life, tick: 0, ground: true,
    update(dt) {
      this.tick -= dt; if (this.tick > 0) return; this.tick = 0.25;
      const box = { x: x - w / 2, y: y - 16, w, h: 16 };
      if (hostile) { if (overlap(box, G.player)) hurtPlayer(dmg, { burn: 1.5 }); }
      else for (const e of G.enemies) if (!e.dead && overlap(box, e)) { e.burn = Math.max(e.burn || 0, 2); damageEnemy(e, dmg, 'orange', {}); }
    },
    draw(ctx) {
      const sx = x - Cam.x, a = Math.min(1, this.life / 0.6);
      ctx.save(); ctx.globalAlpha = a * 0.9;
      for (let i = 0; i < 4; i++) {
        const fx = sx - w / 2 + 4 + i * (w - 8) / 3, fh = 8 + Math.sin(G.time * 18 + i * 2 + x) * 5;
        ctx.fillStyle = i % 2 ? '#ffb02e' : '#ff5a1a';
        ctx.beginPath(); ctx.moveTo(fx - 5, y); ctx.lineTo(fx, y - fh - 4); ctx.lineTo(fx + 5, y); ctx.fill();
      }
      ctx.restore();
    },
  });
}

function fxBoulder(x, dmg) {
  const gy0 = findGroundY(G.level, x, 0);
  const gy = gy0 === null ? VH + 40 : gy0;
  return addFx({
    life: 6, y: -40, vy: 0, top: true,
    update(dt) {
      this.vy += 1300 * dt; this.y += this.vy * dt;
      if (this.y >= gy - 16) {
        const box = { x: x - 26, y: gy - 52, w: 52, h: 52 };
        if (overlap(box, G.player)) hurtPlayer(dmg, { burn: 1 });
        addParticles(x, gy - 4, '#ff8a2a', 16, 220); addParticles(x, gy - 4, '#5a4038', 10, 180);
        shake(4); sfx('boom'); this.life = 0;
      }
    },
    draw(ctx) {
      const sx = x - Cam.x;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(sx, gy - 2, 18 + this.y / 40, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.fillStyle = '#4a3029'; ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(sx, this.y, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7a2a'; ctx.fillRect(sx - 6, this.y - 2, 12, 3); ctx.restore();
    },
  });
}

function fxBeam(x1, y1, x2, y2, color, life = 0.35) {
  return addFx({
    life, max: life, top: true,
    draw(ctx) {
      ctx.save(); ctx.globalAlpha = this.life / this.max; ctx.strokeStyle = color; ctx.lineWidth = 4;
      ctx.shadowColor = color; ctx.shadowBlur = 12; ctx.beginPath();
      ctx.moveTo(x1 - Cam.x, y1); ctx.lineTo(x2 - Cam.x, y2); ctx.stroke(); ctx.restore();
    },
  });
}

function fxRing(x, y, color, r = 50, life = 0.4) {
  return addFx({
    life, max: life, top: true,
    draw(ctx) {
      const k = 1 - this.life / this.max;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x - Cam.x, y, r * (0.3 + k), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    },
  });
}

function fxEruption(box) {
  return addFx({
    life: 0.45, max: 0.45, top: true,
    draw(ctx) {
      const k = this.life / this.max;
      ctx.save(); ctx.globalAlpha = k; ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 20;
      for (let i = 0; i < 5; i++) {
        const cx = box.x + box.w * (i + 0.5) / 5 - Cam.x, h = box.h * (0.6 + 0.4 * Math.sin(i * 1.7 + G.time * 20)) * (1.2 - k * 0.4);
        ctx.fillStyle = i % 2 ? '#ffb02e' : '#ff4a12';
        ctx.beginPath(); ctx.moveTo(cx - 10, box.y + box.h); ctx.lineTo(cx, box.y + box.h - h); ctx.lineTo(cx + 10, box.y + box.h); ctx.fill();
      }
      ctx.restore();
    },
  });
}

// A long tentacle lash, drawn along a hit box.
function fxLash(box, color) {
  return addFx({
    life: 0.25, max: 0.25, top: true,
    draw(ctx) {
      ctx.save(); ctx.globalAlpha = this.life / this.max; ctx.strokeStyle = color; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.shadowColor = color; ctx.shadowBlur = 12; ctx.beginPath();
      const y = box.y + box.h / 2;
      for (let i = 0; i <= 10; i++) { const x = box.x + box.w * i / 10 - Cam.x, yy = y + Math.sin(i * 1.3 + G.time * 30) * 6; i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }
      ctx.stroke(); ctx.restore();
    },
  });
}
