// 像素美術：所有角色、動物、植物都在這裡用程式「畫」成像素圖
// paint() 把橢圓 / 膠囊 / 多邊形組合起來，依左上方光源算明暗，再量化成少數幾個色階並描邊
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);
const L = [-0.5, -0.66, 0.56];

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0, ((s ^ (s >>> 14)) >>> 0) / 4294967296));
}
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// 形狀工廠
export const E = (x, y, rx, ry, ramp, o = {}) => ({ k: 'e', x, y, rx, ry, ramp, ...o });
export const C = (x1, y1, x2, y2, r1, r2, ramp, o = {}) => ({ k: 'c', x1, y1, x2, y2, r1, r2, ramp, ...o });
export const P = (pts, ramp, o = {}) => ({ k: 'p', pts, ramp, ...o });
export const X = (list, color) => ({ k: 'x', list, color });

export function newCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

export function paint(w, h, parts, opt = {}) {
  const id = new Int16Array(w * h).fill(-1), tone = new Float32Array(w * h), out = new Uint8ClampedArray(w * h * 4);
  const dither = opt.dither ?? 0.16;
  parts.forEach((p, k) => {
    if (p.k === 'x') return;
    let x0 = 0, x1 = w, y0 = 0, y1 = h;
    if (p.k === 'e') { const r = Math.max(p.rx, p.ry) + 1; x0 = p.x - r; x1 = p.x + r; y0 = p.y - r; y1 = p.y + r; }
    x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(w, Math.ceil(x1)); y1 = Math.min(h, Math.ceil(y1));
    const cs = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0);
    let py0 = 1e9, py1 = -1e9;
    if (p.k === 'p') for (const q of p.pts) { py0 = Math.min(py0, q[1]); py1 = Math.max(py1, q[1]); }
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const px = x + 0.5, py = y + 0.5; let nx = 0, ny = 0, nz = 1, hit = false;
      if (p.k === 'e') {
        const dx = px - p.x, dy = py - p.y, u = (dx * cs + dy * sn) / p.rx, v = (-dx * sn + dy * cs) / p.ry, d = u * u + v * v;
        if (d <= 1) { hit = true; nx = u * cs - v * sn; ny = u * sn + v * cs; nz = Math.sqrt(1 - d); }
      } else if (p.k === 'c') {
        const ax = p.x2 - p.x1, ay = p.y2 - p.y1, l2 = ax * ax + ay * ay || 1e-6;
        const t = Math.max(0, Math.min(1, ((px - p.x1) * ax + (py - p.y1) * ay) / l2)), r = p.r1 + (p.r2 - p.r1) * t;
        const dx = px - p.x1 - ax * t, dy = py - p.y1 - ay * t, d = (dx * dx + dy * dy) / (r * r);
        if (d <= 1) { hit = true; nx = dx / r; ny = dy / r; nz = Math.sqrt(1 - d); }
      } else {
        const pts = p.pts; let c = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c;
        }
        if (c) { hit = true; ny = ((py - py0) / (py1 - py0 || 1) - 0.5) * 1.1; nz = 0.8; nx = p.nx || 0; }
      }
      if (!hit) continue;
      if (p.cn) { // 樹冠整體的受光
        const gx = (px - p.cn[0]) / p.cn[2], gy = (py - p.cn[1]) / p.cn[3];
        nx = nx * 0.55 + gx * 0.75; ny = ny * 0.55 + gy * 0.75;
      }
      const l = Math.hypot(nx, ny, nz) || 1, i = y * w + x;
      id[i] = k;
      tone[i] = p.flat ?? ((nx * L[0] + ny * L[1] + nz * L[2]) / l * 0.62 + 0.36 + (p.bias || 0));
    }
  });
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? -1 : id[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, k = id[i], o = i * 4;
    if (k >= 0) {
      const p = parts[k], n = p.ramp.length;
      let t = Math.floor(Math.max(0, Math.min(0.999, tone[i] + BAYER[(y & 3) * 4 + (x & 3)] * dither)) * n);
      const g = p.g ?? k;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { // 前後零件交界壓暗一階
        const q = at(x + a, y + b);
        if (q > k && (parts[q].g ?? q) !== g && !p.noInk) { t = Math.max(0, t - 1); break; }
      }
      const c = hex(p.ramp[t]); out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255;
    } else if (opt.outline !== false) {
      let q = -1;
      for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const z = at(x + a, y + b); if (z >= 0 && !parts[z].noOut) { q = z; break; } }
      if (q >= 0) { const c = hex(parts[q].ramp[0]), m = opt.ink ?? 0.55; out[o] = c[0] * m; out[o + 1] = c[1] * m; out[o + 2] = c[2] * m + 6; out[o + 3] = 255; }
    }
  }
  for (const p of parts) if (p.k === 'x') {
    const c = hex(p.color);
    for (const [x, y] of p.list) if (x >= 0 && y >= 0 && x < w && y < h) { const o = ((y | 0) * w + (x | 0)) * 4; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255; }
  }
  const cv = newCanvas(w, h); cv.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0); return cv;
}

export function sheet(frames) { // 橫向連成動畫條
  const w = frames[0].width, h = frames[0].height, c = newCanvas(w * frames.length, h), g = c.getContext('2d');
  frames.forEach((f, i) => g.drawImage(f, i * w, 0)); c.fw = w; c.fh = h; c.n = frames.length; return c;
}
const anim = (n, fn) => sheet(Array.from({ length: n }, (_, i) => fn(i / n * Math.PI * 2, i)));

// ── 色階 ──
const R = {
  skin: ['#8a4e38', '#c07f58', '#e0a87c', '#f6d2a8'], hair: ['#1d1418', '#352126', '#553336', '#7a4a42'],
  cream: ['#8d7a68', '#bba88b', '#e2d3b2', '#f8f0d8'], terra: ['#6e2420', '#a03a2a', '#cc5a38', '#ec8a55'],
  brown: ['#3b2420', '#5c3a2a', '#83563a', '#ab7a50'], leather: ['#4a2c20', '#704628', '#9a683a'],
  wool: ['#8f8792', '#bdb5b8', '#e2dcd4', '#fbf8ee'], dark: ['#2a2230', '#40343f', '#5c4c52'],
  ox: ['#5a2f22', '#84482c', '#b0683c', '#d59258'], lion: ['#7a4a1e', '#a86c2a', '#d19a44', '#f0c878'],
  mane: ['#4d2413', '#74381a', '#9d5424', '#c47836'], deer: ['#6a3a22', '#95582f', '#bf8048', '#e2ad74'],
  grey: ['#474b5c', '#666c7c', '#8a909c', '#b2b7bd'], fox: ['#7a2f16', '#b04e1e', '#df7c34', '#f7ab64'],
  white: ['#8c98ad', '#bcc7d4', '#e6edf0', '#ffffff'], whale: ['#16294d', '#234373', '#38649a', '#5f93c0'],
  belly: ['#7f9bb3', '#adc6d2', '#d7e6e6', '#f2f8f2'], leaf: ['#173a2c', '#265a35', '#3f8040', '#6bab4c', '#a6d160'],
  olive: ['#2c3f35', '#4a6350', '#71896a', '#9db089', '#c9d3ad'], deep: ['#123230', '#1c4f40', '#2e7450', '#559a5a', '#8fc26a'],
  bark: ['#33211f', '#523529', '#775038', '#a0744e'], fire: ['#a8461e', '#e08328', '#ffc44d', '#fff0a8'],
  red: ['#7c1524', '#b52430', '#e44c3e', '#ff9468'], fig: ['#2e1a3c', '#4d2c5c', '#73447c', '#a06c9c'],
  gold: ['#8a5410', '#c4851c', '#efbb3a', '#ffe88a'], pink: ['#93385c', '#cc5c7c', '#f08fa0', '#ffc6c4'],
  turtle: ['#1f4438', '#2f6a4c', '#569458', '#92bf6c'], beetle: ['#14313c', '#1c5a5c', '#2f8f7c', '#7fd8a8'],
  light: ['#d8a860', '#f2d490', '#fff0c4', '#fffdf0'], water: ['#1c5c84', '#2f8bb0', '#62bfd0', '#b8ecea'],
};

// ── 主角：旅人 ──
function traveler(dir, ph) {
  const s = Math.sin(ph), bob = Math.abs(s) > 0.5 ? 1 : 0, y = bob, parts = [];
  const leg = (x, k) => C(x, 24, x + (dir === 'side' ? k * 2.6 : 0), 28.4 - Math.max(0, k) * (dir === 'side' ? 1 : 2), 1.5, 1.5, R.leather);
  const lk = Math.abs(s) > 0.5 ? Math.sign(s) : 0;
  if (dir === 'side') {
    parts.push(leg(10.6, -lk), leg(9.8, lk));
    parts.push(P([[6, 13 + y], [11, 13 + y], [10, 25 + y], [4 - lk * 0.6, 25.5 + y]], R.terra));           // 披風
    parts.push(P([[7.6, 13 + y], [13, 13 + y], [14, 24.5 + y], [7.2, 24.5 + y]], R.cream, { nx: 0.2 }));
    parts.push(C(10.6, 15.5 + y, 10.8 + lk * 2.8, 20.5 + y, 1.5, 1.25, R.cream), E(10.9 + lk * 3, 21.4 + y, 1.3, 1.3, R.skin));
    parts.push(E(9.8, 13.4 + y, 4.4, 1.9, R.terra));
    parts.push(E(10.4, 7.8 + y, 5.2, 5.3, R.skin, { bias: 0.24 }), E(9, 4.6 + y, 5.9, 3.7, R.hair, { noInk: 1 }), E(6.6, 8.2 + y, 2.9, 4, R.hair, { noInk: 1 }));
    parts.push(X([[12, 9 + y], [12, 10 + y]], '#241820'), X([[13, 12 + y]], '#a9684a'), X([[11, 11 + y]], '#e0926e'));
  } else {
    parts.push(leg(7.8, lk), leg(12.2, -lk));
    if (dir === 'down') parts.push(P([[4.6, 13 + y], [15.4, 13 + y], [17, 24.6 + y], [3, 24.6 + y]], R.terra, { bias: -0.18 }));
    parts.push(P([[6.4, 13 + y], [13.6, 13 + y], [14.8, 25 + y], [5.2, 25 + y]], R.cream));
    if (dir === 'down') {
      parts.push(C(6, 15 + y, 5, 20 + y - lk, 1.6, 1.3, R.cream), C(14, 15 + y, 15, 20 + y + lk, 1.6, 1.3, R.cream));
      parts.push(E(5, 21 + y - lk, 1.3, 1.3, R.skin), E(15, 21 + y + lk, 1.3, 1.3, R.skin));
      parts.push(P([[6, 19 + y], [14, 19 + y], [14, 20.6 + y], [6, 20.6 + y]], R.leather));
      parts.push(C(7, 13.5 + y, 13.4, 19.5 + y, 0.8, 0.8, R.leather));
      parts.push(E(10, 13.5 + y, 5, 2, R.terra));
    } else parts.push(P([[5, 12.6 + y], [15, 12.6 + y], [17, 25.4 + y], [3, 25.4 + y]], R.terra), E(10, 13.2 + y, 5, 2, R.terra));
    parts.push(E(10, 7.8 + y, 5.4, 5.3, R.skin, { bias: 0.24 }));
    if (dir === 'down') {
      parts.push(E(10, 4.4 + y, 6, 3.7, R.hair, { noInk: 1 }), E(4.9, 7.2 + y, 1.4, 3.4, R.hair), E(15.1, 7.2 + y, 1.4, 3.4, R.hair));
      parts.push(X([[7, 9 + y], [7, 10 + y], [12, 9 + y], [12, 10 + y]], '#241820'), X([[9, 12 + y], [10, 12 + y]], '#a9684a'), X([[6, 11 + y], [13, 11 + y]], '#e0926e'));
      parts.push(X([[8, 7 + y], [12, 7 + y]], '#352126'));
    } else parts.push(E(10, 6.8 + y, 6, 5.6, R.hair), E(10, 10.5 + y, 4.6, 2.4, R.hair));
  }
  return paint(20, 30, parts);
}

// ── 起初的人：以光為衣；後來的人穿羊毛和染色的布 ──
const GARB = { light: R.light, fine: ['#3a6a94', '#6ea4cc', '#c4e2f2', '#ffffff'], dim: ['#5f584e', '#857a69', '#a99d84', '#c6bba0'], leaf: ['#24451f', '#3a6a2b', '#5a8f39', '#8cba55'], skin: ['#543520', '#7c5236', '#a5764c', '#cda274'],
  wool: ['#83786c', '#b3a893', '#dccfb4', '#f6eed8'], clay: ['#5e231c', '#8f3a28', '#ba5838', '#de8456'], sky: ['#22405c', '#345f86', '#4f86aa', '#86b6cc'], ochre: ['#6e4a1c', '#9c6c28', '#c89440', '#ecc070'], moss: ['#35462a', '#506638', '#728c4e', '#9fb474'], plum: ['#3a2342', '#5a3864', '#81588a', '#ae86b2'], ash: ['#3c3842', '#58525c', '#7a7276', '#a29a98'], linen: ['#8a8478', '#c2baa8', '#ebe5d2', '#fffdf2'], royal: ['#8a5410', '#c89030', '#f0dca0', '#fff8dc'],
  coat: ['#0b0c0d', '#1b1c1d', '#2b2c2d', '#3b3c3d'],  teal: ['#143a3c', '#226058', '#3c8a7a', '#80c0a8'], rose: ['#64222e', '#983a4a', '#c8606e', '#eea4a0'], sun: ['#7c4c10', '#b87c1c', '#e8b040', '#fce08c'], lilac: ['#403a68', '#625a92', '#8c84bc', '#c0b8e0'], fur: ['#4a2010', '#743818', '#a0582a', '#c88448'] };
const HAIR = { dark: R.hair, black: ['#131118', '#24202c', '#3a3442', '#585060'], auburn: ['#361811', '#5a2a1b', '#844429', '#ab6a42'], brown: ['#2a1b14', '#483020', '#694830', '#8f6a48'], grey: ['#56545e', '#7f7c86', '#a8a5ac', '#d2ced0'], white: ['#8c8a94', '#bcb8c0', '#e4e0e2', '#fffaf4'], nemes: ['#1c3a70', '#2a5a9c', '#e8b83a', '#ffe88a'], red: ['#4a1408', '#7c2814', '#b04822', '#dc7a3c'], veil: ['#8a4a64', '#c07e98', '#ecb4c6', '#ffe4ec'] };
export const WHO = { adam: {}, eve: { w: 1, fl: 1 }, cain: { hair: 'auburn', band: '#d8a24a' }, abel: { hair: 'brown', nb: 1, band: '#8fb4c8' }, seth: { hair: 'brown', band: '#9fc46a' }, lamech: { hair: 'black', band: '#ffd76a' }, wife: { w: 1, hair: 'black', band: '#d88a5a' }, adah: { w: 1, hair: 'auburn', band: '#7fd0c8' }, zillah: { w: 1, hair: 'black', band: '#f0a0b8' }, naamah: { w: 1, hair: 'brown', band: '#ffe08a' }, boy: { hair: 'brown', nb: 1 }, girl: { w: 1, hair: 'auburn', band: '#f8c0c0' }, man: { hair: 'black' }, elder: { hair: 'grey', band: '#c8b890' }, youth: { hair: 'dark', nb: 1, band: '#d86a4a' }, woman: { w: 1, hair: 'dark', band: '#c8a0e0' }, crone: { w: 1, hair: 'grey', band: '#a0b8c8' },
  enosh: { hair: 'black', band: '#7fd0c8' }, kenan: { hair: 'auburn', band: '#f0d080' }, mahal: { hair: 'black', band: '#a0d0f0' }, jared: { hair: 'brown', band: '#e08a5a' }, enoch: { hair: 'dark', band: '#fff0b0' }, methu: { hair: 'auburn', band: '#b8e08a' }, lamek: { hair: 'brown', band: '#c8a0e0' }, noah: { hair: 'dark', band: '#8fc4f0' }, shem: { hair: 'black', nb: 1, band: '#e8c860' }, ham: { hair: 'auburn', nb: 1, band: '#e07a5a' }, japh: { hair: 'brown', nb: 1, band: '#7ab8e0' },
  terah: { hair: 'brown', band: '#e8b060' }, abram: { hair: 'dark', band: '#f4e2a8' }, nahor: { hair: 'auburn', band: '#8fc8a0' }, haran: { hair: 'black', band: '#e07a5a' }, lot: { hair: 'black', nb: 1, band: '#e07a5a' }, sarai: { w: 1, hair: 'dark', band: '#a8d8f0' }, milcah: { w: 1, hair: 'black', band: '#f0b070' }, iscah: { w: 1, hair: 'black', band: '#c8a0e0' },
  egypt: { hair: 'black', nb: 1, eg: 1, band: '#d8b04a' }, egyptw: { w: 1, hair: 'black', eg: 1, band: '#58c0c8' }, vizier: { hair: 'black', nb: 1, eg: 1, band: '#e05a3a' }, pharaoh: { hair: 'nemes', eg: 2, band: '#ffe88a', nb: 1 },
  kingA: { hair: 'black', crown: '#e44c3e' }, kingB: { hair: 'brown', crown: '#58c0c8' }, kingC: { hair: 'auburn', crown: '#8fd05a' }, kingD: { hair: 'grey', crown: '#c8a0e0' }, melchi: { hair: 'grey', crown: '#ffffff' }, abime: { hair: 'dark', crown: '#58a0e0' }, mamre: { hair: 'brown', band: '#9fc46a' }, eshcol: { hair: 'auburn', band: '#c8a0e0' }, aner: { hair: 'black', band: '#f0a050' },
  hagar: { w: 1, hair: 'black', band: '#f0b050' }, ishmael: { hair: 'black', nb: 1, band: '#f0b050' }, abraham: { hair: 'grey', band: '#f4e2a8' }, sarah: { w: 1, hair: 'grey', band: '#a8d8f0' }, guest: { hair: 'dark', band: '#fff4d0' }, guestB: { hair: 'brown', band: '#e8ecff' }, lotwife: { w: 1, hair: 'brown', band: '#e07a5a' }, dauA: { w: 1, hair: 'black', band: '#ffd070' }, dauB: { w: 1, hair: 'dark', band: '#8fd0c0' },
  isaac: { hair: 'brown', nb: 1, band: '#8fd0a0' }, isaacm: { hair: 'brown', band: '#8fd0a0' }, rebekah: { w: 1, hair: 'dark', band: '#ff9eb0' }, bride: { w: 1, hair: 'veil', band: '#ff9eb0' }, laban: { hair: 'black', band: '#f0a040' }, bethuel: { hair: 'grey', band: '#e8b060' }, keturah: { w: 1, hair: 'auburn', band: '#f0d080' }, phicol: { hair: 'black', band: '#e04c3e' }, ephron: { hair: 'auburn', band: '#9fc46a' },
  simeon: { hair: 'black', band: '#d8685a' }, levi: { hair: 'dark', band: '#a0c8f0' }, judah: { hair: 'auburn', band: '#f0c860' }, reubenm: { hair: 'brown', band: '#f0a070' }, dan: { hair: 'black', nb: 1, band: '#e8e0b0' }, naph: { hair: 'brown', nb: 1, band: '#9fe0a0' }, gad: { hair: 'dark', band: '#c0a0e8' }, asher: { hair: 'auburn', nb: 1, band: '#f8d890' }, issa: { hair: 'brown', band: '#80c8d8' }, zebu: { hair: 'black', nb: 1, band: '#f0b0b8' },
  joseph: { hair: 'dark', nb: 1, band: '#ffe070' }, dinah: { w: 1, hair: 'auburn', band: '#ffb0cc' }, shechem: { hair: 'black', nb: 1, crown: '#58c0a0' }, hamor: { hair: 'grey', crown: '#c8604a' }, debora: { w: 1, hair: 'grey', band: '#c8e0a0' }, hirah: { hair: 'brown', band: '#e0905a' }, tamar: { w: 1, hair: 'dark', band: '#c8d8e8' }, tamarv: { w: 1, hair: 'veil', band: '#c8d8e8' }, shelah: { hair: 'auburn', nb: 1, band: '#d0e890' }, merchant: { hair: 'black', band: '#58c8c0' }, merchantb: { hair: 'brown', band: '#f0b040' },
  josephr: { hair: 'black', nb: 1, eg: 1, band: '#ffd24a' }, josepho: { hair: 'white', nb: 1, eg: 1, band: '#ffd24a' }, asenath: { w: 1, hair: 'black', eg: 1, band: '#ffe070' }, sage: { hair: 'grey', nb: 1, eg: 1, band: '#8a6ad8' }, sageb: { hair: 'black', nb: 1, eg: 1, band: '#8a6ad8' }, benjamin: { hair: 'auburn', nb: 1, band: '#a0e8c4' }, steward: { hair: 'black', nb: 1, eg: 1, band: '#3aa06a' }, interp: { hair: 'brown', nb: 1, eg: 1, band: '#f0a0c0' }, israel: { hair: 'white', band: '#58b8a8' }, manasseh: { hair: 'black', nb: 1, band: '#f0a050' }, ephraim: { hair: 'black', nb: 1, band: '#60b0f0' }, healer: { hair: 'grey', nb: 1, eg: 1, band: '#f8f4e8' },
  potiphar: { hair: 'black', nb: 1, eg: 1, crown: '#e05a3a' }, potwife: { w: 1, hair: 'black', eg: 1, band: '#ff9ac8' }, butler: { hair: 'black', nb: 1, eg: 1, band: '#b060d0' }, baker: { hair: 'black', nb: 1, eg: 1, band: '#f4f0e0' }, jailer: { hair: 'grey', nb: 1, eg: 1, band: '#8a9ab0' }, edking: { hair: 'black', crown: '#e8a040' }, edkingb: { hair: 'red', crown: '#c85a3a' },
  esau: { hair: 'red', band: '#e8c070' }, esauy: { hair: 'red', nb: 1, band: '#e8c070' }, jacob: { hair: 'dark', nb: 1, band: '#9fd8c8' }, jacobm: { hair: 'dark', band: '#9fd8c8' }, rachel: { w: 1, hair: 'auburn', band: '#fff0a8' }, leah: { w: 1, hair: 'black', band: '#d8c8f8' }, bilhah: { w: 1, hair: 'brown', band: '#e8a070' }, zilpah: { w: 1, hair: 'dark', band: '#a8d090' }, reuben: { hair: 'black', nb: 1, band: '#e8a070' } };
