// 路得記第四章：五幕。十個長老 → 我不能贖了 → 脫鞋 → 抱在懷中 → 十代
import { Actor, P2, above, baby, bg, flock, flocks, fly, later, look, me, people, petals, play, presence, refs, release, setMood, sunTo, talk, toMarker, tweenEnv, until, wait, work } from './kit.js';
import { israelites, walkTo } from './troupe.js';
import { SKY } from './skies.js';
import { LANE, arrive, changeScene, close, setOut, standBy, tell, walkAndListen } from './narrate.js';
import { glimpse, picture, pictureRow } from './visions.js';
import { cast, holding, sparkle } from './actors.js';
import { cityGate, home, village } from './town.js';
import { reachEach } from './deeds.js';
import { barleyLand, dot, lights } from './homeland.js';
import { lampOn } from './house.js';

const ELDERS = [['elder', 'wool'], ['judge', 'royal'], ['elder', 'plum'], ['judge', 'sky'], ['elder', 'moss'], ['judge', 'ochre'], ['elder', 'ash'], ['judge', 'clay'], ['elder', 'teal'], ['judge', 'wool']];
const SEATS = [[-5, 0], [-3.7, 0.1], [-4.4, -0.8], [-3, -0.8], [-5.7, -0.8], [3.7, 0.1], [5, 0], [3, -0.8], [4.4, -0.8], [5.7, -0.8]]; // 分在兩邊，中間留給波阿斯和那位親屬
const seatOf = index => { const [x, z] = SEATS[index]; return [10.2 + x * (P2() ? 1 : 1.3), z - 2.2]; };
const gate = (sky, mood = 'city') => cityGate({ ...sky }, { centre: 10, elders: 0, z: -6.4, bench: 0, place: 'ephrath', extras: false, seed: 8, mood });
const elders = seated => people(ELDERS.map(([kind, garb], index) => { const [x, z] = seatOf(index); return [kind, x, z, garb]; }), { sp: 2.6 }).map(person => { if (seated) person.face('sit'); return person; });

async function tenElders() {
  gate(SKY.morning); const boaz = cast('波阿斯', 9, { z: -1.4, face: 'sit' }), kinsman = cast('至近的親屬', -6, { speed: 2.2, z: -1 }); await arrive(10, '清早，走到城門口');
  await tell(1, 1, { '坐在那裡': () => { boaz.named(2.6); play('chime'); }, '恰巧': () => { bg(kinsman.go(10.4, -1).then(() => { kinsman.halted = true; })); play('step'); }, '某人哪': () => { boaz.face('side'); play('drum'); }, '就來坐下': () => { bg(until(() => !kinsman.to).then(() => bg(walkTo(kinsman, 11.4, -1.4, true).then(() => kinsman.face('sit'))))); kinsman.named(3); } }, { endHold: 1 });
  // 請十個長老坐下
  const council = people(ELDERS.map(([kind, garb], index) => [kind, (P2() ? [2, 4, 6, 8, 10, 12, 14, 16, 18, 20] : [1, 3.4, 5.8, 8.2, 10.6, 13, 15.4, 17.8, 20.2, 22.4])[index], index % 2 ? 2.9 : 0.7, garb]), { sp: 3, birth: 0.001 }); council.forEach((person, index) => { person.face('side', index % 2 === 0); later(index * 0.08, () => bg(person.a.birth(0.7))); }); me.bounds[1] = 26; release(1, [6.2, 9.6, 7.8]); let told = false;
  bg(tell(2, 2, { '揀選了十人': 'harp', '請你們坐在': 'chime' }, { endHold: 1 }).then(() => { told = true; }));
  await reachEach(council, '請長老坐下', elder => { const at = council.indexOf(elder), [x, z] = seatOf(at); play('chime'); elder.sp = 4; bg(elder.go(x, z).then(() => elder.face('sit'))); }, 1.5); await until(() => told && council.every(person => !person.to)); look(10, [6.4, 10.4, 8.4], { turn: 'up', up: [3.5, 2.9] }); await wait(2.4); await close();
}

