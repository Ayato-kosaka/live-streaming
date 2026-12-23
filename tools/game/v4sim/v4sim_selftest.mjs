/**
 * 島のくらし Ver.4 の数値の試算（`tools/game/v4sim/`）を、依存なしの node だけで確かめる。
 *
 *     node tools/game/v4sim/v4sim_selftest.mjs
 *
 * 0＝ぜんぶ通った / 1＝見つかった（制約が落ちた・表が欠けた） / 2＝数えるものが無い（対照が効かない・測れない）。
 *
 * `python/selftest_runner.py` の MJS_ROOTS に `tools/game/v4sim` を足してあるので、PR ごとに走る。
 *
 * ## 何を見るか
 *
 *   1. **同じ種なら同じ結果**（2回回して突き合わせる）
 *   2. **K-01 からいちばん大きい番号まで、外した番号（`REMOVED`）を除いて欠けずに在る**（`k.mjs`）。外した番号は
 *      使い直さない。試作で確定のものは仮の範囲を持つ
 *   3. **制約と対照が揃っている**: 制約ごとに対照が1つ以上・`k.mjs` が名指す制約が在る・(a)〜(k) が全部制約になっている。
 *      どの制約にも効かない K は、ほかに確かめる場所（`check`）を名指す
 *   4. **素の値で全部の制約が合格**（落ちたら 1。数値の仕様 3章と食い違う）
 *   5. **対照が狙いどおりに落ちる**: `BREAK=` の値で、狙った制約が落ち、ほかは落ちない（申告した結びつきだけは一緒に
 *      落ちてよい）。狙いが落ちない対照は、測りが数えていない（2）
 *   6. **数値の仕様の表が揃っている**: `docs/island-game-v4-balance.md` の 2章に全部の K、1章に BAL の全部
 *   0. **ゲームから焼いた2枚の表が、いまのゲームと同じ**: 歩く秒の表（`walk.gen.mjs`。島の置き場・道・場所ごとの食材）と、
 *      中身の表（`list.gen.mjs`。都市・料理・お店の料理・名所と、名所に効くもの）。直したのに焼き直していなければ 1
 *   8. **仕様の本体の表28-1 の「何を決める値か」が `k.mjs` の `what` と一字違わず同じ**（`docs/island-game-v4.md` 28章。
 *      `what` は実装の写し〈`*.gen.ts`〉にも渡るので、表を `what` に合わせる。外した番号の行は見ない。行が無いのも落とす）
 *   7. **試作で確定の値は、仮の範囲の端でも全部の制約が合格する**（`k.mjs` の `edges` を1つずつ当てる。落ちたら 1。
 *      種1つで落ちた端は、素の値と同じ種2つで測り直して決める。
 *      端を持たない試作の値は名前を出す。試算に入らず実装の自己テストで確かめる値〈`check` を持つ〉は別に出す）
 *
 * 対照が効かないときは、数を出さずに 2 で止まる（`docs/island-standards.md` §15。0件はいちばん合格に見える）。
 */

import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cloneK, K_IDS, REMOVED } from "./k.mjs";
import { CHECKS, BREAKS, evaluate, runBreak } from "./checks.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DOC = join(HERE, "..", "..", "..", "docs", "island-game-v4-balance.md");
const SPEC = join(HERE, "..", "..", "..", "docs", "island-game-v4.md");

const problems = [];
const noCount = [];
const say = (ok, msg) => console.log(`${ok ? "ok  " : "NG  "} ${msg}`);

// 0. ゲームから焼いた2枚の表が、いまのゲームと同じ（道具の名前は略さずに書く。`python/watch_census_selftest.py` が字で繋がりを数える）
for (const [tool, what] of [["walk.mjs", "歩く秒の表（walk.gen.mjs）が島の道・置き場・食材"], ["list.mjs", "中身の表（list.gen.mjs）がゲームの都市・料理・お店の料理・名所"]]) {
  const r = spawnSync(process.execPath, [join(HERE, tool)], { encoding: "utf8" });
  const ok = r.status === 0;
  say(ok, `試算の${what}と${ok ? "同じ" : `違う・読めない: ${(r.stdout + r.stderr).trim().split("\n").pop()}`}`);
  if (!ok) problems.push(`${tool} の焼いた表が古い（node tools/game/v4sim/${tool} --write）`);
}
// 1. 同じ種なら同じ結果
const base = evaluate(cloneK());
{
  const same = JSON.stringify(base) === JSON.stringify(evaluate(cloneK()));
  say(same, "同じ種で2回回して、同じ表になる");
  if (!same) problems.push("決まった種で結果が揺れる");
}

