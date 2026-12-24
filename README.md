# 路得記：你往哪裡去

走進路得記的像素體驗遊戲（HD-2D 風格）。你是一位旅人，陪路得和拿俄米從摩押地走回伯利恆，在大麥田裡拾穗，經文會隨著畫面逐句亮起。

**開始玩：https://goodlife-techmj.github.io/ruth/**

![遊戲畫面](cover.jpg)

所有書卷：[聖經目錄](https://goodlife-techmj.github.io/bible/)
前面幾卷：[創世記](https://goodlife-techmj.github.io/genesis/)、[出埃及記](https://goodlife-techmj.github.io/exodus/)、[利未記](https://goodlife-techmj.github.io/leviticus/)、[民數記](https://goodlife-techmj.github.io/numbers/)、[申命記](https://goodlife-techmj.github.io/deuteronomy/)、[約書亞記](https://goodlife-techmj.github.io/joshua/)、[士師記](https://goodlife-techmj.github.io/judges/)

## 操作

- 手機：在畫面上拖曳
- 電腦：方向鍵或 WASD
- 進度存在自己的瀏覽器裡

## 章節

全卷 4 章、85 節都走得到。

- 第一章「你往哪裡去」
- 第二章「田間拾穗」
- 第三章「禾場上」
- 第四章「城門口」

## 畫面裡的線索

- 第一章裡，家裡的三盞燈一盞一盞熄掉；第四章拿俄米抱著孩子，同樣三盞燈又亮起來。
- 路得說「你往哪裡去，我也往那裡去」的時候，天上畫出兩條並排的路：金色是拿俄米，淡藍是路得。
- 第二章「翅膀」和第三章「衣襟」在希伯來文是同一個字，畫面用了同樣的光。

## 程式怎麼分

- `js/engine.js`、`world.js`、`hero.js`：畫面、地形、旅人
- `js/kit.js`、`stagecraft.js`、`troupe.js`、`actors.js`、`narrate.js`、`deeds.js`、`visions.js`：各章共用的舞台零件和說書方式
- `js/barley.js`：會被風吹動、可以收割的大麥田
- `js/homeland.js`、`house.js`、`town.js`、`land.js`、`landmap.js`：田野、屋裡、城和村、地圖
- `js/art.js`、`scenery.js`、`harvest.js`、`wares.js`、`cast.js`、`places.js`：像素圖、器物、人物、地方
- `js/scriptureNN.js`、`js/chNN.js`：每一章的經文和劇本

## 在自己的電腦上執行

不需要安裝或編譯，用任何靜態網頁伺服器打開這個資料夾就可以，例如：

```
python3 -m http.server 8000
```

再用瀏覽器開啟 http://localhost:8000

## 出處與授權

- 經文：FHL和合本，取自[信望愛站](https://bible.fhl.net/index.html)
- 3D 程式庫：[three.js](https://threejs.org/)（MIT）
- 字型：俐方體 11 號（Cubic 11）、思源宋體（Noto Serif CJK TC，SIL OFL 1.1）

授權全文放在 `licenses/`。
