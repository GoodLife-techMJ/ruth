// 世界零件：天空、水面、地形、像素立牌、花草、粒子、光柱、體素大字
import { grade, T, G, env, scene, refl, NOISE, clamp, lerp, smooth, tween, rig, view, renderer } from './engine.js';
import { art, tiles, floraAtlas, ridge, rng } from './art.js';
import { ground } from './places.js';
export const place = { cur: null }; // 現在這一幕在哪裡（places.js）

export const PX = 16;
const texCache = new Map();
export function texOf(cv, { repeat = false, mip = true } = {}) {
  if (texCache.has(cv)) return texCache.get(cv);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.NearestFilter; t.generateMipmaps = mip; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  texCache.set(cv, t); return t;
}
const uTime = { value: 0 }, uHero = { value: new T.Vector3() };
export const shared = { uTime, uHero };

// 目前這一幕的所有物件都掛在 stage 底下，換幕時整組清掉
export let stage = new T.Group();
export const refs = { sky: null, water: null, terrain: null, parts: null };
export function newStage() {
  place.cur = null; grade.mul = null;
  if (stage.parent) scene.remove(stage);
  refs.terrain?.mtex.dispose(); refs.terrain?.htex.dispose();
  stage.traverse(o => { if (o.isMesh || o.isPoints) { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m?.dispose()); o.customDepthMaterial?.dispose(); if (o.isInstancedMesh) o.dispose(); } });
  stage = new T.Group(); scene.add(stage); refl.hide = []; refl.on = false; refs.water = refs.terrain = null; hero.ground = null;
  return stage;
}
export const hero = { ground: null };

