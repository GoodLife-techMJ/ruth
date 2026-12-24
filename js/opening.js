// 開場畫面：天還沒亮，路得、拿俄米和旅人站在回伯利恆的路上，前面是大麥田。點一下，太陽出來，一陣風從麥田吹過，書名也跟著變成金色；章節清單出現時，書名移到上方
import { T, rig, camera, view, tween, tweenEnv, wait, bg, onUpdate, lerp, flash, abortAll, NOISE } from './engine.js';
import { stage, shared, GLYPH, refs } from './world.js';
import { newCanvas } from './art.js';
import { wipeUI, measure } from './story.js';
import { spawn, face, input } from './hero.js';
import { R, P, flock, sunTo } from './stagecraft.js';
import { play, setMood } from './audio.js';
import { BOOK } from './book.js';
import { Actor, field, later } from './kit.js';
import { cast, holding } from './actors.js';
import { barleyField } from './barley.js';
import { farTown } from './town.js';
import { SKY } from './skies.js';

const TITLE = BOOK.name, { uTime } = shared, MIDDLE = 9; // 路的中間
// ── 鏡頭：場景不動，用畫面平移把書名擺到想要的位置 ──
const lens = { x: 0, y: 0 };
export const leave = () => { camera.clearViewOffset(); camera.updateProjectionMatrix(); measure(); };
function cam(o) { const u = o.up ?? 0; rig.target = null; Object.assign(rig, { x: MIDDLE, y: 0, z: 0, reserve: -4000, res: -4000, shiftX: 0, ...o, up: view.portrait ? (u - 2) / 0.75 : u }); lens.x = o.lx || 0; lens.y = o.ly || 0; onUpdate(() => { rig.reserve = rig.res = -4000; camera.setViewOffset(view.w, view.h, -lens.x * view.w, -lens.y * view.h, view.w, view.h); }); } // 開場沒有字幕，不必替字幕留位置
const move = (o, d = 1.5) => { const a = { x: lens.x, y: lens.y, half: rig.half, dist: rig.dist }, b = { ...a, ...o }; return tween(d, t => { lens.x = lerp(a.x, b.x, t); lens.y = lerp(a.y, b.y, t); rig.half = lerp(a.half, b.half, t); rig.dist = lerp(a.dist, b.dist, t); }); };
// 量出畫面上的空位：字級、瀏海、螢幕大小每支手機都不同，所以書名和人物的位置用算的
const $ = id => document.getElementById(id), eye = new T.PerspectiveCamera(), V = new T.Vector3();
function spot(y, z, half = rig.half, dist = rig.dist) { // 世界上 (0,y,z) 這一點（不含平移）在畫面多高、那裡一單位是幾個像素
  const t = Math.tan(camera.fov * Math.PI / 360), d = Math.max(dist, half / (t * camera.aspect)), a = rig.pitch * Math.PI / 180, ty = rig.y + 0.9, up = view.portrait ? rig.up * 0.75 + 2 : rig.up; eye.fov = camera.fov; eye.aspect = camera.aspect; eye.updateProjectionMatrix();
  eye.position.set(0, ty + Math.sin(a) * d, Math.cos(a) * d); eye.lookAt(0, ty + up, 0); eye.updateMatrixWorld(); V.set(0, y, z).project(eye); const py = (1 - V.y) / 2 * view.h; V.set(1, y, z).project(eye); return { py, u: V.x * view.w / 2 };
}
function dock(b, d = 1.5) { // 章節頁：書名縮放、移動到清單以外的空位。b = 書名中心的高度、深度、寬、高
  const H = $('home'), first = [...H.children].find(e => e.offsetHeight > 4 && getComputedStyle(e).display !== 'none'), r = first.getBoundingClientRect(), top = parseFloat(getComputedStyle(H).paddingTop) || 20; let half = rig.half, box = view.portrait ? { x: view.w / 2, y: (top + r.top - 14) / 2, w: view.w * 0.86, h: r.top - 14 - top } : { x: r.left / 2 + 6, y: view.h * 0.46, w: r.left * 0.88, h: view.h * 0.8 };
  const want = Math.max(90, Math.min(box.w, box.h * b.w / b.h)); for (let i = 0; i < 9; i++) half *= b.w * spot(b.y, b.z, half, 6).u / want; return move({ half, dist: 6, x: box.x / view.w - 0.5, y: (box.y - spot(b.y, b.z, half, 6).py) / view.h }, d);
}
const start = () => { abortAll(); wipeUI(); flash.white = 0; flash.black = 1; };
const dawn = (d = 1) => bg(tween(d, t => flash.black = 1 - t));

