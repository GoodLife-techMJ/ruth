// 舞台工具：光色、換幕、光柱、日月、鏡頭、天際線、動物與植物。每一章的劇本都用這裡的零件組合
import { grade, T, G, setEnv, tween, wait, until, bg, onUpdate, rig, lerp, easeOut, flash, sunScreen, lampA, lampB } from './engine.js';
import { newStage, refs, makeCloud, makeRidge, Actor, beam, ripple, groundAt, place, lawn } from './world.js';
import { placeNamed } from './places.js';
import { rng } from './art.js';
import { S, goal, dayCard, pointer } from './story.js';
import { me } from './hero.js';
import { play } from './audio.js';

export const R = Math.random, P = () => refs.parts;
// ── 光色 ──
export const DUSK = { top: '#2b2352', mid: '#a4527a', bot: '#ff9d6b', fog: '#c5748a', hemi: '#d79ab8', ground: '#4a3350', key: '#ff9c66', deep: '#241a46', shallow: '#b0607c', glow: '#ffb27a', hemiI: 1.0, keyI: 1.5, chaos: 0, split: 0, rays: 0.2, keyX: -11, keyY: 4.5, keyZ: 6, spark: 0.6 };
export const DAWN = { top: '#5d8fce', mid: '#f3bfa6', bot: '#ffe4b4', fog: '#f6d6bc', hemi: '#ffe3d2', ground: '#6a5a66', key: '#ffd6a0', deep: '#3a5f8c', shallow: '#e8b8a4', glow: '#ffe3b0', hemiI: 1.4, keyI: 2.1, stars: 0, rays: 0.25, keyX: 9, keyY: 6, keyZ: 6, spark: 0.8 };
export const BLUE = { top: '#2f7fd6', mid: '#74b6ec', bot: '#b9dff0', fog: '#bcdfeb', hemi: '#e4f1ff', ground: '#6d8a86', key: '#fff0cf', deep: '#1c5f9c', shallow: '#6fc6d8', glow: '#fff6da', hemiI: 1.55, keyI: 2.7, stars: 0, chaos: 0, split: 0, bloom: 0.4, rays: 0.12, vig: 0.38, fogN: 16, fogF: 90, spark: 0.8, refl: 0.8, sat: 1.06, expo: 1, dof: 0.75, keyX: -7, keyY: 10, keyZ: 7 };
export const NIGHT = { ...BLUE, top: '#050922', mid: '#0f1a4a', bot: '#2d4488', fog: '#1a2860', hemi: '#8ea4ee', ground: '#1a2146', key: '#a9c0ff', deep: '#040a26', shallow: '#26408c', glow: '#cddcff', hemiI: 0.95, keyI: 1.5, stars: 1, bloom: 0.55, rays: 0, vig: 0.6, dof: 0.35, spark: 0.5, sat: 1.05, keyX: 6, keyY: 10, keyZ: 4 };

// ── 共用小工具 ──
export const near = (x, z, r = 1.2) => Math.hypot(me.p.x - x, me.p.z - z) < r;
export async function fade(to, d = 1, tint) { if (tint) flash.tint.set(tint); const f = { ...flash }; await tween(d, t => { flash.white = lerp(f.white, tint ? to : 0, t); flash.black = lerp(f.black, tint ? 0 : to, t); }); }
export async function open(d = 1.6) { const f = { w: flash.white, b: flash.black }; await tween(d, t => { flash.white = f.w * (1 - t); flash.black = f.b * (1 - t); }); }
export async function toMarker(x, z, text, o = {}) { // 光柱：走進去就開始聆聽
  const b = beam(x, z, o); bg(b.show(0.8)); if (text) goal(text);
  const off = onUpdate(dt => { pointer(b); if (R() < dt * 14) { const a = R() * 6.28; P().emit({ x: x + Math.cos(a) * 0.8, y: b.y + 0.1, z: z + Math.sin(a) * 0.8, vy: 0.9 + R(), life: 2, size: 0.07, color: o.color || '#ffe2a0', bright: 1.5 }); } });
  await until(() => near(x, z, o.r || 1.25)); off(); pointer(null); goal(''); play('chime'); bg(b.hide());
  P().burst(26, (i, r) => ({ x, y: b.y + 0.3, z, vx: (r() - 0.5) * 4, vy: 1.5 + r() * 3, vz: (r() - 0.5) * 3, drag: 1.4, life: 1.6, size: 0.08, color: o.color || '#ffe9b0', bright: 1.6 })); return b;
}
export const dirOf = (az, el, v = new T.Vector3()) => v.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
export const sky = { sa: -0.3, se: 0.3, ma: 0.3, me: -0.2 };
export function applySky() { const u = refs.sky.u; dirOf(sky.sa, sky.se, u.sunDir.value); dirOf(sky.ma, sky.me, u.moonDir.value); sunScreen.pos.copy(u.sunDir.value).multiplyScalar(120); sunScreen.pos.x += rig.x; }
export function sunTo(a, e, d, on) { const s = { ...sky }, u = refs.sky.u, o = u.sunOn.value; return tween(d, t => { sky.sa = lerp(s.sa, a, t); sky.se = lerp(s.se, e, t); if (on !== undefined) u.sunOn.value = lerp(o, on, t); }); }

