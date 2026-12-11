/**
 * 住人と同じ人が島に居るあいだ、**その住人を出さない**ことの確かめ（G-102・決定の記録 0073）。
 *
 *     node site/selftest/twins_selftest.mjs
 *
 * 終了コード 0=通った / 1=止めが抜けている / 2=対照が効いていない（書き換える字が見つからない・抜いても落ちない）。
 *
 * ## なぜ要るか
 *
 * 2026-12-11、オーナーの指摘: 住人の本人がログインすると、街にその人の住人（NPC）も居て二重になる（記録 #369）。
 * 同じ人が2人に見える道は2本ある。(a) 本人の画面: 本人の姿と、本人の住人。(b) ほかの人の画面: 近景で歩いて見える
 * その人と、その人の住人。(b) は 0064 から `setWalkers` が隠していたが、(a) を隠す口が無かった。
 * 隠す・戻すの口は `scene.ts` に何本も在る（本人を受ける・歩く人を受ける・住人の絵が届く・話し終わる）ので、
 * どれか1本で隠しを書き忘れると、型の検査もビルドも通ったまま二重に戻る。字の上で全部の口を見る
 * （描かれた数は `tools/sprites/gamecheck-walkers.mjs` が2つのタブで数える）。
 *
 * 見るところ:
 * - 隠すかの判定が、本人の絵と歩いて見える人の絵の両方を見て、話している・話しに近づいている住人を外す
 * - 本人を受けたとき（`setSelf`）・歩く人を受けたとき（`setWalkers`）・話し終わったとき（`talkEnd`）に隠し直す
 * - 住人の絵が届いたとき、同じ人なら出さない（絵が印より後に届くと、二重に戻る）
 * - 画面（`PlayLayer.tsx`）が、本人と結び付いた住人（姿と同じ引き当て `charId`）を描き手へ渡す
 *
 * ## 対照
 *
 * 見るところごとに、その止めを1つ抜いた写しを作って回し、この確かめが落ちることを見る（落ちなければ効いていない）。
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const files = {
  scene: read("../components/game/scene.ts"),
  play: read("../components/game/PlayLayer.tsx"),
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
  ["本人の絵と歩いて見える人の絵の両方で隠す", "scene", null, "(f.icon === selfIcon || walkerIcons.has(f.icon)) && !f.talk && !f.hold"],
  ["同じ人の住人は出さない（showFolk）", "scene", "function showFolk(", "if (isTwin(f)) f.box.visible = false;"],
  ["同じ人でなくなった住人は戻す（showFolk）", "scene", "function showFolk(", "else if (f.fig.texture !== Texture.EMPTY && !f.box.visible) f.box.visible = true;"],
  ["住人の絵が届いても、同じ人なら出さない", "scene", null, "box.visible = !isTwin(v);"],
  ["歩く人を受けたら隠し直す（setWalkers）", "scene", "function setWalkers(", "walkerIcons = new Set([...walkers.values()].map((v) => v.icon));\n    showFolk();"],
  ["話し終わったら隠し直す（talkEnd）", "scene", "function talkEnd(", "showFolk();"],
  ["本人を受けたら隠し直す（setSelf）", "scene", null, "setSelf(icon) {\n      selfIcon = icon;\n      showFolk();"],
  ["画面が本人と結び付いた住人を渡す", "play", null, "scene.current?.setSelf(charId ?? null);"],
];

function check(f) {
  const miss = [];
  for (const [name, k, head, word] of MUST) {
    const s = head ? body(f[k], head) : f[k];
    if (!s.includes(word)) miss.push(name);
  }
  return miss;
}

let bad = 0;
const miss = check(files);
for (const [n] of MUST) console.log(`${miss.includes(n) ? "✕" : "ok"}  ${n}`);
if (miss.length) bad = 1;

/* 対照: 止めを1つずつ抜いた写し（字を1か所だけ書き換える）。どれも落ちること */
const BREAK = [
  ["scene", "(f.icon === selfIcon || walkerIcons.has(f.icon))", "walkerIcons.has(f.icon)"],
  ["scene", "(f.icon === selfIcon || walkerIcons.has(f.icon))", "f.icon === selfIcon"],
  ["scene", "&& !f.talk && !f.hold;", ";"],
  ["scene", "if (isTwin(f)) f.box.visible = false;", "if (isTwin(f)) {}"],
  ["scene", "box.visible = !isTwin(v);", "box.visible = true;"],
  ["scene", "walkerIcons = new Set([...walkers.values()].map((v) => v.icon));\n    showFolk();", "showFolk();"],
  ["scene", "talkF = null;\n    /* 話しているあいだ隠さなかった同じ人の住人を、話し終わったら隠す */\n    showFolk();", "talkF = null;"],
  ["scene", "selfIcon = icon;\n      showFolk();", "showFolk();"],
  ["play", "scene.current?.setSelf(charId ?? null);", "void charId;"],
];
let drill = 0;
for (const [k, from, to] of BREAK) {
  const n = files[k].split(from).length - 1;
  const broken = { ...files, [k]: files[k].replace(from, to) };
  const caught = n === 1 && check(broken).length > 0;
  const label = from.split("\n")[0].trim().slice(0, 48);
  console.log(`[対照] ${k}: 「${label}」を抜いた写し → ${caught ? "○ 落ちる" : n !== 1 ? `✕ 書き換える字が ${n} か所（1か所のはず）` : "✕ 落ちない（確かめが効いていない）"}`);
  if (!caught) drill++;
}

if (drill) {
  console.log("対照が効いていない");
  process.exit(2);
}
if (bad) {
  console.log("落ちた: 同じ人が2人に見える口がある");
  process.exit(1);
}
console.log("住人と同じ人が島に居るあいだ、その住人は出さない");
