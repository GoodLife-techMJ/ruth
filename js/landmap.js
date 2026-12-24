// 迦南地和約旦河兩岸的立體地圖：照經緯度排出海岸、鹽海、約旦河、山地和曠野，可以在上面走路線
import { Actor, P2, beam, begin, bg, clamp, eyeAt, groundAt, input, lerp, makeTerrain, makeWater, me, onUpdate, rig, setMood, smooth, snapCamera, spawn, talk, tween, vnoise, wait } from './kit.js';
import { SKY } from './skies.js';

const EAST = 10.5, SOUTH = 12.2, ORIGIN = [35.4, 31.4]; // 一度經線、緯線在地圖上有幾格
export const onMap = (lon, lat) => [(lon - ORIGIN[0]) * EAST, (ORIGIN[1] - lat) * SOUTH];
// 海和湖的輪廓（經度、緯度）
const WATERS = [
  [[30, 31.3], [32.2, 31.2], [33, 31.1], [33.8, 31.15], [34.25, 31.35], [34.5, 31.65], [34.75, 32.05], [34.88, 32.45], [34.95, 32.83], [35.08, 32.9], [35.1, 33.1], [35.22, 33.35], [35.4, 33.65], [35.52, 33.95], [35.65, 34.3], [35.95, 34.6], [35.85, 35.4], [35.7, 35.9], [36.1, 36.6], [35.9, 38], [30, 38]],
  [[35.4, 31.08], [35.56, 31.1], [35.6, 31.35], [35.6, 31.6], [35.54, 31.78], [35.44, 31.76], [35.42, 31.5], [35.38, 31.3]],
  [[35.52, 32.72], [35.62, 32.7], [35.66, 32.82], [35.6, 32.92], [35.52, 32.86]],
  [[34.92, 29.52], [35.02, 29.52], [34.86, 29], [34.72, 28.5], [34.62, 28], [34.36, 27.9], [34.44, 28.3], [34.62, 28.9], [34.78, 29.3]],
  [[32.5, 29.95], [32.7, 29.6], [33.2, 28.9], [33.7, 28.2], [34.1, 27.7], [33.4, 27.2], [32.6, 28.6], [32.3, 29.6]],
];
export const JORDAN = [[35.66, 33.25], [35.62, 33.05], [35.6, 32.92], [35.57, 32.7], [35.55, 32.45], [35.56, 32.2], [35.52, 32], [35.55, 31.78]];
const inside = (polygon, lon, lat) => { let hit = false; for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) { const [xi, yi] = polygon[i], [xj, yj] = polygon[j]; if (yi > lat !== yj > lat && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) hit = !hit; } return hit; };
const isWater = (lon, lat) => WATERS.some(polygon => inside(polygon, lon, lat));
const bump = (lon, lat, x, y, wide, tall) => Math.exp(-(((lon - x) / wide) ** 2 + ((lat - y) / tall) ** 2));
const jordanAt = lat => { for (let i = 1; i < JORDAN.length; i++) { const [a, b] = [JORDAN[i - 1], JORDAN[i]]; if (lat <= a[1] && lat >= b[1]) return lerp(a[0], b[0], (a[1] - lat) / (a[1] - b[1])); } return 35.45; };
const riverGap = (lon, lat) => lat > 31.76 && lat < 33.26 ? Math.abs(lon - jordanAt(lat)) * EAST : 99;
function heightOf(lon, lat) {
  if (isWater(lon, lat)) return -2; const river = riverGap(lon, lat); if (river < 0.62) return -1;
  const rough = vnoise(lon * 9 + 3, lat * 9) - 0.5; let high = 0.25;
  high += 1.5 * bump(lon, lat, 35.15, 31.5, 0.17, 0.5) + 1.35 * bump(lon, lat, 35.25, 32.2, 0.18, 0.4) + 1.3 * bump(lon, lat, 35.42, 33, 0.2, 0.3) + 3 * bump(lon, lat, 35.86, 33.42, 0.13, 0.13) + 2.4 * bump(lon, lat, 35.95, 34.1, 0.18, 0.5) + 1.9 * bump(lon, lat, 36, 33.7, 0.3, 0.3); // 猶大、以法蓮、加利利、黑門、黎巴嫩
  high += 1.7 * smooth(35.62, 35.84, lon) * smooth(30, 30.8, lat) * smooth(33.4, 32.9, lat) + 1.8 * bump(lon, lat, 35.5, 30.3, 0.16, 0.6) + 3.2 * bump(lon, lat, 33.95, 28.54, 0.2, 0.2) + 1.5 * bump(lon, lat, 34, 28.8, 0.5, 0.5) + 0.8 * bump(lon, lat, 34.7, 30.4, 0.4, 0.4); // 河東高原、西珥、何烈山、西奈
  if (river < 2.2) high *= river / 2.2; if (lon > 35.3 && lon < 35.62 && lat < 31.85 && lat > 30.95) high *= 0.4; return Math.max(0.25, high * 1.5 + rough * 0.7);
}
const greenness = (lon, lat) => clamp(smooth(30.9, 31.9, lat + (vnoise(lon * 5, lat * 5) - 0.5) * 0.5) * (1 - smooth(35.95, 36.5, lon) * smooth(32.7, 32, lat)) + (riverGap(lon, lat) < 2 ? 0.6 : 0)); // 北邊青綠，南邊是曠野