export function begin({ place: placeName, ...e }, cam = {}, map = false) { // 換幕；place＝在哪裡；map＝整張地圖或屋裡，不屬於任何一個地方
  G.updates.clear(); document.getElementById('tags').replaceChildren(); // 同一幕裡換景時，前一景的燈光、動作和名牌也要收掉
  newStage(); S.onPhrase = null; const at = placeNamed(placeName); if (!map) { place.cur = at; grade.mul = at?.mul || null; } P().clear(); setEnv({ ...BLUE, ...e }); const u = refs.sky.u; u.sunOn.value = u.moonOn.value = u.wave.value = 0; u.splitA.value = 0;
  Object.assign(sky, { sa: -0.3, se: 0.3, ma: 0.3, me: -0.2 }); Object.assign(rig, { dist: 17, pitch: 12, up: 1.7, shiftX: 0, shake: 0, roll: 0, minX: -99, maxX: 99, half: 4.6, follow: 4 }, cam); lampA.intensity = lampB.intensity = 0; onUpdate(applySky);
}
export const camTo = (o, d = 3) => { const f = {}; for (const k in o) f[k] = rig[k]; return tween(d, t => { for (const k in o) rig[k] = lerp(f[k], o[k], t); }); };
export async function title(d) { S.day = d; S.onDay?.(d); flash.black = flash.white > 0.5 ? 0 : 1; const c = dayCard(d); c.catch(() => { }); await wait(1.5); await open(1.5); await c; }
export const vnoise = (() => { const r = rng(77), g = Array.from({ length: 4096 }, () => r()); const q = (i, j) => g[((j & 63) << 6) | (i & 63)]; return (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); }; })();
function scenery(p) { // 當地的遠景、連到天邊的地面、小丘上的樹
  for (const l of p.far) makeRidge(l.cv(), l.z, l.y, l.s, l.m); const t = refs.terrain; if (!t) return; if (p.floor) lawn(-260, 300, -150, t.z0 + 0.6, 0.55, p.floor);
  const r = rng(71 + S.day * 7 + (S.ch?.num || 0)); for (const m of p.mid || []) { const n = Math.round(m.n * t.w / 84); for (let i = 0; i < n; i++) { const x = t.x0 + 2 + (i + r() * 0.9) * (t.w - 4) / n, z = m.z0 + r() * (m.z1 - m.z0), y = groundAt(x, z); if (y < 0.4) continue; const a = new Actor(`${m.k}:${1 + (i % m.v)}`, x, z, { scale: m.s * (0.82 + r() * 0.36), shadow: false, sway: 0.04 }); a.u.uFlip.value = r() < 0.5 ? 1 : 0; } }
}
const local = (k, i) => { const p = place.cur; if (!p) return k.includes(':') ? k : `tree:${k}:${i + 1}`; const [a, b] = k.split(':'); if (a === 'bush' && p.bush) return `veg:${p.bush}:${b}`; if (a === 'rock' && p.rock) return `veg:${p.rock}:${b}`; const t = p.tree?.[a]; return t ? `${t}:${b || 1 + i % 5}` : k.includes(':') ? k : `tree:${k}:${i + 1}`; }; // 同一個位置，在不同地方長不同的樹
export function skyline(clouds = 7, ridges = true, o = 0.92) {
  const r = rng(5), cs = [], pl = place.cur; if (ridges && pl?.far) scenery(pl); else if (ridges) { makeRidge(3, -95, -1.2, 2.6, 0.66); makeRidge(8, -78, -1.4, 1.7, 0.45); }
  const K = pl?.cl && pl.cl !== 'puff' ? pl.cl : '', [y0, y1, s0, s1, n] = { c: [17, 22, 2.2, 1.8, 1], b: [11, 9, 1.8, 1.4, 0.7], t: [12, 5, 1.7, 1.3, 0.8], f: [20, 16, 2, 1.4, 1] }[K] || [13, 20, 1.7, 1.7, 1], N = Math.max(2, Math.round(clouds * n));
  for (let i = 0; i < N; i++) cs.push(makeCloud(K + (1 + i % 4), -52 + i * 104 / N + r() * 8, y0 + r() * y1, -88 + r() * 10, s0 + r() * s1, o));
  onUpdate(dt => cs.forEach(c => { c.position.x += dt * 0.35; if (c.position.x > 62) c.position.x = -62; })); return cs;
}

