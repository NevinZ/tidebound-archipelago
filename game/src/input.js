// Input: keyboard (WASD + arrows + Shift + E + R) and a touch virtual
// joystick that appears wherever the thumb lands. The game asks this
// module for one thing each frame — a desired sailing direction — so the
// brig's turning inertia lives in the simulation, not in the controls.

export const keys = new Set();
export const joy = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
let onFirstTouch = null;
let onKey = null;

export function initInput(canvas, { firstGesture, keyAction }) {
  onFirstTouch = firstGesture;
  onKey = keyAction;
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (onFirstTouch) onFirstTouch();
      if (onKey) onKey(k);
    }
    keys.add(k);
    if (e.key === 'Shift') keys.add('shift');
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    if (e.key === 'Shift') keys.delete('shift');
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    if (onFirstTouch) onFirstTouch();
    if (e.pointerType === 'mouse') return; // mouse clicks are UI, not helm
    joy.active = true;
    joy.id = e.pointerId;
    joy.ox = e.clientX; joy.oy = e.clientY;
    joy.dx = 0; joy.dy = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!joy.active || e.pointerId !== joy.id) return;
    const dx = e.clientX - joy.ox;
    const dy = e.clientY - joy.oy;
    const len = Math.hypot(dx, dy);
    const cap = 64;
    const scale = len > cap ? cap / len : 1;
    joy.dx = (dx * scale) / cap;
    joy.dy = (dy * scale) / cap;
  });
  const end = (e) => {
    if (e.pointerId === joy.id) { joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0; }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}

// Desired direction as a unit-ish vector, or null when the helm is idle.
// WASD/arrows are compass directions: W sails north, D east, and so on —
// the brig swings her bow around to match, with proper inertia.
export function helmVector() {
  let x = 0, y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  if (x || y) {
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len, mag: 1 };
  }
  if (joy.active && Math.hypot(joy.dx, joy.dy) > 0.14) {
    const len = Math.hypot(joy.dx, joy.dy);
    return { x: joy.dx / len, y: joy.dy / len, mag: Math.min(1, len) };
  }
  return null;
}

export const boosting = () => keys.has('shift');
