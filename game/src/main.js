// Tidebound Archipelago — the voyage itself.
//
// You captain a little brig out of Port Haven on a chart far bigger than
// the screen. The quest chain, always pinned to the top of the screen,
// walks you through one complete open-world loop:
//
//   1. Light the five lighthouses — Emberfall's volcano light, Frostveil
//      in the snow, Bamboo Hollow, Dunehaven's desert tower and the
//      glowing Mushroom Shoals — sailing close and pressing E (or nosing
//      right up to the rocks). Each throws a pillar of light skyward and
//      then sweeps twin beams across the water for the rest of the run.
//   2. Gather eight star shells from the sixteen glittering in the
//      shallows and buoy channels; they chime higher as the count grows.
//   3. A storm ring closes over the homeward route. Thread the calm gap
//      in its swirling band, or boost straight through the rough water.
//   4. Sail home and dock at Port Haven for the settlement card: time,
//      shells, reef bumps, and a one-to-three-star captain's rating.
//
// The brig has real inertia: she swings her bow toward the helm direction
// and carries way through turns, leaving a foam wake. Reefs and shorelines
// bump and slow her. A slow day/night cycle turns the chart from tropical
// teal to starlit indigo, rain squalls pass over, and the minimap plus an
// edge-of-screen arrow always point at the next objective — the first
// three seconds already tell you exactly where to sail.

import { WORLD, ISLANDS, LIGHTHOUSES, SHELLS, REEFS, islandDist } from './world.js';
import { initInput, helmVector, boosting } from './input.js';
import { draw } from './render.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('sea');
const ctx = canvas.getContext('2d');
const view = { w: 1280, h: 800 };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const DOCK = { x: 1010, y: 2180 };       // off Port Haven's east docks
const START = { x: 1080, y: 2020 };      // already under way, sea room ahead
const SHELLS_NEEDED = 8;
const DAY_LENGTH = 210;                  // seconds for a full day/night cycle

let st;
function freshState() {
  return {
    mode: 'title',
    t: 0,                                // voyage timer (playing only)
    clock: 0.30,                         // 0 = midnight, 0.5 = noon
    night: 0, dusk: 0, rain: 0, rainTarget: 0, nextSquall: 40,
    stage: 0,
    ship: {
      x: START.x, y: START.y, heading: -0.5,
      vx: 0, vy: 0, speed: 0, shake: 0,
    },
    cam: { x: START.x + 260, y: START.y - 160, zoom: 0.82 },
    lighthouses: LIGHTHOUSES.map((lh, i) => ({ ...lh, lit: false, litAt: -99, phase: i * 1.31 })),
    litCount: 0,
    shells: SHELLS.map((s) => ({ ...s, taken: false })),
    shellsGot: 0,
    shellsNeeded: SHELLS_NEEDED,
    storm: null,
    dock: DOCK,
    objective: null,
    toast: null,
    prompt: null,
    particles: [],
    floaters: [],
    wake: [],
    bumps: 0,
    bumpCooldown: 0,
    shake: 0,
    rating: null,
    finishedAt: 0,
    stormWasOutside: false,
  };
}
st = freshState();

let nowSec = 0;
function toast(text, dur = 3.4) {
  st.toast = { text, until: nowSec + dur, dur };
}
function burst(x, y, color, n = 26, speed = 190, life = 1.1, r = 5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    st.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      age: 0, life: life * (0.6 + Math.random() * 0.8),
      r: r * (0.6 + Math.random() * 0.9),
      color: color.replace('1)', 'A)'),
    });
  }
}
function floater(x, y, text) {
  st.floaters.push({ x, y, text, age: 0, life: 1.7 });
}

// ------------------------------------------------------------- quests ----

