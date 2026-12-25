// Tidebound Archipelago — all of the painting.
//
// Everything on screen is procedural Canvas 2D: gradient sea with drifting
// wave arcs, six islands each painted in its own idiom (lava cone, snow
// peaks, bamboo grove, dunes, glowing mushrooms, a working port), a brig
// with billowing sails and a foam wake, sweeping lighthouse beams, a
// swirling storm ring, clouds with shadows, gulls, rain, and a full HUD —
// quest bar, minimap with a pulsing objective, compass, edge-of-screen
// direction arrow, toasts and the settlement rating card.
//
// The camera looks at a sea far larger than the screen and follows the
// brig; a slow day/night cycle re-lights the whole chart, so lighthouse
// beams and star shells blaze after dark exactly when you need them.

import { WORLD, ISLANDS, REEFS, BUOYS, scatter, rng } from './world.js';
import { joy } from './input.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(c1, c2, t) {
  const a = hexRgb(c1), b = hexRgb(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}
function rgba(hex, alpha) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

// Decoration layouts are computed once per island from its seed.
const decorCache = new Map();
function decor(island) {
  if (!decorCache.has(island.id)) {
    decorCache.set(island.id, {
      main: scatter(island, 46),
      small: scatter(island, 60, 0.85),
    });
  }
  return decorCache.get(island.id);
}

