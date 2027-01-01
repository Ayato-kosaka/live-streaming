#!/usr/bin/env node
/**
 * 授賞式の中身の決まり（rules.mjs）が、止めるべきものを止め、通すべきものを通すかを見る。
 *   node tools/monthly_review/rules_selftest.mjs     # 0=通った / 1=ずれ
 * 依存なし。2027年1月から後の build_<年月>.mjs が checkRules を呼んでいるかも見る。
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ruleErrors, titleProblem, SINCE, QUIZ_LEVELS, MIN_CANDIDATES } from "./rules.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ng = JSON.parse(readFileSync(join(HERE, "funny_ng.json"), "utf8")).items;
const bad = [];
let n = 0;
const ok = (cond, what) => (n++, cond || bad.push(what));

const good = () => ({
  quiz: QUIZ_LEVELS.map((level) => ({ level })),
  meigen: [{}, {}, {}],
  recap: [{ title: "凍った街で、宿を追い出された" }],
  omake: [{ title: "5つの街のクリスマスマーケットを歩いた" }],
  funny: { categories: [{ msg: "見本の一" }, { msg: "見本の二" }], grandPrix: { winner: { msg: "見本の三" } } },
});
const review = () => ({
  reviewer: "点検",
  date: "2027-01-28",
  candidates: [
    ...["見本の一", "見本の二", "見本の三"].map((msg) => ({ msg, verdict: "笑える" })),
    ...Array.from({ length: MIN_CANDIDATES - 3 - ng.length }, (_, i) => ({ msg: `候補${i}`, verdict: "迷う" })),
    ...ng.map((x) => ({ msg: x.msg, verdict: "滑っている" })),
  ],
});
const run = (edit, month = SINCE) => {
  const d = good();
  const r = review();
  const r2 = edit ? edit(d, r) : r;
  return ruleErrors(month, d, r2 === undefined ? r : r2, ng);
};
const stops = (what, edit) => ok(run(edit).length > 0, `止まらない: ${what}`);

ok(run().length === 0, `正しい中身で止まる: ${run().join(" / ")}`);
stops("クイズが10問", (d) => void (d.quiz = Array.from({ length: 10 }, () => ({ level: 1 }))));
stops("難しさの順が逆", (d) => void d.quiz.reverse());
stops("難しさを書いていない", (d) => void delete d.quiz[6].level);
stops("名言が4つ", (d) => void d.meigen.push({}));
stops("おもしろが4つ", (d, r) => {
  d.funny.categories.push({ msg: "候補0" });
  r.candidates.find((c) => c.msg === "候補0").verdict = "笑える";
});
stops("点検の控えが無い", () => null);
stops("点検していないコメントが入賞", (d) => void (d.funny.grandPrix.winner.msg = "控えに無い"));
stops("「迷う」が入賞", (d) => void (d.funny.grandPrix.winner.msg = "候補0"));
stops("点検が見本を落とせていない", (d, r) => void (r.candidates.at(-1).verdict = "笑える"));
stops("点検に見本を混ぜていない", (d, r) => void r.candidates.splice(-ng.length, ng.length, { msg: "八", verdict: "迷う" }));
stops("候補が少ない", (d, r) => void r.candidates.splice(3, 1));
stops("前に言われたコメントを、書き方を変えて入賞", (d) => void (d.funny.grandPrix.winner.msg = ng[0].msg.replace(/[。、]/g, " ")));
stops("言いかけの見出し", (d) => void (d.omake[0].title = "クリスマスマーケットを、5つの街で"));
ok(titleProblem("クリスマスの市を歩いた") !== null, "「市」を見逃す");
ok(titleProblem("クリスマスの市場を歩いた") === null, "「市場」で止まる");

// 本物の12月の中身: 次の月の決まりなら止まり、12月としては止まらない（公開済みの画面は作り直さない）
const dec = JSON.parse(readFileSync(join(HERE, "2026-12.content.json"), "utf8"));
ok(ruleErrors("2026-12", dec, null, ng).length === 0, "12月の中身が、12月として止まる");
const hit = ruleErrors(SINCE, dec, null, ng).join("\n");
for (const w of ["クイズは7問", "名言・いい話は3つまで", "合わせて3つまで", "入賞させない", "クリスマスの市を、5つの街で", "点検の控えが無い"])
  ok(hit.includes(w), `12月の中身で「${w}」が鳴らない`);
ok(!/recap\[/.test(hit), `12月の6分割の見出しで鳴る:\n${hit}`);

// 次の月の道具が、検査を呼ばずに作られていないか。12月の道具は写しの元なので、そこにも在ること
const builds = readdirSync(HERE).filter((f) => /^build_\d{6}\.mjs$/.test(f) && f >= "build_202612.mjs");
ok(builds.length > 0, "見る道具が無い");
for (const f of builds) ok(/^\s*errs\.push\(\.\.\.checkRules\(MONTH, D\)\);/m.test(readFileSync(join(HERE, f), "utf8")), `${f} が checkRules を呼んでいない`);

for (const b of bad) console.log("✕", b);
console.log(`${bad.length ? "✕" : "○"} 授賞式の中身の決まり ${n}件を見た（ずれ ${bad.length}件）`);
process.exit(bad.length ? 1 : 0);