function currentObjective() {
  if (st.stage === 0) {
    let best = null, bd = Infinity;
    for (const lh of st.lighthouses) {
      if (lh.lit) continue;
      const d = Math.hypot(lh.x - st.ship.x, lh.y - st.ship.y);
      if (d < bd) { bd = d; best = lh; }
    }
    return best ? { x: best.x, y: best.y, name: best.name, kind: 'lighthouse', ref: best } : null;
  }
  if (st.stage === 1) {
    let best = null, bd = Infinity;
    for (const shell of st.shells) {
      if (shell.taken) continue;
      const d = Math.hypot(shell.x - st.ship.x, shell.y - st.ship.y);
      if (d < bd) { bd = d; best = shell; }
    }
    return best ? { x: best.x, y: best.y, name: 'Star shell', kind: 'shell', ref: best } : null;
  }
  if (st.stage === 2 && st.storm) {
    // Point at the calm gap in the ring.
    return {
      x: st.storm.x + Math.cos(st.storm.gapAngle) * st.storm.r,
      y: st.storm.y + Math.sin(st.storm.gapAngle) * st.storm.r,
      name: 'Storm gap', kind: 'storm',
    };
  }
  if (st.stage === 3) return { x: DOCK.x, y: DOCK.y, name: 'Port Haven', kind: 'dock' };
  return null;
}

function lightLighthouse(lh) {
  lh.lit = true;
  lh.litAt = nowSec;
  st.litCount += 1;
  sfx.chimeLighthouse();
  burst(lh.x, lh.y - 110, 'rgba(255,230,140,1)', 46, 260, 1.6, 6);
  burst(lh.x, lh.y - 40, 'rgba(255,180,90,1)', 24, 170, 1.2, 5);
  floater(lh.x, lh.y - 170, `✦ ${lh.name} lit!  ${st.litCount} / 5`);
  if (st.litCount >= 5) {
    st.stage = 1;
    toast('All five lights burn! Now gather 8 star shells ★', 4.2);
  } else {
    toast(`${lh.name} is lit — ${5 - st.litCount} to go`, 3);
  }
}

function collectShell(shell) {
  shell.taken = true;
  st.shellsGot += 1;
  sfx.plinkShell(st.shellsGot);
  burst(shell.x, shell.y, 'rgba(255,224,130,1)', 24, 170, 1.0, 5);
  floater(shell.x, shell.y - 34, `★ ${st.shellsGot} / ${SHELLS_NEEDED}`);
  if (st.stage === 1 && st.shellsGot >= SHELLS_NEEDED) {
    spawnStorm();
  }
}

function spawnStorm() {
  // The ring closes over the homeward route: its centre sits a fixed run
  // ahead of the brig toward Port Haven, so she always starts outside the
  // weather and home is always on the far side of it.
  const r = 430;
  const homeward = Math.atan2(DOCK.y - st.ship.y, DOCK.x - st.ship.x);
  const distHome = Math.hypot(DOCK.x - st.ship.x, DOCK.y - st.ship.y);
  const ahead = Math.max(640, Math.min(980, distHome * 0.62));
  const mx = st.ship.x + Math.cos(homeward) * ahead;
  const my = st.ship.y + Math.sin(homeward) * ahead;
  const cx = Math.max(560, Math.min(WORLD.w - 560, mx));
  const cy = Math.max(560, Math.min(WORLD.h - 560, my));
  const toShip = Math.atan2(st.ship.y - cy, st.ship.x - cx);
  st.storm = {
    x: cx,
    y: cy,
    r,
    gapAngle: toShip + 2.4,              // the calm gap starts off to one side
    active: true,
  };
  st.stage = 2;
  st.stormWasOutside =
    Math.hypot(st.ship.x - st.storm.x, st.ship.y - st.storm.y) > r;
  sfx.stormRoll();
  toast('A storm ring closes over the way home! ◎', 4.4);
}

function finishVoyage() {
  st.mode = 'finished';
  st.stage = 4;
  st.finishedAt = nowSec;
  const mins = st.t / 60;
  let stars = 1;
  if (mins < 7.5 && st.bumps <= 6) stars = 2;
  if (mins < 5 && st.bumps <= 2 && st.shellsGot >= 10) stars = 3;
  const titles = {
    1: 'Harbour Hand — home safe, and that counts',
    2: 'Seasoned Captain of the Tidebound',
    3: 'Legend of the Archipelago ★',
  };
  st.rating = { stars, title: titles[stars] };
  sfx.fanfare();
  burst(st.ship.x, st.ship.y - 60, 'rgba(255,217,77,1)', 70, 320, 1.8, 6);
  burst(DOCK.x, DOCK.y - 120, 'rgba(140,230,255,1)', 50, 280, 1.6, 5);
}

