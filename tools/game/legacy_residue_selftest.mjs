/**
 * **公開の切り替えの前に 0 にするもの（`legacy_residue.mjs`）の、毎 PR の歯止めと、見分けの対照。**
 * （`docs/island-game-v4-screens.md` VU-62・VU-12。`docs/island-standards.md` §36.8・§36.5・§15）
 *
 *     node tools/game/legacy_residue_selftest.mjs
 *
 * 終了コード 0=通った / 1=落ちた（基準より増えた区分が在る・見分けが効いていない） / 2=数えられない。
 *
 * ## 歯止め
 *
 * いまは旧版の残りがまだ在るので、0 を求めると master が赤いままになる。だから**区分ごとに、基準
 * （`legacy_residue.base.json`）より増えたら赤**にする。減ったら `node tools/game/legacy_residue.mjs --lower` で
 * 基準を下げる（0 にする担当が下げていく）。公開の切り替えには、道具を引数なしで回して 0 で終わることが要る
 * （道具の頭）。
 *
 * ## 対照（§15。見分けの数だけ）
 *
 * 本物の字に1行だけ足した写し（読み手の差し替え。リポジトリには1バイトも書かない）で数え直し、狙った区分だけが
 * 1つ増えて歯止めが落ちることを見る。逆側（コメントの中・検証用の画面どうしの import は数えない）と、
 * 数えられないときに数字を出さずに 2 で落ちることも見る。
 */

import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {ALERT_API, ALERT_READERS, Blind, KINDS, REPO, census, loadIsland, overBase, readBase} from "./legacy_residue.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOL = join(HERE, "legacy_residue.mjs");

let bad = 0;
const ok = (good, name, why = "") => {
  if (!good) bad += 1;
  console.log(`  ${good ? "ok" : "NG"}   ${name}${good || !why ? "" : ` — ${why}`}`);
};
const blind = (why) => {
  console.error(`見張れません: ${why}`);
  process.exit(2);
};
const countOf = (r) => Object.fromEntries(KINDS.map(([id]) => [id, r.kinds[id].items.length]));
const read = (rel) => readFileSync(join(REPO, rel), "utf8");

/* ================================================================ 本物 */

let real;
let base;
let island;
try {
  island = await loadIsland();
  real = await census();
  base = readBase();
} catch (e) {
  blind(e instanceof Blind ? e.message : String(e?.stack ?? e).slice(0, 300));
}
const now = countOf(real);

console.log("# 公開の切り替えの前に 0 にするもの（区分ごとの いま / 基準）");
for (const [id, label] of KINDS) console.log(`  ${label}: ${now[id]} / ${base[id]}`);
console.log(`  見たファイル: 遊ぶ画面 ${real.seen.screen} 本・遊び方 ${real.seen.play} 本・Ver.4 の置き場 ${real.seen.v4} 本`);

console.log("\n# 歯止め");
const over = overBase(real.kinds, base);
ok(!over.length, "どの区分も基準より増えていない",
  over.map((o) => `${o.label} ${o.base} → ${o.now}`).join("・"));
const lost = KINDS.flatMap(([id]) => real.kinds[id].items)
  .filter((it) => !Number.isInteger(it.line) || it.line < 1 || !read(it.file).split("\n")[it.line - 1]);
ok(!lost.length, "数えた残りは、どれも在るファイルの在る行を指す", lost.slice(0, 3).map((it) => `${it.file}:${it.line}`).join("・"));
ok(real.seen.screen >= 10 && real.seen.v4 >= 10 && real.seen.play >= 2, "見たファイルの数が、数えられる大きさ",
  JSON.stringify(real.seen));

/* ================================================================ 対照 */

