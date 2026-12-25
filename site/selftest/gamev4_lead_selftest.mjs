/**
 * **「いまの1つ」（帯・目的地の印・メニューの印・決めるボタン・「いまやること」）が、どの手順・どの様子でも同じ所を指すか**
 * （`site/components/game/v4/story/lead4.ts`）。
 *
 *     node site/selftest/gamev4_lead_selftest.mjs
 *     BREAK=donow node site/selftest/gamev4_lead_selftest.mjs   # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 起きたこと（2026-12-23 の総点検）: 食べる・図鑑・着せ替え・思い出の手順で、島民レベルの「いまやること」がデイリー依頼を開いた。
 * 名所の完成を待つあいだは、行っても撮れない展望の塔へ歩かせた。趣味を選ぶ・島民レベルを待つあいだ、メニューのどこを押すかが
 * 光らなかった。3択の手順で、話す相手への印が消えた。満タンの「揺する」を、そばの住人の「話す」が取った。名所・旅・ペットの続きの
 * 思い出で、帯の「ここを押すと、思い出がひらきます」を押しても開かなかった。デイリー依頼「木をゆする」の行き方が、拾う所へ引いた。
 *
 * 足（確かめ）:
 *  1. same   台本の全部の手順 × 10 の様子 × 2 つの立ち位置で、いまの1つが、帯の並び（材料 → 満タン → 名所の待ち → 布 → 旅 →
 *            迎えた子 → 帯の手順）の行き先と同じ。画面でする手順は、開く画面・メニューの印・帯の補足が同じ画面を言う
 *  2. why    島に印の無い手順は、待つ理由か、始めかたの字が在る。「ここを押すと」と言うのは、押して始まるときだけ
 *  3. cont   名所・旅・ペットの続きを指しているあいだ、続きの手順がその場で始まる。一覧で選んだ物語も同じ
 *     press  布を外した名所の「お話の続きを見る」は、全部の名所 × 物語の全部の手順で、押すと必ず画面が動く（話す手順は案内鳥の所へ
 *            歩き出す・思い出と受け取りはその場で始まる）。足あとを引き直すだけの答えを返さない
 *  4. level  島民レベルを待つ・今日の依頼も終えた・読み終えた・趣味を選ぶ段を通り過ぎた人
 *  5. order  満タンの「揺する」は、そばの住人の「話す」より先。布の名所・レシピ屋も同じ。求めないものは先にしない
 *  6. daily  デイリー依頼の「行き方」は、数える種類の所へ引く（全部の型。拾う・揺するは、どこに立っていても）
 *  7. one    島の画面・物語の層・ほかの画面は、手順の字から行き先を引かない（構文木で数えて0）。5つの読み手が、同じ1つを読む
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire, register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const ts = createRequire(join(SITE, "package.json"))("typescript");

/** 対照の字を置き換えて読むファイル（島の画面と物語の層は、構文木と字で見る） */
const FILES = { aim: "story/aim.ts", now: "story/now.ts", lead: "story/lead.ts", lead4: "story/lead4.ts", goal: "goal4.ts" };
const TEXT = { isle: "Isle4.tsx", layer: "story/Layer4.tsx", daily4: "screens/Daily4.tsx" };

