// 路得記第二章：五幕。恰巧到了 → 那是誰家的女子 → 翅膀下 → 留在地下 → 至近的親屬
import { Actor, P2, R, S, bg, enter, figure, fly, later, look, me, onUpdate, people, play, presence, release, setMood, tally, tweenEnv, until } from './kit.js';
import { walkTo } from './troupe.js';
import { SKY } from './skies.js';
import { LANE, arrive, changeScene, close, standBy, tell } from './narrate.js';
import { glimpse, picture, pictureHeight, pictureRow } from './visions.js';
import { cast, holding, nod, sparkle } from './actors.js';
import { home, village } from './town.js';
import { highlight, reachEach } from './deeds.js';
import { barleyLand, harvesters } from './homeland.js';

const looseEars = spots => spots.map(([x, z], index) => new Actor(`looseears:${1 + index % 3}`, x, z, { scale: 0.9, shadow: false }));
// 收割過的田：前面一段是麥茬，立著一捆一捆的大麥
const sheavesAt = positions => positions.map(([x, z = -1.7, kind], index) => new Actor(kind || `barleysheaf:${1 + index % 2}`, x, z, { scale: 0.92 }));

async function byChance() {
  // 清早，城裡的一戶人家
  const street = village({ ...SKY.dawn, place: 'ephrath' }, { start: 0, houses: 6, well: 16 }); setMood('rest'); const naomi = cast('年老的拿俄米', 11.6, { z: -1.6, flip: true }), ruth = cast('路得', 9.6, { z: -1.2, speed: 2.6 }); street.light(0.1); await arrive(10, '清早，走到拿俄米的家門口');
  const high = pictureHeight();
  await tell(1, 2, { '有一個人': () => { const shape = picture('human:boaz:down:clay', 7.6, high, { size: 2.6 }), field = picture('landplot', 10.8, high, { size: 3.4 }); bg(shape.form(1)); later(1, () => bg(field.form(1))); later(6, () => { bg(shape.fade(1)); bg(field.fade(1)); }); play('harp'); }, '路得對拿俄米說': () => { ruth.named(2.8); play('chime'); }, '容我往田間去': () => { ruth.face('down'); bg(tweenEnv({ ...SKY.morning }, 6)); }, '拾取麥穗': () => { const ear = glimpse('handful', 9.6, high, { size: 2 }); return void ear; }, '你只管去': () => { naomi.named(2.4); bg(walkTo(ruth, 26, -1)); play('step'); } }, { endHold: 1.2 }); await close(1);
  // 田間：跟在收割的人身後
  const land = await changeScene(() => { const barley = barleyLand({ ...SKY.morning }, { town: -8, reaped: 13 }), team = harvesters(P2() ? 4 : 5, 14.6, { spacing: 1.7 }), ruth = cast('路得', 3.4, { speed: 2.4 }), ears = looseEars([[4.2, 1.2], [6.2, 2.6], [8, 1], [9.8, 2.4], [11.6, 1.3], [13.2, 2.5]]); sheavesAt([[0.6], [5.4, -1.9], [9.4, -1.8, 'shock']]); return { barley, team, ruth, ears }; }, { dark: 0.1 });
  enter(1.4, LANE, -4, 24); look(6.4, [6.1, 10, 8.2], { turn: 'side', up: [3.5, 2.9], d: 0.1 }); release(); const basket = holding(land.ruth, 'handful', { dx: 0.36, dy: 0.5, scale: 0.6 }); let told = false;
  bg(land.barley.reap(30, 60)); land.team.onward(3); onUpdate(() => { if (!land.ruth.to && me.p.x > land.ruth.p.x + 0.4) { land.ruth.rest = ['side', false]; land.ruth.to = { x: Math.min(me.p.x + 1.6, 13), z: -0.4 }; } });
  bg(tell(3, 3, { '來到田間': () => land.ruth.named(2.6), '身後拾取': 'bird', '她恰巧': () => { bg(land.barley.gust(5)); play('wind'); }, '波阿斯': 'chime' }, { endHold: 1 }).then(() => { told = true; }));
  await reachEach(land.ears, '和路得一起拾取麥穗', ear => { sparkle(ear, '#ffe9a0', 10, 0.4); bg(fly(ear, () => [land.ruth.p.x + 0.3, land.ruth.p.y + 1, land.ruth.p.z], 0.6).then(() => { ear.remove(); basket.mesh.scale.multiplyScalar(1.06); })); }); await until(() => told); await close();
}

