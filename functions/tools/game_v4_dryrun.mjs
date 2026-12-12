/**
 * **島のくらし Ver.4 への移行の下見**（`docs/island-game-v4-migration.md` 4.3 の3・表3-1 の 5-4）。
 * **書かない。** 写しの JSON を読み、写す件数と表4-2 の突き合わせを、件数だけで出す。
 *
 *     node functions/tools/game_v4_dryrun.mjs <写しの JSON> [移行の時刻 ms]
 *
 * 写しは「道 → 中身」（`gamePlayers/{id}`・`…/jewels/{id}`・`gameIsland/{島}`・
 * `…/shards/{n}`・`gameListings/{id}`）。本番では `python/admin/game_v4_dryrun.py` が
 * 読むだけのクライアントで作って渡す。
 *
 * 出す行は `件数|` で始まる。uid・書類 ID・名前は出さない（読む側の `leaks` でも確かめる）。
 * ジュエルは件数と「指紋が同じか」だけで、数の合計を出さない（投げ銭の額に戻せるため）。
 *
 * 終了コード 0=止まる理由が無く、突き合わせが12行とも通る / 1=止まる理由か落ちた行がある /
 * 2=読めない（`functions/lib` が無い・写しが読めない）。
 */

import {existsSync, readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const LIB = join(HERE, "..", "lib", "game", "v4");
const TAG = "件数|";

/**
 * 読めないので止める。
 * @param {string} why 理由
 */
function blind(why) {
  console.error(`${TAG}下見できません: ${why}`);
  process.exit(2);
}

if (!existsSync(join(LIB, "migrate.js"))) {
  blind("functions/lib が無い（npm --prefix functions run build を先に回す）");
}
const file = process.argv[2];
if (!file) blind("写しの JSON を渡してください");
let snap;
try {
  snap = JSON.parse(readFileSync(file, "utf8"));
} catch (e) {
  blind(`写しが読めない: ${String(e).slice(0, 80)}`);
}
const now = Number(process.argv[3]) || Date.now();

const require = createRequire(import.meta.url);
const M = require(join(LIB, "migrate.js"));
const {ANSWERS} = require(join(LIB, "answers.js"));

const ctx = {now, answers: ANSWERS};
const before = M.measure(snap);
const plan = M.planMigrate(snap, ctx);
const after = M.measure(M.applyPlan(snap, plan));
const checks = M.reconcile(before, after);

const paths = Object.keys(snap);
const count = (re) => paths.filter((p) => re.test(p)).length;
const out = [];
const n = plan.n;
out.push(`答え: U-04=${ANSWERS.U04} U-06=${ANSWERS.U06} U-10=${ANSWERS.U10} ` +
  `M-2=${ANSWERS.M2}（answers.ts）`);
out.push(`書類: 人=${count(/^gamePlayers\/[^/]+$/)}（始めた=${before.started} ` +
  `始めていない=${before.notStarted} 写し済み=${before.v4}） ` +
  `ジュエル=${count(/\/jewels\//)} 島=${count(/^gameIsland\/[^/]+$/)} ` +
  `数え札=${count(/\/shards\//)} 出品=${count(/^gameListings\//)}` +
  `（受け取り前=${before.listings}）`);
/* VM-32: 5-2 と 5-4 で台帳の件数と指紋を比べる（指紋は先頭12字だけ。額には戻せない） */
out.push(`ジュエル: 件数=${before.jewels} 指紋=${before.jewelPrint.slice(0, 12)}`);
out.push(`写す: 人=${n.players} 飛ばす人=${n.playersSkip} 止まる人=${n.playersStop} ` +
  `島=${n.island} 数え札=${n.shards} 出品=${n.listings}`);
const stops = [...new Set(plan.stops)].sort();
out.push(`止まる理由: ${stops.length} 種類${stops.length ? `（${stops.join(" ")}）` : ""}`);
out.push(`57行: 変換が通る行=${plan.rows.length} ＋ 移行で書かない行=${M.NOT_WRITTEN.length}` +
  ` / ${M.rowsFor(ANSWERS).length}`);
if (!stops.length) {
  let trips = 0;
  let dishes = 0;
  let harvest = 0;
  let refundPeople = 0;
  for (const d of Object.values(plan.writes)) {
    if (!d || !d.legacy || d.legacy.from === undefined || !d.uid) continue;
    trips += d.legacy.trips ?? 0;
    dishes += d.legacy.dishes ?? 0;
    harvest += Object.values(d.legacy.harvest ?? {}).reduce((s, x) => s + x, 0);
    if ((d.legacy.refund ?? 0) > 0) refundPeople += 1;
  }
  out.push(`進んでいる用事: 冒険→旅=${trips} 調理→皿=${dishes} 収穫の個数=${harvest}`);
  out.push(`払い戻し: 人=${refundPeople}`);
}
for (const c of checks) {
  /* ジュエルの指紋の字そのものは出さない（同じか違うかだけ） */
  out.push(`突き合わせ ${c.id}: ${c.ok ? "通る" : "落ちる"}（${c.why}）`);
}
for (const line of out) console.log(`${TAG}${line}`);
process.exit(stops.length || checks.some((c) => !c.ok) ? 1 : 0);
