// Controls for computer and phone/tablet.
//
// Computer: WASD or arrow keys to move, Space to jump, E to search,
//           drag with the mouse to look around, scroll wheel to zoom.
// Phone/iPad: left thumb = move joystick, right thumb = look joystick,
//             plus Jump and Search buttons.

export function createControls(canvas) {
  const keys = new Set();
  const c = {
    enabled: true,
    move: { x: 0, z: 0 },      // x = right, z = forward (each -1..1)
    look: { dx: 0, dy: 0 },    // added up until read
    zoom: 0,
    jump: false, search: false,
    isTouch: matchMedia('(pointer: coarse)').matches,
    onKey: null,               // extra keys (C, T, O...) handled by main.js
  };
  if (c.isTouch) document.body.classList.add('touch');

  // ---------- Keyboard ----------
  const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  addEventListener('keydown', e => {
    if (typing()) return;
    const k = e.key.toLowerCase();
    if (c.onKey && c.onKey(k)) return;
    if (!c.enabled) return;
    keys.add(k);
    if (k === ' ') { c.jump = true; e.preventDefault(); }
    if (k === 'e' || k === 'enter') c.search = true;
    if (k.startsWith('arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  // ---------- Mouse: drag to look ----------
  let dragging = null;
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || !c.enabled) return;
    dragging = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !dragging || !c.enabled) return;
    c.look.dx += (e.clientX - dragging.x) * 0.006;
    c.look.dy += (e.clientY - dragging.y) * 0.004;
    dragging = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') dragging = null; });
  canvas.addEventListener('wheel', e => { c.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });

  // ---------- Touch: two joysticks ----------
  const sticks = {
    left: { el: document.getElementById('joy-left'), id: null, ox: 0, oy: 0, x: 0, y: 0 },
    right: { el: document.getElementById('joy-right'), id: null, ox: 0, oy: 0, x: 0, y: 0, lastX: 0, lastY: 0 },
  };
  const R = 55; // how far the knob can go (pixels)
  function showStick(s, on) {
    s.el.classList.toggle('active', on);
    s.el.style.left = s.ox + 'px';
    s.el.style.top = s.oy + 'px';
    s.el.querySelector('.knob').style.transform = `translate(${s.x}px, ${s.y}px)`;
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !c.enabled) return;
    if (!c.isTouch) { c.isTouch = true; document.body.classList.add('touch'); }
    const s = e.clientX < innerWidth / 2 ? sticks.left : sticks.right;
    if (s.id !== null) return;
    s.id = e.pointerId; s.ox = e.clientX; s.oy = e.clientY; s.x = s.y = 0;
    s.lastX = e.clientX; s.lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    showStick(s, true);
  });
  canvas.addEventListener('pointermove', e => {
    for (const s of Object.values(sticks)) {
      if (s.id !== e.pointerId) continue;
      let x = e.clientX - s.ox, y = e.clientY - s.oy;
      const len = Math.hypot(x, y);
      if (len > R) { x *= R / len; y *= R / len; }
      s.x = x; s.y = y;
      if (s === sticks.right && c.enabled) { // look: follow the finger
        c.look.dx += (e.clientX - s.lastX) * 0.008;
        c.look.dy += (e.clientY - s.lastY) * 0.006;
        s.lastX = e.clientX; s.lastY = e.clientY;
      }
      showStick(s, true);
    }
  });
  const release = e => {
    for (const s of Object.values(sticks)) if (s.id === e.pointerId) { s.id = null; s.x = s.y = 0; showStick(s, false); }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // Buttons
  const press = (id, fn) => {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); });
  };
  press('btn-jump', () => { if (c.enabled) c.jump = true; });
  press('btn-search', () => { if (c.enabled) c.search = true; });

  // ---------- Read the controls every frame ----------
  c.update = () => {
    let x = 0, z = 0;
    if (c.enabled) {
      if (keys.has('w') || keys.has('arrowup')) z += 1;
      if (keys.has('s') || keys.has('arrowdown')) z -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (sticks.left.id !== null) { x += sticks.left.x / R; z -= sticks.left.y / R; }
      // the right stick also slowly turns the camera when held off-center
      if (sticks.right.id !== null) c.look.dx += (sticks.right.x / R) * 0.03;
    }
    const len = Math.hypot(x, z);
    if (len > 1) { x /= len; z /= len; }
    c.move.x = x; c.move.z = z;
  };
  c.takeLook = () => { const l = { ...c.look }; c.look.dx = c.look.dy = 0; return l; };
  c.takeZoom = () => { const z = c.zoom; c.zoom = 0; return z; };
  c.takeJump = () => { const j = c.jump; c.jump = false; return j; };
  c.takeSearch = () => { const s = c.search; c.search = false; return s; };
  c.release = () => { keys.clear(); for (const s of Object.values(sticks)) { s.id = null; s.x = s.y = 0; showStick(s, false); } };
  return c;
}
