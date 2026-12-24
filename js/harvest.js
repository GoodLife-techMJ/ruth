// 路得記的器物：大麥捆、麥堆、簸箕、簸穀的叉子、遮蔽的翅膀和衣襟、田間的棚子……一個名字畫一張像素圖
import { C, E, P, PLUG, X, newCanvas, paint, rng } from './art.js';

const flat = { noInk: 1 }, STALK = ['#6c5a1c', '#9c8630', '#c8ac48', '#ecd480'], GRAIN = ['#8c6018', '#c48c28', '#e8b848', '#fde28c'], AWN = '#ffe9a0', HUSK = ['#a88848', '#ccb06c', '#ecd8a0', '#fff6d4'];
const BASKET = ['#4a3018', '#7c5428', '#ac7c40', '#d8ac68'], WOOD = ['#3c2418', '#64402a', '#906440', '#bc9060'], CLAY = ['#5c2a1c', '#8c4428', '#b8683c', '#dc9860'], DARK = ['#241610', '#38241a', '#4c3224'], WATER = ['#1c4c74', '#2f7ca4', '#62b4cc', '#c4ecf0'];
const LINEN = ['#8c8474', '#c0b8a0', '#e8e2cc', '#fffdf2'], CRIMSON = ['#5c1c24', '#8c3036', '#bc5048', '#e48c74'], LEAF = ['#28482a', '#426a34', '#689044', '#a4bc60'], FEATHER = ['#5c4434', '#8c6c50', '#c09c74', '#ecd4a8'], DOWN = ['#c89c40', '#e8c460', '#fce494', '#fff8d0'], STONE = ['#4c4844', '#746c62', '#a0968a', '#d0c6b6'], EARTH = ['#5c3c28', '#7c5638', '#9c7450', '#bc9870'];