export function plant(list, birth) { return list.map(([x, z, k, s = 1], i) => { const nm = local(k, i), a = new Actor(nm, x, z, { sway: k.startsWith('bush') || k.startsWith('rock') ? 0 : 0.09, scale: nm.startsWith('veg:papyrus') ? s * 0.62 : s, birth: birth ? 0.001 : 1, edge: '#d8ff9a' }); a.mesh.visible = !birth; a.grow = async (d = 1.8) => { if (a.mesh.visible) return; a.mesh.visible = true; play('pop'); const p = a.birth(d); bg(tween(d, t => { const q = t < 0.7 ? lerp(0.15, 1.08, t / 0.7) : lerp(1.08, 1, (t - 0.7) / 0.3); a.mesh.scale.set(q, q, 1); }, easeOut)); await p; }; return a; }); }
export function splash(x, z, n = 16, k = 1) { P().burst(n, (i, r) => ({ x: x + (r() - 0.5) * 0.6 * k, y: 0.05, z, vx: (r() - 0.5) * 2.4 * k, vy: (1.6 + r() * 3) * Math.sqrt(k), vz: (r() - 0.5) * 1.6, g: 8, floor: -0.1, life: 1.4, size: (0.06 + r() * 0.05) * Math.sqrt(k), color: '#effdff', bright: 0.95, solid: 0.7 })); ripple(x, z, 1.1 * Math.min(2, k)); }
export function fishes(n) { const k = ['sea:fishA', 'sea:fishB', 'sea:fishC'], fs = Array.from({ length: n }, (_, i) => { const a = new Actor(k[i % 3], 0, -5, { y: -3, anim: true, fps: 9, shadow: false }); a.wait = i * 0.35 + R(); return a; });
  onUpdate(dt => fs.forEach(f => { f.frame(dt); if (f.wait > 0) { f.wait -= dt; f.mesh.visible = false; if (f.wait <= 0) { f.jt = 0; f.x0 = me.p.x + (R() - 0.5) * 13; f.z = R() < 0.8 ? -4.4 - R() * 4 : 7; f.vx = (R() < 0.5 ? -1 : 1) * (2 + R() * 1.6); f.vy = 5 + R() * 1.8; f.mesh.visible = true; splash(f.x0, f.z, 8); if (R() < 0.4) play('splash'); } return; } f.jt += dt; const y = f.vy * f.jt - 5.4 * f.jt * f.jt; f.p.set(f.x0 + f.vx * f.jt, y - 0.3, f.z); f.flip = f.vx < 0; f.mesh.rotation.z = Math.atan2(f.vy - 10.8 * f.jt, Math.abs(f.vx)) * (f.vx < 0 ? -1 : 1) * 0.85; if (y < -0.2 && f.jt > 0.2) { splash(f.p.x, f.z, 12); f.wait = 0.6 + R() * 3; } })); return fs; }
