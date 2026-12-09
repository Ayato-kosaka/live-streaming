/**
 * 表紙の島から**歩く画面へ降りられて、引きへ戻れるか**の確かめ。
 *
 *     node site/selftest/gamelive_selftest.mjs
 *
 * ## なぜ要るか
 *
 * 2026-12-10、オーナー:「トップページから歩けなくなったよ？」。第2版で引きの場所の札とメニューを外したとき、
 * 同じ並びにあった「島を歩く」（引き → 近景）・暗転の幕・「島をながめる」（近景 → 引き）のボタンまで消していた。
 * 型の検査もビルドも通るので、**押す口が無くなったことは誰も気づかない**。そこで、`GameLive.tsx` の画面に
 * この3つが描かれているかを、字の上で確かめる（ブラウザの確かめは重い見張りの gamecheck-C が持つ）。
 *
 * ## 対照
 *
 * わざと「島を歩く」を抜いた写しでも回し、この確かめが落ちることを見る（落ちなければ確かめが効いていない）。
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const src = readFileSync(fileURLToPath(new URL("../components/game/GameLive.tsx", import.meta.url)), "utf8");

/** 画面（JSX）に、押す口が描かれているか。[名前, 探す字] */
const MUST = [
  ["島を歩く（引き → 近景）", 'className={busy ? "gi-walk is-busy" : "gi-walk"}'],
  ["島を歩くで近景を頼む", 'setWant("near")'],
  ["島をながめる（近景 → 引き）", 'className="gi-look"'],
  ["島をながめるで引きを頼む", 'setWant("far")'],
  ["じゅんび中の暗転の幕", 'className="gi-veil"'],
];

/* 正規表現で TS を読まない（`tools/sprites/tsread_selftest.mjs` の決まり）。字がそのまま在るかだけを見る */
const check = (s) => MUST.filter(([, word]) => !s.includes(word)).map(([n]) => n);

let bad = 0;
const miss = check(src);
for (const [n] of MUST) console.log(`${miss.includes(n) ? "✕" : "ok"}  ${n}`);
if (miss.length) bad++;

/* 対照: 島を歩くのボタンを抜いた写し */
const from = src.indexOf("{/* 島を歩く（全景の下のまん中）");
const to = from < 0 ? -1 : src.indexOf("</button>", from);
const broken = from < 0 || to < 0 ? src : src.slice(0, from) + src.slice(to + "</button>".length);
const caught = broken !== src && check(broken).length > 0;
console.log(`[対照] 島を歩くを抜いた写し → ${caught ? "○ 落ちる" : "✕ 落ちない（確かめが効いていない）"}`);
if (!caught) bad++;

if (bad) {
  console.log("落ちた");
  process.exit(1);
}
console.log("通る");
