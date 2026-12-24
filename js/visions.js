// 空中的圖畫：經文說到什麼，天上就亮起什麼
import { P2, bg, env, figure, later } from './kit.js';

// 一張圖畫：太大的縮小，太小的放大一點，都差不多高
export function picture(name, x, y, { size = 1.8, colour = '#ffe2a0', depth = -3.1, flip = false, cloud = 0, cloudAt = x } = {}) {
  const shape = figure(name, x, y, depth, { k: 1, color: colour, flip }), biggest = Math.max(shape.shape.w, shape.shape.h), scale = Math.min(1.7, size / biggest); shape.shape.mesh.scale.setScalar(scale); shape.height = shape.shape.h * scale; shape.shape.u.uLit.value = env.hemiI > 1.15 ? 0.06 : 0.45; if (env.hemiI > 1.15) shape.shape.mat.color.set('#fff8ec');
  if (cloud) { // 背後墊一朵雲：遠景很滿的時候，圖畫才看得清楚
    const puff = figure('thoughtcloud', cloudAt, y - cloud * 0.05, depth - 0.3, { k: 1, color: '#ffffff' }), { form, fade } = shape; puff.shape.mesh.scale.setScalar(cloud / puff.shape.w); puff.shape.u.uLit.value = 0.1; puff.shape.mesh.renderOrder = 10;
    shape.form = seconds => { bg(puff.form(seconds)); return form.call(shape, seconds); }; shape.fade = seconds => { bg(puff.fade(seconds)); return fade.call(shape, seconds); };
  }
  return shape;
}
// 亮一下就淡掉的圖畫
export function glimpse(name, x, y, { seconds = 3, ...options } = {}) { const shape = picture(name, x, y, options); bg(shape.form(0.8)); later(seconds + 0.8, () => bg(shape.fade(1))); return shape; }
// 一排圖畫，由程式排好位置
export function pictureRow(names, centre, height, { spacing, size, colour, gap = 0.16, depth, cloud = 0 } = {}) {
  const perRow = P2() ? 4 : 8, step = spacing ?? (P2() ? 2.55 : 2.5), shapes = names.map((name, index) => { const row = Math.floor(index / perRow), inRow = Math.min(perRow, names.length - row * perRow); return picture(name, centre + (index % perRow - (inRow - 1) / 2) * step, height + row * (P2() ? 2.3 : 2.1), { size: size ?? (P2() ? (names.length < 3 ? 2.6 : 2.15) : names.length < 4 ? 2.3 : 2), colour, depth, cloud: index ? 0 : cloud, cloudAt: centre }); });
  shapes.show = (seconds = 0.9) => shapes.forEach((shape, index) => later(index * gap, () => bg(shape.form(seconds)))); shapes.hide = (seconds = 0.9) => shapes.forEach(shape => bg(shape.fade(seconds))); return shapes;
}
// 圖畫擺多高：直的手機高一點
export const pictureHeight = () => P2() ? 6.5 : 5;
