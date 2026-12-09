/**
 * 島のくらしの遊びの直し（決定の記録 0070。G-128・G-149〜G-152）が、字の上で守られていることの確かめ。
 *
 *     node site/selftest/playfix_selftest.mjs
 *
 * ## なぜ要るか
 *
 * 2026-12-09、オーナーの指摘（記録 #363）:
 * - 「ジョイスティックの移動とタップの移動や話しかけるが競合しました。タップの移動や話しかけるは消しても良いかも」
 * - 「行き方を押すと矢印で表示されるが、自動歩きボタン欲しい」
 * - 「動物病院は治す動物ごとに値段を変えて欲しい」「着せ替えとペットは、キャラクターを持ってなくてもできるようにして欲しい」
 * - 「コイン、ジュエルの並びをジュエル、コインにして欲しい」「工事前というステータスがわかりにくい」
 * - 「左上に鳥を押すと島に戻れるけど、島アイコンにして欲しい」「畑の中を、歩けるようにして欲しい」
 *
 * どれも型の検査もビルドも通ったまま、1行の書き戻しで元に戻る。歩く・止まる・並びはブラウザで1度見るが、
 * 毎回は回せないので、守りの字が在ることをここで見る（口の側の判定は `functions/selftest/game_pets_selftest.mjs`・
 * `game_play_selftest.mjs` が見る）。
 *
 * 見るところ:
 * - 近景で島を押しても、歩かない・話しかけない（`tapAt` が、住人や建物を引く前に返す。G-149）
 * - 自動で歩く（G-128）: 見わたしと引きでは歩かない・ジョイスティックや着いたら止まる・行き先が替わったら前の道を捨てる・
 *   ボタンはちかくで、板・会話・メニューの外だけ
 * - ジュエル、コインの順（持ち物・メニューの見出し・増減の +N・メニューの「？」。G-152）
 * - 建築観察に「工事まえ」の字を出さない（G-151）
 * - 病院の板は、病気でない子にも病院代を出す（G-127）
 * - キャラクターの無い人も着せ替えられる（板を開く・見本はあやとの姿・島のあやとの姿に持たせる。G-28）
 * - 畑の当たりは柵のふちの帯で、門を開ける（G-150）
 * - 島の外のページの頭と砂浜の「島にもどる」の印は島の絵（鳥ではない。`docs/island-design.md` 6章）
 *
 * ## 対照
 *
 * 見るところごとに、その守りを1つ抜いた写しを作って回し、この確かめが落ちることを見る（落ちなければ効いていない）。
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const files = {
  scene: read("../components/game/scene.ts"),
  play: read("../components/game/PlayLayer.tsx"),
  layout: read("../components/game/layout.ts"),
  bag: read("../components/game/BagSheet.tsx"),
  menu: read("../components/game/Menu.tsx"),
  words: read("../components/game/words.ts"),
  island: read("../components/game/IslandSheet.tsx"),
  vet: read("../components/game/VetSheet.tsx"),
  wear: read("../components/game/WearSheet.tsx"),
  shell: read("../components/ui/PageShell.tsx"),
};

/* 正規表現で TS を読まない（`tools/sprites/tsread_selftest.mjs` の決まり）。関数の頭から次の関数の頭までを切り出し、字がそのまま在るかを見る */
function body(src, head) {
  const at = src.indexOf(head);
  if (at < 0) return "";
  const next = src.indexOf("\n  function ", at + head.length);
  return next < 0 ? src.slice(at) : src.slice(at, next);
}

/** [名前, どのファイル, 切り出す頭（null なら全体）, 在るべき字] */
const MUST = [
  ["自動で歩くは、見わたしと引きでは歩かない（walkRoute）", "scene", "function walkRoute(", 'if (!route || looking || mode !== "near") return;'],
  ["自動で歩くは、ジョイスティック・矢印・着いたで止まる（stepMe）", "scene", "function stepMe(", "if (autoRoute && !me.target) {"],
  ["行き先が替わったら、前の行き先へ歩き続けない（setRoute）", "scene", "function setRoute(", "if (autoRoute) {\n      me.target = null;"],
  [
    "自動で歩くのボタンは、ちかくで、板・会話・メニューの外だけ",
    "play",
    null,
    '{route && !route.auto && mode === "near" && !sheet && !talk && !props.menuOpen && zoom === "big" && (',
  ],
  ["病院の板は、病気でない子にも病院代を出す", "vet", null, '<span className="gp-vet-fee">'],
  ["キャラクターの無い人も着せ替えの板を開ける（canWear）", "play", null, "const canWear = look !== null;"],
  ["着せ替えの見本は、キャラクターが無ければあやとの姿", "wear", null, '{ src: AYATO_SRC, ar: AYATO_ASPECT }'],
  ["島のあやとの姿にも、持つ品を置く（layoutHeld）", "scene", "function layoutHeld(", "const box = figure ?? (isAyato ?"],
  ["畑の当たりは柵のふちの帯（farmFence）", "layout", null, '...(def.farm ? farmFence(def.farm).map((r) => ({ id: "farm", r })) : []),'],
  ["島の外のページの頭の印は島の絵", "shell", null, '<IslandIcon name="island" size={30} />'],
  ["砂浜の「島にもどる」の印も島の絵", "shell", null, '<IslandIcon name="island" size={26} /> {UI.backToIsland}'],
];
/** [名前, どのファイル, 切り出す頭, 先に在るべき字, あとに在るべき字] */
const ORDER = [
  ["近景で押したら、住人や建物を引く前に返す（tapAt）", "scene", "function tapAt(", 'if (mode === "near") return;', "const hit = topHit("],
  ["持ち物: ジュエル、コインの順", "bag", null, "<Jewel n={me.jewels.n} size={20} />", "<Coin n={me.coins} size={20} />"],
  ["メニューの見出し: ジュエル、コインの順", "menu", null, "<Jewel n={me.jewels.n} size={16} />", "<Coin n={me.coins} size={18} />"],
  ["増減の +N: ジュエル、コインの順", "play", null, '<PurseDiff kind="jewel"', '<PurseDiff kind="coin"'],
  ["メニューの「？」: ジュエル、コインの順", "words", null, '["ジュエル", ', '["コイン", '],
];
/** 在ってはいけない字 */
const MUST_NOT = [
  ["建築観察に「工事まえ」の札を出さない（字）", "island", '"工事まえ"'],
  ["建築観察に「工事まえ」の札を出さない（JSX）", "island", ">工事まえ<"],
  ["島の外のページの頭に鳥を出さない", "shell", "<Gull"],
];