async function cannotRedeem() {
  gate({ ...SKY.noon }); elders(true); const boaz = cast('波阿斯', 8.6, { z: -1.3 }), kinsman = cast('至近的親屬', 11.8, { z: -1.3, flip: true, face: 'sit' }); await arrive(10, '走到長老面前'); const high = P2() ? 9.2 : 5.7, plot = picture('landplot', 10, high, { size: 3.6, cloud: 5.8 });
  await tell(3, 4, { '波阿斯對那至近': () => { boaz.named(2.4); kinsman.named(2.4); }, '回來的拿俄米': () => { glimpse('human:naomiold:down:plum', 10, high, { size: 2.6, seconds: 2.4, cloud: 5 }); play('chime'); }, '那塊地': () => { later(1.4, () => bg(plot.form(1.2))); play('harp'); }, '其次是我': () => { boaz.face('down'); }, '長老面前': () => { boaz.face('side'); play('drum'); }, '我肯贖': () => { kinsman.face('side', true); play('clang'); } }, { endHold: 1 });
  await tell(5, 6, { '也當娶': () => { bg(plot.fade(0.8)); later(0.8, () => { const row = pictureRow(['human:mahlon:down:sky', 'human:ruth:down:teal'], 10, high, { size: 2.6, spacing: 1.6, cloud: 6 }); row.show(); later(6, () => row.hide()); }); play('chime'); }, '存留他的名': 'flute', '不能贖了，恐怕': () => { kinsman.face('glum'); play('low'); }, '你可以贖': () => { bg(plot.form(1)); boaz.face('side'); }, '我不能贖了。': () => { bg(walkTo(kinsman, 13, -1.3, true)); play('step'); } }, { endHold: 2.4 }); await close();
}

async function theSandal() {
  gate({ ...SKY.gold }, 'light'); const council = elders(true), boaz = cast('波阿斯', 8.8, { z: -1.2 }), kinsman = cast('至近的親屬', 11.4, { z: -1.2, flip: true }), crowd = israelites(P2() ? 4 : 8, 0, { z: -1.2, spread: 0.3, adultsOnly: true, offset: 3 }); crowd.forEach((person, index) => { const side = index % 2 ? 1 : -1, away = Math.floor(index / 2); person.p.x = 10.2 + side * (P2() ? 4.5 + away * 1.3 : 4.2 + away * 1.6); person.face('side', side > 0); }); await arrive(10.2, '看他們怎樣定這件事'); const high = P2() ? 9.2 : 5.7;
  await tell(7, 8, { '從前': 'breath', '脫鞋給那人': () => { glimpse('sandal', 10.2, high, { size: 2.2, seconds: 3.4, cloud: 4.4 }); play('chime'); }, '你自己買吧': () => { kinsman.named(2.4); play('drum'); }, '將鞋脫下來': () => { kinsman.face('bow'); const shoe = new Actor('sandal', 11, -0.8, { scale: 0.42, shadow: false }); later(0.8, () => { kinsman.face('side', true); bg(fly(shoe, () => [9.3, 1.6, -1], 0.8, 1).then(() => { shoe.remove(); holding(boaz, 'sandal', { dx: 0.44, dy: 0.7, scale: 0.36 }); play('clang'); })); }); } }, { endHold: 1 });
  await tell(9, 10, { '對長老和眾民': () => { boaz.face('down'); boaz.named(2.4); }, '作見證，': () => { crowd.forEach(person => person.face('side', person.p.x > 9)); play('drum'); }, '基連、瑪倫': () => { const row = pictureRow(['human:elimelech:down:ochre', 'human:chilion:down:moss', 'human:mahlon:down:sky'], 10.2, high, { size: 2.6, spacing: 1.7, cloud: 7 }); row.show(); later(4, () => row.hide()); play('chime'); }, '路得為妻': () => { glimpse('human:ruth:down:teal', 10.2, high, { size: 2.7, seconds: 4, cloud: 5 }); play('harp'); }, '滅沒': 'low', '可以作見證': 'drum' }, { endHold: 0.8 });
  const cheer = pose => crowd.forEach((person, index) => later(index * 0.05, () => person.face(pose)));
  await tell(11, 12, { '我們作見證': () => { cheer('pray'); council.forEach(person => person.face('down')); play('drum'); }, '這女子': () => { play('light'); bg(presence(10.2, -3, 0.34).to(0.9, 1.6)); }, '拉結、利亞': () => { const row = pictureRow(['human:rachel:down:rose', 'human:leah:down:sky'], 10.2, high, { size: 2.6, spacing: 1.7, cloud: 6 }); row.show(); later(3.6, () => row.hide()); play('harp'); }, '得亨通': 'chime', '得名聲': () => { petals(34, 10.2, 18); cheer('side'); }, '後裔': () => { cheer('pray'); play('flute'); }, '法勒斯的家': () => { petals(40, 10.2, 18); play('harp'); } }, { endHold: 3 }); await close();
}