// 非利士人的羽冠：一圈直立的羽毛，下面一道寬邊
function plumed(c, who, dir, y) {
  const g = c.getContext('2d'), side = !['down', 'walk', 'glum', 'up', 'pray'].includes(dir), left = side ? 4 : 4, right = side ? 14 : 15;
  for (let x = left; x <= right; x++) { const tone = (x - left) % 3, tall = tone === 1 ? 0 : 1; g.fillStyle = ['#7c2420', '#d86848', '#a83c30'][tone]; g.fillRect(x, tall, 1, 5 + y - tall); g.fillStyle = tone === 1 ? '#ffd8a0' : '#e89868'; g.fillRect(x, tall, 1, 1); }
  g.fillStyle = who.plume; g.fillRect(left, 5 + y, right - left + 1, 2); g.fillStyle = '#4a2c18'; g.fillRect(left, 7 + y, right - left + 1, 1); return c;
}
// 埃及人的項圈；法老的頭巾和鬍飾
function regal(c, who, dir, y) { if (who.plume) plumed(c, who, dir, y); if (who.crown) { const q = c.getContext('2d'), sd = !['down', 'walk', 'glum', 'up', 'pray'].includes(dir), x0 = sd ? 5 : 4, x1 = sd ? 14 : 15; for (let x = x0; x <= x1; x++) { q.fillStyle = x > x1 - 3 ? '#c88a24' : '#f0c040'; q.fillRect(x, 3 + y, 1, 2); if ((x - x0) % 3 === 0) { q.fillStyle = '#ffe88a'; q.fillRect(x, 1 + y, 1, 2); } } q.fillStyle = who.crown; q.fillRect(sd ? 11 : 9, 3 + y, 2, 1); } if (!who.eg) return c; const g = c.getContext('2d'), px = g.getImageData(0, 0, c.width, c.height).data, dot = (l, k) => { g.fillStyle = k; for (const [a, b] of l) if (px[((b + y) * c.width + a) * 4 + 3]) g.fillRect(a, b + y, 1, 1); }, side = !['down', 'walk', 'glum', 'up', 'pray'].includes(dir), r = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  if (side) { dot(r(8, 12).map(x => [x, 14]), '#2f8a94'); dot(r(8, 12).map(x => [x, 15]), '#d8a030'); } else { dot(r(6, 13).map(x => [x, 14]), '#2f8a94'); dot(r(6, 13).map(x => [x, 15]), '#d8a030'); dot(r(7, 12).map(x => [x, 16]), '#a8382a'); }
  if (who.eg === 2) { const put = (x, b, k) => { g.fillStyle = k; g.fillRect(x, b + y, 1, 1); }; for (let b = 2; b < 18; b++) { const k = b % 2 ? '#2a5a9c' : '#efbb3a'; if (side) { for (let x = 3; x < (b < 6 ? 13 : 7) - (b > 13 ? 1 : 0); x++) put(x, b, k); } else if (dir === 'up' || dir === 'pray') { for (let x = 3; x < 17; x++) if (b < 14 && !(b < 4 && (x < 5 || x > 14))) put(x, b, k); } else for (let x = 2; x < 18; x++) if (b < 6 ? !(b < 4 && (x < 5 || x > 14)) : x < 5 || x > 14) put(x, b, k); } if (side) { put(13, 5, '#ffe88a'); put(14, 4, '#e44c3e'); } else if (dir !== 'up' && dir !== 'pray') { for (const x of r(5, 14)) put(x, 6, '#ffe88a'); put(9, 4, '#e44c3e'); put(10, 4, '#e44c3e'); put(9, 5, '#ffe88a'); put(10, 5, '#ffe88a'); put(9, 14, '#6a4a1c'); put(10, 14, '#6a4a1c'); put(9, 15, '#6a4a1c'); put(10, 15, '#6a4a1c'); } }
  return c; }
function human(kind, ph, dir = 'down', closed = false, garb = 'light') {
  closed ||= !!WHO[kind]?.blind; const long = WHO[kind]?.w || WHO[kind]?.long; // blind 看不見的人；long 留長髮的男人（拿細耳人）
  const old = kind.endsWith('+'), who = old ? { ...WHO[kind.slice(0, -1)], hair: 'grey', nb: 0 } : WHO[kind] || {}, HH = HAIR[who.hair || 'dark'], cloth = GARB[garb], woven = !['light', 'dim', 'leaf', 'skin'].includes(garb), trim = (x0, x1, y) => woven ? [X(Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, 20 + y]), cloth[0]), X(Array.from({ length: x1 - x0 + 2 }, (_, i) => [x0 + i, 25]), cloth[3])] : garb === 'leaf' ? [X(Array.from({ length: 12 }, (_, i) => [x0 + (i * 5) % (x1 - x0), 15 + (i * 3) % 11 + y]), '#a9d06a'), X(Array.from({ length: 9 }, (_, i) => [x0 + 1 + (i * 4) % (x1 - x0), 16 + (i * 4) % 10 + y]), '#24451f')] : garb === 'skin' ? [X(Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, 26]), '#efe0c0'), X(Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, 25 + (i % 2)]), '#d8c49c'), X([[x0 + 2, 18 + y], [x0 + 3, 19 + y], [x0 + 5, 21 + y]], '#543520')] : [];
  const s = Math.sin(ph), glum = dir === 'glum', pray = dir === 'pray', y = !glum && s > 0.4 ? 1 : 0, w = who.w, p = [], H = { noInk: 1 }, sk = { bias: 0.24 }, eyes = l => X(l, closed ? '#a9684a' : '#241820'), band = (x0, x1, yy) => who.band ? [X(Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, yy + y]), who.band)] : [], beard = !w && !who.nb;
  if (['side', 'dig', 'smith', 'harp', 'flute'].includes(dir)) {
    const act = dir !== 'side', k = act ? 0 : Math.abs(s) > 0.5 ? Math.sign(s) : 0, arm = (x, yy) => C(10.4, 15.5 + y, x, yy, 1.5, 1.2, R.skin), up = Math.max(0, s);
    const tool = { side: () => [C(10.4, 15.5 + y, 10.6 + k * 2.6, 21 + y, 1.5, 1.2, R.skin)], dig: () => [C(14 + s, 12 + s * 3, 17 + s, 29, 0.8, 0.7, R.brown), arm(15 + s, 18 + s * 2)],
      smith: () => [arm(15, 19 - up * 7), C(15, 19 - up * 7, 17.6, 15.6 - up * 9, 0.8, 0.7, R.brown), E(17.4, 15 - up * 9, 2.2, 1.8, R.grey)],
      harp: () => [P([[12.4, 22], [12.4, 12], [13.6, 12], [14, 20], [18, 20], [18.2, 10.6], [19.4, 10.6], [19.4, 22]], R.gold), X([[15, 13], [15, 14], [15, 15], [15, 16], [15, 17], [15, 18], [17, 13], [17, 14], [17, 15], [17, 16], [17, 17], [17, 18]], '#fff4c8'), C(12.8, 12.4, 19, 11.4, 0.7, 0.7, R.gold), arm(15.4, 16 + s * 1.6)],
      flute: () => [C(13, 12.6 + y, 19.4, 15.4 + y, 0.8, 0.7, R.cream), arm(15.6 + s * 0.5, 15.4 + y)] }[dir];
    p.push(C(10.4, 24, 10.4 - k * 2.6, 29, 1.5, 1.3, R.skin), C(9.8, 24, 9.8 + k * 2.6, 29, 1.5, 1.3, R.skin));
    if (long) p.push(E(7.2, 13 + y, 3.4, 8.6, HH));
    p.push(P([[7, 13 + y], [12.6, 13 + y], [14, 27], [6, 27]], cloth, { bias: 0.12, nx: 0.2 }), ...trim(7, 13, y), ...(dir === 'flute' || dir === 'harp' ? [] : tool()));
    p.push(E(10.4, 8.4 + y, 5, 5, R.skin, sk), E(9, 4.8 + y, 5.8, 3.6, HH, H), E(6.6, 8.6 + y, 2.8, long ? 6 : 4, HH, H), ...band(5, 13, 6));
    if (beard) p.push(E(12, 12.8 + y, 2.6, 1.6, HH)); if (who.fl) p.push(X([[8, 4 + y], [11, 5 + y]], '#ffc6c4'), X([[9, 5 + y]], '#fff0a8'));
    if (dir === 'flute' || dir === 'harp') p.push(...tool()); p.push(eyes(closed ? [[12, 10 + y], [13, 10 + y]] : [[12, 9 + y], [12, 10 + y]]));
    return regal(paint(20, 31, p), who, dir, y);
  }
  const lift = dir === 'walk' ? [Math.max(0, s) * 2, Math.max(0, -s) * 2] : [0, 0];
  p.push(C(8, 24, 8, 29 - lift[0], 1.6, 1.4, R.skin), C(12, 24, 12, 29 - lift[1], 1.6, 1.4, R.skin));
  if (long && dir !== 'up' && !pray) p.push(E(10, 13 + y, w ? 6.4 : 7, w ? 10 : 9, HH));
  p.push(P([[w ? 6.6 : 5.6, 13 + y], [w ? 13.4 : 14.4, 13 + y], [15.6, 27], [4.4, 27]], cloth, { bias: 0.12 }), ...trim(5, 14, y));
  if (pray) p.push(C(6, 15 + y, 2.6, 6 + y, 1.7, 1.2, R.skin), C(14, 15 + y, 17.4, 6 + y, 1.7, 1.2, R.skin)); // 舉手禱告（背影）
  else p.push(C(6, 15 + y, 4.6, 21 + y, 1.6, 1.3, R.skin), C(14, 15 + y, 15.4, 21 + y, 1.6, 1.3, R.skin));
  if (dir === 'up' || pray) { p.push(E(10, 8.4 + y, 5.2, 5, R.skin)); if (long) p.push(E(10, 13 + y, 6, 9, HH)); p.push(E(10, 7 + y, 5.8, 5.8, HH, H), ...band(5, 14, 7)); return regal(paint(20, 31, p), who, dir, y); }
  p.push(P([[6.4, 13 + y], [13.4, 13 + y], [8, 21 + y], [6, 21 + y]], cloth, { bias: 0.2 }));
  const d = glum ? 1 : 0; p.push(E(10, 8.4 + y + d, 5, 5, R.skin, sk));
  p.push(E(10, 4.4 + y + d, 5.8, 3.5 + d * 0.8, HH, H), E(4.8, 8.6 + y + d, 1.4, long ? 5.5 : 2.4, HH, H), E(15.2, 8.6 + y + d, 1.4, long ? 5.5 : 2.4, HH, H), ...band(5, 14, 6 + d));
  if (beard) p.push(E(10, 13.2 + y + d, 3.7, 1.5, HH));
  if (glum) { p.push(X([[6, 9], [7, 10], [8, 10], [13, 9], [12, 10], [11, 10]], HH[0]), X([[7, 11], [12, 11]], '#241820'), X([[9, 13], [10, 13]], '#7a4030')); return regal(paint(20, 31, p), who, dir, y); } // 變了臉色：垂著頭、皺著眉
  p.push(eyes(closed ? [[6, 10 + y], [7, 10 + y], [12, 10 + y], [13, 10 + y]] : [[7, 9 + y], [7, 10 + y], [12, 9 + y], [12, 10 + y]]), X([[6, 11 + y], [13, 11 + y]], '#e0926e'));
  if (w) p.push(X([[9, 12 + y], [10, 12 + y]], '#b05848')); if (who.fl) p.push(X([[5, 5 + y], [14, 4 + y]], '#ffc6c4'), X([[6, 4 + y], [13, 5 + y]], '#fff0a8'));
  return regal(paint(20, 31, p), who, dir, y);
}
function bowing(kind, garb = 'light') { // 俯伏在地：跪著、雙手撐地、低頭（側面）
  const old = kind.endsWith('+'), who = (old ? WHO[kind.slice(0, -1)] : WHO[kind]) || {}, HH = HAIR[old ? 'grey' : who.hair || 'dark'], k = GARB[garb] || GARB.light, q = [C(17.6, 20, 20, 28.8, 1.6, 1.3, R.skin, { bias: -0.16 }), C(4, 28.8, 12.4, 28.8, 1.7, 1.5, R.skin)];
  if (who.w) q.push(E(16.4, 18.6, 4.4, 5, HH, { noInk: 1 }));
  q.push(P([[5, 18.4], [12, 15], [20, 15.6], [21, 21], [14.4, 23], [13.6, 27.6], [3.4, 27.6], [3.2, 22]], k, { bias: 0.12 }), X([[13, 16], [13, 17], [13, 18], [13, 19], [13, 20], [13, 21], [12, 22]], k[0]), X(Array.from({ length: 9 }, (_, i) => [4 + i, 26]), k[0]), C(20, 19.4, 23.6, 28.8, 1.7, 1.4, R.skin));
  q.push(E(24.4, 17.6, 4.9, 4.8, R.skin, { bias: 0.22 }), E(23.4, 14.4, 5.8, 3.6, HH, { noInk: 1 }), E(20.4, 17, 2.4, 3.6, HH, { noInk: 1 })); if (!who.w && !who.nb) q.push(E(26, 21.4, 2.8, 1.8, HH));
  if (who.band) q.push(X([[19, 17], [20, 17], [21, 17], [22, 16], [23, 16], [24, 16], [25, 16], [26, 16], [27, 17], [28, 17]], who.band)); q.push(X([[26, 19], [27, 19]], '#241820')); return paint(31, 31, q);
}
function sitting(kind, garb) { // 盤腿坐著
  const f = human(kind, 0, 'down', false, garb), c = newCanvas(22, 31), g = c.getContext('2d'); g.drawImage(f, 0, 0, 20, 22, 1, 6, 20, 22); g.drawImage(paint(22, 31, [C(5, 28.2, 16, 28.8, 1.8, 1.6, R.skin), C(17, 28.2, 6, 28.8, 1.8, 1.6, R.skin), E(11, 26.4, 7.4, 2.4, GARB[garb] || GARB.light)]), 0, 0); return c;
}
const COAT = [['#7c1c28', '#b83038', '#e85c4c', '#ffa070'], ['#8a5410', '#c4851c', '#f0c040', '#ffe894'], ['#1c4a34', '#2c7a4c', '#54b06c', '#a4e0a0'], ['#1c3a70', '#2c5ca4', '#5490d4', '#a4ccf4'], ['#4a2060', '#743a90', '#a868c0', '#dcacec']];
const coated = c => { const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), K = GARB.coat.map(q => [1, 3, 5].map(i => parseInt(q.slice(i, i + 2), 16))); for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4, k = K.findIndex(q => q[0] === d.data[i] && q[1] === d.data[i + 1] && q[2] === d.data[i + 2]); if (k < 0 || !d.data[i + 3]) continue; const q = COAT[Math.floor(y / 2.6) % 5][k]; for (let j = 0; j < 3; j++) d.data[i + j] = parseInt(q.slice(1 + j * 2, 3 + j * 2), 16); } g.putImageData(d, 0, 0); return c; };
function lying(kind, garb) { // 躺臥：把閉眼的正面轉成橫的
  const f = human(kind, 0, 'down', true, garb), c = newCanvas(f.height, f.width), g = c.getContext('2d'); g.translate(0, f.width); g.rotate(-Math.PI / 2); g.drawImage(f, 0, 0); return c;
}

// ── 四足動物共用骨架 ──
function legs(xs, y0, y1, r, ramp, ph, sw = 2.2, hoof) {
  const a = [];
  xs.forEach((x, i) => {
    const k = Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.8 : 0)), fx = x + k * sw, fy = y1 - Math.max(0, Math.cos(ph + (i % 2 ? Math.PI : 0))) * 1.2;
    a.push(C(x, y0, fx, fy, r, r * 0.78, ramp, { bias: i % 2 ? -0.22 : 0 }));
    if (hoof) a.push(E(fx, fy + 0.6, r * 0.95, 0.9, hoof));
  });
  return a;
}
const eye = (x, y) => X([[x, y]], '#17121c');

