/**
 * 島のくらし Ver.4 の試作のミニゲーム3つ（`site/components/game/v4/`）の、判定の決まりの確かめ。
 *
 *     node site/selftest/gamev4_selftest.mjs
 *     BREAK=restart node site/selftest/gamev4_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は8本）
 *
 *  1. cook-judge  クッキングの合図の判定（ちょうど・間に合った・逃した。K-28 の幅と、習熟度で広がること）と、合図の数・1回の長さ（K-27）
 *  2. cook-star   出来から星（K-30）・習熟度の上限（K-52）・逃した数で失敗（K-29。数値の仕様の「2つ逃すと失敗」）
 *  3. cook-leave  合図が出ているあいだに離れたら、その合図は逃した扱い。まだ出ていない合図は残り、時計は進まない（V-X08-4）
 *  4. photo-best  撮影の1回の星（K-40）と、3回のいちばん良い出来を採ること・上限（V-C06-4・V-C06-5）。
 *                 カメラの速さが正（`tools/game/v4sim/k.mjs` の K-40 cameraSpeed・cameraSlowPerLevel）と同じ
 *  5. photo-fail  3回とも失敗なら写真は無く、正体を明かさない。1回でも成功なら明かす（V-C06-4）
 *  6. quiz-score  クイズの段階の点（K-35: 正しい項目 +1・誤り −1、0〜正しい項目の数）と星。全部まちがえても星1（V-C05-4）
 *  7. quiz-stock  問題の在庫: 1品 K-36 の下限以上・A と B の両方・根拠のファイルと節が在る・視聴者さんを指す字が無い・
 *                 問題の数・選択肢・1問の制限時間が正（k.mjs の K-34）と同じ・
 *                 機械の検査（`auditQuestion`）が悪い問題を落とす・出す問題の引き方（A と B・選択肢の数・直近を避ける）
 *  8. resume      途中で離れて開き直すと、同じ1回の続きになる（3つとも）。中身（合図の並び・撮る対象・問いと選択肢）は
 *                 引き直さず、判定の済んだ段を保ち、材料・機会・席は重ねて使わない。終えるまで次の1回を始めない（V-X08-4）
 *
 * 部品の TS を**その場で tsc に通して**動かす（`farm_selftest.mjs` と同じ手）。写しを置くと、本体を直したのに確かめが古いまま通る。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 下の `CONTROLS` が、守りを1つずつ外した写しを組み、狙った足だけが落ちて、ほかの足は通ることを見る。
 * `BREAK=<名前>` を渡すと、その写しだけで回して終了コード 1 を返す（手で赤を見るため）。
 * いちばん大事なのは `restart`（終わっていない1回を無視して、新しい1回を作る＝離れて最初からやり直せる穴）。
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
const V4 = join(SITE, "components", "game", "v4");
const FILES = ["k.ts", "run.ts", "cook.ts", "photo.ts", "quiz.ts", "quizStock.ts", "log.ts"];
const SRC = Object.fromEntries(FILES.map((f) => [f, readFileSync(join(V4, f), "utf8")]));
/** 数の正（K-01〜K-67）。試作の k.ts は写しなので、オーナーが決めた値を片方だけ直していないかを見る */
const KSRC = (await import(pathToFileURL(join(ROOT, "tools", "game", "v4sim", "k.mjs")).href)).cloneK();

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["widen", "cook-judge", "cook.ts", "const f = 1 + k.widenPerLevel * (Math.max(1, lv) - 1);", "const f = 1;"],
  ["failat", "cook-star", "cook.ts", "const failed = miss >= k.failAt;", "const failed = miss > k.failAt;"],
  ["cookleave", "cook-leave", "cook.ts", "m === null && i < run.shown ?", "m === null && false ?"],
  ["best", "photo-best", "photo.ts", "if (s !== null && (star === null || s > star)) {", "if (s !== null) {"],
  ["reveal", "photo-fail", "photo.ts", "return { star, best, revealed: star !== null };", "return { star, best, revealed: true };"],
  ["clamp", "quiz-score", "quiz.ts", "return Math.min(max, Math.max(0, right - wrong));", "return Math.min(max, right - wrong);"],
  ["floor", "quiz-score", "quiz.ts", "  let star = 1;\n  for (const at of k.starAt) if (pts >= at * scale", "  let star = pts > 0 ? 1 : 0;\n  for (const at of k.starAt) if (pts >= at * scale"],
  ["audit", "quiz-stock", "quiz.ts", '  if ([q.q, q.hint, ...all].some((s) => /@|UC[\\w-]{20,}/.test(s))) bad.push("視聴者さんを指す字がある");\n', ""],
  ["restart", "resume", "run.ts", "  if (prev && prev.doneAt === null) return { run: prev, resumed: true };\n", ""],
  ["spend", "resume", "run.ts", "  if (prev && prev.doneAt === null) return { run: prev, resumed: true };", "  if (prev && prev.doneAt === null) {\n    spend?.(prev);\n    return { run: prev, resumed: true };\n  }"],
];