function check(f) {
  const miss = [];
  for (const [name, k, head, word] of MUST) {
    const s = head ? body(f[k], head) : f[k];
    if (!s.includes(word)) miss.push(name);
  }
  for (const [name, k, head, a, b] of ORDER) {
    const s = head ? body(f[k], head) : f[k];
    const i = s.indexOf(a);
    const j = s.indexOf(b);
    if (i < 0 || j < 0 || i > j) miss.push(name);
  }
  for (const [name, k, word] of MUST_NOT) if (f[k].includes(word)) miss.push(name);
  return miss;
}

let bad = 0;
const miss = check(files);
for (const [n] of [...MUST, ...ORDER, ...MUST_NOT]) console.log(`${miss.includes(n) ? "✕" : "ok"}  ${n}`);
if (miss.length) bad++;

/* 対照: 守りを1つずつ抜いた写し（字を1か所だけ書き換える）。どれも落ちること */
const BREAK = [
  ["scene", '    if (mode === "near") return;\n    /* 引きで押しても', "    /* 引きで押しても"],
  ["scene", 'if (!route || looking || mode !== "near") return;', "if (!route) return;"],
  ["scene", "if (autoRoute && !me.target) {", "if (false) {"],
  ["scene", "    if (autoRoute) {\n      me.target = null;", "    if (false) {\n      me.target = null;"],
  ["play", '!sheet && !talk && !props.menuOpen && zoom === "big" && (\n        <button type="button" className={action ? "play-auto', '!sheet && !talk && (\n        <button type="button" className={action ? "play-auto'],
  ["vet", '<span className="gp-vet-fee">', "<span>"],
  ["play", "const canWear = look !== null;", 'const canWear = look?.kind === "char";'],
  ["wear", '{ src: AYATO_SRC, ar: AYATO_ASPECT }', "null"],
  ["scene", "const box = figure ?? (isAyato ?", "const box = figure ?? (false ?"],
  ["layout", '...(def.farm ? farmFence(def.farm).map((r) => ({ id: "farm", r })) : []),', '...(def.farm ? [{ id: "farm", r: def.farm.box }] : []),'],
  ["shell", '<IslandIcon name="island" size={30} />', "<Gull size={26} shadow={false} />"],
  ["shell", '<IslandIcon name="island" size={26} /> {UI.backToIsland}', "<Gull size={24} shadow={false} /> {UI.backToIsland}"],
  ["bag", "        {me.jewels.n > 0 && <Jewel n={me.jewels.n} size={20} />}\n        <Coin n={me.coins} size={20} />", "        <Coin n={me.coins} size={20} />\n        {me.jewels.n > 0 && <Jewel n={me.jewels.n} size={20} />}"],
  ["menu", "                {me.jewels.n > 0 && <Jewel n={me.jewels.n} size={16} />}\n                <Coin n={me.coins} size={18} />", "                <Coin n={me.coins} size={18} />\n                {me.jewels.n > 0 && <Jewel n={me.jewels.n} size={16} />}"],
  [
    "play",
    '            {purse.jewels !== 0 && <PurseDiff kind="jewel" n={purse.jewels} />}\n            {purse.coins !== 0 && <PurseDiff kind="coin" n={purse.coins} />}',
    '            {purse.coins !== 0 && <PurseDiff kind="coin" n={purse.coins} />}\n            {purse.jewels !== 0 && <PurseDiff kind="jewel" n={purse.jewels} />}',
  ],
  ["words", '  ["ジュエル", "かまどや冒険の待ち時間を、すぐ終わらせる石"],\n  ["コイン", "冒険や売店で手に入り、レシピや買い物に使うお金"],', '  ["コイン", "冒険や売店で手に入り、レシピや買い物に使うお金"],\n  ["ジュエル", "かまどや冒険の待ち時間を、すぐ終わらせる石"],'],
  ["island", 'yet: "順番待ち"', 'yet: "工事まえ"'],
];
for (const [k, from, to] of BREAK) {
  const src = files[k];
  const n = src.split(from).length - 1;
  const broken = { ...files, [k]: src.replace(from, to) };
  const caught = n === 1 && check(broken).length > 0;
  const label = from.split("\n")[0].trim().slice(0, 48);
  console.log(`[対照] ${k}: 「${label}」を抜いた写し → ${caught ? "○ 落ちる" : n !== 1 ? `✕ 書き換える字が ${n} か所（1か所のはず）` : "✕ 落ちない（確かめが効いていない）"}`);
  if (!caught) bad++;
}

if (bad) {
  console.log("落ちた");
  process.exit(1);
}
console.log("近景で押して歩かず、自動で歩くは見わたしで出ず、ジュエルがコインより先");