// ── 天空 ──
export function makeSky() {
  const u = { uTime, top: { value: env.top }, mid: { value: env.mid }, bot: { value: env.bot }, top2: { value: env.top2 }, mid2: { value: env.mid2 }, bot2: { value: env.bot2 }, glow: { value: env.glow },
    stars: { value: 0 }, chaos: { value: 0 }, split: { value: 0 }, splitA: { value: 0 }, hor: { value: 0 }, sunDir: { value: new T.Vector3(0, 0.3, -1) }, sunOn: { value: 0 }, moonDir: { value: new T.Vector3(0.4, 0.4, -1) }, moonOn: { value: 0 }, wave: { value: 0 }, waveDir: { value: new T.Vector3(0, 0.02, -1) }, res: { value: 2 } };
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*50.,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;uniform float uTime,stars,chaos,split,splitA,hor,sunOn,moonOn,wave,res;uniform vec3 top,mid,bot,top2,mid2,bot2,glow,sunDir,moonDir,waveDir;${NOISE}
    vec3 grad(float y,vec3 a,vec3 b,vec3 c){float s=clamp(y/.5,0.,1.);s=(floor(s*26.+bayer(gl_FragCoord.xy/res)*1.)/26.);return s<.3?mix(c,b,s/.3):mix(b,a,(s-.3)/.7);}
    void main(){vec3 d=normalize(vD);d.y+=hor;d=normalize(d);
      vec2 a=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));vec2 q=floor(a*260.)/260.;
      vec3 c=grad(max(q.y,0.),top,mid,bot);
      if(split>0.){float n=(vn(q*9.+vec2(0.,uTime*.08))-.5)*.22;vec3 n2=grad(max(q.y,0.),top2,mid2,bot2);float s=q.x-splitA+n+(bayer(gl_FragCoord.xy/res)-.5)*.07;float k=smoothstep(-.09,.09,s-.02);c=mix(c,mix(c,n2,k),split);c+=glow*exp(-abs(s)*11.)*.16*split;}
      if(chaos>0.){float f=fbm(q*vec2(5.,9.)+vec2(uTime*.05,uTime*-.03)+fbm(q*7.+uTime*.04)*1.6);c+=mix(vec3(.02,.03,.075),vec3(.1,.085,.19),f)*pow(f,2.2)*chaos*2.4;}
      if(stars>0.){vec2 g=a*vec2(74.,74.),i=floor(g);float h=h21(i),on=step(1.-.12*stars,h);vec2 o=vec2(h21(i+3.),h21(i+7.))*.7+.15;vec2 z=abs(fract(g)-o);float big=step(.965,h21(i+11.));float s=step(max(z.x,z.y),.055+big*.03)+big*step(min(z.x,z.y),.022)*step(max(z.x,z.y),.2)*.7;
        float tw=.65+.35*sin(uTime*(1.+h*4.)+h*90.);vec3 sc=mix(vec3(.7,.83,1.),vec3(1.,.87,.68),h21(i+5.));
        float mw=exp(-pow((a.y-.28-a.x*.35+(fbm(q*5.)-.5)*.22)*5.,2.));c+=sc*s*on*tw*1.5*smoothstep(.0,.14,a.y);c+=vec3(.14,.17,.34)*mw*fbm(q*13.)*stars*.62*smoothstep(0.,.2,a.y);}
      if(sunOn>0.){vec3 sd=normalize(sunDir);vec2 sa=vec2(atan(sd.x,-sd.z),asin(sd.y));vec2 e=(floor((a-sa)*170.)+.5)/170.;float r=length(e);float disc=step(r,.062);float ang=atan(e.y,e.x);float ray=step(.35,sin(ang*12.+uTime*.25))*step(r,.1)*step(.072,r);
        c+=glow*(exp(-r*7.)*.10+exp(-r*22.)*.22)*sunOn;c=mix(c,vec3(1.18,.92,.36)+vec3(.0,.12,.3)*step(r,.044),disc*sunOn);c=mix(c,vec3(1.1,.86,.4),ray*.85*sunOn);}
      if(moonOn>0.){vec3 sd=normalize(moonDir);vec2 sa=vec2(atan(sd.x,-sd.z),asin(sd.y));vec2 e=(floor((a-sa)*190.)+.5)/190.;float r=length(e);float disc=step(r,.045);float cr=vn(e*90.+4.);vec3 mc=mix(vec3(.8,.86,.98),vec3(.46,.55,.8),step(.55,cr));mc=mix(mc,vec3(.36,.44,.72),step(.036,length(e+vec2(.012,-.012))));
        c+=vec3(.45,.56,.95)*(exp(-r*10.)*.22+exp(-r*38.)*.22)*moonOn;c=mix(c,mc,disc*moonOn);}
      if(wave>0.){float r=acos(clamp(dot(d,normalize(waveDir)),-1.,1.));float R=wave*3.6;c+=glow*(smoothstep(R,R-.9,r)*.0+exp(-abs(r-R)*7.)*1.2)*(1.-wave)+glow*exp(-r*4.)*1.5*sin(min(wave*1.6,1.)*3.14159);}
      if(q.y<0.)c=mix(c,c*.7,clamp(-q.y*4.,0.,1.));
      gl_FragColor=vec4(max(c,0.),1.);}` });
  const s = new T.Mesh(new T.BoxGeometry(2, 2, 2), m); s.frustumCulled = false; s.renderOrder = -100; s.u = u; scene.add(s); refs.sky = s; return s;
}

// ── 水面 ──
export const RIP = 10; const rips = Array.from({ length: RIP }, () => new T.Vector4(0, 0, -99, 0)); let ripI = 0;
export function ripple(x, z, amp = 1) { rips[ripI = (ripI + 1) % RIP].set(x, z, G.time, amp); }
export function makeWater({ y = 0, size = 260, ceiling = false, heightTex = null, hBox = null, alpha = 1, z = -60 } = {}) {
  const u = { uTime, deep: { value: env.deep }, shallow: { value: env.shallow }, key: { value: env.key }, glow: { value: env.glow }, fogC: { value: env.fog }, fogA: { value: 10 }, fogB: { value: 60 }, tR: refl.tex, mR: { value: refl.matrix }, rip: { value: rips }, spark: { value: 0.4 }, rf: { value: 0.7 }, amb: { value: 1 }, split: { value: 0 }, alpha: { value: alpha }, spirit: { value: new T.Vector4(0, 0, 0, 0) }, tH: { value: heightTex }, hBox: { value: hBox || new T.Vector4(0, 0, 1, 1) }, hasH: { value: heightTex ? 1 : 0 }, rise: { value: 1 }, foam: { value: 1 }, wob: { value: 1 }, front: { value: 999 }, flow: { value: 0 }, bank: { value: -6 }, gap: { value: new T.Vector2(0, 0) } }; // gap：分開的海，中間留一條路
  const m = new T.ShaderMaterial({ uniforms: u, transparent: alpha < 1 || ceiling, side: ceiling ? T.DoubleSide : T.FrontSide, fog: false,
    vertexShader: 'varying vec3 vW;varying float vZ;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader: `varying vec3 vW;varying float vZ;uniform float uTime,fogA,fogB,spark,rf,amb,split,alpha,hasH,rise,foam,wob,front,flow,bank;uniform vec2 gap;uniform vec3 deep,shallow,key,glow,fogC;uniform sampler2D tR,tH;uniform mat4 mR;uniform vec4 rip[${RIP}],spirit,hBox;${NOISE}
    void main(){vec2 p=(floor(vW.xz*16.)+.5)/16.;float far=smoothstep(18.,70.,vZ);float ahead=-1.;
      if(gap.x>0.&&p.y<gap.y&&abs(p.x)<gap.x+.2)discard;
      if(front<900.){vec2 fb=(p-hBox.xy)/hBox.zw;if(fb.x>0.&&fb.x<1.&&fb.y>0.&&fb.y<1.){ahead=p.x+max(0.,bank-p.y)*1.1-front+(vn(p*1.3)-.5)*1.6;if(ahead>0.)discard;}}
      vec2 a=p*vec2(.55,1.5);if(flow>0.){vec2 dir=p.y<bank?vec2(.1,1.6):vec2(-1.5,.0);a+=dir*uTime*flow;}float n1=vn(a+vec2(uTime*.35,uTime*.12)),n2=vn(a*2.3-vec2(uTime*.28,-uTime*.2)),n3=vn(p*vec2(.18,.5)+uTime*.07);
      float h=n1*.55+n2*.3+n3*.35;vec2 g=vec2(vn(a+vec2(uTime*.35+.4,uTime*.12))-n1,vn(a+vec2(uTime*.35,uTime*.12+.4))-n1);
      float ring=0.;for(int i=0;i<${RIP};i++){float t=uTime-rip[i].z;if(t<0.||t>2.6)continue;vec2 d=p-rip[i].xy;d.y*=1.15;float r=length(d),w=t*1.35;float k=exp(-pow((r-w)*5.,2.))+.55*exp(-pow((r-w*.62)*6.,2.));k*=(1.-t/2.6)*rip[i].w;ring+=k;g+=normalize(d+1e-4)*k*.35;}
      vec3 V=normalize(cameraPosition-vW);float fr=clamp(pow(1.-abs(V.y),2.2)*1.1+.12,0.,1.);
      vec3 c=mix(deep,shallow,smoothstep(.35,.95,h))*amb;
      ${ceiling ? 'c=mix(shallow,deep,smoothstep(.3,.8,h))*amb;float ca=smoothstep(.46,.5,n1)*smoothstep(.56,.5,n1);c+=glow*ca*.5*spark;' : `
      vec4 q=mR*vec4(p.x,vW.y,p.y,1.);vec2 uv=q.xy/q.w+g*vec2(.05,.09)*wob*(1.-far*.7);vec3 R=texture2D(tR,clamp(uv,.002,.998)).rgb;c=mix(c,R,fr*rf);
      float sp=step(.80,n2*.6+n1*.5+h21(p*3.1+floor(uTime*3.))*.07)*(1.-far);c+=mix(key,glow,.4)*sp*spark*.4;`}
      c+=mix(shallow,glow,.35)*ring*.55*(amb*.5+.5);
      if(spirit.w>0.){vec2 d=(p-spirit.xy)*vec2(.55,1.);float r=length(d);float b=exp(-r*r*.10)*(.35+.9*smoothstep(.4,.75,n1*.6+n2*.5));c+=glow*b*spirit.w;}
      if(hasH>0.){vec2 uv=(p-hBox.xy)/hBox.zw;if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){float s=texture2D(tH,uv).r;float edge=s+(n1-.5)*.22+sin(uTime*.9+n3*7.)*.07;float f1=smoothstep(.52,.56,edge),f2=smoothstep(.34,.37,edge)*(1.-smoothstep(.40,.43,edge));c=mix(c,mix(shallow*1.5,vec3(1.),.35)*amb,clamp(smoothstep(.08,.6,s)*.5,0.,1.)*rise);c=mix(c,vec3(.95,1.,1.)*amb,(f1*.7+f2*.35)*foam*rise);}}
      if(front<900.&&ahead>-1.1&&ahead<=0.)c=mix(c,vec3(.95,1.,1.)*amb,smoothstep(-1.1,-.1,ahead)*.85);
      float fg=smoothstep(fogA,fogB,vZ);c=mix(c,fogC,fg);
      gl_FragColor=vec4(c,alpha${ceiling ? '*(1.-fg*.2)' : ''});}` });
  const w = new T.Mesh(new T.PlaneGeometry(size, size), m); w.rotation.x = ceiling ? Math.PI / 2 : -Math.PI / 2; w.position.set(0, y, z); w.u = u; w.renderOrder = ceiling ? 5 : -1; stage.add(w);
  if (!ceiling) { refl.on = true; refl.y = y; refs.water = w; } refl.hide.push(w); return w;
}

// ── 像素立牌（角色 / 動物 / 樹）──
const birthGLSL = `uniform float uBirth;uniform vec2 uPx;uniform vec3 uEdge,uTint;uniform float uGlowK,uClay,uLit;
float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`;
export function spriteMat(cv, o = {}) {
  const map = texOf(cv), n = cv.n || 1;
  const u = { uTime, uHero, uFrame: { value: 0 }, uFrames: { value: n }, uFlip: { value: 0 }, uBirth: { value: o.birth ?? 1 }, uPx: { value: new T.Vector2(cv.fw || cv.width, cv.fh || cv.height) }, uEdge: { value: new T.Color(o.edge || '#ffd98a') }, uTint: { value: new T.Color(0, 0, 0) }, uGlowK: { value: 1 }, uClay: { value: o.clay || 0 }, uSway: { value: o.sway || 0 }, uLit: { value: o.lit || 0 } };
  const m = new T.MeshLambertMaterial({ map, alphaTest: 0.5, side: T.DoubleSide, transparent: false });
  const uvPatch = `#include <uv_vertex>\n vMapUv.x=((uFlip>.5?1.-uv.x:uv.x)+uFrame)/uFrames;`;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'uniform float uFrame,uFrames,uFlip,uTime,uSway;varying vec2 vU;\n' + s.vertexShader.replace('#include <uv_vertex>', uvPatch + 'vU=uv;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(0.,.72,.7));').replace('#include <begin_vertex>', 'vec3 transformed=position;float sw=uv.y*uv.y*uSway;transformed.x+=floor(sin(uTime*1.1+modelMatrix[3].x*1.7+uv.y*2.)*sw*16.+.5)/16.;');
    s.fragmentShader = 'varying vec2 vU;' + birthGLSL + '\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 pc=floor(vU*uPx);float th=uBirth*1.7-hh(pc)*.35-pc.y/uPx.y*.35-length(pc/uPx-.5)*.5;if(uBirth<1.&&th<0.)discard;
      if(uClay>0.){float cl=dot(diffuseColor.rgb,vec3(.35,.5,.15));vec3 cc=mix(vec3(.10,.045,.022),vec3(.62,.36,.19),pow(cl,.62))*(.86+.28*hh(pc+3.));float ck=smoothstep(0.,.22,length(pc/uPx-vec2(.2,.5))*.9-(1.-uClay)*1.22+.22);diffuseColor.rgb=mix(diffuseColor.rgb,cc,ck);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(uBirth<1.)totalEmissiveRadiance+=uEdge*(1.-smoothstep(0.,.45,th))*2.2*(1.-smoothstep(.8,1.,uBirth));totalEmissiveRadiance+=uTint+diffuseColor.rgb*uLit;`);
  };
  m.customProgramCacheKey = () => 'sprite3'; m.u = u;
  const d = new T.MeshDepthMaterial({ map, alphaTest: 0.5, side: T.DoubleSide });
  d.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'uniform float uFrame,uFrames,uFlip;\n' + s.vertexShader.replace('#include <uv_vertex>', uvPatch); s.fragmentShader = 'uniform float uBirth;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if(uBirth<.55)discard;'); };
  d.customProgramCacheKey = () => 'spriteD1'; m.depth = d; return m;
}
export class Actor {
  constructor(name, x = 0, z = 0, o = {}) {
    this.name = name; this.cv = art(name); const w = this.cv.fw / PX * (o.scale || 1), h = this.cv.fh / PX * (o.scale || 1);
    const g = new T.PlaneGeometry(w, h); g.translate(0, h / 2 - (o.sink ?? 1 / PX), 0);
    this.mat = spriteMat(this.cv, o); this.u = this.mat.u; this.mesh = new T.Mesh(g, this.mat); this.mesh.castShadow = o.shadow ?? true; this.mesh.receiveShadow = false; this.mesh.customDepthMaterial = this.mat.depth;
    this.w = w; this.h = h; this.p = this.mesh.position; this.p.set(x, o.y ?? groundAt(x, z), z); this.fps = o.fps ?? 6; this.t = Math.random() * 4; this.anim = o.anim ?? false; this.flip = o.flip || false; stage.add(this.mesh);
  }
  setArt(name) { if (this.name === name) return; this.name = name; this.cv = art(name); this.mat.map = texOf(this.cv); this.mat.depth.map = this.mat.map; }
  frame(dt) { if (this.anim) this.t += dt * this.fps; else this.t = 0; this.u.uFrame.value = Math.floor(this.t) % this.cv.n; this.u.uFlip.value = this.flip ? 1 : 0; }
  birth(d = 1.6) { this.u.uBirth.value = 0.001; return tween(d, t => this.u.uBirth.value = t, t => t); }
  remove() { stage.remove(this.mesh); }
}
export function groundAt(x, z) { return refs.terrain ? refs.terrain.height(x, z) : 0; }

// ── 地形 ──
let tileTex;
const tileBy = {}, tt = () => { const k = place.cur?.g; if (!k) return tileTex ||= Object.fromEntries(Object.entries(tiles()).map(([k, c]) => [k, texOf(c, { repeat: true })])); return tileBy[k] ||= Object.fromEntries(Object.entries(tiles(ground(k))).map(([k, c]) => [k, texOf(c, { repeat: true })])); };
export function lawn(x0, x1, z0, z1, y, tex = 'grass') { // 鏡頭退得很遠時，接在地形前面的一片草地
  const g = new T.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 4, uv.getY(i) * (z1 - z0) / 4);
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: tt()[tex] })); m.receiveShadow = true; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); stage.add(m); return m;
}
export function makeTerrain({ x0 = -26, z0 = -16, w = 60, d = 28, h, green = 0, rise = 1, origin = [0, 0], sandTo = 0.32 }) {
  const hk = place.cur?.hill ?? 1; if (hk !== 1) { const h0 = h; h = (x, z) => { const y = h0(x, z); return z < -7 && y > 0.75 ? 0.75 + (y - 0.75) * hk : y; }; } // 平原就平，曠野就崎嶇
  const H = new Float32Array(w * d); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) H[j * w + i] = Math.round(h(x0 + i + 0.5, z0 + j + 0.5) * 4) / 4;
  const at = (i, j) => H[clamp(j, 0, d - 1) * w + clamp(i, 0, w - 1)];
  const pos = [], nor = [], til = [], idx = []; const B = -6;
  const face = (a, n, c) => { const k = pos.length / 3; for (const v of a) { pos.push(...v); nor.push(...n); til.push(...c); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const y = at(i, j); if (y < -1.4) continue; const x = x0 + i, z = z0 + j, c = [x + 0.5, z + 0.5, y];
    face([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z], [x, y, z]], [0, 1, 0], c);
    const side = (ny, a, b, n) => { if (ny < y || rise < 1) face([[a[0], B, a[1]], [b[0], B, b[1]], [b[0], y, b[1]], [a[0], y, a[1]]], n, c); };
    side(j === d - 1 ? -9 : at(i, j + 1), [x, z + 1], [x + 1, z + 1], [0, 0, 1]); side(i === w - 1 ? -9 : at(i + 1, j), [x + 1, z + 1], [x + 1, z], [1, 0, 0]); side(i === 0 ? -9 : at(i - 1, j), [x, z], [x, z + 1], [-1, 0, 0]);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('aT', new T.Float32BufferAttribute(til, 3)); g.setIndex(idx);
  // 綠意遮罩：老師 / 玩家走過的地方會「長出」青草
  const MS = 4, mw = w * MS, md = d * MS, mask = new Uint8Array(mw * md); if (green) mask.fill(255);
  const mtex = new T.DataTexture(mask, mw, md, T.RedFormat, T.UnsignedByteType); mtex.magFilter = mtex.minFilter = T.LinearFilter; mtex.unpackAlignment = 1; mtex.needsUpdate = true;
  const u = { ...{ uTime }, tG: { value: tt().grass }, tD: { value: tt().dirt }, tS: { value: tt().sand }, tE: { value: tt().side }, tM: { value: mtex }, box: { value: new T.Vector4(x0, z0, w, d) }, uRise: { value: rise }, uO: { value: new T.Vector2(...origin) }, sandTo: { value: sandTo }, wet: { value: 0 }, eg: { value: place.cur?.g ? new T.Color(ground(place.cur.g).leaf[0]) : new T.Color().setRGB(0.12, 0.3, 0.09) } };
  const m = new T.MeshLambertMaterial({ color: 0xffffff });
  const riseGLSL = `float rk=uRise>=1.?1.:smoothstep(0.,1.,clamp((uRise*48.-distance(aT.xy,uO))/9.,0.,1.));`;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec3 aT;uniform float uRise;uniform vec2 uO;varying vec3 vP,vN;varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;${riseGLSL}transformed.y-=(1.-rk)*(4.6+max(0.,aT.z));vP=position;vN=normal;vH=aT.z;`);
    s.fragmentShader = `uniform sampler2D tG,tD,tS,tE,tM;uniform vec4 box;uniform vec3 eg;uniform float sandTo,uTime,wet;varying vec3 vP,vN;varying float vH;${NOISE}\n` + s.fragmentShader.replace('#include <map_fragment>', `
      vec3 q=(floor(vP*16.-vN*.01)+.5)/16.;vec2 mu=(q.xz-box.xy)/box.zw;float nz=vn(q.xz*3.1)*.5+h21(floor(q.xz*16.))*.3;
      float gr=texture2D(tM,mu).r;bool sand=vH+(vn(q.xz*.9)-.5)*.35<sandTo;float gk=(gr*1.45-nz-.12)*(sand?0.:1.);bool isG=gk>.18;
      vec3 c;if(vN.y>.5){vec2 t=vP.xz/4.;c=texture2D(tD,t).rgb;if(sand)c=texture2D(tS,t).rgb;if(isG)c=texture2D(tG,t).rgb;else if(gk>.02)c=mix(c,eg,.55);
        c*=.9+.2*vn(q.xz*.23+7.);}
      else{vec2 t=vec2(abs(vN.x)>.5?vP.z:vP.x,vP.y)/4.;c=texture2D(tE,t).rgb*(vH<sandTo?vec3(1.35,1.25,1.05):vec3(1.));float dy=vH-q.y;float lip=.16+.12*step(.5,h21(vec2(floor((vP.x+vP.z)*16.),3.)));if(isG&&dy<lip)c=texture2D(tG,t).rgb*.82;else if(isG&&dy<lip+.07)c*=.55;c*=mix(.62,1.,smoothstep(0.,2.,vP.y+.6));}
      if(wet>0.)c*=mix(vec3(1.),vec3(.5,.47,.46),wet*smoothstep(.25,.6,vn(q.xz*.7+2.)*.7+wet*.45));
      if(vP.y<.14)c*=mix(1.,.72,smoothstep(.14,.0,vP.y));
      diffuseColor.rgb*=c;`);
  };
  m.customProgramCacheKey = () => 'terrain2';
  const dm = new T.MeshDepthMaterial(); dm.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'attribute vec3 aT;uniform float uRise;uniform vec2 uO;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;${riseGLSL}transformed.y-=(1.-rk)*(4.6+max(0.,aT.z));`); }; dm.customProgramCacheKey = () => 'terrainD1';
  const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = true; mesh.customDepthMaterial = dm; mesh.frustumCulled = false; stage.add(mesh);
  // 岸線貼圖（給水面畫浪花）
  const S = 4, hw = w * S, hd = d * S, hb = new Uint8Array(hw * hd);
  for (let j = 0; j < hd; j++) for (let i = 0; i < hw; i++) { // 到最近陸地的柔和距離
    let v = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const I = Math.floor(i / S) + a, J = Math.floor(j / S) + b; if (I < 0 || J < 0 || I >= w || J >= d || H[J * w + I] < 0.1) continue; const dx = Math.max(I * S - i, 0, i - I * S - S + 1) / S, dz = Math.max(J * S - j, 0, j - J * S - S + 1) / S; v = Math.max(v, 1 - Math.hypot(dx, dz) / 1.7); } hb[j * hw + i] = clamp(v) * 255;
  }
  const htex = new T.DataTexture(hb, hw, hd, T.RedFormat, T.UnsignedByteType); htex.magFilter = htex.minFilter = T.LinearFilter; htex.unpackAlignment = 1; htex.needsUpdate = true;
  const tr = refs.terrain = {
    mesh, u, H, w, d, x0, z0, mask, mtex, mw, md, MS, htex, hBox: new T.Vector4(x0, z0, w, d), origin,
    raw(x, z) { const i = Math.floor(x - x0), j = Math.floor(z - z0); return (i < 0 || j < 0 || i >= w || j >= d) ? -9 : H[j * w + i]; },
    height(x, z) { const y = this.raw(x, z); if (u.uRise.value >= 1) return y; const cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5, k = smooth(0, 1, (u.uRise.value * 48 - Math.hypot(cx - origin[0], cz - origin[1])) / 9); return y - (1 - k) * (4.6 + Math.max(0, y)); },
    greenAt(x, z) { const i = Math.floor((x - x0) * MS), j = Math.floor((z - z0) * MS); return (i < 0 || j < 0 || i >= mw || j >= md) ? 0 : mask[j * mw + i] / 255; },
    paint(x, z, r, amt) { const R = Math.ceil(r * MS), ci = Math.floor((x - x0) * MS), cj = Math.floor((z - z0) * MS); for (let j = Math.max(0, cj - R); j <= Math.min(md - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(mw - 1, ci + R); i++) { const q = Math.hypot(i - ci, j - cj) / R; if (q < 1) { const k = j * mw + i; mask[k] = clamp(mask[k] + amt * (1 - q * q) * 255, 0, 255); } } mtex.needsUpdate = true; },
  };
  return tr;
}