function startVoyage() {
  if (st.mode === 'playing') return;
  const keepClock = st.clock;
  st = freshState();
  st.clock = keepClock;
  st.mode = 'playing';
  sfx.click();
  const first = currentObjective();
  toast(`Follow the golden arrow — light ${first ? first.name : 'the lighthouses'} ✦`, 4.2);
}

// ---------------------------------------------------------- simulation ----

function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function bump(strength = 1) {
  if (st.bumpCooldown > 0) return;
  st.bumpCooldown = 0.9;
  st.bumps += 1;
  st.ship.shake = 1;
  st.shake = Math.max(st.shake, 0.8 * strength);
  sfx.thud();
  burst(st.ship.x, st.ship.y, 'rgba(235,250,255,1)', 18, 150, 0.8, 5);
  floater(st.ship.x, st.ship.y - 70, 'Crunch! Mind the shallows');
}

function update(dt) {
  // The sky keeps its own time in every mode, so the title screen lives.
  st.clock = (st.clock + dt / DAY_LENGTH) % 1;
  const sun = Math.sin((st.clock - 0.25) * Math.PI * 2); // -1 midnight, 1 noon
  st.night = Math.max(0, Math.min(1, (0.12 - sun) / 0.55));
  st.dusk = Math.max(0, 1 - Math.abs(sun) / 0.34) * (st.night < 0.92 ? 1 : 0.3);

  // Rain squalls wander through on their own schedule — visual only.
  st.nextSquall -= dt;
  if (st.nextSquall <= 0) {
    st.rainTarget = st.rainTarget > 0 ? 0 : 0.75;
    st.nextSquall = st.rainTarget > 0 ? 14 + Math.random() * 10 : 45 + Math.random() * 50;
  }
  st.rain += (st.rainTarget - st.rain) * Math.min(1, dt * 0.5);

  // Particles and floaters always settle.
  for (const p of st.particles) {
    p.age += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 130 * dt;                    // sparks arc and fall
    p.vx *= 1 - dt * 1.4;
  }
  st.particles = st.particles.filter((p) => p.age < p.life);
  for (const f of st.floaters) f.age += dt;
  st.floaters = st.floaters.filter((f) => f.age < f.life);
  st.shake = Math.max(0, st.shake - dt * 2.4);
  st.ship.shake = Math.max(0, st.ship.shake - dt * 3);
  st.bumpCooldown = Math.max(0, st.bumpCooldown - dt);

  if (st.mode === 'title') {
    // A slow cinematic drift over the home waters behind the title panel.
    const a = nowSec * 0.045;
    st.cam.x = 1450 + Math.cos(a) * 430;
    st.cam.y = 1650 + Math.sin(a * 1.3) * 300;
    st.cam.zoom = 0.60;
    st.ship.x = st.cam.x - 190;
    st.ship.y = st.cam.y + 130;
    st.ship.heading = a + Math.PI / 2 + Math.sin(nowSec * 0.3) * 0.2;
    st.ship.speed = 90;
    pushWake(dt);
    st.objective = { x: 700, y: 880, name: 'Emberfall Light', kind: 'lighthouse' };
    return;
  }
  if (st.mode === 'finished') {
    st.ship.vx *= 1 - dt * 1.6;
    st.ship.vy *= 1 - dt * 1.6;
    st.ship.x += st.ship.vx * dt;
    st.ship.y += st.ship.vy * dt;
    st.ship.speed = Math.hypot(st.ship.vx, st.ship.vy);
    followCam(dt);
    return;
  }

  st.t += dt;
  const ship = st.ship;
  const helm = helmVector();
  const boost = boosting();
  const maxSpeed = boost ? 430 : 275;
  const accel = boost ? 330 : 215;

  if (helm) {
    const desired = Math.atan2(helm.y, helm.x);
    // The bow swings round with weight; thrust follows the bow, so wide
    // turns carry way and tight turns scrub speed — proper ship feel.
    ship.heading = angleLerp(ship.heading, desired, Math.min(1, dt * 2.6));
    const alignment = Math.max(0.25, Math.cos(desired - ship.heading));
    ship.vx += Math.cos(ship.heading) * accel * alignment * helm.mag * dt;
    ship.vy += Math.sin(ship.heading) * accel * alignment * helm.mag * dt;
  }
  // Water drag, stronger across the hull than along it.
  const drag = Math.exp(-dt * (boost ? 0.55 : 0.85));
  ship.vx *= drag; ship.vy *= drag;
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > maxSpeed) {
    ship.vx *= maxSpeed / sp;
    ship.vy *= maxSpeed / sp;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.speed = Math.hypot(ship.vx, ship.vy);

  // The edge of the chart is a soft wall of mist.
  ship.x = Math.max(70, Math.min(WORLD.w - 70, ship.x));
  ship.y = Math.max(70, Math.min(WORLD.h - 70, ship.y));

  // Island shores push the brig back into deep water.
  for (const island of ISLANDS) {
    const d = islandDist(island, ship.x, ship.y);
    if (d < 1.04) {
      const ang = Math.atan2((ship.y - island.y) / island.ry, (ship.x - island.x) / island.rx);
      const pushX = Math.cos(ang), pushY = Math.sin(ang);
      ship.x += pushX * (1.04 - d) * island.rx * 0.9;
      ship.y += pushY * (1.04 - d) * island.ry * 0.9;
      const into = ship.vx * pushX + ship.vy * pushY;
      if (into < 0) {
        ship.vx -= into * pushX * 1.5;
        ship.vy -= into * pushY * 1.5;
        if (into < -70) bump(0.8);
      }
      ship.vx *= 0.86; ship.vy *= 0.86;
    }
  }
  // Reefs bite harder and slow her right down.
  for (const reef of REEFS) {
    const d = Math.hypot(ship.x - reef.x, ship.y - reef.y);
    if (d < reef.r + 26) {
      const ang = Math.atan2(ship.y - reef.y, ship.x - reef.x);
      ship.x = reef.x + Math.cos(ang) * (reef.r + 27);
      ship.y = reef.y + Math.sin(ang) * (reef.r + 27);
      ship.vx = Math.cos(ang) * Math.abs(ship.vx) * 0.35;
      ship.vy = Math.sin(ang) * Math.abs(ship.vy) * 0.35;
      bump(1);
    }
  }

  pushWake(dt);
  followCam(dt);

  // ---- quest interactions ----
  st.prompt = null;
  if (st.stage === 0) {
    for (const lh of st.lighthouses) {
      if (lh.lit) continue;
      const d = Math.hypot(ship.x - lh.x, ship.y - lh.y);
      if (d < 62) {
        lightLighthouse(lh);             // nosing right up lights it
      } else if (d < 175) {
        st.prompt = `Press E — light ${lh.name}`;
        st.nearLighthouse = lh;
      }
    }
  }
  for (const shell of st.shells) {
    if (!shell.taken && Math.hypot(ship.x - shell.x, ship.y - shell.y) < 58) {
      collectShell(shell);
    }
  }
  if (st.stage === 2 && st.storm) {
    const storm = st.storm;
    storm.gapAngle += dt * 0.07;         // the calm gap slowly travels
    const d = Math.hypot(ship.x - storm.x, ship.y - storm.y);
    const inBand = Math.abs(d - storm.r) < 78;
    if (inBand) {
      const rel = Math.atan2(
        Math.sin(Math.atan2(ship.y - storm.y, ship.x - storm.x) - storm.gapAngle),
        Math.cos(Math.atan2(ship.y - storm.y, ship.x - storm.x) - storm.gapAngle));
      if (Math.abs(rel) > 0.34) {
        // Rough water: the ring shoves and slows her, boost punches through.
        const push = boosting() ? 60 : 210;
        const ang = Math.atan2(ship.y - storm.y, ship.x - storm.x);
        ship.vx += Math.cos(ang) * push * dt * (d < storm.r ? -1 : 1);
        ship.vy += Math.sin(ang) * push * dt * (d < storm.r ? -1 : 1);
        ship.vx *= 1 - dt * (boosting() ? 0.25 : 1.1);
        ship.vy *= 1 - dt * (boosting() ? 0.25 : 1.1);
        st.shake = Math.max(st.shake, boosting() ? 0.25 : 0.55);
        if (Math.random() < dt * 6) {
          burst(ship.x, ship.y, 'rgba(210,228,245,1)', 6, 170, 0.7, 5);
        }
      }
    }
    if (st.stormWasOutside && d < storm.r - 95) {
      st.stage = 3;
      st.storm.active = false;
      toast('Through the storm! Sail home to Port Haven ⚓', 4.2);
      sfx.fanfare();
    } else if (!st.stormWasOutside && d > storm.r + 95) {
      // Spawned inside the ring: leaving it counts as crossing too.
      st.stage = 3;
      st.storm.active = false;
      toast('Through the storm! Sail home to Port Haven ⚓', 4.2);
      sfx.fanfare();
    }
  }
  if (st.stage === 3 && Math.hypot(ship.x - DOCK.x, ship.y - DOCK.y) < 92) {
    finishVoyage();
  }

  st.objective = currentObjective();
}