// ── 書名的格子：每一格知道自己上下左右有沒有鄰居 ──
function cells({ gap = 1.7, vertical = false } = {}) {
  const gs = [...TITLE].map(c => GLYPH[c]), W = 11, H = 11, m = gs.length - 1, out = [];
  gs.forEach((g, n) => { const ox = vertical ? 0 : (n - m / 2) * (W + gap), oy = vertical ? (m / 2 - n) * (H + gap) : 0, has = (i, j) => g[j]?.[i] === '#';
    g.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') out.push({ n, i, j, x: ox + i - (W - 1) / 2, y: oy + (H - 1) / 2 - j, l: has(i - 1, j), r: has(i + 1, j), u: has(i, j - 1), d: has(i, j + 1), dr: has(i + 1, j + 1) && !has(i + 1, j) && !has(i, j + 1), dl: has(i - 1, j + 1) && !has(i - 1, j) && !has(i, j + 1) }); })); });
  const count = gs.length, span = (size) => size * count + gap * (count - 1); out.w = vertical ? W : span(W); out.h = vertical ? span(H) : H; return out;
}
// ═════════ 麥田上空：書名是用麥粒編成的 ═════════
const TEXEL = 7; // 書名每一格畫成幾個像素
function titleTexture() { // 每一格是兩顆斜斜的麥粒；紅＝有麥粒，綠＝明暗，藍＝從左到右被風吹到的次序
  const grid = cells({ gap: 1.6 }), pad = 3, w = Math.ceil((grid.w + pad * 2) * TEXEL), h = Math.ceil((grid.h + pad * 2) * TEXEL), canvas = newCanvas(w, h), pen = canvas.getContext('2d');
  for (const cell of grid) { const x = Math.round((cell.x + grid.w / 2 + pad) * TEXEL - TEXEL / 2), y = Math.round((grid.h / 2 - cell.y + pad) * TEXEL - TEXEL / 2), order = Math.round((cell.x + grid.w / 2) / grid.w * 200 + 20), slant = (cell.i + cell.j + cell.n) % 2 ? 1 : -1;
    for (let j = 0; j < TEXEL; j++) for (let i = 0; i < TEXEL; i++) { const across = (slant > 0 ? i : TEXEL - 1 - i) + j * 0.5, grain = ((across % 4.5) + 4.5) % 4.5, tone = grain < 0.9 ? 84 : grain < 2 ? 236 : grain < 3.2 ? 184 : 132, edge = (cell.u ? 0 : j === 0 ? 26 : 0) - (cell.d ? 0 : j === TEXEL - 1 ? 40 : 0); pen.fillStyle = `rgb(255,${Math.max(40, Math.min(255, tone + edge))},${order})`; pen.fillRect(x + i, y + j, 1, 1); } }
  const texture = new T.CanvasTexture(canvas); texture.magFilter = texture.minFilter = T.NearestFilter; texture.generateMipmaps = false; return { texture, w, h };
}
const BEFORE_DAWN = { ...SKY.dawn, top: '#1c2a5c', mid: '#6c6094', bot: '#e09c84', fog: '#8c7490', hemi: '#b8b8e4', key: '#d8a8b8', hemiI: 0.98, keyI: 1.05, stars: 0.7, bloom: 0.55, vig: 0.5, dof: 0.16, spark: 0.3 };
const SUNRISE = { ...SKY.harvest, top: '#2f74c4', mid: '#a8cce0', bot: '#ffe0a0', fog: '#f0d8a8', hemiI: 1.32, keyI: 2.3, stars: 0, bloom: 0.42 };
let titleArt;
export function openingScene() {
  start(); const tall = view.portrait, lift = tall ? (view.h < 680 ? 0.06 : 0) : view.h < 480 ? 0.13 : 0; // 螢幕矮的手機，畫面往上移，經文才不會蓋到人
  titleArt ||= titleTexture();
  field({ ...BEFORE_DAWN, place: 'bethlehem' }, { x0: MIDDLE - 46, w: 92, hill: 1.1, n: 160, fl: 0.03, cr: 0, sun: null }); setMood('hold');
  farTown(MIDDLE + (tall ? 1 : 7), -19, { scale: tall ? 0.56 : 0.66, wings: 1, houses: 6, seed: 3 });
  const barley = barleyField({ from: MIDDLE - 30, to: MIDDLE + 30, bands: [[-2.9, -15, 1], [6.8, 5.4, 0.9, 0.76]] }); barley.uniforms.uBreeze.value = 0.6;
  const ruth = cast('路得', MIDDLE + (tall ? 0.2 : 0.3), { z: -0.9, face: 'up' }), naomi = cast('年老的拿俄米', MIDDLE + (tall ? 1.6 : 1.9), { z: -1.1, face: 'up' }); holding(naomi, 'staff', { dx: 0.5, dy: 0.05, scale: 0.7 }); holding(ruth, 'bundle', { dx: -0.4, dy: 0.5, scale: 0.5 });
  [[-4.6, -2.2], [6.4, -2.3], [9.6, -2.1], [-8.4, -2.3]].forEach(([x, z], index) => new Actor(index % 3 === 1 ? 'shock' : `barleysheaf:${1 + index % 2}`, MIDDLE + x, z, { scale: 0.9 }));
  spawn(MIDDLE - (tall ? 1.7 : 1.8), 0.4, { bounds: [0, 18, -3, 4] }); face('up'); input.lock = true; cam({ half: tall ? 5.2 : 9.6, dist: 10, pitch: 8, up: tall ? 4.8 : 3, ly: -lift });
  // 書名：擺在麥田上空，大小跟著畫面算；扁的畫面照高度縮小
  const width = 13, height = width * titleArt.h / titleArt.w, depth = -16, y0 = tall ? 9 : 7, uniforms = { map: { value: titleArt.texture }, uTime, shown: { value: 0 }, sun: { value: 0 }, texels: { value: new T.Vector2(titleArt.w, titleArt.h) } };
  const title = new T.Mesh(new T.PlaneGeometry(width, height), new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vUv;uniform sampler2D map;uniform float uTime,shown,sun;uniform vec2 texels;${NOISE}
    void main(){vec2 cell=(floor(vUv*texels)+.5)/texels;vec4 grain=texture2D(map,cell);if(grain.a<.5){float rim=0.;for(int i=0;i<8;i++){float a=float(i)*.785;rim=max(rim,texture2D(map,cell+vec2(cos(a),sin(a))*4.4/texels).a);}if(rim<.5||shown<.95)discard;gl_FragColor=vec4(mix(vec3(.05,.06,.16),vec3(.17,.07,.02),sun),.96);return;}
    float turn=clamp(shown*1.5-grain.b*.62,0.,1.);if(turn<=0.)discard;float day=clamp(sun*1.7-grain.b*.75,0.,1.);vec3 early=mix(vec3(.38,.38,.60),vec3(.86,.82,.94),grain.g);vec3 gold=mix(vec3(.62,.27,.03),vec3(1.,.88,.42),clamp(grain.g*1.06+(cell.y-.5)*.22,0.,1.));vec3 c=mix(early,gold,day);c+=vec3(1.,.86,.5)*smoothstep(0.,.5,day)*(1.-smoothstep(.5,1.,day))*.6;float gleam=smoothstep(.10,0.,abs(fract(cell.x*.4+cell.y*.1-uTime*.045)-.5));c+=vec3(1.,.9,.6)*gleam*.16*day;gl_FragColor=vec4(c,turn);}` }));
  title.position.set(MIDDLE, y0, depth); title.renderOrder = 6; stage.add(title);
  const top = parseFloat(getComputedStyle($('cover')).paddingTop) || 20, want = tall ? view.w * 0.86 : Math.min(view.w * 0.46, view.h * 0.36 * width / height), goalY = top + (tall ? view.h * 0.15 : height * want / width / 2 + 4) + lift * view.h, scale = want / (spot(y0, depth).u * width); title.scale.setScalar(scale);
  for (let i = 0; i < 30; i++) { const now = spot(title.position.y, depth); title.position.y += (now.py - goalY) / now.u; }
  onUpdate(dt => { if (R() < dt * (2 + uniforms.sun.value * 7)) P().emit({ x: MIDDLE + (R() - 0.5) * 18, y: 1.2 + R() * 3, z: -3 + R() * 5, vx: 0.4 + uniforms.sun.value, vy: 0.2, life: 3.6, size: 0.045, color: uniforms.sun.value > 0.3 ? '#ffe29a' : '#c8c0f0', bright: 1.2, sw: 0.5 }); });
  refs.sky.u.sunOn.value = 0; dawn(1.6); bg((async () => { await wait(0.8); play('star'); await tween(2.2, t => { uniforms.shown.value = t; }, t => t); })());
  let risen = false;
  const reveal = () => { if (risen) return; risen = true; play('light'); play('wind'); bg(tweenEnv(SUNRISE, 3.6)); refs.sky.u.sunOn.value = 0; bg(sunTo(tall ? -0.16 : -0.2, tall ? 0.1 : 0.05, 3.6, 1)); bg(barley.gust(3.6, MIDDLE - 16, MIDDLE + 20)); bg(tween(3.2, t => { uniforms.sun.value = t; barley.uniforms.uBreeze.value = 0.6 + 0.5 * t; })); later(1.2, () => { play('bird'); flock('dove', 5, { y: 6, z: -11, sp: 3.2, s: 0.7 }); }); };
  return { reveal, enter: () => {
    if (uniforms.shown.value < 1) bg(tween(0.6, t => { uniforms.shown.value = Math.max(uniforms.shown.value, t); }));
    reveal(); const from = title.position.y, to = from + lift * view.h / spot(from, depth).u; if (lift) bg(tween(1.8, t => { title.position.y = lerp(from, to, t); })); // 書名升回原來的高度
    return dock({ y: to, z: depth, w: width * scale, h: height * scale * (tall ? 1.5 : 2.6) }, 1.8);
  } };
}
