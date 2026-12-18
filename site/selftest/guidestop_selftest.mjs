/**
 * **足もとの街のガイドが、その日にいる街の1本だけか。**（あやと 2026-11-20・2026-12-08）
 *
 *     node site/selftest/guidestop_selftest.mjs
 *     # 0=通った / 1=食い違った / 2=数えるものが無い（対照が外れた・読めなかった）
 *
 * ## なぜ要るか
 *
 * > 行ったのにスコピエ観光ガイドとかソフィア観光ガイドが出てきてる。
 * > これ全部出す気ですか。意味がわからない（2026-11-20）
 *
 * > このフッタに出るのって今いる場所じゃなかったでしたっけ？今いる場所だったら今はベオグラードで、
 * > 次はスプリットで、その次がドゥブロブニク（2026-12-08）
 *
 * 前の足もとは、公開した街を名簿から全部並べていた。そのあと「終わっていない案内のうち、
 * いちばんあとに始まる1本」にしたら、1つの滞在が街を移る形（クロアチア。#1625）を入れた日から、
 * 終わる日を持たない最後の街（ドゥブロヴニク）がベオグラードに居るあいだも出ていた。
 * **この見張り自身が「あとの街を飛ばしていないか」を見ていたので、通っていた。**
 * そして選びかたは日で変わる——静的書き出しなので、焼いた日に選んだ街が残る形に戻すと、
 * つぎの国へ移った日に前の街のガイドが出る。どれも 1面ずつ開いて見ても、その日には正しく見える。
 *
 * ## 見ているもの
 *
 *  1. **足もと（`components/ui/PageShell.tsx` の `IslandFooter`）が、街のガイドを
 *     `FootGuide` の1本でしか出していない。** 街の名簿を並べる形（`publicCities()` /
 *     `TRAVEL_CITIES` の `.map`）が足もとに無い。`FootGuide` は選んだ1本だけを返す
 *  2. **選ぶ関数（`lib/guideStop.ts` の `guideOn`）を、作った滞在で当てる**——
 *     次の街が決まっていても、いまいる街 / 国を移る日は入った国の街 / 終わる日の当日はまだその街 /
 *     いまいる街にガイドが無ければ次に行く街 / どちらも無ければ出さない / 1つの滞在で街を移る日に替わる
 *  3. **本物の滞在の表（`content/stays.ts`）× 本物の街の名簿（`content/travel.ts`）で、
 *     最初の滞在の日から最後の滞在の120日先まで1日ずつ選んで、** 選んだ1本が
 *     その日にいる滞在の、その日の案内か（無ければ、まだ始まっていない案内のうち最初の1本か）。
 *     いる滞在とその日の案内は**滞在の行そのもの**（`from`・`to`・`guides[].from`）から見る
 *     ——`guideStops` の組んだ並びから見ると、組みかたが壊れた日に確かめも一緒に壊れる。
 *     1つの滞在で街を移る行は、移る前の日と移る日を名指しで当てる（ベオグラード → スプリト → ドゥブロヴニク）
 *
 * ## 対照（本物を見る前に）
 *
 * 3 の数える手を、**わざと間違えた選びかた**2つ（いちばん古い滞在を返す・終わっていない案内のうち
 * いちばんあとに始まるものを返す＝2026-12-08 までの形）に当てて落ちること、正しく選ぶ写しに当てて
 * 通ることを先に見る。外れたら本物を1つも見ずに 2。
 *
 * ## わざと壊して、赤くなることを見る
 *
 * ```bash
 * # 終わる日の当日に、もう居ないことにする（2 の「終わる日の当日」で落ちる）
 * sed 's/day <= s.until/day < s.until/' site/lib/guideStop.ts > /tmp/fg-gt.ts
 * GUIDE_TS=/tmp/fg-gt.ts node site/selftest/guidestop_selftest.mjs   # → 1
 *
 * # いちばんあとに始まる案内から選ぶ（2026-12-08 までの形。2 と 3 で落ちる）
 * sed 's/const here = stops.filter((s) => s.from <= day \&\&/const here = stops.filter((s) =>/' \
 *   site/lib/guideStop.ts > /tmp/fg-late.ts
 * GUIDE_TS=/tmp/fg-late.ts node site/selftest/guidestop_selftest.mjs  # → 1
 *
 * # いまいる街にガイドが無いとき、何も出さない（2 の「次に行く街」で落ちる）
 * sed 's/return here ?? stops.find((s) => s.from > day);/return here;/' site/lib/guideStop.ts > /tmp/fg-none.ts
 * GUIDE_TS=/tmp/fg-none.ts node site/selftest/guidestop_selftest.mjs  # → 1
 *
 * # 足もとに名簿を並べ直す（1 で落ちる）
 * sed 's|<FootGuide stops={GUIDE_STOPS} />|{publicCities().map((c) => <FootGuide key={c.href} stops={GUIDE_STOPS} />)}|' \
 *   site/components/ui/PageShell.tsx > /tmp/fg-shell.tsx
 * SHELL_TSX=/tmp/fg-shell.tsx node site/selftest/guidestop_selftest.mjs  # → 1
 * ```
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { must, readArray } from "../../tools/sprites/tsread.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const LIB = join(SITE, "lib");
const CONTENT = join(SITE, "content");

/** 見るもの。**落ちることを確かめる写しだけ、ここを差し替える。** */
const GUIDE_SRC = process.env.GUIDE_TS || join(LIB, "guideStop.ts");
const SHELL_SRC = process.env.SHELL_TSX || join(SITE, "components", "ui", "PageShell.tsx");
const FOOT_SRC = join(SITE, "components", "ui", "FootGuide.tsx");