// 一束大麥：下面紮緊，上面的穗和芒張開
function sheaf(centre, foot, height, { lean = 0, seed = 1, spread = 9 } = {}) {
  const random = rng(seed * 37), parts = [], waist = foot - height * 0.44, crown = foot - height;
  parts.push(P([[centre - 4.6, foot], [centre + 4.6, foot], [centre + lean * 0.4 + 3, waist], [centre + lean * 0.4 - 3, waist]], STALK, { bias: 0.02 }), P([[centre + lean * 0.4 - 3, waist + 1], [centre + lean * 0.4 + 3, waist + 1], [centre + lean + spread, crown + 9], [centre + lean - spread, crown + 9]], STALK, { bias: 0.1 }));
  for (let i = 0; i < 9; i++) { const across = (i / 8 - 0.5) * 2, x = centre + lean + across * spread, y = crown + 6 + Math.abs(across) * 4 + random() * 2; parts.push(C(x, y + 5, x + across * 2.6, y - 2, 2, 1.4, GRAIN, { bias: (i % 3 - 1) * 0.1, noInk: 1 })); }
  parts.push(P([[centre + lean * 0.4 - 4, waist - 1.6], [centre + lean * 0.4 + 4, waist - 1.6], [centre + lean * 0.4 + 4, waist + 1.8], [centre + lean * 0.4 - 4, waist + 1.8]], CRIMSON)); return parts;
}
function withAwns(canvas, seed, share = 0.5) { // 在穗的上緣加上長長的芒
  const pen = canvas.getContext('2d'), random = rng(seed * 13), data = pen.getImageData(0, 0, canvas.width, canvas.height).data, solid = (x, y) => y >= 0 && data[(y * canvas.width + x) * 4 + 3] > 0; pen.fillStyle = AWN;
  for (let x = 1; x < canvas.width - 1; x++) { let y = 0; while (y < canvas.height && !solid(x, y)) y++; if (y > canvas.height * 0.5 || random() > share) continue; const side = Math.sign(x - canvas.width / 2), long = 2 + Math.floor(random() * 4); for (let i = 1; i <= long; i++) pen.fillRect(x + (i > 2 ? side : 0), y - i, 1, 1); } return canvas;
}
// 一堆打好的麥子：上面有一粒一粒的光
function heap(width, height, seed) {
  const random = rng(seed * 71), canvas = paint(width, height, [P([[1, height], [width * 0.12, height * 0.66], [width * 0.3, height * 0.26], [width * 0.48, 2], [width * 0.6, 3], [width * 0.76, height * 0.34], [width * 0.9, height * 0.7], [width - 1, height]], GRAIN, { bias: 0.06 })]), pen = canvas.getContext('2d'), data = pen.getImageData(0, 0, width, height).data;
  for (let i = 0; i < width * height * 0.12; i++) { const x = Math.floor(random() * width), y = Math.floor(random() * height); if (!data[(y * width + x) * 4 + 3]) continue; pen.fillStyle = ['#fff0b0', '#fde28c', '#b07c20', '#d8a43c'][Math.floor(random() * 4)]; pen.fillRect(x, y, 1, 1); } return canvas;
}
// 母鳥張開翅膀，小鳥在底下；衣襟也是同樣的弧形
const WINGSPAN = 112;
function shelter(kind) {
  const middle = WINGSPAN / 2, cloth = kind === 'cloak', ramp = cloth ? LINEN : FEATHER, parts = [];
  for (const side of [-1, 1]) {
    const x = offset => middle + side * offset;
    if (cloth) {
      const top = [[3, 15], [9, 9], [24, 9], [40, 15], [54, 27]], hem = [[51, 49], [38, 53], [24, 55], [10, 56], [0, 56]]; parts.push(P([[0, 17], ...top, ...hem].map(([a, y]) => [x(a), y]), ramp, { bias: side < 0 ? 0.1 : 0 }));
      for (const [a, b] of [[6, 5], [13, 15], [21, 27], [30, 39], [40, 49]]) parts.push(C(x(a), 17 + a * 0.2, x(b), 52, 0.8, 1.1, ['#a89e88', '#c4baa2'], flat)); // 一道一道的皺褶
      for (const lift of [5, 10]) parts.push(C(x(0), 56 - lift, x(24), 55 - lift, 1.1, 1.1, lift === 5 ? ['#2c5470', '#4884a8', '#80b8d0'] : CRIMSON, flat), C(x(24), 55 - lift, x(51), 49 - lift, 1.1, 1.1, lift === 5 ? ['#2c5470', '#4884a8', '#80b8d0'] : CRIMSON, flat));
      parts.push(X(Array.from({ length: 17 }, (_, i) => [[Math.round(x(1 + i * 3)), 57 - Math.round(i * i * 0.026)], [Math.round(x(1 + i * 3)), 58 - Math.round(i * i * 0.026)]]).flat(), '#e8dcb8'), C(x(51), 50, x(52), 57, 1, 0.7, ['#2c5470', '#4884a8', '#80b8d0'], flat)); // 下襬的穗子，衣角的藍細帶子
    }
    else { parts.push(P([[x(4), 14], [x(24), 8], [x(44), 18], [x(54), 44], [x(48), 40], [x(46), 50], [x(39), 43], [x(36), 52], [x(29), 44], [x(25), 52], [x(19), 43], [x(14), 49], [x(8), 40], [x(2), 34]], ramp, { bias: side < 0 ? 0.08 : -0.02 })); for (let i = 0; i < 5; i++) parts.push(C(x(10 + i * 3), 18, x(16 + i * 8.4), 44 - i, 0.7, 0.7, [FEATHER[0], FEATHER[1]], flat)); parts.push(C(x(8), 14, x(24), 11, 2, 2, ['#c09c74', '#ecd4a8', '#fff0cc'], flat), C(x(24), 11, x(43), 20, 2, 1.8, ['#c09c74', '#ecd4a8', '#fff0cc'], flat)); }
  }
  if (cloth) parts.push(E(middle, 14, 7, 4, ['#8c6c50', '#a88a68', '#c4a684'], flat), C(middle - 8, 10, middle, 17, 1.4, 1.4, CRIMSON, flat), C(middle + 8, 10, middle, 17, 1.4, 1.4, CRIMSON, flat));
  else { parts.push(E(middle, 24, 9, 14, FEATHER, { bias: 0.12 }), E(middle, 27, 5.6, 9, LINEN, flat), E(middle, 8, 6, 5.6, FEATHER, { bias: 0.2 }), P([[middle - 1.6, 9], [middle + 1.6, 9], [middle, 13]], ['#c87c1c', '#f0a838', '#ffd070'], flat), X([[middle - 3, 7], [middle + 2, 7]], '#1c1418'));
    for (const [offset, y] of [[-17, 53], [-6, 56], [6, 56], [17, 53]]) parts.push(E(middle + offset, y, 4.6, 4.2, DOWN), E(middle + offset, y - 5, 3.2, 3, DOWN, { bias: 0.1 }), X([[Math.round(middle + offset - 1.6), Math.round(y - 5)], [Math.round(middle + offset + 1), Math.round(y - 5)]], '#2c1c14'), X([[Math.round(middle + offset), Math.round(y - 4)]], '#e08828')); }
  return paint(WINGSPAN, 62, parts);
}

