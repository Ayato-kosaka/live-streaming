/**
 * **同じことを、画面ごとに違う言い方で言っていないか。**（言葉の表 `terms4.ts` と、残り時間の3つの言い方 `story/left.ts`）
 *
 *     node site/selftest/gamev4_terms_selftest.mjs
 *     BREAK=other node site/selftest/gamev4_terms_selftest.mjs     # わざと壊して赤にする
 *
 * 乗り場だけ「あと 9:41」と秒まで出し、「島に戻る」が3通り、同じ道案内のボタンが「行き方」と「道を出す」の2通りだった。
 *
 * | 足 | 何を見るか |
 * | --- | --- |
 * | time | 残りは「あと◯分」、1分を切ったら「まもなく」。見込みは「ごろ」、締め切りは「まで」（日をまたげば日付つき） |
 * | hand | 時刻の字を、`story/left.ts` の外で手で組んでいない（作り替え中の画面が使う `clock4` だけ、使う2枚を名指しで残す） |
 * | other | 割れた言い方が、遊ぶ人の画面の字に無い |
 *
 * 字は構文木から読む（コメントは見ない）。検証用の画面（`*Bench.tsx`）は遊ぶ人に出ないので見ない。
 * 終了コード: 0 = 通った／1 = 落ちた／2 = 見張れない。
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { SITE, ast, read, report, stage4, ts, walk } from "./parts4.mjs";

const V4 = "components/game/v4";
const LEFT = `${V4}/story/left.ts`;
const FILES = readdirSync(join(SITE, V4), { recursive: true })
  .map((f) => `${V4}/${String(f).replaceAll("\\", "/")}`)
  .filter((f) => /\.tsx?$/.test(f) && !/Bench\.tsx$|\.d\.ts$|\.gen\.ts$/.test(f))
  .sort();

/** 割れた言い方 → 決めた言い方（`terms4.ts`） */
const OTHER = [
  [/島[にへ]もどる|(?:一覧|図鑑|持ち物)にもどる/, "「◯◯に戻る」（backTo4）"],
  [/木をゆす|ゆすると/, "「木を揺する」（say4.ts の SAY4.shake）"],
  [/動画を(?:1本、)?(?:仕上げ|受け取)|仕上がった動画/, "「ショートを仕上げる・受け取る」（TERMS4.shortDone・shortTake）"],
  [/つぎに覚える芸/, "「つぎの芸」（TERMS4.nextTrick）"],
  [/もうすぐ$/, "「まもなく」（leftAt）"],
];
/** `clock4`（「14:05」だけを返す古い手）を使ってよい画面。島の中の遊びに作り替えている2枚で、作り替えと一緒に消える */
const CLOCK4_LEFT = ["screens/place/Eatery4.tsx", "screens/place/Tower4.tsx"];

/** 割れた言い方が残っていてよい所（作り替え中の宿の台所の1か所。作り替えで消えたら、この行も消す） */
const OTHER_LEFT = new Map([["screens/place/Kitchen4.tsx", 1]]);

/** 画面の字（文字列・埋め込みの字・部品のあいだの字）と、時刻を組む呼び出し */
const PARSED = new Map();
function parse(f, src) {
  const key = `${f}\0${src}`;
  if (PARSED.has(key)) return PARSED.get(key);
  const words = [];
  const calls = [];
  const buttons = [];
  walk(ast(f, src), (n) => {
    if (ts.isStringLiteralLike(n) && !ts.isImportDeclaration(n.parent)) words.push(n.text);
    else if (ts.isTemplateExpression(n)) words.push([n.head.text, ...n.templateSpans.map((s) => s.literal.text)].join("◯"));
    else if (ts.isJsxText(n)) words.push(n.text.trim());
    if (ts.isJsxElement(n) && n.openingElement.tagName.getText() === "button") buttons.push(n.children.map((c) => c.getText()).join("").trim());
    if (ts.isCallExpression(n)) {
      const name = ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : n.expression.getText();
      const says = n.arguments.some((a) => /hour|minute/.test(a.getText()));
      if ((/^toLocale(?:Time|Date)?String$/.test(name) && says) || (name === "padStart" && n.arguments[0]?.getText() === "2") || name === "clock4") calls.push(name);
    }
  });
  const out = { words, calls, buttons };
  PARSED.set(key, out);
  return out;
}

