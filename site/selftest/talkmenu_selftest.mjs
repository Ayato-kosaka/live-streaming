/**
 * 島のくらしで **住人の側から話しかけない**・**メニューに「？」を置かない**（決定の記録 0072。G-89・G-139）が、
 * 字の上で守られていることの確かめ。
 *
 *     node site/selftest/talkmenu_selftest.mjs
 *
 * ## なぜ要るか
 *
 * 2026-12-11、オーナーの指摘（記録 #370）:
 * - 「住人が話しかけてくる仕様がある？あれば消して欲しい」
 * - 「ゲームメニューのハテナは不要」
 *
 * 前は、近景に降りて 9 秒たつと、96 単位以内の住人が1ページ1回、向こうから会話の板を開いていた（`scene.ts` の声かけ）。
 * 声かけは「押した住人に着いた」と同じ口（`onArrive("folk:<icon>")`）を通っていたので、型の検査もビルドも、
 * 押して話す確かめも通ったまま、数行で戻る。ブラウザで歩いて板が出ないことは `tools/sprites/islewalk.mjs` の F が見るが、
 * 毎 PR は回らないので、会話の口の入り方をここで見る。
 *
 * 見るところ:
 * - 描き手が「着いた」を知らせる（`ev.onArrive(`）のは、**押した先に着いたときの塊の中だけ**
 * - 行き先（`me.arrive`）に何かを入れるのは、**押した（`tapAt`）と、確かめる道具の歩き（`walkTo`）だけ**
 * - 遊ぶ層が会話を開く（`openTalk(`）のは、**着いた（`arrive.current`）と、決めるボタンの「話す」の2か所だけ**
 * - メニュー（`Menu.tsx`）に「？」の部品（`Help`）が無い。タイルの働きの字（`MENU_HELP`）も無い
 * - 施設の板・趣味の板の「？」は残す（`Help.tsx` の `Panel`。`docs/island-standards.md` §33.13）
 *
 * ## 対照
 *
 * 見るところごとに、その守りを1つ破った写しを作って回し、この確かめが落ちることを見る（落ちなければ効いていない）。
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const files = {
  scene: read("../components/game/scene.ts"),
  play: read("../components/game/PlayLayer.tsx"),
  menu: read("../components/game/Menu.tsx"),
  words: read("../components/game/words.ts"),
  help: read("../components/game/Help.tsx"),
};

/* 正規表現で TS を読まない（`tools/sprites/tsread_selftest.mjs` の決まり）。字がそのまま在るか・何回在るかだけを見る */
const count = (src, word) => src.split(word).length - 1;

/** 関数の頭から次の関数の頭まで（`playfix_selftest.mjs` と同じ切り出し） */
function body(src, head) {
  const at = src.indexOf(head);
  if (at < 0) return "";
  const next = src.indexOf("\n  function ", at + head.length);
  return next < 0 ? src.slice(at) : src.slice(at, next);
}

/** `head` の行の末尾の `{` から、対になる `}` までの塊（中に字や注の括弧が無い塊だけに使う） */
function block(src, head) {
  const at = src.indexOf(head);
  if (at < 0) return "";
  const open = at + head.length - 1;
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(at, i + 1);
  }
  return "";
}

const ARRIVED = "if (me.arrive && !me.target && !paused) {";
/** 行き先（`me.arrive`）に null 以外を入れる所の数 */
const setArrive = (s) => count(s, "me.arrive = ") - count(s, "me.arrive = null");