const GIR = ['#94621e', '#c48c34', '#e6b854', '#fbe09a'], CAM = ['#7c5228', '#a87840', '#cfa264', '#ecca92'];
const HRN = ['#4a3420', '#7c5a34', '#ac8450', '#dcb880'];
const BEAST = {
  sheep: ph => paint(30, 24, [...legs([9, 11, 19, 21], 15, 21.6, 1.5, R.dark, ph, 1.6),
    ...[[8, 12], [12, 9], [17, 9], [21, 12], [18, 15], [11, 15], [15, 12]].map(([x, y]) => E(x, y, 4.9, 4.4, R.wool, { g: 1, cn: [15, 12, 9, 7] })),
    E(25, 9.5, 3, 3.6, R.dark, { rot: -0.4 }), E(23.6, 6.6, 3, 2.2, R.wool), C(22.4, 9, 21.4, 10.4, 1, 0.8, R.dark), X([[25, 9]], '#f8f0d8')]),
  goat: ph => paint(30, 26, [...legs([9, 11, 19, 21], 16, 24, 1.3, R.brown, ph, 1.8, R.dark), E(5.4, 10, 1.6, 2.2, R.brown), E(14.4, 13.4, 8.6, 5, R.brown), C(20, 12, 24, 8, 2.6, 2.2, R.brown), E(25.4, 7.4, 3.4, 2.6, R.brown, { rot: 0.3 }), C(23.6, 5, 20.6, 1.6, 0.9, 0.6, R.cream), C(25, 4.8, 23, 1.2, 0.8, 0.5, R.cream), C(26.4, 10, 26, 13, 0.8, 0.5, R.cream), E(12, 14, 3.4, 2.4, R.cream), eye(26, 7)]),
  cowfat: ph => { const K = ['#5c4632', '#94744e', '#d4b483', '#f6e2b8'], B = ['#4a2418', '#74382a', '#a4543c', '#cc7c5c']; return paint(48, 35, [C(6, 12, 3.4, 22, 0.9, 0.7, K), E(3.4, 23.5, 1.4, 2, R.brown), ...legs([11, 14, 30, 33], 21, 32, 2.6, K, ph, 2, R.dark), E(21, 15.4, 16, 10, K), E(32, 13, 8, 8.2, K, { g: 99 }), E(16, 12, 5, 3.6, B, { noInk: 1 }), E(27, 17, 4.6, 3.4, B, { noInk: 1 }), E(23.6, 24, 3.6, 2, ['#8a4a48', '#c07a74', '#e8aaa0'], { noInk: 1 }), E(40, 12.4, 5, 4.6, K, { rot: 0.35 }), E(43.4, 15, 3, 2.7, R.cream), C(38, 8.4, 36.6, 3.8, 1.2, 0.6, R.cream), C(41, 8, 43.4, 4, 1.2, 0.6, R.cream), E(35.6, 10.2, 2.6, 1.3, B, { rot: -0.3 }), eye(41, 11), X([[44, 14]], '#5a2f22')]); },
  cowlean: ph => { const K = ['#2c2824', '#4a443c', '#6e665a', '#948a7a'], n = { noInk: 1 }; return paint(46, 35, [C(6, 13, 3.6, 23, 0.8, 0.6, K), E(3.6, 24, 1.2, 1.8, R.dark), ...legs([11, 14, 29, 32], 18, 32, 1.4, K, ph, 2, R.dark), P([[6, 11], [18, 9.6], [31, 8.4], [36, 13], [32, 18.6], [20, 16.4], [9, 18]], K), ...[13, 16.4, 19.8, 23.2, 26.6].map(x => C(x, 11, x - 0.8, 15.8, 0.5, 0.5, ['#1c1814', '#2c2824'], n)), C(8, 10.6, 31, 8.8, 0.7, 0.6, ['#a89c88', '#c4b8a0'], n), C(33, 12, 38, 14.4, 2.2, 1.9, K), E(39.6, 15.4, 4, 3.2, K, { rot: 0.5 }), E(42.4, 18, 2.2, 1.9, K), C(38, 12, 36.6, 7.4, 1, 0.5, R.cream), C(40.6, 12, 43, 8.4, 1, 0.5, R.cream), E(35.8, 13, 2.2, 1.1, K, { rot: -0.3 }), eye(40, 14)]); },
  horse: ph => { const K = ['#3a2014', '#64381f', '#925a30', '#bc8450']; return paint(46, 38, [C(7, 13, 3.4, 25, 1.4, 1, R.dark), ...legs([11, 14, 28, 31], 20, 35, 1.9, K, ph, 2.4, R.dark), E(20, 17, 13, 6.8, K), C(29, 16, 35, 7, 4, 2.6, K), E(38.6, 7, 4.6, 2.7, K, { rot: 0.45 }), C(33, 4.4, 27.6, 14, 1.6, 1.2, R.dark), C(34.4, 4.4, 34, 1.8, 1, 0.5, K), eye(37, 6), C(36.4, 9.8, 41, 5.4, 0.5, 0.5, R.gold, { noInk: 1 }), X([[42, 9]], '#241810')]); },
  wolf: ph => { const K = ['#34343c', '#54545e', '#7c7a82', '#a8a4a6']; return paint(38, 25, [C(6, 12, 1.6, 17, 2, 1.2, K), ...legs([10, 12.6, 23, 25.6], 14, 23, 1.4, K, ph, 2), E(16.6, 12, 9.6, 4.6, K), E(24, 11, 4.6, 4.8, K), E(29, 8, 3.8, 3.2, K, { rot: 0.2 }), C(31, 8.6, 35, 9.8, 1.5, 0.9, K), P([[26, 6], [26.6, 1.6], [29, 4.6]], K), eye(30, 7), X([[35, 9]], '#141014')]); },
  ox: ph => paint(46, 34, [C(6, 12, 3.4, 21, 0.9, 0.7, R.ox), E(3.4, 22.5, 1.4, 2, R.brown), ...legs([11, 14, 29, 32], 20, 31, 2.4, R.ox, ph, 2, R.dark),
    E(20, 15, 14.5, 8.4, R.ox), E(31, 12.6, 7, 7.4, R.ox, { g: 99 }), E(38, 12, 4.8, 4.4, R.ox, { rot: 0.35 }), E(41.4, 14.6, 2.9, 2.6, R.cream),
    C(36, 8.4, 34.6, 3.6, 1.2, 0.6, R.cream), C(39, 8, 41.4, 3.8, 1.2, 0.6, R.cream), E(33.6, 10, 2.6, 1.3, R.ox, { rot: -0.3 }), eye(39, 11), X([[42, 14]], '#5a2f22')]),
  sheepb: ph => paint(30, 24, [...legs([9, 11, 19, 21], 15, 21.6, 1.5, R.dark, ph, 1.6), ...[[8, 12], [12, 9], [17, 9], [21, 12], [18, 15], [11, 15], [15, 12]].map(([x, y]) => E(x, y, 4.9, 4.4, ['#1c1820', '#302a34', '#4a424c', '#6c626c'], { g: 1, cn: [15, 12, 9, 7] })), E(25, 9.5, 3, 3.6, R.dark, { rot: -0.4 }), E(23.6, 6.6, 3, 2.2, ['#1c1820', '#302a34', '#4a424c', '#6c626c']), C(22.4, 9, 21.4, 10.4, 1, 0.8, R.dark), X([[25, 9]], '#f8f0d8')]),
  sheeps: ph => paint(30, 24, [...legs([9, 11, 19, 21], 15, 21.6, 1.5, R.dark, ph, 1.6), ...[[8, 12], [12, 9], [17, 9], [21, 12], [18, 15], [11, 15], [15, 12]].map(([x, y]) => E(x, y, 4.9, 4.4, R.wool, { g: 1, cn: [15, 12, 9, 7] })), ...[[8, 10], [13, 14], [15, 8], [19, 12], [21, 9.4], [10, 15]].map(([x, y]) => E(x, y, 1.7, 1.4, ['#3b2420', '#5c3a2a', '#83563a'], { noInk: 1 })), E(25, 9.5, 3, 3.6, R.dark, { rot: -0.4 }), E(23.6, 6.6, 3, 2.2, R.wool), C(22.4, 9, 21.4, 10.4, 1, 0.8, R.dark), X([[25, 9]], '#f8f0d8')]),
  goats: ph => paint(30, 26, [...legs([9, 11, 19, 21], 16, 24, 1.3, R.brown, ph, 1.8, R.dark), E(5.4, 10, 1.6, 2.2, R.brown), E(14.4, 13.4, 8.6, 5, R.brown), C(20, 12, 24, 8, 2.6, 2.2, R.brown), E(25.4, 7.4, 3.4, 2.6, R.brown, { rot: 0.3 }), ...[[8, 12, 2], [12, 10.6, 1.8], [15, 15, 2], [19, 11.6, 1.7], [11.4, 16, 1.4], [22, 9.6, 1.3]].map(([x, y, a]) => E(x, y, a, a * 0.8, R.cream, { noInk: 1 })), C(23.6, 5, 20.6, 1.6, 0.9, 0.6, R.cream), C(25, 4.8, 23, 1.2, 0.8, 0.5, R.cream), C(26.4, 10, 26, 13, 0.8, 0.5, R.cream), eye(26, 7)]),
  ram: ph => paint(34, 28, [...legs([10, 12, 21, 23], 18, 25.6, 1.6, R.dark, ph, 1.6), ...[[9, 15], [13, 12], [18, 12], [22, 14], [19, 18], [12, 18], [16, 15]].map(([x, y]) => E(x, y, 5.2, 4.7, R.wool, { g: 1, cn: [15, 12, 9, 7] })), E(27.4, 12, 3.4, 4.2, R.dark, { rot: -0.4 }), C(24, 8.4, 20.4, 7.4, 1.9, 1.7, HRN), C(20.4, 7.4, 19.4, 11, 1.7, 1.5, HRN), C(19.4, 11, 22.4, 12.8, 1.5, 1.1, HRN), C(22.4, 12.8, 24, 11, 1, 0.7, HRN), E(25.6, 8.4, 3, 2.2, R.wool), X([[28, 11]], '#f8f0d8')]),
  lion: ph => paint(46, 32, [C(8, 13, 3, 8, 1.1, 0.9, R.lion), E(3, 7, 2, 2, R.mane), ...legs([11, 14, 28, 31], 18, 29, 2.3, R.lion, ph, 2.4),
    E(19, 15.6, 12.5, 6.4, R.lion), E(33, 12.6, 8.4, 9, R.mane), E(35, 12, 6.8, 7, R.mane, { bias: 0.12 }), E(37, 12, 4.8, 4.8, R.lion),
    E(40.4, 13.8, 2.6, 2.2, R.cream), E(33.4, 6.4, 1.9, 1.9, R.lion), X([[42, 12], [41, 12]], '#4d2413'), eye(38, 11)]),
  lioness: ph => paint(46, 32, [C(8, 13, 3, 8, 1.1, 0.9, R.lion), E(3, 7, 2, 2, R.mane), ...legs([11, 14, 28, 31], 18, 29, 2.2, R.lion, ph, 2.4), E(19, 15.8, 12, 5.8, R.lion), C(29, 14, 35, 12, 4.4, 4, R.lion), E(37, 11.6, 4.8, 4.6, R.lion), E(40.4, 13.4, 2.6, 2.1, R.cream), E(33.8, 6.8, 1.9, 1.9, R.lion), E(38, 6.6, 1.7, 1.8, R.lion), X([[42, 12], [41, 12]], '#4d2413'), eye(38, 11)]),
  doe: ph => paint(38, 40, [...legs([9, 11, 22, 24], 25, 37.6, 1.3, R.deer, ph, 2.2, R.dark), E(6, 20.6, 2, 2.6, R.cream), E(16, 22.4, 10, 5.4, R.deer), E(17, 25, 8, 2.6, R.cream, { bias: -.1 }), C(23, 20, 28, 12.6, 3, 2, R.deer), E(30.2, 11, 4, 2.7, R.deer, { rot: 0.3 }), E(26, 8.4, 2.8, 1.3, R.deer, { rot: 0.6 }), eye(30, 10), X([[34, 12]], '#1d1418'), X([[12, 19], [15, 20], [18, 19], [10, 21], [21, 21]], '#f8f0d8')]),
  deer: ph => paint(38, 40, [...legs([9, 11, 22, 24], 25, 37.6, 1.4, R.deer, ph, 2.2, R.dark), E(6, 20.6, 2, 2.6, R.cream), E(16, 22, 10.6, 5.8, R.deer), E(17, 25, 8, 2.8, R.cream, { bias: -.1 }),
    C(23, 20, 28, 12, 3.4, 2.2, R.deer), E(30.4, 10.6, 4.2, 2.8, R.deer, { rot: 0.3 }), E(26.6, 8.6, 2.4, 1.2, R.deer, { rot: 0.5 }),
    C(28, 8, 26, 1.8, 0.8, 0.6, R.brown), C(27, 5, 23.4, 2.6, 0.7, 0.5, R.brown), C(29.4, 7.8, 32, 2, 0.8, 0.6, R.brown), C(30.8, 4.8, 34, 4, 0.7, 0.5, R.brown),
    eye(30, 10), X([[34, 12]], '#1d1418'), X([[12, 19], [15, 20], [18, 19], [10, 21], [21, 21]], '#f8f0d8')]),
  elephant: ph => paint(68, 54, [C(8, 20, 5, 31, 1, 0.8, R.grey), ...legs([15, 20, 38, 43], 32, 50, 4.8, R.grey, ph, 2),
    E(27, 23, 20, 14.6, R.grey), E(47, 19, 10.4, 11, R.grey), C(54, 23, 59, 38, 4.2, 2.4, R.grey, { g: 7 }), C(59, 38, 62, 41, 2.3, 2, R.grey, { g: 7 }),
    C(53, 27, 58, 30, 1.4, 0.8, R.cream), E(41.4, 20, 7.4, 9.4, R.grey, { bias: -0.1 + Math.sin(ph) * 0.03, rot: 0.15 + Math.sin(ph) * 0.06 }), eye(51, 17), X([[51, 16]], '#474b5c')]),
  fox: ph => paint(34, 22, [C(9, 13, 3, 9 + Math.sin(ph), 3, 2.6, R.fox), E(2.6, 7.6 + Math.sin(ph), 2, 2, R.white), ...legs([12, 14, 21, 23], 14, 19.8, 1.2, R.brown, ph, 1.8),
    E(17, 12.6, 7.8, 4, R.fox), E(26, 9, 4.2, 3.8, R.fox), P([[23, 7], [24, 2.6], [26.4, 6]], R.fox), P([[27, 6], [29.6, 3], [29.6, 8]], R.fox), E(29.4, 11, 2.4, 1.4, R.white), eye(27, 9), X([[31, 10]], '#1d1418')]),
  giraffe: ph => paint(46, 64, [C(9, 32, 6, 42, 0.8, 0.7, GIR), E(5.8, 43, 1.2, 2, R.brown), ...legs([13, 16, 27, 30], 37, 61.4, 1.7, GIR, ph, 2.4, R.dark), E(20.6, 34, 11.4, 6.4, GIR, { rot: -0.22 }), C(28.4, 31, 34, 10, 4, 2.3, GIR), E(37.6, 8.6, 4.6, 2.6, GIR, { rot: 0.3 }), E(41, 10, 1.9, 1.6, R.cream), C(34.6, 6, 34, 2.4, 0.6, 0.8, R.brown), E(32.6, 8.4, 2, 1, GIR, { rot: 0.4 }),
    ...[[14, 32, 2.4], [19, 35, 2.6], [24.6, 33, 2.3], [20, 30.4, 1.9], [27.6, 28.6, 1.8], [29.4, 23.6, 1.6], [31, 19, 1.4], [32.4, 14.6, 1.2], [14.4, 37, 1.5], [26, 37, 1.6]].map(([x, y, q]) => E(x, y, q, q * 0.85, ['#6e3a18', '#8f4e20', '#a8622c', '#bc7638'], { noInk: 1 })), eye(37, 8)]),
  camel: ph => paint(50, 44, [C(9, 20, 6.4, 29, 0.9, 0.7, CAM), E(6.2, 30, 1.2, 1.8, R.brown), ...legs([13, 16, 30, 33], 25, 41.4, 1.9, CAM, ph, 2.2, R.brown), E(22, 21.6, 13.4, 6.8, CAM), E(17, 14.6, 5, 5.6, CAM), E(27.4, 14.6, 5, 5.6, CAM), C(34, 21, 39, 17, 3.4, 2.8, CAM), C(39, 17, 40, 9, 2.6, 2.3, CAM), E(43, 8, 4.4, 2.7, CAM, { rot: 0.2 }), E(39.6, 5.4, 1.2, 1.8, CAM), eye(42, 7), X([[46, 9]], '#5a3a1c')]),
  zebra: ph => paint(44, 38, [C(8, 16, 5, 25, 0.8, 0.7, R.white), E(4.8, 26, 1.2, 2.2, R.dark), ...legs([12, 14, 27, 29], 22, 35.4, 1.7, R.white, ph, 2.2, R.dark), E(19.6, 18.6, 12, 6.6, R.white), C(28, 16.4, 33.6, 9.6, 4, 3, R.white), E(36.6, 10.6, 4.8, 2.9, R.white, { rot: 0.4 }), E(39.6, 12.6, 1.9, 1.7, R.dark), C(32.4, 7, 31.6, 3, 1.1, 0.7, R.white),
    ...[[11, 14, 10, 23], [14.6, 12.6, 14, 24.6], [18.4, 12.4, 18.2, 25], [22.2, 12.6, 22.6, 24.4], [25.8, 13, 26.8, 21.6], [28, 12, 31.4, 17.6], [30, 9.8, 34, 14], [34.4, 8.2, 35.4, 12.4]].map(([a, b, c, d]) => C(a, b, c, d, 0.75, 0.6, R.dark, { noInk: 1 })), C(27, 12, 31.4, 5, 1.1, 0.9, R.dark, { noInk: 1 }), eye(36, 10)]),
  bear: ph => paint(46, 34, [...legs([11, 15, 28, 32], 19, 30.6, 3.1, R.brown, ph, 2.2, R.dark), E(20, 16.4, 14.6, 9, R.brown), E(35, 13.6, 6.6, 6.2, R.brown), E(31.6, 8, 2.1, 2.1, R.brown), E(37, 7.6, 2.1, 2.1, R.brown), E(40.6, 15.8, 2.9, 2.3, R.cream), eye(37, 12), X([[42, 15], [43, 15]], '#1d1418')]),
  pig: ph => paint(34, 23, [C(6, 11, 3.6, 8.6, 0.7, 0.6, R.pink), ...legs([10, 12, 21, 23], 14, 20.6, 1.6, R.pink, ph, 1.6, R.dark), E(16, 12.4, 9.8, 6, R.pink), E(25.4, 11.2, 4.8, 4.5, R.pink), E(29.8, 12.8, 1.8, 1.8, R.red, { bias: 0.4 }), E(24, 7.2, 2, 1.6, R.pink, { rot: 0.5 }), eye(27, 10)]),
  hedgehog: ph => paint(20, 14, [C(6, 10, 5.4 + Math.sin(ph), 12.6, 0.8, 0.7, R.cream), C(12, 10, 12.4 - Math.sin(ph), 12.6, 0.8, 0.7, R.cream), E(9, 7.4, 6.6, 5, R.brown), ...[[4, 5], [6, 2.8], [9, 1.8], [12, 2.8]].map(([x, y]) => C(9, 7, x, y, 1.2, 0.5, R.brown)), E(15.4, 9.4, 2.8, 2, R.cream), eye(15, 8), X([[18, 9]], '#17121c')]),
  rabbit: ph => paint(18, 18, [E(4.4, 12, 1.8, 1.8, R.white), E(8.4, 12, 5, 4, R.cream), C(9, 15, 12, 15.6, 1.2, 1, R.cream), E(13, 9, 3, 2.8, R.cream), C(12, 7, 10.6, 2, 1.1, 0.9, R.cream), C(13.6, 6.6, 13.6, 1.8, 1.1, 0.9, R.cream), eye(14, 8), X([[15, 9]], '#f08fa0')].map(p => { if (p.y) p.y -= Math.max(0, Math.sin(ph)) * 1.2; return p; })),
  donkey: ph => paint(42, 36, [C(7, 15, 4.6, 23, 0.8, 0.8, R.grey), E(4.4, 24.6, 1.2, 2, R.dark), ...legs([11, 13, 26, 28], 21, 33.6, 1.8, R.grey, ph, 2, R.dark), E(18.6, 18.6, 11.6, 6.4, R.grey), E(19, 23, 8, 2.2, R.white, { bias: -.1 }),
    C(27, 16, 32.6, 9.6, 3.8, 3, R.grey), E(35.4, 10.6, 4.6, 3, R.grey, { rot: 0.4 }), E(38.4, 12.4, 2, 1.8, R.white), C(31.6, 7, 29.6, 1.6, 1.3, 0.7, R.grey), C(33.4, 7, 34.6, 1.6, 1.3, 0.7, R.grey), C(30, 7.4, 26, 13, 1, 1, R.dark), eye(35, 9)]),
  beetle: ph => paint(14, 11, [C(4, 8, 2 + Math.sin(ph), 10, 0.6, 0.5, R.dark), C(7, 8, 7 - Math.sin(ph), 10, 0.6, 0.5, R.dark), C(9, 8, 11 + Math.sin(ph), 10, 0.6, 0.5, R.dark), E(6, 5.8, 4.6, 3.6, R.beetle), E(11, 6.6, 2, 2, R.dark), X([[12, 4], [13, 3]], '#40343f')]),
  snail: ph => paint(20, 15, [C(3, 12.6, 15 + Math.sin(ph) * .8, 12.6, 1.5, 1.7, R.cream), C(15, 12, 16.6 + Math.sin(ph) * .8, 8.6, 1.5, 1.3, R.cream), X([[16, 6], [18, 6], [16, 7], [18, 7]], '#8d7a68'), E(8, 7.8, 4.9, 4.7, R.terra), E(8, 7.8, 2.4, 2.4, R.gold)]),
  butterfly: (ph, i) => { const k = [1, 0.62, 0.25, 0.62][i % 4]; return paint(16, 14, [E(8 - 4 * k, 5, 3.8 * k + .5, 3.6, R.gold), E(8 + 4 * k, 5, 3.8 * k + .5, 3.6, R.gold), E(8 - 3 * k, 9.6, 2.8 * k + .4, 2.6, R.pink), E(8 + 3 * k, 9.6, 2.8 * k + .4, 2.6, R.pink), C(8, 3, 8, 11, 1, 0.9, R.dark), X([[6, 1], [9, 1]], '#2a2230')]); },
  turtle: ph => paint(34, 18, [E(28, 9.6, 3.6, 2.8, R.turtle), C(22, 12, 25 + Math.sin(ph) * 2, 16, 2, 1.3, R.turtle), C(9, 12, 6 - Math.sin(ph) * 2, 15.6, 1.8, 1.2, R.turtle), E(15.6, 9.4, 11, 6.4, R.brown), E(15.6, 8, 9, 4.6, R.turtle, { bias: 0.05 }),
    X([[10, 8], [11, 7], [12, 8], [15, 6], [16, 5], [17, 6], [16, 7], [20, 8], [21, 7], [22, 8]], '#1f4438'), eye(29, 9)]),
};

// ── 海洋與飛鳥 ──
const fish = (a, b) => ph => paint(20, 13, [P([[6, 6.5], [1, 2 + Math.sin(ph)], [2, 6.5], [1, 11 + Math.sin(ph)]], a), E(11, 6.5, 6.6, 4.2, a), E(11, 8.4, 4.6, 1.8, b), P([[8, 3], [12, 0.6], [13, 3.6]], a), eye(15, 5)]);
const SEA = {
  fishA: fish(R.gold, R.cream), fishB: fish(R.pink, R.white), fishC: fish(R.water, R.white),
  whale: ph => { const t = Math.sin(ph) * 2; return paint(150, 74, [
    C(34, 40, 12, 26 + t, 9, 4, R.whale, { g: 1 }), P([[14, 28 + t], [1, 12 + t], [5, 8 + t], [15, 20 + t], [24, 9 + t], [28, 14 + t], [19, 28 + t]], R.whale),
    E(84, 40, 56, 23, R.whale, { g: 1 }), E(98, 50, 42, 13.4, R.belly, { bias: -0.05 }), E(90, 38, 52, 17, R.whale, { g: 1, bias: -0.02 }),
    P([[84, 52], [66, 72], [62, 70], [72, 50]], R.whale), P([[62, 20], [56, 11], [72, 18]], R.whale),
    ...[0, 1, 2, 3, 4].map(i => C(100 + i * 7, 52, 106 + i * 6, 60 - i * 1.6, 0.6, 0.6, R.water, { noInk: true })),
    E(118, 41, 2.6, 2.4, R.white), X([[118, 40], [119, 40], [118, 41], [119, 41]], '#10182c'), X([[108, 26], [112, 28], [104, 28], [92, 22], [98, 24]], '#b8ecea')]); },
  jelly: ph => paint(18, 24, [...[5, 8, 11, 13].map((x, i) => C(x, 9, x + Math.sin(ph + i) * 2, 20 + (i % 2) * 2, 0.9, 0.5, R.pink)), E(9, 7, 7 + Math.sin(ph) * .5, 5.6, R.pink), E(9, 6, 4, 3, R.white)]),
};
const bird = (a, b, beak = '#efbb3a') => (ph, i) => { const u = [-7, -2, 5, 0][i % 4]; return paint(26, 22, [
  P([[13, 10], [9, 11 + u], [4, 9 + u * 1.15], [10, 9]], a, { bias: -0.2 }), P([[7, 12], [1, 11], [1, 15]], a), E(13, 12, 6.4, 3.2, b), E(19, 10, 2.8, 2.6, b),
  P([[16, 11], [13, 12 + u], [6, 10 + u * 1.3], [10, 11]], a), eye(20, 9), X([[22, 10], [23, 10]], beak)]); };