const LEGS = ["cook-judge", "cook-star", "cook-leave", "photo-best", "photo-fail", "quiz-score", "quiz-stock", "resume"];

/** 写しを組んで読む。`ctl` は外す守り（null なら素のまま） */
async function build(ctl) {
  const dir = mkdtempSync(join(tmpdir(), `gv4-${ctl ? ctl[0] : "clean"}-`));
  for (const f of FILES) {
    let src = SRC[f];
    if (ctl && ctl[2] === f) {
      const n = src.split(ctl[3]).length - 1;
      if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
      src = src.replace(ctl[3], ctl[4]);
    }
    writeFileSync(join(dir, f), src.replace(/from "\.\/(\w+)"/g, 'from "./$1.js"'));
  }
  execFileSync(
    TSC,
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--outDir", dir, ...FILES.map((f) => join(dir, f))],
    { stdio: "inherit" },
  );
  const m = {};
  for (const f of FILES) Object.assign(m, await import(pathToFileURL(join(dir, f.replace(/\.ts$/, ".js"))).href));
  return m;
}

/** 手元の保存（ブラウザの localStorage の代わり） */
function memStore() {
  const map = new Map();
  return { get: (k) => (map.has(k) ? map.get(k) : null), set: (k, v) => map.set(k, v), del: (k) => map.delete(k) };
}

