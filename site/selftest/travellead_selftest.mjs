/**
 * **「歩いた国」の面の頭と歩いた国の数が、島の［いまここ］と同じ日本時間の日に国を替えるか**（`docs/island-misses.md` #376）。
 *
 *     node site/selftest/travellead_selftest.mjs
 *
 * 終了コード 0=通った / 1=落ちた / 2=数えるものが無い・対照が落ちない（数えた答えを信じられない）。
 *
 * ## なぜ要るか
 *
 * 2026-12-11、重い見張り（`tools/sprites/preclaim.mjs`）が `/travel` の前置き
 * 「…セルビアまで来ました。いまはバルカン諸国周遊のとちゅうです。」を **JS が動く前にしか無い字**として拾った
 * （master の run 48881631315）。焼いたのが 21:41 UTC、`/travel` を読んだのが 22:19 UTC。
 * **どちらも日本時間では 12/12（クロアチアに入る日）** なのに、前置きの国だけが旅の暦（`tripDate`。UTC+2 で、
 * 0時が 22:00 UTC）で日を切っていたので、焼いた字はセルビア・画面の字はクロアチアに割れた。
 *
 * 島のほかの［いまここ］（`lib/stayHere.ts`）と毎晩の焼き直し（`python/stays.py`）は日本時間で切る
 * （`docs/island-standards.md` §28.2）。旅の暦の0時（22:00 UTC）は、毎晩の焼き直しが走り出す時刻
 * （取り込みの後ろ。21:49〜23:32 UTC。`.github/workflows/rebake.yml` の頭）のまん中に落ちる。
 *
 * ## 見ているもの（国の替わる日は滞在の表から引く。手で並べない）
 *
 *  1. 国が替わる日（`content/stays.ts` の各行の `from`）ごとに、**同じ日本時間の日のうちなら、
 *     いつ焼いていつ読んでも、前置きの国（`app/travel/lead.ts` の `mapLead`）が同じ**。
 *     時刻は日本時間の 00:30・06:00（今回焼いた形。21:00 UTC）・07:19（今回読んだ形。22:19 UTC）・23:30
 *  2. 前置きの国が、その時刻の［いまここ］（`stayHere`）の国と同じ
 *  3. いま歩いている国（`walkingCountries`）の入った日に、歩いた国の数（`countriesWalked`）が
 *     **日本時間の0時に1つ増え**、章の国（`chapterCountries`）に入る。歩いている国が無い日は見送る（数を出す）
 *
 * ## 対照（落ちるときに落ちる。`docs/island-standards.md` §15）
 *
 * 本物を数える前に、わざと壊した写しで落ちることを見る。落ちなければ 2 で止まる。
 *
 *  - 前置きの国を旅の暦で切る写し（2026-12-11 までの形）→ 1 と 2 が落ちる
 *  - 日を切る1か所（`lib/guideDay.ts` の `guideDay`）を旅の暦にした写し → 3 が落ちる（歩いている国があるとき）
 *
 * 本体を差し替えて確かめるときは `LEAD_TS=<写し> ` / `WALKED_TS=<写し> ` を前に付ける
 * （直す前の形: `git show <直す前>:site/content/walked.ts > /tmp/walked-old.ts`）。
 */
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdtempSync, writeFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const SITE = join(dirname(SELF), "..");
const LEAD_SRC = process.env.LEAD_TS || join(SITE, "app", "travel", "lead.ts");
const WALKED_SRC = process.env.WALKED_TS || join(SITE, "content", "walked.ts");
/* CI は `site` の `npm ci` で入る版。手元の箱に無ければ PATH の tsc（JS が出れば足りる） */
const TSC = existsSync(join(SITE, "node_modules", ".bin", "tsc")) ? join(SITE, "node_modules", ".bin", "tsc") : "tsc";

/* ------------------------------------------------------------------ 数える側（子）
   `TL_OUT` に組み立て済みの木が渡ってきたら、数えて、落ちた番号を最後の行に出して終わる。
   対照も本物も同じこの関数で数える（数えかたを2つ持たない）。 */
if (process.env.TL_OUT) process.exit(count(process.env.TL_OUT));

/* ------------------------------------------------------------------ 組み立て（親） */
const WORK = mkdtempSync(join(tmpdir(), "travellead-src-"));
const OUT = mkdtempSync(join(tmpdir(), "travellead-out-"));

/** `cwd` は写しの置き場。TypeScript 6 は、居る場所に `tsconfig.json` があると名指しのファイルを組み立てない */
function tsc(args, cwd = WORK) {
  try {
    execFileSync(TSC, args, { stdio: "pipe", cwd });
  } catch {
    /* 型の文句（`@types/node` の無い箱・`@/…` の型）で 1 を返しても、JS は書き出されている */
  }
}

