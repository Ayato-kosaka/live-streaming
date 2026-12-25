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
 * 4つを知らせるようになったあとも、こげた鍋で「料理ができました」と言い、期限の切れた売れ残りとペットの空腹は数えなかった。
 *
 * 足（確かめ）:
 *  1. count  表の7種を、0・1・2以上・時刻が過ぎた分まで数える。時刻で増えるものは、その時刻が数え直す時刻に入る
 *  2. news   言えないあいだ（降りる途中・板が開いている）に増えた分を、言うまで覚えておく。来たときに待っていた分も言う。
 *            その受け取りの板が開いていれば言わない。受け取ったら言わない
 *  3. line   1つなら品と場所、2つ以上なら行く所を1枚にまとめる（同じ所は1回）。降りた直後の1枚は「おかえり」で始まる
 *  4. act    7種とも、施設の前の決めるボタンが替わり、行き方の一覧に札が付く。押して入った先が受け取る口は、押したときに待っていたもの
 *  5. isle   島の画面が、降りきって何も重なっていないときに出し、消すまでの長さを見えてから数える。くらしが届かないときに
 *            待っていることと「もう一度」を出す
 *  6. pass   見えないあいだ・ほかの1行に置き換えられたとき・2つ同時の組の全部で、1つも言い落とさない
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const ISLE = readFileSync(join(V4, "Isle4.tsx"), "utf8");

/** 対照: [名前, 落ちるはずの足（1つか、いくつか）, ファイル, 外す字, 入れる字] */
const CONTROLS = [
  ["count-edit", "count,pass", "due", "(v.edit?.done?.n ?? 0) + (v.edit?.busy ?? []).filter((b) => b.endsAt <= now).length", "0"],
  ["nosale", "count,pass", "due", "(v.market?.mine ?? []).filter((x) => (x.proceeds ?? 0) > 0).length", "0"],
  ["unsold", "count,pass", "due", "(v.market?.mine ?? []).filter((x) => back(x, now)).length", "0"],
  ["burnt", "count,pass", "now", "(row ?? []).filter((r) => !r.play?.failed)", "(row ?? [])"],
  ["hungry", "count", "due", "p.full?.low || ", ""],
  ["count-times", "count", "due", "times: (v) => (v.edit?.busy ?? []).map((b) => b.endsAt),", "times: () => [],"],
  ["news-keep", "news,pass", "due", "(wait.includes(id) || ", "(false || "],
  ["news-first", "news,pass", "due", "(was?.[id] ?? 0)", "(was?.[id] ?? now[id])"],
  ["news-open", "news", "due", " && open !== ROWS[id].board", ""],
  ["nag", "news", "due", "ROWS[id].push && ", ""],
  ["overwrite", "pass", "due", "(ms < READ_MS ? shown : [])", "[]"],
  ["line-twice", "line", "due", "[...new Set(on.map((id) => at(ROWS[id].place)))]", "on.map((id) => at(ROWS[id].place))"],
  ["line-one", "line", "due", "if (on.length === 1) return hi + ROWS[on[0]].line;", "if (on.length) return hi + ROWS[on[0]].line;"],
  ["line-back", "line", "due", 'back ? "おかえり！" : ""', '""'],
  ["line-stay", "line", "due", "ids.some((id) => (home?.[id] ?? 0) > 0)", "ids.length > 0"],
  ["act-word", "act", "due", 'word: "片づける"', 'word: "受け取る"'],
  ["isle-home", "isle", "isle", "!greeted.current && dueHome4(news, home.current)", "!greeted.current"],
  ["isle-word", "isle", "isle", "word: dueWord4(door, due) ??", 'word: (dueAct4(door, due) && "受け取る") ||'],
  ["act-edit", "act", "signs", 'edit: "seedShed"', 'edit: "edit"'],
  ["act-claim", "act", "due", "const claim = id && ROWS[id].claim;", 'const claim = id && "trip";'],
  ["lostnote", "isle", "isle", "      saying.current = { ids: [], at: 0 };\n      setToast((t) => (t?.due", "      setToast((t) => (t?.due"],
  ["isle-again", "isle", "isle", "if (again.length) setNews((w) => [...again, ...w]);", ""],
  ["isle-clear", "isle", "isle", "if (!clear || !news.length || toast) return;", "if (!news.length) return;"],
  ["isle-down", "isle", "isle", "const clear = down && ready", "const clear = ready"],
  ["isle-bare", "isle", "isle", "ready && bare;", "ready;"],
  ["isle-seen", "isle", "isle", "if (!toast || !ready || toastHeld) return;", "if (!toast || toastHeld) return;"],
  ["isle-held", "isle", "isle", "}, [toast, ready, toastHeld]);", "}, [toast, ready, bareNow]);"],
  ["isle-wait", "isle", "isle", "{waitMe && !toast", "{false && !toast"],
];
const LEGS = ["count", "news", "line", "act", "isle", "pass"];
/** 対照の字を置き換えて読むファイル（`Isle4.tsx` は字で見る） */
const FILES = { due: "due4.ts", now: "story/now.ts", signs: "signs4.ts" };

