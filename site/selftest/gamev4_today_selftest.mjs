/**
 * **島の帯が、いまできないこと・終わったことを指していないか。**（`docs/island-game-v4-story.md` VU-67・VS-28。2026-12-23 の点検）
 *
 *     node site/selftest/gamev4_today_selftest.mjs
 *     BREAK=trip node site/selftest/gamev4_today_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * 起きたこと: 旅の枠がふさがっているのに帯が「旅に出る」・スタミナが無いのに「店で食べる」と言い、行くと何もできなかった。今日の依頼を
 * 全部終えても「デイリー依頼でたまる」のままで、第8話を読み終えると帯ごと消えた。
 *
 *  1. away   枠が全部ふさがっていたら、旅に出る手順は「荷物を受け取る」か「届くまで島で拾う」に替わる。枠が空いていれば替わらない
 *  2. rest   食べる・撮る分のスタミナが無ければ、手順は「休む」に替わる。足りる人・もう始めている人は替わらない
 *  3. today  今日できること1つの順（受け取り → 残りの依頼 → 買えるレシピ → 図鑑）
 *  4. over   最後の話を読み終えた人だけ「読み終えた」。レベルを待つ人・追っている物語のある人は違う
 *  5. wire   帯と「いまやること」と施設の板が、この答えを使う
 *
 * TS は本体をそのまま Node の型の取り除きで読む（`story_now_selftest.mjs` と同じ手）。0=通った / 1=落ちた
 */

