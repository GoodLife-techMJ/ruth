// 路得記第一章：四幕。摩押地 → 回娘家去吧 → 你往哪裡去 → 空空地回來
import { Actor, P2, bg, field, later, look, play, presence, refs, setMood, sunTo, tally, toMarker, tweenEnv, valley, wind } from './kit.js';
import { walkTo, weep } from './troupe.js';
import { SKY } from './skies.js';
import { LANE, arrive, changeScene, close, setOut, standBy, tell, walkAndListen } from './narrate.js';
import { glimpse, pictureHeight, pictureRow } from './visions.js';
import { cast, holding, recast, sparkle } from './actors.js';
import { home, village } from './town.js';
import { mapOfCanaan } from './landmap.js';
import { barleyLand, dot, goAhead, harvesters, lights, loadedDonkey, starLine } from './homeland.js';
import { lampOn } from './house.js';

async function toMoab() {
  // 伯利恆：麥田枯了，一家人離開
  const land = barleyLand({ ...SKY.dust }, { look: 'dry', thin: 0.5, size: 0.84, mood: 'dust', town: 15, sun: null }), father = cast('以利米勒', 11.4, { speed: 1.5 }), family = [father, cast('拿俄米', 10, { speed: 1.5, z: -0.9 }), cast('瑪倫', 8.6, { speed: 1.5, z: -1.3, scale: 0.8 }), cast('基連', 7.5, { speed: 1.5, scale: 0.76 })], donkey = loadedDonkey(5.6, -0.7, { speed: 1.5 }); holding(father, 'staff', { dx: 0.5, dy: 0.05, scale: 0.8 });
  await arrive(10, '走到伯利恆的麥田旁');
  await tell(1, 1, { '國中遭遇饑荒': () => { wind(40); bg(land.gust(4)); play('wind'); family.forEach(person => person.face('glum')); }, '帶著妻子': () => { family.forEach(person => person.face('side')); play('step'); }, '往摩押地去': () => { [...family].forEach((person, index) => bg(walkTo(person, 30 - index, person.p.z))); bg(donkey.go(26, donkey.p.z)); play('low'); } }, { endHold: 1.6 }); await close(1);
  // 摩押：在那裡住下來
  const away = await changeScene(() => { village({ ...SKY.gold, place: 'moabhighland' }, { start: 0, houses: 6, well: null, mood: 'rest' }); const people = [cast('以利米勒', 1.4, { speed: 2 }), cast('拿俄米', 0, { speed: 2, z: -0.8 }), cast('瑪倫', -1.4, { speed: 2, scale: 0.86 }), cast('基連', -2.6, { speed: 2, scale: 0.82, z: -0.8 })]; return { people, donkey: loadedDonkey(-4.4, -0.7, { speed: 2 }) }; }, { dark: 0.1 }); standBy(10); away.people.forEach((person, index) => bg(walkTo(person, 13 - index * 2.1, person.p.z))); bg(away.donkey.go(P2() ? 2.4 : 3.6, -0.7));
  await tell(2, 2, { '名叫以利米勒': () => away.people[0].named(3), '名叫拿俄米': () => away.people[1].named(3), '名叫瑪倫': () => away.people[2].named(3), '名叫基連': () => away.people[3].named(3), '到了摩押地': () => { away.people.forEach(person => person.face('up')); play('chime'); }, '就住在那裡': 'flute' }, { endHold: 1 }); await close(1);
  // 家裡的燈，一盞一盞熄了
  const inside = await changeScene(() => { const { house } = home({ hemiI: 0.96 }, { centre: 10.4, family: false, mood: 'rest', door: 21, lamps: [] }), lamps = [7.6, 10.4, 13.2].map(x => lampOn(x)); const father = cast('以利米勒', 10.4, { z: -2.5, face: 'down' }), naomi = cast('拿俄米', 7.4, { z: -1.4 }), sons = [cast('瑪倫', 12.8, { z: -1.5, flip: true }), cast('基連', 14.1, { z: -1.1, flip: true })]; return { house, lamps, father, naomi, sons, wives: [cast('俄珥巴', 14.1, { z: -0.4, flip: true, hidden: true }), cast('路得', 8.8, { z: -0.4, hidden: true })] }; }, { dark: 0.1 }); standBy(10.4);
  const { lit } = inside.house, dimTo = value => { const start = lit.k; bg(tweenEnv({ hemiI: 0.5 + value * 0.46 }, 2.4)); lit.k = start; later(0.4, () => { lit.k = value; }); };
  await tell(3, 5, {
    '以利米勒死了': () => { bg(inside.lamps[1].to(0, 1.6)); inside.father.leave(2.4); new Actor('staff', 10.4, -2.9, { scale: 0.8, sink: 0 }); play('low'); dimTo(0.76); inside.naomi.face('glum'); inside.sons.forEach(son => son.face('glum')); },
    '剩下婦人': 'wind', '娶了摩押女子': () => { inside.sons.forEach(son => son.face('side', true)); inside.naomi.face('side'); play('flute'); }, '名叫俄珥巴': () => { inside.wives[0].appear(1); inside.wives[0].named(3); }, '名叫路得': () => { inside.wives[1].appear(1); inside.wives[1].named(3.4); play('chime'); }, '約有十年': () => { bg(tally('住了', 0, 10, '年', 2.6)); later(1.6, () => recast(inside.naomi, '年老的拿俄米')); },
    '瑪倫和基連': () => { [0, 2].forEach((lamp, index) => later(index * 0.7, () => bg(inside.lamps[lamp].to(0, 1.6)))); inside.sons.forEach((son, index) => later(index * 0.7, () => son.leave(2.4))); play('low'); dimTo(0.4); }, '剩下拿俄米': () => { inside.naomi.face('glum'); inside.wives.forEach(wife => wife.face('glum')); play('wind'); }, '也沒有兒子': () => { inside.naomi.face('sit'); play('breath'); },
  }, { endHold: 3 }); await close();
}

