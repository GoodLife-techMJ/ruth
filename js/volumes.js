// 上一卷、下一卷和目錄的入口。每一卷都放同一份（原稿在 bible 倉庫的 shared/volumes.js）
// 有哪些卷由目錄的 books.js 決定，新的一卷做好後不用回來改前面幾卷。讀不到目錄時用 READY 這份清單。
const SITE = 'https://goodlife-techmj.github.io/', CATALOGUE = SITE + 'bible/';
const READY = [['genesis', '創世記'], ['exodus', '出埃及記'], ['leviticus', '利未記'], ['numbers', '民數記'], ['deuteronomy', '申命記'], ['joshua', '約書亞記'], ['judges', '士師記'], ['ruth', '路得記']].map(([id, name]) => ({ id, name }));
const STYLE = `@font-face{font-family:VolumeNames;src:url(fonts/volumes.woff2) format('woff2');font-display:swap}
.volume{font-family:Cubic,VolumeNames,"PingFang TC","Microsoft JhengHei",sans-serif;text-decoration:none;display:inline-flex;align-items:center;min-height:44px;cursor:pointer}.volume:focus-visible{outline:3px solid #fff;outline-offset:3px}
#home #volumes{flex-basis:100%;display:flex;flex-wrap:nowrap;gap:10px;justify-content:inherit}#home .volume{white-space:nowrap;font-size:16px;line-height:1.6;padding:6px 14px;color:var(--tx);background:rgba(4,8,20,.5);border:2px solid var(--ln,rgba(255,214,110,.5))}#home .volume:hover{border-color:var(--go)}
#fin .volume{background:#ffcf7a;color:#2a1605;border:2px solid #fff0c4;font-size:19px;line-height:1.6;padding:8px 20px;box-shadow:0 0 0 2px rgba(4,6,15,.55)}
#ways{display:flex;gap:8px}body[data-mode=home] #ways{display:none}#ways .volume{font-size:15px;line-height:1.6;padding:4px 12px;color:#33200f;background:#fbf1d8;border:2px solid #b9803a}#ways .volume:focus-visible{outline-color:#33200f}
@media(max-width:560px){#ways{order:1;flex-basis:100%}}`;
const element = (tag, properties) => Object.assign(document.createElement(tag), properties);
const link = (text, href) => element('a', { className: 'volume', textContent: text, href });
let row, ending, contents, waysOut;

function draw(bookId, volumes) {
  const here = volumes.findIndex(({ id }) => id === bookId), previous = volumes[here - 1], next = here < 0 ? null : volumes[here + 1];
  row.replaceChildren(...previous ? [link('上一卷：' + previous.name, SITE + previous.id + '/')] : [], ...next ? [link('下一卷：' + next.name, SITE + next.id + '/')] : []);
  if (next) { ending.textContent = '下一卷：' + next.name; ending.href = SITE + next.id + '/'; } else { ending.textContent = contents.hidden ? '' : '回到目錄'; ending.href = contents.href; }
}
// 走到一半也能離開：「經卷」那一頁的上面放「回到選章」和「目錄」。詩篇的 unit 是「篇」
function addWaysOut(bookId, unit) {
  const panel = document.getElementById('book'), ways = element('span', { id: 'ways' }), toMenu = element('button', { type: 'button', id: 'toMenu', textContent: `回到選${unit}` });
  toMenu.onclick = () => { panel.close(); document.getElementById('goHome').click(); }; // 和結尾畫面的「回到開頭」做同一件事
  waysOut = Object.assign(link('目錄', `${CATALOGUE}#${bookId}`), { hidden: true }); ways.append(toMenu, waysOut); document.getElementById('close').before(ways);
}
// 在選章畫面放上一卷、下一卷，結尾畫面放下一卷
export function linkVolumes(bookId, { unit = '章' } = {}) {
  document.head.append(element('style', { textContent: STYLE })); const foot = document.querySelector('#home .foot');
  contents = Object.assign(link('目錄', `${CATALOGUE}#${bookId}`), { hidden: true }); row = element('span', { id: 'volumes' }); foot.append(contents, row);
  ending = Object.assign(link('', ''), { hidden: true }); document.querySelector('#fin div').prepend(ending); draw(bookId, READY); addWaysOut(bookId, unit);
  import(CATALOGUE + 'books.js').then(({ SECTIONS }) => { contents.hidden = waysOut.hidden = false; draw(bookId, SECTIONS.flatMap(({ books }) => books).filter(({ open }) => open)); }).catch(() => {}); // 目錄還沒上線或沒有網路，就用 READY
}
// 走完整卷才出現「下一卷」
export function showNextVolume(finishedBook) { ending.hidden = !(finishedBook && ending.textContent); }