// ── 花草（跟著遮罩長高、被玩家撥開）──
let floraTex; const floraBy = {};
export function makeFlora(n, { x0, x1, z0, z1, seed = 5, minH = 0.4, flowers = 0.3, crop = 0.12, s: sk = 1 }) {
  const pk = place.cur?.g, r = rng(seed), tr = refs.terrain; let cv, tex; if (pk) { const f = floraBy[pk] ||= (c => ({ c, t: texOf(c, { mip: false }) }))(floraAtlas(ground(pk).leaf)); cv = f.c; tex = f.t; } else { cv = floraAtlas(); tex = floraTex ||= texOf(cv, { mip: false }); } const K = cv.n;
  const g = new T.PlaneGeometry(1, 1.25); g.translate(0, 0.6, 0); const list = [];
  for (let i = 0; i < n * 3 && list.length < n; i++) { const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()), y = tr.raw(x, z); if (y < minH || tr.raw(x, z + 0.5) < y) continue; const q = r(); list.push([x, y, z, q < crop * (pk ? 0.55 : 1) ? 8 + (r() * (pk ? 2 : 4) | 0) : q < crop + flowers ? 4 + (r() * 4 | 0) : (r() * 4 | 0), (0.52 + r() * 0.42) * sk]); }
  const m = new T.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: T.DoubleSide }), a = new Float32Array(list.length * 2);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime, uHero, tM: tr.u.tM, box: tr.u.box });
    s.vertexShader = 'attribute vec2 aV;uniform float uTime;uniform vec3 uHero;uniform sampler2D tM;uniform vec4 box;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv.x=(uv.x+aV.x)/${K}.;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>', `vec3 transformed=position;vec3 ip=vec3(instanceMatrix[3]);float gm=texture2D(tM,(ip.xz-box.xy)/box.zw).r;float gs=smoothstep(.45+aV.y*.35,.62+aV.y*.38,gm);gs*=1.+.35*sin(gs*3.14159);transformed*=gs;
      float ky=uv.y*uv.y;transformed.x+=sin(uTime*1.7+ip.x*.8+ip.z*.5)*.07*ky;vec2 dh=ip.xz-uHero.xz;float pd=max(0.,1.-length(dh)/1.);transformed.x+=sign(dh.x)*pd*.45*ky;transformed.y*=1.-pd*.35;`);
  };
  m.customProgramCacheKey = () => 'flora1';
  const im = new T.InstancedMesh(g, m, list.length), M = new T.Matrix4(); list.forEach(([x, y, z, v, s], i) => { M.makeScale(s, s, s).setPosition(x, y - 0.02, z); im.setMatrixAt(i, M); a[i * 2] = v; a[i * 2 + 1] = r(); });
  g.setAttribute('aV', new T.InstancedBufferAttribute(a, 2)); im.receiveShadow = true; im.frustumCulled = false; stage.add(im); return im;
}