const RAVEN = ['#0c0c14', '#1c1c2a', '#34344a', '#5c5c7c'], SPRIG = ['#2c4a28', '#4e7a38', '#82aa54', '#b8d47e'];
const sprig = (x, y) => [C(x, y, x + 6, y + 1.4, 0.6, 0.5, R.bark, { noInk: 1 }), ...[[1.6, -1.8, -0.7], [2.4, 2.2, 0.7], [4.2, -1.2, -0.6], [5, 3, 0.7], [7.2, 1.2, 0.2]].map(([a, b, r]) => E(x + a, y + b, 1.9, 0.95, SPRIG, { rot: r, noInk: 1 }))];
const perch = k => { const a = k === 'raven' ? RAVEN : R.wool, b = k === 'raven' ? RAVEN : R.white; return paint(k === 'leaf' ? 28 : 22, 18, [P([[2, 12], [9, 8], [9, 13]], a), C(10, 13, 10, 16.6, 0.6, 0.6, R.terra), C(12, 13, 12, 16.6, 0.6, 0.6, R.terra), E(10.6, 10, 5.2, 3.7, b, { rot: -0.2 }), E(8.6, 9.8, 4.2, 2.5, a, { rot: -0.15, bias: -0.1 }), E(15, 5.6, 2.9, 2.8, b), eye(16, 5), X([[18, 6], [19, 6]], k === 'raven' ? '#4a4a5c' : '#efbb3a'), ...(k === 'leaf' ? sprig(19, 6.4) : [])]); };
const SKY = {
  raven: bird(RAVEN, RAVEN, '#4a4a5c'),
  doveleaf: (ph, i) => { const u = [-7, -2, 5, 0][i % 4], a = R.wool, b = R.white; return paint(34, 22, [P([[13, 10], [9, 11 + u], [4, 9 + u * 1.15], [10, 9]], a, { bias: -0.2 }), P([[7, 12], [1, 11], [1, 15]], a), E(13, 12, 6.4, 3.2, b), E(19, 10, 2.8, 2.6, b), P([[16, 11], [13, 12 + u], [6, 10 + u * 1.3], [10, 11]], a), eye(20, 9), X([[22, 10], [23, 10]], '#efbb3a'), ...sprig(23, 10.6)]); },
  dove: bird(R.wool, R.white), eagle: bird(R.brown, R.leather.concat('#ab7a50')), bluebird: bird(R.water, R.white),
  stork: ph => paint(26, 36, [C(12, 22, 12, 34, 0.7, 0.6, R.terra), C(14, 22, 15, 34, 0.7, 0.6, R.terra), E(11, 18, 8, 5, R.white), E(6, 19, 4.6, 3.4, R.dark), C(17, 16, 19, 7 + Math.sin(ph), 1.7, 1.3, R.white), E(19.6, 5.6 + Math.sin(ph), 2.4, 2.2, R.white), C(21, 6 + Math.sin(ph), 25, 8 + Math.sin(ph), 0.8, 0.5, R.terra), eye(20, 5 + Math.round(Math.sin(ph)))]),
};

// ── 樹 ──
function tree(kind, seed) {
  const r = rng(seed), W = 80, H = 92, p = [], cx = 40;
  if (kind === 'palm') {
    let x = 38, y = 90;
    for (let i = 0; i < 9; i++) { const nx = x + Math.sin(i * 0.3) * 1.6, ny = y - 6.6; p.push(C(x, y, nx, ny, 3 - i * 0.12, 2.7 - i * 0.12, R.bark, { bias: i % 2 ? 0.08 : -0.06 })); x = nx; y = ny; }
    for (let i = 0; i < 19; i++) {
      const a = -Math.PI * (-0.06 + (i * 7 % 19) / 18 * 1.12), l = 20 + r() * 11; let px = x, py = y;
      for (let j = 1; j <= 6; j++) { const t = j / 6, qx = x + Math.cos(a) * l * t, qy = y + Math.sin(a) * l * t * 0.72 + t * t * 20; p.push(C(px, py, qx, qy, 3.4 - t * 1.4, 2.8 - t * 1.7, R.leaf, { bias: 0.14 - t * 0.2, g: 50 + i })); px = qx; py = qy; }
    }
    for (let i = 0; i < 12; i++) p.push(E(x - 5 + r() * 10, y + 3 + r() * 7, 1.6, 1.6, R.mane));
    return paint(W, H, p);
  }
  const ramp = { apple: R.leaf, fig: R.deep, olive: R.olive, pomegranate: R.leaf, orange: R.deep }[kind] || R.leaf;
  const cr = { apple: [26, 21], fig: [30, 19], olive: [24, 20], pomegranate: [22, 19], orange: [24, 23] }[kind] || [26, 21], cy = 34;
  const lean = (r() - 0.5) * 6;
  p.push(C(cx, 90, cx + lean, 58, 4.6, 3, R.bark), C(cx - 4, 90, cx, 84, 2, 2, R.bark), C(cx + 5, 90, cx, 83, 2, 2, R.bark), C(cx + lean, 62, cx - 13, 44, 2.6, 1.6, R.bark), C(cx + lean, 60, cx + 14, 42, 2.6, 1.6, R.bark));
  const bl = [];
  for (let i = 0; i < 64; i++) { const a = r() * 6.283, d = Math.sqrt(r()), x = cx + lean + Math.cos(a) * d * cr[0], y = cy + Math.sin(a) * d * cr[1]; bl.push([x, y, 4.4 + r() * 4.4 - d * 1.2]); }
  bl.sort((a, b) => (b[1] - a[1]) + (r() - 0.5) * 12);
  for (const [x, y, q] of bl) p.push(E(x, y, q * 1.12, q * 0.9, ramp, { cn: [cx + lean, cy, cr[0] * 1.2, cr[1] * 1.25], g: 1000 + p.length }));
  const fr = { apple: R.red, fig: R.fig, pomegranate: R.red, orange: R.gold, olive: R.fig }[kind], fs = { olive: 1.1, fig: 1.9, pomegranate: 2.5, apple: 2.1, orange: 2.1 }[kind];
  for (let i = 0; i < (kind === 'olive' ? 26 : 13); i++) { const a = r() * 6.283, d = 0.25 + r() * 0.68; p.push(E(cx + lean + Math.cos(a) * d * cr[0], cy + 4 + Math.sin(a) * d * cr[1], fs, fs, fr)); }
  return paint(W, H, p, { dither: 0.22 });
}

// 園子當中的兩棵樹
function greatTree(kind) {
  const life = kind === 'life', r = rng(life ? 71 : 93), W = 150, H = 150, p = [], cx = 75, cy = 52;
  const oak = kind === 'oak', lf = oak ? ['#1a3420', '#2c5428', '#477a34', '#73a044', '#b4cc62'] : life ? ['#4f6a2a', '#7f9a35', '#b9bf4c', '#ecdf7a', '#fffac8'] : ['#1c1638', '#33285c', '#523f86', '#7c62a8', '#b295d0'], bk = oak ? ['#33241c', '#54402e', '#7a6044', '#a4866a'] : life ? ['#5a4024', '#8a6434', '#b98e4c', '#e2c07c'] : ['#1f1826', '#3a2c40', '#5c465c', '#80667a'];
  p.push(C(cx, 148, cx - 1, 96, 10, 7, bk), C(cx - 1, 100, cx - 30, 66, 5.4, 3, bk), C(cx, 98, cx + 30, 62, 5.4, 3, bk), C(cx, 96, cx + 2, 60, 5, 3, bk));
  for (const [x, y] of [[-24, 148], [-14, 149], [15, 149], [25, 147]]) p.push(C(cx + x * 0.25, 136, cx + x, y, 4.4, 2.2, bk));
  if (!life) for (let i = 0; i < 4; i++) p.push(C(cx - 4 + i * 2.4, 140 - i * 9, cx + 4 - i * 2, 118 - i * 5, 1.5, 1.1, bk, { bias: 0.14 }));
  const bl = []; for (let i = 0; i < 150; i++) { const a = r() * 6.283, d = Math.sqrt(r()); bl.push([cx + Math.cos(a) * d * 60, cy + Math.sin(a) * d * 40, 6 + r() * 6 - d * 2]); }
  bl.sort((a, b) => (b[1] - a[1]) + (r() - 0.5) * 18);
  for (const [x, y, q] of bl) p.push(E(x, y, q * 1.15, q * 0.88, lf, { cn: [cx, cy, 72, 50], g: 1000 + p.length }));
  const fr = life ? ['#e0902c', '#ffc04a', '#ffe98e', '#fffef0'] : ['#7c1230', '#c22444', '#f25a5a', '#ffb09a'];
  if (!oak) for (let i = 0; i < 22; i++) { const a = r() * 6.283, d = 0.2 + r() * 0.72; p.push(E(cx + Math.cos(a) * d * 58, cy + 5 + Math.sin(a) * d * 38, 3, 3.1, fr)); }
  return paint(W, H, p, { dither: 0.22 });
}
function cypress(seed) { const r = rng(seed), p = [C(20, 92, 20, 74, 2.6, 2.2, R.bark)]; for (let i = 0; i < 46; i++) { const t = i / 45, w = Math.sin(Math.min(1, (1 - t) * 1.25) * Math.PI * 0.55) * 9; p.push(E(20 + (r() - 0.5) * w * 1.5, 80 - t * 72, 3.6 + r() * 1.6, 4 + r() * 2, R.deep, { cn: [20, 46, 13, 48], g: 100 + i })); } return paint(40, 93, p); }
function reeds(seed) { const r = rng(seed), p = []; for (let i = 0; i < 17; i++) { const x = 5 + r() * 28, l = (r() - 0.5) * 9, h = 18 + r() * 17; p.push(C(x, 41, x + l, 41 - h, 0.9, 0.6, R.leaf, { noInk: 1 })); if (i % 3 === 0) p.push(C(x + l, 41 - h, x + l * 1.12, 34 - h, 1.3, 1.2, R.brown)); } return paint(38, 42, p); }
const GEM = {
  gold: () => { const k = ['#4c4148', '#6c5e62', '#92837e', '#b8a998']; return paint(30, 20, [E(9, 14, 8, 5.4, k), E(20, 12, 8.6, 7.4, k), E(14, 16, 11, 3.8, k), E(8, 11, 2.8, 2.2, R.gold), E(17, 7.6, 3.4, 2.6, R.gold), E(23, 12, 2.6, 2.4, R.gold), E(14, 14.6, 2.2, 1.8, R.gold), X([[16, 6], [7, 10], [22, 11]], '#fffbe0')]); },
  pearl: () => { const k = ['#7c6a86', '#b096ac', '#dcc6cc', '#f8ece6']; return paint(24, 18, [E(12, 7.6, 9.4, 6.6, k), ...[4, 8, 12, 16, 20].map(x => C(12, 13, x, 2.6, 0.5, 0.4, k, { noInk: 1, bias: -0.18 })), E(12, 14, 9.6, 3.2, k, { bias: 0.08 }), E(12, 11, 3.5, 3.5, ['#b8b6cc', '#dcdcea', '#f4f4fa', '#ffffff'])]); },
  onyx: () => { const k = ['#5a1018', '#9c1f28', '#d8443c', '#ff9a74']; return paint(26, 24, [P([[4, 23], [2, 12], [6, 6], [10, 12], [10, 23]], k), P([[9, 23], [9, 7], [13, 1], [17, 8], [17, 23]], k, { bias: 0.1 }), P([[16, 23], [17, 13], [21, 9], [24, 15], [23, 23]], k), ...[12, 16, 19].map(y => C(10, y, 16, y - 1, 0.6, 0.6, ['#e8b8a0', '#f6d8c4', '#fff0e4'], { noInk: 1 }))]); },
};
const SN = ['#123029', '#1d5444', '#2f8064', '#79c79a'], SB = ['#8a5a18', '#c08c2c', '#ecc25a', '#ffeeb0'];
const SNAKE = {
  wrap: ph => { const t = Math.sin(ph), g = { g: 1 }; return paint(40, 66, [C(26, 62, 12, 56, 3, 3.2, SN, g), C(11, 50, 28, 43, 3.2, 3.2, SN, g), C(28, 37, 11, 30, 3.2, 3, SN, g), C(11, 25, 26, 18, 3, 2.8, SN, g), C(26, 18, 22, 11 + t, 2.8, 2.5, SN, g), C(22, 11 + t, 13, 9 + t, 2.5, 2.6, SN, g), E(9.6, 9 + t, 4.6, 3.3, SN, { rot: 0.1 }),
    X([[20, 59], [16, 57], [15, 48], [19, 46], [24, 44], [24, 35], [19, 33], [14, 31], [15, 23], [20, 21]], '#ecc25a'), X([[8, 8 + Math.round(t)]], '#ffe25a'), X([[7, 8 + Math.round(t)]], '#17121c'), ...(t > 0.4 ? [X([[4, 11 + Math.round(t)], [3, 11 + Math.round(t)], [2, 10 + Math.round(t)], [2, 12 + Math.round(t)]], '#e44c3e')] : [])]); },
  coil: ph => { const t = Math.sin(ph); return paint(32, 36, [E(16, 30, 12.6, 4.4, SN), E(16, 26, 9.6, 3.8, SN), C(18, 25, 21 + t * 0.6, 16, 3.2, 2.9, SN, { g: 9 }), C(21 + t * 0.6, 16, 14 + t, 9, 2.9, 2.7, SN, { g: 9 }), E(11.6 + t, 8, 4.8, 3.3, SN), X([[8, 30], [13, 31], [19, 31], [24, 30], [12, 26], [19, 26], [21, 20], [18, 13]], '#ecc25a'), X([[10 + Math.round(t), 7]], '#ffe25a'), X([[9 + Math.round(t), 7]], '#17121c')]); },
  crawl: ph => { const p = []; for (let i = 0; i < 11; i++) p.push(C(3 + i * 3, 9 + Math.sin(i * 0.95 - ph) * 2.3, 6 + i * 3, 9 + Math.sin((i + 1) * 0.95 - ph) * 2.3, 1 + Math.min(i, 5) * 0.28, 1.2 + Math.min(i, 5) * 0.28, SN, { g: 1 })); p.push(E(38.6, 8 + Math.sin(11.5 * 0.95 - ph) * 1.6, 3.6, 2.6, SN)); return paint(44, 15, [...p, X([[10, 9], [17, 9], [24, 9], [31, 9]].map(([x, y], i) => [x, y + Math.round(Math.sin(i * 2.2 - ph) * 1.6)]), '#ecc25a'), X([[40, 7 + Math.round(Math.sin(11.5 * 0.95 - ph) * 1.6)]], '#ffe25a')]); },
};
function thorn(seed) { // 荊棘；雙數是開紫花的蒺藜
  const r = rng(seed + 50), k = ['#2c1f22', '#4a3532', '#6b4f42', '#8d6f58'], p = [], sp = []; for (let i = 0; i < 7; i++) { let x = 6 + r() * 24, y = 27, a = -1.57 + (r() - 0.5) * 1.5; for (let j = 0; j < 5; j++) { const nx = x + Math.cos(a) * 4.6, ny = y + Math.sin(a) * 4.6; p.push(C(x, y, nx, ny, 1.1 - j * 0.12, 1 - j * 0.12, k, { noInk: 1 })); sp.push([x + 2, y - 1], [nx - 2, ny]); x = nx; y = ny; a += (r() - 0.5) * 1.5; } if (seed % 2 === 0 && i < 4) p.push(E(x, y, 2.2, 1.9, ['#4a2a5c', '#7a4a8c', '#a878b8', '#d8aee0']), E(x, y + 1.6, 1.6, 1, R.olive)); }
  return paint(36, 29, [...p, X(sp, '#a88a70')], { ink: 0.6 });
}
const figLeaf = () => paint(18, 17, [C(9, 16, 9, 9, 0.8, 0.7, R.bark), ...[[3, 9], [5, 3.6], [9, 2], [13, 3.6], [15, 9]].map(([x, y]) => C(9, 10, x, y, 2.6, 1.7, R.leaf, { g: 1 })), ...[[4, 8], [9, 4], [14, 8]].map(([x, y]) => C(9, 10, x, y, 0.5, 0.4, ['#8cba55', '#a9d06a', '#c8e88a'], { noInk: 1 }))]);
function crop(ph, i) { const h = [4, 8, 13, 16][i]; return paint(26, 24, [3, 8, 13, 18, 23].flatMap((x, j) => { const q = h - (j % 2) * 2; return [C(x, 23, x + (j - 2) * 0.5, 23 - q, 0.7, 0.6, i > 2 ? ['#6d7a2c', '#97953a', '#c4a848'] : R.leaf, { noInk: 1 }), ...(i > 1 ? [E(x + (j - 2) * 0.6, 22 - q, 1.3, 2.6, R.gold)] : [])]; }), { ink: 0.7 }); }
const LUM = ['#c07a22', '#efb84c', '#ffe59a', '#fffcec'];
function cherub(ph) { // 基路伯：只畫翅膀和光，不畫臉
  const t = Math.sin(ph) * 2.4, p = []; for (const sd of [-1, 1]) { for (let i = 0; i < 9; i++) { const a = -1.75 + i * 0.27, l = 33 - Math.abs(i - 2.4) * 2.3; p.push(C(48 + sd * 5, 36, 48 + sd * (6 + Math.cos(a) * l), 36 + Math.sin(a) * l + t * (1 - i * 0.12), 3.4, 1.9, LUM, { bias: 0.1 - i * 0.03 })); } for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.36, l = 17; p.push(C(48 + sd * 4, 38, 48 + sd * (5 + Math.cos(a) * l), 38 + Math.sin(a) * l + t * 0.5, 3, 1.8, LUM, { bias: 0.16 })); } }
  p.push(P([[42, 34], [54, 34], [60, 90], [36, 90]], LUM, { bias: 0.14 }), C(48, 40, 48, 86, 1.6, 2.4, LUM, { bias: 0.3, noInk: 1 }), E(48, 26, 7, 7.4, LUM, { flat: 0.99 })); return paint(96, 94, p, { ink: 0.8 });
}
function sword(ph) { const f = ['#b8360e', '#f07818', '#ffc53a', '#fff6c0'], p = []; for (let i = 0; i < 15; i++) { const y = 6 + i * 3.2, w = 4.6 + Math.sin(ph + i * 1.7) * 2.2; p.push(E(16 + Math.sin(ph * 1 + i * 1.1) * 2, y, w, 3.8, f, { g: 1, bias: -0.1 })); } p.push(P([[13.4, 54], [14.4, 8], [16, 3], [17.6, 8], [18.6, 54]], ['#ffe08a', '#fff4c4', '#ffffff']), C(8, 55, 24, 55, 1.6, 1.6, R.gold), C(16, 56, 16, 63, 1.5, 1.5, R.bark), E(16, 65, 2, 2, R.gold)); return paint(32, 68, p, { ink: 0.8 }); }
function sprout(ph, i) { const h = [3, 5, 8, 11][i]; return paint(16, 18, [C(8, 17, 8, 17 - h, 0.9, 0.7, R.leaf), ...(i > 0 ? [E(5.4, 17 - h * 0.7, 2.6, 1.3, R.leaf, { rot: 0.4 }), E(10.6, 17 - h * 0.8, 2.6, 1.3, R.leaf, { rot: -0.4 })] : []), ...(i > 2 ? [E(8, 5, 2.6, 2.4, R.pink), E(8, 5, 1, 1, R.gold)] : [])]); }

function bush(seed) {
  const r = rng(seed), p = [];
  for (let i = 0; i < 20; i++) { const a = r() * 6.28, d = Math.sqrt(r()); p.push(E(20 + Math.cos(a) * d * 14, 14 + Math.sin(a) * d * 7, 3 + r() * 3, 2.8 + r() * 2, R.leaf, { cn: [20, 14, 18, 11], g: 100 + i })); }
  for (let i = 0; i < 7; i++) p.push(E(7 + r() * 26, 7 + r() * 13, 1.4, 1.4, seed % 2 ? R.red : R.fig));
  return paint(40, 26, p);
}
function rock(seed) {
  const r = rng(seed), g = ['#3e3a4a', '#5d5866', '#837c84', '#aca49f', '#d3cab8'];
  return paint(34, 22, [E(12, 15, 10, 7, g), E(22, 13, 9, 8.6, g, { rot: r() }), E(17, 17, 13, 5, g)]);
}

// 草、花、菜蔬：一張圖集，每格 16×20
export function floraAtlas(leaf) {
  const LF = leaf || R.leaf, n = 12, c = newCanvas(16 * n, 20), g = c.getContext('2d'), r = rng(9);
  const blade = (x, y0, len, lean, ramp) => { for (let i = 0; i < len; i++) { const t = i / len; g.fillStyle = ramp[Math.min(ramp.length - 1, 1 + Math.floor(t * (ramp.length - 1)))]; g.fillRect(Math.round(x + lean * t * t), y0 - i, 1, 1); } };
  const dot = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const flower = (o, x, y, col, core) => { [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([a, b]) => dot(o + x + a, y + b, col)); dot(o + x, y, core); };
  for (let v = 0; v < n; v++) {
    const o = v * 16;
    if (v < 4) for (let i = 0; i < 9 + v; i++) blade(o + 2 + r() * 12, 19, 5 + r() * (6 + v * 2), (r() - 0.5) * 7, LF);
    else if (v < 8) { // 花
      for (let i = 0; i < 6; i++) blade(o + 3 + r() * 10, 19, 4 + r() * 4, (r() - 0.5) * 4, LF);
      const col = [['#ff9468', '#ffe88a'], ['#f8f0d8', '#efbb3a'], ['#a06cc8', '#ffe88a'], ['#f08fa0', '#fff0a8']][v - 4];
      [[4, 8], [9, 5], [12, 10]].forEach(([x, y]) => { blade(o + x, 19, 19 - y, 0, LF); flower(o, x, y, col[0], col[1]); });
    } else if (v < 10) { // 麥穗（結種子的菜蔬）
      [3, 6, 9, 12].forEach((x, i) => { const h = 13 + (i * 5 % 4), l = (i - 1.5); blade(o + x, 19, h, l, ['#6d7a2c', '#97953a', '#c4a848']); for (let j = 0; j < 6; j++) { dot(o + Math.round(x + l) + (j % 2 ? 1 : 0), 19 - h - j + 3, j % 2 ? '#ffe88a' : '#efbb3a'); dot(o + Math.round(x + l) - (j % 2 ? 0 : 1), 19 - h - j + 3, '#c4851c'); } });
    } else { // 瓜與葉菜
      const s = v === 10 ? paint(16, 20, [E(5, 15, 4, 3.4, LF), E(11, 15, 4, 3.4, LF), E(8, 16, 4.4, 3.4, R.gold), E(8, 16, 1.8, 3.3, R.gold, { bias: 0.1 }), C(8, 13, 9, 11, .7, .6, R.bark)]) : paint(16, 20, [E(4, 14, 3.6, 5, LF, { rot: -.5 }), E(12, 14, 3.6, 5, LF, { rot: .5 }), E(8, 13, 4, 6, LF), E(8, 15.4, 3, 3.4, LF, { bias: .15 })]);
      g.drawImage(s, o, 0);
    }
  }
  c.n = n; return c;
}

