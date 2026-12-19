'use strict';
// Level building. Each deity's level is generated from a fixed seed, so it is
// the same every time you play it. The layout comes from that deity's segment
// mix (deities.js `segs`) and its demon groups (`groups`).

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function pickWeighted(r, weights) {
  let total = 0;
  for (const k in weights) total += weights[k];
  let v = r() * total;
  for (const k in weights) { v -= weights[k]; if (v <= 0) return k; }
  return Object.keys(weights)[0];
}
function newLevel(id, w, h, theme) {
  return { id, w, h, grid: new Uint8Array(w * h), spawns: [], checkpoints: [], theme, locked: false, arenaX: 0 };
}
function fillCol(L, x, g, top) {
  for (let y = g; y < L.h; y++) setTile(L, x, y, y === g ? top : T.SOLID);
}

function buildLevel(id) {
  const d = DEITIES[id];
  const r = makeRng(hashStr('relic-' + id));
  const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const W = 400, H = 17; // twice the original length
  const L = newLevel(id, W, H, d.theme);
  L.dark = !!d.dark;
  const top = id === 'blue' ? T.ICE : T.SOLID;
  const bottomless = d.theme.hazard === 'none';
  const col = (x, g) => fillCol(L, x, g, top);
  const pit = x => { if (bottomless) return; setTile(L, x, H - 3, T.HAZ); setTile(L, x, H - 2, T.SOLID); setTile(L, x, H - 1, T.SOLID); };
  const plat = (x, y, n) => { for (let i = 0; i < n; i++) setTile(L, x + i, y, T.PLAT); };

  const arenaLen = 36, endX = W - arenaLen;
  let x = 0, g = 13;
  for (; x < 14; x++) col(x, g);
  L.start = { x: 4 * TILE, y: g * TILE };

  let combat = false, cp = 0;
  const CP_AT = [0.33, 0.66]; // two checkpoints along the way
  while (x < endX - 14) {
    if (combat) {
      // a flat stretch with a group of demons
      const len = ri(10, 14);
      for (let i = 0; i < len; i++) col(x + i, g);
      if (r() < 0.5) plat(x + ri(2, 5), g - 3, 4);
      const grp = d.groups[ri(0, d.groups.length - 1)];
      grp.forEach((type, i) => L.spawns.push({ type, x: (x + 3 + i * 3) * TILE, y: g * TILE }));
      if (cp < CP_AT.length && x > endX * CP_AT[cp]) { L.checkpoints.push({ x: (x + 1) * TILE, y: g * TILE }); cp++; }
      x += len;
    } else {
      const seg = pickWeighted(r, d.segs);
      if (seg === 'hill') {
        g = clamp(g + (r() < 0.5 ? -1 : 1) * ri(1, 2), 9, 14);
        const len = ri(4, 7);
        for (let i = 0; i < len; i++) col(x + i, g);
        x += len;
      } else if (seg === 'gap') {
        const len = ri(2, 4);
        for (let i = 0; i < len; i++) pit(x + i);
        x += len;
        g = clamp(g + ri(-1, 1), 10, 14);
        for (let i = 0; i < 4; i++) col(x + i, g);
        x += 4;
      } else if (seg === 'float') {
        const len = 9;
        for (let i = 0; i < len; i++) pit(x + i);
        plat(x + 3, g - 1, 3);
        x += len;
        for (let i = 0; i < 4; i++) col(x + i, g);
        x += 4;
      } else if (seg === 'bridge') {
        const len = ri(7, 9);
        for (let i = 0; i < len; i++) pit(x + i);
        for (let i = 1; i < len - 1; i++) if (i % 3 !== 0) setTile(L, x + i, g, T.PLAT);
        x += len;
        for (let i = 0; i < 3; i++) col(x + i, g);
        x += 3;
      } else if (seg === 'hazard') {
        const len = ri(8, 11);
        for (let i = 0; i < len; i++) col(x + i, g);
        const hs = x + ri(2, 4), hl = ri(2, 3);
        for (let i = 0; i < hl; i++) setTile(L, hs + i, g, T.HAZ);
        x += len;
      } else if (seg === 'stairs') {
        const up = g > 10 ? -1 : 1;
        for (let s = 0; s < 3; s++) { g = clamp(g + up, 9, 14); col(x, g); col(x + 1, g); x += 2; }
        for (let i = 0; i < 3; i++) col(x + i, g);
        x += 3;
      } else if (seg === 'pillar') {
        const len = 7, ph = ri(1, 2);
        for (let i = 0; i < len; i++) col(x + i, g);
        for (let k = 1; k <= ph; k++) { setTile(L, x + 3, g - k, T.SOLID); setTile(L, x + 4, g - k, T.SOLID); }
        x += len;
      }
    }
    combat = !combat;
  }
  while (x < endX) { col(x, g); x++; }

  // champion arena
  L.arenaX = endX * TILE; L.arenaG = g;
  for (; x < W; x++) col(x, g);
  plat(endX + 9, g - 3, 4); plat(endX + 23, g - 3, 4); // 3 tiles up: a normal jump (~117px) reaches 96px
  L.arenaCheckpoint = { x: (endX + 3) * TILE, y: g * TILE };
  L.champion = { x: (W - 12) * TILE, y: g * TILE };
  L.shrine = { x: (W - 5) * TILE, y: g * TILE };
  for (; cp < CP_AT.length; cp++) { // fallback if a checkpoint never landed on a combat stretch
    const cx = Math.floor(endX * CP_AT[cp]) * TILE, gy = findGroundY(L, cx + 16, 0);
    if (gy !== null) L.checkpoints.push({ x: cx, y: gy });
  }
  L.checkpoints.sort((a, b) => a.x - b.x);
  return L;
}

function buildKingArena() {
  const W = 34, H = 17, g = 13;
  const L = newLevel('king', W, H, KING_THEME);
  for (let x = 0; x < W; x++) fillCol(L, x, g, T.SOLID);
  for (let i = 0; i < 4; i++) { setTile(L, 6 + i, 10, T.PLAT); setTile(L, 24 + i, 10, T.PLAT); setTile(L, 15 + i, 7, T.PLAT); }
  L.start = { x: 3 * TILE, y: g * TILE };
  L.arenaX = 0; L.locked = true;
  L.arenaCheckpoint = L.start;
  L.kingSpawn = { x: (W - 9) * TILE, y: g * TILE };
  return L;
}
