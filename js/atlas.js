// 列國的地圖：照著真實的海岸線、山脈和大河做成一塊可以走、也可以坐船的立體地圖
import { T, G, onUpdate, rig, view } from './engine.js';
import { stage, shared, groundAt } from './world.js';






// ── 海與島（經度、緯度）──
export class Glows {
  constructor(n = 3600) {
    const q = new T.PlaneGeometry(1, 1), g = this.g = new T.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.n = 0; this.max = n; const A = (k, s) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.aP = A('aP', 4); this.aC = A('aC', 4); g.instanceCount = 0; this.u = { uTime: shared.uTime, zoom: { value: 1 }, k: { value: 1 } };
    const m = new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec4 aP,aC;uniform float uTime,zoom;varying vec2 q;varying vec3 c;varying float a,big;void main(){float t=clamp((uTime-aP.w)*2.2,0.,1.);big=step(1.,aC.w);q=position.xy;c=aC.rgb;float tw=1.+.12*sin(uTime*7.+aP.x*3.+aP.z*5.);a=t*(big>.5?tw:.72+.28*sin(uTime*2.4-aP.w*5.));float s=aC.w*(big>.5?zoom*(1.+1.4*(1.-t)*step(.001,t)):mix(1.,zoom,.8));vec4 v=modelViewMatrix*vec4(aP.xyz,1.);v.xy+=position.xy*s*step(.001,t);v.z+=big*.4;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec2 q;varying vec3 c;varying float a,big;uniform float k;void main(){if(big<.5){gl_FragColor=vec4(c*a*k*1.15,1.);return;}vec2 p=(floor(q*22.)+.5)/22.;float r=length(p)*2.;float g=pow(max(0.,1.-r),2.4)*.85+step(r,.16)*1.5+step(r,.3)*.45;gl_FragColor=vec4(mix(c,vec3(1.,.95,.8),step(r,.16)*.7)*g*a*k,1.);}` });
    const o = this.mesh = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 12; stage.add(o); onUpdate(() => this.u.zoom.value = Math.max(1, Math.pow(rig.half / (view.portrait ? 9 : 12), 0.72)));
  }
  add(x, y, z, c, t, s) { if (this.n >= this.max) return; const i = this.n++, k = new T.Color(c); this.aP.setXYZW(i, x, y, z, t); this.aC.setXYZW(i, k.r, k.g, k.b, s); this.aP.needsUpdate = this.aC.needsUpdate = true; this.g.instanceCount = this.n; }
  light(x, z, c, t = G.time, s = 2.4) { this.add(x, Math.max(0, groundAt(x, z)) + 0.42, z, c, t, s); }
  path(a, b, c, t, d, { bend = 0.12, step = 0.5, via = [] } = {}) { // 從 a 走到 b 的一串光點，d 秒走完
    const pts = [a, ...via, b], P2 = []; for (let i = 0; i < pts.length - 1; i++) { const [p, q] = [pts[i], pts[i + 1]], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), n = Math.max(2, Math.round(l / step)); for (let k = i ? 1 : 1; k <= n; k++) { const s = k / n, o = Math.sin(s * Math.PI) * bend * l; P2.push([p[0] + dx * s - dz / l * o, p[1] + dz * s + dx / l * o]); } } P2.forEach(([x, z], i) => { if (i < P2.length - 1) this.add(x, Math.max(0.02, groundAt(x, z)) + 0.14, z, c, t + d * i / P2.length, 0.17); }); return P2;
  }
}
// ── 搭起整張地圖 ──
// 一個族的落腳處：光沿著路線走過去，到了就升起火、搭起帳棚，名字亮出來
// ── 迦南：走近來看的那一小塊 ──