/** 議事録から、視聴者さんを指す字（@ハンドル・投げ銭の行の名前）を集める */
function viewerNames(file) {
  const text = readFileSync(join(ROOT, file), "utf8");
  const names = new Set();
  for (const m of text.matchAll(/@([^\s「」『』、。：:（）()！!？?,，“”"]+)/g)) {
    const h = m[1].replace(/[のがはにをもと]$/, "");
    if (h.length >= 2) names.add(h);
    const base = h.split("-")[0];
    if (base.length >= 3) names.add(base);
  }
  const tip = text.match(/^- 投げ銭.*$/m);
  if (tip) for (const m of tip[0].matchAll(/(?:[：:／]|・)\s*([^\s¥／・：:（）()]+)\s*¥/g)) if (m[1].length >= 2) names.add(m[1]);
  return names;
}

function check(m) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, what) => {
    if (!cond) bad[leg].push(what);
  };
  const K = m.COOK_K;
  const recipe = { id: "r", name: "パン", tier: 1, art: "", stove: "" };

  /* 1. cook-judge */
  {
    const w1 = m.windows(K, 1);
    ok("cook-judge", w1.perfect === 150 && w1.ok === 400, `Lv1 の幅が ±150・±400 ms（${w1.perfect}・${w1.ok}）`);
    ok("cook-judge", m.judgeDt(150, w1) === "perfect" && m.judgeDt(-150, w1) === "perfect", "±150ms はちょうど");
    ok("cook-judge", m.judgeDt(151, w1) === "ok" && m.judgeDt(-400, w1) === "ok", "151〜400ms は間に合った");
    ok("cook-judge", m.judgeDt(401, w1) === "miss", "401ms は逃した");
    const w5 = m.windows(K, 5);
    ok("cook-judge", Math.abs(w5.perfect - 198) < 1e-6, `Lv5 のちょうどの幅は 150 × 1.32 = 198ms（${w5.perfect}）`);
    ok("cook-judge", m.judgeDt(190, w1) === "ok" && m.judgeDt(190, w5) === "perfect", "190ms は Lv1 で間に合った・Lv5 でちょうど（習熟度で広がる）");
    ok("cook-judge", m.signalsFor(K, 1) === 3 && m.signalsFor(K, 3) === 4 && m.signalsFor(K, 6) === 5, "合図の数は難しさで 3・4・5");
    ok("cook-judge", m.cookDurMs(K, 3) === 35000 && m.cookDurMs(K, 5) === 45000, "1回は 35〜45 秒（K-27 の既定）");
    const at = m.planSignals(7, K, 4, 40000);
    ok("cook-judge", JSON.stringify(at) === JSON.stringify(m.planSignals(7, K, 4, 40000)), "同じ種なら同じ並び");
    ok("cook-judge", at.every((t, i) => (i === 0 || t > at[i - 1]) && t >= K.leadMs && t <= 40000 - K.okMs - 1000), "合図は順に並び、はじめと終わりを空ける");
    let run = m.newCook(11, recipe, 1, K, 0);
    run = m.cookTap(run, run.at[0] - K.leadMs - 500, 1);
    ok("cook-judge", run.marks.every((x) => x === null) && run.taps.length === 1, "合図の出ていないときの空振りは、判定に入れない");
    run = m.cookTap(run, run.at[0] + 100, 2);
    ok("cook-judge", run.marks[0]?.g === "perfect" && run.marks[0]?.dt === 100, "合図の 100ms あとに押すと、ちょうど");
    run = m.cookTap(run, run.at[1] - 800, 3);
    ok("cook-judge", run.marks[1]?.g === "miss" && run.marks[1]?.by === "early", "合図が出ていて 800ms 早く押すと、逃した（連打で当てさせない）");
  }

  /* 2. cook-star */
  {
    const P = { g: "perfect", dt: 0, by: "tap" };
    const O = { g: "ok", dt: 300, by: "tap" };
    const X = { g: "miss", dt: null, by: "late" };
    ok("cook-star", m.cookResult([P, P, P], K, 1).star === 3, "全部ちょうどでも Lv1 は星3まで");
    ok("cook-star", m.cookResult([P, P, P], K, 6).star === 5, "全部ちょうどで Lv6 は星5");
    const r1 = m.cookResult([P, O, O], K, 6);
    ok("cook-star", Math.abs(r1.score - 4 / 6) < 1e-9 && r1.star === 3, `出来 4/6 は星3（${r1.star}）`);
    ok("cook-star", m.cookResult([O, O, O], K, 6).star === 2, "全部間に合ったは出来 0.5 で星2");
    const r2 = m.cookResult([P, X, P], K, 6);
    ok("cook-star", !r2.failed && r2.star === 3, "1つ逃しても失敗ではない");
    const r3 = m.cookResult([X, X, P], K, 6);
    ok("cook-star", r3.failed && r3.star === null, "2つ逃すと失敗（K-29 の既定 2）。星は無い");
    let run = m.newCook(5, recipe, 1, K, 0);
    run = m.cookTick(run, run.at[1] + K.okMs + 1, 9);
    ok("cook-star", run.result?.failed === true && run.doneAt === 9, "押さないまま2つ過ぎたら、その場で失敗して終わる");
  }

  /* 3. cook-leave */
  {
    let run = m.newCook(21, recipe, 1, K, 0);
    run = m.cookTap(run, run.at[0], 1);
    const t = run.at[1] - K.leadMs + 50;
    run = m.cookTick(run, t, 2);
    ok("cook-leave", run.shown === 2, "2つ目の合図が出た");
    const left = m.cookLeave(run, 3);
    ok("cook-leave", left.marks[0]?.g === "perfect", "判定の済んだ合図は保つ");
    ok("cook-leave", left.marks[1]?.g === "miss" && left.marks[1]?.by === "leave", "出ていた合図は、押していないので逃した");
    ok("cook-leave", left.marks[2] === null, "まだ出ていない合図は残る");
    ok("cook-leave", left.elapsed === run.elapsed, "離れても時計は進まない");
    const back = m.cookTap(left, left.at[2], 4);
    ok("cook-leave", back.marks[2]?.g === "perfect" && back.marks[1]?.by === "leave", "戻ってから残りの合図だけを押す");
    let quiet = m.newCook(22, recipe, 1, K, 0);
    quiet = m.cookTick(quiet, 500, 1);
    ok("cook-leave", m.cookLeave(quiet, 2).marks.every((x) => x === null), "合図の出ていないときに離れても、何も判定しない");
  }

  /* 4. photo-best */
  {
    const PK = m.PHOTO_K;
    ok("photo-best", m.shotStar(0, PK, 6) === 5 && m.shotStar(0.5, PK, 6) === 2 && m.shotStar(0.3, PK, 6) === 3, "離れで星が決まる（0 で星5・0.3 で星3・0.5 で星2）");
    ok("photo-best", m.shotStar(0.95, PK, 6) === null && m.shotStar(0.9, PK, 6) === 1, "撮れる距離（0.9）を超えたら失敗");
    ok("photo-best", m.shotStar(0, PK, 1) === 3, "Lv1 はぴったりでも星3まで");
    const S = (star) => ({ d: 0, star, t: 0 });
    const a = m.photoResult([S(null), S(2), S(4)]);
    const b = m.photoResult([S(4), S(2), S(null)]);
    const c = m.photoResult([S(2), S(5), S(3)]);
    ok("photo-best", a.star === 4 && a.best === 2 && b.star === 4 && b.best === 0 && c.star === 5 && c.best === 1, "3回のいちばん良い星を採る（何回目でも）");
    const K40 = KSRC["K-40"].value;
    ok("photo-best", PK.speed === K40.cameraSpeed && PK.slowPerLevel === K40.cameraSlowPerLevel, `カメラの速さは正の K-40 と同じ（Lv1 ${K40.cameraSpeed}・Lv ごとに ${K40.cameraSlowPerLevel}）`);
    ok("photo-best", m.camSpeed(PK, 1) === PK.speed && Math.abs(m.camSpeed(PK, 10) - PK.speed * 0.55) < 1e-9, "カメラは Lv10 で Lv1 の 0.55倍（遅くなる）");
    const subjects = [{ id: "a", name: "A", shape: "", photo: "", card: false, place: "", date: "", v: "" }];
    let run = m.newPhoto(3, subjects, 6, PK, 0);
    const t0 = [0, 400, 800];
    for (const t of t0) run = m.photoShoot(run, t, 5);
    const want = Math.max(...run.shots.map((s) => s.star ?? 0));
    ok("photo-best", run.shots.length === 3 && run.result !== null && (run.result.star ?? 0) === want, "3回撮ったら終わり、星は3回の最高");
    ok("photo-best", m.photoShoot(run, 1200, 6).shots.length === 3, "4回目は撮れない");
  }

  /* 5. photo-fail */
  {
    const S = (star) => ({ d: 1, star, t: 0 });
    const none = m.photoResult([S(null), S(null), S(null)]);
    ok("photo-fail", none.star === null && none.best === null && none.revealed === false, "3回とも失敗なら写真は無く、正体も明かさない");
    const one = m.photoResult([S(null), S(1), S(null)]);
    ok("photo-fail", one.star === 1 && one.revealed === true, "1回でも成功なら写真を得て、正体を明かす");
  }

  /* 6. quiz-score */
  {
    const QK = m.QUIZ_K;
    const opts = [
      { text: "a", ok: true },
      { text: "b", ok: true },
      { text: "c", ok: false },
      { text: "d", ok: false },
      { text: "e", ok: false },
    ];
    const P = (xs) => m.questionPts(opts, xs);
    ok("quiz-score", P([0, 1]) === 2 && P([0]) === 1 && P([0, 2]) === 0 && P([0, 1, 2]) === 1, "正しい項目 +1・誤り −1");
    ok("quiz-score", P([2, 3, 4]) === 0 && P([0, 1, 2, 3, 4]) === 0 && P([]) === 0, "点は 0 より下がらない");
    const St = (pts, max = 6, lv = 6) => m.quizStar(pts, max, QK, lv);
    ok("quiz-score", St(6) === 5 && St(5) === 4 && St(4) === 3 && St(3) === 3 && St(2) === 2 && St(1) === 1, "満点6 の区切りは 2・3・5・6");
    ok("quiz-score", St(0) === 1, "全部まちがえても星1（V-C05-4）");
    ok("quiz-score", St(6, 6, 1) === 3, "Lv1 は星3まで");
    ok("quiz-score", St(4, 4) === 5 && St(0, 4) === 1, "問題2つ（満点4）は比で読む");
  }

  /* 7. quiz-stock */
  {
    const dishes = m.QUIZ_DISHES;
    const stock = m.QUIZ_STOCK;
    // 料理の一覧（何品か）は規則で決まり、`tools/game/quiz/quiz_stock_selftest.py` の floor の足が見る。ここは焼いた在庫の形だけ
    ok("quiz-stock", dishes.length >= 1, `料理が1品以上（${dishes.length}）`);
    ok("quiz-stock", new Set(stock.map((q) => q.id)).size === stock.length, "問題の番号が重ならない");
    for (const d of dishes) {
      const qs = stock.filter((q) => q.dish === d.id);
      ok("quiz-stock", qs.length >= m.QUIZ_K.minStock, `${d.id}: K-36 の下限 ${m.QUIZ_K.minStock} 問以上（${qs.length}）`);
      ok("quiz-stock", qs.some((q) => q.kind === "A") && qs.some((q) => q.kind === "B"), `${d.id}: A と B の両方`);
      ok("quiz-stock", existsSync(join(SITE, "public", d.photo)), `${d.id}: 絵が在る（${d.photo}）`);
    }
    ok("quiz-stock", stock.every((q) => dishes.some((d) => d.id === q.dish)), "どの問題も在庫の料理を指す");
    for (const q of stock) {
      for (const k of [{ choices: 5, correct: 2 }, { choices: 6, correct: 2 }]) {
        const why = m.auditQuestion(q, k);
        ok("quiz-stock", why.length === 0, `${q.id}: 機械の検査（選択肢 ${k.choices}）: ${why.join("・")}`);
      }
      for (const s of q.src) {
        const path = join(ROOT, s.file);
        ok("quiz-stock", existsSync(path), `${q.id}: 根拠のファイルが在る（${s.file}）`);
        const ts = s.sec.match(/^\[\d+:\d\d:\d\d\]/);
        if (ts && existsSync(path)) ok("quiz-stock", readFileSync(path, "utf8").includes(ts[0]), `${q.id}: 根拠の節 ${ts[0]} が議事録に在る`);
      }
      const names = new Set();
      for (const s of q.src) if (s.file.startsWith("streams/") && existsSync(join(ROOT, s.file))) for (const n of viewerNames(s.file)) names.add(n);
      const text = [q.q, q.hint, ...q.right, ...q.wrong].join("\n");
      const hit = [...names].filter((n) => text.includes(n));
      ok("quiz-stock", hit.length === 0, `${q.id}: 視聴者さんを指す字が無い（${hit.join("・")}）`);
    }
    for (const d of dishes) for (const dd of [d.intro, d.memory]) ok("quiz-stock", !/@/.test(dd), `${d.id}: 紹介と思い出に @ が無い`);
    const good = { id: "x", dish: "d", kind: "A", q: "問い", right: ["a", "b"], wrong: ["c", "d", "e", "f"], hint: "ヒント", src: [{ file: "streams/x.md", sec: "[0:00:00] 節" }] };
    ok("quiz-stock", m.auditQuestion(good, { choices: 5, correct: 2 }).length === 0, "形の整った問題は通る");
    ok("quiz-stock", m.auditQuestion({ ...good, hint: "@someone が言った" }, { choices: 5, correct: 2 }).length > 0, "@ を含む問題を落とす");
    ok("quiz-stock", m.auditQuestion({ ...good, src: [] }, { choices: 5, correct: 2 }).length > 0, "根拠の無い問題を落とす");
    ok("quiz-stock", m.auditQuestion({ ...good, wrong: ["a", "d", "e", "f"] }, { choices: 5, correct: 2 }).length > 0, "正しい項目と誤りの項目が重なる問題を落とす");
    ok("quiz-stock", m.auditQuestion({ ...good, wrong: ["c", "d"] }, { choices: 5, correct: 2 }).length > 0, "誤りの項目が足りない問題を落とす");
    const QK = m.QUIZ_K;
    const K34 = KSRC["K-34"].value;
    ok("quiz-stock", ["questions", "choices", "correct", "secPerQuestion"].every((key) => QK[key] === K34[key]), `問題の数・選択肢・1問の制限時間は正の K-34 と同じ（1問 ${K34.secPerQuestion}秒）`);
    const plan = m.quizPlan(9, "tavche", stock, [], QK);
    ok("quiz-stock", plan.length === QK.questions, "問題の数は K-34");
    ok("quiz-stock", plan.some((a) => a.kind === "A") && plan.some((a) => a.kind === "B"), "A と B を両方出す");
    ok("quiz-stock", plan.every((a) => a.opts.length === QK.choices && a.opts.filter((o) => o.ok).length === QK.correct), "選択肢の数と正しいものの数は K-34");
    ok("quiz-stock", JSON.stringify(plan) === JSON.stringify(m.quizPlan(9, "tavche", stock, [], QK)), "同じ種なら同じ問いと並び");
    const recent = plan.map((a) => a.qid);
    const next = m.quizPlan(10, "tavche", stock, recent, QK);
    ok("quiz-stock", next.every((a) => !recent.includes(a.qid)), "直近に解いた問題を避ける（K-36）");
  }

  /* 8. resume */
  {
    const store = memStore();
    let spent = 0;
    const spend = () => spent++;
    /* クッキング */
    const a = m.begin(store, "cook", () => m.newCook(31, recipe, 1, K, 100), spend);
    let run = m.cookTap(a.run, a.run.at[0] + 20, 101);
    m.saveRun(store, run);
    const b = m.begin(store, "cook", () => m.newCook(99, recipe, 1, K, 200), spend);
    ok("resume", b.resumed && b.run.id === a.run.id, "クッキング: 開き直すと同じ1回の続き");
    ok("resume", JSON.stringify(b.run.at) === JSON.stringify(a.run.at), "クッキング: 合図の並びは引き直さない");
    ok("resume", b.run.marks[0]?.g === "perfect", "クッキング: 判定の済んだ合図を保つ");
    ok("resume", spent === 1, `クッキング: 材料は重ねて使わない（使った回数 ${spent}）`);
    ok("resume", m.hasOpenRun(store, "cook"), "クッキング: 終えるまで次の1回を始めない");
    let fin = m.cookTick(b.run, b.run.durMs + 1, 300);
    m.saveRun(store, fin);
    const c = m.begin(store, "cook", () => m.newCook(77, recipe, 1, K, 400), spend);
    ok("resume", !c.resumed && c.run.seed === 77 && spent === 2, "クッキング: 終えたあとは次の1回を始められる");
    /* 撮影 */
    const subjects = ["a", "b", "c", "d", "e"].map((id) => ({ id, name: id, shape: "", photo: "", card: false, place: "", date: "", v: "" }));
    const p = m.begin(store, "photo", () => m.newPhoto(41, subjects, 1, m.PHOTO_K, 100), spend);
    m.saveRun(store, m.photoShoot(p.run, 300, 101));
    const q = m.begin(store, "photo", () => m.newPhoto(42, subjects, 1, m.PHOTO_K, 200), spend);
    ok("resume", q.resumed && q.run.subject.id === p.run.subject.id && JSON.stringify(q.run.target) === JSON.stringify(p.run.target), "撮影: 撮る対象を引き直さない");
    ok("resume", q.run.shots.length === 1 && spent === 3, "撮影: 撮った回を保ち、機会は重ねて使わない");
    /* クイズ */
    const QK = m.QUIZ_K;
    const x = m.begin(store, "quiz", () => m.newQuiz(51, "musaka", m.QUIZ_STOCK, [], 1, QK, 100), spend);
    m.saveRun(store, m.quizAnswer(x.run, [0], false, "tap", 101));
    const y = m.begin(store, "quiz", () => m.newQuiz(52, "musaka", m.QUIZ_STOCK, [], 1, QK, 200), spend);
    ok("resume", y.resumed && JSON.stringify(y.run.asked) === JSON.stringify(x.run.asked), "クイズ: 問いと選択肢の並びは引き直さない");
    ok("resume", y.run.answers.length === 1 && m.quizAt(y.run) === 1 && spent === 4, "クイズ: 答えた問いを保ち、残りだけに答える。席は重ねて使わない");
  }

  return bad;
}

function show(bad) {
  for (const leg of LEGS) {
    if (!bad[leg].length) console.log(`ok  ${leg}`);
    else for (const w of bad[leg]) console.log(`✕  ${leg}: ${w}`);
  }
}

const BREAK = process.env.BREAK || "";
if (BREAK) {
  const ctl = CONTROLS.find((c) => c[0] === BREAK);
  if (!ctl) {
    console.log(`BREAK=${BREAK} は無い（${CONTROLS.map((c) => c[0]).join(" / ")}）`);
    process.exit(2);
  }
  const bad = check(await build(ctl));
  show(bad);
  const failed = LEGS.filter((l) => bad[l].length);
  console.log(`BREAK=${BREAK}: 落ちた足 ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`);
  process.exit(failed.length ? 1 : 0);
}

let fails = 0;
const clean = check(await build(null));
show(clean);
if (LEGS.some((l) => clean[l].length)) fails++;

for (const ctl of CONTROLS) {
  const bad = check(await build(ctl));
  const failed = LEGS.filter((l) => bad[l].length);
  const only = failed.length === 1 && failed[0] === ctl[1];
  console.log(`[対照] BREAK=${ctl[0]} → ${only ? `○ ${ctl[1]} だけが落ちる` : `✕ 落ちた足: ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
  if (!only) fails++;
}

if (fails) {
  console.log("落ちた");
  process.exit(1);
}
console.log("ミニゲーム3つの判定と、途中で離れたときの続きが守られている");