async function whoseYoungWoman() {
  const barley = barleyLand({ ...SKY.noon }, { town: 24, reaped: 9 }), team = harvesters(P2() ? 4 : 6, P2() ? 7.4 : 6.6, { spacing: P2() ? 1.5 : 1.9 }), overseer = cast('監管收割的僕人', 8.4, { z: -0.7, speed: 2.4 }), ruth = cast('路得', 3.2, { z: -1.8, face: 'bow' }), boaz = cast('波阿斯', 24, { flip: true, speed: 2.6, z: -0.6 }); holding(boaz, 'staff', { dx: 0.5, dy: 0.05, scale: 0.8 }); sheavesAt([[1], [4.6, -2.6], [6, -2.4]]); bg(barley.reap(13, 40));
  let wait = 0; onUpdate(dt => { wait -= dt; if (wait < 0 && !ruth.halted) { ruth.face(ruth.d === 'bow' ? 'side' : 'bow'); wait = 1.6 + R(); } });
  await arrive(9.6, '走進收割的田裡');
  await tell(4, 4, { '從伯利恆來': () => { bg(walkTo(boaz, 11.6, -0.6, true)); play('step'); }, '對收割的人說': () => { boaz.named(3); team.stop('side'); }, '與你們同在': () => { play('light'); bg(presence(10, -3, 0.3).to(0.9, 1.4)); }, '他們回答說': () => { team.stop('down'); }, '賜福與你': () => { team.forEach((worker, index) => later(index * 0.08, () => worker.face('pray'))); play('harp'); later(2.6, () => { team.stop('side'); team.start(); }); } }, { endHold: 0.8 });
  await tell(5, 7, { '監管收割的僕人說：': () => { overseer.named(2.6); bg(walkTo(overseer, 9.8, -0.6)); }, '那是誰家的女子': () => { boaz.face('side', true); highlight(ruth, 5); play('chime'); }, '是那摩押女子': () => { overseer.face('side', true); ruth.halted = true; ruth.face('side'); ruth.named(3); }, '從摩押地回來': 'wind', '拾取打捆': () => { ruth.halted = false; play('bird'); }, '從早晨': () => { bg(tweenEnv({ ...SKY.harvest }, 5)); }, '在屋子裡': 'breath' }, { endHold: 2 }); await close();
}

async function underTheWings() {
  const barley = barleyLand({ ...SKY.gold }, { town: 26, reaped: 15, mood: 'rest' }); new Actor('fieldhut', 15.4, -3.4, { scale: 1.04 }); new Actor('waterjars', 13.2, -1.8, { scale: 0.9 }); sheavesAt([[1.6], [5.4, -2.4, 'shock']]); const boaz = cast('波阿斯', 11.4, { flip: true }), ruth = cast('路得', 8.6, { speed: 1.8 }), maids = people([['maid', 3.4, -1.6, 'rose'], ['maid', 4.6, -2, 'sun']], { sp: 1.4 }); maids.forEach((maid, index) => maid.face('side', index === 1)); bg(barley.reap(18, 60));
  await arrive(10, '走到波阿斯和路得那裡'); const high = pictureHeight();
  await tell(8, 9, { '波阿斯對路得說': () => { boaz.named(2.6); ruth.named(2.6); }, '不要往別人': 'low', '與我使女們': () => { maids.forEach(maid => maid.face('down')); play('chime'); }, '不可欺負你': 'drum', '到器皿那裡': () => { play('splash'); sparkle({ x: 13.2, y: 1, z: -1.6 }, '#a8e4f0', 22, 0.8); } }, { endHold: 0.7 });
  await tell(10, 11, { '俯伏在地': () => { ruth.face('bow'); play('breath'); }, '外邦人': 'wind', '波阿斯回答說': () => { ruth.face('side'); }, '丈夫死後': () => { glimpse('roundlamp:out', 8, high, { size: 1.6, seconds: 2.4 }); play('low'); }, '向婆婆所行的': () => { const row = pictureRow(['human:naomiold:side:plum', 'human:ruth:side:teal'], 10, high, { size: 2.4, spacing: 1.5 }); row.show(); later(3.4, () => row.hide()); play('chime'); }, '到素不認識': () => { glimpse('citywall:gate', 10, high + 0.3, { size: 4, seconds: 3 }); } }, { endHold: 0.8 });
  const light = presence(10, -2.6, 0.4), wings = figure('shelterwings', 10, P2() ? 5.6 : 4.3, -3.2, { k: P2() ? 1.16 : 1.3, color: '#ffe8b8' });
  await tell(12, 13, { '賞賜你': 'chime', '翅膀下': () => { bg(wings.form(1.8)); bg(light.to(1, 1.8)); play('light'); ruth.face('up'); boaz.face('up'); }, '滿得他的': 'harp', '13:路得說': () => { ruth.face('side'); boaz.face('side', true); }, '一個使女': () => { ruth.face('down'); bg(light.to(0.5, 3)); }, '安慰我的心': () => { sparkle(ruth, '#ffe2a0', 26); play('flute'); } }, { endHold: 3 }); bg(wings.fade(1.4)); await close();
}