// 地表材質 64×64，可無縫重複
function tile(cols, fn, seed) {
  const S = 64, c = newCanvas(S, S), g = c.getContext('2d'), r = rng(seed), noise = new Float32Array(S * S);
  for (const [cell, amp] of [[16, 0.5], [8, 0.3], [4, 0.2]]) {
    const n = S / cell, grid = Array.from({ length: n * n }, () => r());
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const gx = x / cell, gy = y / cell, x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0, q = (a, b) => grid[(b % n) * n + a % n], sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      noise[y * S + x] += amp * ((q(x0, y0) * (1 - sx) + q(x0 + 1, y0) * sx) * (1 - sy) + (q(x0, y0 + 1) * (1 - sx) + q(x0 + 1, y0 + 1) * sx) * sy);
    }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = fn(noise[y * S + x], r(), x, y); g.fillStyle = cols[Math.max(0, Math.min(cols.length - 1, Math.floor(v * cols.length + BAYER[(y & 3) * 4 + (x & 3)] * 0.5)))]; g.fillRect(x, y, 1, 1);
  }
  return c;
}
function deckTile() { // 船艙的地板：長條木板
  const S = 64, c = newCanvas(S, S), g = c.getContext('2d'), r = rng(88), k = ['#3a2416', '#5a3a22', '#7a5230', '#966a40', '#b08455'], rows = Array.from({ length: 8 }, () => ({ t: r(), cut: r() * S | 0 }));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const w = rows[y >> 3], f = y & 7; let t = 2.1 + (w.t - 0.5) * 1.3 + BAYER[(y & 3) * 4 + (x & 3)] * 0.8 + (((x * 5 + (y >> 3) * 37) % 41) < 3 ? -0.8 : 0); if (f === 0) t = 0; else if (f === 1) t += 0.8; if (x === w.cut) t = 0; g.fillStyle = k[Math.max(0, Math.min(4, Math.round(t)))]; g.fillRect(x, y, 1, 1); } return c;
}
export const tiles = (q = {}) => ({
  grass: tile(q.g || ['#2f6b37', '#3d7f3d', '#549746', '#74b04f', '#9ac95c'], (n, r) => n * 0.95 + (r > 0.93 ? 0.3 : r < 0.06 ? -0.25 : 0), 11),
  dirt: tile(q.d || ['#6b4631', '#83583b', '#9c6e48', '#b48559', '#ca9f6c'], (n, r) => n * 0.95 + (r > 0.95 ? 0.35 : r < 0.05 ? -0.3 : 0), 23),
  sand: tile(['#b8915c', '#cfa86c', '#e0bf82', '#eed39a', '#f8e6b8'], (n, r) => n * 0.9 + 0.08 + (r > 0.96 ? 0.3 : r < 0.04 ? -0.4 : 0), 37),
  deck: deckTile(),
  side: tile(q.e || ['#4c322d', '#664238', '#805543', '#9a6b50', '#b5855f'], (n, r, x, y) => n * 0.9 + 0.02 + Math.sin((y + Math.sin(x / 64 * 6.283) * 2 + Math.sin(x / 64 * 18.85) * 1.2) * 0.785) * 0.2 + (r > 0.95 ? 0.35 : 0), 41),
});

// 雲
export function cloud(seed, w = 144, h = 60) {
  const r = rng(seed), p = [], ramp = ['#a9b6d6', '#c9d2e8', '#e6eaf4', '#fbfaf6', '#ffffff'];
  for (let i = 0; i < 46; i++) { const t = r(), x = 18 + t * (w - 36), up = Math.sin(t * Math.PI), q = 5 + up * 10 * (0.5 + r() * 0.6); p.push(E(x, h - 12 - up * (h * 0.42) * r() - q * 0.3, q * 1.25, q * 0.85, ramp, { cn: [w / 2, h * 0.62, w * 0.55, h * 0.6], g: 1 })); }
  return paint(w, h, p, { outline: false, dither: 0.3 });
}
// 遠山
export function ridge(seed, cols) {
  const w = 512, h = 72, c = newCanvas(w, h), g = c.getContext('2d'), r = rng(seed), a = [], f = Array.from({ length: 9 }, (_, i) => [i * 2 + 1 + (r() * 2 | 0), r() * 6.28, 1 / (i + 1.4)]);
  for (let x = 0; x < w; x++) { let v = 0; for (const [k, ph, am] of f) v += Math.sin(x / w * 6.283 * k + ph) * am; a.push(Math.round(h * 0.5 - v * 12)); }
  for (let x = 0; x < w; x++) for (let y = Math.max(0, a[x]); y < h; y++) {
    const d = y - a[x], slope = a[(x + 2) % w] - a[(x + w - 2) % w], t = d < 2 ? 2.6 : 1.45 - slope * 0.16 + Math.sin(x * 0.19 + d * 0.23 + Math.sin(d * 0.11 + x * 0.05) * 2) * 0.55 + BAYER[(y & 3) * 4 + (x & 3)] * 0.9 - d * 0.014;
    g.fillStyle = cols[Math.max(0, Math.min(cols.length - 1, Math.round(t)))]; g.fillRect(x, y, 1, 1);
  }
  return c;
}

// ── 第四章：帳棚、祭壇、麥田、城 ──
const MUD = [['#6a4630', '#93674a', '#bd9068', '#dfb98c'], ['#70503a', '#9c7656', '#c6a07a', '#e8caa2'], ['#5e4436', '#866250', '#ae8870', '#d4b096']], STONE = ['#4a4450', '#6e666c', '#978d8a', '#c4b8ac'], DARK = ['#120d18', '#1a1422', '#241c2c'];
function tent(seed) { const k = [['#3e2a26', '#5e4238', '#80604e', '#a4826a'], ['#5e2f22', '#8a4a30', '#b46c46', '#d89a6a'], ['#3a3c40', '#585a5c', '#7e7e78', '#aaa698']][(seed - 1) % 3], b = ['#d8b070', '#f0dcae', '#c8643c'][(seed - 1) % 3], p = [C(18, 30, 18, 20, 1, 0.9, R.bark), C(48, 14, 48, 4, 1.1, 1, R.bark), C(78, 30, 78, 20, 1, 0.9, R.bark), P([[3, 61], [16, 27], [48, 9], [80, 27], [93, 61]], k), P([[3, 61], [16, 27], [30, 19], [26, 61]], k, { bias: 0.14, noInk: 1 }), P([[93, 61], [80, 27], [68, 20], [72, 61]], k, { bias: -0.2, noInk: 1 })];
  for (const t of [0.34, 0.42, 0.7]) p.push(...[[-1, 0.02], [1, -0.16]].map(([d, q]) => C(48, 9 + t * 40, 48 + d * (14 + t * 40), 21 + t * 46, 1.1, 1.1, [b, b, b, b], { bias: q, noInk: 1 }))); p.push(P([[36, 61], [44, 27], [52, 27], [60, 61]], DARK, { flat: 0.4 }), P([[36, 61], [44, 27], [40, 27], [31, 61]], k, { bias: 0.22 }), P([[60, 61], [52, 27], [56, 27], [65, 61]], k, { bias: -0.04 })); return paint(96, 62, p); }
// 挪亞的大帳棚：帳棚、門簾、裡面的燈光，分成三張疊在一起
const bigTent = part => { const q = l => l.map(([x, y]) => [x * 1.62, y * 1.62]), k = ['#4a322c', '#6e5040', '#94725a', '#bc9a7c'], b = ['#d8b070', '#ecc88a', '#f0dcae', '#fff0cc'], p = [];
  if (part === 'flap') { p.push(P(q([[35, 61], [44, 27], [52, 27], [61, 61]]), k, { bias: 0.08 })); for (const x of [41, 48, 55]) p.push(C(48 * 1.62 + (x - 48) * 0.5, 46, x * 1.62, 97, 0.7, 0.9, k, { bias: -0.22, noInk: 1 })); p.push(C(62, 72, 94, 72, 1.3, 1.3, b, { noInk: 1 })); return paint(156, 100, p); }
  if (part === 'glow') { p.push(P(q([[36.6, 60.4], [44.4, 28], [51.6, 28], [59.4, 60.4]]), ['#b85a18', '#e8902c', '#ffc458', '#fff0b0'], { flat: 0.62, noInk: 1 })); return paint(156, 100, p); }
  p.push(...[18, 78].map(x => C(x * 1.62, 48, x * 1.62, 31, 1.5, 1.4, R.bark)), C(78, 24, 78, 6, 1.7, 1.5, R.bark), P(q([[2, 61], [16, 27], [48, 9], [80, 27], [94, 61]]), k), P(q([[2, 61], [16, 27], [30, 19], [25, 61]]), k, { bias: 0.14, noInk: 1 }), P(q([[94, 61], [80, 27], [68, 20], [72, 61]]), k, { bias: -0.2, noInk: 1 }));
  for (const t of [0.3, 0.38, 0.6, 0.72]) p.push(...[[-1, 0.04], [1, -0.14]].map(([d, w]) => C(78, (9 + t * 40) * 1.62, 78 + d * (14 + t * 40) * 1.62, (21 + t * 46) * 1.62, 1.5, 1.5, b, { bias: w, noInk: 1 }))); for (const [x, y] of [[4, 99], [152, 99]]) p.push(C(x < 78 ? 26 : 130, 44, x, y, 0.6, 0.6, R.cream, { noInk: 1 }));
  p.push(P(q([[36, 61], [44, 27], [52, 27], [60, 61]]), DARK, { flat: 0.4 }), P(q([[36, 61], [44, 27], [40, 27], [29, 61]]), k, { bias: 0.24 }), P(q([[60, 61], [52, 27], [56, 27], [67, 61]]), k, { bias: -0.02 })); return paint(156, 100, p); };
// 葡萄：剛種下 → 攀上木架 → 長滿葉子 → 結實纍纍
const GRAPE = ['#2e1a4a', '#54307c', '#8450ac', '#c090dc'], VLEAF = ['#1f4420', '#386a2c', '#63983e', '#a4cc62'];
const vine = (ph, i) => { const r = rng(811), p = [C(8, 41, 8, 6, 1.3, 1.1, WOOD), C(44, 41, 44, 6, 1.3, 1.1, WOOD), C(4, 11, 48, 11, 1.1, 1.1, WOOD)]; if (i === 0) { p.push(C(26, 41, 26, 34, 0.8, 0.6, R.bark), E(23.6, 33, 2.4, 1.4, VLEAF, { rot: 0.4 }), E(28.6, 32, 2.4, 1.4, VLEAF, { rot: -0.4 })); return paint(52, 42, p); }
  p.push(C(26, 41, 24, 28, 1.7, 1.3, R.bark), C(24, 28, 27, 13, 1.3, 1, R.bark), C(27, 13, 8, 10, 1, 0.7, R.bark), C(27, 13, 45, 10, 1, 0.7, R.bark)); const n = i === 1 ? 9 : 26; for (let j = 0; j < n; j++) { const x = 5 + r() * 42, y = 6 + r() * (i === 1 ? 9 : 17), w = 2.6 + r() * 1.8; p.push(E(x, y, w, w * 0.82, VLEAF, { rot: r() * 2, bias: (r() - 0.5) * 0.16 })); }
  if (i === 3) for (const [x, y] of [[9, 21], [18, 24], [29, 25], [38, 23], [45, 20], [24, 17]]) for (const [a, b] of [[-2, 0], [0, 0], [2, 0], [-1, 2], [1, 2], [0, 4.2]]) p.push(E(x + a, y + b, 1.5, 1.5, GRAPE, { bias: 0.08 })); return paint(52, 42, p); };
// 第十章：船、弓箭、城牆、階梯形的高台、腳印
function boat(part) { const w = [R.bark[0], R.bark[1], R.bark[2], '#c89a68']; if (part === 'sail') return paint(64, 74, [C(31, 6, 31, 66, 1.3, 1.6, R.bark), C(12, 12, 52, 10, 1.1, 1.1, R.bark), P([[13, 13], [51, 11], [54, 44], [32, 48], [9, 45]], GARB.wool, { bias: 0.08 }), P([[14, 21], [52, 19], [53, 27], [12.4, 29]], R.terra, { bias: 0.05, noInk: 1 }), P([[11, 37], [53.6, 35], [54, 41], [10, 43]], R.terra, { bias: -0.05, noInk: 1 })]);
  return paint(74, 24, [P([[2, 4], [9, 9], [64, 9], [72, 2], [68, 15], [58, 21], [16, 21], [6, 15]], w, { bias: 0.02 }), C(8, 9, 65, 9, 1.4, 1.4, w, { bias: 0.22 }), C(9, 14, 65, 14, 0.7, 0.7, R.bark, { bias: -0.2, noInk: 1 }), ...[18, 29, 40, 51].map(x => E(x, 11.6, 1.5, 1.5, R.terra)), C(3, 4, 1.6, 1.4, 1.2, 1, w), C(71, 3, 72.4, 0.8, 1.2, 1, w)]); }
const bowArt = () => paint(16, 34, [C(4, 2, 10, 8, 1, 1.4, R.bark), C(10, 8, 12, 17, 1.4, 1.5, R.bark), C(12, 17, 10, 26, 1.5, 1.4, R.bark), C(10, 26, 4, 32, 1.4, 1, R.bark), C(4, 2, 4, 32, 0.45, 0.45, R.wool, { noInk: 1 })]);
const arrowArt = () => paint(26, 7, [C(2, 3.4, 21, 3.4, 0.7, 0.7, R.bark), P([[20, 0.6], [25.6, 3.4], [20, 6.2]], R.grey), P([[0, 0.6], [6, 1.6], [6, 5.2], [0, 6.2]], R.wool)]);
function zig(n = 3) { const k = MUD[1], p = [], W = 150; for (let i = 0; i < n; i++) { const w = 70 - i * 17, y1 = 92 - i * 24, y0 = y1 - 25; p.push(P([[75 - w + 3, y0], [75 + w - 3, y0], [75 + w, y1], [75 - w, y1]], k, { bias: 0.07 - i * 0.02 }), P([[75 + w * 0.42, y0], [75 + w - 3, y0], [75 + w, y1], [75 + w * 0.42, y1]], k, { bias: -0.17, noInk: 1 }), C(75 - w + 2, y0 + 1, 75 + w - 2, y0 + 1, 1.7, 1.7, k, { bias: 0.18 })); for (let j = -3; j <= 3; j++) if (Math.abs(j) * 15 < w - 8 && j) p.push(P([[75 + j * 15 - 2, y0 + 7], [75 + j * 15 + 2, y0 + 7], [75 + j * 15 + 2, y1 - 4], [75 + j * 15 - 2, y1 - 4]], k, { bias: -0.26, noInk: 1 })); } p.push(P([[69, 92 - n * 24 + 1], [81, 92 - n * 24 + 1], [89, 93], [61, 93]], k, { bias: 0.2 })); const q = []; for (let y = 92 - n * 24 + 4; y < 92; y += 4) for (let x = 64; x < 87; x++) if (Math.abs(x - 75) < 6 + (y - (92 - n * 24)) * 0.11) q.push([x, y]); return paint(W, 95, [...p, X(q, k[1])]); }
function cityWall(gate) { const k = MUD[0], p = [P([[0, 14], [96, 14], [96, 48], [0, 48]], k, { bias: 0.04 })]; for (let i = 0; i < 9; i++) p.push(P([[i * 11, 7], [6 + i * 11, 7], [6 + i * 11, 16], [i * 11, 16]], k, { bias: 0.1 })); p.push(C(0, 16, 96, 16, 1.4, 1.4, k, { bias: 0.16, noInk: 1 })); if (gate) p.push(P([[36, 48], [36, 28], [41, 22], [55, 22], [60, 28], [60, 48]], R.gold, { bias: 0.1 }), P([[39, 48], [39, 29], [43, 25], [53, 25], [57, 29], [57, 48]], DARK, { flat: 0.4, noInk: 1 })); return paint(97, 49, [...p, X(Array.from({ length: 40 }, (_, i) => [(i * 29) % 94 + 1, 20 + (i * 17) % 27]).filter(([x]) => !gate || x < 34 || x > 62), k[1])]); }
const torchArt = ph => { const s = Math.sin(ph), c = Math.cos(ph); return paint(16, 38, [C(8, 16, 8, 36, 1.3, 1, R.bark), C(8, 15, 8, 18, 2.1, 1.8, R.leather), E(8 + s * 0.5, 9.4, 3.9, 6 + c * 0.6, R.fire, { flat: 0.75, noInk: 1 }), E(8 + s * 0.9, 4.8 - c * 0.7, 2, 3.4, R.fire, { flat: 0.6, noInk: 1 }), E(8 + s * 0.3, 11.4, 2, 3, ['#fff0a8', '#fff8d8', '#ffffff'], { flat: 0.8, noInk: 1 })]); };
const paw = () => paint(14, 12, [E(7, 8, 3.2, 2.6, DARK, { noInk: 1 }), ...[[2.6, 4.6], [5.4, 2.6], [8.8, 2.6], [11.4, 4.6]].map(([x, y]) => E(x, y, 1.3, 1.5, DARK, { noInk: 1 }))]);
// 第十一章：磚、窯、一層一層往上蓋的塔、說話的泡泡、三弦的琴
const BRICKS = ['#4a2216', '#743620', '#9c4f2c', '#c06e3e', '#dc9458', '#f0bb80'], MUDBR = ['#6a4a34', '#93694a', '#b98c62', '#d8b084', '#efd0a2'], TW = [352, 306, 262, 220, 180, 142], TH = [56, 50, 46, 42, 40, 38];
const hs = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
function babel(i, raw) { // 塔的第 i 層。磚一塊一塊疊，斜坡繞著塔往上；raw = 還沒蓋完的那一層
  const w = TW[i], h = TH[i] + (raw ? 10 : 0), c = newCanvas(w, h), g = c.getContext('2d'), top = x => raw ? 4 + Math.round(hs(Math.floor(x / 11), 3) * 3) * 6 + (Math.abs(x / w - 0.32) < 0.08 ? 18 : 0) + (x > w * 0.7 ? 6 : 0) : 0, up = i % 2 ? 1 : -1;
  for (let x = 0; x < w; x++) for (let y = Math.max(0, top(x)); y < h; y++) {
    const inset = 3 * (1 - y / h), u = (x - inset) / (w - 2 * inset); if (u < 0 || u > 1) continue; const row = Math.floor((h - 1 - y) / 6), ry = (h - 1 - y) % 6, off = row % 2 ? 6 : 0, col = Math.floor((x + off) / 12), rx = (x + off) % 12, mortar = ry === 0 || rx === 0;
    const pil = Math.abs(((x - w / 2) / 34) % 1 + (x < w / 2 ? 1 : 0) - 0.5) < 0.2, lip = !raw && y < 6, ramp = (up > 0 ? u : 1 - u) * (h - 14) + 10, dr = y - ramp;
    let t = 0.36 + hs(col + i * 31, row) * 0.26 + (pil ? 0.1 : -0.06) - u * 0.2 - (u > 0.7 ? 0.14 : 0) + (ry === 5 ? 0.09 : 0) + (rx === 1 ? 0.05 : 0); if (mortar) t -= 0.2; if (lip) t = 0.86 - u * 0.24 - (y > 3 ? 0.16 : 0); else if (!raw && y < 10) t -= 0.2;
    if (!raw && dr >= 0 && dr < 7) t = 0.92 - u * 0.24 - (dr > 4 ? 0.18 : 0) + (hs(x >> 2, y) - 0.5) * 0.08; else if (!raw && dr >= 7 && dr < 11) t -= 0.2;
    const e = Math.min(x, w - 1 - x); if (e < 1 + inset || y === top(x)) t = Math.min(t, 0.08); t += BAYER[(y & 3) * 4 + (x & 3)] * 0.1; g.fillStyle = BRICKS[Math.max(0, Math.min(5, Math.floor(t * 6)))]; g.fillRect(x, y, 1, 1); }
  if (!raw) for (let j = 0; j < 6 - i; j++) { const x = Math.round(w * (0.12 + 0.76 * (j + 0.5) / (6 - i))), a = i ? 5 : 8, b = i ? 15 : 24, u = up > 0 ? x / w : 1 - x / w; if (Math.abs(u * (h - 14) + 14 - (h - b / 2)) < b * 0.8) continue; for (let y = 0; y < b; y++) { const k = y < a ? Math.round(Math.sqrt(a * a - (a - y) * (a - y))) : a; g.fillStyle = BRICKS[4]; g.fillRect(x - k - 1, h - b + y, 1, 1); g.fillRect(x + k, h - b + y, 1, 1); g.fillStyle = '#1c1014'; g.fillRect(x - k, h - b + y, k * 2, 1); } }
  return c; }