Object.assign(PLUG, {
  barleysheaf: seed => withAwns(paint(30, 44, sheaf(15, 43, 34, { seed: +seed || 1, lean: +seed === 2 ? 2 : 0 })), +seed || 1),
  shock: () => withAwns(paint(58, 48, [...sheaf(14, 46, 33, { seed: 3, lean: 6 }), ...sheaf(44, 46, 33, { seed: 5, lean: -6 }), ...sheaf(29, 47, 38, { seed: 4 })]), 8), // 三捆靠在一起
  looseears: seed => { const random = rng((+seed || 1) * 19), parts = []; for (let i = 0; i < 4; i++) { const x = 4 + random() * 14, y = 5 + random() * 5, side = random() < 0.5 ? -1 : 1; parts.push(C(x + 6, y, x + 6 - side * 9, y + (random() - 0.5) * 3, 0.7, 0.7, STALK, flat), C(x + 6, y, x + 6 + side * 5, y - 1, 1.8, 1.2, GRAIN), X([[Math.round(x + 6 + side * 7), Math.round(y - 2)], [Math.round(x + 6 + side * 8), Math.round(y - 3)], [Math.round(x + 6 + side * 7), Math.round(y)]], AWN)); } return paint(30, 13, parts); },
  handful: () => withAwns(paint(20, 26, [...[6, 8, 10, 12, 14].map((x, i) => C(10, 25, x, 11 + (i % 2) * 2, 0.8, 0.8, STALK, flat)), ...[5, 8, 10.5, 13, 15.5].map((x, i) => C(x, 12 + (i % 2) * 2, x + (x - 10) * 0.3, 6 + (i % 2) * 2, 1.7, 1.2, GRAIN, flat)), C(8, 20, 12, 20, 1, 1, CRIMSON, flat)]), 6, 0.6), // 手裡的一把麥穗
  barleyheap: size => { const k = +size || 2; return heap([0, 34, 62, 104, 150][k], [0, 16, 28, 44, 58][k], k); },
  graintray: state => { const parts = [E(19, 12, 18, 7, BASKET), E(19, 9.6, 16, 5, DARK, flat)]; if (state !== 'empty') parts.push(E(19, 8.6, 14.4, 5.2, GRAIN, { bias: 0.1, noInk: 1 }), X([[10, 7], [14, 5], [18, 8], [22, 5], [26, 7], [16, 10], [24, 10], [12, 9]], '#fff0b0')); parts.push(X([[3, 13], [7, 15], [11, 16], [15, 17], [19, 17], [23, 17], [27, 16], [31, 15], [35, 13]], '#d8ac68')); return paint(38, 20, parts); },
  winnowfork: () => paint(20, 52, [C(10, 51, 10, 14, 1.2, 1.2, WOOD), C(4, 14, 16, 14, 1.2, 1.2, WOOD), ...[4, 8, 12, 16].map(x => C(x, 14, x + (x - 10) * 0.12, 2, 1, 0.7, WOOD))]),
  shawl: level => { const k = Math.max(0, Math.min(6, +level || 0)), parts = [P([[2, 24], [10, 18], [34, 15], [58, 18], [66, 24], [56, 29], [34, 31], [12, 29]], ['#2c4c5c', '#447488', '#6ca4b0', '#a8d4d4']), C(6, 24, 34, 28.6, 0.8, 0.8, ['#e8d8a8', '#fff4cc'], flat), C(34, 28.6, 62, 24, 0.8, 0.8, ['#e8d8a8', '#fff4cc'], flat)]; if (k) parts.push(P([[34 - 7 - k * 2.4, 25], [34 - 3 - k, 23 - k * 1.8], [34, 21 - k * 2.6], [34 + 3 + k, 23 - k * 1.8], [34 + 7 + k * 2.4, 25], [34, 27]], GRAIN, { bias: 0.08 }), X(Array.from({ length: k * 3 }, (_, i) => [Math.round(34 + (i * 7 % (6 + k * 3)) - 3 - k), Math.round(23 - (i * 5 % (k * 2 + 1)))]), '#fff0b0')); return paint(68, 33, parts); }, // 攤開的外衣，倒進幾簸箕大麥
  shawlbag: () => paint(26, 24, [E(13, 14.6, 11.4, 9, ['#2c4c5c', '#447488', '#6ca4b0', '#a8d4d4']), P([[9, 7], [17, 7], [20, 1], [13, 4], [6, 1]], ['#447488', '#6ca4b0', '#a8d4d4'], { bias: 0.06 }), C(9, 7, 17, 7, 1.1, 1.1, ['#c8a858', '#f0d890'], flat), X([[6, 13], [9, 19], [14, 21], [19, 17], [20, 12]], '#a8d4d4')]),
  shelterwings: () => shelter('bird'), wingcloak: () => shelter('cloak'),
  waterjars: () => paint(58, 38, [...[[12, 1], [30, 1.12], [47, 0.94]].flatMap(([x, s], i) => [E(x, 25 - (s - 1) * 6, 9.6 * s, 11.6 * s, CLAY, { bias: i % 2 ? 0.06 : -0.02 }), P([[x - 4, 9], [x + 4, 9], [x + 5, 15], [x - 5, 15]], CLAY), E(x, 9, 5, 2, CLAY, { bias: 0.1 }), E(x, 9, 3.4, 1.2, WATER, flat), X([[x - 6, 24], [x - 3, 23], [x, 24], [x + 3, 23], [x + 6, 24]], '#f0c890')]), C(52, 6, 47, 10, 0.9, 0.9, WOOD)]),
  fieldhut: () => { const random = rng(23), parts = [P([[12, 30], [100, 30], [100, 88], [12, 88]], ['#2c2018', '#40301f', '#54402a'], { bias: -0.1 }), ...[12, 41, 71, 100].map(x => C(x, 89, x, 26, 2, 1.8, WOOD)), P([[13, 36], [40, 36], [40, 86], [13, 86]], ['#7c6434', '#a88c4c', '#ccb070', '#ecd8a0'], { bias: 0.02 })]; for (let i = 0; i < 9; i++) parts.push(C(14, 40 + i * 5.2, 39, 40 + i * 5.2, 0.7, 0.7, ['#7c6434', '#8c7440'], flat)); parts.push(P([[2, 32], [14, 14], [98, 14], [110, 32]], ['#5c5a28', '#80803c', '#a8a454', '#d0c880'])); for (let i = 0; i < 46; i++) { const x = 6 + random() * 100, y = 14 + random() * 18; parts.push(C(x, y, x + (random() - 0.5) * 12, y + 4 + random() * 7, 1.1, 0.7, random() < 0.4 ? LEAF : ['#6c6a2c', '#94903c', '#c4b85c', '#ece090'], flat)); } return paint(112, 90, parts); },
  mealmat: () => paint(74, 22, [P([[2, 20], [10, 9], [64, 9], [72, 20]], CRIMSON, { bias: 0.04 }), C(9, 12, 65, 12, 0.7, 0.7, ['#e8c878', '#fff0b0'], flat), C(5, 18, 69, 18, 0.7, 0.7, ['#e8c878', '#fff0b0'], flat), E(20, 11, 7, 4, ['#8a5a28', '#c08a44', '#e8bc74', '#fae0a8']), E(27, 13.4, 6, 3.4, ['#8a5a28', '#c08a44', '#e8bc74', '#fae0a8'], { bias: 0.06 }), P([[37, 9], [47, 9], [45, 16], [39, 16]], CLAY), E(42, 9, 5, 1.8, ['#4c1424', '#7c2438', '#a8404c'], flat), E(57, 11.6, 7, 3.8, GRAIN), X([[53, 10], [56, 9], [59, 10], [61, 12], [55, 12]], '#7c4c14')]), // 餅、醋、烘了的穗子
  carrybasket: state => { const parts = [P([[4, 12], [32, 12], [28, 27], [8, 27]], BASKET), E(18, 12, 14.4, 4.4, BASKET, { bias: 0.08 }), E(18, 12, 12, 3, DARK, flat), ...[15, 19, 23].map(y => C(6, y, 30, y, 0.7, 0.7, [BASKET[0], BASKET[1]], flat))]; if (state === 'full') parts.push(E(12, 9, 5.6, 4.4, ['#8a5a28', '#c08a44', '#e8bc74', '#fae0a8']), E(22, 8, 6, 4.6, GRAIN), E(17, 6, 4, 3.6, ['#6c1c34', '#a03450', '#d86878', '#f8a8a4']), E(27, 11, 3.4, 3, ['#4c2464', '#7c4498', '#a878c8']), E(8, 11, 3, 2.6, LEAF)); return paint(36, 29, parts); },
  landplot: () => { // 從地裡切下來的一塊田：上面一畦一畦的麥子和一棵樹，下面露出泥土，四角立著地界
    const random = rng(41), top = [[20, 24], [84, 24], [101, 50], [3, 50]], under = [[3, 49], [101, 49], [96, 60], [84, 65], [74, 62], [60, 71], [47, 66], [33, 71], [21, 63], [9, 60]], parts = [P(under, ['#3c2418', '#5c3a24', '#7c5434', '#9c7048'], { bias: -0.04 }), P(top, EARTH, { bias: 0.04 })];
    for (const [x, y, r] of [[18, 57, 2.4], [40, 60, 3], [63, 62, 2.6], [84, 57, 2.8]]) parts.push(E(x, y, r * 1.3, r, STONE, flat));
    for (let row = 0; row < 4; row++) { const y = 29 + row * 6.4, k = (y - 24) / 26, left = 20 - 17 * k + 5, right = 84 + 17 * k - 5; parts.push(C(left, y + 1.6, right, y + 1.6, 0.9, 0.9, [EARTH[0], EARTH[1]], flat)); for (let x = left + 1; x < right; x += 3.4) { if (row < 2 && x > 62 - row * 2) continue; const lean = (random() - 0.5) * 1.6, tall = 7 + random() * 2; parts.push(C(x, y + 1, x + lean, y - tall * 0.5, 0.7, 0.7, STALK, flat), C(x + lean, y - tall * 0.42, x + lean * 1.6, y - tall, 1.5, 0.9, GRAIN, flat)); } }
    parts.push(C(74, 33, 74, 22, 1.8, 1.3, WOOD), E(74, 14, 9.6, 8, LEAF), E(68, 17, 5.4, 4.6, LEAF, { bias: 0.06 }), E(80, 18, 5.6, 4.4, LEAF, { bias: -0.05 }));
    for (const [x, y] of [[20, 25], [85, 25], [4, 50], [100, 50]]) parts.push(E(x, y - 2, 3.2, 4.6, STONE)); return paint(104, 74, parts);
  },
  sandal: () => paint(44, 28, [ // 一隻脫下來的涼鞋：厚鞋底，腳背兩條皮帶，後跟一圈繫帶
    P([[3, 19], [8, 14], [20, 13], [32, 11], [41, 14], [42, 19], [36, 23], [22, 23], [9, 25], [3, 23]], ['#3c2014', '#643820', '#8c5430', '#b47c48']), P([[5, 18], [9, 15], [21, 14], [32, 12.6], [39, 15], [39, 18], [33, 20], [21, 20], [9, 22], [5, 21]], ['#a87844', '#cc9c60', '#ecc88c', '#fce8b8'], flat),
    C(8, 19, 14, 9, 1.9, 1.9, ['#4c2818', '#7c4426', '#a8643a', '#d09058']), C(14, 9, 21, 19, 1.9, 1.9, ['#4c2818', '#7c4426', '#a8643a', '#d09058']), C(27, 19, 31, 8, 1.7, 1.5, ['#4c2818', '#7c4426', '#a8643a', '#d09058']), C(31, 8, 39, 9, 1.5, 1.5, ['#4c2818', '#7c4426', '#a8643a', '#d09058']), C(39, 9, 40, 16, 1.5, 1.6, ['#4c2818', '#7c4426', '#a8643a', '#d09058']), C(14, 9, 31, 8, 0.9, 0.9, ['#7c4426', '#a8643a'], flat), C(31, 8, 28, 2, 0.8, 0.7, ['#7c4426', '#a8643a'], flat), C(31, 8, 35, 2, 0.8, 0.7, ['#7c4426', '#a8643a'], flat),
  ]),
  thoughtcloud: () => paint(128, 82, [[24, 46, 21, 17], [46, 30, 24, 21], [76, 26, 26, 21], [102, 42, 22, 19], [88, 56, 26, 18], [44, 58, 28, 17], [64, 44, 40, 26]].map(([x, y, w, h]) => E(x, y, w, h, ['#cfd6dc', '#e8ebea', '#f8f6ee', '#fffef8'], { noInk: 1, bias: 0.12 }))), // 圖畫後面墊一朵雲，才不會跟城牆混在一起
  sleepmat: () => paint(48, 12, [P([[1, 9], [5, 3], [43, 3], [47, 9]], ['#7c6434', '#a88c4c', '#ccb070', '#ecd8a0']), C(4, 6, 44, 6, 0.7, 0.7, CRIMSON, flat)]),
  coverlet: () => paint(34, 15, [P([[1, 13], [4, 5], [16, 2], [29, 4], [33, 13]], ['#4c3a5c', '#6c547c', '#94789c', '#c0a4c0'], { bias: 0.04 }), C(4, 10, 30, 10, 0.8, 0.8, ['#e8c878', '#fff0b0'], flat)]), // 腳上的被
  roundlamp: state => paint(16, 14, [P([[2, 8], [12, 8], [15, 6], [13, 12], [4, 12]], CLAY), ...(state === 'out' ? [X([[14, 4], [14, 3]], '#6c6460')] : [E(14, 3.4, 1.8, 3, ['#e08328', '#ffc44d', '#fff0a8'], flat)])]),
});