// ── 粒子 ──
const PN = 1800;
export function makeParticles() {
  const g = new T.BufferGeometry(), pos = new Float32Array(PN * 3), c = new Float32Array(PN * 4), s = new Float32Array(PN * 2);
  g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('aC', new T.BufferAttribute(c, 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('aS', new T.BufferAttribute(s, 2).setUsage(T.DynamicDrawUsage));
  const u = { k: { value: 1 } };
  const m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 aC;attribute vec2 aS;varying vec4 vC;varying float vA;uniform float k;void main(){vC=aC;vA=aS.y;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=aC.a<=0.?0.:max(1.,floor(aS.x*k/-v.z+.5));}',
    fragmentShader: 'varying vec4 vC;varying float vA;void main(){if(vC.a<=0.)discard;gl_FragColor=vec4(vC.rgb*vC.a,vC.a*vA);}' });
  const p = new T.Points(g, m); p.frustumCulled = false; p.renderOrder = 20; scene.add(p);
  const P = Array.from({ length: PN }, () => ({ life: 0 })); let head = 0; const tc = new T.Color();
  const sys = refs.parts = {
    mesh: p,
    emit(o) { const q = P[head = (head + 1) % PN]; q.x = o.x; q.y = o.y; q.z = o.z; q.vx = o.vx || 0; q.vy = o.vy || 0; q.vz = o.vz || 0; q.g = o.g || 0; q.drag = o.drag || 0; q.life = q.max = o.life || 1; q.size = o.size || 0.08; q.solid = o.solid || 0; q.floor = o.floor ?? -99; tc.set(o.color || '#ffe9b0'); const b = o.bright ?? 1; q.r = tc.r * b; q.gg = tc.g * b; q.b = tc.b * b; q.sw = o.sw || 0; q.tx = o.to; q.ph = Math.random() * 6; return q; },
    burst(n, f) { for (let i = 0; i < n; i++) this.emit(f(i, Math.random)); },
    clear() { P.forEach(q => q.life = 0); },
    update(dt) {
      u.k.value = renderer.domElement.height * 0.5 / Math.tan(view.portrait ? 0.349 : 0.2618);
      for (let i = 0; i < PN; i++) {
        const q = P[i]; if (q.life <= 0) { c[i * 4 + 3] = 0; continue; }
        q.life -= dt; q.vy -= q.g * dt; const d = Math.exp(-q.drag * dt); q.vx *= d; q.vy *= d; q.vz *= d;
        if (q.tx) { const f = 1 - q.life / q.max, k = f * f * 5 * dt; q.x += (q.tx.x - q.x) * k; q.y += (q.tx.y - q.y) * k; q.z += (q.tx.z - q.z) * k; }
        q.x += (q.vx + Math.sin(G.time * 2 + q.ph) * q.sw) * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.floor) q.life = 0;
        pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z; const f = q.life / q.max, a = Math.min(1, f * 2.4) * Math.min(1, (1 - f) * 9 + 0.15);
        c[i * 4] = q.r; c[i * 4 + 1] = q.gg; c[i * 4 + 2] = q.b; c[i * 4 + 3] = clamp(a, 0, 1); s[i * 2] = q.size * 2; s[i * 2 + 1] = q.solid;
      }
      g.attributes.position.needsUpdate = g.attributes.aC.needsUpdate = g.attributes.aS.needsUpdate = true;
    },
  };
  return sys;
}