const SIGN = ['..###..|.#...#.|#.###.#|#.###.#|#.###.#|.#...#.|..###..', '##..##.|..##..#|.......|##..##.|..##..#|.......|##..##.', '#.....#|.#...#.|..#.#..|...#...|...#...|..###..|.#####.', '##...##|##...##|...#...|..#.#..|...#...|##...##|##...##', '...#...|..#.#..|.#...#.|#..#..#|..#.#..|.#...#.|#.....#', '#######|#.....#|#.###.#|#.#.#.#|#.#...#|#.#####|#......', '#..#..#|.#.#.#.|..###..|#######|..###..|.#.#.#.|#..#..#', '.##.##.|#..#..#|...#...|..###..|...#...|#..#..#|.##.##.'], SIGNC = ['#9a3418', '#1c5a86', '#3f6a24', '#6a347c', '#a05c0c', '#0c6a66', '#a02048', '#4a3c9c'];
const bubble = n => { const k = ['#b8a284', '#e8d8b8', '#fbf2da', '#fffaf0'], q = []; SIGN[n].split('|').forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') q.push([5 + x * 2, 4 + y * 2], [6 + x * 2, 4 + y * 2], [5 + x * 2, 5 + y * 2], [6 + x * 2, 5 + y * 2]); })); return paint(24, 28, [P([[3, 1], [21, 1], [23, 3], [23, 19], [21, 21], [3, 21], [1, 19], [1, 3]], k, { flat: 0.72 }), P([[9, 20], [15, 20], [12, 27]], k, { flat: 0.6 }), X(q, SIGNC[n])]); };
const brickArt = done => { const k = done ? BRICKS.slice(1, 5) : MUDBR.slice(0, 4); return paint(20, 12, [P([[1, 4], [5, 1], [19, 1], [19, 7], [15, 11], [1, 11]], k, { bias: 0.02 }), P([[1, 4], [5, 1], [19, 1], [15, 4]], k, { bias: 0.24, noInk: 1 }), P([[15, 4], [19, 1], [19, 7], [15, 11]], k, { bias: -0.2, noInk: 1 })]); };
const pile = done => { const k = done ? BRICKS.slice(1, 5) : MUDBR.slice(0, 4), p = []; for (const [y, n, x0] of [[26, 4, 2], [19, 3, 7], [12, 2, 12], [5, 1, 17]]) for (let i = 0; i < n; i++) p.push(P([[x0 + i * 10.4, y], [x0 + 10 + i * 10.4, y], [x0 + 10 + i * 10.4, y + 7], [x0 + i * 10.4, y + 7]], k, { bias: 0.1 - i * 0.06 + hs(i, y) * 0.1 })); return paint(45, 34, p); };
const brickRow = () => paint(62, 16, Array.from({ length: 8 }, (_, i) => { const x = 1 + (i % 4) * 15 + (i > 3 ? 0 : 2), y = i > 3 ? 8 : 1; return P([[x + 2, y], [x + 13, y], [x + 11, y + 6], [x, y + 6]], MUDBR.slice(0, 4), { bias: 0.1 + hs(i, 2) * 0.1 }); }));
const load = () => paint(26, 15, [C(1, 13, 25, 13, 1, 1, R.bark), ...[[3, 7], [13, 7], [8, 1]].map(([x, y]) => P([[x, y], [x + 10, y], [x + 10, y + 5.4], [x, y + 5.4]], BRICKS.slice(1, 5), { bias: 0.12 }))]);
const claypit = () => paint(70, 22, [E(35, 12, 33, 9, MUDBR.slice(0, 3)), E(35, 12.6, 28, 6.6, ['#4c3426', '#6a4a34', '#866044'], { bias: 0.02, noInk: 1 }), ...[[22, 11], [40, 14], [50, 10]].map(([x, y]) => E(x, y, 5, 1.2, ['#a07a58', '#c8a078', '#e8caa0'], { noInk: 1 }))]);
function kiln(ph, i) { const hot = i > 0, g = [['#1a1014', '#241820'], ['#a83410', '#e8701c', '#ffb43c'], ['#c0420f', '#ff8a24', '#ffd25a'], ['#b03a10', '#f47c20', '#ffc850']][i], p = [P([[34, 20], [54, 20], [52, 3], [36, 3]], BRICKS.slice(0, 4), { bias: 0.02 }), E(44, 46, 40, 34, BRICKS.slice(0, 5), { bias: 0.02 }), P([[4, 46], [84, 46], [86, 78], [2, 78]], BRICKS.slice(0, 5), { bias: 0 })];
  for (let r = 0; r < 9; r++) for (let q = 0; q < 8; q++) { const y = 21 + r * 6.6, x = 5 + q * 11 + (r % 2) * 5; if (Math.hypot((x + 4 - 44) / 38, (y - 48) / 32) < 0.96 || y > 50) p.push(C(x, y, x + 8, y, 0.6, 0.6, BRICKS.slice(0, 5), { bias: -0.26 + hs(r, q) * 0.1, noInk: 1 })); }
  p.push(E(44, 64, 17, 17, BRICKS.slice(2, 6), { bias: 0.16 }), E(44, 65, 13.6, 14, DARK, { flat: 0.4, noInk: 1 }), P([[30.4, 65], [57.6, 65], [57.6, 79], [30.4, 79]], DARK, { flat: 0.4, noInk: 1 })); if (hot) p.push(E(44, 70, 12, 9.4, g, { bias: 0.1, noInk: 1 }), E(44 + (i - 2) * 1.4, 72, 7, 6 + (i === 2 ? 1 : 0), ['#ffd060', '#ffe9a0', '#fff8dc'], { noInk: 1 })); return paint(88, 79, p); }
const saddle = () => paint(40, 26, [P([[4, 6], [36, 6], [38, 24], [2, 24]], GARB.clay, { bias: 0.04 }), C(4, 6, 36, 6, 1.6, 1.6, GARB.ochre), E(9, 15, 7, 7.6, GARB.wool), E(31, 15, 7, 7.6, GARB.sky), C(20, 7, 20, 24, 0.9, 0.9, GARB.ochre, { noInk: 1 }), C(9, 8, 9, 22, 0.7, 0.7, R.bark, { noInk: 1 }), C(31, 8, 31, 22, 0.7, 0.7, R.bark, { noInk: 1 })]);
const bundle = () => paint(24, 20, [E(12, 12, 10, 7.4, GARB.wool), C(3, 12, 21, 12, 0.9, 0.9, R.bark, { noInk: 1 }), C(12, 4, 12, 19, 0.9, 0.9, R.bark, { noInk: 1 }), E(12, 4, 2.6, 2, R.bark)]);
const wreath = () => paint(16, 8, [E(8, 4.6, 6.6, 2.4, VLEAF), E(8, 5.2, 4.4, 1, R.hair, { noInk: 1 }), ...[2.6, 5.4, 8.4, 11.2, 13.6].map((x, i) => E(x, i % 2 ? 6 : 5, 1.4, 1.3, i % 2 ? R.gold : R.pink))]);
// 第十二章：井、枯樹、埃及的宮門、方尖碑、金字塔、荷花柱、寶座、宮裡的牆
const LIME = ['#6e5236', '#9c7a4e', '#c8a46c', '#e8cc94', '#f8e8c0'], DYE = ['#a8382a', '#2a5a94', '#2f7a68', '#d8a030'];
const pxl = (w, h, f) => { const c = newCanvas(w, h), g = c.getContext('2d'); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = f(x, y); if (k) { g.fillStyle = k; g.fillRect(x, y, 1, 1); } } return c; };
const shade = (ramp, t, x, y) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor((t + BAYER[(y & 3) * 4 + (x & 3)] * 0.12) * ramp.length)))];
const well = () => paint(44, 40, [C(6, 30, 6, 4, 1.3, 1.2, R.bark), C(38, 30, 38, 4, 1.3, 1.2, R.bark), C(4, 5, 40, 5, 1.4, 1.4, R.bark), C(22, 6, 22, 19, 0.5, 0.5, R.wool, { noInk: 1 }), E(22, 21, 3, 2.6, R.leather), E(22, 27, 19, 6.6, STONE), E(22, 26, 14, 4, DARK, { flat: 0.4 }), P([[3, 28], [41, 28], [38, 39], [6, 39]], STONE, { bias: -0.02 }), ...Array.from({ length: 9 }, (_, i) => E(7 + (i % 5) * 7.4 + (i > 4 ? 3.4 : 0), i > 4 ? 36 : 31, 3.8, 2.5, STONE, { bias: 0.08 - hs(i, 4) * 0.16 }))]);
function bare(seed) { const r = rng(seed + 400), k = ['#3a2a22', '#5e4634', '#86684c', '#ac8c6a'], p = [C(30, 69, 31, 40, 4, 2.8, k)]; const br = (x, y, a, l, w) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; p.push(C(x, y, x1, y1, w, w * 0.6, k)); if (l > 7) for (const s of [-1, 1]) if (r() < 0.86) br(x1, y1, a + s * (0.35 + r() * 0.4), l * (0.6 + r() * 0.16), w * 0.62); }; br(31, 42, -2.1, 15, 2.4); br(31, 42, -1.1, 15, 2.4); br(31, 46, -1.6, 14, 2.2); return paint(62, 70, p); }
const wedjat = (x, y, cx, cy) => { const dx = x - cx, dy = y - cy; return Math.abs(dy) < 3 * (1 - Math.abs(dx) / 8) || (Math.abs(dx) < 1 && dy > 0 && dy < 6); };
const pylon = () => pxl(236, 140, (x, y) => { // 兩座塔夾著一道門
  const m = 118, a = Math.abs(x - m), door = a < 17 && y > 62, L0 = x < m; if (y < 34 && a < 30) return null; const edge = 116 - (140 - y) * 0.115; if (a > edge || y < 4) return null; const mid = a < 30; if (mid && y < 46) return null; if (door) return a > 14 || y < 66 ? shade(LIME, 0.9, x, y) : '#1a1018';
  const u = L0 ? (x - (m - edge)) / (edge - 30) : (a - 30) / (edge - 30); let t = 0.68 + (hs(x >> 4, y >> 3) - 0.5) * 0.12 - (L0 ? u * 0.08 : u * 0.24); if (y % 9 === 0) t -= 0.14; if ((x + (Math.floor(y / 9) % 2) * 9) % 18 === 0) t -= 0.1; const top = mid ? 46 : 4; if (y < top + 9) { t = 0.9 - (y - top) * 0.02; if ((x >> 2) % 2 && y > top + 2 && y < top + 8) return DYE[(x >> 2) % 4 === 1 ? 0 : 1]; } else if (y < top + 12) t = 0.24;
  if (!mid) { const cx = L0 ? 52 : 184, b = y - 26; if (wedjat(x, y, cx, 30)) return '#2a3a5c'; if (y > 46 && y < 118) { const r = (y - 46) % 24, gx = ((x + 400) % 18); if (r < 2) return shade(LIME, 0.36, x, y); if (r > 4 && r < 21 && Math.abs(gx - 9) < (r < 9 ? 2.4 : r < 17 ? 3.4 : r < 21 && Math.abs(gx - 9) > 1 ? 3 : 0)) return DYE[((x + 400) / 18 | 0) % 4]; } if (y > 124) return DYE[(y - 124) >> 2 & 1 ? 1 : 3]; }
  if (a > edge - 1.2 || y > 138.5) t = 0.06; return shade(LIME, t, x, y); });
const pdoor = () => pxl(28, 74, (x, y) => { const a = Math.abs(x - 13.5); if (a < 0.6) return '#2a1810'; if (y % 18 < 2) return '#c4851c'; if (a > 4 && a < 6 && y % 6 < 3) return '#efbb3a'; return shade(['#4a2c1c', '#6e4428', '#94623a', '#b8824e'], 0.62 - (x > 13 ? 0.14 : 0) + (hs(x, 7) - 0.5) * 0.24, x, y); });
const obelisk = () => pxl(22, 128, (x, y) => { const a = Math.abs(x - 10.5), w = y < 12 ? y * 0.6 : 6.4 + (y - 12) * 0.022; if (y > 118) return a < 10.4 ? shade(LIME, x > 13 ? 0.4 : 0.66, x, y) : null; if (a > w) return null; if (y < 12) return shade(R.gold, x > 11 ? 0.55 : 0.9, x, y); if (a < 3 && y > 18 && y < 112 && hs(x >> 1, y >> 1) > 0.56 && y % 9 > 1) return '#8a5a40'; return shade(['#7a4a3a', '#a86c50', '#d09470', '#ecb890'], x > 13 ? 0.36 : 0.74, x, y); });
const pyramid = () => pxl(260, 134, (x, y) => { const a = Math.abs(x - 124), w = y * 0.96; if (a > w || (x < 124 ? 124 - x > w * 0.92 : 0)) return null; if (y < 10) return shade(R.gold, x > 124 ? 0.5 : 0.92, x, y); let t = x > 124 + (y * 0.08) ? 0.4 : 0.82; t += (hs(x >> 3, y >> 2) - 0.5) * 0.12 - (y % 4 === 0 ? 0.08 : 0); return shade(LIME, t, x, y); });
const lotus = () => pxl(34, 132, (x, y) => { const a = Math.abs(x - 16.5), s = (x - 16.5) / 12; if (y < 5) return a < 12 ? shade(LIME, 0.8 - s * 0.2, x, y) : null; if (y < 28) { const w = 15 - (y - 5) * 0.34; if (a > w) return null; const q = Math.floor((x + 100) / 4) % 3; return y > 10 && Math.sin(x * 0.8) * 5 + 16 < y ? shade(['#1f5a4c', '#2f7a68', '#58a88c'], 0.7 - s * 0.4, x, y) : [DYE[0], LIME[4], DYE[1]][q]; } if (y < 38) return a < 9 ? (y % 4 < 2 ? DYE[3] : DYE[1]) : null; if (y > 124) return a < 14 ? shade(LIME, 0.6 - s * 0.24, x, y) : null; const w = 8.6 + Math.sin((y - 38) / 86 * 3.1) * 1.6; if (a > w) return null; if (y > 72 && y < 80) return y % 4 < 2 ? DYE[0] : DYE[3]; return shade(LIME, 0.74 - s * 0.42 + (x % 5 === 0 ? -0.1 : 0), x, y); });
const hallwall = () => pxl(192, 150, (x, y) => { let t = 0.46 + (hs((x + (Math.floor(y / 14) % 2) * 12) / 24 | 0, y / 14 | 0) - 0.5) * 0.08; if (y % 14 === 0 || (x + (Math.floor(y / 14) % 2) * 12) % 24 === 0) t -= 0.08; if (y < 16) { const d = Math.hypot((x % 16) - 8, y - 7); return d < 1.6 ? '#ffe89a' : shade(['#142a58', '#1c3a74', '#264c90'], 0.6, x, y); } if (y < 24) return DYE[((x >> 3) + (y > 19 ? 1 : 0)) % 4]; if (y > 116 && y < 122) return DYE[1]; if (y >= 122 && y < 126) return DYE[3]; if (y >= 126) return shade(['#5a2a20', '#7c3a2a', '#9c4c34'], 0.5, x, y);
  const r = y - 40, gx = x % 48; if (r > 0 && r < 62) { const p = Math.abs(gx - 24); if (r < 44 && r > 8 && p < (r < 16 ? 4 : r < 32 ? 6 - (r - 16) * 0.12 : 5) && !(r > 15 && r < 17)) return shade([['#5a2a20', '#8a4430', '#b46848'], ['#1c3a5c', '#2a5a84', '#4a80a4'], ['#22503c', '#34745a', '#5a9a7a'], ['#7a5414', '#a87a24', '#d0a040']][(x / 48 | 0) % 4], 0.6, x, y); if (r > 48 && r < 52) return shade(LIME, 0.22, x, y); if (Math.abs(gx - 40) < 2 && r > 6 && r < 46) return DYE[2]; if (Math.hypot(gx - 40, r - 8) < 4.5) return '#e8dcc0'; } return shade(LIME, t, x, y); });