// Island shoreline: an ellipse wobbled by three harmonics of the seed, so
// no two coasts share a silhouette.
function islandPath(ctx, island, scale = 1) {
  const rand = rng(island.seed * 17);
  const h = [rand() * TAU, rand() * TAU, rand() * TAU];
  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * TAU;
    const wob = 1 + 0.055 * Math.sin(a * 3 + h[0]) + 0.04 * Math.sin(a * 5 + h[1]) + 0.025 * Math.sin(a * 8 + h[2]);
    const x = island.x + Math.cos(a) * island.rx * scale * wob;
    const y = island.y + Math.sin(a) * island.ry * scale * wob;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function tree(ctx, x, y, s, dark, light) {
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(x - 2.2 * s, y - 4 * s, 4.4 * s, 12 * s);
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(x, y - 14 * s, 13 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath(); ctx.arc(x - 6 * s, y - 20 * s, 9 * s, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 7 * s, y - 18 * s, 8 * s, 0, TAU); ctx.fill();
}
function pine(ctx, x, y, s) {
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(x - 2 * s, y - 2 * s, 4 * s, 8 * s);
  ctx.fillStyle = '#1f5c46';
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 4) * s, yy = y - (6 + i * 11) * s;
    ctx.beginPath();
    ctx.moveTo(x - w, yy); ctx.lineTo(x + w, yy); ctx.lineTo(x, yy - 16 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(x, y - 40 * s, 3.4 * s, 0, TAU); ctx.fill();
}
function house(ctx, x, y, s, roof) {
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath(); ctx.ellipse(x + 3 * s, y + 10 * s, 17 * s, 6 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff6e3';
  ctx.fillRect(x - 14 * s, y - 12 * s, 28 * s, 22 * s);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - 17 * s, y - 11 * s); ctx.lineTo(x + 17 * s, y - 11 * s); ctx.lineTo(x, y - 27 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a4a26';
  ctx.fillRect(x - 4 * s, y - 2 * s, 8 * s, 12 * s);
  ctx.fillStyle = '#ffd873';
  ctx.fillRect(x - 11 * s, y - 7 * s, 6 * s, 6 * s);
  ctx.fillRect(x + 6 * s, y - 7 * s, 6 * s, 6 * s);
}

function drawIsland(ctx, island, st, now) {
  // Shallow-water halo, then beach, then land.
  islandPath(ctx, island, 1.16);
  ctx.fillStyle = rgba('#7fe3d0', 0.35 - st.night * 0.18);
  ctx.fill();
  islandPath(ctx, island, 1.05);
  ctx.fillStyle = rgba('#bdf3e2', 0.5 - st.night * 0.25);
  ctx.fill();
  islandPath(ctx, island, 1);
  ctx.fillStyle = island.sand;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 3;
  ctx.stroke();
  islandPath(ctx, island, 0.86);
  const g = ctx.createRadialGradient(
    island.x - island.rx * 0.3, island.y - island.ry * 0.4, 40,
    island.x, island.y, island.rx);
  g.addColorStop(0, island.land);
  g.addColorStop(1, island.landDark);
  ctx.fillStyle = g;
  ctx.fill();

  const d = decor(island);
  ctx.save();
  islandPath(ctx, island, 0.9);
  ctx.clip();

  if (island.kind === 'volcano') {
    // The cone: layered slopes, a lava heart, rivers of fire, smoke.
    const cx = island.x, cy = island.y - 10;
    ctx.fillStyle = '#96755a';
    ctx.beginPath();
    ctx.moveTo(cx - 215, cy + 135); ctx.lineTo(cx - 42, cy - 178);
    ctx.lineTo(cx + 42, cy - 178); ctx.lineTo(cx + 220, cy + 135);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b08a68';
    ctx.beginPath();
    ctx.moveTo(cx - 215, cy + 135); ctx.lineTo(cx - 42, cy - 178);
    ctx.lineTo(cx - 6, cy - 178); ctx.lineTo(cx - 34, cy + 135);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(cx - 120 + i * 58, cy + 96 - (i % 2) * 26, 44, 13, 0, 0, TAU);
      ctx.fill();
    }
    // Radial ridges down the cone so the slopes read as a mountain.
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const f = i / 8 - 0.5;
      ctx.strokeStyle = i % 2 ? 'rgba(60,36,20,.18)' : 'rgba(255,230,200,.20)';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(cx + f * 56, cy - 168);
      ctx.quadraticCurveTo(cx + f * 250, cy - 30, cx + f * 400, cy + 128);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath(); ctx.ellipse(cx, cy - 182, 44, 15, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.ellipse(cx, cy - 184, 26, 9, 0, 0, TAU); ctx.fill();
    for (const [width, colour] of [[10, '#ff8c3a'], [4, '#ffc53d']]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width; ctx.lineCap = 'round';
      for (const off of [-64, 6, 78]) {
        ctx.beginPath();
        ctx.moveTo(cx + off * 0.3, cy - 166);
        ctx.bezierCurveTo(
          cx + off * 1.15, cy - 110,
          cx + off * 0.35, cy - 52,
          cx + off * 1.05, cy + 26);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 6; i++) {
      const p = ((now * 0.05 + i / 6) % 1);
      ctx.fillStyle = `rgba(240,240,245,${0.5 * (1 - p)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.sin(p * 5 + i) * 22 + p * 90, cy - 205 - p * 130, 16 + p * 42, 0, TAU);
      ctx.fill();
    }
    for (const p of d.small.slice(0, 16)) {
      if (Math.abs(p.x - cx) < 190 && p.y < cy + 120) continue; // keep the cone clean
      ctx.fillStyle = p.v > 0.5 ? '#4a382c' : '#6b5340';
      ctx.beginPath(); ctx.arc(p.x, p.y, 7 * p.s, 0, TAU); ctx.fill();
    }
  } else if (island.kind === 'snow') {
    for (const [ox, oy, s] of [[-120, 30, 1.15], [30, -30, 1.45], [150, 45, 0.95]]) {
      const cx = island.x + ox, cy = island.y + oy;
      ctx.fillStyle = '#cfe6f5';
      ctx.beginPath();
      ctx.moveTo(cx - 130 * s, cy + 95 * s); ctx.lineTo(cx, cy - 130 * s); ctx.lineTo(cx + 130 * s, cy + 95 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - 130 * s, cy + 95 * s); ctx.lineTo(cx, cy - 130 * s); ctx.lineTo(cx - 18 * s, cy + 95 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eaf7ff';
      ctx.beginPath();
      ctx.moveTo(cx - 34 * s, cy - 78 * s); ctx.lineTo(cx, cy - 130 * s); ctx.lineTo(cx + 34 * s, cy - 78 * s);
      ctx.lineTo(cx + 12 * s, cy - 92 * s); ctx.lineTo(cx, cy - 76 * s); ctx.lineTo(cx - 14 * s, cy - 94 * s);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(160,215,245,.8)';
    ctx.beginPath(); ctx.ellipse(island.x - 40, island.y + 120, 110, 34, 0, 0, TAU); ctx.fill();
    for (const p of d.main) if (p.v > 0.25) pine(ctx, p.x, p.y + 60, p.s * 0.95);
  } else if (island.kind === 'bamboo') {
    ctx.fillStyle = '#3fae8a';
    ctx.beginPath(); ctx.ellipse(island.x, island.y + 30, 120, 52, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath(); ctx.ellipse(island.x - 34, island.y + 18, 52, 16, -0.2, 0, TAU); ctx.fill();
    for (const p of d.main) {
      const sway = Math.sin(now * 1.3 + p.a * 4) * 3;
      for (let i = -1; i <= 1; i++) {
        const bx = p.x + i * 9 * p.s;
        ctx.strokeStyle = i === 0 ? '#2e9e57' : '#43b96b';
        ctx.lineWidth = 4.5 * p.s; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, p.y);
        ctx.quadraticCurveTo(bx + sway * 0.4, p.y - 34 * p.s, bx + sway, p.y - 62 * p.s);
        ctx.stroke();
        ctx.fillStyle = '#57cc7d';
        for (let j = 0; j < 3; j++) {
          ctx.beginPath();
          ctx.ellipse(bx + sway + (j - 1) * 12 * p.s, p.y - (52 + j * 7) * p.s,
            13 * p.s, 4.5 * p.s, (j - 1) * 0.55, 0, TAU);
          ctx.fill();
        }
      }
    }
    // A little red torii-style gate on the south shore.
    const gx = island.x + 150, gy = island.y + 120;
    ctx.fillStyle = '#d63c2f';
    ctx.fillRect(gx - 34, gy - 58, 68, 9);
    ctx.fillRect(gx - 26, gy - 38, 52, 7);
    ctx.fillRect(gx - 26, gy - 58, 8, 58);
    ctx.fillRect(gx + 18, gy - 58, 8, 58);
  } else if (island.kind === 'desert') {
    ctx.strokeStyle = 'rgba(255,240,200,.75)';
    ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (const p of d.small.slice(0, 20)) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 46 * p.s, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
    }
    // Half-buried temple gate.
    const tx = island.x - 30, ty = island.y - 20;
    ctx.fillStyle = '#c9a15e';
    ctx.fillRect(tx - 78, ty - 96, 34, 130);
    ctx.fillRect(tx + 44, ty - 96, 34, 130);
    ctx.fillRect(tx - 92, ty - 122, 184, 34);
    ctx.fillStyle = '#a87f42';
    ctx.fillRect(tx - 92, ty - 122, 184, 10);
    ctx.fillStyle = '#8a6530';
    for (let i = 0; i < 5; i++) ctx.fillRect(tx - 72 + i * 34, ty - 112, 16, 14);
    ctx.fillStyle = '#ffd873';
    ctx.beginPath(); ctx.arc(tx, ty - 105, 11, 0, TAU); ctx.fill();
    for (const p of d.main) {
      if (p.v < 0.45) continue;
      // Cactus with arms.
      ctx.strokeStyle = '#2f8f57'; ctx.lineWidth = 9 * p.s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 40 * p.s); ctx.stroke();
      ctx.lineWidth = 6.5 * p.s;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 24 * p.s); ctx.lineTo(p.x - 15 * p.s, p.y - 24 * p.s);
      ctx.lineTo(p.x - 15 * p.s, p.y - 38 * p.s);
      ctx.moveTo(p.x, p.y - 30 * p.s); ctx.lineTo(p.x + 15 * p.s, p.y - 30 * p.s);
      ctx.lineTo(p.x + 15 * p.s, p.y - 46 * p.s);
      ctx.stroke();
      ctx.fillStyle = '#ff7d9c';
      ctx.beginPath(); ctx.arc(p.x, p.y - 44 * p.s, 4.5 * p.s, 0, TAU); ctx.fill();
    }
    for (const p of d.small.slice(20, 34)) {
      ctx.fillStyle = '#8a8f7a';
      ctx.beginPath(); ctx.arc(p.x, p.y, 8 * p.s, 0, TAU); ctx.fill();
    }
  } else if (island.kind === 'mushroom') {
    for (const p of d.main) {
      const glow = 0.35 + st.night * 0.65;
      ctx.fillStyle = '#efe6ff';
      ctx.fillRect(p.x - 5 * p.s, p.y - 26 * p.s, 10 * p.s, 27 * p.s);
      const capR = 24 * p.s;
      const cap = ctx.createRadialGradient(p.x, p.y - 34 * p.s, 2, p.x, p.y - 30 * p.s, capR);
      cap.addColorStop(0, p.v > 0.5 ? '#c084fc' : '#f472b6');
      cap.addColorStop(1, p.v > 0.5 ? '#7c3aed' : '#be185d');
      ctx.fillStyle = cap;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 28 * p.s, capR, capR * 0.62, 0, Math.PI, TAU);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.75 * glow})`;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(p.a + i * 1.7) * capR * 0.55,
          p.y - 34 * p.s + Math.sin(p.a + i * 2.3) * 6 * p.s, 3.2 * p.s, 0, TAU);
        ctx.fill();
      }
      if (st.night > 0.25) {
        ctx.fillStyle = `rgba(216,180,254,${0.16 * st.night})`;
        ctx.beginPath(); ctx.arc(p.x, p.y - 30 * p.s, capR * 1.7, 0, TAU); ctx.fill();
      }
    }
    for (const p of d.small.slice(0, 30)) {
      ctx.fillStyle = `rgba(240,171,252,${0.4 + st.night * 0.6})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3 * p.s, 0, TAU); ctx.fill();
    }
  } else if (island.kind === 'port') {
    for (const p of d.small.slice(0, 30)) {
      ctx.fillStyle = p.v > 0.5 ? '#69b84a' : '#8ed45f';
      ctx.beginPath(); ctx.arc(p.x, p.y, 10 * p.s, 0, TAU); ctx.fill();
    }
    const roofs = ['#d63c2f', '#e86a2f', '#b8324a', '#e8a13a'];
    d.main.forEach((p, i) => {
      if (p.v < 0.3) tree(ctx, p.x, p.y, p.s, '#2f7d3d', '#57b84e');
      else house(ctx, p.x, p.y, p.s * 1.05, roofs[i % roofs.length]);
    });
    // Harbour bell tower.
    const bx = island.x - 40, by = island.y - 60;
    ctx.fillStyle = '#fff6e3';
    ctx.fillRect(bx - 17, by - 92, 34, 96);
    ctx.fillStyle = '#d63c2f';
    ctx.beginPath();
    ctx.moveTo(bx - 24, by - 90); ctx.lineTo(bx + 24, by - 90); ctx.lineTo(bx, by - 128);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3a1e';
    ctx.beginPath(); ctx.arc(bx, by - 66, 11, Math.PI, TAU); ctx.fillRect(bx - 11, by - 66, 22, 14); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(bx, by - 56, 7, 0, TAU); ctx.fill();
    // Crane over the quay.
    const cx = island.x + 190, cy = island.y + 96;
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 92); ctx.lineTo(cx + 84, cy - 118); ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx + 74, cy - 114); ctx.lineTo(cx + 74, cy - 58); ctx.stroke();
    ctx.fillStyle = '#b07a3f';
    ctx.fillRect(cx + 58, cy - 58, 32, 26);
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 3;
    ctx.strokeRect(cx + 58, cy - 58, 32, 26);
  }
  ctx.restore();

  // Docks reach into the water at Port Haven (drawn unclipped).
  if (island.kind === 'port') {
    ctx.fillStyle = '#9a6a3d';
    for (const [ox, oy, ang] of [[250, 120, 0.5], [290, 40, 0.15], [210, 190, 0.85]]) {
      ctx.save();
      ctx.translate(island.x + ox, island.y + oy);
      ctx.rotate(ang);
      ctx.fillRect(0, -9, 130, 18);
      ctx.fillStyle = '#7a4a26';
      for (let i = 0; i < 7; i++) ctx.fillRect(6 + i * 18, -9, 3, 18);
      ctx.restore();
      ctx.fillStyle = '#9a6a3d';
    }
  }

  // Name plate, like a chart label, when the island is on screen.
  ctx.font = '600 21px Georgia, serif';
  ctx.textAlign = 'center';
  const labelY = island.y + island.ry + 34;
  const labelX = island.x - island.rx * 0.42;
  ctx.fillStyle = 'rgba(4,42,64,.55)';
  const w = ctx.measureText(island.name).width + 26;
  roundRect(ctx, labelX - w / 2, labelY - 22, w, 30, 15);
  ctx.fill();
  ctx.fillStyle = '#eaf7ff';
  ctx.fillText(island.name, labelX, labelY);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLighthouse(ctx, lh, st, now) {
  const { x, y } = lh;
  // Rocky plinth.
  ctx.fillStyle = '#6e6259';
  ctx.beginPath(); ctx.ellipse(x, y + 8, 40, 15, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a7c6e';
  ctx.beginPath(); ctx.ellipse(x - 8, y + 3, 30, 12, 0, 0, TAU); ctx.fill();

  if (lh.lit) {
    // Sweeping twin beams; stronger at night, always visible by day.
    const ang = now * 0.55 + lh.phase;
    const strength = 0.16 + st.night * 0.5;
    for (const dir of [ang, ang + Math.PI]) {
      const grad = ctx.createRadialGradient(x, y - 108, 6, x, y - 108, 430);
      grad.addColorStop(0, `rgba(255,240,170,${strength})`);
      grad.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y - 108);
      ctx.arc(x, y - 108, 430, dir - 0.11, dir + 0.11);
      ctx.closePath(); ctx.fill();
    }
    // The pillar of light in the first seconds after lighting.
    const since = now - lh.litAt;
    if (since < 3.2) {
      const a = (1 - since / 3.2) * 0.75;
      const grad = ctx.createLinearGradient(x, y - 108, x, y - 620);
      grad.addColorStop(0, `rgba(255,246,190,${a})`);
      grad.addColorStop(1, 'rgba(255,246,190,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x - 15, y - 108); ctx.lineTo(x + 15, y - 108);
      ctx.lineTo(x + 52, y - 620); ctx.lineTo(x - 52, y - 620);
      ctx.closePath(); ctx.fill();
    }
  }

  // Striped tower, slightly tapered, with a gallery and lamp room.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 21, y + 6); ctx.lineTo(x - 13, y - 92);
  ctx.lineTo(x + 13, y - 92); ctx.lineTo(x + 21, y + 6);
  ctx.closePath(); ctx.clip();
  const stripes = ['#f8f4ea', '#d63c2f', '#f8f4ea', '#d63c2f', '#f8f4ea'];
  stripes.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(x - 22, y + 6 - (i + 1) * 20, 44, 20);
  });
  ctx.fillStyle = 'rgba(0,0,0,.14)';
  ctx.fillRect(x + 4, y - 94, 18, 100);
  ctx.restore();
  ctx.fillStyle = '#33414e';
  ctx.fillRect(x - 19, y - 100, 38, 9);           // gallery
  ctx.fillRect(x - 12, y - 122, 24, 22);          // lamp room frame
  const lampGlow = lh.lit ? 1 : 0.25;
  ctx.fillStyle = lh.lit ? '#ffe98a' : '#9fb4c0';
  ctx.fillRect(x - 8, y - 118, 16, 15);
  if (lh.lit) {
    const halo = ctx.createRadialGradient(x, y - 110, 2, x, y - 110, 74);
    halo.addColorStop(0, `rgba(255,240,170,${0.85 * lampGlow})`);
    halo.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y - 110, 74, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#b8322a';
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 122); ctx.lineTo(x + 16, y - 122); ctx.lineTo(x, y - 146);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3a1e';
  ctx.fillRect(x - 6, y - 18, 12, 24);            // door
  ctx.fillStyle = '#ffd873';
  ctx.fillRect(x - 4, y - 58, 8, 10);             // window
}

function drawShip(ctx, st, now) {
  const s = st.ship;
  // Wake: a fading foam ribbon of past positions.
  if (st.wake.length > 1) {
    for (let i = 1; i < st.wake.length; i++) {
      const p = st.wake[i], q = st.wake[i - 1];
      const f = i / st.wake.length;
      ctx.strokeStyle = `rgba(235,250,255,${0.34 * f})`;
      ctx.lineWidth = 2 + 11 * f;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(s.x, s.y);
  const bob = Math.sin(now * 2.1) * 2.2;
  ctx.translate(0, bob);
  ctx.rotate(s.heading);
  ctx.scale(1.16, 1.16);
  const shake = s.shake > 0 ? Math.sin(now * 55) * s.shake * 4 : 0;
  ctx.translate(0, shake);

  // Soft shadow / reflection.
  ctx.fillStyle = 'rgba(3,40,60,.30)';
  ctx.beginPath(); ctx.ellipse(4, 16, 74, 24, 0, 0, TAU); ctx.fill();

  // Hull: a curved brig, bow to +x.
  const hull = ctx.createLinearGradient(0, -26, 0, 28);
  hull.addColorStop(0, '#a9713f');
  hull.addColorStop(0.55, '#7c4f27');
  hull.addColorStop(1, '#5a3717');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-64, -17);
  ctx.quadraticCurveTo(20, -30, 78, -4);
  ctx.quadraticCurveTo(84, 0, 78, 5);
  ctx.quadraticCurveTo(20, 30, -64, 17);
  ctx.quadraticCurveTo(-74, 0, -64, -17);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3f2712'; ctx.lineWidth = 3; ctx.stroke();
  // Painted stripe + portholes.
  ctx.strokeStyle = '#e8b13a'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-60, -12); ctx.quadraticCurveTo(20, -24, 70, -3);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(-42 + i * 22, 8, 3.6, 0, TAU); ctx.fill();
  }
  // Deck and cabin.
  ctx.fillStyle = '#d9b078';
  ctx.beginPath(); ctx.ellipse(2, 0, 58, 17, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a5a30';
  roundRect(ctx, -52, -13, 34, 26, 5); ctx.fill();
  ctx.fillStyle = '#6e4522';
  roundRect(ctx, -52, -13, 34, 9, 5); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(-46, -4, 7, 7); ctx.fillRect(-34, -4, 7, 7);
  // Barrels and crates on deck.
  ctx.fillStyle = '#a9713f';
  ctx.beginPath(); ctx.arc(34, 9, 7, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(46, 4, 6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b07a3f';
  ctx.fillRect(24, -14, 13, 13);

  // Masts.
  ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(6, -118); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-38, 0); ctx.lineTo(-38, -88); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(70, -2); ctx.lineTo(102, -34); ctx.stroke(); // bowsprit

  // Sails billow with speed; the canvas breathes.
  const billow = 10 + Math.min(26, s.speed * 0.09) + Math.sin(now * 2.6) * 3;
  const sail = (x0, y0, x1, y1, belly, tint) => {
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + belly, (y0 + y1) / 2, x1, y1);
    ctx.quadraticCurveTo((x0 + x1) / 2 + belly * 0.25, (y0 + y1) / 2 + 6, x0, y0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(150,120,80,.55)'; ctx.lineWidth = 2; ctx.stroke();
  };
  // Main sail with a painted sun.
  sail(8, -114, 8, -26, billow + 30, '#fff8e8');
  ctx.fillStyle = '#f2a93b';
  ctx.beginPath(); ctx.arc(30, -70, 15, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#f2a93b'; ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + now * 0.15;
    ctx.beginPath();
    ctx.moveTo(30 + Math.cos(a) * 19, -70 + Math.sin(a) * 19);
    ctx.lineTo(30 + Math.cos(a) * 26, -70 + Math.sin(a) * 26);
    ctx.stroke();
  }
  // Fore sail and jib.
  sail(-36, -84, -36, -22, billow + 16, '#fdf1d8');
  sail(10, -112, 98, -36, billow * 0.7, 'rgba(255,250,238,.95)');
  // Rigging.
  ctx.strokeStyle = 'rgba(70,50,30,.6)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(6, -116); ctx.lineTo(-62, -8);
  ctx.moveTo(6, -116); ctx.lineTo(100, -34);
  ctx.moveTo(-38, -86); ctx.lineTo(6, -30);
  ctx.stroke();
  // Pennant flag, waving.
  const wave = Math.sin(now * 7) * 5;
  ctx.fillStyle = '#d63c2f';
  ctx.beginPath();
  ctx.moveTo(6, -118);
  ctx.quadraticCurveTo(-16, -122 + wave, -34, -114 + wave * 1.6);
  ctx.quadraticCurveTo(-16, -108 + wave, 6, -106);
  ctx.closePath(); ctx.fill();
  // Stern lantern — the brig's own little lighthouse at night.
  ctx.fillStyle = '#ffd873';
  ctx.beginPath(); ctx.arc(-66, -14, 5, 0, TAU); ctx.fill();
  if (st.night > 0.15) {
    const halo = ctx.createRadialGradient(-66, -14, 2, -66, -14, 66);
    halo.addColorStop(0, `rgba(255,216,115,${0.55 * st.night})`);
    halo.addColorStop(1, 'rgba(255,216,115,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(-66, -14, 66, 0, TAU); ctx.fill();
  }
  // Bow foam when under way.
  if (s.speed > 40) {
    ctx.fillStyle = 'rgba(240,252,255,.8)';
    for (let i = 0; i < 5; i++) {
      const f = ((now * 2 + i / 5) % 1);
      ctx.beginPath();
      ctx.arc(76 - f * 34, (i % 2 ? 1 : -1) * (6 + f * 16), 3 + f * 6, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSea(ctx, view, st, now) {
  const { cam } = st;
  const vw = view.w / cam.zoom, vh = view.h / cam.zoom;
  const x0 = cam.x - vw / 2, y0 = cam.y - vh / 2;
  // Base gradient: tropical teal by day, deep indigo by night, with a
  // warm band when the sun is low.
  const dayTop = '#1b9aaa', dayBot = '#0b6e8c';
  const nightTop = '#0a2e52', nightBot = '#061e38';
  const g = ctx.createLinearGradient(0, y0, 0, y0 + vh);
  g.addColorStop(0, mix(dayTop, nightTop, st.night));
  g.addColorStop(1, mix(dayBot, nightBot, st.night));
  ctx.fillStyle = g;
  ctx.fillRect(x0 - 4, y0 - 4, vw + 8, vh + 8);
  if (st.dusk > 0.03) {
    const dg = ctx.createLinearGradient(x0, y0, x0 + vw, y0 + vh);
    dg.addColorStop(0, `rgba(255,150,80,${0.20 * st.dusk})`);
    dg.addColorStop(0.55, `rgba(255,110,140,${0.10 * st.dusk})`);
    dg.addColorStop(1, 'rgba(255,110,140,0)');
    ctx.fillStyle = dg;
    ctx.fillRect(x0, y0, vw, vh);
  }
  // Sun glitter / moon path: a soft column of light.
  const sunX = cam.x + Math.cos(st.clock * TAU - Math.PI / 2) * vw * 0.32;
  const glow = ctx.createRadialGradient(sunX, y0 + vh * 0.3, 10, sunX, y0 + vh * 0.3, vw * 0.55);
  glow.addColorStop(0, st.night > 0.5
    ? `rgba(200,225,255,${0.13 * st.night})`
    : `rgba(255,244,190,${0.20 * (1 - st.night)})`);
  glow.addColorStop(1, 'rgba(255,244,190,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x0, y0, vw, vh);

  // Chart grid, faint, like a navigator's plotting sheet.
  ctx.strokeStyle = `rgba(255,255,255,${0.05 + 0.02 * (1 - st.night)})`;
  ctx.lineWidth = 1.5;
  const step = 400;
  ctx.beginPath();
  for (let gx = Math.floor(x0 / step) * step; gx < x0 + vw; gx += step) {
    ctx.moveTo(gx, y0); ctx.lineTo(gx, y0 + vh);
  }
  for (let gy = Math.floor(y0 / step) * step; gy < y0 + vh; gy += step) {
    ctx.moveTo(x0, gy); ctx.lineTo(x0 + vw, gy);
  }
  ctx.stroke();

  // Wave arcs on a jittered lattice, drifting with time. Deterministic
  // per cell so the sea does not shimmer randomly between frames.
  ctx.lineCap = 'round';
  const cell = 150;
  const cx0 = Math.floor(x0 / cell), cy0 = Math.floor(y0 / cell);
  const cx1 = Math.ceil((x0 + vw) / cell), cy1 = Math.ceil((y0 + vh) / cell);
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cy = cy0; cy <= cy1; cy++) {
      const rand = rng(cx * 73856093 ^ cy * 19349663);
      const jx = rand() * cell, jy = rand() * cell, ph = rand() * TAU;
      const wx = cx * cell + jx + Math.sin(now * 0.7 + ph) * 9;
      const wy = cy * cell + jy + Math.cos(now * 0.55 + ph) * 6;
      const a = 0.10 + 0.13 * (0.5 + 0.5 * Math.sin(now * 1.4 + ph));
      ctx.strokeStyle = `rgba(230,250,255,${a * (1 - st.night * 0.45)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(wx, wy, 17 + rand() * 13, Math.PI * 1.12, Math.PI * 1.62);
      ctx.stroke();
      if (rand() > 0.55) {
        ctx.beginPath();
        ctx.arc(wx + 34, wy + 22, 11, Math.PI * 1.15, Math.PI * 1.6);
        ctx.stroke();
      }
    }
  }
  // Edge of the chart: a soft vignette wall of mist beyond the bounds.
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 18]);
  ctx.strokeRect(30, 30, WORLD.w - 60, WORLD.h - 60);
  ctx.setLineDash([]);
}

function drawShell(ctx, shell, st, now) {
  if (shell.taken) return;
  const pulse = 0.5 + 0.5 * Math.sin(now * 3 + shell.phase);
  const bobY = Math.sin(now * 2 + shell.phase) * 4;
  const glowR = 34 + pulse * 16 + st.night * 30;
  const halo = ctx.createRadialGradient(shell.x, shell.y + bobY, 2, shell.x, shell.y + bobY, glowR);
  halo.addColorStop(0, `rgba(255,224,130,${0.55 + st.night * 0.4})`);
  halo.addColorStop(1, 'rgba(255,224,130,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(shell.x, shell.y + bobY, glowR, 0, TAU); ctx.fill();
  // Five-pointed star shell.
  ctx.save();
  ctx.translate(shell.x, shell.y + bobY);
  ctx.rotate(Math.sin(now * 1.4 + shell.phase) * 0.25);
  ctx.fillStyle = '#ffd94d';
  ctx.strokeStyle = '#e8a13a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 17 : 7.5;
    const a = (i / 10) * TAU - Math.PI / 2;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill();
  ctx.restore();
  // Sparkles rising off it.
  ctx.fillStyle = `rgba(255,240,180,${0.5 + st.night * 0.5})`;
  for (let i = 0; i < 3; i++) {
    const f = ((now * 0.5 + shell.phase + i / 3) % 1);
    ctx.beginPath();
    ctx.arc(shell.x + Math.sin(f * 9 + i) * 13, shell.y - f * 44, 2.6 * (1 - f) + 0.8, 0, TAU);
    ctx.fill();
  }
}

function drawReef(ctx, reef, now) {
  ctx.strokeStyle = 'rgba(240,252,255,.65)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(reef.x, reef.y + 6, reef.r + 12 + Math.sin(now * 2 + reef.seed) * 3, (reef.r + 12) * 0.55, 0, 0, TAU);
  ctx.stroke();
  const rand = rng(reef.seed * 31);
  for (let i = 0; i < 6; i++) {
    const a = rand() * TAU, d = rand() * reef.r * 0.62;
    const rx = reef.x + Math.cos(a) * d, ry = reef.y + Math.sin(a) * d * 0.6;
    const s = (0.45 + rand() * 0.6) * reef.r;
    ctx.fillStyle = i % 2 ? '#4b423c' : '#5f534a';
    ctx.beginPath();
    ctx.moveTo(rx - s * 0.6, ry + s * 0.3);
    ctx.lineTo(rx - s * 0.15, ry - s * 0.75);
    ctx.lineTo(rx + s * 0.35, ry - s * 0.4);
    ctx.lineTo(rx + s * 0.62, ry + s * 0.32);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath(); ctx.arc(rx - s * 0.12, ry - s * 0.68, s * 0.13, 0, TAU); ctx.fill();
  }
}

function drawBuoy(ctx, buoy, now) {
  const bobY = Math.sin(now * 2.2 + buoy.phase) * 4;
  const tilt = Math.sin(now * 1.8 + buoy.phase) * 0.16;
  ctx.strokeStyle = 'rgba(240,252,255,.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(buoy.x, buoy.y + 9, 17, 6.5, 0, 0, TAU); ctx.stroke();
  ctx.save();
  ctx.translate(buoy.x, buoy.y + bobY);
  ctx.rotate(tilt);
  ctx.fillStyle = '#d63c2f';
  ctx.beginPath();
  ctx.moveTo(-11, 8); ctx.lineTo(11, 8); ctx.lineTo(6, -9); ctx.lineTo(-6, -9);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff6e3';
  ctx.fillRect(-8.5, -2, 17, 5);
  ctx.fillStyle = '#33414e';
  ctx.fillRect(-2, -20, 4, 12);
  ctx.fillStyle = '#ffd873';
  ctx.beginPath(); ctx.arc(0, -23, 4.5, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawStorm(ctx, st, now) {
  const storm = st.storm;
  if (!storm || !storm.active) return;
  const { x, y, r } = storm;
  // Dark water inside the ring.
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.25);
  g.addColorStop(0, 'rgba(24,34,64,.34)');
  g.addColorStop(0.78, 'rgba(24,34,64,.30)');
  g.addColorStop(1, 'rgba(24,34,64,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 1.25, 0, TAU); ctx.fill();
  // Swirling band of cloud and spray, with one calm gap to slip through.
  const gapHalf = 0.34;
  for (let layer = 0; layer < 3; layer++) {
    const rr = r - 34 + layer * 34;
    const speed = 0.5 + layer * 0.22;
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const a0 = (i / 26) * TAU + now * speed;
      const rel = Math.atan2(Math.sin(a0 - storm.gapAngle), Math.cos(a0 - storm.gapAngle));
      if (Math.abs(rel) < gapHalf) continue;
      ctx.strokeStyle = `rgba(${layer === 1 ? '210,228,245' : '52,68,102'},${0.5 - layer * 0.1})`;
      ctx.lineWidth = 26 - layer * 5;
      ctx.beginPath();
      ctx.arc(x, y, rr, a0, a0 + 0.17);
      ctx.stroke();
    }
  }
  // The calm gap glows faintly green-gold: the way through.
  const gx = x + Math.cos(storm.gapAngle) * r;
  const gy = y + Math.sin(storm.gapAngle) * r;
  const halo = ctx.createRadialGradient(gx, gy, 4, gx, gy, 120);
  halo.addColorStop(0, 'rgba(160,255,190,.55)');
  halo.addColorStop(1, 'rgba(160,255,190,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(gx, gy, 120, 0, TAU); ctx.fill();
  // Occasional lightning fork inside the ring.
  const flash = Math.sin(now * 0.9) > 0.965 || Math.sin(now * 1.7 + 2) > 0.985;
  if (flash) {
    ctx.strokeStyle = 'rgba(255,250,200,.95)';
    ctx.lineWidth = 4; ctx.lineJoin = 'round';
    const lx = x + Math.cos(now * 3.1) * r * 0.5;
    const ly = y + Math.sin(now * 2.3) * r * 0.4;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 90);
    ctx.lineTo(lx - 18, ly - 30); ctx.lineTo(lx + 6, ly - 26);
    ctx.lineTo(lx - 22, ly + 34);
    ctx.stroke();
  }
  ctx.font = '700 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(230,240,255,.92)';
  ctx.fillText('THE STORM RING', x, y - r - 34);
}

function drawCloudsAndBirds(ctx, view, st, now) {
  const { cam } = st;
  const vw = view.w / cam.zoom, vh = view.h / cam.zoom;
  // Clouds drift east over the whole chart; shadows first, then puffs.
  for (let i = 0; i < 16; i++) {
    const rand = rng(i * 977 + 13);
    const baseX = rand() * WORLD.w, baseY = rand() * WORLD.h;
    const scale = 0.7 + rand() * 1.1;
    const cx = ((baseX + now * (14 + i * 2)) % (WORLD.w + 700)) - 350;
    const cy = baseY + Math.sin(now * 0.2 + i) * 16;
    if (cx < cam.x - vw / 2 - 320 || cx > cam.x + vw / 2 + 320) continue;
    if (cy < cam.y - vh / 2 - 220 || cy > cam.y + vh / 2 + 220) continue;
    ctx.fillStyle = `rgba(4,44,70,${0.13 - st.night * 0.06})`;
    ctx.beginPath(); ctx.ellipse(cx + 46, cy + 58, 150 * scale, 34 * scale, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.82 - st.night * 0.45})`;
    for (const [ox, oy, r] of [[-90, 8, 52], [-34, -16, 68], [36, -10, 60], [92, 10, 44], [0, 14, 58]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * scale, cy + oy * scale, r * scale, r * 0.52 * scale, 0, 0, TAU);
      ctx.fill();
    }
  }
  // Gulls: simple flapping arcs circling near the brig.
  ctx.strokeStyle = `rgba(255,255,255,${0.9 - st.night * 0.4})`;
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = now * (0.14 + i * 0.017) + i * 1.9;
    const gx = st.ship.x + Math.cos(a) * (260 + i * 46);
    const gy = st.ship.y + Math.sin(a) * (190 + i * 30) - 60;
    const flap = Math.sin(now * 7 + i * 2.1) * 7;
    ctx.beginPath();
    ctx.moveTo(gx - 15, gy + flap);
    ctx.quadraticCurveTo(gx - 5, gy - 6, gx, gy);
    ctx.quadraticCurveTo(gx + 5, gy - 6, gx + 15, gy + flap);
    ctx.stroke();
  }
}

function drawParticles(ctx, st) {
  for (const p of st.particles) {
    const f = 1 - p.age / p.life;
    ctx.fillStyle = p.color.replace('A', String(Math.max(0, f).toFixed(3)));
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + f * 0.5), 0, TAU); ctx.fill();
  }
  ctx.font = '700 24px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of st.floaters) {
    const k = f.age / f.life;
    ctx.fillStyle = `rgba(255,240,180,${1 - k})`;
    ctx.strokeStyle = `rgba(60,40,0,${0.6 * (1 - k)})`;
    ctx.lineWidth = 4;
    const y = f.y - k * 74;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillText(f.text, f.x, y);
  }
}

// ---------------------------------------------------------------- HUD ----

const STAGE_TITLES = [
  'Light the five lighthouses',
  'Gather star shells',
  'Slip through the storm ring',
  'Sail home to Port Haven',
  'Voyage complete',
];

function drawQuestBar(ctx, view, st, now) {
  const w = Math.min(640, view.w - 330);
  const x = (view.w - w) / 2, y = 14, h = 64;
  ctx.fillStyle = 'rgba(5,38,60,.78)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,115,.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd873';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`QUEST ${Math.min(st.stage + 1, 4)} OF 4`, x + 18, y + 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px Georgia, serif';
  let title = STAGE_TITLES[st.stage];
  if (st.stage === 0 && st.objective) title = `Light ${st.objective.name}`;
  ctx.fillText(title, x + 18, y + 50);

  // Progress pips on the right of the bar.
  const px = x + w - 18;
  ctx.textAlign = 'right';
  if (st.stage === 0) {
    for (let i = 0; i < 5; i++) {
      const cx = px - (4 - i) * 30;
      const lit = st.lighthouses[i].lit;
      ctx.fillStyle = lit ? '#ffd94d' : 'rgba(255,255,255,.22)';
      ctx.beginPath(); ctx.arc(cx, y + 30, lit ? 10 : 8, 0, TAU); ctx.fill();
      if (lit) {
        ctx.strokeStyle = 'rgba(255,217,77,.7)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(cx, y + 30, 14 + Math.sin(now * 4 + i) * 2, 0, TAU); ctx.stroke();
      }
      ctx.fillStyle = lit ? '#5a3a00' : 'rgba(255,255,255,.6)';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦', cx, y + 34);
      ctx.textAlign = 'right';
    }
    ctx.fillStyle = '#cfe9f7';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(`${st.litCount} / 5 lit`, px, y + 56);
  } else if (st.stage === 1) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 26px Georgia, serif';
    ctx.fillText(`★ ${st.shellsGot} / ${st.shellsNeeded}`, px, y + 40);
    ctx.fillStyle = '#cfe9f7';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('star shells', px, y + 58);
  } else if (st.stage === 2) {
    ctx.fillStyle = '#a8e6ff';
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText('find the calm gap', px, y + 34);
    ctx.fillStyle = '#cfe9f7';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('or boost straight through', px, y + 54);
  } else if (st.stage === 3) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText('the harbour bell awaits', px, y + 40);
  } else {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText('✦ all five lights burning ✦', px, y + 40);
  }
}

function drawMinimap(ctx, view, st, now) {
  const w = 224, h = 168;
  const x = view.w - w - 16, y = 14;
  ctx.fillStyle = 'rgba(5,38,60,.80)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,115,.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 16); ctx.stroke();
  const sx = (wx) => x + (wx / WORLD.w) * w;
  const sy = (wy) => y + (wy / WORLD.h) * h;
  const seaG = ctx.createLinearGradient(x, y, x, y + h);
  seaG.addColorStop(0, mix('#1b9aaa', '#0a2e52', st.night));
  seaG.addColorStop(1, mix('#0b6e8c', '#061e38', st.night));
  ctx.fillStyle = seaG;
  roundRect(ctx, x, y, w, h, 10); ctx.fill();

  for (const island of ISLANDS) {
    ctx.fillStyle = island.land;
    ctx.beginPath();
    ctx.ellipse(sx(island.x), sy(island.y),
      (island.rx / WORLD.w) * w, (island.ry / WORLD.h) * h, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = island.sand;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (st.storm && st.storm.active) {
    ctx.strokeStyle = 'rgba(200,220,255,.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx(st.storm.x), sy(st.storm.y), (st.storm.r / WORLD.w) * w, 0, TAU);
    ctx.stroke();
  }
  if (st.stage === 1) {
    ctx.fillStyle = '#ffd94d';
    for (const shell of st.shells) {
      if (shell.taken) continue;
      ctx.beginPath(); ctx.arc(sx(shell.x), sy(shell.y), 2.6, 0, TAU); ctx.fill();
    }
  }
  for (const lh of st.lighthouses) {
    ctx.fillStyle = lh.lit ? '#ffd94d' : 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(sx(lh.x), sy(lh.y), lh.lit ? 3.6 : 2.6, 0, TAU); ctx.fill();
  }
  // Pulsing objective.
  if (st.objective && st.mode === 'playing') {
    const ox = sx(st.objective.x), oy = sy(st.objective.y);
    const pulse = 6 + Math.sin(now * 5) * 2.6;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(ox, oy, pulse + 5, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(ox, oy, 4, 0, TAU); ctx.fill();
  }
  // The brig, as a heading triangle.
  const bx = sx(st.ship.x), by = sy(st.ship.y);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(st.ship.heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#b8322a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(9, 0); ctx.lineTo(-6, -5.5); ctx.lineTo(-3.5, 0); ctx.lineTo(-6, 5.5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(234,247,255,.85)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TIDEBOUND CHART', x + 8, y + 16);
}

function drawCompassAndStats(ctx, view, st, now) {
  // Compass rose, top-left, needle follows the bow.
  const cx = 58, cy = 58, r = 42;
  ctx.fillStyle = 'rgba(5,38,60,.78)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,115,.65)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, TAU); ctx.stroke();
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'center';
  const points = [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]];
  for (const [label, dx, dy] of points) {
    ctx.fillStyle = label === 'N' ? '#ff8a7a' : '#eaf7ff';
    ctx.fillText(label, cx + dx * (r - 9), cy + dy * (r - 9) + 5);
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(st.ship.heading);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(-8, -6); ctx.lineTo(-3, 0); ctx.lineTo(-8, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, TAU); ctx.fill();
  // Sun / moon indicator under the compass.
  const isNight = st.night > 0.5;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(isNight ? '☾' : '☀', cx, cy + r + 28);
  ctx.fillStyle = '#cfe9f7';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(isNight ? 'night' : st.dusk > 0.4 ? 'dusk' : 'day', cx, cy + r + 46);

  // Bottom-left ship's log.
  const mins = Math.floor(st.t / 60), secs = Math.floor(st.t % 60);
  const lines = [
    `✦ Lighthouses  ${st.litCount} / 5`,
    st.shellsGot > st.shellsNeeded
      ? `★ Star shells  ${st.shellsGot} gathered`
      : `★ Star shells  ${st.shellsGot} / ${st.shellsNeeded}`,
    `⏱ ${mins}:${String(secs).padStart(2, '0')}   ·   ${(st.ship.speed / 22).toFixed(1)} kn`,
  ];
  ctx.fillStyle = 'rgba(5,38,60,.72)';
  roundRect(ctx, 14, view.h - 104, 212, 90, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 14, view.h - 104, 212, 90, 14); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '600 16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 2 ? '#cfe9f7' : '#ffffff';
    ctx.fillText(line, 30, view.h - 72 + i * 26);
  });
  // Controls hint, bottom-centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(234,247,255,.78)';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — sail    ·    Shift — boost    ·    E — light lighthouse    ·    R — restart',
    view.w / 2, view.h - 16);
  // The game's name, signed under the compass like a cartographer.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,216,115,.9)';
  ctx.font = 'italic 700 19px Georgia, serif';
  ctx.fillText('Tidebound Archipelago', 18, 196);
  ctx.fillStyle = 'rgba(207,233,247,.75)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('an open-world sailing voyage', 18, 216);
}

function drawObjectiveArrow(ctx, view, st, now) {
  if (!st.objective || st.mode !== 'playing') return;
  const { cam } = st;
  const sx = (st.objective.x - cam.x) * cam.zoom + view.w / 2;
  const sy = (st.objective.y - cam.y) * cam.zoom + view.h / 2;
  const margin = 64;
  const onScreen = sx > margin && sx < view.w - margin && sy > margin && sy < view.h - margin;
  if (onScreen) {
    // A gentle bobbing marker above the objective itself.
    const bobY = sy - 86 + Math.sin(now * 3.2) * 7;
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = 'rgba(90,58,0,.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, bobY + 22); ctx.lineTo(sx - 13, bobY); ctx.lineTo(sx + 13, bobY);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    return;
  }
  const cx = view.w / 2, cy = view.h / 2;
  const ang = Math.atan2(sy - cy, sx - cx);
  const ex = clamp(sx, margin, view.w - margin);
  const ey = clamp(sy, margin + 40, view.h - margin);
  const dist = Math.round(Math.hypot(st.objective.x - st.ship.x, st.objective.y - st.ship.y) / 10);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(ang);
  const pulse = 1 + Math.sin(now * 5) * 0.12;
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ffd94d';
  ctx.strokeStyle = 'rgba(90,58,0,.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(30, 0); ctx.lineTo(-14, -17); ctx.lineTo(-5, 0); ctx.lineTo(-14, 17);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(5,38,60,.8)';
  const label = `${dist} m`;
  ctx.font = '700 14px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 18;
  roundRect(ctx, ex - w / 2, ey + 24, w, 24, 12); ctx.fill();
  ctx.fillStyle = '#ffd873';
  ctx.textAlign = 'center';
  ctx.fillText(label, ex, ey + 41);
}

function drawToastAndPrompt(ctx, view, st, now) {
  if (st.toast && now < st.toast.until) {
    const remain = st.toast.until - now;
    const alpha = clamp(Math.min(remain / 0.5, (st.toast.dur - remain) / 0.3 + 0.2), 0, 1);
    ctx.font = '700 27px Georgia, serif';
    const w = ctx.measureText(st.toast.text).width + 52;
    const x = (view.w - w) / 2, y = 104;
    ctx.fillStyle = `rgba(5,38,60,${0.82 * alpha})`;
    roundRect(ctx, x, y, w, 52, 26); ctx.fill();
    ctx.strokeStyle = `rgba(255,216,115,${0.8 * alpha})`;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, 52, 26); ctx.stroke();
    ctx.fillStyle = `rgba(255,246,220,${alpha})`;
    ctx.textAlign = 'center';
    ctx.fillText(st.toast.text, view.w / 2, y + 35);
  }
  if (st.prompt) {
    ctx.font = '700 19px system-ui, sans-serif';
    const w = ctx.measureText(st.prompt).width + 44;
    const x = (view.w - w) / 2, y = view.h - 132;
    ctx.fillStyle = 'rgba(255,217,77,.94)';
    roundRect(ctx, x, y, w, 44, 22); ctx.fill();
    ctx.fillStyle = '#4a2f00';
    ctx.textAlign = 'center';
    ctx.fillText(st.prompt, view.w / 2, y + 29);
  }
  // Virtual joystick, where the thumb is.
  if (joy.active) {
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 58, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,217,77,.9)';
    ctx.beginPath();
    ctx.arc(joy.ox + joy.dx * 58, joy.oy + joy.dy * 58, 24, 0, TAU);
    ctx.fill();
  }
}

function drawTitle(ctx, view, st, now) {
  // A translucent chart-room panel on the left; the living sea, brig and
  // islands stay visible behind and beside it.
  const w = Math.min(520, view.w * 0.46);
  const grad = ctx.createLinearGradient(0, 0, w + 160, 0);
  grad.addColorStop(0, 'rgba(4,34,56,.88)');
  grad.addColorStop(0.78, 'rgba(4,34,56,.72)');
  grad.addColorStop(1, 'rgba(4,34,56,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w + 160, view.h);

  const x = 54;
  let y = view.h * 0.20;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd873';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('A N   O P E N - W O R L D   S A I L I N G   V O Y A G E', x, y);
  y += 58;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 62px Georgia, serif';
  ctx.fillText('Tidebound', x, y);
  y += 62;
  ctx.fillText('Archipelago', x, y);
  y += 34;
  ctx.strokeStyle = '#ffd873';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 210, y); ctx.stroke();
  y += 40;
  ctx.fillStyle = '#dff3ff';
  ctx.font = '19px Georgia, serif';
  const blurb = [
    'Six islands, five dark lighthouses, one little brig.',
    'Light them all, gather star shells, slip the storm',
    'ring, and bring her home to Port Haven.',
  ];
  for (const line of blurb) { ctx.fillText(line, x, y); y += 28; }
  y += 16;
  ctx.font = '600 17px system-ui, sans-serif';
  const quests = [
    '✦  Light 5 lighthouses',
    '★  Gather 8 star shells',
    '◎  Cross the storm ring',
    '⚓  Return to Port Haven',
  ];
  for (const q of quests) {
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(q, x + 4, y);
    y += 30;
  }
  y += 22;
  const pulse = 0.72 + Math.sin(now * 3.4) * 0.28;
  ctx.fillStyle = `rgba(255,217,77,${pulse})`;
  roundRect(ctx, x, y - 30, 330, 52, 26); ctx.fill();
  ctx.fillStyle = '#4a2f00';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚓  Set sail — click or Enter', x + 165, y + 4);
  ctx.textAlign = 'left';
  y += 58;
  ctx.fillStyle = 'rgba(207,233,247,.85)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows sail · Shift boost · E light · R restart · touch joystick', x, y);
}

function drawFinish(ctx, view, st, now) {
  ctx.fillStyle = 'rgba(4,30,50,.45)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 540, h = 480;
  const x = (view.w - w) / 2, y = (view.h - h) / 2;
  ctx.fillStyle = 'rgba(6,44,70,.94)';
  roundRect(ctx, x, y, w, h, 26); ctx.fill();
  ctx.strokeStyle = '#ffd873';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 26); ctx.stroke();
  // Double-rule chart border.
  ctx.strokeStyle = 'rgba(255,216,115,.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 12, y + 12, w - 24, h - 24, 20); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd873';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('T H E   H A R B O U R   B E L L   R I N G S', view.w / 2, y + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('Voyage Complete', view.w / 2, y + 104);

  // Rating stars, popping in one by one.
  for (let i = 0; i < 3; i++) {
    const earned = i < st.rating.stars;
    const pop = clamp((now - st.finishedAt - i * 0.35) * 3, 0, 1);
    const r = 34 * (earned ? 0.6 + 0.4 * pop : 1);
    const cx = view.w / 2 + (i - 1) * 96, cy = y + 168;
    ctx.fillStyle = earned ? '#ffd94d' : 'rgba(255,255,255,.18)';
    ctx.strokeStyle = earned ? '#e8a13a' : 'rgba(255,255,255,.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const rr = k % 2 === 0 ? r : r * 0.45;
      const a = (k / 10) * TAU - Math.PI / 2;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 700 26px Georgia, serif';
  ctx.fillText(st.rating.title, view.w / 2, y + 240);

  const mins = Math.floor(st.t / 60), secs = Math.floor(st.t % 60);
  const rows = [
    ['Voyage time', `${mins}:${String(secs).padStart(2, '0')}`],
    ['Lighthouses lit', `${st.litCount} / 5`],
    ['Star shells gathered', `${st.shellsGot}`],
    ['Reef bumps', `${st.bumps}`],
  ];
  ctx.font = '600 19px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const ry = y + 288 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe9f7';
    ctx.fillText(label, x + 74, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(value, x + w - 74, ry);
    ctx.strokeStyle = 'rgba(255,255,255,.14)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 74, ry + 10); ctx.lineTo(x + w - 74, ry + 10); ctx.stroke();
  });

  const pulse = 0.75 + Math.sin(now * 3.4) * 0.25;
  ctx.fillStyle = `rgba(255,217,77,${pulse})`;
  roundRect(ctx, view.w / 2 - 150, y + h - 66, 300, 46, 23); ctx.fill();
  ctx.fillStyle = '#4a2f00';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('↻  Sail again — R or click', view.w / 2, y + h - 36);
}

function drawRain(ctx, view, st, now) {
  if (st.rain <= 0.02) return;
  ctx.strokeStyle = `rgba(200,228,255,${0.4 * st.rain})`;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const rand = rng(4242);
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const rx = rand() * (view.w + 200) - 100;
    const speed = 620 + rand() * 380;
    const ry = ((rand() * view.h + now * speed) % (view.h + 60)) - 30;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 9, ry + 26);
  }
  ctx.stroke();
  ctx.fillStyle = `rgba(30,50,80,${0.16 * st.rain})`;
  ctx.fillRect(0, 0, view.w, view.h);
}

// ---------------------------------------------------------------- main ----

export function draw(ctx, view, st, now) {
  const { cam } = st;
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  // Camera shake from bumps and storm water.
  if (st.shake > 0.01) {
    ctx.translate(Math.sin(now * 61) * st.shake * 7, Math.cos(now * 53) * st.shake * 6);
  }

  drawSea(ctx, view, st, now);
  for (const buoy of BUOYS) drawBuoy(ctx, buoy, now);
  for (const reef of REEFS) drawReef(ctx, reef, now);
  drawStorm(ctx, st, now);
  const sorted = [...ISLANDS].sort((a, b) => a.y - b.y);
  for (const island of sorted) drawIsland(ctx, island, st, now);
  for (const shell of st.shells) drawShell(ctx, shell, st, now);
  for (const lh of st.lighthouses) drawLighthouse(ctx, lh, st, now);

  // Port Haven dock target ring on the final leg.
  if (st.stage === 3 && st.mode === 'playing') {
    const pulse = 1 + Math.sin(now * 4) * 0.08;
    ctx.strokeStyle = 'rgba(255,217,77,.9)';
    ctx.lineWidth = 5;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.arc(st.dock.x, st.dock.y, 92 * pulse, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚓ DOCK HERE', st.dock.x, st.dock.y - 116);
  }

  drawShip(ctx, st, now);
  drawParticles(ctx, st);
  drawCloudsAndBirds(ctx, view, st, now);
  ctx.restore();

  // Night wash + stars, in screen space.
  if (st.night > 0.03) {
    ctx.fillStyle = `rgba(6,18,48,${0.30 * st.night})`;
    ctx.fillRect(0, 0, view.w, view.h);
    const rand = rng(777);
    for (let i = 0; i < 110; i++) {
      const sx = rand() * view.w, sy = rand() * view.h * 0.75;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(now * 1.8 + i * 1.3));
      ctx.fillStyle = `rgba(255,255,240,${0.75 * st.night * tw})`;
      ctx.beginPath(); ctx.arc(sx, sy, rand() * 1.7 + 0.6, 0, TAU); ctx.fill();
    }
    // The moon.
    const mx = 196, my = 150;
    ctx.fillStyle = `rgba(245,248,230,${st.night})`;
    ctx.beginPath(); ctx.arc(mx, my, 27, 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(6,18,48,${0.85 * st.night})`;
    ctx.beginPath(); ctx.arc(mx + 13, my - 7, 23, 0, TAU); ctx.fill();
  }

  drawRain(ctx, view, st, now);

  if (st.mode !== 'title') {
    drawQuestBar(ctx, view, st, now);
    drawCompassAndStats(ctx, view, st, now);
  }
  drawMinimap(ctx, view, st, now);
  drawObjectiveArrow(ctx, view, st, now);
  drawToastAndPrompt(ctx, view, st, now);
  if (st.mode === 'title') drawTitle(ctx, view, st, now);
  if (st.mode === 'finished') drawFinish(ctx, view, st, now);

  // Vignette to seat the frame.
  const vg = ctx.createRadialGradient(
    view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.52,
    view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.78);
  vg.addColorStop(0, 'rgba(0,20,40,0)');
  vg.addColorStop(1, 'rgba(0,20,40,.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, view.w, view.h);
}
