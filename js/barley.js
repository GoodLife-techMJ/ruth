// 大麥田：這一卷的主角。一叢一叢的麥子用同一個網格畫出來，風吹過會起伏，人走過會讓開，收割時從左到右一路變成麥茬
import { paint, C, newCanvas, rng } from './art.js';
import { G, T, lerp, tween } from './engine.js';
import { groundAt, shared, stage, texOf } from './world.js';

const STALK = ['#5c5a1e', '#8c8a34', '#b8ac4c', '#dcc86c'], GRAIN = ['#8c6418', '#c4922c', '#e8bc4c', '#fde694'], AWN = ['#c89a34', '#f0d070', '#fff0b0'], STUBBLE = ['#6c5420', '#9c7c34', '#c8a450', '#ecd084'];
const WIDE = 30, TALL = 40, STANDS = 4, FRAMES = STANDS + 2; // 四種站著的麥叢、兩種麥茬

// 一叢大麥：彎著頭的穗，長長的芒往外張
function clump(seed) {
  const random = rng(seed * 91 + 3), parts = [], heads = [], stalks = 8;
  for (let i = 0; i < stalks; i++) {
    const foot = 4 + (i + 0.5) * (WIDE - 8) / stalks + (random() - 0.5) * 2, lean = (foot - WIDE / 2) * 0.22 + (random() - 0.5) * 3, top = 11 + random() * 9, tip = foot + lean, bend = lean >= 0 ? 1 : -1;
    parts.push(C(foot, TALL, tip, top + 4, 0.8, 0.7, STALK, { bias: (i % 3 - 1) * 0.1, noInk: 1 })); if (random() < 0.6) parts.push(C(foot + lean * 0.4, top + 15 + random() * 6, foot + lean * 0.4 + bend * 4, top + 11 + random() * 5, 0.8, 0.5, STALK, { noInk: 1 }));
    parts.push(C(tip, top + 5, tip + bend * 1.8, top - 1.5, 1.7, 1.2, GRAIN, { bias: (i % 2) * 0.12, noInk: 1 })); heads.push([tip + bend * 1.6, top - 1, bend]);
  }
  const canvas = paint(WIDE, TALL, parts), pen = canvas.getContext('2d');
  heads.forEach(([x, y, bend], index) => { for (const [dx, dy, tone] of [[1, -1, 1], [2, -3, 1], [3, -5, 2], [0, -2, 1], [1, -4, 2], [-1, -3, 1], [2, -6, 2], [3, -2, 0], [4, -4, 1]]) { if ((dx + dy + index) % 4 === 3) continue; pen.fillStyle = AWN[tone]; pen.fillRect(Math.round(x + dx * bend), Math.max(0, Math.round(y + dy)), 1, 1); } }); return canvas;
}
function stubble(seed) { const random = rng(seed * 57 + 9), parts = []; for (let i = 0; i < 9; i++) { const x = 3 + i * (WIDE - 6) / 8 + random() * 1.4; parts.push(C(x, TALL, x + (random() - 0.5) * 2, TALL - 4 - random() * 4, 0.9, 0.7, STUBBLE, { bias: (i % 3) * 0.1, noInk: 1 })); } return paint(WIDE, TALL, parts); }
let sheet;
function atlas() {
  if (sheet) return sheet; const canvas = newCanvas(WIDE * FRAMES, TALL), pen = canvas.getContext('2d');
  for (let i = 0; i < FRAMES; i++) pen.drawImage(i < STANDS ? clump(i + 1) : stubble(i), i * WIDE, 0); sheet = texOf(canvas, { mip: false }); return sheet;
}