const throne = () => paint(44, 60, [P([[6, 4], [20, 4], [21, 58], [6, 58]], R.gold, { bias: 0.02 }), P([[6, 30], [38, 30], [38, 38], [6, 38]], R.gold, { bias: 0.16 }), P([[8, 38], [37, 38], [37, 58], [8, 58]], ['#1c3a5c', '#2a5a84', '#4a80a4', '#7ab0cc']), C(8, 48, 36, 48, 1.2, 1.2, R.gold), E(13, 14, 4, 4, ['#a8382a', '#d05a3a', '#f08a5a']), C(36, 24, 37, 57, 1.6, 1.6, R.gold), E(36, 22, 3, 3, R.gold), P([[0, 56], [44, 56], [44, 60], [0, 60]], LIME, { bias: 0.1 })]);
const spear = () => paint(8, 50, [C(4, 49, 4, 10, 0.8, 0.8, R.bark), P([[4, 0], [6.6, 8], [4, 11], [1.4, 8]], R.gold)]);
const cloak = i => paint(44, 16, [P([[2, 3], [42, 3], [40, 11], [32, 13], [22, 14.6], [12, 13], [4, 11]], GARB.wool, { bias: 0.05 }), C(3, 4, 41, 4, 1.4, 1.4, GARB.wool, { bias: 0.2, noInk: 1 }), C(6, 10, 22, 12.4, 0.8, 0.8, GARB.sky, { noInk: 1 }), C(22, 12.4, 38, 10, 0.8, 0.8, GARB.sky, { noInk: 1 }), ...[12, 22, 32].map(x => C(x, 5, x - 1, 12, 0.6, 0.6, GARB.wool, { bias: -0.24, noInk: 1 }))]);
const cup = () => paint(13, 12, [P([[2, 2], [11, 2], [9, 8], [4, 8]], R.terra), C(6.5, 8, 6.5, 10.4, 1.2, 2, R.terra), E(6.5, 2.4, 4, 1.2, GRAPE, { noInk: 1 })]);
const grapes = () => paint(26, 20, [P([[3, 11], [23, 11], [20, 19], [6, 19]], R.leather), C(3, 11, 23, 11, 1.2, 1.2, R.gold), ...[[6, 9], [9, 8], [12, 7], [15, 8], [18, 9], [21, 9], [8, 6], [11, 4.6], [14, 5], [17, 6]].map(([x, y]) => E(x, y, 2, 2, GRAPE, { bias: 0.1 })), E(13, 2.6, 2.6, 1.3, VLEAF, { rot: 0.3 })]);
function altar(seed) { const r = rng(seed + 20), p = []; for (const [y, n, w] of [[27, 5, 19], [20.5, 5, 17], [14.5, 4, 14]]) for (let i = 0; i < n; i++) p.push(E(23 - w + (i + 0.5) * 2 * w / n, y, w / n + 1.2, 3.9 + r() * 0.6, STONE, { bias: (r() - 0.5) * 0.14 })); p.push(C(9, 9.4, 37, 9, 1.8, 1.8, R.bark), C(12, 7.4, 35, 10.4, 1.7, 1.6, R.bark), C(15, 6.2, 31, 6.6, 1.6, 1.6, R.bark)); return paint(46, 32, p); }
function flame(ph) { const f = ['#c2410f', '#f07c1c', '#ffc344', '#fff2b0'], p = []; for (let i = 0; i < 11; i++) { const t = i / 10; p.push(E(12 + Math.sin(ph + i * 0.9) * 2.2 * t, 27 - i * 2.2, (1 - t) * 7.4 + 1.2, 3.1, f, { g: 1, bias: (0.4 - t) * 0.5, noInk: 1 })); } p.push(E(12, 25, 3.4, 4, f, { flat: 0.99, noInk: 1 })); return paint(24, 31, p, { outline: false }); }
const sheaf = () => { const k = ['#7a5a1e', '#b0852c', '#dcb24a', '#f6dc8a'], p = []; for (let i = 0; i < 9; i++) { const u = (i - 4) / 4; p.push(C(13 + u * 4, 28, 13 + u * 2.2, 15, 1.3, 1.1, k, { noInk: 1 }), C(13 + u * 2.2, 15, 13 + u * 9, 5 + Math.abs(u) * 3, 1.1, 0.8, k, { noInk: 1 }), E(13 + u * 9.4, 4.4 + Math.abs(u) * 3, 1.5, 2.9, R.gold)); } p.push(C(9.8, 16.5, 16.2, 16.5, 1.4, 1.4, R.terra)); return paint(26, 30, p); };
const basket = () => paint(26, 20, [E(8, 7, 3.4, 3.2, R.red), E(17, 7, 3.4, 3.2, R.gold), E(12.6, 5.4, 3.4, 3.4, R.fig), E(12, 9, 3, 2.6, R.leaf), P([[2, 9], [24, 9], [21, 19], [5, 19]], ['#5e3e22', '#8a6034', '#b4864c', '#d8b074']), X([[5, 12], [9, 12], [13, 12], [17, 12], [21, 12], [7, 15], [11, 15], [15, 15], [19, 15]], '#5e3e22'), C(3, 9.4, 23, 9.4, 1.1, 1.1, ['#7a5430', '#a87c48', '#d0a468'])]);
const jar = () => paint(16, 21, [E(8, 13, 6.4, 6.6, R.terra), C(8, 7, 8, 4, 2.6, 2.4, R.terra), E(8, 3, 3.6, 1.4, R.terra, { bias: 0.1 }), X([[4, 12], [6, 11], [8, 12], [10, 11], [12, 12]], '#f8e0b0')]);
const staff = () => paint(12, 44, [C(8, 43, 7.4, 9, 0.9, 0.9, R.brown), C(7.4, 9, 5.6, 4, 0.9, 0.9, R.brown), C(5.6, 4, 2.8, 4.6, 0.9, 0.9, R.brown), C(2.8, 4.6, 2.4, 8, 0.9, 0.8, R.brown)]);
function wheat(seed, dry) { const r = rng(seed + 60), k = dry ? ['#3f3430', '#5e4e44', '#7e6c5c', '#a08c78'] : ['#6b5a1c', '#a2872e', '#d0b044', '#f0d878'], g = dry ? k : ['#5c6a24', '#8c9234', '#bcac46', '#dcc868'], p = []; for (let i = 0; i < 26; i++) { const x = 2 + i / 25 * 40, l = (r() - 0.5) * (dry ? 12 : 5), h = 27 + r() * 12 - (dry ? 7 : 0), tx = x + l, ty = 45 - h; p.push(C(x, 46, tx, ty + 5, 0.9, 0.8, g, { noInk: 1, bias: (r() - 0.6) * 0.3 }), C(tx, ty + 5, tx + l * 0.3 + (dry ? 2 : 0.6), ty - (dry ? -2 : 1), 1.4, 0.9, k, { noInk: 1 })); } return paint(46, 47, p, { ink: 0.7 }); }
function lily(ph, i) { const h = [3, 6, 9, 12][i], k = ['#c8b48a', '#efe2b8', '#fffbe6', '#ffffff']; return paint(16, 20, [C(8, 19, 8, 19 - h, 0.8, 0.7, R.leaf), ...(i > 0 ? [E(5.2, 18 - h * 0.3, 2.6, 1, R.leaf, { rot: 0.5 }), E(10.8, 17 - h * 0.4, 2.6, 1, R.leaf, { rot: -0.5 })] : []), ...(i > 1 ? [P([[4, 15 - h], [8, 20 - h], [12, 15 - h], [10, 16 - h], [8, 13 - h], [6, 16 - h]], k), E(8, 17 - h, 1.2, 1.4, R.gold)] : [])]); }
// 一生一棵樹：六格成長，第七格是落了葉的樣子
const SEASON = { spring: [['#2c5a2e', '#4a8438', '#7ab04a', '#b2d870', '#e0f0a0'], ['#cc5c7c', '#f08fa0', '#ffc6c4', '#fff0ee'], 26], summer: [['#123a28', '#1f5a34', '#38803e', '#62ac4c', '#9cd060'], R.gold, 14], autumn: [['#5e2214', '#9a3e1a', '#d27028', '#f2a844', '#ffe08a'], R.red, 10], winter: [['#7888a8', '#a8b8d0', '#d6e2ee', '#ffffff'], null, 0], olive: [R.olive, R.fig, 18], gold: [['#7a5a1c', '#b88c30', '#eac452', '#ffe894', '#fffbe0'], ['#e0902c', '#ffc04a', '#ffe98e', '#fffef0'], 16] };
function lifeTree(season, i, big) {
  const [ramp, dots, nd] = SEASON[season], r = rng(big ? 41 : 17), bare = i === 6, t = bare ? 1 : (i + 1) / 6, k = big ? 1.7 : 1, W = big ? 156 : 88, H = big ? 164 : 100, cx = W / 2, by = H - 2, p = [], th = (7 + t * 33) * k, rx = (3.6 + t * 30) * k, ry = (3.4 + t * 21) * k, cy = by - th - ry * 0.72, tr = (0.9 + t * 4) * k;
  p.push(C(cx, by, cx, cy + ry * 0.5, tr, tr * 0.62, R.bark)); if (t > 0.4) p.push(C(cx - tr, by, cx, by - 7 * k, tr * 0.5, tr * 0.5, R.bark), C(cx + tr * 1.2, by, cx, by - 8 * k, tr * 0.5, tr * 0.5, R.bark));
  const nb = bare || season === 'winter' ? 9 : 4; const tips = []; if (t > 0.3) for (let j = 0; j < nb; j++) { const a = -Math.PI * (0.08 + 0.84 * (j + 0.5) / nb), l = (0.62 + r() * 0.3); const mx = cx + Math.cos(a) * rx * l * 0.5, my = cy + ry * 0.45 + Math.sin(a) * ry * l * 0.6, ex = cx + Math.cos(a) * rx * l, ey = cy + ry * 0.35 + Math.sin(a) * ry * 1.1 * l; tips.push([ex, ey], [mx + (ex - cx) * 0.2, my - ry * 0.4]); p.push(C(cx, cy + ry * 0.55, mx, my, tr * 0.46, tr * 0.3, R.bark), C(mx, my, ex, ey, tr * 0.3, 0.7, R.bark), C(mx, my, mx + (ex - cx) * 0.2, my - ry * 0.4, tr * 0.24, 0.6, R.bark)); }
  const n = bare ? 0 : Math.round((9 + t * 58) * (big ? 1.9 : 1) * (season === 'winter' ? 0.42 : 1)), bl = []; if (bare) tips.forEach(([x, y], j) => { if (j % 3 !== 1) bl.push([x, y, (1.6 + r() * 1.5) * (big ? 1.4 : 1)]); }); for (let j = 0; j < n; j++) { const a = r() * 6.283, d = Math.sqrt(r()); bl.push([cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, ((1.8 + t * 3.6) + r() * t * 4 - d * t * 1.4) * (big ? 1.25 : 1)]); }
  bl.sort((a, b) => (b[1] - a[1]) + (r() - 0.5) * 12 * t); for (const [x, y, q] of bl) p.push(E(x, y, q * 1.12, q * (season === 'winter' ? 0.55 : 0.9), ramp, { cn: [cx, cy, rx * 1.2, ry * 1.25], g: 1000 + p.length }));
  if (dots && t > 0.6 && !bare) for (let j = 0; j < nd * (big ? 1.8 : 1); j++) { const a = r() * 6.283, d = 0.2 + r() * 0.75, s = season === 'spring' ? 1.7 : 2; p.push(E(cx + Math.cos(a) * d * rx, cy + 2 + Math.sin(a) * d * ry, s, s, dots)); }
  return paint(W, H, p, { dither: 0.22 });
}
function poppy(ph, i) { const h = [3, 6, 10, 13][i]; return paint(16, 20, [C(8, 19, 8, 19 - h, 0.8, 0.7, R.leaf), ...(i > 0 ? [E(5.4, 18 - h * 0.4, 2.4, 1.1, R.leaf, { rot: 0.5 })] : []), ...(i > 1 ? [E(5.8, 17 - h, 2.6, 2.4, R.red), E(10.2, 17 - h, 2.6, 2.4, R.red), E(8, 18.2 - h, 2.8, 2.2, R.red, { bias: 0.1 }), E(8, 17.2 - h, 1, 1, R.dark)] : [])]); }
function lurk(ph) { // 伏在門前的「罪」：不是任何一種動物，只是一團會縮放的影子和兩點冷光
  const t = Math.sin(ph) * 1.2, k = ['#130f20', '#211a36', '#352a52', '#4c3d72'], p = [E(32, 25, 28, 5.4, k), E(30, 20 - t * 0.4, 20, 9 + t * 0.6, k), E(44, 17 - t, 10, 8, k), ...[8, 16, 54, 58].map((x, i) => E(x, 26 + Math.sin(ph + i) * 0.8, 6, 2.6, k))]; return paint(64, 31, [...p, X([0, 1].flatMap(j => [41, 42, 43, 48, 49, 50].map(x => [x, 15 + j - Math.round(t)])), '#ff8a50'), X([[42, 15 - Math.round(t)], [49, 15 - Math.round(t)]], '#ffe0a0')], { outline: false }); }
function house(seed, lit) { const r = rng(seed + 30), k = MUD[seed % 3], w = 30 + (seed * 7) % 14, h = 40 + (seed * 11) % 22, p = [], cx = 46, y0 = 88 - h, win = lit ? ['#e08a2a', '#ffc65a', '#ffe9a0'] : DARK, f = { flat: lit ? 0.8 : 0.4 };
  if (seed % 2) p.push(P([[cx - 4, y0 - 17], [cx + w - 6, y0 - 17], [cx + w - 5, y0 + 2], [cx - 5, y0 + 2]], k, { bias: -0.06 }), P([[cx + w / 2 - 8, y0 - 11], [cx + w / 2 - 2, y0 - 11], [cx + w / 2 - 2, y0 - 4], [cx + w / 2 - 8, y0 - 4]], win, f)); p.push(P([[cx - w, y0], [cx + w, y0], [cx + w + 1, 88], [cx - w - 1, 88]], k, { bias: 0.06 }), P([[cx + w * 0.45, y0], [cx + w, y0], [cx + w + 1, 88], [cx + w * 0.45, 88]], k, { bias: -0.2, noInk: 1 }), C(cx - w - 1, y0, cx + w + 1, y0, 2.2, 2.2, k, { bias: 0.14 }));
  for (let i = 0; i < 5; i++) p.push(E(cx - w + 6 + i * (2 * w - 12) / 4, y0 + 6, 1.7, 1.7, R.bark)); const dx = cx - w + 10 + (seed * 5) % 12; p.push(P([[dx, 88], [dx, 68], [dx + 2, 65], [dx + 10, 65], [dx + 12, 68], [dx + 12, 88]], win, f)); for (const x of [cx - 2, cx + w - 14]) if (x > dx + 15) p.push(P([[x, y0 + 14], [x + 7, y0 + 14], [x + 7, y0 + 22], [x, y0 + 22]], win, f));
  const q = []; for (let i = 0; i < 20; i++) q.push([cx - w + 3 + r() * (2 * w - 6) | 0, y0 + 10 + r() * (h - 14) | 0]); return paint(92, 89, [...p, X(q.filter(([x, y]) => !(x > dx - 2 && x < dx + 14 && y > 62) && !(y > y0 + 12 && y < y0 + 24)), k[1])]); }
function tower(seed) { const k = MUD[seed % 3], p = [P([[6, 14], [42, 14], [45, 110], [3, 110]], k, { bias: 0.08 }), P([[28, 14], [42, 14], [45, 110], [29, 110]], k, { bias: -0.18, noInk: 1 })]; for (let i = 0; i < 4; i++) p.push(P([[3 + i * 11.4, 5], [10 + i * 11.4, 5], [10 + i * 11.4, 16], [3 + i * 11.4, 16]], k, { bias: 0.1 })); p.push(C(4, 18, 44, 18, 2, 2, k, { bias: 0.12 }), P([[20, 36], [27, 36], [27, 48], [20, 48]], DARK, { flat: 0.4 })); return paint(48, 111, [...p, X(Array.from({ length: 22 }, (_, i) => [8 + (i * 13) % 32, 24 + (i * 17) % 82]), k[1])]); }
function lamp(ph, i) { const p = [C(9, 47, 9, 20, 1.2, 1.1, R.bark), C(4, 47, 14, 47, 1.4, 1.4, R.bark), E(9, 18, 5.4, 3, R.terra)], f = ['#e0641a', '#ffb03a', '#ffe58a', '#fffbe0']; if (i) for (let j = 0; j < 6; j++) p.push(E(9 + Math.sin(i * 2 + j) * 0.9, 15 - j * 2, 3.6 - j * 0.5, 2.2, f, { g: 7, bias: 0.2, noInk: 1 })); return paint(18, 49, p); }
function forge(ph, i) { const k = MUD[2], g = [['#a83410', '#e8701c', '#ffb43c'], ['#c0420f', '#ff8a24', '#ffd25a']][i % 2]; return paint(58, 52, [P([[24, 12], [36, 12], [35, 2], [25, 2]], k, { bias: 0.05 }), E(30, 32, 25, 22, k), P([[4, 32], [56, 32], [57, 51], [3, 51]], k, { bias: 0.02 }), E(30, 42, 12, 10, DARK, { flat: 0.4 }), E(30, 44, 9.6, 7.6, g, { bias: 0.1 }), E(30, 46, 5, 3.6, ['#ffe9a0', '#fff6d0', '#ffffff'])]); }
const anvil = () => paint(26, 20, [P([[6, 19], [8, 10], [18, 10], [20, 19]], R.bark), P([[2, 5], [24, 5], [22, 10], [5, 10]], R.grey), C(8, 4, 17, 4, 1.3, 1.1, ['#d8541a', '#ff9a34', '#ffe08a'], { noInk: 1 })]);
const tools = () => { const b = ['#7a4418', '#b87430', '#e4a850', '#ffe09a'], g = R.grey; return paint(44, 26, [E(9, 17, 7.4, 7, b), C(3, 11, 15, 11, 1.5, 1.5, b), C(24, 25, 24, 10, 1, 1, R.brown), P([[20, 11], [28, 11], [27, 4], [21, 4]], g), C(37, 25, 36, 15, 1, 1, R.brown), C(36, 15, 32, 9, 1.1, 1, g), C(32, 9, 33, 4, 1, 0.8, g), C(33, 4, 38, 2, 0.8, 0.5, g)]); };
const cairn = () => paint(40, 20, [E(10, 15, 8, 4.4, STONE), E(28, 15, 9, 4.4, STONE), E(19, 12, 9, 5, STONE), E(14, 7.6, 6, 3.6, STONE, { bias: 0.06 }), E(24, 7.4, 6, 3.6, STONE), E(19, 4.4, 4.6, 2.8, STONE, { bias: 0.1 })]);
const baby = k => paint(14, 11, [E(7.6, 6.6, 5.8, 3.6, GARB[k] || GARB.wool), E(3.6, 5, 2.9, 2.9, R.skin, { bias: 0.24 }), E(2.6, 3.4, 2.2, 1.5, R.hair, { noInk: 1 }), X([[4, 5]], '#a9684a'), X([[7, 5], [9, 6], [11, 6]], (GARB[k] || GARB.wool)[3])]);

// ── 方舟：長條的船身直接用像素塊拼，分層疊起來（龍骨、船板、松香、上蓋、透光處、門） ──
const WOOD = ['#4a2e1c', '#6f4a2a', '#99693c', '#c08f55', '#e0b87e'], PITCH = ['#1c1412', '#33241f', '#4e3930', '#705445', '#97765f'], AW = 960, AH = 190, DOOR = 560;
const arkTop = x => 40 - 16 * Math.pow(Math.abs((x - AW / 2) / (AW / 2)), 5), arkBot = x => 186 - 92 * Math.pow(Math.abs((x - AW / 2) / (AW / 2)), 9);
function arkLayer(layer) {
  const c = newCanvas(AW, AH), g = c.getContext('2d'), r = rng(601), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); };
  const planks = (k, seed) => { const q = rng(seed), rows = []; for (let j = 0; j < 20; j++) rows.push({ t: q(), cut: Array.from({ length: 16 }, () => q() * AW | 0) }); for (let x = 2; x < AW - 2; x++) { const a = arkTop(x), b = arkBot(x); if (b - a < 6) continue; for (let y = a | 0; y < b; y++) { const j = ((y - a) / 8.2) | 0, row = rows[j % 20], f = (y - a) % 8.2, v = (y - a) / (150); let t = 2.9 - v * 1.7 + (row.t - 0.5) * 0.8 + (BAYER[(y & 3) * 4 + (x & 3)]) * 0.7 + (((x * 7 + j * 131) % 97) < 5 ? -0.5 : 0) - Math.pow(Math.abs(x - AW / 2) / (AW / 2), 6) * 1.2; if (f < 1.1) t = 0; else if (f < 2.2) t += 0.7; if (row.cut.some(q2 => x === q2)) t = 0; px(x, y, 1, 1, k[Math.max(0, Math.min(4, Math.round(t)))]); } px(x, a, 1, 2, k[0]); px(x, b - 1, 1, 2, k[0]); } for (let i = 0; i < 90; i++) { const x = 20 + q() * (AW - 40), y = arkTop(x) + 6 + ((q() * 17) | 0) * 8.2; if (y < arkBot(x) - 4) { px(x, y, 1, 1, k[4]); px(x, y + 1, 1, 1, k[0]); } } };
  if (layer === 'ribs') { for (let x = 14; x < AW - 8; x += 24) { const a = arkTop(x), b = arkBot(x); px(x - 1, a - 5, 6, b - a + 6, WOOD[0]); px(x, a - 4, 2, b - a + 4, WOOD[3]); px(x + 2, a - 4, 2, b - a + 4, WOOD[2]); } for (let x = 4; x < AW - 4; x++) { const a = arkTop(x), b = arkBot(x); for (const y of [a, a + (b - a) * 0.36, a + (b - a) * 0.68]) { px(x, y, 1, 1, WOOD[4]); px(x, y + 1, 1, 2, WOOD[2]); px(x, y + 3, 1, 1, WOOD[0]); } px(x, b - 5, 1, 2, WOOD[3]); px(x, b - 3, 1, 4, WOOD[1]); px(x, b, 1, 1, WOOD[0]); } }
  else if (layer === 'hull') planks(WOOD, 611);
  else if (layer === 'pitch') planks(PITCH, 611);
  else if (layer === 'roof') { for (let x = 62; x < AW - 62; x++) { const e = Math.min(1, Math.min(x - 62, AW - 62 - x) / 26), y0 = 26 - 22 * e; for (let y = y0 | 0; y < 27; y++) { const f = (y - y0) % 5.4; px(x, y, 1, 1, f < 1 ? WOOD[0] : WOOD[Math.max(1, Math.min(4, Math.round(3.2 - (y - y0) / 14 + BAYER[(y & 3) * 4 + (x & 3)] * 0.8 + ((x * 13 % 71) < 3 ? -1 : 0))))]); } px(x, y0, 1, 1, WOOD[0]); } for (let x = 56; x < AW - 56; x++) { px(x, 26, 1, 1, WOOD[4]); px(x, 27, 1, 2, WOOD[2]); px(x, 29, 1, 1, WOOD[0]); } for (let x = 72; x < AW - 72; x += 18) { px(x, 29, 3, 12, WOOD[1]); px(x, 29, 1, 12, WOOD[3]); } }
  else if (layer === 'win') { for (let x = 75; x < AW - 74; x += 18) { px(x, 30, 15, 9, '#7a4a18'); px(x, 31, 15, 7, '#ffc65a'); px(x + 2, 32, 11, 4, '#ffe9a8'); } }
  else if (layer === 'shut') { px(DOOR - 23, 108, 46, 80, PITCH[0]); for (let x = DOOR - 20; x < DOOR + 20; x++) for (let y = 111; y < 186; y++) { const f = (x - DOOR + 20) % 8; px(x, y, 1, 1, f < 1 ? PITCH[0] : f < 2 ? PITCH[4] : PITCH[2 + (((x - DOOR + 20) / 8 | 0) % 2)]); } for (const y of [120, 146, 172]) { px(DOOR - 21, y, 42, 6, PITCH[1]); px(DOOR - 21, y, 42, 2, PITCH[4]); } }
  else if (layer === 'door') { px(DOOR - 23, 108, 46, 80, WOOD[0]); px(DOOR - 21, 110, 42, 76, WOOD[3]); px(DOOR - 18, 113, 36, 73, '#3a2014'); for (let y = 114; y < 186; y++) for (let x = DOOR - 16; x < DOOR + 16; x++) { const d = Math.hypot((x - DOOR) / 16, (y - 160) / 44), t = 1.15 - d + BAYER[(y & 3) * 4 + (x & 3)] * 0.3; px(x, y, 1, 1, t > 0.72 ? '#ffdc8a' : t > 0.42 ? '#f0a648' : t > 0.1 ? '#b0682a' : '#6a3a1c'); } }
  return c;
}
function arkCut() { // 剖面：上、中、下三層，一間一間
  const W = 236, H = 150, c = newCanvas(W, H), g = c.getContext('2d'), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); }, r = rng(77); px(0, 0, W, H, WOOD[0]); px(2, 2, W - 4, H - 4, WOOD[2]);
  for (let d = 0; d < 3; d++) for (let i = 0; i < 5; i++) { const x0 = 6 + i * 45, y0 = 6 + d * 47, w = 43, h = 42; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const l = 1.3 - Math.hypot((x - w / 2) / 26, (y - 13) / 26) + BAYER[(y & 3) * 4 + (x & 3)] * 0.34; px(x0 + x, y0 + y, 1, 1, l > 0.95 ? '#e8a85a' : l > 0.6 ? '#b87838' : l > 0.25 ? '#7e4c28' : '#4e2e1e'); } px(x0 + w / 2 - 1, y0, 1, 7, '#2a1810'); px(x0 + w / 2 - 3, y0 + 7, 5, 5, '#ffd878'); px(x0 + w / 2 - 2, y0 + 8, 3, 3, '#fff6d0'); px(x0, y0 + h - 5, w, 5, '#c89440'); for (let k = 0; k < 16; k++) px(x0 + r() * w, y0 + h - 6 + r() * 3, 2, 1, ['#ecc070', '#8a6424'][k % 2]);
    const q = (d * 2 + i) % 5; if (q === 1) for (let k = 0; k < 3; k++) { px(x0 + 6 + k * 11, y0 + h - 15, 9, 10, '#8a4a28'); px(x0 + 7 + k * 11, y0 + h - 17, 7, 2, '#d08850'); } else if (q === 3) { for (let k = 0; k < 9; k++) px(x0 + 17, y0 + 3 + k * 4.4, 9, 1, '#e0b87e'); px(x0 + 16, y0 + 1, 2, h - 5, '#99693c'); px(x0 + 25, y0 + 1, 2, h - 5, '#99693c'); } else { for (let k = 0; k < 4; k++) { px(x0 + 2 + k * 12, y0 + h - 18, 2, 14, '#6f4a2a'); } px(x0, y0 + h - 16, w, 2, '#c08f55'); px(x0, y0 + h - 10, w, 2, '#c08f55'); } }
  return c;
}
const logs = () => paint(60, 26, [...[[10, 19], [23, 19], [36, 19], [49, 19], [16.5, 10], [29.5, 10], [42.5, 10]].flatMap(([x, y], i) => [E(x, y, 6.8, 6, R.bark, { bias: 0.04 }), E(x - 0.6, y, 4.6, 4.1, ['#a87444', '#cc9a62', '#e8c08a', '#f6dcac']), E(x - 0.6, y, 1.6, 1.4, ['#8a5a32', '#a87444', '#cc9a62'])])]);
const plank = () => paint(46, 12, [P([[1, 6], [43, 2], [45, 5], [3, 10]], ['#7a4e2a', '#a87440', '#d09c62', '#efc890'], { bias: 0.16 }), X([[8, 6], [14, 6], [22, 5], [30, 5], [38, 4]], '#8a5a32')]);
const pitchpot = () => paint(20, 24, [C(13, 12, 17, 2, 1, 1, R.brown), E(10, 16, 8, 7, ['#2a2424', '#463c3a', '#6a5c56', '#948278']), E(10, 10.4, 7, 2.4, ['#1a100c', '#3a2418', '#6a4426', '#a8743a']), E(8, 10, 2.6, 0.9, ['#a8743a', '#e0b060', '#ffe0a0'])]);
const ramp = () => paint(74, 40, [P([[70, 2], [73, 5], [8, 39], [2, 36]], WOOD, { bias: 0.14 }), ...Array.from({ length: 9 }, (_, i) => C(66 - i * 7, 5 + i * 3.6, 70 - i * 7, 8 + i * 3.6, 0.7, 0.7, WOOD, { bias: -0.3 })), C(68, 6, 68, 34, 1.6, 1.6, R.bark), C(48, 17, 48, 36, 1.5, 1.5, R.bark)]);
const scaffold = () => paint(64, 134, [...[6, 32, 58].map(x => C(x, 133, x, 4, 1.7, 1.5, R.bark)), ...[24, 60, 96].flatMap(y => [P([[1, y], [63, y], [63, y + 4], [1, y + 4]], WOOD, { bias: 0.1 }), C(6, y + 34, 32, y + 6, 1, 1, R.brown)]), C(40, 130, 46, 30, 1, 1, R.brown), C(50, 130, 54, 30, 1, 1, R.brown), ...Array.from({ length: 13 }, (_, i) => C(41 + i * 0.4, 126 - i * 7.4, 50 + i * 0.3, 126 - i * 7.4, 0.8, 0.8, R.brown))]);
// ── 方舟最上層：一扇窗、斜斜的屋架（可以整個撤去） ──
const LW = ['#3a2616', '#5e4028', '#83603c', '#a88052', '#cba570'];
function loftWall(kind) {
  const W = 432, H = 142, c = newCanvas(W, H), g = c.getContext('2d'), r = rng(751), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); }, rows = Array.from({ length: 18 }, () => ({ t: r(), cut: Array.from({ length: 6 }, () => r() * W | 0) }));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (y / 8.6) | 0, f = y % 8.6, w = rows[j]; let t = 1.9 + (w.t - 0.5) * 0.9 + BAYER[(y & 3) * 4 + (x & 3)] * 0.8 + (((x * 7 + j * 53) % 89) < 4 ? -0.7 : 0); if (f < 1) t = 0; else if (f < 2) t += 0.7; if (w.cut.includes(x)) t = 0; px(x, y, 1, 1, LW[Math.max(0, Math.min(4, Math.round(t)))]); }
  for (let i = 0; i < 8; i++) { const x = 22 + i * 54; px(x - 1, 0, 11, H, LW[0]); px(x, 0, 9, H, LW[2]); px(x + 1, 0, 3, H, LW[4]); px(x + 6, 0, 3, H, LW[1]); for (let y = 12; y < H; y += 24) { px(x + 4, y, 2, 2, LW[0]); px(x + 4, y, 1, 1, '#e8c890'); } } px(0, 0, W, 9, LW[0]); px(0, 1, W, 6, LW[3]); px(0, 1, W, 2, LW[4]);
  for (let i = 0; i < 240; i++) px(r() * W, H - 1 - r() * 6, 2 + r() * 3, 1, ['#c89a48', '#a87c34', '#e4be6c', '#7c5a28'][i % 4]);
  if (kind === 'win') { g.clearRect(180, 40, 72, 68); for (const [x, y, w, h] of [[173, 33, 86, 7], [173, 108, 86, 8], [173, 33, 7, 82], [252, 33, 7, 82]]) { px(x - 1, y - 1, w + 2, h + 2, LW[0]); px(x, y, w, h, LW[3]); px(x, y, w, 2, LW[4]); } g.clearRect(180, 41, 72, 66); px(168, 107, 96, 6, LW[4]); px(168, 113, 96, 2, LW[0]); }
  return c;
}
function loftRoof() { const W = 432, H = 176, c = newCanvas(W, H), g = c.getContext('2d'), r = rng(752), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); }, row = Array.from({ length: 24 }, () => r()); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (y / 9.4) | 0, f = y % 9.4; let t = 1.2 + (row[j] - 0.5) * 0.9 + y / H * 0.8 + BAYER[(y & 3) * 4 + (x & 3)] * 0.8; if (f < 1.4) t = 0; px(x, y, 1, 1, LW[Math.max(0, Math.min(4, Math.round(t)))]); }
  for (let i = 0; i < 9; i++) { const x = 54 * i - 5; px(x - 1, 0, 12, H, LW[0]); px(x, 0, 10, H, LW[2]); px(x, 0, 2, H, LW[4]); for (let k = 0; k < 34; k++) { px(x + 10 + k, H - 44 + k, 5, 5, LW[k % 2 ? 2 : 3]); px(x - 5 - k, H - 44 + k, 5, 5, LW[k % 2 ? 2 : 1]); } } for (const y of [H - 12, 58]) { px(0, y - 1, W, 12, LW[0]); px(0, y, W, 10, LW[2]); px(0, y, W, 3, LW[4]); } return c; }