// 2. K-01 からいちばん大きい番号まで
{
  // K-01 から、いちばん大きい番号まで欠けずに在る（番号は振り直さない。意味が変わった K は新しい番号を足し、古い番号は
  // `retired`〈廃止予定。実装の手直しで外す〉を付けて残す。外したら `REMOVED` に移し、その番号は使い直さない）
  const top = Math.max(67, ...K_IDS.map((x) => Number(x.slice(2))));
  const want = Array.from({ length: top }, (_, i) => `K-${String(i + 1).padStart(2, "0")}`).filter((x) => !(x in REMOVED));
  const missing = want.filter((x) => !K_IDS.includes(x));
  const extra = K_IDS.filter((x) => !want.includes(x));
  const k = cloneK();
  /* 外した番号の置き換え先は、いま在る K でなければならない（置き換え先も外したら、行き先を書き直す） */
  const lost = Object.entries(REMOVED).filter(([, to]) => !K_IDS.includes(to)).map(([id, to]) => `${id}→${to}`);
  extra.push(...lost);
  const bad = K_IDS.filter((id) => {
    const e = k[id];
    if (!e.what || e.value === undefined || !e.basis) return true;
    if (e.how !== "試算で確定" && e.how !== "試作で確定") return true;
    return e.how === "試作で確定" && !e.range;
  });
  say(!missing.length && !extra.length && !bad.length, `K の表 ${K_IDS.length} 件・外した番号 ${Object.keys(REMOVED).length} 件（欠け ${missing.length}・余り ${extra.length}・書きかけ ${bad.length}）`);
  if (missing.length || extra.length || bad.length) problems.push(`K の表: 欠け ${missing.join(" ")} 余り ${extra.join(" ")} 書きかけ ${bad.join(" ")}`);
}

// 3. 制約と対照
{
  const ids = new Set(CHECKS.map((c) => c.id));
  const noBreak = CHECKS.filter((c) => !BREAKS[c.id]).map((c) => c.id);
  const k = cloneK();
  const dangling = [...new Set(K_IDS.flatMap((id) => k[id].bal))].filter((b) => !ids.has(b));
  const letters = new Set(CHECKS.map((c) => c.letter).filter(Boolean));
  const lackLetters = "abcdefghijk".split("").filter((x) => !letters.has(x));
  const unlinked = K_IDS.filter((id) => !k[id].bal.length && !k[id].check && !k[id].retired);
  const ok = !noBreak.length && !dangling.length && !lackLetters.length && !unlinked.length;
  say(ok, `制約 ${ids.size}・対照の無い制約 ${noBreak.length}・在らない制約を名指す K ${dangling.length}・制約になっていない (a)〜(k) ${lackLetters.length}・どの制約にも効かない K ${unlinked.length}`);
  if (!ok) problems.push(`制約と対照: 対照なし ${noBreak.join(" ")} 宙に浮いた名指し ${dangling.join(" ")} 無い項目 ${lackLetters.join(" ")} 効かない K ${unlinked.join(" ")}`);
}

// 4. 素の値
const baseFails = new Set(base.filter((r) => !r.ok).map((r) => r.id));
say(!baseFails.size, `素の値で ${base.length} の制約のうち ${base.length - baseFails.size} が合格`);
if (baseFails.size) problems.push(`素の値で落ちた制約: ${[...baseFails].join(" ")}`);

// 5. 対照
{
  const res = Object.keys(BREAKS).map((id) => runBreak(id, baseFails));
  const dead = res.filter((r) => !r.targetFailed).map((r) => r.id);
  const wide = res.filter((r) => r.targetFailed && !r.ok).map((r) => `${r.id}（ほかに ${r.extra.join("・")}）`);
  say(!dead.length && !wide.length, `対照 ${res.length}: 狙いどおり ${res.filter((r) => r.ok).length}・狙いが落ちない ${dead.length}・ほかも落とす ${wide.length}`);
  if (dead.length) noCount.push(`狙いが落ちない対照: ${dead.join(" ")}`);
  if (wide.length) problems.push(`ほかの制約も落とす対照: ${wide.join(" ")}`);
}

