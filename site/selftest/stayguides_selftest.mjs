/**
 * **1つの滞在が、街ごとの案内を日付つきでいくつも持てるか。**（#1618。クロアチアのスプリトとドゥブロヴニク）
 *
 *     node site/selftest/stayguides_selftest.mjs
 *     # 0=通った / 1=食い違った / 2=数えるものが無い（対照が外れた・読めなかった）
 *
 * ## なぜ要るか
 *
 * 滞在は国ごと（`docs/spec/model.md` M-13）なので、クロアチアを2行に割れない。だから滞在1行が
 * 案内を日付つきでいくつも持つ（`content/stays.ts` の `guides`。各案内の `from` はその滞在の中でその案内に替わる日）。
 * 「1つの国に案内は1本」と読む所が残ると、**あとから始まる街が札にも島にも出ない**——
 * 前の［つぎ］は着く日の正午で1本だけ選んでいて、12/12 に着く国の 12/19 からの街が札に付かなかった。
 *
 * ## 見ているもの
 *
 *  a. **案内2本の滞在で、日ごとに選ばれる案内が替わる**（`lib/guideDay.ts` の `cutGuides` と `guideOn`）。
 *     替わる日の0時、その前日の最後、滞在の最後の日、滞在が閉じたあと
 *  b. **下書きの街（`content/cities.ts` の `draft`）の案内は、どこからも引かない**（M-33）。
 *     滞在の表を読み込んだとき（`content/stays.ts` の「開く」）に落ちる。印を外せば出る側へ倒れる
 *  c. **［つぎ］の札に、滞在の初日より後に始まる案内が付く**（`guidesForStay`）。［いまここ］は終わった案内を出さない。
 *     本物の表（クロアチア）でも
 *  d. **ほかに案内を日で選ぶ所も、案内の `from` で切っている**（2026-12-08。足もとがドゥブロヴニクを出していた）。
 *     足もとの街のガイド（`lib/guideStop.ts`）とカードの「その日に居た所」（`lib/cardDays.ts`）が
 *     `cutGuides` を呼び、滞在の案内の1本目だけを拾う形（`guides?.find(` / `guides[0]`）を持たない。
 *     足もとの選びかたそのものは `guidestop_selftest.mjs` が本物の表で1日ずつ当てる
 *
 * ## 対照（先に）
 *
 * 切りかたを**わざと間違えた写し**（案内の `from` を見ない）で a を当てて落ちること、正しい写しで通ることを先に見る。
 * 外れたら本物は1つも見ずに 2。
 */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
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

