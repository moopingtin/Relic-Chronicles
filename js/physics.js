'use strict';
// Shared constants, tile collision and the camera.

const TILE = 32, VW = 960, VH = 544, GRAV = 1800;
const T = { EMPTY: 0, SOLID: 1, PLAT: 2, HAZ: 3, ICE: 4 };

const isSolid = t => t === T.SOLID || t === T.ICE;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sign = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
const rand = (a, b) => a + Math.random() * (b - a);
const approach = (v, target, amt) => (v < target ? Math.min(v + amt, target) : Math.max(v - amt, target));

function tileAt(L, tx, ty) {
  if (tx < 0 || tx >= L.w) return T.SOLID;
  if (ty < 0 || ty >= L.h) return T.EMPTY;
  return L.grid[ty * L.w + tx];
}
function setTile(L, tx, ty, v) {
  if (tx >= 0 && tx < L.w && ty >= 0 && ty < L.h) L.grid[ty * L.w + tx] = v;
}
function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function circleRect(c, r) {
  const nx = clamp(c.x, r.x, r.x + r.w), ny = clamp(c.y, r.y, r.y + r.h);
  return (c.x - nx) ** 2 + (c.y - ny) ** 2 < c.r * c.r;
}

// Moves a body with gravity and tile collisions.
// Sets onGround, onIce, hitWall (-1/0/1) and inHazard.
function moveBody(b, dt, L) {
  if (!b.noGrav) { b.vy += GRAV * dt; if (b.vy > 1000) b.vy = 1000; }
  b.hitWall = 0; b.inHazard = false;
  if (b.noclip) { b.x += b.vx * dt; b.y += b.vy * dt; b.onGround = false; return; }

  b.x += b.vx * dt;
  const top = Math.floor(b.y / TILE), bot = Math.floor((b.y + b.h - 1) / TILE);
  if (b.vx > 0) {
    const tx = Math.floor((b.x + b.w - 0.001) / TILE);
    for (let ty = top; ty <= bot; ty++) {
      if (isSolid(tileAt(L, tx, ty))) { b.x = tx * TILE - b.w; b.vx = 0; b.hitWall = 1; break; }
    }
  } else if (b.vx < 0) {
    const tx = Math.floor(b.x / TILE);
    for (let ty = top; ty <= bot; ty++) {
      if (isSolid(tileAt(L, tx, ty))) { b.x = (tx + 1) * TILE; b.vx = 0; b.hitWall = -1; break; }
    }
  }

  const prevBottom = b.y + b.h;
  b.y += b.vy * dt;
  b.onGround = false; b.onIce = false;
  const l = Math.floor(b.x / TILE), r = Math.floor((b.x + b.w - 0.001) / TILE);
  if (b.vy >= 0) {
    const ty = Math.floor((b.y + b.h) / TILE);
    for (let tx = l; tx <= r; tx++) {
      const t = tileAt(L, tx, ty);
      if (isSolid(t) || (t === T.PLAT && prevBottom <= ty * TILE + 2 && !b.dropping)) {
        b.y = ty * TILE - b.h; b.vy = 0; b.onGround = true;
        if (t === T.ICE) b.onIce = true;
        break;
      }
    }
  } else {
    const ty = Math.floor(b.y / TILE);
    for (let tx = l; tx <= r; tx++) {
      if (isSolid(tileAt(L, tx, ty))) { b.y = (ty + 1) * TILE; b.vy = 0; break; }
    }
  }

  // hazards (lava, spikes, acid) are non-solid tiles you sink into
  const hx0 = Math.floor((b.x + 4) / TILE), hx1 = Math.floor((b.x + b.w - 4) / TILE);
  const hy0 = Math.floor((b.y + 4) / TILE), hy1 = Math.floor((b.y + b.h - 1) / TILE);
  for (let ty = hy0; ty <= hy1 && !b.inHazard; ty++)
    for (let tx = hx0; tx <= hx1; tx++) if (tileAt(L, tx, ty) === T.HAZ) { b.inHazard = true; break; }
}

// Is there safe floor just ahead of this body's feet?
function groundAhead(b, dir, L) {
  const fx = dir > 0 ? b.x + b.w + 6 : b.x - 6;
  const t = tileAt(L, Math.floor(fx / TILE), Math.floor((b.y + b.h + 4) / TILE));
  return isSolid(t) || t === T.PLAT;
}
function wallAhead(b, dir, L) {
  const tx = Math.floor((dir > 0 ? b.x + b.w + 2 : b.x - 2) / TILE);
  const top = Math.floor(b.y / TILE), bot = Math.floor((b.y + b.h - 2) / TILE);
  for (let ty = top; ty <= bot; ty++) if (isSolid(tileAt(L, tx, ty))) return true;
  return false;
}
// First floor surface at x, scanning down from fromY. Null over pits or hazards.
function findGroundY(L, px, fromY = 0) {
  const tx = Math.floor(px / TILE);
  if (tx < 0 || tx >= L.w) return null;
  for (let ty = Math.max(0, Math.floor(fromY / TILE)); ty < L.h; ty++) {
    const t = tileAt(L, tx, ty);
    if (t === T.HAZ) return null;
    if (isSolid(t) || t === T.PLAT) return ty * TILE;
  }
  return null;
}

const Cam = { x: 0, minX: 0, shake: 0, sx: 0, sy: 0 };
function updateCamera(dt, P, L) {
  const target = P.x + P.w / 2 - VW / 2 + P.face * 70;
  Cam.x += (target - Cam.x) * Math.min(1, dt * 5);
  Cam.x = clamp(Cam.x, Cam.minX, Math.max(Cam.minX, L.w * TILE - VW));
  if (Cam.shake > 0) {
    Cam.sx = rand(-1, 1) * Cam.shake; Cam.sy = rand(-1, 1) * Cam.shake;
    Cam.shake = Math.max(0, Cam.shake - dt * 30);
  } else { Cam.sx = 0; Cam.sy = 0; }
}
function snapCamera(P, L) {
  Cam.x = clamp(P.x + P.w / 2 - VW / 2, Cam.minX, Math.max(Cam.minX, L.w * TILE - VW));
}
