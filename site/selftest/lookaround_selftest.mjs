/**
 * 近景の「見わたす」（G-144）のあいだ、**あやとが歩かない**ことの確かめ。
 *
 *     node site/selftest/lookaround_selftest.mjs
 *
 * ## なぜ要るか
 *
 * 2026-12-09、オーナー:「寄りで歩きたい。けど周りが見えないのが辛いから、ひろくの時はジョイスティックで動けはせず、
 * カメラだけ動くようにしたい」（記録 #362）。見わたしは、ジョイスティック・矢印・1本指のドラッグがカメラだけを動かし、
 * あやとはその場に立つ面。歩く口は `scene.ts` に何本も在る（ジョイスティック・矢印・押した先・案内の歩き・決めるボタン）ので、
 * どれか1本に `looking` の止めを書き忘れると、見わたしのまま歩き出す。型の検査もビルドも通るので、字の上で全部の口を見る
 * （ブラウザで歩かないことは `/play` の確かめで見る）。
 *
 * 見るところ:
 * - `setZoom` が小で `looking` を立て、歩いている途中を捨てる（`stopInput`）
 * - 押した先へ歩く `tapAt` と、案内の歩き `walkTo` が、見わたしの間は何もしない
 * - `stepMe` の、ジョイスティック・矢印で歩く分かれ道（`walkIn`）と、押した先へ歩く分かれ道（`follow`）が見わたしを外す
 * - 近景のカメラがあやとを追う分かれ道が見わたしを外す（追うと、動かしたカメラがすぐあやとへ戻る）
 * - Enter・Space の決めるボタンが見わたしの間は押されない。`PlayLayer.tsx` の決めるボタン・話すも、ちかくのときだけ出る
 * - 段を覚えない（歩く画面へ入るときはいつもちかく）。近景を離れたら、ちかくへ戻す
 *
 * ## 対照
 *
 * 見るところごとに、その止めを1つ抜いた写しを作って回し、この確かめが落ちることを見る（落ちなければ効いていない）。
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const scene = read("../components/game/scene.ts");
const play = read("../components/game/PlayLayer.tsx");
const layout = read("../components/game/layout.ts");

/* 正規表現で TS を読まない（`tools/sprites/tsread_selftest.mjs` の決まり）。関数の頭から次の関数の頭までを切り出し、字がそのまま在るかを見る */
function body(src, head) {
  const at = src.indexOf(head);
  if (at < 0) return "";
  const next = src.indexOf("\n  function ", at + head.length);
  return next < 0 ? src.slice(at) : src.slice(at, next);
}

/** [名前, どのファイル, 切り出す頭（null なら全体）, 在るべき字] */
const MUST = [
  ["見わたす（小）で looking を立てる", "scene", "function setZoom(", 'looking = z === "small";'],
  ["見わたすに入ったら歩いている途中を捨てる", "scene", "function setZoom(", "stopInput();"],
  ["押した先へ歩かない（tapAt）", "scene", "function tapAt(", "if (looking) return;"],
  ["案内の歩きをしない（walkTo）", "scene", "function walkTo(", "if (looking) return;"],
  ["ジョイスティック・矢印で歩かない（walkIn）", "scene", "function stepMe(", "const walkIn = canWalk() && !looking;"],
  ["押した先・案内の行き先へ寄らない（follow）", "scene", "function stepMe(", "const follow = !paused && !tr && !talkF && !looking;"],
  ["カメラがあやとを追わない", "scene", null, 'if (!poster && mode === "near" && !tr && !looking) {'],
  ["Enter・Space の決めるボタンが効かない", "scene", null, "if (!paused && !tr && !talkF && !looking && (focus || folkNear)) ev.onAction();"],
  ["住人から話しかけてこない（声かけ）", "scene", null, "!paused && !looking && !me.target && now - landedAt >= CALL_AFTER"],
  ["決めるボタン・話すは、ちかくのときだけ出る", "play", null, '{action && !sheet && !talk && zoom === "big" && ('],
  ["近景を離れたら、ちかくへ戻す", "play", null, 'if (mode === "near") return;\n    setZoom("big");'],
];
/** 在ってはいけない字（段を覚えると、次に歩く画面へ入ったとき見わたしのまま始まる） */
const MUST_NOT = [
  ["段を覚えない（localStorage の鍵）", "layout", "ayato-island-zoom"],
  ["段を覚えない（覚えた段を読む）", "play", "readNearZoom"],
];

function check(files) {
  const miss = [];
  for (const [name, f, head, word] of MUST) {
    const s = head ? body(files[f], head) : files[f];
    if (!s.includes(word)) miss.push(name);
  }
  for (const [name, f, word] of MUST_NOT) if (files[f].includes(word)) miss.push(name);
  return miss;
}

const files = { scene, play, layout };
let bad = 0;
const miss = check(files);
for (const [n] of MUST) console.log(`${miss.includes(n) ? "✕" : "ok"}  ${n}`);
for (const [n] of MUST_NOT) console.log(`${miss.includes(n) ? "✕" : "ok"}  ${n}`);
if (miss.length) bad++;

/* 対照: 止めを1つずつ抜いた写し（字を1か所だけ書き換える）。どれも落ちること */
const BREAK = [
  ["scene", 'looking = z === "small";', "looking = false;"],
  ["scene", "    if (looking) return;\n    /* 近景で島を押しても", "    /* 近景で島を押しても"],
  ["scene", "    if (looking) return;\n    const s = spotOf(id);", "    const s = spotOf(id);"],
  ["scene", "const walkIn = canWalk() && !looking;", "const walkIn = canWalk();"],
  ["scene", "const follow = !paused && !tr && !talkF && !looking;", "const follow = !paused && !tr && !talkF;"],
  ["scene", 'if (!poster && mode === "near" && !tr && !looking) {', 'if (!poster && mode === "near" && !tr) {'],
  ["scene", "!talkF && !looking && (focus || folkNear)", "!talkF && (focus || folkNear)"],
  ["scene", "!paused && !looking && !me.target && now - landedAt >= CALL_AFTER", "!paused && !me.target && now - landedAt >= CALL_AFTER"],
  ["play", '{action && !sheet && !talk && zoom === "big" && (', "{action && !sheet && !talk && ("],
  ["play", 'if (mode === "near") return;\n    setZoom("big");', 'if (mode === "near") return;'],
  ["layout", "export type NearZoom", 'export const NEAR_ZOOM_KEY = "ayato-island-zoom";\nexport type NearZoom'],
];
for (const [f, from, to] of BREAK) {
  const src = files[f];
  const n = src.split(from).length - 1;
  const broken = { ...files, [f]: src.replace(from, to) };
  const caught = n === 1 && check(broken).length > 0;
  const label = from.split("\n")[0].trim().slice(0, 48);
  console.log(`[対照] ${f}: 「${label}」を抜いた写し → ${caught ? "○ 落ちる" : n !== 1 ? `✕ 書き換える字が ${n} か所（1か所のはず）` : "✕ 落ちない（確かめが効いていない）"}`);
  if (!caught) bad++;
}

if (bad) {
  console.log("落ちた");
  process.exit(1);
}
console.log("見わたしのあいだ、あやとは歩かない");
