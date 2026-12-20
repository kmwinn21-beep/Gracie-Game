// Walking, jumping and bumping into things, plus the camera that follows you.

import * as THREE from 'three';

export const BODY = {
  radius: 0.32,   // how wide you are
  height: 1.95,   // how tall you are
  speed: 5.2,     // walking speed
  jump: 8.8,      // jump power (you can jump about 1.6 m high)
  gravity: 24,
  step: 0.45,     // you can walk up things this high without jumping
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createPlayer(colliders, spawn) {
  const p = { x: spawn.x, y: 0, z: spawn.z, vy: 0, onGround: true, heading: Math.PI, speed01: 0, justJumped: false };

  // Push the player out of any box they walked into.
  function pushOut() {
    const R = BODY.radius;
    for (const c of colliders) {
      if (p.y + BODY.step >= c.y1 || p.y + BODY.height <= c.y0) continue;
      const cx = clamp(p.x, c.x0, c.x1), cz = clamp(p.z, c.z0, c.z1);
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        p.x = cx + (dx / d) * R; p.z = cz + (dz / d) * R;
      } else { // the middle is inside the box: go out the closest side
        const opts = [[p.x - c.x0, -1, 0], [c.x1 - p.x, 1, 0], [p.z - c.z0, 0, -1], [c.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0]);
        const [, sx, sz] = opts[0];
        if (sx) p.x = sx < 0 ? c.x0 - R : c.x1 + R; else p.z = sz < 0 ? c.z0 - R : c.z1 + R;
      }
    }
  }

  const overlaps = (c, shrink) => {
    const r = BODY.radius * shrink;
    const cx = clamp(p.x, c.x0, c.x1), cz = clamp(p.z, c.z0, c.z1);
    return (p.x - cx) ** 2 + (p.z - cz) ** 2 < r * r;
  };

  // The highest thing under your feet (that you could stand on).
  function groundHeight() {
    let g = 0;
    for (const c of colliders) if (c.y1 <= p.y + BODY.step && c.y1 > g && overlaps(c, 0.85)) g = c.y1;
    return g;
  }

  p.update = (dt, move, wantJump, camYaw) => {
    p.justJumped = false;
    const steps = dt > 0.025 ? 2 : 1;
    const h = dt / steps;
    // Which way is "forward" depends on where the camera looks.
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    const rx = -Math.cos(camYaw), rz = Math.sin(camYaw);
    const dx = fx * move.z + rx * move.x, dz = fz * move.z + rz * move.x;
    const amount = Math.min(1, Math.hypot(dx, dz));
    p.speed01 += (amount - p.speed01) * Math.min(1, dt * 10);
    if (amount > 0.05) {
      const target = Math.atan2(dx, dz);
      let diff = target - p.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.heading += diff * Math.min(1, dt * 12);
    }
    if (wantJump && p.onGround) { p.vy = BODY.jump; p.onGround = false; p.justJumped = true; }

    for (let s = 0; s < steps; s++) {
      p.x += dx * BODY.speed * h;
      p.z += dz * BODY.speed * h;
      pushOut();
      const oldY = p.y;
      p.vy -= BODY.gravity * h;
      p.y += p.vy * h;
      // bonk your head on things above you
      if (p.vy > 0) for (const c of colliders) {
        if (oldY + BODY.height <= c.y0 + 0.01 && p.y + BODY.height > c.y0 && overlaps(c, 0.9)) { p.y = c.y0 - BODY.height; p.vy = 0; }
      }
      const g = groundHeight();
      if (p.y <= g) { p.y = g; p.vy = 0; p.onGround = true; }
      else p.onGround = p.y - g < 0.02;
    }
    if (p.y < -5) { p.x = spawn.x; p.z = spawn.z; p.y = 0; p.vy = 0; } // fell out of the world? come back!
  };
  return p;
}

// A camera that sits a little above and behind you, and moves closer
// instead of going through walls.
export function createCamera(camera, blockers) {
  const cam = { yaw: Math.PI, pitch: 0.35, dist: 5.5, shownDist: 5.5 };
  const ray = new THREE.Raycaster();
  const target = new THREE.Vector3(), dir = new THREE.Vector3();
  cam.update = (p, look, zoom, dt) => {
    cam.yaw -= look.dx;
    cam.pitch = clamp(cam.pitch + look.dy, -0.25, 1.2);
    cam.dist = clamp(cam.dist + zoom * 0.6, 2.5, 9);
    target.set(p.x, p.y + 1.7, p.z);
    dir.set(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch));
    ray.set(target, dir);
    ray.far = cam.dist;
    const hit = ray.intersectObjects(blockers, false)[0];
    const want = hit ? Math.max(0.9, hit.distance - 0.3) : cam.dist;
    // snap in quickly (so walls never block the view), ease back out slowly
    cam.shownDist = want < cam.shownDist ? want : cam.shownDist + (want - cam.shownDist) * Math.min(1, dt * 4);
    camera.position.copy(target).addScaledVector(dir, cam.shownDist);
    camera.lookAt(target);
  };
  return cam;
}