async function leaveSomeBehind() {
  // 吃飯的時候
  const barley = barleyLand({ ...SKY.noon }, { town: 26, reaped: 20, mood: 'land' }); barley.uniforms.uBreeze.value = 0.8; new Actor('fieldhut', 14.6, -3.6, { scale: 1.1 }); new Actor('mealmat', 10, -0.7, { scale: 0.9, shadow: false }); const boaz = cast('波阿斯', 11.9, { face: 'sit', z: -1.4 }), ruth = cast('路得', 4.4, { speed: 2 }), eaters = people([['reaper', 8.2, -1.8, 'ochre'], ['servant', 9.6, -2, 'ash'], ['maid', 13.2, -1.8, 'rose'], ['youth', 10.8, -2.2, 'moss']], { sp: 1.8 }); eaters.forEach(person => person.face('sit')); sheavesAt([[2.4], [0.4, -2.2]]);
  await arrive(10, '走到吃飯的地方', { mark: 5 });
  await tell(14, 14, { '到了吃飯': 'bird', '到這裡來吃餅': () => { boaz.named(2.4); bg(walkTo(ruth, 7.4, -1).then(() => ruth.face('sit'))); play('step'); }, '蘸在醋裡': 'pop', '烘了的穗子': () => { const grain = holding(eaters[0], 'handful', { dx: -0.4, dy: 0.5, scale: 0.6 }); later(1, () => { grain.off(); bg(fly(grain, () => [7.5, 1.6, -0.8], 0.8, 0.8)); play('chime'); }); }, '她吃飽了': () => { ruth.face('sit'); play('flute'); }, '餘剩的': () => { const rest = new Actor('bundle', 6.5, -0.5, { scale: 0.5, birth: 0.001 }); bg(rest.birth(0.8)); play('pop'); } }, { endHold: 0.8 }); await close(1);
  // 從捆裡抽出些來：旅人和僕人一起做這件事
  const afternoon = await changeScene(() => { const barley = barleyLand({ ...SKY.gold }, { town: 28, reaped: 24, mood: 'eden' }), boaz = cast('波阿斯', 1.2, { z: -1.4 }), servants = people([['servant', 3, -1.5, 'ash'], ['reaper', 4.2, -1.7, 'ochre']], { sp: 2 }), ruth = cast('路得', -1.6, { z: -0.6, speed: 2.2 }), sheaves = sheavesAt([[7, 0.4], [9.6, 0.2], [12.2, 0.5], [14.8, 0.2], [17.4, 0.4]]); servants.forEach(person => person.face('side', true)); return { barley, boaz, servants, ruth, sheaves }; }, { dark: 0.1 }); enter(2.6, LANE, -3, 26); look(5, [6.1, 10, 8.2], { turn: 'side', up: [3.5, 2.9], d: 0.1 }); let told = false; const { ruth: gleaner } = afternoon, dropped = [];
  bg(tell(15, 16, { '吩咐僕人': () => { afternoon.boaz.named(2.4); play('chime'); }, '不可羞辱她': 'drum', '從捆裡': 'flute', '留在地下': 'chime' }, { endHold: 1 }).then(() => { told = true; })); await until(() => S.showing === 16 || told); release();
  onUpdate(() => { if (gleaner.to) return; const next = dropped.find(ear => !ear.taken); if (!next) return; next.taken = true; bg(gleaner.go(next.p.x - 0.4, -0.2).then(() => { gleaner.face('bow'); later(0.7, () => { sparkle(next, '#ffe9a0', 8, 0.3); next.remove(); gleaner.face('side'); play('pop'); }); })); });
  await reachEach(afternoon.sheaves, '從捆裡抽出些來，留在地下', sheaf => { for (const side of [-0.8, 0.7]) { const ear = new Actor(`looseears:${side > 0 ? 1 : 2}`, sheaf.p.x, sheaf.p.z + 0.2, { scale: 0.9, shadow: false }); bg(fly(ear, () => [sheaf.p.x + side, 0.78, sheaf.p.z + 0.9], 0.7, 0.8).then(() => { if (side < 0) dropped.push(ear); })); } bg(nod(sheaf, 0.12, 0.2)); later(0.4, () => bg(nod(sheaf, 0, 0.3))); }, 1.7); await until(() => told); await close(1);
  // 直到晚上，打出一伊法大麥
  const evening = await changeScene(() => { const barley = barleyLand({ ...SKY.ember }, { town: 26, reaped: 20, mood: 'rest', sun: null }); sheavesAt([[2.4], [5, -2.4, 'shock']]); const ruth = cast('路得', 9.4, { z: -1.4 }), heap = new Actor('barleyheap:1', 11.6, -0.9, { scale: 0.9, birth: 0.001 }); holding(ruth, 'threshstick', { dx: 0.5, dy: 0.5, scale: 0.7 }); return { ruth, heap }; }, { dark: 0.1 }); standBy(10.4);
  await tell(17, 17, { '直到晚上': 'breath', '打了': () => { let hits = 0; const beat = () => { if (hits++ > 5) { evening.ruth.face('side'); return; } evening.ruth.face(hits % 2 ? 'bow' : 'side'); if (hits % 2) { play('thud'); sparkle({ x: 11.4, y: 0.8, z: -0.8 }, '#ffe08a', 14, 0.4); } later(0.42, beat); }; beat(); bg(evening.heap.birth(3)); }, '一伊法大麥': () => { bg(tally('大麥', 0, 1, '伊法', 1.2)); play('harp'); } }, { endHold: 2.4 }); await close();
}