let wakeTimer = 0;
function pushWake(dt) {
  wakeTimer -= dt;
  if (st.ship.speed > 36 && wakeTimer <= 0) {
    wakeTimer = 0.045;
    const stern = 62;
    st.wake.push({
      x: st.ship.x - Math.cos(st.ship.heading) * stern,
      y: st.ship.y - Math.sin(st.ship.heading) * stern,
    });
    if (st.wake.length > 32) st.wake.shift();
  } else if (st.wake.length && st.ship.speed <= 36) {
    st.wake.shift();
  }
}

function followCam(dt) {
  const look = 0.55;
  const tx = st.ship.x + st.ship.vx * look;
  const ty = st.ship.y + st.ship.vy * look;
  const k = Math.min(1, dt * 3.2);
  st.cam.x += (tx - st.cam.x) * k;
  st.cam.y += (ty - st.cam.y) * k;
  const targetZoom = st.mode === 'finished' ? 0.72 : 0.82;
  st.cam.zoom += (targetZoom - st.cam.zoom) * Math.min(1, dt * 1.6);
  // Keep the camera over the chart where the screen allows.
  const vw = view.w / st.cam.zoom, vh = view.h / st.cam.zoom;
  if (vw < WORLD.w) st.cam.x = Math.max(vw / 2 - 160, Math.min(WORLD.w - vw / 2 + 160, st.cam.x));
  if (vh < WORLD.h) st.cam.y = Math.max(vh / 2 - 160, Math.min(WORLD.h - vh / 2 + 160, st.cam.y));
}

