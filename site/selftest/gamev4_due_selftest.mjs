/**
 * **島で待っている受け取りの知らせと、くらしが届かないときの1枚**（`site/components/game/v4/due4.ts`・`Isle4.tsx`）。
 *
 *     node site/selftest/gamev4_due_selftest.mjs
 *     BREAK=count-edit node site/selftest/gamev4_due_selftest.mjs   # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 起きたこと（2026-12-23）: 数日ぶりに戻った人に「旅の荷物が届きました」が出なかった（降りる途中に出て、見える前に消えた）。
 * 編集が仕上がっても・市場で売れても、島では何も言わなかった。くらしが届かないと、案内もスタミナも黙って消えた。
 *
 * 足（確かめ）:
 *  1. count  旅・料理・ショート・市場の4つを、時刻が過ぎた分も数える。数え直す時刻に、旅と編集の終わりが入る
 *  2. news   言えないあいだ（降りる途中・板が開いている）に増えた分を、言うまで覚えておく。来たときに待っていた分も言う。
 *            その受け取りの板が開いていれば言わない。受け取ったら言わない
 *  3. line   1つなら品と場所、2つ以上なら行く所を1枚にまとめる。降りた直後の1枚は「おかえり」で始まる
 *  4. act    4つとも、施設の前の決めるボタンが受け取りに替わる
 *  5. isle   島の画面が、降りきって何も重なっていないときに出し、消すまでの長さを見えてから数える。くらしが届かないときに
 *            待っていることと「もう一度」を出す
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const DUE = readFileSync(join(V4, "due4.ts"), "utf8");
const ISLE = readFileSync(join(V4, "Isle4.tsx"), "utf8");

/** 対照: [名前, 落ちるはずの足, ファイル, 外す字, 入れる字] */
const CONTROLS = [
  ["count-edit", "count", "due", "(edit?.done?.n ?? 0) + (edit?.busy ?? []).filter((b) => b.endsAt <= now).length", "0"],
  ["count-market", "count", "due", "(market?.mine ?? []).filter((x) => (x.proceeds ?? 0) > 0).length", "0"],
  ["count-times", "count", "due", "...(parts(v)?.edit?.busy ?? [])", ""],
  ["news-keep", "news", "due", "(wait.includes(d.id) || ", "(false || "],
  ["news-first", "news", "due", "(was?.[d.id] ?? 0)", "(was?.[d.id] ?? now[d.id])"],
  ["news-open", "news", "due", " && open !== d.board", ""],
  ["line-one", "line", "due", "if (on.length === 1) return hi + on[0].line;", "if (on.length) return hi + on[0].line;"],
  ["line-back", "line", "due", 'back ? "おかえり！" : ""', '""'],
  ["act-edit", "act", "due", 'spot: "seedShed"', 'spot: "edit"'],
  ["isle-clear", "isle", "isle", "if (!clear || !news.length || toast) return;", "if (!news.length) return;"],
  ["isle-down", "isle", "isle", "const clear = down && ready", "const clear = ready"],
  ["isle-bare", "isle", "isle", "ready && bare;", "ready;"],
  ["isle-seen", "isle", "isle", "if (!toast || !ready || toastHeld) return;", "if (!toast || toastHeld) return;"],
  ["isle-held", "isle", "isle", "}, [toast, ready, toastHeld]);", "}, [toast, ready, bareNow]);"],
  ["isle-wait", "isle", "isle", "{waitMe && !toast", "{false && !toast"],
];
const LEGS = ["count", "news", "line", "act", "isle"];