export function flock(kind, n, { y = 6, z = -9, sp = 2.6, s = 1, dir = 1, wide = 12 } = {}) { return Array.from({ length: n }, (_, i) => { const a = new Actor('sky:' + kind, rig.x + (R() - 0.5) * wide * 2, z - R() * 5, { y: y + R() * 3, anim: true, fps: 7 + R() * 3, scale: s, shadow: false, birth: 0.001 }); a.flip = dir < 0; const o = { y: a.p.y, p: R() * 6, s: sp * (0.85 + R() * 0.3) * dir }; bg(a.birth(1.4)); onUpdate(dt => { a.frame(dt); a.p.x += o.s * dt; a.p.y = o.y + Math.sin(G.time * 0.9 + o.p) * 0.5; if (a.p.x > rig.x + wide + 3) a.p.x = rig.x - wide - 3; if (a.p.x < rig.x - wide - 3) a.p.x = rig.x + wide + 3; }); return a; }); }

// ── 人：會走路、會跟著旅人、會轉身 ──
export class Person {
  constructor(kind, x, z, o = {}) { this.kind = kind; this.a = new Actor(`human:${kind}:down${o.garb ? ':' + o.garb : ''}`, x, z, { fps: 7, edge: '#fff2c0', ...o }); this.p = this.a.p; this.to = null; this.sp = o.sp || 2; this.rest = ['down', false]; this.garb = o.garb || ''; onUpdate(dt => this.tick(dt)); }
  look(d, flip = false) { this.a.setArt(`human:${this.kind}:${d}${this.garb ? ':' + this.garb : ''}`); this.d = d; this.a.flip = flip; }
  face(d, flip = false) { this.rest = [d, flip]; if (!this.to) this.look(d, flip); }
  tick(dt) {
    const a = this.a, p = this.p; this.ai?.(dt);
    if (this.to) { const dx = this.to.x - p.x, dz = this.to.z - p.z, l = Math.hypot(dx, dz); if (l < 0.07) { this.to = null; this.look(...this.rest); } else { const m = Math.min(l, this.sp * dt); p.x += dx / l * m; p.z += dz / l * m; Math.abs(dx) > Math.abs(dz) * 0.7 ? this.look('side', dx < 0) : this.look(dz > 0 ? 'walk' : 'up'); } }
    if (p.x !== p.x && !this.lost) { this.lost = true; console.error('人物的位置壞掉了', this.kind); } a.anim = !!this.to; p.y = lerp(p.y, Math.max(0, groundAt(p.x, p.z)), 1 - Math.exp(-12 * dt)); a.frame(dt);
  }
  go(x, z) { if (!Number.isFinite(x + z)) console.error('走路的目標不是數字', this.kind, x, z); this.to = { x, z }; return until(() => !this.to); }
  follow(d = 1.5) { this.ai = () => { const dx = me.p.x - this.p.x, l = Math.hypot(dx, me.p.z - this.p.z); if (l > d + 0.7) this.to = { x: me.p.x - Math.sign(dx || 1) * d, z: me.p.z - 0.45 }; }; return this; }
  lead(x, z, gap = 3.2) { this.ai = () => { if (Math.hypot(this.p.x - x, this.p.z - z) < 0.12) { this.ai = null; this.to = null; this.look(...this.rest); } else this.to = near(this.p.x, this.p.z, gap) || this.p.x < me.p.x ? { x, z } : null; if (!this.to && this.ai) this.look('down'); }; return this; } // 走在前面，旅人跟上來才繼續走
  wear(g, edge = '#ffe9b0') { this.a.u.uEdge.value.set(edge); this.garb = g; this.look(this.d || 'down', this.a.flip); this.a.u.uBirth.value = 0.45; return tween(1.4, t => this.a.u.uBirth.value = 0.45 + 0.55 * t, t => t); }
  stay() { this.ai = null; this.to = null; this.look(...this.rest); }
}
export const petals = (n, x, w = 14, c = ['#ffc6c4', '#fff0f0', '#ffe3a0']) => P().burst(n, (i, r) => ({ x: x + (r() - 0.5) * w, y: 3 + r() * 5, z: -4 + r() * 7, vx: 0.3, vy: -0.5 - r() * 0.4, life: 5 + r() * 3, size: 0.07 + r() * 0.04, color: c[i % c.length], bright: 0.95, solid: 0.9, sw: 1.1, floor: 0.3 }));