async function closeRelative() {
  const inside = home({ hemiI: 0.94 }, { centre: 10.4, family: false, mood: 'rest', door: 17.4, lamps: [7, 13.4] }), naomi = cast('年老的拿俄米', 8.4, { z: -1.5, face: 'sit' }), ruth = cast('路得', 16.4, { flip: true, z: -1.2, speed: 1.8 }), sack = holding(ruth, 'shawlbag', { dx: -0.36, dy: 0.7, scale: 0.8 }); inside.house.D.set(true); await arrive(10.4, '走進點著燈的家');
  await tell(18, 19, { '帶進城去': () => { bg(walkTo(ruth, 11.8, -1.2, true)); play('step'); }, '給婆婆看': () => { sack.drop(); const heap = new Actor('barleyheap:1', 10.5, -0.5, { scale: 0.9, birth: 0.001 }); bg(heap.birth(1)); naomi.face('side'); play('chime'); }, '所剩的': () => { new Actor('bundle', 9.4, -0.5, { scale: 0.46 }); play('pop'); }, '你今日在哪裡': () => { naomi.named(2.4); }, '得福': 'harp', '路得就告訴': () => ruth.named(2.4), '名叫波阿斯': () => { glimpse('human:boaz:down:clay', 10.4, pictureHeight(), { size: 2.6, seconds: 3.4 }); play('drum'); } }, { endHold: 0.8 });
  await tell(20, 22, { '蒙耶和華賜福': () => { naomi.face('pray'); play('light'); bg(presence(9.6, -2.6, 0.3).to(0.8, 1.6)); }, '活人死人': () => { naomi.face('down'); sparkle(naomi, '#ffe2a0', 26); }, '至近的親屬': 'harp', '緊隨我的僕人': () => { const row = pictureRow(['human:reaper:side:ochre', 'human:maid:side:rose', 'human:ruth:side:teal'], 10.4, pictureHeight(), { size: 2.4, spacing: 1.5 }); row.show(); later(3.6, () => row.hide()); play('step'); }, '收完了': () => { glimpse('shock', 10.4, pictureHeight(), { size: 2.8, seconds: 3 }); play('chime'); }, '這才為好': () => { naomi.face('side'); play('flute'); } }, { endHold: 1 }); await close(1);
  // 日子一天一天過去，直到收完大麥和小麥
  const land = await changeScene(() => { const barley = barleyLand({ ...SKY.morning }, { town: 18, reaped: -8, mood: 'land' }), team = harvesters(P2() ? 3 : 5, P2() ? 7 : 5.6, { spacing: 1.7 }), ruth = cast('路得', P2() ? 13.4 : 14.6, { z: -1.6 }); return { barley, team, ruth }; }, { dark: 0.1 }); standBy(10.4); let day = 0; const days = [SKY.noon, SKY.dusk, SKY.morning, SKY.harvest, SKY.ember];
  const turn = () => { if (day >= days.length) return; bg(tweenEnv({ ...days[day++] }, 1.6)); later(1.9, turn); }; const sheaves = [2.6, 5, 7.2, 11.4, 13.4, 16, 18].map((x, index) => { const sheaf = new Actor(index % 3 === 2 ? 'shock' : `barleysheaf:${1 + index % 2}`, x, -2.6 - (index % 2) * 0.5, { scale: 0.92, birth: 0.001 }); return sheaf; });
  await tell(23, 23, { '於是路得': () => { land.ruth.named(2.4); turn(); bg(land.barley.reap(50, 9)); sheaves.forEach((sheaf, index) => later(1 + index * 0.9, () => { bg(sheaf.birth(0.8)); play('pop'); })); }, '直到收完了': () => { land.team.stop('side'); play('harp'); }, '仍與婆婆': () => { bg(walkTo(land.ruth, P2() ? 13 : 14, -1, true)); land.barley.town?.light?.(2); play('flute'); } }, { endHold: 3 }); await close(1.8);
}

export const SCENES = [byChance, whoseYoungWoman, underTheWings, leaveSomeBehind, closeRelative];