const req = createRequire(import.meta.url);

let BAD = 0;
let OK = 0;
function check(name, good, why = "") {
  if (good) {
    OK++;
    console.log(`  ok   ${name}`);
    return;
  }
  BAD++;
  console.log(`  NG   ${name}${why ? ` — ${why}` : ""}`);
}
function give(code, why) {
  console.log(why);
  process.exit(code);
}

/* ------------------------------------------------------------------ 組み立て */

/**
 * 1枚だけ字を落として読む。**隣の本（`./…`）しか import しない本だけ**に使う。
 * 隣の本は同じやりかたで読む（滞在の表は街の名簿と種類の表を読む。どちらも何も読まない。#1357）
 */
function loadGuide(src) {
  const ts = req(join(SITE, "node_modules", "typescript"));
  const code = ts.transpileModule(readFileSync(src, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  /* 写し（`GUIDE_TS=/tmp/…`）の隣には本が無いので、lib の本（`./guideDay`）は本物の lib から読む */
  const nearDir = src === GUIDE_SRC ? LIB : dirname(src);
  const near = (spec) => (spec.startsWith("./") ? loadGuide(join(nearDir, `${spec.slice(2)}.ts`)) : req(spec));
  new Function("exports", "require", "module", code)(mod.exports, near, mod);
  return mod.exports;
}

/* 滞在の表は**本物**（`content/stays.ts`）。型の import しか持たないので、そのまま組み立てられる */
const { STAYS } = loadGuide(join(CONTENT, "stays.ts"));

/**
 * 街の名簿（`content/cities.ts` の `CITIES`）を字で読む。**本体は組み立てない**——
 * あちらは面の部品（パンくず・貼られたときの顔）まで連れてくる。読み方は
 * `tools/sprites/tsread.mjs` の1本（読み落としが在れば `must` が 2 で止める）。
 * 道は本物の組み立てかた（`content/travelPath.ts` の `travelHref` ＋ `/<街>`。`TRAVEL_CITIES` と同じ）
 */
function readCities() {
  const { travelHref } = loadGuide(join(CONTENT, "travelPath.ts"));
  const got = readArray(readFileSync(join(CONTENT, "cities.ts"), "utf8"), "CITIES", {
    keys: ["country", "slug", "name"],
    idKey: "slug",
  });
  return must(got, "content/cities.ts の CITIES").map((c) => ({
    href: `${travelHref(c.country)}/${c.slug}`,
    name: c.name,
  }));
}

/** `YYYY-MM-DD` を n 日ずらす */
const shift = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** 日本時間の正午。日をまたぐ境目で数えない */
const noonJst = (day) => new Date(`${day}T12:00:00+09:00`);

/**
 * その日に出すべき1本の道を、**滞在の行そのものから**出す（3）。無ければ `null`。
 *
 * 1. その日にいる滞在（`from` ≦ その日 ≦ `to`。`to` が空ならまだ居る）。2つ重なる日（国を移る日）は、あとに着いた滞在
 * 2. その滞在の、その日の案内（`guides[].from`（無ければ滞在の `from`）がその日までの、最後の1本）。それが街のガイドならそれ
 * 3. 無ければ、まだ始まっていない街のガイドのうち、いちばん早く始まる1本（滞在の出た日より後に始まる案内は無いものとする）
 */
function want(stays, hrefs, d) {
  const start = (s, g) => (g.from && g.from > s.from ? g.from : s.from);
  const inStay = stays.filter((s) => s.from <= d && (!s.to || d <= s.to)).sort((a, b) => a.from.localeCompare(b.from)).pop();
  const g = inStay && (inStay.guides ?? []).filter((x) => start(inStay, x) <= d).pop();
  if (g && hrefs.includes(g.href)) return g.href;
  const ahead = stays
    .flatMap((s) => (s.guides ?? []).map((x) => ({ href: x.href, at: start(s, x), to: s.to })))
    .filter((x) => hrefs.includes(x.href) && x.at > d && (!x.to || x.at <= x.to))
    .sort((a, b) => a.at.localeCompare(b.at));
  return ahead[0]?.href ?? null;
}

/**
 * 選びかたを、滞在の行と突き合わせる（3）。**食い違いを並べる。空なら通った。**
 *
 * `stays` は滞在の行、`stops` はそこから組んだ並び、`pick` は選ぶ関数、`hrefs` は街のガイドの道。
 */
function audit(stays, stops, pick, hrefs, from, to) {
  const bad = [];
  let picked = 0;
  const name = (h) => stops.find((s) => s.href === h)?.name ?? h;
  for (let d = from; d <= to; d = shift(d, 1)) {
    const got = pick(stops, d)?.href ?? null;
    const ok = want(stays, hrefs, d);
    if (got) picked++;
    if (got !== ok) bad.push(`${d}: ${got ? name(got) : "何も出さない"}（出すべきは ${ok ? name(ok) : "無し"}）`);
  }
  return { bad, picked };
}

/* ------------------------------------------------------------- 対照（先に） */
{
  const { guideStops } = loadGuide(join(LIB, "guideStop.ts"));
  /* 作り物の滞在。A → B（B に移る日に A が終わる）。B は途中で街を移る（B1 → B2）。C はガイドの無い国 */
  const fake = [
    { country: "a", cities: [], from: "2030-01-01", to: "2030-01-10", guides: [{ href: "/t/a" }] },
    { country: "b", cities: [], from: "2030-01-10", to: "2030-01-25", guides: [{ href: "/t/b1" }, { href: "/t/b2", from: "2030-01-15" }] },
    { country: "c", cities: [], from: "2030-01-26", to: "2030-01-31" },
    { country: "d", cities: [], from: "2030-02-01", to: "", guides: [{ href: "/t/d" }] },
  ];
  const fakeCities = ["a", "b1", "b2", "d"].map((x) => ({ href: `/t/${x}`, name: x.toUpperCase() }));
  const hrefs = fakeCities.map((c) => c.href);
  const fakeStops = guideStops(fake, fakeCities);
  const oldest = (stops) => stops[0];
  const latest = (stops, d) => [...stops].reverse().find((s) => !s.until || s.until >= d);
  const right = (stops, d) =>
    stops.filter((s) => s.from <= d && (!s.until || d <= s.until)).pop() ?? stops.find((s) => s.from > d);
  const span = ["2029-12-25", "2030-03-01"];
  const fails = [];
  if (fakeStops.length !== 4) fails.push(`作り物の滞在から組んだ並びが ${fakeStops.length}本（4本のはず）`);
  if (!audit(fake, fakeStops, oldest, hrefs, ...span).bad.length) fails.push("いちばん古い滞在を返す選びかたを、落とせなかった");
  if (!audit(fake, fakeStops, latest, hrefs, ...span).bad.length)
    fails.push("いちばんあとに始まる案内を返す選びかた（2026-12-08 までの形）を、落とせなかった");
  const good = audit(fake, fakeStops, right, hrefs, ...span);
  if (good.bad.length) fails.push(`正しく選ぶ写しを落とした: ${good.bad[0]}`);
  if (!good.picked) fails.push("正しく選ぶ写しで、1日も選ばなかった（数える手が空回り）");
  if (fails.length) give(2, `対照が外れた。本物は1つも見ていない\n  ${fails.join("\n  ")}`);
  console.log("# 対照 通った（古い滞在・いちばんあとの案内を返す選びかたを落とし、正しい写しを通す）");
}

/* --------------------------------------------- 1. 足もとは1本でしか出さない */
console.log("\n# 1. 足もとに、街のガイドを並べていないか");
{
  const shell = readFileSync(SHELL_SRC, "utf8");
  const a = shell.indexOf("export function IslandFooter");
  const b = shell.indexOf("\n}\n", a);
  if (a < 0 || b < 0) give(2, `${SHELL_SRC} に IslandFooter が見つからない`);
  const foot = shell.slice(a, b);
  const uses = foot.match(/<FootGuide\b/g)?.length ?? 0;
  check("足もとが FootGuide をちょうど1つ置いている", uses === 1, `${uses}つ`);
  check(
    "足もとで街の名簿を並べていない（publicCities / TRAVEL_CITIES の map）",
    !/(publicCities\(\)|TRAVEL_CITIES)\s*\.\s*map\(/.test(foot),
  );
  check("足もとに街のガイドの字（観光ガイド）を直に書いていない", !/観光ガイド/.test(foot.replace(/\{\/\*[\s\S]*?\*\/\}/g, "")));
  const fg = readFileSync(FOOT_SRC, "utf8");
  check("FootGuide は選んだ1本だけを返す（guideOn を1回呼び、並べない）",
    (fg.match(/guideOn\(/g)?.length ?? 0) === 1 && !/\.map\(/.test(fg));
}

/* ------------------------------------------------ 2. 作った滞在で当てる */
console.log("\n# 2. 選ぶ関数を、作った滞在で当てる");
const { guideOn, guideStops } = loadGuide(GUIDE_SRC);
{
  const A = { href: "/t/a", name: "A", from: "2030-01-01", until: "2030-01-09" };
  const A10 = { ...A, until: "2030-01-10" };
  const B = { href: "/t/b", name: "B", from: "2030-01-10" };
  check("次の街が決まっていても、いまいる街", guideOn([A, B], "2030-01-05")?.name === "A", guideOn([A, B], "2030-01-05")?.name);
  check("国を移る日（前の国の出た日＝次の国の着いた日）は、入った国の街", guideOn([A10, B], "2030-01-10")?.name === "B");
  check("終わる日の当日は、まだその街", guideOn([A], "2030-01-09")?.name === "A");
  check("いまいる街にガイドが無ければ、次に行く街", guideOn([B], "2030-01-05")?.name === "B");
  check("終わった次の日、次に行く街も無ければ、何も出さない", guideOn([A], "2030-01-10") === undefined);
  check("ガイドが1つも無ければ、何も出さない", guideOn([], "2030-01-05") === undefined);
  const built = guideStops(
    [
      { from: "2030-01-10", to: "", guides: [{ href: "/t/b1" }, { href: "/t/b2", from: "2030-01-15" }] },
      { from: "2030-01-01", to: "2030-01-10", guides: [{ href: "/t/a" }] },
      { from: "2030-01-05", to: "2030-01-06", guides: [{ href: "/t/none" }] },
      { from: "2030-01-07", to: "2030-01-08" },
    ],
    [{ href: "/t/a", name: "A" }, { href: "/t/b1", name: "B1" }, { href: "/t/b2", name: "B2" }],
  );
  check("並べるのは、ガイドのある滞在だけを始まる日の順に",
    built.map((s) => s.name).join() === "A,B1,B2", built.map((s) => s.name).join());
  check("期間は滞在の行から（出た日。次の滞在が同じ日に着くならその前日・つぎの案内の前日）。いまの滞在の最後の案内は終わる日を持たない",
    JSON.stringify(built.map((s) => [s.from, s.until ?? ""])) ===
      JSON.stringify([["2030-01-01", "2030-01-09"], ["2030-01-10", "2030-01-14"], ["2030-01-15", ""]]),
    JSON.stringify(built.map((s) => [s.from, s.until ?? ""])));
  const on = (d) => guideOn(built, d)?.name ?? "なし";
  check("1つの滞在で街を移る: 前の国にいるあいだは前の国の街（あとの街を出さない）", on("2030-01-05") === "A", on("2030-01-05"));
  check("1つの滞在で街を移る: 移る前の日は前の街、移る日から次の街",
    on("2030-01-14") === "B1" && on("2030-01-15") === "B2", `${on("2030-01-14")} / ${on("2030-01-15")}`);
}

/* ------------------------------------- 3. 本物の滞在の表 × 本物の街の名簿 */
console.log("\n# 3. 本物の滞在の表で、1日ずつ選ぶ");
{
  const cities = readCities();
  const hrefs = cities.map((c) => c.href);
  const stays = [...STAYS].sort((a, b) => a.from.localeCompare(b.from));
  const stops = guideStops(stays, cities);
  console.log(`  （街の名簿 ${cities.length} / 滞在 ${stays.length} / 街のガイド ${stops.map((s) => s.name).join("・") || "0"}）`);
  if (!cities.length) give(2, "街の名簿（content/cities.ts の CITIES）が読めない");
  if (!stays.length) give(2, "滞在の表（content/stays.ts の STAYS）が読めない");
  if (!stops.length) give(2, "街のガイドのある滞在が1つも無い（数えるものが無い）");
  /* 街のガイドのある最初の滞在の前の週から数える（2024 年からの全部の日を回しても、ガイドが無いので何も言わない） */
  const from = shift(stays.find((x) => x.guides?.some((g) => hrefs.includes(g.href))).from, -7);
  const to = shift(stays[stays.length - 1].from, 120);
  const { bad, picked } = audit(stays, stops, guideOn, hrefs, from, to);
  console.log(`  （${from} 〜 ${to}。選んだ日 ${picked}）`);
  if (stops.length && !picked) give(2, "ガイドのある滞在があるのに、1日も選ばなかった（数えていない）");
  check("選んだ1本は、その日にいる街（無ければ次に行く街）。行った街も、その先の街も出さない", !bad.length,
    bad.slice(0, 5).join(" / "));

  /* 1つの滞在で街を移る行（クロアチアのスプリト → ドゥブロヴニク）を名指しで当てる。
     前の国の出た日・移る日の前の日・移る日。行が無くなれば数えない（ほかの確かめが本物を見ている） */
  const name = (h) => cities.find((c) => c.href === h)?.name ?? h;
  let moves = 0;
  for (const s of stays) {
    const gs = (s.guides ?? []).filter((g) => hrefs.includes(g.href));
    for (let i = 1; i < gs.length; i++) {
      const at = gs[i].from;
      if (!at || (s.to && at > s.to)) continue;
      moves++;
      const prevDay = shift(at, -1);
      const got = [guideOn(stops, prevDay)?.href, guideOn(stops, at)?.href];
      check(`${name(gs[i - 1].href)} → ${name(gs[i].href)}: ${prevDay} は ${name(gs[i - 1].href)}、${at} から ${name(gs[i].href)}`,
        got[0] === gs[i - 1].href && got[1] === gs[i].href, got.map((h) => (h ? name(h) : "なし")).join(" / "));
      const before = shift(s.from, -1);
      const got0 = guideOn(stops, before)?.href;
      check(`${name(gs[i].href)} の滞在に入る前の日（${before}）に、${name(gs[i].href)} を出さない`, got0 !== gs[i].href,
        got0 ? name(got0) : "なし");
    }
  }
  console.log(`  （1つの滞在で街を移る行 ${moves}）`);
}

console.log(`\n通った ${OK} / 落ちた ${BAD}`);
if (OK === 0) give(2, "数えるものがありませんでした。");
process.exit(BAD ? 1 : 0);