writeFileSync(
  join(WORK, "tsconfig.json"),
  JSON.stringify({
    compilerOptions: {
      target: "ES2022",
      module: "commonjs",
      esModuleInterop: true,
      skipLibCheck: true,
      strict: false,
      noEmitOnError: false,
      outDir: OUT,
      rootDir: SITE,
      /* `baseUrl` は書かない。TypeScript 6 が廃止予告で止まり、JS を1枚も出さない（手元の箱の tsc で当たった）。
         `paths` を絶対の置き場で書けば、5 でも 6 でも引ける */
      paths: { "@/*": [join(SITE, "*")] },
      types: [],
    },
    /* 数える側が読むものは全部名指しする（前置きが［いまここ］を読まない写しでも、比べる相手は組み立てる） */
    files: ["app/travel/lead.ts", "content/walked.ts", "lib/stayHere.ts", "lib/guideDay.ts"].map((f) => join(SITE, f)),
  }),
);
tsc(["-p", join(WORK, "tsconfig.json")]);

/** 1枚だけ組み立て直して、`dir` の木の `rel`（拡張子なし）に差し替える */
function swapInto(dir, src, rel) {
  const name = `${rel.replace(/\//g, "_")}.ts`;
  const tmp = join(mkdtempSync(join(tmpdir(), "travellead-one-")), name);
  copyFileSync(src, tmp);
  tsc([tmp, "--outDir", dirname(tmp), "--module", "commonjs", "--target", "es2022", "--skipLibCheck"], dirname(tmp));
  copyFileSync(tmp.replace(/\.ts$/, ".js"), join(dir, `${rel}.js`));
}
if (process.env.LEAD_TS) swapInto(OUT, LEAD_SRC, "app/travel/lead");
if (process.env.WALKED_TS) swapInto(OUT, WALKED_SRC, "content/walked");
for (const rel of ["app/travel/lead", "content/walked", "lib/stayHere", "lib/guideDay", "content/stays"]) {
  if (!existsSync(join(OUT, `${rel}.js`))) {
    console.log(`✗ 組み立てられない: ${rel}.js が出ていない（${TSC}）`);
    process.exit(2);
  }
}

/** 子を走らせて、落ちた番号を返す */
function run(dir) {
  const r = spawnSync(process.execPath, [SELF], { env: { ...process.env, TL_OUT: dir }, encoding: "utf8" });
  const last = (r.stdout || "").trim().split("\n").at(-1) || "";
  const m = last.match(/^FAILED=(.*)$/);
  return { code: r.status, failed: m ? m[1].split(",").filter(Boolean) : null, out: r.stdout + (r.stderr || "") };
}

/* ------------------------------------------------------------------ 対照 */
const controls = [];

/* 対照1: 前置きの国を旅の暦（UTC+2）で切る。2026-12-11 までの `lastCountry` と同じ式 */
{
  const dir = mkdtempSync(join(tmpdir(), "travellead-c1-"));
  cpSync(OUT, dir, { recursive: true });
  const src = join(mkdtempSync(join(tmpdir(), "travellead-c1src-")), "lead.ts");
  writeFileSync(
    src,
    `import { tripDate } from "@/content/chapters";
import { STAYS } from "@/content/stays";
import { tripPageOf } from "@/content/trip";
import { stayNow, travelNow } from "@/lib/stay";
import { stayCard } from "@/lib/stayHere";
export function mapLead(at: Date) {
  const day = tripDate(at);
  const s = [...STAYS].filter((x) => x.from <= day).sort((a, b) => a.from.localeCompare(b.from)).at(-1);
  const trip = travelNow(at);
  return { trip, stay: stayNow(at), dest: tripPageOf(trip?.slug), region: s ? stayCard(s).countryName : "" };
}
`,
  );
  swapInto(dir, src, "app/travel/lead");
  controls.push({ name: "前置きの国を旅の暦で切る写し", dir, want: ["1", "2"] });
}

/* 対照2: 日を切る1か所を旅の暦（UTC+2）にする */
{
  const dir = mkdtempSync(join(tmpdir(), "travellead-c2-"));
  cpSync(OUT, dir, { recursive: true });
  writeFileSync(
    join(dir, "lib", "guideDay.js"),
    `"use strict";
const real = require(${JSON.stringify(join(OUT, "lib", "guideDay.js"))});
module.exports = { ...real, guideDay: (d) => new Date(d.getTime() + 2 * 3600_000).toISOString().slice(0, 10) };
`,
  );
  controls.push({ name: "日を切る1か所（guideDay）を旅の暦にした写し", dir, want: ["3"], needWalking: true });
}

const real = run(OUT);
const walkingSeen = /歩いている国 [1-9]/.test(real.out);
let broken = false;
for (const c of controls) {
  if (c.needWalking && !walkingSeen) {
    console.log(`対照「${c.name}」: 見送り（歩いている国が無い日）`);
    continue;
  }
  const r = run(c.dir);
  const ok = r.failed && c.want.every((w) => r.failed.includes(w));
  console.log(`対照「${c.name}」: ${ok ? "落ちた" : "落ちない"}（落ちた番号 ${r.failed?.join(",") || "なし"} / ほしい ${c.want.join(",")}）`);
  if (!ok) broken = true;
}
if (broken) {
  console.log("✗ 対照が落ちない。本物の答えを信じられないので、数えずに止める");
  process.exit(2);
}

