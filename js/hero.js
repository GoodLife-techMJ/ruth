// 玩家：旅人。鍵盤 WASD / 方向鍵，或在畫面上任何地方拖曳（浮動搖桿）；輕點 = 下一句
import { G, clamp, lerp, rig, onUpdate } from './engine.js';
import { Actor, groundAt, ripple, refs, shared } from './world.js';
import { play } from './audio.js';
import { S } from './story.js';

export const input = { x: 0, y: 0, keys: new Set(), stick: null, lock: false };
export const me = { a: null, p: null, vx: 0, vz: 0, bounds: [-99, 99, -4, 4], water: false, moving: false, speed: 3.5, stepT: 0, onStep: null, dist: 0, auto: null };

export function spawn(x, z, { bounds, water = false, dir = 'down' } = {}) {
  me.a = new Actor('hero:' + dir, x, z, { fps: 7 }); me.a.dir = dir; me.p = me.a.p; me.bounds = bounds || me.bounds; me.water = water; me.p.y = Math.max(0, groundAt(x, z)); me.vx = me.vz = 0; me.onStep = null; me.auto = null; me.speed = 3.5; me.sail = me.hold = me.wade = false; rig.target = me.p; input.lock = false; onUpdate(update); return me;
}
function update(dt) {
  let ix = input.x, iz = input.y; const k = input.keys;
  if (k.size) { ix = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0); iz = (k.has('d') ? 1 : 0) - (k.has('u') ? 1 : 0); const l = Math.hypot(ix, iz) || 1; ix /= l; iz /= l; }
  if (input.lock) ix = iz = 0;
  if (me.auto) { const dx = me.auto.x - me.p.x, dz = me.auto.z - me.p.z, l = Math.hypot(dx, dz); if (l < 0.12) me.auto = null; else { ix = dx / l * Math.min(1, l * 1.5) * 0.8; iz = dz / l * Math.min(1, l * 1.5) * 0.8; } } // 劇本請旅人退到一旁
  if (me.sail && (ix || iz)) { // 船碰到岸，自己沿著岸邊繞過去
    const p = me.p, a = Math.atan2(iz, ix), l = Math.hypot(ix, iz), free = q => [0.45, 1].every(r => groundAt(p.x + Math.cos(q) * r, p.z + Math.sin(q) * r) < 0.1); let q = a;
    if (!free(a)) { const s = me.side ||= 1; for (const k of [0.4, 0.8, 1.2, 1.6, 2, 2.4]) { if (free(a + k * s)) { q = a + k * s; break; } if (G.time - (me.turnT || 0) > 1.2 && free(a - k * s)) { q = a - k * s; me.side = -s; me.turnT = G.time; break; } } } ix = Math.cos(q) * l; iz = Math.sin(q) * l;
  }
  const f = 1 - Math.exp(-14 * dt); me.vx = lerp(me.vx, ix * me.speed, f); me.vz = lerp(me.vz, iz * me.speed * 0.85, f);
  const p = me.p, [x0, x1, z0, z1] = me.bounds, ok = (x, z) => { if (!refs.terrain) return true; const g = groundAt(x, z); if (me.sail) return g < 0.1; if (me.wade && g > -0.6) return true; return refs.terrain.u.uRise.value < 1 || (g > 0.1 && g - p.y < 0.8); };
  const nx = clamp(p.x + me.vx * dt, x0, x1), nz = clamp(p.z + me.vz * dt, z0, z1);
  if (ok(nx, p.z)) p.x = nx; if (ok(p.x, nz)) p.z = nz;
  const gy = Math.max(0, groundAt(p.x, p.z)); p.y = lerp(p.y, gy, 1 - Math.exp(-(refs.terrain?.u.uRise.value < 1 ? 30 : 16) * dt));
  const sp = Math.hypot(me.vx, me.vz); me.moving = sp > 0.5; const a = me.a; a.anim = me.moving;
  if (me.moving) {
    const d = Math.abs(me.vx) > Math.abs(me.vz) * 1.1 ? 'side' : me.vz > 0 ? 'down' : 'up'; if (d !== a.dir) { a.dir = d; a.setArt('hero:' + d); } a.flip = d === 'side' && me.vx < 0;
    me.dist += sp * dt; if (me.dist > (me.sail ? 2.4 : 0.95)) { me.dist = 0; const wet = gy < 0.12; if (wet) ripple(p.x, p.z, 0.8); play(wet ? 'wstep' : 'step'); me.onStep?.(p); }
  }
  a.frame(dt); shared.uHero.value.copy(p);
}
export function face(dir, flip = false) { me.want = [dir, flip]; me.a.dir = dir; me.a.setArt('hero:' + dir); me.a.flip = flip; }

export function bindInput(el, stickEl) {
  const map = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd' };
  addEventListener('keydown', e => { if (G.paused || document.body.dataset.mode !== 'play' || e.target.closest?.('input')) return; if (e.target.closest?.('dialog,button') && (e.key === ' ' || e.key === 'Enter')) return; if (map[e.key]) { input.keys.add(map[e.key]); e.preventDefault(); } if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { S.skip++; e.preventDefault(); } });
  addEventListener('keyup', e => map[e.key] && input.keys.delete(map[e.key])); addEventListener('blur', () => { input.keys.clear(); end(); });
  let id = null, sx = 0, sy = 0, t0 = 0, moved = 0; const R = 46, knob = stickEl.firstElementChild;
  const end = () => { id = null; input.x = input.y = 0; stickEl.classList.remove('on'); };
  el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; t0 = performance.now(); moved = 0; el.setPointerCapture?.(id); });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; let dx = e.clientX - sx, dy = e.clientY - sy; const l = Math.hypot(dx, dy); moved = Math.max(moved, l);
    if (moved > 8) { if (!stickEl.classList.contains('on')) { stickEl.classList.add('on'); stickEl.style.left = sx + 'px'; stickEl.style.top = sy + 'px'; } const m = Math.min(1, l / R); input.x = dx / (l || 1) * m; input.y = dy / (l || 1) * m; if (l > R) { sx += dx * (1 - R / l) * 0.5; sy += dy * (1 - R / l) * 0.5; stickEl.style.left = sx + 'px'; stickEl.style.top = sy + 'px'; } knob.style.transform = `translate(${input.x * R}px,${input.y * R}px)`; }
  });
  const up = e => { if (e.pointerId !== id) return; if (moved < 10 && performance.now() - t0 < 400) S.skip++; end(); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', end); el.addEventListener('contextmenu', e => e.preventDefault());
}
