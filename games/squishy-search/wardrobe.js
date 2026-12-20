// Make your character / change your outfit, with a spinning 3D preview.

import * as THREE from 'three';
import { buildAvatar } from './avatar.js';
import { SKIN_TONES, HAIR_COLORS, CLOTH_COLORS, HAIR_STYLES, TOPS, BOTTOMS, HATS, BACKS, defaultLook, cleanLook } from './outfits.js';
import { save, persist } from './collection.js';
import { cleanName } from '../../shared/multiplayer.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// Opens the wardrobe. Resolves with the new look when you press Done.
export function openWardrobe({ first = false } = {}) {
  return new Promise(resolve => {
    let look = cleanLook(save.look || defaultLook('girl'));
    const box = document.getElementById('wardrobe');
    box.hidden = false;
    const owned = id => save.outfits.includes(id);

    // ---- 3D preview ----
    box.innerHTML = `<div class="wardrobe-card">
      <div class="preview"><canvas id="preview"></canvas><p class="tip">Drag to spin</p></div>
      <div class="options" id="options"></div>
    </div>`;
    const canvas = box.querySelector('#preview');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#8888aa', 2.2));
    const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(2, 4, 3); scene.add(sun);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    camera.position.set(0, 1.4, 5.2); camera.lookAt(0, 1.05, 0);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.1, 32), new THREE.MeshLambertMaterial({ color: '#b197fc' }));
    floor.position.y = -0.05; scene.add(floor);
    let avatar = null, spin = 0.4, drag = null;
    function rebuild() {
      if (avatar) scene.remove(avatar.root);
      avatar = buildAvatar(look);
      scene.add(avatar.root);
    }
    canvas.addEventListener('pointerdown', e => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (drag !== null) { spin += (e.clientX - drag) * 0.01; drag = e.clientX; } });
    canvas.addEventListener('pointerup', () => { drag = null; });
    let running = true, last = performance.now();
    (function frame(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.floor(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
      if (drag === null) spin += dt * 0.6;
      if (avatar) { avatar.root.rotation.y = spin; avatar.update(dt, 0, false); }
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    })(last);

    // ---- The choices ----
    const swatches = (field, colors) => `<div class="swatches">${colors.map(c =>
      `<button class="sw ${look[field] === c ? 'on' : ''}" data-field="${field}" data-value="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`;
    const choices = (field, table, prefix) => `<div class="choices">${Object.entries(table).map(([k, v]) => {
      const locked = v.hidden && !owned(prefix + ':' + k);
      return `<button class="opt ${look[field] === k ? 'on' : ''} ${locked ? 'locked' : ''}" data-field="${field}" data-value="${k}" ${locked ? 'title="Find it hidden in the house!"' : ''}>
        ${locked ? '🔒 ' : v.emoji ? v.emoji + ' ' : ''}${esc(v.name)}</button>`;
    }).join('')}</div>`;

    function drawOptions() {
      const full = TOPS[look.top].full;
      const scroll = box.querySelector('#options').scrollTop;
      box.querySelector('#options').innerHTML = `
        <h2>${first ? 'Make your character!' : '👕 Wardrobe'}</h2>
        ${first ? `<label class="row-label">Your nickname <input id="nick" maxlength="12" value="${esc(localStorage.getItem('arcade-name') || '')}" placeholder="Nickname"></label>` : ''}
        <div class="row-label">I am a…</div>
        <div class="choices"><button class="opt ${look.body === 'girl' ? 'on' : ''}" data-body="girl">👧 Girl</button><button class="opt ${look.body === 'boy' ? 'on' : ''}" data-body="boy">👦 Boy</button></div>
        <div class="row-label">Skin</div>${swatches('skin', SKIN_TONES)}
        <div class="row-label">Hair</div>${choices('hairStyle', HAIR_STYLES)}${swatches('hairColor', HAIR_COLORS)}
        <div class="row-label">Top</div>${choices('top', TOPS, 'top')}
        ${TOPS[look.top].colorable ? swatches('topColor', CLOTH_COLORS) : ''}
        ${full ? '<p class="tip">This outfit comes with its own bottoms!</p>' : `<div class="row-label">Bottoms</div>${choices('bottom', BOTTOMS)}${swatches('bottomColor', CLOTH_COLORS)}`}
        <div class="row-label">Shoes</div>${swatches('shoeColor', CLOTH_COLORS)}
        <div class="row-label">Hat</div>${choices('hat', HATS, 'hat')}
        <div class="row-label">Back</div>${choices('back', BACKS, 'back')}
        <p class="tip">🔒 Locked outfits are hidden around the house. Find them to unlock!</p>
        <div class="save-bar"><button class="big" id="done">${first ? "Let's go! ▶" : 'Done ✓'}</button></div>`;
      const opts = box.querySelector('#options');
      opts.scrollTop = scroll;
      opts.querySelectorAll('[data-field]').forEach(b => b.onclick = () => {
        if (b.classList.contains('locked')) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
        look[b.dataset.field] = b.dataset.value;
        rebuild(); drawOptions();
      });
      opts.querySelectorAll('[data-body]').forEach(b => b.onclick = () => {
        const d = defaultLook(b.dataset.body);
        look = { ...look, body: b.dataset.body, hairStyle: d.hairStyle };
        rebuild(); drawOptions();
      });
      opts.querySelector('#done').onclick = () => {
        const nick = opts.querySelector('#nick');
        if (nick) localStorage.setItem('arcade-name', cleanName(nick.value));
        save.look = look; persist();
        running = false; renderer.dispose();
        box.hidden = true; box.innerHTML = '';
        resolve(look);
      };
    }
    rebuild();
    drawOptions();
  });
}