import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const NOW = "now.ts";
const TODAY = "today.ts";
const LEAD4 = "lead4.ts";
const TEXT = Object.fromEntries(
  ["story/Layer4.tsx", "story/lead.ts", "Isle4.tsx", "world/Weary4.tsx", "world/gourmet/Layer.tsx", "world/photo/Photo4.tsx"].map((p) => [p, readFileSync(join(V4, p), "utf8")]),
);
/** [名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["trip", "away", NOW, "    if (!v.travel?.slots || trips.length < v.travel.slots) return null;", "    if (trips) return null;"],
  ["tired", "rest", NOW, "    return n > 0 ? { step: \"k77:lack:rest\"", "    return n > 999 ? { step: \"k77:lack:rest\""],
  ["bags", "today", TODAY, "DUE4[id].count(v!, now) > 0", "false"],
  ["done", "today", TODAY, "v?.daily?.tasks.some((t) => !t.done)", "v?.daily?.tasks.length"],
  ["level", "over", TODAY, "!s.chooseAt && ", ""],
  ["band", "wire", LEAD4, "sub: over ? todo.text : DAILY_DONE_HINT", "sub: null"],
  ["foot", "wire", "world/Weary4.tsx", "<Tired4\n", "<i\n"],
  ["shopfoot", "wire", "world/gourmet/Layer.tsx", "<Weary4 ", "<i "],
  ["towerfoot", "wire", "world/photo/Photo4.tsx", "<Weary4\n", "<i\n"],
];
const LEGS = ["away", "rest", "today", "over", "wire"];
const swap = (src, c) => {
  if (src.split(c[3]).length !== 2) throw new Error(`対照 ${c[0]} の当て先が1つでない`);
  return src.replace(c[3], () => c[4]);
};
const patch = {};
for (const c of CONTROLS) if (c[2].endsWith(".ts")) patch[c[0]] = { file: `/story/${c[2]}`, src: swap(readFileSync(join(V4, "story", c[2]), "utf8"), c) };

register(
  "data:text/javascript," +
    encodeURIComponent(`
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { stripTypeScriptTypes } from "node:module";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
let PATCH = {};
export function initialize(d) { PATCH = d; }
export async function resolve(spec, ctx, next) {
  const p = ctx.parentURL ?? "";
  const tag = p.includes("?ctl=") ? p.slice(p.indexOf("?ctl=")) : "";
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  if (!/^(\\.|file:)/.test(spec)) return next(spec, ctx);
  const u = new URL(spec, p).href;
  const base = u.split("?")[0];
  const own = u.includes("?ctl=") ? u.slice(u.indexOf("?ctl=")) : tag;
  for (const e of ["", ".ts", ".tsx", "/index.ts"]) {
    if ((e || /\\.[a-z]+$/.test(base)) && existsSync(fileURLToPath(base + e))) {
      return { url: base + e + own, shortCircuit: true, ...(base.endsWith(".json") ? { importAttributes: { type: "json" } } : {}) };
    }
  }
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  const [file, tag] = url.split("?ctl=");
  const x = tag && PATCH[tag];
  if (x && file.endsWith(x.file)) return { format: "module", shortCircuit: true, source: stripTypeScriptTypes(x.src) };
  return next(url, ctx);
}`),
  { parentURL: import.meta.url, data: patch },
);

const NOW_AT = 1_000_000;
const read = async (ctl) => {
  const q = ctl ? `?ctl=${ctl}` : "";
  const u = (f) => pathToFileURL(join(V4, "story", f)).href + q;
  return { ...(await import(u(NOW))), ...(await import(u(TODAY))), ...(await import(u(LEAD4))) };
};

async function run(ctl) {
  const m = await read(ctl && patch[ctl[0]] ? ctl[0] : null);
  const text = { ...TEXT };
  if (ctl && text[ctl[2]]) text[ctl[2]] = swap(text[ctl[2]], ctl);
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (l, c, w) => void (c || bad[l].push(w));
  const story = (step, chapter, done = []) => ({ chapter, ready: true, level: null, step: { chapter, step, until: null }, open: [{ chapter, step, until: null }], done, tips: [] });
  const lead = (step, chapter, v, done) => m.withLack(story(step, chapter, done), v, NOW_AT, NOW_AT)?.lack?.st?.step ?? null;
  const cities = [{ id: "a", open: true }, { id: "b", open: true }];
  const trips = (...ends) => ({ level: 1, slots: 1, cities, trips: ends.map((e, i) => ({ slot: `s${i}`, city: "a", endsAt: e, ready: e <= NOW_AT })) });
  for (const step of ["k77:dispatch", "k77:dispatch2", "play:dispatch", "k77:trip2city"]) {
    ok("away", lead(step, "c2", { travel: trips(NOW_AT + 600_000) }) === "k77:lack:wait", `${step}: 枠がふさがっているのに ${lead(step, "c2", { travel: trips(NOW_AT + 600_000) })}`);
    ok("away", lead(step, "c2", { travel: trips(NOW_AT - 1) }) === "k77:lack:trip", `${step}: 荷物が届いているのに受け取りを言わない`);
    ok("away", lead(step, "c2", { travel: trips() }) === null, `${step}: 枠が空いているのに替えた`);
  }
  const low = { stamina: { v: 1, max: 100 }, gourmet: { cost: 10 }, photo: { cost: 10 } };
  ok("rest", lead("k77:media1", "c5g", low) === "k77:lack:rest", "食べるスタミナが無いのに、店へ行かせる");
  ok("rest", lead("k77:media1", "c5p", low) === "k77:lack:rest", "撮るスタミナが無いのに、展望台へ行かせる");
  ok("rest", lead("k77:media1", "c5g", { ...low, stamina: { v: 10, max: 100 } }) === null, "足りるのに休ませる");
  ok("rest", lead("k77:media1", "c5g", { ...low, gourmet: { cost: 10, play: {} } }) === null, "食べている途中の人を休ませる");
  const hob = [{ id: "cook", open: true }];
  const day = (...d) => ({ tasks: d.map((done) => ({ done })) });
  const at = (v) => JSON.stringify(m.todayNext({ hobbies: hob, ...v }, NOW_AT).go);
  ok("today", at({ travel: trips(NOW_AT - 1), daily: day(false) }) === '{"route":"busstop"}', "届いた荷物を先に言わない");
  const pot = (o) => ({ cook: { row: [{ play: { durMs: 9, clock: 9, next: null, done: true, ...o } }] } });
  for (const [v, act, route] of [
    [pot({}), "できた料理", "kitchen"], [pot({ failed: true }), "こげた鍋", "kitchen"], [{ edit: { done: { n: 1 } } }, "できたショート", "edit"],
    [{ market: { mine: [{ proceeds: 5, left: 0, status: "done" }] } }, "売り上げ", "market"], [{ market: { mine: [{ proceeds: 0, left: 2, status: "open", expiresAt: NOW_AT - 1 }] } }, "売れ残り", "market"],
  ]) {
    const t = m.todayNext({ hobbies: hob, daily: day(false), ...v }, NOW_AT);
    ok("today", t.act.startsWith(act) && t.go.route === route, `${act}が待っているのに「${t.act}」`);
  }
  ok("today", at({ daily: day(true, false) }) === '{"board":"daily"}', "残っている依頼を言わない");
  ok("today", at({ daily: day(true, true), coins: 100, shelf: { cook: [{ price: 50 }] } }) === '{"route":"recipe"}', "依頼を終えた人に、買えるレシピを言わない");
  ok("today", at({ daily: day(true, true), coins: 1, shelf: { cook: [{ price: 50 }] } }) === '{"board":"hobby:cook:book"}', "することの無い日に、行き先が無い");
  ok("today", m.dailyDone({ daily: day(true, true) }) && !m.dailyDone({ daily: day(true, false) }) && !m.dailyDone({ daily: day() }) && !m.dailyDone(null), "「今日の分はおしまい」の判断が違う");
  const end = { chapter: null, ready: false, level: null, step: null, open: [], done: ["c8"], tips: [], chooseAt: null };
  ok("over", m.storyOver(end), "最後の話を読み終えた人に、帯が無い");
  ok("over", !m.storyOver({ ...end, chooseAt: 9 }), "つぎの趣味を選ぶのを待つ人を、読み終えたと言う");
  ok("over", !m.storyOver({ ...end, open: [{ chapter: "pet:x", step: "p" }] }) && !m.storyOver({ ...end, done: [] }) && !m.storyOver(null), "物語の途中の人を、読み終えたと言う");
  /* いまの1つ（帯と「いまやること」が読む）が、今日の答えになる */
  const lead4 = (s, v) => m.leadOf4({ story: s, resident: { level: 5 }, levels: [], hobbies: hob, ...v }, { pos: null, district: null, points: [] }, NOW_AT);
  const bags = { travel: trips(NOW_AT - 1), daily: day(true, true) };
  const read8 = lead4(end, bags);
  ok("wire", read8.sub === m.todayNext({ hobbies: hob, ...bags }, NOW_AT).act && read8.at.place === m.todayNext({ hobbies: hob, ...bags }, NOW_AT).go.route, `読み終えた人の帯の補足が、今日の答えを使わない（「${read8.sub}」・${JSON.stringify(read8.at)}）`);
  const wait4 = { ...end, chapter: "c6", level: 9, left: 30, done: ["c5g"] };
  const stop = lead4(wait4, bags);
  ok("wire", stop.sub === m.DAILY_DONE_HINT && stop.at.place === m.todayNext({ hobbies: hob, ...bags }, NOW_AT).go.route && lead4(wait4, { daily: day(true, false) }).at.board === "daily", `今日の依頼を終えた人の帯が、今日の答えを使わない（「${stop.sub}」・${JSON.stringify(stop.at)}）`);
  ok("wire", text["Isle4.tsx"].includes("const { at } = ledRef.current.todo;") && text["Isle4.tsx"].includes("const go = goOf4(at);") && text["story/Layer4.tsx"].includes("const go = goOf4(led.at);"), "「いまやること」・帯が、今日の答えを使わない");
  for (const [p, w] of [["world/Weary4.tsx", "<Tired4\n"], ["world/gourmet/Layer.tsx", "<Weary4 "], ["world/photo/Photo4.tsx", "<Weary4\n"]]) ok("wire", text[p].includes(w), `${p}: スタミナが足りないとき、休む・食べるの道を出さない`);
  return bad;
}

const only = process.env.BREAK;
const ctl0 = only ? CONTROLS.find((c) => c[0] === only) : null;
if (only && !ctl0) {
  console.log(`✕ 知らない BREAK: ${only}`);
  process.exit(2);
}
let fell = 0;
const first = await run(ctl0);
for (const l of LEGS) {
  if (first[l].length) fell++;
  console.log(first[l].length ? `✕  ${l}: ${first[l].join(" / ")}` : `ok  ${l}`);
}
if (!only) {
  for (const c of CONTROLS) {
    const got = await run(c);
    const red = LEGS.filter((l) => got[l].length);
    const good = red.length === 1 && red[0] === c[1];
    if (!good) fell++;
    console.log(`[対照] BREAK=${c[0]} → ${good ? `○ ${c[1]} だけが落ちる` : `✕ 落ちた足: ${red.join("・") || "なし"}（狙いは ${c[1]}）`}`);
  }
}
process.exit(fell ? 1 : 0);