async function inHerArms() {
  // 進了波阿斯的家
  const homes = village({ ...SKY.dusk, place: 'ephrath' }, { start: 0, houses: 7, well: null }); homes.light(0.1); setMood('light'); const boaz = cast('波阿斯', 11.6, { z: -1.4, speed: 1.4 }), ruth = cast('路得', 10.3, { garb: 'linen', z: -1.2, speed: 1.4 }), guests = israelites(P2() ? 5 : 8, P2() ? 5 : 2.6, { spacing: P2() ? 2.4 : 2.2, z: -2.4, spread: 0.2, offset: 1 }); guests.forEach(person => person.face('side', person.p.x > 10.6)); await arrive(10.4, '走到波阿斯的家門口');
  await tell(13, 13, { '娶了路得為妻': () => { ruth.named(2.6); boaz.named(2.6); petals(46, 10.6, 16); play('harp'); }, '耶和華使她': () => { play('light'); bg(presence(11, -3, 0.34).to(1, 1.6)); }, '生了一個兒子': () => { homes.light(0.2); play('star'); } }, { endHold: 1.4 }); await close(1.2);
  // 第一章裡熄掉的三盞燈，又一盞一盞亮起來
  const inside = await changeScene(() => { const { house } = home({ hemiI: 0.62, keyI: 0.7 }, { centre: 10.4, family: false, mood: 'rest', door: 21, lamps: [] }), lamps = [7.6, 10.4, 13.2].map(x => lampOn(x)); lamps.forEach(lamp => { lamp.k = 0; }); house.lit.k = 0.42; const naomi = cast('年老的拿俄米', 10.4, { z: -0.7, face: 'sit' }), ruth = cast('路得', 13.4, { z: -1, flip: true, speed: 1.4 }), child = baby(ruth, 'wool'), father = cast('波阿斯', 14.7, { z: -1.9, flip: true }), women = people([['mother', 5.4, -1.7, 'rose'], ['wife', 6.6, -1.3, 'sun'], ['woman', 16.2, -1.5, 'moss'], ['mother', 7.7, -1.9, 'sky']], { sp: 1.8 }); women.forEach((person, index) => person.face('side', index === 2)); return { house, lamps, naomi, ruth, child, father, women }; }, { dark: 0.1 }); standBy(10.4);
  const brighten = index => { bg(inside.lamps[index].to(1, 1.2)); inside.house.lit.k = 0.42 + (index + 1) * 0.24; bg(tweenEnv({ hemiI: 0.62 + (index + 1) * 0.14 }, 1.6)); play('star'); };
  await tell(14, 15, { '應當稱頌': () => { inside.women.forEach((person, index) => later(index * 0.1, () => person.face('pray'))); play('light'); }, '沒有撇下你': () => { brighten(0); inside.women.forEach((person, index) => person.face('side', index === 2)); inside.naomi.named(2.6); }, '願這孩子': 'chime', '提起你的精神': () => { inside.naomi.face('side'); play('breath'); }, '奉養你的老': () => brighten(1), '愛慕你的': () => { inside.ruth.named(3); sparkle(inside.ruth, '#ffe2a0', 26); }, '七個兒子還好': () => { play('harp'); } }, { endHold: 0.8 });
  await tell(16, 17, { '把孩子抱': () => { bg(walkTo(inside.ruth, 11.6, -0.9, true).then(() => { inside.child.drop(); inside.child = baby(inside.naomi, 'wool'); inside.child.dy = 0.5; sparkle(inside.naomi, '#ffe6b0', 30); play('chime'); })); play('step'); }, '作他的養母': () => { brighten(2); inside.naomi.face('sit'); }, '拿俄米得孩子了': () => { inside.women.forEach((person, index) => later(index * 0.08, () => person.face('pray'))); petals(24, 10.4, 12); play('drum'); }, '俄備得': () => { const tag = talk('俄備得', above(inside.naomi.p, 2.5)); tag.on = true; later(5, () => { tag.on = false; }); play('harp'); }, '大衛的父': () => { inside.women.forEach((person, index) => person.face('side', index === 2)); play('light'); } }, { endHold: 3.4 }); await close(1.8);
}

