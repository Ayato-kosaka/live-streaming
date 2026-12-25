/**
 * 島のくらし Ver.4 の試作のミニゲーム3つ（`site/components/game/v4/`）の、判定の決まりの確かめ。
 *
 *     node site/selftest/gamev4_selftest.mjs
 *     BREAK=restart node site/selftest/gamev4_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は8本）
 *
 *  1. cook-judge  島のコンロの合図: 出ているうちに1回押せば押せた、出ているあいだ（K-69。習熟度で広がる）を過ぎたら逃した。
 *                 合図の数と1品の長さ（K-68）・合図の時刻・コンロの台数（K-70）。値が正（k.mjs の K-68〜K-71）と同じ
 *  2. cook-star   1つ逃したら失敗。星は押す上手さで変わらず、習熟度で決まる確率（K-71）と上限（K-52）で決まる
 *  3. cook-leave  合図が出ているあいだに離れたら、その合図は引っ込んで手前から出し直す。まだ出ていない合図は残り、離れているあいだは
 *                 次の合図の手前で止まって待つ。合図が残っていなければ、離れていてもできあがる（V-C03-11・V-X08-4）
 *  4. photo-best  撮影の1回の星（K-40）と、3回のいちばん良い出来を採ること・上限（V-C06-4・V-C06-5）。
 *                 カメラの速さが正（`tools/game/v4sim/k.mjs` の K-40 cameraSpeed・cameraSlowPerLevel）と同じ
 *  5. photo-fail  3回とも失敗なら写真は無く、正体を明かさない。1回でも成功なら明かす（V-C06-4）
 *  6. quiz-score  クイズの段階の点（K-35: 正しい項目 +1・誤り −1、0〜正しい項目の数）と星。全部まちがえても星1（V-C05-4）
 *  7. quiz-stock  問題の在庫: 1品 K-36 の下限以上・A と B の両方・根拠のファイルと節が在る・視聴者さんを指す字が無い・
 *                 問題の数・選択肢・1問の制限時間が正（k.mjs の K-34）と同じ・
 *                 機械の検査（`auditQuestion`）が悪い問題を落とす・出す問題の引き方（A と B・選択肢の数・直近を避ける）
 *  8. resume      途中で離れて開き直すと、同じ1回の続きになる（3つとも。クッキングはコンロごと）。中身（合図の並び・撮る対象・
 *                 問いと選択肢）は引き直さず、判定の済んだ段を保ち、材料・機会・席は重ねて使わない。終えるまで同じ置き場の次の1回を
 *                 始めない（クッキングは、空いているほかのコンロで別の1品を始められる。V-X08-4・V-C03-8）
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
import { emitFiles } from "./tsout.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
const V4 = join(SITE, "components", "game", "v4");
const FILES = ["k.ts", "run.ts", "cook.ts", "photo.ts", "quiz.ts", "quizStock.ts", "log.ts"];
const SRC = Object.fromEntries(FILES.map((f) => [f, readFileSync(join(V4, f), "utf8")]));
/** 数の正（tools/game/v4sim/k.mjs。外した番号は REMOVED）。試作の k.ts は写しなので、オーナーが決めた値を片方だけ直していないかを見る */
const KSRC = (await import(pathToFileURL(join(ROOT, "tools", "game", "v4sim", "k.mjs")).href)).cloneK();

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["widen", "cook-judge", "cook.ts", "const widen = lv <= 1 ? 0 : k.widenLv2 + (k.widenLv10 - k.widenLv2) * Math.min(1, (lv - 2) / 8);", "const widen = 0;"],
  ["onemiss", "cook-star", "cook.ts", "if (miss > 0) return", "if (miss > 1) return"],
  ["cookleave", "cook-leave", "cook.ts", "  const i = liveSignal(run);\n  if (i < 0) return { ...run, seenAt: wall };", "  const i = -1;\n  if (i < 0) return { ...run, seenAt: wall };"],
  ["hold", "cook-leave", "cook.ts", "const stop = next >= 0 ? Math.max(left.elapsed, left.at[next] - COOK_HOLD_MS) : left.durMs;", "const stop = left.durMs;"],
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
  /* 型の文句で止まるのは素の回だけ。対照は同じ写しを1か所壊しただけなので、書き出しだけをする（`tsout.mjs`） */
  if (ctl) emitFiles(FILES.map((f) => join(dir, f)));
  else execFileSync(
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
  /*
   * 合図の多い料理を見る K（2026-12-16 に K-68 はどの料理も合図1つにした。1品目 60秒以内・押すのは1品に1回まで。#384）。
   * 合図が2つ以上のときの決まり（1つ逃したら失敗・離れて戻る）は、K-68 で合図を増やしたときにも守る仕組みなので、
   * Lv6 を前の4つに戻した K で見る
   */
  const KM = { ...K, signalsByLevel: [1, 1, 1, 1, 1, 4] };
  const recipe = { id: "r", name: "パン", level: 1, art: "" };
  const big = { id: "b", name: "ビリヤニ", level: 6, art: "" };
  /** 調理の時計を t まで、1秒刻みで進める（画面の毎フレームと同じ進め方） */
  const runTo = (run, t, wall = 0) => {
    let r = run;
    for (let x = r.elapsed; x < t && !r.result; x = Math.min(t, x + 1000)) r = m.cookTick(r, Math.min(t, x + 1000), wall);
    return r;
  };

  /* 1. cook-judge */
  {
    const K68 = KSRC["K-68"].value;
    const K69 = KSRC["K-69"].value;
    const K70 = KSRC["K-70"].value;
    const K71 = KSRC["K-71"].value;
    ok("cook-judge", JSON.stringify(K.secByLevel) === JSON.stringify(K68.secByLevel) && JSON.stringify(K.signalsByLevel) === JSON.stringify(K68.signalsByLevel), "1品の秒と合図の数が正（K-68）と同じ");
    ok("cook-judge", K.graceSec === K69.baseSec && K.widenLv2 === K69.widenLv2 && K.widenLv10 === K69.widenLv10, "合図が出ているあいだが正（K-69）と同じ");
    ok("cook-judge", K.stoves === K70.byTier[0] && JSON.stringify(K.starDist) === JSON.stringify(K71.starDist) && K.highPerLevel === K71.highPerLevel, "はじめのコンロの台数（K-70）と星の出方（K-71）が正と同じ");
    ok("cook-judge", [1, 2, 3, 4, 5, 6].every((lv) => m.signalsFor(K, lv) === 1) && m.signalsFor(KM, 6) === 4, "合図の数はレシピが開く習熟度で決まる（K-68 の既定はどれも1つ。Lv6 を4つにした K では4つ）");
    ok("cook-judge", m.dishMs(K, 1) === K68.secByLevel[0] * 1000 && m.dishMs(K, 6) > m.dishMs(K, 1) && [1, 2, 3, 4, 5, 6].every((lv) => m.dishMs(K, lv) <= 60000), "やさしい料理ほど早くでき、どの料理も 60 秒以内（K-68）");
    ok("cook-judge", m.graceMs(K, 1) === 3000 && m.graceMs(K, 2) === 3600 && m.graceMs(K, 10) === 4500 && m.graceMs(K, 12) === 4500, "合図が出ているあいだは Lv1 3秒・Lv2 3.6秒・Lv10 から 4.5秒（K-69）");
    ok("cook-judge", m.graceMs(K, 6) > m.graceMs(K, 3) && m.graceMs(K, 3) > m.graceMs(K, 2), "習熟度が上がると、合図が出ているあいだが広がる");
    ok("cook-judge", JSON.stringify(m.signalTimes(4, 120000)) === "[24000,48000,72000,96000]" && JSON.stringify(m.signalTimes(1, 90000)) === "[45000]", "合図は1品の長さを等しく割った時刻に出る");
    let run = m.newCook(11, recipe, 1, K, 0, "1");
    ok("cook-judge", run.at[0] === (K68.secByLevel[recipe.level - 1] * 1000) / 2 && run.grace === 3000 && run.slot === "1", "1品はコンロの番号と合図の時刻・猶予を持つ");
    run = m.cookTap(run, run.at[0] - 500, 1);
    ok("cook-judge", run.marks[0] === null && run.taps.length === 1 && !run.result, "合図の出ていないときの空振りは、判定に入れない");
    run = m.cookTap(run, run.at[0] + run.grace, 2);
    ok("cook-judge", run.marks[0]?.g === "hit", "合図が出ているあいだの終わりに押しても、押せた");
    let late = m.newCook(12, recipe, 1, K, 0, "1");
    late = m.cookTick(late, late.at[0], 1);
    ok("cook-judge", late.shown === 1 && m.liveSignal(late) === 0, "合図の時刻に合図が出る");
    late = m.cookTick(late, late.at[0] + late.grace + 1, 2);
    ok("cook-judge", late.marks[0]?.g === "miss" && late.marks[0]?.by === "late", "出ているあいだを過ぎたら逃した");
    let lv2 = m.newCook(13, recipe, 2, K, 0, "2");
    lv2 = m.cookTap(m.cookTick(lv2, lv2.at[0], 1), lv2.at[0] + 3500, 2);
    ok("cook-judge", lv2.marks[0]?.g === "hit", "Lv2 では 3.5 秒あとに押しても押せた（Lv1 なら逃した）");
  }

  /* 2. cook-star */
  {
    ok("cook-star", m.cookStar(K, 1, 0.1) === 1 && m.cookStar(K, 1, 0.5) === 2 && m.cookStar(K, 1, 0.8) === 3, "Lv1 の星は K-71 の配分（0.3・0.35・0.25）で 1・2・3");
    ok("cook-star", m.cookStar(K, 1, 0.95) === 3 && m.cookStar(K, 1, 0.99) === 3, "Lv1 は星3まで（K-52）");
    ok("cook-star", m.cookStar(K, 6, 0.1) === 1 && m.cookStar(K, 6, 0.16) === 2 && m.cookStar(K, 6, 0.9) === 5, "Lv6 は星1 が減り（0.15）、星5 が出る（0.895 から）");
    let lows = 0;
    let highs = 0;
    for (let i = 0; i < 1000; i++) {
      const x = (i + 0.5) / 1000;
      if (m.cookStar(K, 1, x) === 1) lows++;
      if (m.cookStar(K, 10, x) >= 4) highs++;
    }
    ok("cook-star", lows === 300 && highs === 370, `習熟度が上がると高い星が出やすい（Lv1 の星1 ${lows}/1000・Lv10 の星4以上 ${highs}/1000）`);
    const playAll = (seed, dt, lv) => {
      let r = m.newCook(seed, recipe, lv, K, 0, "1");
      r = runTo(r, r.at[0]);
      r = m.cookTap(r, r.at[0] + dt, 1);
      return runTo(r, r.durMs, 2);
    };
    const a = playAll(77, 0, 6);
    const b = playAll(77, K.graceSec * 1000, 6);
    ok("cook-star", !a.result.failed && a.result.star === b.result.star, "押した早さで星は変わらない（同じ種なら同じ星）");
    ok("cook-star", a.result.star === m.cookStar(K, 6, m.rng(77)()), "星は始めた種で引く");
    let x = m.newCook(5, big, 6, KM, 0, "1");
    x = runTo(x, x.at[0]);
    x = m.cookTap(x, x.at[0] + 10, 1);
    x = runTo(x, x.at[1] + x.grace + 1, 2);
    ok("cook-star", x.result?.failed === true && x.result.star === null && x.doneAt === 2, "4つのうち1つ逃したら、その場で失敗して終わる。星は無い");
    ok("cook-star", x.marks[2] === null && x.shown === 2, "逃したあとの合図は出さない");
    let y = m.newCook(6, big, 6, KM, 0, "1");
    for (const at of y.at) {
      y = runTo(y, at);
      y = m.cookTap(y, at + 1000, 3);
    }
    ok("cook-star", !y.result, "全部押しても、1品の長さまでは、できあがらない");
    y = runTo(y, y.durMs, 4);
    ok("cook-star", y.result && !y.result.failed && y.result.hit === 4 && y.result.star >= 1, "全部押して1品の長さまで進むと、できあがる");
  }

  /* 3. cook-leave */
  {
    let run = m.newCook(21, big, 1, KM, 0, "1");
    run = runTo(run, run.at[0]);
    run = m.cookTap(run, run.at[0] + 100, 1);
    run = runTo(run, run.at[1] + 50, 2);
    ok("cook-leave", run.shown === 2 && m.liveSignal(run) === 1, "2つ目の合図が出た");
    const left = m.cookLeave(run, 3);
    ok("cook-leave", left.marks[0]?.g === "hit", "判定の済んだ合図は保つ");
    ok("cook-leave", left.marks[1] === null && left.shown === 1 && left.elapsed === left.at[1] - m.COOK_HOLD_MS && !left.result, "出ていた合図は引っ込んで、手前へ戻る（離れただけで焦がさない）");
    ok("cook-leave", left.marks[2] === null, "まだ出ていない合図は残る");
    let quiet = m.newCook(22, big, 1, KM, 0, "1");
    quiet = runTo(quiet, quiet.at[0]);
    quiet = m.cookTap(quiet, quiet.at[0] + 100, 100);
    quiet = runTo(quiet, quiet.at[0] + 3000, 200);
    const gone = m.cookLeave(quiet, 1000);
    ok("cook-leave", gone.marks.every((x, i) => (i === 0 ? x?.g === "hit" : x === null)), "合図の出ていないときに離れても、何も判定しない");
    const back = m.cookBack(gone, 1000 + 3 * 3600_000);
    ok("cook-leave", back.elapsed === back.at[1] - m.COOK_HOLD_MS && back.shown === 1 && !back.result, "3時間離れても、次の合図の手前で止まって待つ（逃した扱いにしない）");
    let on = runTo(back, back.at[1], 2);
    ok("cook-leave", m.liveSignal(on) === 1, "戻ってから、次の合図が出る");
    on = m.cookTap(on, on.at[1] + 200, 3);
    ok("cook-leave", on.marks[1]?.g === "hit", "戻ってから出た合図を押せる");
    const brief = m.cookBack(m.cookLeave(quiet, 1000), 3000);
    ok("cook-leave", brief.elapsed === quiet.elapsed + 2000, "少しだけ離れたときは、離れていたあいだの分だけ進む");
    let last = m.newCook(23, recipe, 1, K, 0, "1");
    last = runTo(last, last.at[0]);
    last = m.cookTap(last, last.at[0] + 10, 1);
    const fin = m.cookBack(m.cookLeave(last, 5), 5 + 3600_000);
    ok("cook-leave", fin.result && !fin.result.failed && fin.elapsed === fin.durMs, "合図が残っていなければ、離れていてもできあがる");
    const open = m.newCook(24, recipe, 1, K, 0, "1");
    const shut = m.cookBack({ ...runTo(open, open.at[0] + 10) }, 50);
    ok("cook-leave", shut.marks[0] === null && !shut.result && m.liveSignal(shut) < 0, "出ていたまま閉じて開き直しても、合図は手前から出し直す");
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
    /* クッキング（コンロごと） */
    const a = m.begin(store, "cook", () => m.newCook(31, recipe, 1, K, 100, "1"), spend, "1");
    let run = runTo(a.run, a.run.at[0], 101);
    run = m.cookTap(run, run.at[0] + 20, 101);
    m.saveRun(store, run);
    const b = m.begin(store, "cook", () => m.newCook(99, recipe, 1, K, 200, "1"), spend, "1");
    ok("resume", b.resumed && b.run.id === a.run.id, "クッキング: 開き直すと同じ1品の続き");
    ok("resume", JSON.stringify(b.run.at) === JSON.stringify(a.run.at) && b.run.seed === 31, "クッキング: 合図の並びと種は引き直さない");
    ok("resume", b.run.marks[0]?.g === "hit", "クッキング: 判定の済んだ合図を保つ");
    ok("resume", spent === 1, `クッキング: 材料は重ねて使わない（使った回数 ${spent}）`);
    ok("resume", m.hasOpenRun(store, "cook", "1"), "クッキング: 終えるまで同じコンロに次の1品を入れない");
    let other = 0;
    const two = m.begin(store, "cook", () => m.newCook(55, recipe, 1, K, 210, "2"), () => other++, "2");
    ok("resume", !two.resumed && two.run.slot === "2" && other === 1 && spent === 1 && m.hasOpenRun(store, "cook", "1"), "クッキング: 空いているほかのコンロには、別の1品を並べて入れられる");
    const fin = runTo(b.run, b.run.durMs, 300);
    m.saveRun(store, fin);
    const c = m.begin(store, "cook", () => m.newCook(77, recipe, 1, K, 400, "1"), spend, "1");
    ok("resume", !c.resumed && c.run.seed === 77 && spent === 2, "クッキング: できあがったあとは同じコンロに次の1品を入れられる");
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