/** [名前, 守れているか] */
const CHECKS = [
  [
    "「着いた」を知らせるのは、押した先に着いた塊の中だけ（ev.onArrive）",
    (f) => {
      const arrived = block(f.scene, ARRIVED);
      const all = count(f.scene, "ev.onArrive(");
      return !!arrived && all > 0 && count(arrived, "ev.onArrive(") === all;
    },
  ],
  [
    "行き先（me.arrive）を入れるのは、押した（tapAt）と確かめの歩き（walkTo）だけ",
    (f) => {
      const pressed = setArrive(body(f.scene, "function tapAt(")) + setArrive(body(f.scene, "function walkTo("));
      return pressed > 0 && setArrive(f.scene) === pressed;
    },
  ],
  [
    "会話を開く（openTalk）のは、着いた（arrive.current）と決めるボタンの「話す」の2か所だけ",
    (f) => {
      const opens = f.play.split("\n").filter((l) => l.includes("openTalk("));
      return opens.length === 2 && opens.some((l) => l.includes("arrive.current = (id) =>")) && opens.some((l) => l.includes('label: "話す"'));
    },
  ],
  ["前の声かけの名前（CALL_AFTER・calledOut・callOut）が無い", (f) => !["CALL_AFTER", "calledOut", "callOut("].some((w) => f.scene.includes(w) || f.play.includes(w))],
  ["メニューに「？」の部品（Help）を置かない", (f) => !f.menu.includes("<Help") && !f.menu.includes('from "./Help"')],
  ["メニューのタイルの働きの字（MENU_HELP）を持たない", (f) => !f.menu.includes("MENU_HELP") && !f.words.includes("MENU_HELP")],
  ["施設の板・趣味の板の「？」は残す（Help.tsx の Panel。§33.13）", (f) => f.help.includes("{help && <Help name={helpName ?? title}>{help}</Help>}")],
];

const check = (f) => CHECKS.filter(([, ok]) => !ok(f)).map(([n]) => n);

let bad = 0;
const miss = check(files);
for (const [n] of CHECKS) console.log(`${miss.includes(n) ? "✕" : "ok"}  ${n}`);
if (miss.length) bad++;

/* 対照: 守りを1つずつ破った写し（字を1か所だけ書き換える）。どれも落ちること */
const BREAK = [
  [
    "降りて待ったら、近くの住人のほうから着いたことにする（前の声かけ）",
    "scene",
    "    /* 住人の側からは話しかけない（G-89。",
    "    for (const f of folk) {\n      ev.onArrive(`folk:${f.icon}`);\n      break;\n    }\n    /* 住人の側からは話しかけない（G-89。",
  ],
  [
    "住人の歩きの中で、行き先をその人にする",
    "scene",
    "  function talkEnd() {",
    "  function callTo(f: FolkV) {\n    me.arrive = `folk:${f.icon}`;\n  }\n  function talkEnd() {",
  ],
  [
    "近くに居る住人と、時間がたったら話し出す",
    "play",
    "  /** 板を押す・Enter・Space。3言のあとの押しで閉じる */",
    "  useEffect(() => {\n    const id = window.setTimeout(() => folkNear && openTalk(folkNear.icon), 9000);\n    return () => window.clearTimeout(id);\n  }, [folkNear, openTalk]);\n  /** 板を押す・Enter・Space。3言のあとの押しで閉じる */",
  ],
  ["前の声かけの数を戻す", "scene", "const TALK_GAP = 40;", "const TALK_GAP = 40;\nconst CALL_AFTER = 9000;"],
  [
    "メニューの見出しに「？」を戻す",
    "menu",
    '<button type="button" className="gm-close"',
    '<Help name="メニュー">持ち物</Help>\n          <button type="button" className="gm-close"',
  ],
  ["タイルの働きの字を戻す", "words", "/** 「？」ボタンの読み上げ名 */", 'export const MENU_HELP = [["持ち物", "いま持っているもの"]];\n\n/** 「？」ボタンの読み上げ名 */'],
  ["施設の板の「？」まで外す", "help", "{help && <Help name={helpName ?? title}>{help}</Help>}", ""],
];
for (const [name, k, from, to] of BREAK) {
  const src = files[k];
  const n = count(src, from);
  const caught = n === 1 && check({ ...files, [k]: src.replace(from, to) }).length > 0;
  console.log(`[対照] ${k}: ${name} → ${caught ? "○ 落ちる" : n !== 1 ? `✕ 書き換える字が ${n} か所（1か所のはず）` : "✕ 落ちない（確かめが効いていない）"}`);
  if (!caught) bad++;
}

if (bad) {
  console.log("落ちた");
  process.exit(1);
}
console.log("住人の側からは話しかけず、メニューに「？」は無く、施設の板の「？」は残っている");