async function tenGenerations() {
  // 從法勒斯到大衛，十代人的燈，一盞接一盞
  const barley = barleyLand({ ...SKY.night, hemiI: 1.06, keyI: 1.25 }, { town: 34, mood: 'night', sun: null, bands: [[-3.4, -15, 1], [7.6, 6.2, 0.9, 0.72]] }), group = lights(80), names = ['法勒斯', '希斯崙', '蘭', '亞米拿達', '拿順', '撒門', '波阿斯', '俄備得', '耶西', '大衛'], stand = index => 4 + index * 3; flocks(6, 34.4, -1.2, 4, { d: 1.6 });
  const come = index => { const x = stand(index), person = cast(names[index], x, { z: -1.4, face: 'down', hidden: true, height: 2.5 }); person.appear(0.9); person.tag.on = true; later(4.6, () => { person.tag.on = index === 9; }); if (index < 9) { holding(person, 'roundlamp', { dx: 0.42, dy: 0.72, scale: 0.62 }); dot(group, x + 0.62, 1.98, -1.2, { size: 1.05, colour: '#ffc878' }); } play(index === 9 ? 'harp' : 'star'); return person; };
  const pair = first => () => { come(first); later(1.5, () => come(first + 1)); }; await setOut(-1.4); bg(tweenEnv({ ...SKY.dawn, stars: 0.4 }, 70));
  await walkAndListen([
    [stand(1) + 0.6, '沿著麥田往前走', 18, 18, { '法勒斯的後代': () => { bg(barley.gust(6)); play('wind'); }, '生希斯崙': pair(0) }],
    [stand(3) + 0.6, '一代一代往前走', 19, 19, { '希斯崙生蘭': () => come(2), '生亞米拿達': () => come(3) }],
    [stand(5) + 0.6, '一代一代往前走', 20, 20, { '生拿順': () => come(4), '生撒門': () => come(5) }],
    [stand(7) + 0.6, '一代一代往前走', 21, 21, { '生波阿斯': () => come(6), '生俄備得': () => come(7) }],
  ]);
  me.bounds[1] = 40; await toMarker(stand(8) - 0.6, LANE, '走到最後一盞燈那裡'); look(stand(9) - 0.6, [6.1, 10, 8.2], { turn: 'side', up: [3.5, 2.9] }); let david = null;
  await tell(22, 22, { '生耶西': () => come(8), '生大衛': () => { david = come(9); later(1.4, () => { work(david, 'harp', 3); setMood('light'); play('harp'); }); bg(tweenEnv({ ...SKY.harvest }, 5)); refs.sky.u.moonOn.value = 0; bg(sunTo(0.12, P2() ? 0.2 : 0.15, 5, 1)); bg(barley.gust(6, 10, 56)); later(2, () => { play('bird'); flock('dove', 6, { y: 6, z: -10, sp: 3 }); }); } }, { endHold: 6 }); await close(2);
}

export const SCENES = [tenElders, cannotRedeem, theSandal, inHerArms, tenGenerations];