// 6. 数値の仕様の表
{
  if (!existsSync(DOC)) {
    say(false, "docs/island-game-v4-balance.md が無い");
    problems.push("数値の仕様が無い");
  } else {
    const md = readFileSync(DOC, "utf8");
    const ch = (n) => { const m = md.split(/\n## /).find((x) => x.startsWith(`${n}.`) || x.startsWith(`${n}章`)); return m ?? ""; };
    const ch1 = ch(1), ch2 = ch(2);
    const kMiss = K_IDS.filter((id) => !new RegExp(`^\\| ${id} \\|`, "m").test(ch2));
    const bMiss = CHECKS.map((c) => c.id).filter((id) => !new RegExp(`\\| ${id} \\|`).test(ch1));
    say(!kMiss.length && !bMiss.length, `数値の仕様: 2章の K ${K_IDS.length - kMiss.length}/${K_IDS.length}・1章の制約 ${CHECKS.length - bMiss.length}/${CHECKS.length}`);
    if (kMiss.length || bMiss.length) problems.push(`数値の仕様の表の欠け: ${[...kMiss, ...bMiss].join(" ")}`);
  }
}

// 8. 仕様の本体の表28-1 と what
{
  if (!existsSync(SPEC)) {
    say(false, "docs/island-game-v4.md が無い");
    problems.push("仕様の本体が無い");
  } else {
    const md = readFileSync(SPEC, "utf8");
    const k0 = cloneK();
    const rows = new Map();
    for (const line of md.split("\n")) {
      const m = line.match(/^\| (K-\d+) \| ([^|]*) \|/);
      if (m) rows.set(m[1], m[2]);
    }
    const bad = K_IDS.filter((id) => rows.get(id) !== k0[id].what);
    say(!bad.length, `仕様の本体の表28-1: 何を決める値か ${K_IDS.length - bad.length}/${K_IDS.length} が k.mjs の what と同じ`);
    if (bad.length) problems.push(`表28-1 と what の食い違い: ${bad.map((id) => `${id}（表「${rows.get(id) ?? "行が無い"}」／what「${k0[id].what}」）`).join(" ")}`);
  }
}

// 7. 仮の範囲の端
{
  const k0 = cloneK();
  const tried = [], bad = [], noEdge = [], elsewhere = [];
  for (const id of K_IDS) {
    const e = k0[id];
    if (e.how !== "試作で確定" || e.retired) continue;
    if (!e.edges) { (e.check ? elsewhere : noEdge).push(id); continue; }
    for (const edge of e.edges) {
      /* オーナーが確定した欄（fixed）は、端で動かさない（動かすと、確定した値の外を確かめてしまう） */
      const moved = Object.keys(edge).filter((x) => e.fixed?.keys.includes(x));
      if (moved.length) { bad.push(`${id} ${JSON.stringify(edge)} → 確定した欄 ${moved.join("・")} を動かしている`); continue; }
      const k = cloneK();
      if (k[id].value !== null && typeof k[id].value === "object" && !Array.isArray(k[id].value)) Object.assign(k[id].value, edge);
      else k[id].value = edge;
      const failsOf = (quick) => evaluate(k, quick).filter((r) => !r.ok).map((r) => r.id);
      /* 速く見る回は、島を種1つで回す。落ちた端だけ、合否を決める本来の回し方（種2つ）で測り直す（線は変えない） */
      const fails = failsOf(true).length ? failsOf(false) : [];
      tried.push(id);
      if (fails.length) bad.push(`${id} ${JSON.stringify(edge)} → ${fails.join("・")}`);
    }
  }
  say(!bad.length, `仮の範囲の端 ${tried.length} 通り（K ${new Set(tried).size} 件）: 落ちた ${bad.length}・端を持たない試作の値 ${noEdge.join("・") || "なし"}・実装の自己テストで確かめる値 ${elsewhere.join("・") || "なし"}`);
  if (bad.length) problems.push(`仮の範囲の端で落ちた: ${bad.join(" / ")}`);
}

if (noCount.length) {
  console.log(`\n数えるものが無い（2）: ${noCount.join(" / ")}`);
  process.exitCode = 2;
} else if (problems.length) {
  console.log(`\n見つかった（1）:\n- ${problems.join("\n- ")}`);
  process.exitCode = 1;
} else {
  console.log("\nぜんぶ通った（0）");
  process.exitCode = 0;
}