/** 1枚だけ字を落として読む。隣の本（`./…`）だけを import する本に使う（`guidestop_selftest.mjs` と同じ） */
function load(src) {
  const ts = req(join(SITE, "node_modules", "typescript"));
  const code = ts.transpileModule(readFileSync(src, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  const near = (spec) => (spec.startsWith("./") ? load(join(dirname(src), `${spec.slice(2)}.ts`)) : req(spec));
  new Function("exports", "require", "module", code)(mod.exports, near, mod);
  return mod.exports;
}

const DAY = process.env.GUIDEDAY_TS || join(SITE, "lib", "guideDay.ts");
const { cutGuides, guideOn, guidesForStay } = load(DAY);
/** JST の昼。日の境目で数えない */
const at = (d) => new Date(`${d}T12:00:00+09:00`);

/** 案内2本の滞在（A → B。B に替わる日は 03-08）と、その切り方から引いた行 */
const STAY = { country: "x", from: "2030-03-01", to: "2030-03-15", guides: [{ city: "a" }, { city: "b", from: "2030-03-08" }] };
const rowsOf = (cut, s = STAY) =>
  cut({ from: s.from, ...(s.to ? { to: s.to } : {}) }, s.guides).map((g) => ({ ...g, country: s.country, stay: s.from }));
const pick = (rows, d) => guideOn(rows, at(d))?.city ?? null;
const SCHEDULE = [
  ["2030-02-28", null],
  ["2030-03-01", "a"],
  ["2030-03-07", "a"],
  ["2030-03-08", "b"],
  ["2030-03-15", "b"],
  ["2030-03-16", null],
];
const wrongs = (cut) =>
  SCHEDULE.filter(([d, want]) => pick(rowsOf(cut), d) !== want).map(([d, w]) => `${d}→${pick(rowsOf(cut), d)}（${w}のはず）`);

/* ------------------------------------------------------------- 対照（先に） */
{
  /* 案内の from を見ない切りかた（滞在の期間をそのまま全部の案内に付ける） */
  const noFrom = (span, guides) => guides.map((g) => ({ ...g, ...span }));
  const fails = [];
  if (!wrongs(noFrom).length) fails.push("案内の from を見ない切りかたを、落とせなかった");
  if (wrongs(cutGuides).length) fails.push(`正しい切りかたを落とした: ${wrongs(cutGuides)[0]}`);
  if (fails.length) give(2, `対照が外れた。本物は1つも見ていない\n  ${fails.join("\n  ")}`);
  console.log("# 対照 通った（from を見ない切りかたを落とし、正しい切りかたを通す）");
}

/* --------------------------------------------------- a. 日ごとに案内が替わる */
console.log("\n# a. 案内2本の滞在で、日ごとに選ばれる案内が替わる");
{
  const bad = wrongs(cutGuides);
  check(`替わる日の0時から B、前日までは A、滞在が閉じたあとは無し（${SCHEDULE.length}日）`, bad.length === 0, bad.join(" / "));
  const rows = rowsOf(cutGuides);
  check("A は B に替わる日の前日までを受け持つ（重ならない）", rows[0].to === "2030-03-07" && rows[1].from === "2030-03-08");
  const open = rowsOf(cutGuides, { ...STAY, to: "" });
  check("滞在が開いていれば、最後の案内は開いたまま", open[1].to === undefined && pick(open, "2031-01-01") === "b");
  const late = cutGuides({ from: "2030-03-01", to: "2030-03-05" }, STAY.guides);
  check("滞在が終わるまでに始まらない案内は無い（当たらない日の無い案内を作らない）", late.length === 1 && late[0].city === "a");
  const first = cutGuides({ from: "2030-03-01" }, [{ city: "a", from: "2030-03-04" }]);
  check("1本目に from があれば、その日から（滞在の初日からではない）", first[0].from === "2030-03-04");
}

/* ------------------------------------------- b. 下書きの街の案内は引かない */
console.log("\n# b. 下書きの街の案内は、滞在の表を読み込んだときに落ちる（M-33）");
{
  const work = mkdtempSync(join(tmpdir(), "stayguides-"));
  try {
    const stays = (draft) => {
      const dir = mkdtempSync(join(work, "c-"));
      for (const f of ["stays.ts", "cities.ts", "kinds.ts"]) cpSync(join(SITE, "content", f), join(dir, f));
      if (draft) {
        const p = join(dir, "cities.ts");
        const src = readFileSync(p, "utf8");
        let out = src;
        for (const [slug, name] of [["split", "スプリト"], ["dubrovnik", "ドゥブロヴニク"]]) {
          const next = out.replace(
            `{ country: "croatia", slug: "${slug}", name: "${name}" }`,
            `{ country: "croatia", slug: "${slug}", name: "${name}", draft: true }`,
          );
          if (next === out) give(2, `cities.ts の${name}の行に当たらない（仕込みを直す）`);
          out = next;
        }
        writeFileSync(p, out);
      }
      return load(join(dir, "stays.ts")).STAYS;
    };
    const croatia = (rows) => rows.find((s) => s.country === "croatia");
    const real = stays(false);
    const drafted = stays(true);
    check(
      "対照: 印の無い街の案内は、読み込んだ表に出る（スプリト・ドゥブロヴニク）",
      croatia(real)?.guides?.length === 2 && croatia(real).guides.map((g) => g.href).join() === "/travel/croatia/split,/travel/croatia/dubrovnik",
    );
    check("下書きの街の案内は、読み込んだ表から落ちる", (croatia(drafted)?.guides ?? []).length === 0, JSON.stringify(croatia(drafted)?.guides));
    check("落ちるのは下書きの街だけ（ほかの国の案内は残る）", (drafted.find((s) => s.country === "serbia")?.guides ?? []).length === 1);
    const draftSlugs = load(join(SITE, "content", "cities.ts")).CITIES.filter((c) => c.draft).map((c) => c.slug);
    const leaked = real.flatMap((s) => (s.guides ?? []).filter((g) => g.city && draftSlugs.includes(g.city)).map((g) => `${s.country}/${g.city}`));
    check(`本物の表に、下書きの街の案内が無い（下書き ${draftSlugs.length}街）`, leaked.length === 0, leaked.join(" "));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/* ------------------------------- c. ［つぎ］の札に、あとから始まる案内が付く */
console.log("\n# c. ［つぎ］の札に、滞在の初日より後に始まる案内が付く");
{
  const rows = rowsOf(cutGuides);
  const other = [
    ...rows,
    { city: "z", from: "2030-01-01", country: "y", stay: "2030-01-01" },
    { city: "w", from: "2030-03-01", country: "x", stay: "2029-01-01" },
  ];
  const card = { country: "x", from: "2030-03-01" };
  const cities = (role, d) => guidesForStay(other, card, role, at(d)).map((g) => g.city).join();
  check("［つぎ］は、着く日より後に始まる案内も付く（a,b）。ほかの国・ほかの滞在のは付かない", cities("next", "2030-02-20") === "a,b", cities("next", "2030-02-20"));
  check("［いまここ］は、まだ始まっていない案内も付く（前もって見せる）", cities("here", "2030-03-03") === "a,b", cities("here", "2030-03-03"));
  check("［いまここ］は、終わった案内を出さない", cities("here", "2030-03-10") === "b", cities("here", "2030-03-10"));
  check("終わる日の当日は、まだ出す", cities("here", "2030-03-07") === "a,b", cities("here", "2030-03-07"));

  /* 本物の表（クロアチア）: 12/12 に着く国の 12/19 からの街が、12/07 の［つぎ］に付く */
  const { STAYS } = load(join(SITE, "content", "stays.ts"));
  const real = STAYS.flatMap((s) =>
    cutGuides({ from: s.from, ...(s.to ? { to: s.to } : {}) }, s.guides ?? []).map((g) => ({ ...g, country: s.country, stay: s.from })),
  );
  const cro = STAYS.find((s) => s.country === "croatia");
  if (!cro) give(2, "content/stays.ts にクロアチアの行が無い");
  const got = guidesForStay(real, cro, "next", at("2026-12-07"));
  check(
    "本物: 12/07 の［つぎ］（クロアチア）に、初日からのスプリトと、12/19 からのドゥブロヴニクが付く",
    got.length === 2 && got[0].href === "/travel/croatia/split" && got[0].from === cro.from
      && got[1].href === "/travel/croatia/dubrovnik" && got[1].from === "2026-12-19" && got[1].from > cro.from,
    JSON.stringify(got.map((g) => [g.href, g.from])),
  );
  /* 対照: 着く日の正午で1本選ぶ前の形（`guideOn`）だと、12/12 の札に付かない */
  check("対照: 着く日の正午で1本選ぶ形では、同じ案内が付かない（直す前の形）", guideOn(real.filter((g) => g.country === "croatia" && g.city === "dubrovnik"), at(cro.from)) === null);
}

/* ------------------------------- d. ほかに案内を日で選ぶ所も、案内の from で切る */
console.log("\n# d. ほかに案内を日で選ぶ所も、案内の from で切っている");
for (const [file, why] of [
  ["lib/guideStop.ts", "足もとの街のガイド"],
  ["lib/cardDays.ts", "カードの「その日に居た所」"],
]) {
  const src = readFileSync(join(SITE, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  check(`${why}（${file}）が cutGuides で案内の期間を切っている`, /cutGuides\s*\(/.test(src));
  check(`${why}（${file}）が、滞在の案内の1本目だけを拾っていない`, !/guides\??\.\s*find\s*\(|guides\??\s*\[\s*0\s*\]/.test(src));
}

console.log(`\n通った ${OK} / 落ちた ${BAD}`);
if (OK === 0) give(2, "数えるものがありませんでした。");
process.exit(BAD ? 1 : 0);