// 走路線的地圖。route 是 [經度, 緯度]；names 是 { 地名: [經度, 緯度] }
export function mapOfCanaan(route, { sky = {}, names = {}, travellers = 4, kind = 'human:man:walk:ochre', reach = P2() ? 8.4 : 14, tilt = 46, scale = 1.05, mood = 'sky', lift = 0 } = {}) {
  begin({ ...SKY.noon, vig: 0.42, ...sky, stars: 0, fogN: 26, fogF: 84, dof: 0.12, deep: '#1c5c94', shallow: '#58b0c4', refl: 0.2, spark: 0.4, place: 'goodland' }, { pitch: tilt, up: 0.6, half: reach, dist: 30 });
  const x0 = -42, z0 = -62, w = 80, d = 118, place = (x, z) => [ORIGIN[0] + x / EAST, ORIGIN[1] - z / SOUTH], ground = makeTerrain({ x0, z0, w, d, h: (x, z) => heightOf(...place(x, z)), green: 0, sandTo: 0.3 });
  for (let x = x0; x < x0 + w; x += 1) for (let z = z0; z < z0 + d; z += 1) { const [lon, lat] = place(x, z); ground.paint(x, z, 1.5, greenness(lon, lat)); }
  makeWater({ heightTex: ground.htex, hBox: ground.hBox }).u.foam.value = 0.35; setMood(mood);
  for (let i = 0; i < 150; i++) { const x = x0 + 3 + (i * 37.7 % (w - 6)), z = z0 + 3 + (i * 53.3 % (d - 6)), [lon, lat] = place(x, z), y = groundAt(x, z); if (y < 0.2) continue; const green = greenness(lon, lat); if (green > 0.55) new Actor(i % 3 ? `tree:olive:${1 + i % 5}` : `veg:oak:${1 + i % 3}`, x, z, { scale: 0.42, shadow: false }); else if (green < 0.2 && i % 3 === 0) new Actor(i % 2 ? 'veg:thistle:1' : 'veg:red:1', x, z, { scale: 0.5, shadow: false }); }
  const mark = (art, lon, lat, size) => { const [x, z] = onMap(lon, lat); return new Actor(art, x, z, { scale: size, shadow: false }); }; mark('mountain:tabor', 35.39, 32.7, 0.1);
  const points = route.map(([lon, lat]) => onMap(lon, lat)), last = points.length - 1, eye = eyeAt(points[0][0], 0.6 + lift, points[0][1]); spawn(points[0][0], points[0][1] + 1, { bounds: [-60, 60, -60, 90] }); me.a.mesh.visible = false; input.lock = true; rig.target = eye; Object.assign(rig, { half: reach, dist: 30, pitch: tilt, up: 0.6 }); snapCamera();
  const along = progress => { const at = clamp(progress) * last, i = Math.min(last - 1, Math.floor(at)), t = at - i; return last ? [lerp(points[i][0], points[i + 1][0], t), lerp(points[i][1], points[i + 1][1], t)] : points[0]; };
  const group = last ? Array.from({ length: travellers }, () => new Actor(kind, points[0][0], points[0][1], { scale, anim: true, fps: 8, shadow: false })) : [], map = { eye, points, progress: 0, group, following: true, tags: {} };
  onUpdate(dt => { group.forEach((walker, index) => { const [x, z] = along(map.progress - index * 0.034), [ahead] = along(map.progress - index * 0.034 + 0.02); walker.frame(dt); walker.flip = ahead < x; walker.p.set(x, Math.max(0.3, groundAt(x, z)), z); }); if (map.following && last) { const [x, z] = along(map.progress), ease = 1 - Math.exp(-2 * dt); eye.x = lerp(eye.x, x, ease); eye.z = lerp(eye.z, z, ease); } });
  map.to = (value, seconds) => { const from = map.progress; return tween(seconds, t => { map.progress = lerp(from, value, t); }, t => t); };
  map.lookAt = (lon, lat, seconds = 2) => { map.following = false; const [x, z] = onMap(lon, lat), fromX = eye.x, fromZ = eye.z; return tween(seconds, t => { eye.x = lerp(fromX, x, t); eye.z = lerp(fromZ, z, t); }); };
  map.zoom = (value, seconds = 2) => { const from = rig.half; return tween(seconds, t => { rig.half = lerp(from, value, t); }); };
  map.name = (text, lon, lat, height = 1.5) => { const [x, z] = onMap(lon, lat), tag = talk(text, vector => vector.set(x, Math.max(0.3, groundAt(x, z)) + height, z)); tag.on = true; return map.tags[text] = tag; }; map.flash = (text, lon, lat, seconds = 6) => { const tag = map.name(text, lon, lat); bg(wait(seconds).then(() => { tag.on = false; })); return tag; }; for (const [text, [lon, lat]] of Object.entries(names)) map.name(text, lon, lat);
  map.shine = (points, colour = '#ffe2a0', keep = true) => points.map(([lon, lat]) => { const [x, z] = onMap(lon, lat), light = beam(x, z, { h: 5, w: 1.7, k: 0.62, color: colour }); bg(light.show(1)); if (!keep) bg(tween(3, () => { }).then(() => light.hide())); return light; });
  map.city = (lon, lat, size = 0.5) => { const [x, z] = onMap(lon, lat), city = new Actor('tower:1', x, z, { scale: size * 0.8, shadow: false, birth: 0.001 }), wall = new Actor('citywall:gate', x, z + 0.14, { scale: size * 0.62, shadow: false, birth: 0.001 }); bg(city.birth(0.8)); bg(wall.birth(0.8)); return { x, z, city, wall }; };
  map.mark = mark; return map;
}
export const TOWNS = {
  jerusalem: [35.23, 31.78], hebron: [35.1, 31.53], debir: [34.97, 31.42], hormah: [34.9, 31.24], gaza: [34.5, 31.5], ashkelon: [34.58, 31.67], ekron: [34.85, 31.78], bethel: [35.24, 31.94], gilgal: [35.5, 31.87], jericho: [35.45, 31.86], bethlehem: [35.2, 31.7],
  bethshan: [35.5, 32.5], taanach: [35.22, 32.52], dor: [34.95, 32.62], ibleam: [35.29, 32.45], megiddo: [35.18, 32.58], gezer: [34.93, 31.86], kitron: [35.22, 32.74], acco: [35.1, 32.92], sidon: [35.42, 33.55], bethshemeshnorth: [35.4, 33.05], aijalon: [35.02, 31.84], akrabbim: [35.2, 30.9],
  shiloh: [35.29, 32.06], shechem: [35.28, 32.2], ramah: [35.23, 31.86], gibeah: [35.23, 31.82], mizpah: [35.21, 31.88], rimmon: [35.3, 31.92], tabor: [35.39, 32.69], kedesh: [35.53, 33.1], hazor: [35.57, 33.02], ophrah: [35.27, 32.6], dan: [35.65, 33.22], beersheba: [34.85, 31.25], zorah: [34.98, 31.78], ephraim: [35.2, 32.1], judah: [35.05, 31.6], jezreel: [35.32, 32.56],
  succoth: [35.62, 32.2], penuel: [35.68, 32.19], tob: [36.15, 32.75], gileadmizpah: [35.75, 32.1], gilead: [35.8, 32.35], jabeshgilead: [35.68, 32.4], egypt: [32.6, 30.6], redsea: [34.95, 29.7], kadesh: [34.42, 30.65], edom: [35.55, 30.4], moab: [35.85, 31.2], arnon: [35.8, 31.48], jabbok: [35.75, 32.15], ammon: [36, 31.95], heshbon: [35.82, 31.8], jahaz: [35.95, 31.6], aroer: [35.82, 31.44], lebanon: [35.85, 33.9], mesopotamia: [36.3, 34.6], baalhermon: [35.8, 33.36],
};