// ── 光柱 ──
export function beam(x, z, { h = 9, w = 1.6, color = '#ffe2a0', k = 0.55, y } = {}) {
  const u = { uTime, c: { value: new T.Color(color) }, k: { value: 0 } }, gy = y ?? groundAt(x, z);
  const m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv;uniform float uTime,k;uniform vec3 c;${NOISE}void main(){vec2 q=floor(vUv*vec2(26.,144.))/vec2(26.,144.);float x=abs(q.x-.5)*2.;float a=pow(1.-x,1.6)*pow(1.-q.y,1.3)*(.6+.6*vn(vec2(q.x*9.+uTime*.3,q.y*2.-uTime*.25)));a*=smoothstep(0.,.03,vUv.y);gl_FragColor=vec4(c*a*k,1.);}` });
  const g = new T.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const b = new T.Mesh(g, m); b.position.set(x, gy, z); b.renderOrder = 8;
  const rm = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: m.vertexShader, fragmentShader: `varying vec2 vUv;uniform float uTime,k;uniform vec3 c;void main(){vec2 q=(floor(vUv*40.)+.5)/40.-.5;float r=length(q)*2.;float t=fract(uTime*.45);float a=step(abs(r-t),.06)*(1.-t)+step(abs(r-.62),.045)*.8+(1.-smoothstep(0.,.7,r))*.5;gl_FragColor=vec4(c*a*k*1.3,1.);}` });
  const ring = new T.Mesh(new T.PlaneGeometry(2, 2), rm); ring.rotation.x = -Math.PI / 2; ring.position.set(x, gy + 0.04, z); ring.renderOrder = 7;
  stage.add(b, ring); return { x, z, y: gy, u, mesh: b, ring, max: k, show(d = 1) { return tween(d, t => u.k.value = k * t); }, async hide(d = 0.6) { const a = u.k.value; await tween(d, t => u.k.value = a * (1 - t)); stage.remove(b, ring); } };
}

// ── 體素大字：「神稱…為…」時，名字在世界裡成形 ──
export let GLYPH = {};
export const setGlyphs = g => GLYPH = g;
export function glyph(ch, x, y, z, { size = 0.26, color = '#ffe2a0', glow = 1.1, seed = 1, from = 'sky' } = {}) {
  const rows = GLYPH[ch], n = rows.length, cells = []; rows.forEach((r, j) => [...r].forEach((c, i) => c === '#' && cells.push([i - (r.length - 1) / 2, n - 1 - j])));
  const g = new T.BoxGeometry(size * 0.96, size * 0.96, size * 1.3), a = new Float32Array(cells.length * 4), r = rng(seed), u = { form: { value: 0 }, uTime, gl: { value: new T.Color(color) }, gk: { value: glow } };
  const m = new T.MeshLambertMaterial({ color });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec4 aR;uniform float form,uTime;varying float vF;\n' + s.vertexShader.replace('#include <begin_vertex>', `float f=clamp(form*2.-aR.w,0.,1.);f=1.-pow(1.-f,3.);vF=f;vec3 transformed=position*mix(.25,1.,f)*step(.001,form);transformed+=aR.xyz*(1.-f);transformed.y+=sin(uTime*1.2+instanceMatrix[3].x*.6)*.05*f;`);
    s.fragmentShader = 'varying float vF;uniform vec3 gl;uniform float gk;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance+=gl*gk*mix(2.2,1.,vF)*(.55+.45*vNormal.z);`);
  };
  m.customProgramCacheKey = () => 'glyph1';
  const im = new T.InstancedMesh(g, m, cells.length), M = new T.Matrix4(); cells.forEach(([i, j], k) => { im.setMatrixAt(k, M.makeTranslation(i * size, j * size, 0)); const s = from === 'sky' ? [(r() - 0.5) * 9, 3 + r() * 6, (r() - 0.5) * 4] : [(r() - 0.5) * 8, -2 - r() * 3, (r() - 0.5) * 4]; a.set([...s, r()], k * 4); });
  g.setAttribute('aR', new T.InstancedBufferAttribute(a, 4)); im.position.set(x, y, z); im.castShadow = true; im.frustumCulled = false; stage.add(im);
  return { mesh: im, u, form(d = 2.2) { return tween(d, t => u.form.value = t, t => t); }, async fade(d = 1.2) { await tween(d, t => { u.form.value = 1 - t; }, t => t); stage.remove(im); } };
}