/** 本物の字の終わりに1行足した写し */
const plus = (rel, line) => ({[rel]: `${read(rel)}\n${line}\n`});
const V4 = "site/components/game/v4";
const withDecor = (art) => ({...island, decor: [...island.decor, {art, x: 100, y: 100, zone: "harbor"}]});
/**
 * アラートへ渡す口と、アラートで重ねるところの全部から、1つの語（`pet`・`item`）を消した写し。
 * 外部の連携は「読んでいない」ことを数えるので、読まなくなった写しで1つ増える。
 */
const withoutWord = (word) => Object.fromEntries([ALERT_API, ...ALERT_READERS]
  .filter((rel) => { try { read(rel); return true; } catch { return false; } })
  .map((rel) => [rel, read(rel).replace(new RegExp(`\\b${word}\\b`, "g"), `${word}X`)]));

/**
 * 対照: [名前, 差し替え, 増える区分（null は増えない）, 増え方]
 * 増え方の既定は +1。外部の連携は、アラートが連れて歩く子・手に持つ品を読むようになって 0 になったので、
 * 「読まなくなったら1つ増える」で見分けを確かめる（2026-12-15。前は2つとも残りで「読むようになったら1つ減る」だった）
 */
const DRILLS = [
  ["島の定義に旧版の飾り（冒険の門）を1つ足す", {island: withDecor("adventure-gate")}, "island"],
  ["島の層が V3 のかまどの輪（STOVES）を描く", {overlay: plus(`${V4}/Isle4.tsx`, "export const RING = STOVES.length;")}, "island"],
  ["メニューに借りた絵（応援所の案内鳥）を1枚足す", {overlay: plus(`${V4}/Menu4.tsx`, 'export const BIRD = "/tip/bird-receive.webp";')}, "art"],
  ["島の層が旧版の絵の鍵（動物病院）を引く", {overlay: plus(`${V4}/Isle4.tsx`, 'export const VET = "vet-clinic";')}, "art"],
  ["島の層に旧版の字（野鳥冒険）を出す", {overlay: plus(`${V4}/Isle4.tsx`, 'export const SAY = "野鳥冒険に行こう";')}, "words"],
  ["物語の板が旧版の字の表（words.ts）を読む", {overlay: plus(`${V4}/story/Talk.tsx`, 'import { NAMES as OLD } from "../../words";')}, "words"],
  ["遊び方の字に版を分ける定数を戻す", {overlay: plus("site/content/play.ts", "export const PLAY_VERSION = 4 as 3 | 4;")}, "howto"],
  ["遊び方の面に島の絵の写し（建物）を戻す", {overlay: plus("site/app/play/page.tsx", 'export const X = <Stand k="kitchen-plaza" />;')}, "howto"],
  ["遊び方の字に旧版の字（園芸）を戻す", {overlay: plus(`${V4}/play4.ts`, 'export const OLD = "園芸";')}, "howto"],
  ["遊び方の面に図の外の絵（島の料理の絵）を置く", {overlay: plus("site/app/play/page.tsx", 'export const DISH = <img src="/game/dish/assassins-pasta.webp" alt="" />;')}, "howto"],
  ["遊び方の面が島の絵を鍵で引く", {overlay: plus("site/app/play/page.tsx", 'export const HUT = gameSize("kitchen-plaza");')}, "howto"],
  ["アラートへ渡す口が、連れて歩く子（wearing.pet）を読まなくなる", {overlay: withoutWord("pet")}, "external"],
  ["アラートへ渡す口が、手に持つ品（wearing.item）を読まなくなる", {overlay: withoutWord("item")}, "external"],
  ["Bench 以外の画面が検証用の画面を import する", {overlay: plus(`${V4}/Menu4.tsx`, 'import CookBench from "./CookBench";')}, "bench"],
  ["新しい画面の置き場から検証用の画面を import する", {overlay: {[`${V4}/screens/Probe.tsx`]: 'import LevelBench from "../LevelBench";\nexport default LevelBench;\n'}}, "bench"],
  /* 逆側: 数えないもの */
  ["コメントの中の旧版の字と import は数えない",
    {overlay: plus(`${V4}/Isle4.tsx`, '/* 野鳥冒険・かまど */ // import X from "./CookBench"; "vet-clinic"')}, null],
  ["検証用の画面どうしの import は数えない", {overlay: plus(`${V4}/ProtoBench.tsx`, 'import X from "./CookBench";')}, null],
  ["遊び方の面の写し（/play/fig/）・挿し絵（/play/art/）・メニューのアイコンと、道しるべの札の絵は数えない",
    {overlay: plus("site/app/play/page.tsx", 'export const F = <img src="/play/fig/start.webp" alt="" />;\nexport const A = <img src="/play/art/cover.webp" alt="" />;\nexport const M = <img src="/game/ui/menu4/walk-128.webp" alt="" />;\nexport const T = <img className="tile-icon" src="/sprites/signpost.webp" alt="" />;')}, null],
];