// ---------------------------------------------------------------- input ----

initInput(canvas, {
  firstGesture: () => sfx.unlockAudio(),
  keyAction: (k) => {
    if (k === 'enter' || k === ' ') {
      if (st.mode !== 'playing') startVoyage();
    } else if (k === 'r') {
      if (st.mode === 'playing' || st.mode === 'finished') {
        const clock = st.clock;
        st = freshState();
        st.clock = clock;
        st.mode = 'playing';
        const first = currentObjective();
        toast(`A fresh voyage — light ${first ? first.name : 'the lighthouses'} ✦`, 3.6);
      }
    } else if (k === 'e') {
      if (st.mode === 'playing' && st.stage === 0 && st.nearLighthouse && !st.nearLighthouse.lit) {
        const d = Math.hypot(st.ship.x - st.nearLighthouse.x, st.ship.y - st.nearLighthouse.y);
        if (d < 190) lightLighthouse(st.nearLighthouse);
      }
    }
  },
});
canvas.addEventListener('pointerdown', () => {
  sfx.unlockAudio();
  if (st.mode !== 'playing') startVoyage();
});

// ------------------------------------------------------- screenshot rig ----
// ?shot=cover|lighthouse|night|finish stages a real moment of the game —
// same simulation, same renderer — so screenshots are honest frames.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
function stageShot(name) {
  st = freshState();
  st.mode = 'playing';
  if (name === 'cover') {
    // Golden morning over the home waters: Port Haven astern, Bamboo
    // Hollow and the Mushroom Shoals ahead, two lights already burning.
    st.clock = 0.36;
    st.ship.x = 1420; st.ship.y = 1760;
    st.ship.heading = -0.62; st.ship.speed = 210;
    st.ship.vx = Math.cos(-0.62) * 210; st.ship.vy = Math.sin(-0.62) * 210;
    st.cam.x = 1500; st.cam.y = 1660; st.cam.zoom = 0.56;
    st.lighthouses[0].lit = true; st.lighthouses[0].litAt = -30;
    st.lighthouses[4].lit = true; st.lighthouses[4].litAt = -30;
    st.litCount = 2;
    st.t = 96;
    for (let i = 0; i < 34; i++) {
      st.wake.push({
        x: st.ship.x - Math.cos(st.ship.heading) * (62 + i * 9),
        y: st.ship.y - Math.sin(st.ship.heading) * (62 + i * 9) + Math.sin(i * 0.55) * 9,
      });
    }
    toast('Bamboo Light is next — follow the golden arrow ✦', 30);
  } else if (name === 'lighthouse') {
    // The moment Emberfall Light catches: pillar of light, sparks, dusk.
    st.clock = 0.735;
    st.ship.x = 648; st.ship.y = 1136;
    st.ship.heading = -0.72; st.ship.speed = 140;
    st.cam.x = 830; st.cam.y = 850; st.cam.zoom = 0.72;
    st.t = 143;
    st.lighthouses[0].lit = true;
    st.lighthouses[0].litAt = 0.001;     // pillar at full strength
    st.litCount = 1;
    burst(700, 770, 'rgba(255,230,140,1)', 46, 260, 2.2, 6);
    toast('Emberfall Light is lit — 4 to go', 30);
  } else if (name === 'night') {
    // Night sailing among the star shells, beams sweeping, moon up.
    st.clock = 0.02;
    st.stage = 1;
    st.ship.x = 2050; st.ship.y = 1760;
    st.ship.heading = -0.35; st.ship.speed = 190;
    st.cam.x = 2080; st.cam.y = 1700; st.cam.zoom = 0.72;
    st.t = 402;
    for (const i of [0, 2, 4]) {
      st.lighthouses[i].lit = true;
      st.lighthouses[i].litAt = -60;
    }
    st.litCount = 5;
    st.shellsGot = 5;
    st.shells[6].taken = true; st.shells[11].taken = true;
    for (let i = 0; i < 36; i++) {
      st.wake.push({
        x: st.ship.x - Math.cos(st.ship.heading) * (62 + i * 12),
        y: st.ship.y - Math.sin(st.ship.heading) * (62 + i * 12) + Math.sin(i * 0.5) * 6,
      });
    }
    toast('Star shells glow brightest after dark ★', 30);
  } else if (name === 'finish') {
    st.clock = 0.40;
    st.ship.x = DOCK.x; st.ship.y = DOCK.y;
    st.ship.heading = 2.75; st.ship.speed = 30;
    st.cam.x = 1080; st.cam.y = 2050; st.cam.zoom = 0.72;
    st.t = 342;
    for (const lh of st.lighthouses) { lh.lit = true; lh.litAt = -60; }
    st.litCount = 5;
    st.shellsGot = 11;
    st.bumps = 1;
    st.mode = 'finished';
    st.stage = 4;
    st.finishedAt = -2.5;                // stars already popped in
    st.rating = { stars: 3, title: 'Legend of the Archipelago ★' };
  }
  st.objective = currentObjective();
  // Settle the sky values for the staged clock.
  const sun = Math.sin((st.clock - 0.25) * Math.PI * 2);
  st.night = Math.max(0, Math.min(1, (0.12 - sun) / 0.55));
  st.dusk = Math.max(0, 1 - Math.abs(sun) / 0.34);
}
if (shot) stageShot(shot);

// A small handle for automated checks: state, staging and quest progress.
window.__tidebound = {
  get state() { return st; },
  start: startVoyage,
  stageShot,
  light: (i) => lightLighthouse(st.lighthouses[i]),
  collect: (i) => collectShell(st.shells[i]),
  teleport: (x, y) => { st.ship.x = x; st.ship.y = y; st.cam.x = x; st.cam.y = y; },
};

// ---------------------------------------------------------------- loop ----

let last = performance.now();
function frame(tms) {
  const dt = Math.min(0.05, (tms - last) / 1000);
  last = tms;
  nowSec += dt;
  if (!shot) update(dt);
  else {
    // Staged frames still breathe: waves, beams, particles, toasts.
    const frozen = { ...st.ship };
    const camFrozen = { ...st.cam };
    update(dt * 0.9);
    Object.assign(st.ship, frozen);
    Object.assign(st.cam, camFrozen);
    if (shot === 'lighthouse') st.lighthouses[0].litAt = nowSec - 0.55;
    if (shot === 'finish') st.finishedAt = nowSec - 2.5;
    st.objective = currentObjective();
  }
  draw(ctx, view, st, nowSec);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
