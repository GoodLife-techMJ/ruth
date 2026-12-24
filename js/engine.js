// 引擎：渲染管線（倒影 → 主場景 → 景深 → 泛光 → 光束 → 調色）、鏡頭、環境光色、協程
import * as THREE from 'three';

export const T = THREE;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export const ABORT = Symbol('abort');

export const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<4;i++){a+=w*vn(p);p=p*2.03+17.7;w*=.5;}return a;}
float bayer(vec2 p){p=mod(floor(p),4.);float a=mod(p.x,2.),b=mod(p.y,2.),c=floor(p.x/2.),d=floor(p.y/2.);float m1=mod(a+b,2.)*2.+b;float m2=mod(c+d,2.)*2.+d;return (m1*4.+m2)/16.;}`;

// ── 環境光色 ──
const col = h => new THREE.Color(h);
export const env = {
  top: col('#000'), mid: col('#000'), bot: col('#000'), top2: col('#05060f'), mid2: col('#0a0d22'), bot2: col('#141a3c'),
  fog: col('#000'), hemi: col('#fff'), ground: col('#444'), key: col('#fff'), deep: col('#000'), shallow: col('#123'), glow: col('#ffe9b0'),
  hemiI: 0, keyI: 0, fogN: 14, fogF: 60, stars: 0, chaos: 0, split: 0, bloom: 0.6, rays: 0, sat: 1, expo: 1, vig: 0.5, dof: 1, hor: 0, foam: 1, spark: 0.4, refl: 0.7, keyX: -6, keyY: 11, keyZ: 7,
};
export const grade = { mul: null }; // 當地的天光：同一個時辰，在不同地方顏色不一樣
const tone = (k, c) => { const m = grade.mul?.[k]; if (m) c.setRGB(Math.min(1, c.r * m[0]), Math.min(1, c.g * m[1]), Math.min(1, c.b * m[2])); return c; };
export function setEnv(p) { for (const k in p) env[k].isColor ? tone(k, env[k].set(p[k])) : env[k] = p[k]; }

// ── 遊戲狀態 / 協程 ──
export const G = { time: 0, dt: 0, run: 0, updates: new Set(), waits: [], paused: false };
export function until(fn) { const run = G.run; return new Promise((ok, no) => G.waits.push({ run, fn, ok, no })); }
export function wait(s) { const t0 = G.time; return until(() => G.time - t0 >= s); }
export function tween(dur, fn, e = ease) { const t0 = G.time; return until(() => { const t = clamp((G.time - t0) / dur); fn(e(t)); return t >= 1; }); }
export function tweenEnv(p, dur = 2, e) {
  const from = {}, to = {};
  for (const k in p) { from[k] = env[k].isColor ? env[k].clone() : env[k]; to[k] = env[k].isColor ? tone(k, col(p[k])) : p[k]; }
  return tween(dur, t => { for (const k in p) env[k].isColor ? env[k].lerpColors(from[k], to[k], t) : env[k] = lerp(from[k], to[k], t); }, e);
}
export function abortAll() { G.run++; const w = G.waits; G.waits = []; w.forEach(q => q.no(ABORT)); G.updates.clear(); }
export const bg = p => { p.catch?.(e => { if (e !== ABORT) console.error(e); }); return p; };
export function onUpdate(fn) { G.updates.add(fn); return () => G.updates.delete(fn); }
function tickWaits() {
  const w = G.waits; G.waits = [];
  for (const q of w) { if (q.run !== G.run) { q.no(ABORT); continue; } let r; try { r = q.fn(); } catch (e) { q.no(e); continue; } r ? q.ok() : G.waits.push(q); }
}

// ── 渲染器 ──
export let renderer, scene, camera, key, hemi, lampA, lampB;
let rtMain, rtRefl, rtDof0, rtDof1, bl = [], rtRay, quad, qScene, qCam, W = 1, H = 1, pr = 1;
export const view = { w: 1, h: 1, portrait: false };
export const rig = { x: 0, y: 0, z: 0, dist: 17, pitch: 13, up: 1.6, shiftX: 0, shake: 0, roll: 0, follow: 4, target: null, minX: -99, maxX: 99, focus: 0, half: 4.7, reserve: 120, res: 120 };
export const refl = { on: true, y: 0, hide: [], matrix: new THREE.Matrix4(), cam: new THREE.PerspectiveCamera(), tex: { value: null } };
export const sunScreen = { pos: new THREE.Vector3(0, 10, -100), on: 0 };
export let quality = 1;

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
let mCoc, mBlur, mDown, mUp, mBright, mRay, mFinal;

export function initRenderer(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(0, 10, 60);
  camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
  key = new THREE.DirectionalLight(0xffffff, 1); key.castShadow = true; key.shadow.mapSize.set(1536, 1536);
  const sc = key.shadow.camera; sc.left = -17; sc.right = 17; sc.top = 15; sc.bottom = -13; sc.near = 1; sc.far = 60; key.shadow.bias = -0.0012; key.shadow.normalBias = 0.03; key.shadow.radius = 1.5;
  hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  lampA = new THREE.PointLight(0xffffff, 0, 16, 1.6); lampB = new THREE.PointLight(0xffffff, 0, 16, 1.6);
  scene.add(key, key.target, hemi, lampA, lampB);
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qScene = new THREE.Scene(); qScene.add(quad); qCam = new THREE.Camera();
  const v2 = () => ({ value: new THREE.Vector2() });
  mCoc = mk(`varying vec2 vUv;uniform sampler2D t,d;uniform float n,f,focus,amt;uniform vec2 px;
    float lin(float z){return n*f/(f-z*(f-n));}
    void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==3?-.5:.5,i<2?-.5:.5)*px;c+=min(texture2D(t,vUv+o).rgb,vec3(6.));}
    float z=lin(texture2D(d,vUv).x);float far=clamp((z-focus-3.5)/20.,0.,.72),near=clamp((focus-3.-z)/7.,0.,1.);
    gl_FragColor=vec4(c*.25,max(far,near)*amt);}`, { t: { value: null }, d: { value: null }, n: { value: 0.5 }, f: { value: 400 }, focus: { value: 17 }, amt: { value: 1 }, px: v2() });
  mBlur = mk(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float R;
    void main(){vec4 c0=texture2D(t,vUv);vec3 s=c0.rgb;float w=1.;float r0=c0.a*R;
    for(int i=1;i<=20;i++){float a=float(i)*2.39996,r=sqrt(float(i)/20.)*R;vec4 c=texture2D(t,vUv+vec2(cos(a),sin(a))*r*px);
      float k=smoothstep(r-1.5,r+1.5,max(c.a*R,min(r0,c.a*R+2.)));s+=c.rgb*k;w+=k;}
    gl_FragColor=vec4(s/w,c0.a);}`, { t: { value: null }, px: v2(), R: { value: 9 } });
  mBright = mk(`varying vec2 vUv;uniform sampler2D t;void main(){vec3 c=min(texture2D(t,vUv).rgb,vec3(5.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.84,1.5,l),1.);}`, { t: { value: null } });
  mDown = mk(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(c/8.,1.);}`, { t: { value: null }, px: v2() });
  mUp = mk(`varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);
    c+=texture2D(t,vUv+vec2(-2.,0.)*px).rgb+texture2D(t,vUv+vec2(2.,0.)*px).rgb+texture2D(t,vUv+vec2(0.,2.)*px).rgb+texture2D(t,vUv+vec2(0.,-2.)*px).rgb;
    c+=2.*(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb);
    gl_FragColor=vec4(c/12.*k+texture2D(b,vUv).rgb,1.);}`, { t: { value: null }, b: { value: null }, px: v2(), k: { value: 1 } });
  mRay = mk(`varying vec2 vUv;uniform sampler2D t;uniform vec2 c;uniform float k;void main(){vec2 d=(vUv-c)*(1./26.)*.92;vec2 p=vUv;float w=1.;vec3 s=vec3(0.);
    for(int i=0;i<26;i++){p-=d;s+=texture2D(t,p).rgb*w;w*=.945;}gl_FragColor=vec4(s/26.*k,1.);}`, { t: { value: null }, c: v2(), k: { value: 1 } });
  mFinal = mk(`varying vec2 vUv;uniform sampler2D t,dof,blm,ray;uniform float bloom,sat,expo,vig,time,rayK,white,black;uniform vec3 tint;${NOISE}
    vec3 s(vec3 c){return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
    void main(){vec4 b=texture2D(dof,vUv);vec3 c=mix(texture2D(t,vUv).rgb,b.rgb,smoothstep(.06,.34,b.a));
    c+=texture2D(blm,vUv).rgb*bloom;c+=texture2D(ray,vUv).rgb*rayK;c*=expo;
    float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);
    vec3 e=max(c-.62,0.);c=min(c,.62)+.38*(1.-exp(-e/.38));
    vec2 q=vUv-.5;c*=1.-vig*smoothstep(.18,.95,dot(q,q)*2.2);
    c=mix(c,tint,white);c*=1.-black;
    c=s(c);c+=(h21(vUv*917.+fract(time))-.5)*.014;gl_FragColor=vec4(c,1.);}`,
    { t: { value: null }, dof: { value: null }, blm: { value: null }, ray: { value: null }, bloom: { value: 0.6 }, sat: { value: 1 }, expo: { value: 1 }, vig: { value: 0.5 }, time: { value: 0 }, rayK: { value: 0 }, white: { value: 0 }, black: { value: 0 }, tint: { value: new THREE.Color('#fff6dc') } });
  resize();
}
export const flash = { white: 0, black: 0, tint: new THREE.Color('#fff6dc') };

export function setQuality(q) { quality = q; resize(); }
export function resize() {
  const el = renderer.domElement, w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
  view.w = w; view.h = h; view.portrait = h > w;
  pr = Math.min(devicePixelRatio || 1, w * h > 1e6 ? 1.5 : 2) * quality;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  W = Math.max(2, Math.floor(w * pr)); H = Math.max(2, Math.floor(h * pr));
  const mkRT = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  [rtMain, rtRefl, rtDof0, rtDof1, rtRay, ...bl.flat()].forEach(r => r?.dispose());
  rtMain = mkRT(W, H, { depthBuffer: true }); rtMain.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
  rtRefl = mkRT(W * 0.5, H * 0.5, { depthBuffer: true }); refl.tex.value = rtRefl.texture;
  rtDof0 = mkRT(W / 2, H / 2); rtDof1 = mkRT(W / 2, H / 2); rtRay = mkRT(W / 4, H / 4);
  bl = []; for (let i = 0; i < 5; i++) bl.push([mkRT(W >> (i + 2), H >> (i + 2)), mkRT(W >> (i + 2), H >> (i + 2))]);
  camera.aspect = w / h; camera.fov = view.portrait ? 40 : 30; camera.updateProjectionMatrix();
}
export function camDist() { const t = Math.tan(camera.fov * Math.PI / 360); return Math.max(rig.dist, rig.half / (t * camera.aspect)); }

const tmp = new THREE.Vector3(), tv4 = new THREE.Vector4(), pl = new THREE.Plane();
function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qScene, qCam); }

export function updateCamera(dt) {
  if (rig.target) { const p = rig.target, k = 1 - Math.exp(-rig.follow * dt); rig.x = lerp(rig.x, clamp(p.x, rig.minX, rig.maxX) + rig.shiftX, k); rig.y = lerp(rig.y, p.y, k); rig.z = lerp(rig.z, p.z, k); }
  const d = camDist(), a = rig.pitch * Math.PI / 180, sh = rig.shake;
  const jx = sh ? (Math.sin(G.time * 47) + Math.sin(G.time * 71)) * 0.06 * sh : 0, jy = sh ? Math.sin(G.time * 59) * 0.08 * sh : 0;
  rig.res = lerp(rig.res, rig.reserve, 1 - Math.exp(-6 * dt));
  // 人物的腳永遠落在字幕上緣之上：把「可用高度」換算成鏡頭能抬多高
  const ppu = view.h / (2 * d * Math.tan(camera.fov * Math.PI / 360)), room = (view.h / 2 - rig.res - 22) / ppu / Math.cos(a) - 0.95;
  const up = Math.min(view.portrait ? rig.up * 0.75 + 2 : rig.up, room), ty = rig.y + 0.9;
  camera.position.set(rig.x + jx, ty + Math.sin(a) * d + jy, rig.z + Math.cos(a) * d);
  camera.lookAt(rig.x + jx, ty + up, rig.z); if (rig.roll) camera.rotateZ(rig.roll);
  camera.updateMatrixWorld(); rig.focus = d;
}
export function snapCamera() { rig.res = rig.reserve; if (rig.target) { rig.x = clamp(rig.target.x, rig.minX, rig.maxX) + rig.shiftX; rig.y = rig.target.y; rig.z = rig.target.z; } }

function renderReflection() {
  const rc = refl.cam; rc.fov = camera.fov; rc.aspect = camera.aspect; rc.near = camera.near; rc.far = camera.far;
  // 以水面為鏡，把相機翻到水下
  tmp.copy(camera.position); tmp.y = 2 * refl.y - tmp.y; rc.position.copy(tmp);
  const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); look.y *= -1;
  rc.up.set(0, 1, 0); rc.lookAt(tmp.add(look)); rc.updateMatrixWorld(); rc.projectionMatrix.copy(camera.projectionMatrix); rc.projectionMatrix.elements[9] *= -1; /* 畫面上下平移時，鏡中的平移方向相反 */
  refl.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
  // 斜裁切面：水面以下不入鏡
  pl.set(new THREE.Vector3(0, 1, 0), -refl.y + 0.02).applyMatrix4(rc.matrixWorldInverse);
  const P = rc.projectionMatrix, e = P.elements; tv4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
  const q = new THREE.Vector4((Math.sign(tv4.x) + e[8]) / e[0], (Math.sign(tv4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  tv4.multiplyScalar(2 / tv4.dot(q)); e[2] = tv4.x; e[6] = tv4.y; e[10] = tv4.z + 1; e[14] = tv4.w;
  rc.projectionMatrixInverse.copy(P).invert();
  const vis = refl.hide.map(o => o.visible); refl.hide.forEach(o => o.visible = false);
  renderer.setRenderTarget(rtRefl); renderer.clear(); renderer.render(scene, rc);
  refl.hide.forEach((o, i) => o.visible = vis[i]);
}

export function render() {
  const e = env;
  scene.fog.color.copy(e.fog); scene.fog.near = rig.focus + e.fogN; scene.fog.far = rig.focus + e.fogF;
  hemi.color.copy(e.hemi); hemi.groundColor.copy(e.ground); hemi.intensity = e.hemiI; key.color.copy(e.key); key.intensity = e.keyI;
  const sx = Math.round(rig.x * 2) / 2; key.target.position.set(sx, rig.y, rig.z - 2); key.position.set(sx + e.keyX * 2, rig.y + e.keyY * 2, rig.z - 2 + e.keyZ * 2); key.target.updateMatrixWorld();
  renderer.shadowMap.needsUpdate = true;
  if (refl.on) renderReflection();
  renderer.setRenderTarget(rtMain); renderer.clear(); renderer.render(scene, camera);
  let u = mCoc.uniforms; u.t.value = rtMain.texture; u.d.value = rtMain.depthTexture; u.focus.value = rig.focus; u.amt.value = e.dof; u.px.value.set(1 / W, 1 / H); pass(mCoc, rtDof0);
  u = mBlur.uniforms; u.t.value = rtDof0.texture; u.px.value.set(2 / W, 2 / H); u.R.value = Math.max(4, H / 2 * 0.0115); pass(mBlur, rtDof1);
  mBright.uniforms.t.value = rtDof0.texture; pass(mBright, bl[0][0]);
  for (let i = 1; i < 5; i++) { const s = bl[i - 1][0]; mDown.uniforms.t.value = s.texture; mDown.uniforms.px.value.set(0.5 / s.width * 1.5, 0.5 / s.height * 1.5); pass(mDown, bl[i][0]); }
  let prev = bl[4][0];
  for (let i = 3; i >= 0; i--) { u = mUp.uniforms; u.t.value = prev.texture; u.b.value = bl[i][0].texture; u.px.value.set(0.5 / prev.width, 0.5 / prev.height); u.k.value = 0.95; pass(mUp, bl[i][1]); prev = bl[i][1]; }
  let rk = 0;
  if (e.rays > 0.01) {
    tmp.copy(sunScreen.pos).project(camera);
    if (tmp.z < 1) { mRay.uniforms.t.value = bl[1][1].texture; mRay.uniforms.c.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5); mRay.uniforms.k.value = 1; pass(mRay, rtRay); rk = e.rays; }
  }
  u = mFinal.uniforms; u.t.value = rtMain.texture; u.dof.value = rtDof1.texture; u.blm.value = prev.texture; u.ray.value = rtRay.texture; u.rayK.value = rk; u.bloom.value = e.bloom; u.sat.value = e.sat; u.expo.value = e.expo; u.vig.value = e.vig; u.time.value = G.time; u.white.value = flash.white; u.black.value = flash.black; u.tint.value.copy(flash.tint); pass(mFinal, null);
}

export function step(dt) {
  G.dt = dt; G.time += dt;
  for (const f of [...G.updates]) f(dt);
  tickWaits(); updateCamera(dt);
}