register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
let PATCH = {};
export function initialize(d) { PATCH = d.patch; }
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  return r.url.split("?")[0].endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r;
}
export async function load(url, ctx, next) {
  const i = url.indexOf("?ctl=");
  if (i < 0) return next(url, ctx);
  const c = PATCH[url.slice(i + 5)];
  return { format: "module-typescript", source: readFileSync(fileURLToPath(url.slice(0, i)), "utf8").replace(c[0], () => c[1]), shortCircuit: true };
}`),
  { data: { patch: Object.fromEntries(CONTROLS.map((c) => [c[0], [c[3], c[4]]])) } },
);

const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");
const T = Date.UTC(2026, 11, 23, 3, 0, 0);
const MIN = 60_000;

function check(m, isle) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, why) => !cond && bad[leg].push(why);
  const v = {
    travel: { trips: [{ ready: false, endsAt: T - 1 }, { ready: false, endsAt: T + 9 * MIN }] },
    edit: { busy: [{ endsAt: T - 1 }, { endsAt: T + 5 * MIN }], done: { n: 1 } },
    market: { mine: [{ proceeds: 120 }, { proceeds: 0 }] },
  };
  const n = m.dueCount4(v, 2, T);
  ok("count", n.trip === 1 && n.dish === 2 && n.edit === 2 && n.market === 1, `数が合わない ${JSON.stringify(n)}`);
  ok("count", m.dueCount4(v, 0, T + 6 * MIN).edit === 3, "編集の終わる時刻を過ぎても、口を読み直すまで数えない");
  ok("count", Object.values(m.dueCount4(null, 0, T)).every((x) => x === 0) && Object.values(m.dueCount4({}, 0, T)).every((x) => x === 0), "欄の無い答えで数が出る・投げる");
  const at = m.dueTimes4(v, T);
  ok("count", at.includes(T + 5 * MIN) && at.includes(T + 9 * MIN) && at.length === 2, "数え直す時刻に、旅と編集の終わりが無い");

  const no = m.NO_DUE4;
  const all = { trip: 1, dish: 1, edit: 1, market: 1 };
  ok("news", m.dueNews4([], null, all, null).join() === "trip,dish,edit,market", "島に来たときに待っていた分を言わない");
  ok("news", m.dueNews4([], no, { ...no, edit: 1 }, null).join() === "edit", "増えた分を言わない");
  ok("news", m.dueNews4(["trip"], { ...no, trip: 1 }, { ...no, trip: 1, dish: 1 }, null).join() === "trip,dish", "言えないあいだに待たせていた分を忘れる");
  ok("news", m.dueNews4(["trip"], { ...no, trip: 1 }, no, null).length === 0, "受け取ったあとも言う");
  ok("news", m.dueNews4([], { ...no, dish: 1 }, { ...no, dish: 1 }, null).length === 0, "言った分をもう一度言う");
  for (const d of m.DUE4) ok("news", m.dueNews4([], no, { ...no, [d.id]: 1 }, d.board).length === 0, `${d.id}: その板を開いて見ているのに言う`);

  for (const d of m.DUE4) {
    const l = m.dueLine4([d.id], false);
    ok("line", /受け取れます$/.test(l ?? "") && (l ?? "").includes(m.PLACES4[d.place].name), `${d.id}: 「${l}」が、どこで受け取れるかを言わない`);
    ok("line", m.dueLine4([d.id], true) === `おかえり！${l}`, `${d.id}: 降りた直後に「おかえり」が付かない`);
    ok("act", /受け取る$/.test(m.dueAct4(d.spot, { ...no, [d.id]: 1 }) ?? "") && m.dueAct4(d.spot, no) === null, `${d.id}: 施設の前のボタンが受け取りに替わらない`);
    ok("act", d.spot === m.PLACE_SPOT4[d.place], `${d.id}: 決めるボタンの出る所（${m.PLACE_SPOT4[d.place]}）と鍵が違う`);
  }
  const both = m.dueLine4(["trip", "dish"], true);
  ok("line", both === "おかえり！乗り場・宿の台所で、受け取れるものがあります", `2つ待っている人に「${both}」`);
  ok("line", m.dueLine4([], true) === null, "無いのに言う");

  const s = strip(isle);
  const has = (x) => s.includes(x);
  ok("isle", has("if (!clear || !news.length || toast) return;") && has("const text = dueLine4(news, !greeted.current);"), "何かが重なっているあいだに知らせを出す");
  ok("isle", has("const clear = down && ready && bare;") && /const \{[^}]*\bbare\b[^}]*\} = useStage4\(\);/.test(s) && has('setDown(m === "near" && phase === "end");'), "島に降りきる前に知らせを出す");
  ok("isle", /if \(!toast \|\| !ready \|\| toastHeld\) return;\s*const id = window\.setTimeout\(\(\) => setToast\(null\)/.test(s), "消すまでの長さを、見える前から数える");
  ok("isle", has("const toastHeld = !!toast?.go && !bareNow;") && has("}, [toast, ready, toastHeld]);"), "板を開け閉めするたびに、消すまでの長さを数え直す（台所に出入りするあいだ消えず、帯を隠し続ける）");
  ok("isle", has("{waitMe && !toast") && has("const lacking = signedIn && !view && ready && down;") && has("つながるのを待っています"), "くらしが届かないことを、島の上で言わない");
  ok("isle", s.split("waitBody").length - 1 >= 3 && has("onClick={() => void askMe()}"), "届かないときの板に「もう一度」が無い");
  return bad;
}

const url = pathToFileURL(join(V4, "due4.ts")).href;
const extra = { PLACES4: (await import(pathToFileURL(join(V4, "district.ts")).href)).PLACES4, PLACE_SPOT4: (await import(pathToFileURL(join(V4, "signs4.ts")).href)).PLACE_SPOT4 };
async function run(c) {
  let isle = ISLE;
  if (c) {
    const src = c[2] === "due" ? DUE : ISLE;
    const n = src.split(c[3]).length - 1;
    if (n !== 1) {
      console.error(`対照 ${c[0]}: 書き換える字が ${n} か所（1か所のはず）`);
      process.exit(2);
    }
    if (c[2] === "isle") isle = ISLE.replace(c[3], () => c[4]);
  }
  const m = { ...(await import(url + (c?.[2] === "due" ? `?ctl=${c[0]}` : ""))), ...extra };
  return check(m, isle);
}
const show = (bad) => LEGS.flatMap((l) => bad[l].map((w) => console.log(`✕  ${l}: ${w}`))).length;

const want = process.env.BREAK;
if (want) {
  const c = CONTROLS.find((x) => x[0] === want);
  if (!c) process.exit(2);
  process.exit(show(await run(c)) ? 1 : 0);
}
let fail = show(await run(null));
for (const c of CONTROLS) {
  const bad = await run(c);
  const hit = LEGS.filter((l) => bad[l].length);
  if (hit.join() !== c[1]) {
    console.log(`✕  対照 ${c[0]}: ${c[1]} だけが落ちるはずが [${hit.join()}]`);
    fail++;
  }
}
console.log(fail ? `${fail} 件 NG` : `ぜんぶ OK（足 ${LEGS.length}・対照 ${CONTROLS.length}）`);
process.exit(fail ? 1 : 0);