console.log("── 本物");
console.log(real.out.trim().split("\n").filter((l) => !l.startsWith("FAILED=")).join("\n"));
process.exit(real.code ?? 2);

/* ------------------------------------------------------------------ 数える（子） */
function count(dir) {
  const orig = Module._resolveFilename;
  Module._resolveFilename = function (request, ...rest) {
    if (request.startsWith("@/")) return orig.call(this, join(dir, request.slice(2)), ...rest);
    return orig.call(this, request, ...rest);
  };
  const req = createRequire(join(dir, "x.js"));
  const { mapLead } = req(join(dir, "app", "travel", "lead.js"));
  const { stayHere } = req(join(dir, "lib", "stayHere.js"));
  const { STAYS } = req(join(dir, "content", "stays.js"));
  const { walkingCountries, countriesWalked, chapterCountries } = req(join(dir, "content", "walked.js"));
  const { chapterNow } = req(join(dir, "content", "chapters.js"));

  /** 日本時間のその日の、その時刻 */
  const jst = (day, hm) => new Date(`${day}T${hm}:00+09:00`);
  const prevDay = (d) => new Date(Date.parse(`${d}T00:00:00Z`) - 86400_000).toISOString().slice(0, 10);
  const utc = (t) => t.toISOString().slice(5, 16).replace("T", " ");
  const TIMES = ["00:30", "06:00", "07:19", "23:30"];

  const failed = new Set();
  const say = (n, ok, line, bad) => {
    console.log(`${ok ? "✓" : "✗"} ${n}. ${line}`);
    for (const b of bad.slice(0, 5)) console.log(`     ${b}`);
    if (bad.length > 5) console.log(`     ……ほか ${bad.length - 5}件`);
    if (!ok) failed.add(String(n));
  };

  const days = [...new Set(STAYS.map((s) => s.from).filter(Boolean))].sort();
  if (!days.length) {
    console.log("✗ 滞在の表に着いた日が1つも無い（数えるものが無い）");
    console.log("FAILED=");
    return 2;
  }

  /* 1. 同じ日本時間の日のうちなら、焼いた時刻と読んだ時刻で前置きの国が割れない */
  const bad1 = [];
  for (const d of days) {
    const got = TIMES.map((hm) => ({ hm, t: jst(d, hm), region: mapLead(jst(d, hm)).region }));
    if (new Set(got.map((g) => g.region)).size > 1)
      bad1.push(`${d}（日本時間）: ${got.map((g) => `${g.hm}（${utc(g.t)} UTC）→ ${g.region || "空"}`).join(" / ")}`);
  }
  say(1, !bad1.length, `国が替わる ${days.length}日で、日本時間の同じ日のうちに焼いて読めば前置きの国が同じ（割れた日 ${bad1.length}）`, bad1);

  /* 2. 前置きの国が、島の［いまここ］と同じ */
  const bad2 = [];
  for (const d of days)
    for (const hm of TIMES) {
      const t = jst(d, hm);
      const a = mapLead(t).region;
      const b = stayHere(t)?.countryName ?? "";
      if (a !== b) bad2.push(`${d} ${hm}（日本時間）: 前置き ${a || "空"} / ［いまここ］ ${b || "空"}`);
    }
  say(2, !bad2.length, `前置きの国が［いまここ］（stayHere）と同じ（食い違い ${bad2.length} / ${days.length * TIMES.length}）`, bad2);

  /* 3. 歩いている国の数と章の国が、日本時間の0時に替わる */
  const walking = walkingCountries();
  console.log(`  歩いている国 ${walking.length}（${walking.map((k) => `${k.name} ${k.entered}`).join("・") || "なし"}）`);
  const bad3 = [];
  for (const k of walking) {
    const eve = countriesWalked(jst(prevDay(k.entered), "23:30"));
    const after = TIMES.map((hm) => countriesWalked(jst(k.entered, hm)));
    if (after.some((n) => n !== eve + 1))
      bad3.push(`${k.name}（${k.entered}）: 前の日 23:30 → ${eve} / 当日 ${TIMES.map((hm, i) => `${hm} → ${after[i]}`).join(" / ")}（日本時間）`);
    const ch = chapterNow(jst(k.entered, "12:00"));
    if (!chapterCountries(ch, jst(k.entered, "00:30")).some((x) => x.slug === k.slug))
      bad3.push(`${k.name}（${k.entered}）: 当日 00:30（日本時間）の章の国（${ch.name}）に入っていない`);
  }
  if (walking.length) say(3, !bad3.length, `歩いている国 ${walking.length}つの入った日に、数と章の国が日本時間の0時に替わる（外れ ${bad3.length}）`, bad3);
  else console.log("- 3. 見送り（歩いている国が無い日。数える境目が 0）");

  console.log(`FAILED=${[...failed].join(",")}`);
  return failed.size ? 1 : 0;
}