console.log("\n# 対照: 1行足した写しで数え直すと、狙った区分だけが動く");
for (const [name, o, kind, step = 1] of DRILLS) {
  let r;
  try {
    r = countOf(await census(o));
  } catch (e) {
    ok(false, name, `数えられない: ${String(e?.message ?? e).slice(0, 160)}`);
    continue;
  }
  const moved = KINDS.map(([id]) => id).filter((id) => r[id] !== now[id]);
  if (!kind) {
    ok(!moved.length, name, `動いた区分: ${moved.join("・")}`);
    continue;
  }
  const good = moved.length === 1 && moved[0] === kind && r[kind] - now[kind] === step;
  ok(good, `${name} → ${KINDS.find(([id]) => id === kind)[1]} が ${step > 0 ? "+" : ""}${step}`,
    `動いた区分: ${moved.map((id) => `${id} ${now[id]}→${r[id]}`).join("・") || "なし"}`);
  if (step > 0) {
    /* 歯止めが、その区分だけで落ちる */
    const fake = {kinds: Object.fromEntries(KINDS.map(([id]) => [id, {items: Array(r[id]).fill(0)}]))};
    const red = overBase(fake.kinds, {...now}).map((x) => x.id);
    ok(red.join() === kind, `　その写しでは歯止めが ${kind} だけで落ちる`, `落ちた区分: ${red.join("・") || "なし"}`);
  }
}

console.log("\n# 対照: 数えられないときは、数字を出さずに落ちる");
try {
  await census({overlay: {[`${V4}/Isle4.tsx`]: "export {};\n"}});
  ok(false, "入口の画面から何も届かない（import をたどれない）と Blind", "数え終えてしまった");
} catch (e) {
  ok(e instanceof Blind, "入口の画面から何も届かない（import をたどれない）と Blind", String(e));
}

console.log("\n# 道具をそのまま回す（終了コード）");
const run = (args) => {
  try {
    return {code: 0, out: execFileSync(process.execPath, [TOOL, ...args], {cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"]})};
  } catch (e) {
    return {code: e.status ?? -1, out: String(e.stdout ?? "")};
  }
};
const total = Object.values(now).reduce((a, b) => a + b, 0);
const ratchet = run(["--ratchet"]);
ok(ratchet.code === 0, "--ratchet は 0 で終わる（基準より増えていない）", `終了コード ${ratchet.code}`);
const gate = run([]);
ok(gate.code === (total ? 1 : 0), `引数なし（切り替えの関所）は、残り ${total} 件なら ${total ? 1 : 0} で終わる`, `終了コード ${gate.code}`);
const json = run(["--json"]);
let parsed = null;
try {
  parsed = JSON.parse(json.out);
} catch {
  parsed = null;
}
ok(!!parsed && KINDS.every(([id]) => parsed.kinds?.[id]?.items?.length === now[id]), "--json の件数が、数えた件数と同じ");

console.log(`\n落ちた ${bad}`);
process.exit(bad ? 1 : 0);