async function goBackHome() {
  field({ ...SKY.dawn, place: 'moabhighland' }, { x0: -36, w: 130, hill: 0.9, n: 460, fl: 0.08, cr: 0, path: 0.5, sun: [0.14, 0.12] }); setMood('rest'); const women = [cast('年老的拿俄米', 5.4, { speed: 2.6 }), cast('路得', 4, { speed: 2.6, z: -0.8 }), cast('俄珥巴', 2.8, { speed: 2.6 })]; holding(women[0], 'staff', { dx: 0.5, dy: 0.05, scale: 0.72 }); holding(women[1], 'bundle', { dx: -0.4, dy: 0.5, scale: 0.6 }); holding(women[2], 'bundle', { dx: -0.4, dy: 0.5, scale: 0.6 });
  await setOut(-1.6); goAhead(women, 15.4); const high = pictureHeight();
  await walkAndListen([[11, '和她們一起起身', 6, 6, { '兩個兒婦': () => women.forEach(person => person.named(2.6)), '耶和華眷顧': () => { play('light'); bg(presence(12, -3, 0.3).to(0.8, 1.6)); }, '賜糧食': () => { [-1.4, 1.4].forEach((side, index) => later(index * 0.3, () => glimpse(index ? 'bread' : 'barleysheaf:1', 13 + side, high, { size: 2 }))); play('chime'); } }]]); await close(1);
  // 地圖：從摩押地往猶大地
  const map = await changeScene(() => mapOfCanaan([[35.84, 31.3], [35.83, 31.55], [35.82, 31.76], [35.66, 31.84], [35.52, 31.87], [35.36, 31.8], [35.2, 31.7]], { names: { 摩押地: [36.02, 31.3], 伯利恆: [35.22, 31.64] }, travellers: 3, kind: 'human:ruth:side:teal', reach: P2() ? 10.6 : 11, sky: { ...SKY.morning }, mood: 'rest' }), { dark: 0.1 }); bg(map.to(0.34, 9)); map.shine([[35.2, 31.7]], '#ffe2a0');
  await tell(7, 7, { '離開': 'step', '要回猶大地': 'chime' }, { endHold: 1.2 }); await close(1);
  // 岔路口的分別
  const parting = await changeScene(() => { field({ ...SKY.gold, place: 'moabhighland' }, { x0: -34, w: 116, hill: 1.2, n: 420, fl: 0.06, cr: 0, path: 0.6, sun: [0.15, 0.16] }); setMood('grief'); const naomi = cast('年老的拿俄米', 12, { flip: true, speed: 1.6 }); holding(naomi, 'staff', { dx: 0.5, dy: 0.05, scale: 0.72 }); const daughters = [cast('路得', 9.4, { z: -0.9, speed: 1.6 }), cast('俄珥巴', 7.8, { z: -1.2, speed: 1.6 })]; daughters.forEach(person => holding(person, 'bundle', { dx: -0.4, dy: 0.5, scale: 0.6 })); return { naomi, ruth: daughters[0], orpah: daughters[1] }; }, { dark: 0.1 }); standBy(10.2); const { naomi, ruth, orpah } = parting, both = [ruth, orpah], above = pictureHeight(), show = (names, options) => { const row = pictureRow(names, 10, above, { size: P2() ? 2.2 : 2.4, ...options }); row.show(); later(options?.stay ?? 4, () => row.hide()); return row; };
  await tell(8, 10, { '回娘家去吧': 'low', '恩待已死的人': () => { show(['human:elimelech:down:ochre', 'human:mahlon:down:sky', 'human:chilion:down:moss'], { colour: '#c8d4ff', spacing: 1.7 }); play('chime'); }, '得平安': () => { show(['house:1', 'house:4'], { size: 3, spacing: 3.6 }); play('harp'); }, '親嘴': () => { bg(walkTo(naomi, 10.6, naomi.p.z, true)); play('step'); }, '放聲而哭': () => { both.forEach(person => { person.face('glum'); weep(person, 5); }); play('breath'); }, '10:必與你一同': () => { both.forEach(person => person.face('side')); play('chime'); } }, { endHold: 0.8 });
  await tell(11, 13, { '回去吧！為何': 'low', '回去吧！我年紀': () => { bg(walkTo(naomi, 13.4)); play('step'); }, '不能再有丈夫': () => { naomi.face('glum'); play('breath'); }, '等著他們長大': () => { const row = pictureRow(['human:boy:down:sky', 'human:youth:down:sky', 'human:man:down:sky'], 10, above, { size: P2() ? 2.2 : 2.4, spacing: 1.8 }); row.forEach((shape, index) => { shape.shape.mesh.scale.multiplyScalar(0.62 + index * 0.19); later(index * 0.9, () => bg(shape.form(0.8))); }); later(5, () => row.hide()); play('wind'); }, '甚是愁苦': () => { naomi.face('up'); wind(24); }, '伸手攻擊我': () => { bg(tweenEnv({ ...SKY.dusk }, 5)); play('low'); } }, { endHold: 1 });
  await tell(14, 14, { '又放聲而哭': () => both.forEach(person => { person.face('glum'); weep(person, 5); }), '俄珥巴與婆婆': () => { naomi.face('side', true); bg(walkTo(naomi, 11.2, naomi.p.z, true)); bg(walkTo(orpah, 10.1, -0.5)); }, '親嘴而別': () => later(1, () => { orpah.sp = 1.3; bg(walkTo(orpah, -6, -1.2, true)); play('step'); }), '只是路得': () => { ruth.named(3); bg(walkTo(ruth, 10.5, -0.9)); }, '捨不得': () => { sparkle(ruth, '#ffd890', 16); play('chime'); } }, { endHold: 3 }); await close();
}