export const BEHIND = [-2.7, -15, 1], FRONT = [7.6, 6.2, 0.9, 0.72]; // 路後面的一大片，和靠近鏡頭的一小排
const COLOURS = { ripe: '#ffffff', green: '#a8d088', dry: '#9c8c84', dusk: '#e0b0a0', night: '#7c88c0' };
// from、to 是左右的範圍；bands 是前後幾塊 [靠近鏡頭的 z, 遠的 z, 密度, 大小]；中間空出來的是人走的路
export function barleyField({ from = -20, to = 60, bands = [BEHIND, FRONT], look = 'ripe', size = 1, seed = 4, reaped = -999, thin = 1 } = {}) {
  const random = rng(seed * 101), spots = [];
  for (const [near, far, density = 1, scale = 1] of bands) { const rows = Math.max(1, Math.round((near - far) / 0.62)); for (let row = 0; row <= rows; row++) { const z = lerp(near, far, row / rows), gap = (0.62 + row * 0.012) / (density * thin); for (let x = from + random() * gap; x < to; x += gap * (0.8 + random() * 0.4)) spots.push([x, z + (random() - 0.5) * 0.4, Math.floor(random() * STANDS), size * scale * (0.92 + random() * 0.3)]); } }
  const plane = new T.PlaneGeometry(1.32, 1.76); plane.translate(0, 0.86, 0);
  const uniforms = { uTime: shared.uTime, uHero: shared.uHero, uFront: { value: reaped }, uBreeze: { value: 1 }, uGust: { value: -999 }, uDroop: { value: look === 'dry' ? 1 : 0 } }, material = new T.MeshLambertMaterial({ map: atlas(), alphaTest: 0.5, side: T.DoubleSide, color: COLOURS[look] || look });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'attribute vec3 aPlant;uniform float uTime,uFront,uBreeze,uGust,uDroop;uniform vec3 uHero;varying float vShade;\n' + shader.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvec3 place0=vec3(instanceMatrix[3]);float cut=step(place0.x+aPlant.y*1.4-.7,uFront);float cell=mix(aPlant.x,${STANDS}.+floor(aPlant.y*1.99),cut);float across=aPlant.z<.5?uv.x:1.-uv.x;vMapUv.x=(across*.98+.01+cell)/${FRAMES}.;vShade=.86+aPlant.z*.26-smoothstep(-2.,-14.,place0.z)*.08;vShade*=mix(1.,1.5,cut);`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>', `vec3 transformed=position;float bend=uv.y*uv.y*(1.-cut);
        float wave=sin(uTime*1.5-place0.x*.42+place0.z*.24)*.5+sin(uTime*2.7-place0.x*.9+aPlant.y*2.)*.22;float gust=exp(-pow((place0.x-uGust)*.22,2.));
        transformed.x+=(wave*.16*uBreeze+gust*.62+.05)*bend+uDroop*(aPlant.y-.5)*.9*bend;transformed.y-=(gust*.24+uDroop*.42)*bend;
        vec2 away=place0.xz-uHero.xz;float push=max(0.,1.-length(away)/1.1)*(1.-cut);transformed.x+=sign(away.x+.001)*push*.42*bend;transformed.y*=1.-push*.22;`);
    shader.fragmentShader = 'varying float vShade;\n' + shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=(.74+.36*smoothstep(0.,.75,vMapUv.y))*vShade;'); // 麥稈下面暗，麥穗亮
  };
  material.customProgramCacheKey = () => 'barley'; const count = spots.length, mesh = new T.InstancedMesh(plane, material, count), matrix = new T.Matrix4(), plant = new Float32Array(count * 3);
  spots.forEach(([x, z, kind, scale], index) => { matrix.makeScale(scale, scale, scale).setPosition(x, groundAt(x, z) - 0.04, z); mesh.setMatrixAt(index, matrix); plant.set([kind, random(), random()], index * 3); });
  plane.setAttribute('aPlant', new T.InstancedBufferAttribute(plant, 3)); mesh.receiveShadow = true; mesh.frustumCulled = false; stage.add(mesh);
  const tint = material.color, field = { mesh, uniforms, count,
    // 收割到 x 這裡為止
    reap: (x, seconds = 3) => { const start = Math.max(uniforms.uFront.value, from - 2); return tween(seconds, t => { uniforms.uFront.value = lerp(start, x, t); }, t => t); },
    // 一陣風從左吹到右
    gust: (seconds = 3.4, start = from - 8, end = to + 8) => tween(seconds, t => { uniforms.uGust.value = lerp(start, end, t); }, t => t).then(() => { uniforms.uGust.value = -999; }),
    turn: (next, seconds = 3) => { const start = tint.clone(), target = new T.Color(COLOURS[next] || next), droop = uniforms.uDroop.value, wilt = next === 'dry' ? 1 : 0; return tween(seconds, t => { tint.copy(start).lerp(target, t); uniforms.uDroop.value = lerp(droop, wilt, t); }); } };
  return field;
}