register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
let PATCH = {};
export function initialize(d) { PATCH = d.patch; }
export async function resolve(spec, ctx, next) {
  const p = ctx.parentURL ?? "";
  const tag = p.includes("?ctl=") ? p.slice(p.indexOf("?ctl=")) : "";
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  if (tag && r.url.startsWith(SITE) && !r.url.includes("?") && r.url.endsWith(".ts")) r = { ...r, url: r.url + tag };
  return r.url.split("?")[0].endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r;
}
export async function load(url, ctx, next) {
  const i = url.indexOf("?ctl=");
  if (i < 0) return next(url, ctx);
  const c = PATCH[url.slice(i + 5)];
  const file = fileURLToPath(url.slice(0, i));
  const src = readFileSync(file, "utf8");
  return { format: "module-typescript", source: file.endsWith("/v4/" + c[0]) ? src.replace(c[1], () => c[2]) : src, shortCircuit: true };
}`),
  { data: { patch: Object.fromEntries(CONTROLS.filter((c) => c[2] !== "isle").map((c) => [c[0], [FILES[c[2]], c[3], c[4]]])) } },
);

const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");
const T = Date.UTC(2026, 11, 23, 3, 0, 0);
const MIN = 60_000;

/** 種類ごとの、待っているもの n 個の口の答え（`later` は、いまから5分たつと待つものになる1つ） */
const pot = (o) => ({ play: { durMs: 60_000, clock: 60_000, next: null, done: true, ...o } });
const MAKE = {
  trip: (n, later) => ({ travel: { trips: [...Array(n).fill({ ready: false, endsAt: T - 1 }), { ready: false, endsAt: later ? T + 5 * MIN : T + 900 * MIN }] } }),
  dish: (n, later) => ({ now: T, cook: { row: [...Array(n).fill(pot({})), { play: null }, ...(later ? [pot({ done: false, clock: 0, durMs: 5 * MIN })] : [pot({ done: false, next: { i: 0, at: 5 } })])] } }),
  burnt: (n) => ({ now: T, cook: { row: [...Array(n).fill(pot({ failed: true })), { play: null }] } }),
  edit: (n, later) => ({ edit: { busy: later ? [{ endsAt: T + 5 * MIN }] : [], done: { n } } }),
  sold: (n) => ({ market: { mine: [...Array(n).fill({ proceeds: 120, left: 0, status: "done", expiresAt: T + 900 * MIN }), { proceeds: 0, left: 3, status: "open", expiresAt: T + 900 * MIN }] } }),
  unsold: (n, later) => ({ market: { mine: [...Array(n).fill({ proceeds: 0, left: 2, status: "open", expiresAt: T - 1 }), { proceeds: 0, left: 3, status: "open", expiresAt: later ? T + 5 * MIN : T + 900 * MIN }] } }),
  hungry: (n, later) => ({ pet: { open: true, pets: [...Array(n).fill({ full: { low: true, lowAt: null } }), { full: { low: false, lowAt: later ? T + 5 * MIN : T + 900 * MIN } }] } }),
};
/** 時刻では増えない種類 */
const STILL = ["burnt", "sold"];
/** 2つの種類の、口の答えを合わせる（同じ欄は並べる） */
const both = (a, b) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (k === "cook" && a.cook) out.cook = { row: [...a.cook.row, ...v.row] };
    else if (k === "market" && a.market) out.market = { mine: [...a.market.mine, ...v.mine] };
    else out[k] = v;
  }
  return out;
};

function check(m, isle) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, why) => !cond && bad[leg].push(why);
  const ids = m.DUE_IDS4;
  const no = m.NO_DUE4;
  const only = (n) => ids.filter((i) => n[i] > 0).join();
  ok("count", ids.slice().sort().join() === Object.keys(MAKE).sort().join(), `表の種類が、確かめと違う: ${ids.join()}`);
  for (const id of ids) {
    for (const k of [0, 1, 3]) {
      const n = m.dueCount4(MAKE[id](k), T);
      ok("count", n[id] === k && only(n) === (k ? id : ""), `${id} が${k}つのとき ${JSON.stringify(n)}`);
    }
    if (STILL.includes(id)) continue;
    const v = MAKE[id](1, true);
    ok("count", m.dueCount4(v, T)[id] === 1 && m.dueCount4(v, T + 5 * MIN)[id] === 2, `${id}: 時刻を過ぎても、口を読み直すまで数えない`);
    ok("count", m.dueTimes4(v, T).includes(T + 5 * MIN) && m.dueTimes4(v, T).every((t) => t > T), `${id}: 数え直す時刻に、増える時刻が無い`);
  }
  ok("count", only(m.dueCount4(null, T)) === "" && only(m.dueCount4({}, T)) === "" && m.dueTimes4(null, T).length === 0 && m.dueTimes4({}, T).length === 0, "欄の無い答えで数が出る・投げる");
  ok("count", only(m.dueCount4({ pet: { open: false, pets: [{ full: { low: true } }] } }, T)) === "", "ペットがまだ始まっていない人に、空腹を数える");

  const push = ids.filter((i) => m.DUE4[i].push);
  const all = Object.fromEntries(ids.map((i) => [i, 1]));
  ok("news", m.dueNews4([], null, all, null).join() === push.join() && push.join() === "trip,dish,burnt,edit,sold,unsold", "島に来たときに待っていた分を言わない・空腹を何度も知らせる");
  ok("news", m.dueNews4([], no, { ...no, edit: 1 }, null).join() === "edit", "増えた分を言わない");
  ok("news", m.dueNews4(["trip"], { ...no, trip: 1 }, { ...no, trip: 1, dish: 1 }, null).join() === "trip,dish", "言えないあいだに待たせていた分を忘れる");
  ok("news", m.dueNews4(["trip"], { ...no, trip: 1 }, no, null).length === 0, "受け取ったあとも言う");
  ok("news", m.dueNews4([], { ...no, dish: 1 }, { ...no, dish: 1 }, null).length === 0, "言った分をもう一度言う");
  for (const id of push) ok("news", m.dueNews4([], no, { ...no, [id]: 1 }, m.DUE4[id].board).length === 0, `${id}: その板を開いて見ているのに言う`);

  const nameOf = (id) => m.PLACES4[m.DUE4[id].place].name;
  for (const id of ids) {
    const spot = m.PLACE_SPOT4[m.DUE4[id].place];
    const l = m.dueLine4([id], false);
    ok("line", /ます$/.test(l ?? "") && (l ?? "").includes(nameOf(id)), `${id}: 「${l}」が、どこへ行けばよいかを言わない`);
    ok("line", m.dueLine4([id], true) === `おかえり！${l}`, `${id}: 降りた直後に「おかえり」が付かない`);
    const act = m.dueAct4(spot, { ...no, [id]: 1 }) ?? "";
    ok("act", act.startsWith(`${nameOf(id)}で、`) && m.dueAct4(spot, no) === null, `${id}: 施設の前のボタンが替わらない（「${act}」）`);
    const word = m.dueWord4(spot, { ...no, [id]: 1 }) ?? "";
    ok("act", word.length > 0 && word.length <= 6 && act.endsWith(word === "受け取る" ? "受け取る" : word) && m.dueWord4(spot, no) === null, `${id}: 隣の小さいボタンの字「${word}」が、することと違う（「${act}」）`);
    const mark = m.dueMark4(m.DUE4[id].place, { ...no, [id]: 1 }) ?? "";
    ok("act", mark.length > 0 && mark.length <= 6 && m.dueMark4(m.DUE4[id].place, no) === null, `${id}: 行き方の一覧に、待っている札が付かない（「${mark}」）`);
    ok("act", !!m.SPOT_ACT4[spot], `${id}: ${spot} は、ふだんの決めるボタンの無い所`);
    m.askClaim4(spot, { ...no, [id]: 1 });
    const claim = m.DUE4[id].claim;
    ok("act", m.takeClaim4(claim ?? "dish") === !!claim, `${id}: 押して入った先が、待っていたもの（${claim}）を受け取らない`);
  }
  /* こげた鍋・売れ残りは、できた料理・売り上げと言わない */
  ok("line", !/できました|受け取/.test(m.DUE4.burnt.line + m.DUE4.burnt.act) && /売れ残/.test(m.DUE4.unsold.line) && /売れ残り/.test(m.DUE4.unsold.act), "こげた鍋・売れ残りを、できた料理・売り上げと言う");
  ok("line", m.dueLine4(["trip", "dish"], true) === "おかえり！乗り場・宿の台所で、受け取れるものがあります", `2つ待っている人に「${m.dueLine4(["trip", "dish"], true)}」`);
  ok("line", m.dueLine4(["dish", "burnt"], false) === "宿の台所で、待っているものがあります" && m.dueLine4(["sold", "unsold"], false) === "市場で、受け取れるものがあります", `同じ所の2つに「${m.dueLine4(["sold", "unsold"], false)}」`);
  ok("line", m.dueLine4([], true) === null, "無いのに言う");
  /* 「おかえり」は、来たときに待っていたものを言うときだけ（居続けているあいだにこげた料理に「おかえり！」と言っていた） */
  ok("line", m.dueHome4(["dish"], { ...no, dish: 1 }) && !m.dueHome4(["burnt"], { ...no, dish: 1 }) && !m.dueHome4(["burnt"], no) && !m.dueHome4(["dish"], null), "島に居続けている人に「おかえり」と言う");

  /*
   * 島の上の1行を、`Isle4.tsx` と同じ決まりで通す: `clear`（何も重なっていない）でないあいだは待たせ、1行は1つしか出せない。
   * 言い終えた（1.5秒より長く出た）種類を集める
   */
  const isleRun = (steps) => {
    let was = null, news = [], shown = [], at = 0, now = 0;
    const read = new Set();
    const settle = () => { if (shown.length) for (const i of now - at >= 1500 ? shown : []) read.add(i); };
    for (const st of steps) {
      if (st.view) { const n = m.dueCount4(st.view, T); news = m.dueNews4(news, was, n, st.open ?? null); was = n; }
      if (st.tell && shown.length) { settle(); news = [...m.dueAgain4(shown, now - at), ...news]; shown = []; }
      if (st.clear && !st.tell && news.length && !shown.length) { shown = news; news = []; at = now; }
      now += st.ms ?? 0;
      if (shown.length && now - at >= 3600) { settle(); shown = []; }
    }
    return [...read].sort().join();
  };
  for (const a of push) for (const b of push) {
    if (a === b) continue;
    const v = both(MAKE[a](1), MAKE[b](1));
    const want = [a, b].sort().join();
    const g1 = isleRun([{ view: v }, { view: v, ms: 5000 }, { clear: true, ms: 4000 }]);
    ok("pass", g1 === want, `${a} と ${b}: 降りる途中に待たせると、${g1 || "何も"} しか言わない`);
    const g2 = isleRun([{ view: MAKE[a](1), clear: true, ms: 500 }, { tell: true, view: v, ms: 3600 }, { clear: true, ms: 4000 }]);
    ok("pass", g2 === want, `${a} の知らせを別の1行が置き換え、${b} も増えると、${g2 || "何も"} しか言わない`);
  }

  const s = strip(isle);
  const has = (x) => s.includes(x);
  ok("isle", has("if (!clear || !news.length || toast) return;") && has("const text = dueLine4(news, back);"), "何かが重なっているあいだに知らせを出す");
  ok("isle", has("const clear = down && ready && bare;") && /const \{[^}]*\bbare\b[^}]*\} = useStage4\(\);/.test(s) && has('setDown(m === "near" && phase === "end");'), "島に降りきる前に知らせを出す");
  ok("isle", /if \(!toast \|\| !ready \|\| toastHeld\) return;\s*const id = window\.setTimeout\(\(\) => setToast\(null\)/.test(s), "消すまでの長さを、見える前から数える");
  ok("isle", has("const toastHeld = !!toast?.go && !bareNow;") && has("}, [toast, ready, toastHeld]);"), "板を開け閉めするたびに、消すまでの長さを数え直す（台所に出入りするあいだ消えず、帯を隠し続ける）");
  ok("isle", has("{waitMe && !toast") && has("const lacking = signedIn && !view && ready && down;") && extra.ISLE_STATE4.offline.line === "つながるのを待っています" && has("wait4.line"), "くらしが届かないことを、島の上で言わない");
  ok("isle", has("if (again.length) setNews((w) => [...again, ...w]);") && has("dueAgain4(saying.current.ids, performance.now() - saying.current.at)") && s.replace(/\s+/g, " ").includes("if (dueTaken4(was, due)) { saying.current = { ids: [], at: 0 };"), "読む前に置き換えられた知らせを忘れる・受け取ったあとにもう一度言う");
  ok("isle", has("dueCount4(view0, now)") && has("dueTimes4(view0, now4())") && !/tripsHome|dishesUp|potsAt|proceeds/.test(s), "島の画面が、表のほかで受け取りを数える");
  ok("isle", s.split("{waitBody}").length === 2 && has("onClick={() => void askMe()}"), "届かないときの板に「もう一度」が無い");
  ok("isle", has("const back = !greeted.current && dueHome4(news, home.current);") && has("word: dueWord4(door, due) ??"), "居続けている人に「おかえり」と言う・焦げた鍋の前の小さいボタンが「受け取る」");
  return bad;
}

const url = pathToFileURL(join(V4, "due4.ts")).href;
const extra = { PLACES4: (await import(pathToFileURL(join(V4, "district.ts")).href)).PLACES4, ...(await import(pathToFileURL(join(V4, "signs4.ts")).href)) };
async function run(c) {
  let isle = ISLE;
  if (c) {
    const src = c[2] === "isle" ? ISLE : readFileSync(join(V4, FILES[c[2]]), "utf8");
    const n = src.split(c[3]).length - 1;
    if (n !== 1) {
      console.error(`対照 ${c[0]}: 書き換える字が ${n} か所（1か所のはず）`);
      process.exit(2);
    }
    if (c[2] === "isle") isle = ISLE.replace(c[3], () => c[4]);
  }
  const m = { ...(await import(url + (c && c[2] !== "isle" ? `?ctl=${c[0]}` : ""))), ...extra };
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
