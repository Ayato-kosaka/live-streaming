/**
 * **「行き方」で頼まれた1つの用事と、建った名所の知らせ**（`site/components/game/v4/errand4.ts`・`goal4.ts`・`built4.ts`・`Isle4.tsx`）。
 *
 *     node site/selftest/gamev4_errand_selftest.mjs
 *     BREAK=stay-one node site/selftest/gamev4_errand_selftest.mjs   # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 起きたこと（2026-12-23・記録 #441）: 「トマトを3こ拾う」の「行き方」は、1こ拾うと案内が物語へ戻った。行き方で台所の前に着くと、
 * そばの物語の相手と「話す」だけが出て、台所に入れなかった。帯は物語の手順のまま。名所は完成しても何も言わなかった。
 *
 * 足（確かめ）:
 *  1. stay   数のある採集の依頼は、そろうまで同じ食材を指し続け、そろったら終わる。料理の材料は、そろったら台所へ替わる
 *  2. hold   歩いているあいだ、的の実が在れば行き先を替えない。無くなったら引き直す
 *  3. text   帯の字は依頼の字と数・行き先の名前・名所の布（物語の字のままにしない）
 *  4. order  着いた施設のボタンが、物語の相手の「話す」より先
 *  5. wait   旅の荷物・編集中のショートの依頼は、受け取れる時刻と、届いたかを返す。枠をふさぐ旅も言う
 *  6. built  新しく建った名所だけを1回言う。覚えの無い端末では、導入を終えるまで言わず「完成しました」とも言わない
 *  7. isle   食べかけの席があるまま島を閉じた人に、来たとき席へ戻る道を出す。島の画面が、用事のあいだ物語の道を引かず、着いた施設と「話す」の両方を出し、完成の知らせから行き方を引く
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const ISLE = readFileSync(join(V4, "Isle4.tsx"), "utf8");
const FILES = { errand: "errand4.ts", goal: "goal4.ts", aim: "story/aim.ts", built: "built4.ts", isle: "Isle4.tsx" };

/** 対照: [名前, 落ちるはずの足, ファイル, 外す字, 入れる字] */
const CONTROLS = [
  ["stay-one", "stay", "errand", 'stay: go.goal.place === "gather",', "stay: false,"],
  ["stay-done", "stay", "errand", "if (!view || !t || t.done) return null;", "if (!view || !t) return null;"],
  ["stay-then", "stay", "errand", "return then ? {", "return false ? {"],
  ["stay-mid", "stay", "errand", '? !!cookOf4(view)?.row', "? false && !!cookOf4(view)?.row"],
  ["stay-seat", "stay", "errand", 't.type === "dine" && !!t.on', "false && !!t.on"],
  ["stay-veil", "stay", "errand", 'if (view && e.goal.place.startsWith("plot:")', "if (false"],
  ["stay-shut", "stay", "errand", '!!spot?.startsWith("eat:") && !usable', "false && !usable"],
  ["stay-shut-ask", "stay", "errand", "!!e && !e.ask && !!spot", "!!e && !!spot"],
  ["hold-any", "hold", "errand", "if (!p) return false;", "if (!p) return true;"],
  ["text-band", "text", "errand", "text: look.what,", 'text: "行き方",'],
  ["text-plot", "text", "errand", 'if (goal.place.startsWith("plot:"))', "if (false)"],
  ["text-other", "text", "errand", "if (!job?.short || !p ||", "if (true || !p ||"],
  ["text-near", "text", "errand", "if (mine) return", "if (mine) return job; if (mine) return"],
  ["order-talk", "order", "aim", "return c.errand ?? c.here ??", "return c.here ?? c.errand ??"],
  ["wait-block", "wait", "goal", "!mine && t && t.trips.length >= t.slots", "false && t"],
  ["wait-edit", "wait", "goal", 'type === "edit" ?', "false ?"],
  ["wait-line", "wait", "goal", "return e.lastAt &&", "return false &&"],
  ["built-old", "built", "built", "now.filter((id) => !was.includes(id))", "[...now]"],
  ["built-first", "built", "built", "free ? [...now] : []", "[...now]"],
  ["built-word", "built", "built", "n.fresh ?", "true ?"],
  ["isle-route", "isle", "isle", "route: (to, walk) => (errandRef.current ? undefined : routeTo(to, false, walk)),", "route: (to) => routeTo(to, false),"],
  ["isle-side", "isle", "isle", "if (mine && claimed?.here && claimed.who)", "if (false && claimed.who)"],
  ["isle-band", "isle", "isle", "errand: jobBand,", "errand: job,"],
  ["isle-seat", "isle", "isle", "go: { place: seat.spot } });", "});"],
  ["isle-shut", "isle", "isle", "if (jobShut) endErrand();", ""],
  ["isle-built", "isle", "isle", "go: { place: `plot:${say.ids[0]}` }", ""],
];
const LEGS = ["stay", "hold", "text", "order", "wait", "built", "isle"];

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
  const pick = (n, done = false) => ({
    daily: { tasks: [{ id: "a", type: "gather", on: "m:tomato", verb: "pick", n, need: 3, done }] },
    gather: { points: [{ id: "p1", food: "tomato", verb: "pick" }] },
  });
  const ask = { goal: { place: "gather", foods: ["tomato"] }, ask: "a" };
  const at = (n) => m.errandNow4(ask, pick(n));
  for (const n of [0, 1, 2]) {
    ok("stay", at(n)?.stay && at(n).goal.place === "gather" && at(n).goal.foods?.join() === "tomato", `${n}/3 で、トマトの採集を指し続けない`);
  }
  ok("stay", m.errandNow4(ask, pick(3, true)) === null, "依頼を達成しても、案内が残る");
  ok("stay", m.errandNow4(ask, { daily: { tasks: [] } }) === null, "消えた依頼（日が替わった）の案内が残る");
  const bag = (n) => ({ bag: { items: [{ key: "m:tomato", n }] }, gather: { points: [] } });
  const fire = (play) => m.errandNow4({ goal: { place: "kitchen" }, ask: "c" }, { daily: { tasks: [{ id: "c", type: "cook", on: "d:ajillo", n: 0, need: 1, done: false }] }, cook: { row: [{ stove: 1, play }], recipes: [] } });
  ok("stay", fire({ recipe: "ajillo", done: false, failed: false })?.mid === true && !fire({ recipe: "biryani", done: false, failed: false })?.mid && !fire(null)?.mid, "頼まれた料理を火にかけたまま島に出ると、案内が消える");
  const dine = (dish) => m.errandNow4({ goal: { place: "diner" }, ask: "e" }, { daily: { tasks: [{ id: "e", type: "dine", on: "o:byrek", n: 0, need: 1, done: false }] }, gourmet: { open: true, streets: [], play: dish && { id: "p", at: m.SHOPS4[0].at, dish: { id: dish } } } });
  ok("stay", dine("byrek")?.mid === true && dine("byrek").goal.place === m.SHOPS4[0].spot && !dine("qofte")?.mid && !dine(null)?.mid, "頼まれた料理の席を立つと、案内が消える");
  const cook = { goal: { place: "gather", foods: ["tomato"], want: { tomato: 2 }, then: "kitchen" } };
  ok("stay", m.errandNow4(cook, bag(1))?.goal.place === "gather", "材料がそろう前に、採集の案内をやめる");
  ok("stay", m.errandNow4(cook, bag(2))?.goal.place === "kitchen", "材料がそろっても、台所へ案内しない");

  const veil = m.PLOTS[0].id;
  const cloth = (state) => m.errandNow4({ goal: { place: `plot:${veil}` } }, { photo: { veils: [{ id: veil, state }] } });
  ok("stay", cloth("veil") !== null && cloth("story") === null, "布を外したあとも、名所への案内が残る");

  /* 着いた通りの店が、まだ開いていない（着いて立っているあいだ「ティラナの通りへ行く」と言い続けた。毎晩の長い回 2026-12-27） */
  const street = { goal: { place: m.SHOPS4[0].spot } };
  ok("stay", m.shutDoor4(street, m.SHOPS4[0].spot, false), "閉まった店の前に着いても、行き方の案内が残る");
  ok("stay", !m.shutDoor4(street, m.SHOPS4[0].spot, true) && !m.shutDoor4(street, null, false) && !m.shutDoor4({ goal: { place: "recipe" } }, "recipe", false), "入れる店・着く前・ほかの施設で、案内が先に消える");
  ok("stay", !m.shutDoor4({ ...street, ask: "e" }, m.SHOPS4[0].spot, false), "食べる依頼の案内が、食べる前に消える");

  const aimed = { place: "gather", spot: "g:p1", at: [0, 0] };
  const goal = { place: "gather", foods: ["tomato"] };
  ok("hold", m.holds4(aimed, goal, [{ id: "p1", food: "tomato" }, { id: "p2", food: "tomato" }]), "歩いている途中で、行き先の実を替える");
  ok("hold", !m.holds4(aimed, goal, [{ id: "p2", food: "tomato" }]), "拾った実の所を指したまま、次の実へ案内しない");
  ok("hold", !m.holds4(aimed, { place: "kitchen" }, [{ id: "p1", food: "tomato" }]), "行き先が替わっても、前の的を指す");

  const t1 = at(1);
  ok("text", /トマト/.test(t1?.text ?? "") && t1?.title === "デイリー依頼" && t1?.n === "1/3", `帯が、依頼の字と数にならない（${JSON.stringify(t1)}）`);
  /* 要る食材が1つも実っていないあいだは、道が指すほかの食材を言う（帯「あまいものを拾う」のまま、ボタンが「スパイスを拾う」になった） */
  const alt = { gather: { points: [{ id: "p9", food: "spice", verb: "pick" }] } };
  const on9 = { place: "gather", spot: "g:p9", at: [0, 0] };
  for (const [job, view, n] of [[at(1), { ...pick(1), ...alt }, 2], [m.errandNow4(cook, { ...bag(1), ...alt }), { ...bag(1), ...alt }, 1]]) {
    const b = m.errandBand4(job, view, on9);
    ok("text", b?.text === "スパイスを拾う" && b.n === null && b.hint?.includes(`トマトあと${n}つ`), `道が別の食材を指しているのに、帯が要る食材を拾えと言う（${JSON.stringify(b)}）`);
  }
  /* 2つ要るとき、道は近いほうを指す。帯もそちらを言う（「小麦を拾う」のまま、ボタンが「あまいものを拾う」になった） */
  const two = { bag: { items: [{ key: "m:tomato", n: 1 }] }, gather: { points: [{ id: "p9", food: "spice", verb: "pick" }, { id: "p1", food: "tomato", verb: "pick" }] } };
  const both = m.errandNow4({ goal: { place: "gather", foods: ["tomato", "spice"], want: { tomato: 3, spice: 1 }, then: "kitchen" } }, two);
  const near = m.errandBand4(both, two, on9);
  ok("text", both?.text === "トマトを拾う" && near?.text === "スパイスを拾う" && near.n === "0/1" && near.hint === "ほかに、トマト", `2つ要るとき、道と違う食材を言う（${JSON.stringify(near)}）`);
  ok("text", m.errandBand4(t1, pick(1), aimed) === t1, "要る食材を指しているのに、帯の字を替える");
  const go = (place) => m.errandNow4({ goal: { place } }, null);
  ok("text", go("recipe")?.text === "レシピ屋へ行く", `行き先の名前を言わない（${go("recipe")?.text}）`);
  const plot = m.PLOTS[0].id;
  ok("text", /の布を外す$/.test(go(`plot:${plot}`)?.text ?? ""), `名所の用事を「布を外す」と言わない（${go(`plot:${plot}`)?.text}）`);

  const c = { here: "talk", asked: "asked", askedIsSpot: false, folk: "folk", spot: "spot", anywhere: null };
  ok("order", m.isleOrder({ ...c, errand: "kitchen" }) === "kitchen", "行き方で着いた施設より、「話す」が先に出る");
  ok("order", m.isleOrder({ ...c, errand: null }) === "talk" && m.isleOrder(c) === "talk", "用事の無いときの順が替わる");

  const trips = (list, slots = 2) => ({ travel: { slots, trips: list.map(([city, min]) => ({ city, ready: false, endsAt: T + min * MIN })) } });
  const w = m.askWait4(trips([["sofia", 12]]), { type: "trip", on: "t:sofia" }, T);
  ok("wait", w?.until === T + 12 * MIN && !w.ready && w.what === "荷物が届くまで", `出かけた街の荷物を待っていると言わない（${JSON.stringify(w)}）`);
  ok("wait", m.askWait4(trips([["sofia", 12]]), { type: "trip", on: "t:sofia" }, T + 13 * MIN)?.ready, "時刻を過ぎても、届いたと言わない");
  ok("wait", m.askWait4(trips([["sofia", 12]]), { type: "trip", on: "t:skopje" }, T) === null, "枠が空いているのに、待てと言う");
  const b = m.askWait4(trips([["sofia", 12], ["tirana", 4]]), { type: "trip", on: "t:skopje" }, T);
  ok("wait", b?.until === T + 4 * MIN && b.what === "ほかの旅の荷物が届くまで", "枠をふさぐ旅を言わない");
  const edit = { edit: { busy: [{ key: "v:ajillo:2", endsAt: T + 5 * MIN }], done: { n: 0, items: [] } } };
  ok("wait", m.askWait4(edit, { type: "edit", on: "o:ajillo" }, T)?.until === T + 5 * MIN, "編集中の素材の依頼で、待っていると言わない");
  const line = { edit: { ...edit.edit, lastAt: T + 40 * MIN, queue: [{ key: "v:banitsa:1", n: 1 }] } };
  ok("wait", m.askWait4(line, { type: "edit", on: "o:banitsa" }, T)?.until === T + 40 * MIN && m.askWait4(line, { type: "edit", on: "o:qofte" }, T) === null, "編集の順番を待つ素材の依頼で、待っていると言わない");
  ok("wait", m.askWait4(edit, { type: "dine", on: "o:ajillo" }, T) === null && m.askWait4({}, { type: "trip", on: "t:sofia" }, T) === null && m.askWait4({}, { type: "trip" }, T) === null, "待たない依頼・欄の無い答えで投げる");

  const [p1, p2] = m.PLOTS.map((p) => p.id);
  const news = m.builtNews4([p1], [p1, p2], false);
  ok("built", news?.fresh && news.ids.join() === p2 && /が完成しました$/.test(m.builtLine4(news)), `新しく建った名所だけを言わない（${JSON.stringify(news)}）`);
  ok("built", m.builtNews4([p1], [p1], true) === null && m.builtNews4([p1], [], true) === null, "言った名所を、もう一度言う");
  ok("built", m.builtNews4(null, [p1], false) === null, "導入の途中の人に、前から建っていた名所を言う");
  const old = m.builtNews4(null, [p1], true);
  ok("built", old && !/完成/.test(m.builtLine4(old)) && /布を外せます$/.test(m.builtLine4(old)), "前から建っていた名所を「完成しました」と言う");

  const s = strip(isle);
  ok("isle", s.includes("errand: jobBand,") && /jobBand = useMemo\(\(\) => errandBand4\(job, view, aimed\)/.test(s), "帯が、道の指す食材と違う食材を言う");
  const has = (x) => s.includes(x);
  ok("isle", has("route: (to, walk) => (errandRef.current ? undefined : routeTo(to, false, walk)),") && has("errand: jobBand,") && has("drop: endErrand,"), "用事のあいだに、物語の層が道を引く・帯が用事を言わない");
  ok("isle", has("&& !job?.stay && !job?.mid) endErrand();") && has("errand: jobHere && aimed?.spot ? spotAction(aimed.spot) : null,"), "着いた施設のボタンを先に出さない");
  ok("isle", has("if (mine && claimed?.here && claimed.who) return") && has("if (door && place && go && !go.lock) return"), "施設と「話す」の片ほうが、出ないままになる");
  ok("isle", has("if (!clear || !view0 || toast || news.length) return;") && has("go: { place: `plot:${say.ids[0]}` }") && has("goRoute(toast.go);") && has("toast.go ? SAY_GO_MS :") && +/SAY_GO_MS = (\d+)/.exec(s)?.[1] >= 8000, "名所の完成を、行き方つきで知らせない");
  ok("isle", has("shutDoor4(errand, jobSpot, !!jobSpot && !!spotAction(jobSpot))") && has("if (jobShut) endErrand();"), "閉まった店の前に着いても、島の画面が案内を終えない");
  const seat = /const kept = keptSeat4\(view0\);[\s\S]*?if \(!clear \|\| !view0/.exec(s)?.[0] ?? "";
  ok("isle", seat.includes("seatWas.current === undefined) seatWas.current = kept?.spot ?? null;") && has("go: { place: seat.spot } });"), "食べかけの席があるまま島を閉じた人に、席へ戻る道を出さない");
  return bad;
}

const url = (f) => pathToFileURL(join(V4, FILES[f])).href;
const PLOTS = (await import(pathToFileURL(join(SITE, "content", "game.ts")).href)).PLOTS;
const { SHOPS4 } = await import(pathToFileURL(join(V4, "district.ts")).href);
async function run(c) {
  let isle = ISLE;
  if (c) {
    const n = readFileSync(join(V4, FILES[c[2]]), "utf8").split(c[3]).length - 1;
    if (n !== 1) {
      console.error(`対照 ${c[0]}: 書き換える字が ${n} か所（1か所のはず）`);
      process.exit(2);
    }
    if (c[2] === "isle") isle = ISLE.replace(c[3], () => c[4]);
  }
  const m = { PLOTS, SHOPS4 };
  for (const f of ["errand", "goal", "aim", "built"]) Object.assign(m, await import(url(f) + (c?.[2] === f ? `?ctl=${c[0]}` : "")));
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
