/**
 * **焼いた「どの日に島に出るか」が、選びかたの決まり（`roster.ts`）どおりか。**
 *
 *     node site/selftest/cast_selftest.mjs
 *
 * 顔ぶれは焼くとき（`python/island_cast.py`）に決めて、画面には結果の字（`on`）だけを配る（決定の記録 0149）。
 * 決まりの正は `components/island/roster.ts` の `rosterOf` なので、**同じ点と同じ日を両方に渡して**、
 * 点から選んだ顔ぶれと、字から選んだ顔ぶれが同じ人になることを見る。
 *
 *  1. 字の長さぶんの全部の日 × 10・11・12人の島で、同じ顔ぶれ（名簿が痩せた日・全員点0の日も）
 *  2. 字は長さの日数でひと回りし、焼き直しが止まっても島が空にならない
 *  3. 字を持たない名簿（章の島）は、いままでどおり抽選する
 *  4. 使う側の人数（`FOLK_MAX`・`OUT_TODAY`）と、家の数が、焼くほうの表と同じ
 *  5. 本番の名簿で、どの日も10〜12人が出る・家を持つ人が家の数と同じ
 *
 * 対照: `BREAK=fixed|seed|weight` で焼くほうの決まりを1つずらすと、1 が落ちる（既定で全部回す）。
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SITE, "..");
register(
  "data:text/javascript," +
    encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  return r.url.endsWith(".json") ? { ...r, importAttributes: { type: "json" } } : r;
}`),
);
const load = (p) => import(pathToFileURL(join(SITE, p)).href);
const { rosterOf } = await load("components/island/roster.ts");
const { RESIDENTS } = await load("content/residents.ts");
const { ISLAND4 } = await load("components/game/v4/district.ts");

let bad = 0;
const check = (name, why) => {
  if (why) bad++;
  console.log(why ? `  NG   ${name} — ${why}` : `  ok   ${name}`);
};

const DAY = 20800;
/** 焼くほうに点を渡して、字と、表の数を貰う。`patch` は対照（決まりを1つずらす） */
const bake = (points, patch = "") =>
  JSON.parse(
    execFileSync(
      "python3",
      ["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(join(ROOT, "python"))}); import island_cast as c
${patch}
p = json.load(sys.stdin)
print(json.dumps({"on": [c.marks(x, ${DAY}) for x in p], "period": c.PERIOD, "seats": c.SEATS, "homes": c.HOMES, "day": c.jst_day()}))`],
      { input: JSON.stringify(points), encoding: "utf8" },
    ),
  );

/* 本番に近い形の作りものの名簿。値は式で作る（本番の点は置かない） */
const shape = (n, live) => Array.from({ length: n }, (_, i) => (i < live ? Math.round(1000 * (1 - (i / live) * 0.97)) / 1000 : 0));
/* 並びは点の順にしない。同点も混ぜる */
const mix = (list) => list.map((v, i) => [v, (i * 37) % list.length]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
const CASES = {
  ふだん: mix(shape(105, 41)),
  同点が多い日: mix(shape(90, 40).map((v) => Math.round(v * 5) / 5)),
  名簿が痩せた日: mix(shape(60, 7)),
  全員が点0の日: shape(40, 0),
  人が少ない日: shape(8, 5),
};
const names = Object.keys(CASES);

/** 点から選んだ顔ぶれと、字から選んだ顔ぶれの違う日の数 */
function diff(got) {
  let off = 0;
  names.forEach((name, c) => {
    const scored = CASES[name].map((score, id) => ({ id, days: 0, score }));
    const marked = CASES[name].map((_, id) => ({ id, days: 0, on: got.on[c][id] || undefined }));
    for (let d = DAY; d < DAY + got.period; d++)
      for (const max of got.seats) {
        const ids = (l) => rosterOf(l, max, d).map((p) => p.id).sort((a, b) => a - b).join();
        if (ids(scored) !== ids(marked)) off++;
      }
  });
  return off;
}

console.log("1. 焼いた字の顔ぶれが、決まりどおりか");
const base = bake(Object.values(CASES));
const off = diff(base);
const total = names.length * base.period * base.seats.length;
check(`${total}通り（名簿 ${names.length}種 × ${base.period}日 × ${base.seats.join("・")}人）で同じ人`, off && `${off}通りで違う`);
const CONTROLS = { fixed: "c.FIXED_SEATS = 3", weight: "c.TOP_WEIGHT = 30", seed: "r0 = c.rng; c.rng = lambda s: r0(s + 1)" };
for (const [name, patch] of Object.entries(CONTROLS))
  check(`対照 BREAK=${name}: 決まりをずらすと落ちる`, diff(bake(Object.values(CASES), patch)) === 0 && "ずらしても同じ顔ぶれのまま");

console.log("2. 焼き直しが止まった日");
const usual = CASES[names[0]].map((_, id) => ({ id, days: 0, on: base.on[0][id] || undefined }));
check("ひと回りのあとも、島が空にならない", [15, 40, 400].some((d) => rosterOf(usual, 12, DAY + d).length !== 12) && "12人そろわない日がある");

console.log("3. 字を持たない名簿（章の島）");
const chapter = Array.from({ length: 40 }, (_, id) => ({ id, days: 40 - id }));
check("いままでどおり抽選して12人", rosterOf(chapter, 12, DAY).length !== 12 && "12人出ない");

console.log("4. 人数と家の数が、焼くほうの表と同じか");
const num = (p, name) => Number(new RegExp(`${name}\\s*=\\s*(\\d+)`).exec(readFileSync(join(SITE, p), "utf8"))?.[1]);
const folkMax = num("components/game/scene.ts", "FOLK_MAX");
const outToday = num("components/island/villagers.ts", "OUT_TODAY");
check(`ゲーム ${folkMax}人・島 ${outToday}人`, (!base.seats.includes(folkMax) || !base.seats.includes(outToday)) && `焼くほうは ${base.seats}`);
const homes = ISLAND4.homes.filter((h) => h.role === "home").length;
check(`一般住宅 ${homes}軒`, homes !== base.homes && `焼くほうは ${base.homes}軒`);

console.log("5. 本番の名簿");
const owned = RESIDENTS.filter((r) => r.home).length;
check(`家を持つ人 ${owned}人`, owned !== Math.min(homes, RESIDENTS.length) && `家は ${homes}軒`);
const short = [];
for (let d = base.day; d < base.day + base.period; d++)
  for (const max of base.seats) if (rosterOf(RESIDENTS, max, d).length !== max) short.push(`${d}/${max}`);
check("どの日も、決まった人数が出る", short.length && `足りない日 ${short.length}`);

console.log(bad ? `\n${bad} 件落ちた` : "\nぜんぶ通った");
process.exit(bad ? 1 : 0);