export function waterfall(x, z, w, h) {
  const u = { uTime, k: { value: 0 }, amb: { value: 1 } }, m = new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv;uniform float uTime,k,amb;${NOISE}void main(){vec2 q=floor(vUv*vec2(${(w * 16).toFixed(1)},${(h * 16).toFixed(1)}))/16.;if(vUv.y<1.-k+vn(vec2(q.x*5.,uTime*3.))*.08)discard;float e=abs(vUv.x-.5)*2.;if(e>.86+.14*vn(vec2(q.y*2.+uTime*4.,3.)))discard;float n=vn(vec2(q.x*4.,q.y*.9+uTime*5.))*.6+vn(vec2(q.x*9.,q.y*1.6+uTime*7.))*.4;n=floor(n*5.)/5.;vec3 c=mix(vec3(.16,.46,.68),vec3(.93,1.,1.),smoothstep(.25,.75,n+(1.-vUv.y)*.18));gl_FragColor=vec4(c*amb,1.);}` });
  const g = new T.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const f = new T.Mesh(g, m); f.position.set(x, -0.05, z); f.u = { k: u.k }; f.tintUpd = () => u.amb.value = clamp(env.hemiI * 0.42 + env.keyI * 0.22, 0.05, 1.1); stage.add(f); return f;
}
// ── 雨：直立的雨幕，一格一格的像素雨絲，跟著鏡頭走 ──
export function makeRain(z, { w = 60, h = 34, y = -1, s = 1, dens = 0.5, slant = 0.14, speed = 15, color = '#bcd6f6', a = 0.55, seed = 1, order = 9 } = {}) {
  const u = { uTime, k: { value: 0 }, c: { value: new T.Color(color) }, S: { value: 16 / s }, dens: { value: dens }, sl: { value: slant }, sp: { value: speed * s }, al: { value: a }, sd: { value: seed } };
  const m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec3 vW;void main(){vec4 q=modelMatrix*vec4(position,1.);vW=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 vW;uniform float uTime,k,S,dens,sl,sp,al,sd;uniform vec3 c;${NOISE}void main(){float a=0.;for(int i=0;i<2;i++){float fi=float(i);float x=floor((vW.x+vW.y*sl)*S*(1.+fi*.35)+fi*37.);float h=h21(vec2(x,sd+fi*7.));float y=vW.y*S+uTime*sp*S*(.8+h*.45)+h*900.;float L=62.+h*46.;float n=floor(y/L),f=floor(fract(y/L)*L);float q=h21(vec2(x+n*17.,sd+fi*3.));if(q<dens*k*.34&&f<7.+h*11.)a=max(a,(.55+.45*f/18.)*(1.-fi*.35));}if(a<=0.)discard;gl_FragColor=vec4(c,a*al);}` });
  const r = new T.Mesh(new T.PlaneGeometry(w, h), m); r.position.set(rig.x, y + h / 2, z); r.renderOrder = order; r.frustumCulled = false; r.u = { k: u.k }; r.tintUpd = () => { r.position.x = rig.x; r.visible = u.k.value > 0.01; }; stage.add(r); refl.hide.push(r); return r;
}
// ── 虹：七種顏色的像素弧，從左邊慢慢畫到右邊 ──
export function rainbow(x, y, z, r, { w = 5, px = 0.25, k = 0.8, base = 0 } = {}) {
  const u = { k: { value: k }, grow: { value: 0 }, hi: { value: -1 }, hk: { value: 0 }, R: { value: r }, W: { value: w }, S: { value: 1 / px }, cut: { value: base - y }, uTime };
  const m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vP;uniform float k,grow,R,W,S,uTime,hi,hk,cut;${NOISE}vec3 pal(float i){return i<.5?vec3(1.,.3,.28):i<1.5?vec3(1.,.56,.2):i<2.5?vec3(1.,.87,.28):i<3.5?vec3(.42,.86,.42):i<4.5?vec3(.3,.74,.96):i<5.5?vec3(.36,.46,.95):vec3(.68,.4,.92);}
void main(){vec2 c=floor(vP*S),q=(c+.5)/S;float d=(R-length(q))/W;if(d<0.||d>1.||q.y<cut||grow<.001)discard;float a=atan(q.y,-q.x)/3.14159,n=h21(c);if(a<0.&&a<-.5)a+=2.;float g=smoothstep(0.,.05,grow*1.08-a-n*.03);if(g<=0.)discard;float b=clamp(d*7.+(mod(c.x+c.y,2.)-.5)*.42,0.,6.99),i=floor(b);
vec3 col=pal(i)*(1.+.12*sin(uTime*.8+a*9.));float e=smoothstep(0.,.1,d)*smoothstep(0.,.16,1.-d);float t=step(abs(i-hi),.5)*hk;col+=t*.5;float tip=smoothstep(.06,0.,abs(grow*1.08-a))*step(grow,.995);gl_FragColor=vec4(col+tip*.6,clamp((e*.86+.14)*k+t*.3,0.,1.)*g);}` });
  const g = new T.Mesh(new T.PlaneGeometry(r * 2.1, r * 2.1), m); g.position.set(x, y, z); g.renderOrder = -10; g.frustumCulled = false; stage.add(g); return { mesh: g, u, form: (d = 5) => tween(d, t => u.grow.value = t, t => t) };
}

// ── 遠景：雲與山脊 ──
export function makeCloud(seed, x, y, z, s = 1, o = 0.95) {
  const cv = art((isNaN(+seed) ? 'cloudx:' : 'cloud:') + seed), m = new T.MeshBasicMaterial({ map: texOf(cv), transparent: true, opacity: 0, depthWrite: false, fog: false, side: T.DoubleSide }); const w = cv.fw / PX * s, h = cv.fh / PX * s;
  const c = new T.Mesh(new T.PlaneGeometry(w, h), m); c.position.set(x, y, z); c.renderOrder = -50 + z * 0.01; c.base = o; c.k = 1; stage.add(c); c.tintUpd = () => { m.color.copy(env.hemi).multiplyScalar(clamp(env.hemiI * 0.42 + env.keyI * 0.2, 0.05, 1.15)); m.opacity = c.base * c.k; }; return c;
}
const ridges = {};
export function makeRidge(seed, z, y, s, mixK) {
  const own = typeof seed !== 'number', cv = own ? seed : ridges[seed] ||= ridge(seed, ['#3b4a6b', '#51658a', '#6d86a6', '#93aec2']), t = texOf(cv, { repeat: true }); const w = 512 / PX * s * 5, h = cv.height / PX * s; if (own) t.wrapT = T.ClampToEdgeWrapping;
  const g = new T.PlaneGeometry(w, h); g.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 5; }); g.translate(0, h / 2, 0);
  const u = { map: { value: t }, fogC: { value: env.bot }, k: { value: mixK }, lit: { value: new T.Color(1, 1, 1) }, op: { value: 1 } };
  const m = new T.ShaderMaterial({ uniforms: u, transparent: true, fog: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vUv;uniform sampler2D map;uniform vec3 fogC,lit;uniform float k,op;void main(){vec4 c=texture2D(map,vUv);if(c.a<.5)discard;gl_FragColor=vec4(mix(c.rgb*lit,fogC,k),op);}' });
  const r = new T.Mesh(g, m); r.position.set(0, y, z); r.renderOrder = own ? -46 + (z + 115) * 0.05 : -40; r.u = u; r.tintUpd = () => u.lit.value.copy(env.hemi).multiplyScalar(clamp(env.hemiI * 0.4 + env.keyI * 0.25, 0.03, 1.2)); stage.add(r); return r;
}

export function worldTick(dt) {
  uTime.value = G.time; const s = refs.sky.u; s.stars.value = env.stars; s.chaos.value = env.chaos; s.split.value = env.split; s.hor.value = env.hor; s.res.value = Math.max(2, Math.round(renderer.getPixelRatio() * 2));
  stage.traverse(o => { if (o.u?.fogA) { const f = scene.fog; o.u.fogA.value = f.near; o.u.fogB.value = f.far; o.u.amb.value = clamp(env.hemiI * 0.42 + env.keyI * 0.22, 0.02, 1.15); if (o === refs.water) { o.u.spark.value = env.spark; o.u.rf.value = env.refl; } } o.tintUpd?.(); });
  refs.parts.update(dt);
}