const shutter = () => paint(76, 72, [...Array.from({ length: 8 }, (_, i) => P([[1 + i * 9.3, 1], [9.6 + i * 9.3, 1], [9.6 + i * 9.3, 71], [1 + i * 9.3, 71]], WOOD, { bias: (i % 3) * 0.07 - 0.06 })), P([[2, 10], [74, 10], [74, 17], [2, 17]], WOOD, { bias: 0.16 }), P([[2, 54], [74, 54], [74, 61], [2, 61]], WOOD, { bias: 0.16 }), C(8, 57, 68, 14, 2.6, 2.6, WOOD, { bias: 0.05 })]);
const block = () => paint(22, 17, [E(11, 10.4, 9.4, 5.8, STONE), E(9, 8, 6, 3.4, STONE, { bias: 0.1 })]);
const olivesprig = () => paint(16, 12, sprig(3, 6));
// ── 船艙裡面：一面牆三層樓高，最上面一排是透光處（挖空，看得見天） ──
const HW = ['#24170f', '#3e281a', '#5c3e26', '#7c5734', '#9c754a'];
function holdWall(kind) {
  const W = 432, H = 280, c = newCanvas(W, H), g = c.getContext('2d'), r = rng(701), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); }, rows = Array.from({ length: 34 }, () => ({ t: r(), cut: Array.from({ length: 6 }, () => r() * W | 0) }));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (y / 8.6) | 0, f = y % 8.6, w = rows[j]; let t = 1.9 + (w.t - 0.5) * 0.9 + BAYER[(y & 3) * 4 + (x & 3)] * 0.8 + (((x * 7 + j * 53) % 89) < 4 ? -0.7 : 0); if (f < 1) t = 0; else if (f < 2) t += 0.7; if (w.cut.includes(x)) t = 0; px(x, y, 1, 1, HW[Math.max(0, Math.min(4, Math.round(t)))]); }
  for (let i = 0; i < 8; i++) { const x = 22 + i * 54; px(x - 1, 0, 12, H, HW[0]); px(x, 0, 10, H, HW[2]); px(x + 1, 0, 3, H, HW[4]); px(x + 7, 0, 3, H, HW[1]); for (let y = 10; y < H; y += 22) { px(x + 4, y, 2, 2, HW[0]); px(x + 4, y, 1, 1, '#d8b070'); } g.clearRect(x + 14 - 54, 34, 36, 20); px(x + 12 - 54, 32, 40, 2, HW[4]); px(x + 12 - 54, 54, 40, 3, HW[4]); px(x + 12 - 54, 57, 40, 1, HW[0]); }
  for (const y of [122, 196]) { px(0, y - 2, W, 14, HW[0]); px(0, y - 1, W, 2, HW[4]); px(0, y + 1, W, 7, HW[3]); px(0, y + 8, W, 3, HW[1]); for (let x = 9; x < W; x += 27) { px(x, y + 11, 6, 7, HW[1]); px(x, y + 11, 1, 7, HW[3]); } }
  for (const y of [280, 196, 122]) for (let i = 0; i < 260; i++) { const x = r() * W, h = r() * 5; px(x, y - 1 - h, 2 + r() * 3, 1, ['#c89a48', '#a87c34', '#e4be6c', '#7c5a28'][i % 4]); }
  if (kind === 'door') { g.clearRect(181, 200, 70, 80); px(174, 194, 84, 7, HW[4]); px(174, 200, 84, 1, HW[0]); for (const x of [174, 251]) { px(x, 200, 7, 80, HW[3]); px(x, 200, 2, 80, HW[4]); px(x + 6, 200, 1, 80, HW[0]); } }
  return c;
}
function holdDoor() { const W = 74, H = 82, c = newCanvas(W, H), g = c.getContext('2d'), r = rng(702), px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); }; for (let x = 0; x < W; x++) { const j = (x / 9.3) | 0, f = x % 9.3; for (let y = 0; y < H; y++) { let t = 2.6 + (((j * 37) % 7) / 7 - 0.5) * 1.1 + BAYER[(y & 3) * 4 + (x & 3)] * 0.8; if (f < 1) t = 0; else if (f < 2) t += 0.8; px(x, y, 1, 1, WOOD[Math.max(0, Math.min(4, Math.round(t)))]); } } for (const y of [10, 38, 66]) { px(0, y - 1, W, 9, WOOD[0]); px(0, y, W, 7, WOOD[2]); px(0, y, W, 2, WOOD[4]); for (let x = 5; x < W; x += 13) { px(x, y + 3, 2, 2, '#2a2024'); px(x, y + 3, 1, 1, '#e8d0a0'); } } px(0, 0, W, 1, WOOD[0]); px(0, H - 1, W, 1, WOOD[0]); return c; }
const lantern = (ph, i) => { const k = ['#4a3a1c', '#8a6a2c', '#c49a44', '#f0cc78'], f = i ? ['#e07018', '#ffb43a', '#ffe48a', '#fffce0'] : ['#2a2430', '#3c3440', '#544a54', '#6c6068']; return paint(18, 40, [C(9, 0, 9, 21, 0.6, 0.6, R.brown), C(5, 24, 13, 24, 1, 1, k), E(9, 22, 2.6, 1.6, k), E(9, 30, 4.4, 5, f, { g: i ? 7 : 1, bias: i ? 0.2 + Math.sin(i * 2) * 0.08 : 0, noInk: i ? 1 : 0 }), C(4.6, 25, 4.6, 35, 0.6, 0.6, k), C(13.4, 25, 13.4, 35, 0.6, 0.6, k), C(5, 36, 13, 36, 1.4, 1.4, k)]); };
const stall = () => paint(100, 26, [...Array.from({ length: 26 }, (_, i) => C(3 + i * 3.8, 25, 1 + i * 3.8 + (i * 7 % 5), 17 + (i * 5 % 6), 0.8, 0.6, ['#7a5a1e', '#b0852c', '#dcb24a', '#f6dc8a'], { noInk: 1 })), P([[0, 7], [100, 7], [100, 10.6], [0, 10.6]], WOOD, { bias: 0.12 }), P([[0, 15], [100, 15], [100, 18.4], [0, 18.4]], WOOD, { bias: 0.06 }), ...[4, 27, 50, 73, 96].map(x => C(x, 25, x, 3, 1.9, 1.7, R.bark))]);
const post = () => paint(16, 86, [C(8, 85, 8, 2, 4.2, 4.2, WOOD), P([[1, 1], [15, 1], [12, 9], [4, 9]], WOOD, { bias: 0.1 }), P([[2, 78], [14, 78], [15, 85], [1, 85]], WOOD, { bias: -0.05 })]);
const ladder = () => paint(26, 90, [...Array.from({ length: 11 }, (_, i) => C(5, 84 - i * 7.8, 21, 84 - i * 7.8, 1.1, 1.1, WOOD)), C(4, 89, 4, 1, 1.5, 1.5, WOOD), C(22, 89, 22, 1, 1.5, 1.5, WOOD)]);
function skyWin(i) { // 天上的窗戶：雲層裡的拱形開口，慢慢敞開
  const W = 64, H = 84, c = newCanvas(W, H), g = c.getContext('2d'), r = rng(709), n = Array.from({ length: 128 }, () => r()), hw = [4, 11, 18, 24][i], px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = Math.abs(x - 31.5), top = 30, d = y < top ? Math.hypot(dx / hw, (top - y) / 24) : dx / hw, e = (d - 1) * hw, b = BAYER[(y & 3) * 4 + (x & 3)]; if (y > 78) continue;
    if (e < 0) { const t = 1.05 - y / 78 + b * 0.34; px(x, y, t > 0.86 ? '#ffffff' : t > 0.6 ? '#d8f2fb' : t > 0.34 ? '#93cbea' : '#5a9ed2'); }
    else if (e < 3) px(x, y, e < 1 ? '#fff8dc' : e < 2 ? '#f4d890' : '#c8a868');
    else if (e < 3 + 5 * n[(x * 3 + (y >> 2) * 11) & 127] && b > -0.1) px(x, y, '#dfe6f2'); }
  return c;
}
function geyser(ph, i) { // 大淵的泉源：從地裡衝上來的水柱
  const W = 52, H = 128, c = newCanvas(W, H), g = c.getContext('2d'), r = rng(711), k = ['#1c5c84', '#2f8bb0', '#62bfd0', '#b8ecea', '#f4ffff']; const n = Array.from({ length: 64 }, () => r());
  for (let y = 0; y < H; y++) { const t = y / H, w = (y < 26 ? 9 + 13 * Math.sin(Math.min(1, (y + 6) / 26) * 2.4) : 8.5 + 3.4 * t * t + Math.sin(y * 0.3 + ph) * 1.2); for (let x = 0; x < W; x++) { const u = Math.abs(x - 26 + Math.sin(y * 0.09 + ph) * 1.3) / w; if (u > 1 - 0.22 * n[(x * 3 + ((y + i * 32) >> 2)) & 63]) continue; const q = n[(x + ((y + i * 32) >> 3) * 5) & 63] * 0.5 + n[(x * 2 + ((y + i * 32) >> 2) * 3) & 63] * 0.3 + (1 - u) * 0.12 + (y < 30 ? 0.3 : 0) + (y > 112 ? 0.35 : 0) + BAYER[(y & 3) * 4 + (x & 3)] * 0.16; g.fillStyle = k[Math.max(0, Math.min(4, Math.floor(q * 5)))]; g.fillRect(x, y, 1, 1); } }
  return c;
}
function mount(seed) { // 會被淹沒的高山
  const W = 300, H = 170, c = newCanvas(W, H), g = c.getContext('2d'), r = rng(720 + seed), pk = [[W * (0.42 + r() * 0.16), H - 12, 0.92 + r() * 0.12], [W * (0.18 + r() * 0.08), H * (0.5 + r() * 0.14), 0.95], [W * (0.76 + r() * 0.08), H * (0.52 + r() * 0.16), 0.9]], n = Array.from({ length: W + 8 }, () => r()), k = ['#2e3a4c', '#43536a', '#5f7288', '#8496a6', '#aebbc2'], sn = ['#8fa4c0', '#c8d6e6', '#f2f7fb'];
  const hh = x => Math.max(...pk.map(([a, h, s]) => h - Math.abs(x - a) * s)) + (n[x >> 3] - 0.5) * 9 + (n[x >> 1 & 255] - 0.5) * 4;
  for (let x = 0; x < W; x++) { const h = hh(x), pick = q => pk.reduce((a, b) => (b[1] - Math.abs(q - b[0]) * b[2] > a[1] - Math.abs(q - a[0]) * a[2] ? b : a)); for (let y = Math.max(0, H - h | 0); y < H; y++) { const near = pick(x + (n[(y >> 2) + 90 & 255] - 0.5) * 22 + Math.sin(y * 0.16) * 7); const d = y - (H - h), z = (x - near[0]) + Math.sin(y * 0.12 + n[(y >> 2) & 63] * 5) * (4 + d * 0.12), lit = z < 0 ? 0.62 : 0.22, v = lit + (n[(x * 3 + (y >> 1) * 7) & 255] - 0.5) * 0.2 + BAYER[(y & 3) * 4 + (x & 3)] * 0.22 - (d < 2 ? -0.2 : 0), snow = near[1] > H * 0.75 && y < H * 0.36 + (n[x >> 2 & 63] - 0.5) * 22; g.fillStyle = snow ? sn[Math.max(0, Math.min(2, Math.floor(v * 3.4)))] : k[Math.max(0, Math.min(4, Math.floor(v * 5)))]; g.fillRect(x, y, 1, 1); } }
  return c;
}
const PROP = { cup, grapes, shutter, block, olivesprig, stall, post, ladder, sheaf, basket, jar, staff, anvil, tools, cairn, logs, plank, pitchpot, ramp, scaffold, brickRow, load, claypit, saddle, bundle, wreath, well, pylon, pdoor, obelisk, pyramid, lotus, hallwall, throne, spear };
let cache = {};
export const PLUG = {};
export function art(name) {
  if (cache[name]) return cache[name];
  const [a, b, s, o] = name.split(':'); let c;
  if (PLUG[a]) c = sheet([PLUG[a](b, s)]);
  else if (a === 'hero') c = anim(4, ph => traveler(b, ph));
  else if (a === 'human') { c = s === 'lie' ? sheet([lying(b, o)]) : s === 'bow' ? anim(4, () => bowing(b, o)) : s === 'sit' ? anim(4, () => sitting(b, o)) : anim(4, ph => human(b, ph, s || 'down', false, o)); if (o === 'coat') coated(c); }
  else if (a === 'beast') c = anim(4, BEAST[b]);
  else if (a === 'sea') c = anim(4, SEA[b]);
  else if (a === 'sky') c = anim(4, SKY[b]);
  else if (a === 'tree') c = sheet([tree(b, +s || 1)]);
  else if (a === 'great') c = sheet([greatTree(b)]);
  else if (a === 'cypress') c = sheet([cypress(+b || 1)]);
  else if (a === 'reeds') c = sheet([reeds(+b || 1)]);
  else if (a === 'snake') c = anim(4, SNAKE[b]);
  else if (a === 'thorn') c = sheet([thorn(+b || 1)]);
  else if (a === 'figleaf') c = sheet([figLeaf()]);
  else if (a === 'crop') c = anim(4, crop);
  else if (a === 'cherub') c = anim(4, cherub);
  else if (a === 'sword') c = anim(4, sword);
  else if (a === 'tent') c = sheet([tent(+b || 1)]);
  else if (a === 'bigtent') c = sheet([bigTent(b)]);
  else if (a === 'vine') c = anim(4, vine);
  else if (a === 'cloak') c = sheet([cloak()]);
  else if (a === 'boat') c = sheet([boat(b)]);
  else if (a === 'bow') c = sheet([bowArt()]);
  else if (a === 'arrow') c = sheet([arrowArt()]);
  else if (a === 'zig') c = sheet([zig(+b || 3)]);
  else if (a === 'citywall') c = sheet([cityWall(b === 'gate')]);
  else if (a === 'babel') c = sheet([babel(+b || 0, s === 'raw')]);
  else if (a === 'bare') c = sheet([bare(+b || 1)]);
  else if (a === 'say') c = sheet([bubble(+b || 0)]);
  else if (a === 'brick') c = sheet([brickArt(b === 'done')]);
  else if (a === 'pile') c = sheet([pile(b === 'done')]);
  else if (a === 'kiln') c = anim(4, kiln);
  else if (a === 'paw') c = sheet([paw()]);
  else if (a === 'torch') c = anim(4, torchArt);
  else if (a === 'altar') c = sheet([altar(+b || 1)]);
  else if (a === 'wheat') c = sheet([wheat(+b || 1, s === 'dry')]);
  else if (a === 'baby') c = sheet([baby(b)]);
  else if (a === 'house') c = sheet([house(+b || 1, false), house(+b || 1, true)]);
  else if (a === 'tower') c = sheet([tower(+b || 1)]);
  else if (a === 'flame') c = anim(4, flame);
  else if (a === 'poppy') c = anim(4, poppy);
  else if (a === 'ark') c = sheet([arkLayer(b)]);
  else if (a === 'arkcut') c = sheet([arkCut()]);
  else if (a === 'hold') c = sheet([holdWall(b)]);
  else if (a === 'loft') c = sheet([b === 'roof' ? loftRoof() : loftWall(b)]);
  else if (a === 'perch') c = sheet([perch(b)]);
  else if (a === 'holddoor') c = sheet([holdDoor()]);
  else if (a === 'lantern') c = anim(4, lantern);
  else if (a === 'skywin') c = anim(4, (ph, i) => skyWin(i));
  else if (a === 'geyser') c = anim(4, geyser);
  else if (a === 'mount') c = sheet([mount(+b || 1)]);
  else if (a === 'lily') c = anim(4, lily);
  else if (a === 'life') c = anim(7, (ph, i) => lifeTree(b, i, s === 'big'));
  else if (a === 'lurk') c = anim(4, lurk);
  else if (a === 'lamp') c = anim(4, lamp);
  else if (a === 'forge') c = anim(4, forge);
  else if (PROP[a]) c = sheet([PROP[a]()]);
  else if (a === 'gem') c = sheet([GEM[b]()]);
  else if (a === 'sprout') c = anim(4, sprout);
  else if (a === 'bush') c = sheet([bush(+b || 1)]);
  else if (a === 'rock') c = sheet([rock(+b || 1)]);
  else if (a === 'fruit') c = sheet([paint(12, 13, [E(6, 7.4, 4.4, 4.2, R.red), C(6, 4, 7, 1.6, 0.7, 0.6, R.bark), E(8.6, 2.4, 2, 1, R.leaf, { rot: -0.4 })])]);
  else if (a === 'cloud') c = sheet([cloud(+b || 1)]);
  if (!c) { console.error('沒有這張圖：' + name); return art('rock:1'); }
  return cache[name] = c;
}