/** 対照: [名前, 落ちるはずの足（どれか）, ファイル, 外す字, 入れる字] */
const CONTROLS = [
  ["presswalk", "press", "lead4", 'return leadWay4(at) ? "walk" : "say";', 'return "say";'],
  ["presswire", "press", "layer", 'walks.current = press === "walk";', ""],
  ["pressisle", "press", "isle", "    walkIfAsked();\n  }, [spots", "  }, [spots"],
  ["donow", "one", "isle", "const go = goOf4(at);", 'const go = { board: "daily" as const };'],
  ["eat", "same", "lead4", '"k77:eat": { kind: "board", board: "bag", tile: "bag" }', '"k77:eat": { kind: "board", board: "daily", tile: "daily" }'],
  ["book", "same", "lead4", 'board: "hobby:cook:book", tile: "cook" }', 'board: "daily", tile: "daily" }'],
  ["choose", "level", "lead4", 'choose: { kind: "board", board: "level", tile: "level" },', ""],
  ["buffs", "same", "lead4", '"open:buffs": { kind: "place", place: "store" }', '"open:buffs": { kind: "board", board: "store", tile: "level" }'],
  ["quiz", "same", "aim", '    case "talk":\n    case "quiz":\n      return pointAim', '    case "quiz":\n      return null;\n    case "talk":\n      return pointAim'],
  ["fullfirst", "same", "lead", "    const p = l.fullAt;\n", '    const p = (view?.gather?.points ?? []).find((x) => x.kind === "shake");\n'],
  ["full", "same", "lead", 'if (l.full) return gatherTo("shake"', 'if (false) return gatherTo("shake"'],
  ["lmwait", "same", "lead4", 'else if (l.lmWait) at = { kind: "wait", until: null };', ""],
  ["veil", "same", "lead4", 'else if (l.veil?.kind === "veil") at =', 'else if (false) at ='],
  ["shop", "same", "lead", 'if (l.trip) return tripAim(l.trip, here, story.done);', ""],
  ["reason", "why", "lead4", "sub: sub ? sub.hint : hintOf(own, opt)", "sub: null"],
  ["own", "why", "lead4", 'st.needs?.length ? { kind: "none" } : { kind: "here" }', '{ kind: "here" }'],
  ["cont", "cont", "lead4", "const step = nextOf(l) ?? own;", "const step = own;"],
  ["row", "cont", "lead4", "const story = withFollow(view.story ? { ...view.story, lack: undefined } : null, chapter);", "const story = view.story ?? null;"],
  ["press", "cont", "layer", 'if (led.at.kind === "here") return begin({ kind: "step", st: led.step });', ""],
  ["wait", "level", "lead4", 'at: { kind: "board", board: "daily", tile: "daily" }, act: null', 'at: { kind: "none" }, act: null'],
  ["over", "level", "lead4", "const t = todayOf(view, now);", 'const t = { act: "", key: null, go: { board: "daily" as const } };'],
  ["page", "level", "lead4", "{ ...at, page: pickLevel(view) }", "at"],
  ["folkfirst", "order", "aim", 'if (to?.gather && !COOKING.test(st.step)) return act.kind === "gather" && act.point === to.gather.kind;', ""],
  ["veilfirst", "order", "isle", "return `plot:${led.at.plot}`", "return null"],
  ["shake", "daily", "goal", "named.length && !open.some((p) => need.includes(p.food)) ? named : open", "open"],
  ["dailykind", "daily", "goal", "goal: { place: \"gather\", foods: [id] }", "goal: { place: \"gather\" }"],
  ["far", "same", "aim", "const from = here.pos ?? placeOf", "const from = placeOf"],
  ["second", "one", "isle", 'import { isleOrder, storyAsks } from "./story/aim";', 'import { aimOf, isleOrder, storyAsks } from "./story/aim";'],
  ["mark", "one", "isle", "tileOf4(led.at)", 'tileOf4({ kind: "none" })'],
];
const LEGS = ["same", "why", "cont", "press", "level", "order", "daily", "one"];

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
  return { format: "module-typescript", source: file.endsWith("/v4/" + c[0]) ? src.split(c[1]).join(c[2]) : src, shortCircuit: true };
}`),
  { data: { patch: Object.fromEntries(CONTROLS.filter((c) => FILES[c[2]]).map((c) => [c[0], [FILES[c[2]], c[3], c[4]]])) } },
);

/* ------------------------------------------------------------ 口の答えの組 */

const T = Date.UTC(2026, 11, 23, 3, 0, 0);
const MIN = 60_000;

/** 章ごとの、その章に着くまでに終えている章 */
const DONE = { c1: [], c2: ["c1"], c3: ["c1", "c2"], c4: ["c1", "c2", "c3"], c5g: ["c1", "c2", "c3", "c4"], c5p: ["c1", "c2", "c3", "c4"], c6: ["c1", "c2", "c3", "c4", "c5g"], c7: ["c1", "c2", "c3", "c4", "c5g", "c6"], c8: ["c1", "c2", "c3", "c4", "c5g", "c6", "c7"] };
const FOODS = ["flour", "tomato", "olive", "spice", "honey"];
const RECIPES = [
  { id: "assassins-pasta", can: 0, got: 2, uses: { flour: 2, tomato: 1, olive: 1, spice: 1 } },
  { id: "hottarakashi-bread", can: 0, got: 0, uses: { flour: 2 } },
];

/** 様子10（どれも、口の欄の差し替えと、始まっている中身の物語） */
const STATES = {
  "ふつう": {},
  "材料がそろう": { can: 1 },
  "スタミナが満タン": { stamina: { v: 30, max: 30, nextAt: null } },
  "スタミナが0": { stamina: { v: 0, max: 30, nextAt: null }, shake: false },
  "名所が建っていない": { photo: { ready: false, pool: 0, veils: [] } },
  "布をかぶった名所だけ": { photo: { ready: true, pool: 0, veils: [{ id: "PLOT", state: "veil" }] } },
  "布を外して物語の途中": { photo: { ready: true, pool: 0, veils: [{ id: "PLOT", state: "story" }] }, side: ["landmark:PLOT"] },
  "行ける街が1つ": { cities: 1 },
  "買った行き先の物語の途中": { cities: 1, side: ["trip:skopje"] },
  "迎えた子がまだ来ていない": { pets: [], side: ["pet:kuro"] },
};

function check(m, text) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, why) => !cond && bad[leg].length < 12 && bad[leg].push(why);
  const at = (id) => m.placeOf(id).at;
  const PLOT = m.ISLAND4.plotSites[0].id;
  const fix = (x) => JSON.parse(JSON.stringify(x).replaceAll("PLOT", PLOT));
  const points = Object.entries(m.GATHER4).flatMap(([kind, a]) => a.map((_, spot) => ({ id: `${kind}${spot}`, kind, spot, food: m.GATHER_FOODS4[kind][spot], verb: kind })));
  /** くらしの欄 */
  const viewOf = (chapter, step, state = {}, story = {}) => {
    const s = fix(state);
    const st = { chapter, step, until: null, ...story.st };
    const side = (s.side ?? []).map((c) => ({ chapter: c, step: `memory:${c}.1`, until: null }));
    const main = chapter.startsWith("c");
    return {
      story: { chapter: main ? chapter : "c9", ready: main, level: null, step: main ? st : null, open: [st, ...side.filter((x) => x.chapter !== chapter)], done: DONE[chapter] ?? DONE.c8, items: [], ...story.over },
      resident: { level: 5 }, levels: [], hobbies: ["travel", "cook", "gourmet", "photo", "pet"].map((id) => ({ id, open: true })),
      stamina: s.stamina ?? { v: 10, max: 30, nextAt: null }, coins: 9999,
      gather: { points, canShake: s.shake ?? true, have: Object.fromEntries(FOODS.map((f) => [f, 0])) },
      bag: { items: [{ key: "d:pasta", tab: "dish", n: 1 }] },
      photo: s.photo ?? { ready: true, pool: 1, veils: [] },
      pet: { open: true, price: 100, pets: s.pets ?? [{ id: "kuro" }] },
      travel: { cities: ["tirana", "skopje"].map((id, i) => ({ id, name: id, open: i < (s.cities ?? 2) })), trips: [], slots: 1 },
      cook: { stoves: 1, row: [{ play: null }], recipes: RECIPES.map((r) => ({ ...r, can: s.can ?? 0 })) },
      edit: { media: [{ n: 1 }], busy: [], done: { n: 0 } }, shelf: { cook: [], travel: [] }, daily: { day: "2026-12-23", tasks: [{ done: false }], reward: {} },
    };
  };
  const hereAt = (pos) => ({ pos, district: m.districtAt(pos), points });
  const key = (a) => (a ? (typeof a.route === "string" ? a.route : `点(${a.route.map(Math.round)})`) : "なし");

  /** 帯の並びの行き先（`now.ts` の答えを、決めた順に当てる。`lead.ts`・`lead4.ts` と別に組む） */
  const truth = (v, pos) => {
    const s = v.story;
    const st = m.bandStep(s);
    const short = m.shortNow(v, v.cook);
    const near = (list) => list.reduce((a, b) => (!a || m.pointDist(b, ...pos) < m.pointDist(a, ...pos) ? b : a), null);
    const pt = (p) => (p ? { route: m.GATHER4[p.kind][p.spot] } : null);
    if (st.step === "k77:eat") return v.stamina.v >= v.stamina.max ? pt(near(points.filter((p) => p.kind === "shake"))) : null;
    const g = m.gatherLead(short, m.reachable(v.gather), (p) => m.pointDist(p, ...pos));
    if (g) return pt(near(g.points));
    if (m.landmarkWait(s, v.photo)) return null;
    const veil = m.veilLead(s, v.photo);
    if (veil?.kind === "veil") return { route: veil.at };
    const trip = m.tripLead(s, v.travel);
    if (trip?.kind === "shop") return { route: "recipe" };
    const cur = veil?.st ?? trip?.st ?? m.petLead(s, v.pet) ?? st;
    const k = m.stepOf(cur.step);
    /* 3択は話す手順と同じ相手の前・アプリの棚は売店（2026-12-23 に足した分は、ここに書き下す） */
    if (k.kind === "quiz") return { route: m.standOf(k.who) };
    if (cur.step === "open:buffs") return { route: "store" };
    if (cur.step === "k77:pick" || cur.step === "k77:shake") {
      const kind = cur.step.slice(4);
      const all = points.filter((p) => p.kind === kind);
      const tomato = kind === "pick" ? all.filter((p) => p.food === "tomato") : [];
      return pt(near(tomato.length ? tomato : all));
    }
    return m.aimOf(cur, { ...hereAt(pos), need: m.needFoods(short) }, s.done);
  };
  const TILE = { bag: "持ち物", daily: "デイリー依頼", level: "島民レベル", wear: "着せ替え", cook: "クッキング" };
  const BOARD = { "k77:eat": "bag", choose: "level", "open:book": "hobby:cook:book", "open:level": "level", "open:daily": "daily", "wear:dish": "wear", "wear:pet": "wear" };

  /* 1・2. same / why */
  const steps = Object.entries(m.CHAPTER_STEPS).flatMap(([ch, ss]) => ss.map((s) => [ch, s]));
  const known = new Set(steps.map((x) => x[1]));
  for (const s of Object.keys(m.STEPS)) if (!known.has(s)) steps.push([m.storyOfStep(s) ?? "c9", s]);
  for (const s of Object.keys(m.LACK_STEPS)) steps.push(["c4", s]);
  ok("same", steps.length > 300, `手順が ${steps.length} しか読めない`);
  const spots = [at("busstop"), at("tower")];
  let cells = 0, named = 0;
  for (const [ch, step] of steps) for (const [sn, state] of Object.entries(STATES)) for (const pos of spots) {
    const v = viewOf(ch, step, state);
    const l = m.leadOf4(v, hereAt(pos), T);
    const tag = `${ch} ${step}（${sn}）`;
    cells++;
    const want = truth(v, pos);
    ok("same", key(m.leadWay4(l.at)) === key(want), `${tag}: いまの1つは ${key(m.leadWay4(l.at))}、帯の並びは ${key(want)}`);
    ok("same", l.title !== "", `${tag}: 帯の字が無い`);
    /* 名所を待つ・布の前は、行き先の種類まで見る（決めるボタンの「布を外す」を先に出すのに使う） */
    if (m.landmarkWait(v.story, v.photo) && step !== "k77:eat") ok("same", l.at.kind === "wait", `${tag}: 名所の完成を待っているのに、${l.at.kind}`);
    if (m.veilLead(v.story, v.photo)?.kind === "veil") ok("same", l.at.kind === "plot" && l.at.plot === PLOT, `${tag}: 布をかぶった名所を指さない（${l.at.kind}）`);
    /* 押した先（「いまやること」・帯）は、印と同じ所か、同じ画面 */
    const go = m.goOf4(l.at);
    ok("same", go && "board" in go ? m.tileOf4(l.at) !== null && l.at.board === go.board : (go ? key(go) : "なし") === key(want), `${tag}: 押した先が印と違う`);
    const own = l.step?.step;
    if (Object.hasOwn(BOARD, own) && l.at.kind !== "gather") {
      ok("same", l.at.kind === "board" && l.at.board === BOARD[own] && (l.sub ?? "").includes(`メニューの「${TILE[l.at.tile]}」`), `${tag}: 開く画面（${l.at.board ?? l.at.kind}）と、帯の補足「${l.sub}」が違う`);
    } else ok("same", l.at.kind !== "board", `${tag}: 島でする手順が、画面を指す`);
    /* 食材を名指しする帯は、印の付いた所のものを言う（「オリーブを揺すって」なのに、印がにんじんの花壇に付いた） */
    if (l.at.kind === "gather" && points.some((p) => l.title.includes(m.foodName4(p.food)))) {
      named++;
      const food = points.find((p) => p.kind === l.at.gather && p.spot === l.at.spot)?.food;
      ok("same", l.title.includes(m.foodName4(food)), `${tag}: 帯は「${l.title}」なのに、印は${m.foodName4(food)}の所`);
    }
    const says = /^(ここを押すと|どこでも)/.test(l.sub ?? "");
    ok("why", (l.at.kind === "here") === says, `${tag}: 帯の補足は「${l.sub}」なのに、${l.at.kind === "here" ? "その場で始まる" : "押しても始まらない"}`);
    if (l.at.kind === "wait" || l.at.kind === "none") ok("why", !!l.sub, `${tag}: 行き先も、待つ理由の字も無い`);
  }
  ok("same", named >= 10, `食材を名指しする帯が ${named} しか無い（見張りが空振りしている）`);
  const waits = viewOf("recipe:hottarakashi-bread", "wait:ferment", {}, { st: { until: T + 30 * MIN } });
  ok("why", m.leadOf4(waits, hereAt(spots[0]), T).at.kind === "wait" && m.leadOf4(waits, hereAt(spots[0]), T + 31 * MIN).at.kind === "here", "待つ手順が、時刻を過ぎても始められない・過ぎる前に始まる");
  const needs = viewOf("recipe:hottarakashi-bread", "own:flour:2", {}, { st: { needs: [{ food: "flour", n: 2, have: 0, at: ["store"] }] } });
  const nl = m.leadOf4(needs, hereAt(spots[0]), T);
  ok("why", nl.at.kind === "none" && /0\/2/.test(nl.sub ?? ""), "品をそろえる手順で、いくつ要るかを言わない・そろう前に始まる");

  /* 3. cont */
  for (const [ch, step, sn] of [["c5p", "k77:media1", "布を外して物語の途中"], ["c5p", "k77:trip2city", "買った行き先の物語の途中"], ["c7", "k77:petCare", "迎えた子がまだ来ていない"]]) {
    const v = viewOf(ch, step, STATES[sn]);
    const l = m.leadOf4(v, hereAt(spots[0]), T);
    const side = fix(STATES[sn].side)[0];
    ok("cont", l.step?.chapter === side && l.at.kind === "here" && l.title === "思い出を見る", `${ch} ${step}（${sn}）: 続きの思い出を、帯から始められない（${l.step?.chapter}・${l.at.kind}・「${l.title}」）`);
    ok("cont", m.wantOf(m.ledStory(v.story, l.step), { near: () => false, focus: null, pos: spots[0], district: null, points }, T)?.st === l.step, `${ch} ${step}（${sn}）: 決めるボタンが、帯と別の手順を始める`);
  }
  {
    const v = viewOf("c4", "go:market", { side: ["recipe:choco-cheesecake"] });
    ok("cont", m.leadIf4(v, "recipe:choco-cheesecake", hereAt(spots[0]), T).at.kind === "here" && m.leadIf4(v, "c4", hereAt(spots[0]), T).at.place === "market", "一覧で選んだ物語の、いまの1つが引けない");
    /* 物が無くて「先にすること」を指しているあいだに選んでも、選んだ物語の手順を見る */
    const lack = { ...v, story: { ...v.story, lack: { st: { chapter: "c4", step: "k77:lack:pick", until: null }, why: "" } } };
    ok("cont", m.leadIf4(lack, "recipe:choco-cheesecake", hereAt(spots[0]), T).at.kind === "here", "先にすることがあると、選んだ物語を始められない");
  }
  ok("cont", text.layer.includes('if (led.at.kind === "here") return begin({ kind: "step", st: led.step });') && text.layer.includes('if (l?.step?.chapter === id && l.at.kind === "here") return begin({ kind: "step", st: l.step });'), "帯・一覧を押しても、その場で始める手順が始まらない");

  /* press: 「お話の続きを見る」を押したら、必ず画面が動く */
  {
    let n = 0;
    for (const p of m.ISLAND4.plotSites) {
      const id = `landmark:${p.id}`;
      const steps = Object.keys(m.STEPS).filter((k) => k.includes(`${id}.`) || k.endsWith(id));
      for (const step of steps) {
        const v = viewOf("c4", "go:market", { side: [id] });
        v.story.open = v.story.open.map((x) => (x.chapter === id ? { ...x, step } : x));
        const l = m.leadIf4(v, id, hereAt(p.stand), T);
        const kind = m.STEPS[step].kind;
        const press = m.pressOf4(l.at);
        n++;
        ok("press", l.step?.chapter === id && (kind === "talk" ? press === "walk" && !!m.leadWay4(l.at) : press === "begin"), `${id} の ${step}: 押しても画面が動かない（${JSON.stringify(press)}・${JSON.stringify(l.at)}）`);
      }
    }
    ok("press", n >= m.ISLAND4.plotSites.length * 3, `名所の物語の手順を ${n} しか見ていない`);
    for (const at of [{ kind: "wait", until: null }, { kind: "none" }]) ok("press", m.pressOf4(at) === "say", `${at.kind} のとき、何も言わない`);
    ok("press", m.pressOf4({ kind: "board", board: "daily", tile: "daily" }).board === "daily", "画面でする手順で、画面を開かない");
    ok("press", text.layer.includes("follow.current(ask.chapter, true)") && text.layer.includes('walks.current = press === "walk";') && text.layer.includes("hostRef.current.route(a.at, walk);") && text.isle.includes("routeWalk.current = walk;") && /    walkIfAsked\(\);\n  \}, \[spots/.test(text.isle) && text.isle.includes("scene.current?.walkRoute();\n  }, []);"), "名所のボタンから頼んだ道が、歩き出しにつながっていない");
  }

  /* 4. level */
  {
    const L = (over, more = {}) => m.leadOf4({ ...viewOf("c5g", "choose", {}, { over: { chapter: "c6", ready: false, level: 7, left: 120, step: null, open: [], ...over } }), ...more }, hereAt(spots[0]), T);
    const w = L({});
    ok("level", w.at.kind === "board" && w.at.board === "daily" && m.tileOf4(w.at) === "daily" && /あと120/.test(w.sub ?? "") && w.step === null, `島民レベルを待つ人の、いまの1つが ${JSON.stringify(w.at)}・「${w.sub}」`);
    const done = { daily: { day: "", tasks: [{ done: true }], reward: {} } };
    const trips = { ...done, travel: { cities: [], trips: [{ ready: true, endsAt: T - 1 }] } };
    const e = L({}, trips);
    ok("level", e.at.place === "busstop" && !/デイリー依頼/.test(e.sub ?? ""), `今日の依頼を終えた人に、待っている荷物の所を指さない（${JSON.stringify(e.at)}・「${e.sub}」）`);
    const o = L({ chapter: null, level: null, done: DONE.c8 }, trips);
    ok("level", o.title === m.OVER_BAND && o.at.place === "busstop" && !!o.sub, `読み終えた人に、今日できることを指さない（${JSON.stringify(o)}）`);
    ok("level", m.leadOf4(null, hereAt(spots[0]), T).title === "" && m.tileOf4(m.leadOf4(null, hereAt(spots[0]), T).at) === null && m.leadOf4({ ...viewOf("c1", "k77:pick"), story: undefined }, hereAt(spots[0]), T).at.board === "daily", "くらしが読めない人に帯か印を出す・物語の欄が無い人にデイリー依頼を指さない・投げる");
    const rows = [4, 5].map((level) => ({ level, hobbies: level === 4 ? ["gourmet", "photo"] : ["pet"] }));
    const c = m.leadOf4({ ...viewOf("c4", "choose"), levels: rows, hobbies: [{ id: "cook", open: true }] }, hereAt(spots[0]), T);
    ok("level", c.at.board === "level" && m.tileOf4(c.at) === "level" && c.at.page === 4, `趣味を選ぶ段（4）を通り過ぎた人に、選べる頁を開かない（${JSON.stringify(c.at)}）`);
  }

  /* 5. order */
  {
    const v = viewOf("c3", "k77:eat", STATES["スタミナが満タン"]);
    const l = m.leadOf4(v, hereAt(spots[0]), T);
    const h = { district: null, points };
    const asks = (view, lead, act) => m.storyAsks(view.story, act, h, (p) => p, m.leadWay4(lead.at));
    ok("order", l.at.kind === "gather" && l.at.gather === "shake" && asks(v, l, { kind: "gather", point: "shake" }) && !asks(v, l, { kind: "gather", point: "pick" }) && !asks(v, l, { kind: "folk" }), "満タンの「揺する」を、そばの住人の「話す」が取る");
    const eat = viewOf("c3", "k77:eat");
    ok("order", !asks(eat, m.leadOf4(eat, hereAt(spots[0]), T), { kind: "gather", point: "shake" }), "食べられるのに、揺するを住人の「話す」より先にする");
    ok("order", m.isleOrder({ here: null, asked: "揺する", askedIsSpot: false, folk: "話す", spot: null, anywhere: null }) === "揺する", "求める操作より、住人の「話す」が先");
    ok("order", text.isle.includes('if (led.at.kind === "plot" && Math.hypot(pos.x - led.at.at[0], (pos.y - led.at.at[1]) * 1.4) < VEIL_NEAR) return `plot:${led.at.plot}`;') && text.isle.includes("const to = leadWay4(led.at);") && text.isle.includes("(pl) => SPOT4[pl], to)"), "決めるボタンの優先が、いまの1つを読まない");
  }

  /* 6. daily */
  {
    /** サーバーが出す依頼の型（K-07 の鍵）と、採集の食材ごとの動き */
    const FN4 = join(SITE, "..", "functions/src/game/v4");
    const kinds = Object.keys(JSON.parse(`{${readFileSync(join(FN4, "k.gen.ts"), "utf8").split("\n").find((l) => l.trim().startsWith('"K-07":')).trim().slice(0, -1)}}`)["K-07"].types);
    const foods = readFileSync(join(FN4, "gather.ts"), "utf8").split('{food: "').slice(1).map((x) => x.split('"')).filter((x) => x[1] === ", verb: ").map((x) => ({ on: `m:${x[0]}`, verb: x[2] }));
    ok("daily", kinds.length >= 7 && kinds.includes("gather") && foods.length >= 8 && foods.some((f) => f.verb !== "pick"), `サーバーの依頼の型・食材が読めない（${kinds.length}・${foods.length}）`);
    /** 依頼の型が数える行動をする所 */
    const WHERE = { gather: "gather", trip: "busstop", cook: "kitchen", dine: "diner", photo: "tower", edit: "edit", pet: "petshop" };
    const task = (over) => ({ id: "q", target: null, need: 1, n: 0, done: false, ...over });
    const v = viewOf("c4", "k77:n:cook:40");
    for (const type of kinds) {
      const look = m.dailyLook4(task({ type }));
      ok("daily", look.place === WHERE[type] && m.askGoal4(v, look)?.goal.place === WHERE[type], `${type} の行き方が ${look.place} を指す`);
    }
    /* 採集の依頼は、名指しの食材の所へ（元気が足りなくて揺すれない木でも、別の食材の所へ黙って連れて行かない） */
    for (const f of foods) {
      const go = m.askGoal4(v, m.dailyLook4(task({ type: "gather", ...f })));
      for (const p of m.PLACE_IDS4) for (const shake of [true, false]) {
        const [x, y] = at(p);
        const to = go && m.goalWay4(go.goal, { ...v, gather: { ...v.gather, canShake: shake } }, { x, y })?.at;
        ok("daily", !!to && points.some((q) => `m:${q.food}` === f.on && m.GATHER4[q.kind][q.spot][0] === to[0] && m.GATHER4[q.kind][q.spot][1] === to[1]), `「${f.on}」の依頼の行き方が、${p} からだと別の食材の所（${to}）へ引く`);
      }
    }
    ok("daily", text.daily4.includes("askGoal4(view, look)") && text.daily4.includes("onRoute(go.goal, t.id)") && text.isle.includes("goalWay4(job.goal, viewRef.current, posRef.current)"), "デイリー依頼の画面が、採る食材を渡さない");
  }

  /* 7. one */
  {
    /** 手順の字・くらしの欄から行き先を引く関数（読んでよいのは `HOME` だけ） */
    const PULL = new Set(["aimOf", "bandOf", "gatherLead", "veilLead", "veilAim", "tripLead", "tripAim", "petLead", "landmarkWait", "eatFull", "boardStepOf", "leadsOf", "leadAimOf", "subBandOf", "GUIDE_AT", "nearestGatherAt", "todayNext", "levelWait", "hudAim", "menuAim", "openBoardOf", "OPEN_BOARD", "BOARD_GO"]);
    const HOME = ["story/aim.ts", "story/now.ts", "story/hint.ts", "story/lead.ts", "story/lead4.ts", "story/today.ts"];
    /** 「行き方」の行き先の表（物語の1つとは別に頼まれた用事）と、行き先を引かない読み手: 台所の板の一言（足りない材料。島の台所へ作り替え中）・持ち物の「おなかをすかせてから」の一言 */
    const LEFT = { "goal4.ts": ["nearestGatherAt"], "screens/place/Kitchen4.tsx": ["gatherLead"], "screens/Bag4.tsx": ["eatFull"] };
    const files = readdirSync(V4, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !HOME.includes(f));
    const hits = [];
    for (const f of files) {
      const code = f === TEXT.isle ? text.isle : f === TEXT.layer ? text.layer : readFileSync(join(V4, f), "utf8");
      const sf = ts.createSourceFile(f, code, ts.ScriptTarget.Latest, false, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      for (const d of sf.statements) {
        if (!ts.isImportDeclaration(d) || d.importClause?.isTypeOnly) continue;
        const nb = d.importClause?.namedBindings;
        for (const e of nb && ts.isNamedImports(nb) ? nb.elements : []) {
          const n = (e.propertyName ?? e.name).text;
          if (!e.isTypeOnly && PULL.has(n) && !LEFT[f]?.includes(n)) hits.push(`${f} の ${n}`);
        }
      }
    }
    ok("one", files.length > 80 && hits.length === 0, `いまの1つを読まず、自分で行き先を引く所が ${hits.length}（${hits.slice(0, 5).join("・")}）`);
    const i = text.isle;
    const lead = i.split("leadOf4(").length - 1;
    ok("one", lead === 1 && i.includes("lead: led,") && text.layer.includes("lead: led, ask } = host;") && !text.layer.includes("leadOf4("), "いまの1つを作る所が、1つでない");
    const doNow = i.slice(i.indexOf("const doNow = useCallback("), i.indexOf("[closeSheet, openBoard, routeTo, endErrand]);"));
    ok("one", doNow.includes("const { at } = ledRef.current.todo;") && doNow.includes("goOf4(at)") && !doNow.includes("daily"), "「いまやること」が、いまの1つの所へ行かない");
    ok("one", i.includes("tileOf4(led.at)") && i.includes('aim={markTile4 ? "menu" : null}') && i.includes("aim={markTile4}"), "メニューの印が、いまの1つを読まない");
    ok("one", text.layer.includes("led.step ? leadWay4(led.at) : null"), "島の印が、いまの1つを読まない");
  }
  bad.cells = cells;
  return bad;
}

const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const MODS = ["screens/place/look4.ts", "story/lead4.ts", "story/lead.ts", "story/now.ts", "story/aim.ts", "story/today.ts", "story/items.ts", "story/script.ts", "district.ts", "screens/table4.ts", "goal4.ts"];
async function run(c) {
  const texts = Object.fromEntries(Object.entries(TEXT).map(([k, f]) => [k, readFileSync(join(V4, f), "utf8")]));
  if (c) {
    const src = texts[c[2]] ?? readFileSync(join(V4, FILES[c[2]]), "utf8");
    const n = src.split(c[3]).length - 1;
    if (n !== 1) {
      console.error(`対照 ${c[0]}: 書き換える字が ${n} か所（1か所のはず）`);
      process.exit(2);
    }
    if (texts[c[2]]) texts[c[2]] = src.replace(c[3], () => c[4]);
  }
  const tag = c && FILES[c[2]] ? `?ctl=${c[0]}` : "";
  const m = Object.assign({}, ...(await Promise.all(MODS.map((f) => import(pathToFileURL(join(V4, f)).href + tag)))));
  return check(m, Object.fromEntries(Object.entries(texts).map(([k, s]) => [k, k === "daily4" ? s : strip(s)])));
}
const show = (bad) => LEGS.flatMap((l) => bad[l].map((w) => console.log(`✕  ${l}: ${w}`))).length;

const want = process.env.BREAK;
if (want) {
  const c = CONTROLS.find((x) => x[0] === want);
  if (!c) process.exit(2);
  process.exit(show(await run(c)) ? 1 : 0);
}
const base = await run(null);
let fail = show(base);
if (!fail) console.log(`ok  ${LEGS.join("・")}（手順 × 様子 × 立ち位置 ${base.cells} 組）`);
for (const c of CONTROLS) {
  const b = await run(c).catch((e) => ({ thrown: e }));
  const red = LEGS.filter((l) => b[l]?.length);
  const hit = red.includes(c[1]);
  if (!hit) fail++;
  console.log(`${hit ? "ok" : "✕"}  対照 ${c[0]} → 落ちた足: ${b.thrown ? `投げた（${b.thrown.message}）` : red.join("・") || "無し"}（狙いは ${c[1]}）`);
}
process.exit(fail ? 1 : 0);