async function whereYouGo() {
  valley({ ...SKY.dusk, place: 'jordan' }, {}); setMood('rest'); const naomi = cast('年老的拿俄米', 10.6, { z: -1.4, face: 'up', speed: 1.7 }), ruth = cast('路得', 8.6, { z: -1.2, speed: 1.7 }); holding(naomi, 'staff', { dx: 0.5, dy: 0.05, scale: 0.72 }); const group = lights(360), sky = presence(9.6, -2, 0.4); refs.sky.u.moonOn.value = 0;
  await arrive(9.6, '走到看得見約旦河的山崖上', { lane: 1.4, mark: 6.6 });
  await tell(15, 15, { '看哪': () => { naomi.face('side', true); play('breath'); }, '回她本國': 'wind', '你也跟著': () => { naomi.face('glum'); play('low'); } }, { endHold: 1 });
  // 路得的話畫在天上：金色的是拿俄米，淡藍的是路得。拿俄米走到哪裡，路得就跟到哪裡
  const HERS = '#ffd27a', MINE = '#a4dcff', shift = 4.9, spot = P2() ? { tent: [9.3, 11.9], town: [7.4, 14.6] } : { tent: [8.6, 4.5 + shift], town: [13.6, 4.3 + shift] };
  const outline = ([x, y], points, scale = 1) => points.map(([dx, dy]) => [x + dx * scale, y + dy * scale]), wander = (from, to, bend, aside) => Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [from[0] + (to[0] - from[0]) * t + aside[0], from[1] + (to[1] - from[1]) * t + Math.sin(t * Math.PI * 2) * bend + aside[1]]; });
  const toTent = P2() ? [[6.4, 10], [8.4, 11.7]] : [[2.4, 4.3 + shift], [7.2, 4.7 + shift]], toTown = P2() ? [[11, 12.3], [9.6, 14.3]] : [[10.1, 4.7 + shift], [13.2, 4.6 + shift]], beside = P2() ? [0.36, -0.36] : [0, -0.5];
  const TENT = [[-1.3, 0], [0, 1.7], [1.3, 0], [-1.3, 0]], TOWN_LEFT = [[0, 0], [0, 1], [0.8, 1], [0.8, 1.6], [1.5, 1.6], [1.5, 1], [2.1, 1], [2.1, 2.1], [2.5, 2.1]], TOWN_RIGHT = [[5, 0], [5, 0.9], [4.3, 0.9], [4.3, 1.5], [3.5, 1.5], [3.5, 1], [2.9, 1], [2.9, 2.1], [2.5, 2.1]], GATE = [[2.1, 0], [2.1, 0.6], [2.5, 0.85], [2.9, 0.6], [2.9, 0]];
  bg(tweenEnv({ ...SKY.night, stars: 0.5, hemiI: 0.98, keyI: 1.1 }, 22));
  await tell(16, 17, {
    '不要催我': () => { ruth.face('side'); ruth.named(3); setMood('light'); }, '你往哪裡去': () => { starLine(group, wander(...toTent, 0.16, [0, 0]), { colour: HERS }); play('star'); }, '我也往那裡去': () => { starLine(group, wander(...toTent, 0.16, beside), { colour: MINE }); play('chime'); },
    '你在哪裡住宿': () => { starLine(group, outline(spot.tent, TENT), { colour: HERS, seconds: 1.1 }); dot(group, spot.tent[0] - 0.32, spot.tent[1] + 0.42, -3, { colour: HERS, size: 0.3, delay: 1.1 }); play('pop'); }, '我也在那裡住宿': () => { dot(group, spot.tent[0] + 0.32, spot.tent[1] + 0.42, -3, { colour: MINE, size: 0.3 }); play('chime'); },
    '你的國就是': () => { starLine(group, wander(...toTown, 0.1, [0, 0]), { colour: HERS, seconds: 0.8 }); starLine(group, wander(...toTown, 0.1, beside), { colour: MINE, seconds: 0.8 }); starLine(group, outline(spot.town, TOWN_LEFT), { colour: HERS, delay: 0.8 }); starLine(group, outline(spot.town, TOWN_RIGHT), { colour: MINE, delay: 0.8 }); starLine(group, outline(spot.town, GATE), { colour: '#fff2d0', delay: 1.8, seconds: 0.6 }); play('harp'); }, '就是我的　神': () => { play('light'); bg(sky.to(1.5, 1.2).then(() => sky.to(0.8, 2))); naomi.face('side', true); },
    '你在哪裡死': () => { bg(tweenEnv({ stars: 1.2 }, 5)); bg(sky.to(0.4, 3)); play('low'); }, '也葬在那裡': 'wind', '使你我相離': () => { bg(walkTo(ruth, 9.7, -1.3)); [naomi, ruth].forEach(person => sparkle(person, '#ffe6b0', 24)); play('star'); }, '願耶和華': () => { bg(sky.to(0.9, 2)); play('rise'); },
  }, { endHold: 1.6 });
  await tell(18, 18, { '定意': () => { naomi.face('side', true); play('chime'); }, '不再勸她': () => { naomi.face('side'); ruth.face('side'); later(0.8, () => { bg(walkTo(naomi, 26, -1.4)); bg(walkTo(ruth, 24.9, -1.2)); play('step'); }); } }, { endHold: 3 }); await close();
}