const NOW = Date.UTC(2026, 11, 24, 5, 0); // 日本時間 14:00
const MIN = 60_000;

function run(swap) {
  const bad = { time: [], hand: [], other: [] };
  let n = 0;
  const L = stage4({ swap }).load(LEFT);
  for (const [got, want] of [
    [L.leftAt(NOW + 432 * MIN, NOW), "あと7時間12分"],
    [L.leftAt(NOW + 120 * MIN, NOW), "あと2時間"],
    [L.leftAt(NOW + 9 * MIN + 41_000, NOW), "あと10分"],
    [L.leftAt(NOW + 59_000, NOW), "まもなく"],
    [L.leftAt(NOW - 1, NOW), "まもなく"],
    [L.clockAt(NOW + 5 * MIN), "14:05ごろ"],
    [L.untilAt(NOW + 5 * MIN, NOW), "14:05まで"],
    [L.untilAt(NOW + 24 * 60 * MIN, NOW), "12/25 14:00まで"],
  ]) {
    n++;
    if (got !== want) bad.time.push(`「${want}」のはずが「${got}」`);
  }
  const clock4 = [];
  for (const f of FILES) {
    const at = f.slice(V4.length + 1);
    const { words, calls, buttons } = parse(f, swap.get(f) ?? read(f));
    n += words.length;
    for (const c of calls) {
      if (c === "clock4" && !at.startsWith("words/")) clock4.push(at);
      else if (c !== "clock4" && f !== LEFT && at !== "screens/place/fields4.ts" && !at.startsWith("words/") && !/^(?:story\/script|story\/say4)\.ts$/.test(at)) bad.hand.push(`${at}: ${c} で時刻を組んでいる（story/left.ts の leftAt・clockAt・untilAt を使う）`);
    }
    const split = [];
    for (const w of words) for (const [re, to] of OTHER) if (re.test(w)) split.push(`${at}:「${w.slice(0, 40)}」→ ${to}`);
    const may = OTHER_LEFT.get(at) ?? 0;
    if (split.length > may) bad.other.push(...split);
    else if (split.length < may) bad.other.push(`${at}: 割れた言い方が ${split.length} に減った（OTHER_LEFT の行を消す）`);
    for (const b of buttons) if (/^行き方$|"行き方"/.test(b)) bad.other.push(`${at}: ボタンの「行き方」→「道を出す」（TERMS4.route）`);
  }
  for (const f of new Set(clock4)) if (!CLOCK4_LEFT.includes(f)) bad.hand.push(`${f}: clock4 を使っている（clockAt・untilAt を使う）`);
  for (const f of CLOCK4_LEFT) if (!clock4.includes(f)) bad.hand.push(`${f}: もう clock4 を使っていない（この表の行と fields4.ts の clock4 を消す）`);
  return { ...bad, n };
}

await report({
  title: "ゲームの言葉と時刻の言い方がそろっているか",
  legs: ["time", "hand", "other"],
  run,
  least: 1000,
  controls: [
    ["seconds", "time", LEFT, 'at - now < 60_000 ? "まもなく" :', ""],
    ["hand", "hand", `${V4}/screens/place/Station4.tsx`, "{leftAt(Math.min(x.endsAt, now + total), now)}", '{`あと ${Math.floor((x.endsAt - now) / 60_000)}:${String(Math.ceil((x.endsAt - now) / 1000) % 60).padStart(2, "0")}`}'],
    ["other", "other", `${V4}/screens/Daily4.tsx`, '{wait?.ready ? "受け取る" : TERMS4.route}', '{wait?.ready ? "受け取る" : "行き方"}'],
  ],
});