async function emptyHanded() {
  village({ ...SKY.gold, place: 'ephrath' }, { start: 0, houses: 7, well: 15 }); setMood('city'); const naomi = cast('年老的拿俄米', 3.6, { speed: 2.4 }), ruth = cast('路得', 2.3, { z: -0.8, speed: 2.4 }); holding(naomi, 'staff', { dx: 0.5, dy: 0.05, scale: 0.72 }); holding(ruth, 'bundle', { dx: -0.4, dy: 0.5, scale: 0.6 });
  const women = [['鄰舍的婦人', 12.2], ['婦人', 13.4], ['鄰舍的婦人', 14.7, 'moss'], ['婦人', 16, 'ochre'], ['婦人', 17.2, 'sky']].map(([name, x, garb], index) => cast(name, x, { z: -1.1 - (index % 2) * 0.6, face: index % 2 ? 'down' : 'side', garb, flip: index % 2 === 0 }));
  await setOut(-2.4); goAhead([naomi, ruth], 9.4, { gap: 5 }); await toMarker(6, LANE, '和她們走進伯利恆'); look(11, [6.1, 10, 8.2], { turn: 'side', up: [3.5, 2.9] }); naomi.stay(); ruth.stay(); bg(walkTo(naomi, 9.4)); bg(walkTo(ruth, 8.1, -0.8)); const high = pictureHeight() + (P2() ? 0 : 0.6);
  await tell(19, 19, { '來到伯利恆': 'step', '都驚訝': () => { women.forEach((person, index) => later(index * 0.12, () => person.face('side', true))); play('drum'); }, '這是拿俄米嗎': () => { women.slice(0, 2).forEach((person, index) => bg(walkTo(person, 11 + index * 1.2, person.p.z, true))); play('chime'); } }, { endHold: 0.8 });
  await tell(20, 21, { '不要叫我拿俄米': () => naomi.face('side'), '甜的意思': () => { glimpse('honeycomb', 9.6, high, { size: 2.7, seconds: 2.6 }); play('harp'); }, '瑪拉': () => { naomi.face('glum'); play('low'); }, '苦的意思': () => glimpse('hyssop', 12.2, high, { size: 2.7, seconds: 3 }), '受了大苦': 'wind', '滿滿地出去': () => { glimpse('carrybasket:full', 9.6, high, { size: 2.7, seconds: 3 }); play('chime'); }, '空空地回來': () => { glimpse('carrybasket:empty', 12.2, high, { size: 2.7, seconds: 3.4 }); wind(20); play('wind'); }, '全能者使我受苦': () => { naomi.face('glum'); women.forEach(person => person.face('glum')); }, '你們為何': () => { ruth.face('side'); play('breath'); } }, { endHold: 1.6 }); await close(1.2);
  // 那時正是動手割大麥的時候
  const land = await changeScene(() => { const barley = barleyLand({ ...SKY.dawn, top: '#4c6cb0', bot: '#ffd89c' }, { town: 17, mood: 'light' }), team = harvesters(P2() ? 4 : 6, P2() ? 5.6 : 2.6, { spacing: P2() ? 1.7 : 1.9 }); team.stop('side'); return { barley, team, naomi: cast('年老的拿俄米', 13.4, { z: -1.2, face: 'up' }), ruth: cast('路得', 12, { z: -1, face: 'up' }) }; }, { dark: 0.4 }); standBy(10.4);
  await tell(22, 22, { '拿俄米和她兒婦': () => land.naomi.named(2.6), '摩押女子路得': () => land.ruth.named(3), '到伯利恆': () => { bg(tweenEnv({ ...SKY.harvest }, 6)); bg(sunTo(0.13, P2() ? 0.2 : 0.15, 5)); bg(land.barley.gust(5)); play('wind'); }, '正是動手': () => { land.team.start(); bg(land.barley.reap(8.6, 7)); play('light'); }, '割大麥': () => { land.ruth.face('side', true); play('bird'); } }, { endHold: 4 }); await close(1.8);
}

export const SCENES = [toMoab, goBackHome, whereYouGo, emptyHanded];
