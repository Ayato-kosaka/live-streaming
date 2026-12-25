/**
 * **操作で増えたものを、画面がちょうど1度、正しい数で言うか。**（RU-2。2026-12-23 の総点検 P8・R2・R4・R6・R10・N8・N9）
 *
 *     node functions/selftest/game_v4_got_selftest.mjs
 *     BREAK=twice node functions/selftest/game_v4_got_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 起きたこと: 答えの中身（`got`）は何でも入る形で、画面ごとに読んだり読まなかったりしていた。台所のおまけの材料は2か所が足して
 * 2倍の数で出て、市場の取り下げで戻ったコイン・選んで始めた趣味・ペットの物語の終わりの経験値は、誰も言わなかった。
 *
 * やり方: 本物の口（`act4`・`view4`）で操作を1回ずつ通し、書類の前と後の差（品・コイン・趣味の経験値）を**ここで**数え、画面の返事
 * （`site/components/game/v4/screens/reply4.ts` の `replyOf4`）が言った数と突き合わせる。操作ごとの足が1本。
 *  - GT-<操作>  増えた品・コイン・経験値を、ちょうど1度、同じ数で言う。言うべき1行が在る
 *  - GT-keys    口の答えに出た欄が、どれも画面の言い方の表（`SAY_GOT4`）に在る
 *  - GT-lost    返事が消えていて、あとで届いていたと分かった旅と編集は、板が開かないので、コインを知らせで言う
 *  - GT-hand    施設の画面が、増えた数の知らせを自分で出していない（残りは `LEFT` に名前つき。増えたら赤）
 */

import {readFileSync, readdirSync, statSync} from "node:fs";
import {createRequire} from "node:module";
import {join} from "node:path";
import {EATS, REPO, blind, build, load, ownAll, runAll} from "./game_harness.mjs";

let world;
try {
  ({world} = await import("../../tools/game/sound/load.mjs"));
} catch (e) {
  blind(`画面の側を読む道具が無い（cd site && npm ci）: ${String(e).slice(0, 120)}`);
}
build();
const V4 = join(REPO, "site/components/game/v4");
const REPLY = join(V4, "screens/reply4.ts");

const need = createRequire(join(REPO, "site/package.json"));
const REACT = Object.fromEntries(["react", "react/jsx-runtime", "react-dom", "next/link", "next/image"].map((n) => {
  try {
    return [n, need(n)];
  } catch (e) {
    return blind(`${n} が無い（cd site && npm ci）`);
  }
}));

/** 施設の画面が自分で「+n」の知らせを出してよい所（字 → 理由） */
const LEFT = {
  "screens/place/EditRoom4.tsx": 1, // 付箋の祝いの板から受け取ったときの、板の代わりの1枚（口の側では板が言う分に数える）
};

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const MIN = 60_000;
const ME = "uidSELFTESTGOTGOTGOTGOTGOTGO";
const W = {island: "balkans", landmarks: 1, eats: EATS};
const clone = (v) => JSON.parse(JSON.stringify(v));
const SITE_PATCH = "site:";

const cache = new Map();
/**
 * 細工を当てた一式を読む（`site:` の細工は、画面の側のファイルへ）。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const mine = Object.entries(patches);
  const fn = Object.fromEntries(mine.filter(([k]) => !k.startsWith(SITE_PATCH)));
  const texts = Object.fromEntries(mine.filter(([k]) => k.startsWith(SITE_PATCH)).map(([k, v]) => [join(V4, k.slice(SITE_PATCH.length)), v]));
  const edit = (file, src) => (texts[file] ?? []).reduce((s, [a, b]) => (s.split(a).length === 2 ? s.replace(a, () => b) : blind(`対照の当て先が1つでない: ${a}`)), src);
  const parts = load("game/v4/parts", {holder, patches: Object.fromEntries(Object.entries(fn).filter(([k]) => k !== "game/v4/engine"))});
  const env = {
    en: load("game/v4/engine", {holder, patches: Object.fromEntries(Object.entries(fn).filter(([k]) => k === "game/v4/engine"))}),
    reg: parts.REG4,
    K: load("game/v4/k.gen", {holder}).K,
    ck: load("game/v4/cook", {holder}),
    it: load("game/v4/items", {holder}),
    sy: load("game/v4/story", {holder}),
    sh: load("game/v4/shop", {holder}),
    shelf: load("game/v4/shelf", {holder}),
    mk: load("game/v4/market", {holder}),
    day: load("game/v4/day", {holder}),
    rp: world({globals: {Intl, encodeURIComponent, URL, process}, stub: REACT, edit})(REPLY),
    edit,
  };
  cache.set(key, env);
  return env;
}

let opN = 0;
const ctx = (o = {}) => ({uid: ME, now: T0, world: W, seed: 7, op: "", place: "live", ads: false, ...o});
/** 全部の趣味を始め、よく遊んだ人（今日のデイリーは空） */
function base(env, {coins = 5000, lv = 3} = {}) {
  const s = env.en.blank4(ME, T0);
  s.hobbies = Object.fromEntries(["travel", "cook", "gourmet", "photo", "pet"].map((h) => [h, {at: T0, by: h === "gourmet" ? "choice" : "level"}]));
  s.intro = {done: Object.fromEntries(env.K["K-77"].map((x) => [x.ev, T0])), seen: {}};
  s.residentXp = 100000;
  s.stamina = {v: 1e6, at: T0};
  s.daily = {day: env.day.day4(T0), at: T0, tasks: []};
  s.coins = coins;
  for (const h of Object.keys(s.hobbies)) s.xp = {...s.xp, [h]: env.K["K-51"].cum[lv - 1]};
  ownAll(s, T0 - 9 * MIN);
  return clone(env.en.me4(s, ctx(), env.reg).s);
}
const viewOf = (env, s, c) => clone(env.en.view4(clone(s), c, env.reg));
const put = (s, key, n) => {
  s.bag = {...s.bag, [key]: n};
  s.bagAt = {...s.bagAt, [key]: T0 - MIN};
};

/** 操作を1つ通し、前と後の画面の形・答え・画面の返事を返す */
function turn(env, s, body, c = ctx(), after = c.side) {
  const now = env.en.me4(clone(s), c, env.reg);
  if (now.kind !== "done") blind("書類が読めない");
  const {type, ...rest} = body;
  const def = env.reg.ops[type] ?? env.reg.ops.get?.(type);
  if (!def) blind(`操作が無い: ${type}`);
  const op = `op-got-${++opN}`;
  const out = env.en.act4(clone(now.s), {op, type, body: def.parse(rest)}, def, {...c, op}, env.reg);
  if (!out.ok) return {bad: `${type} が通らない: ${out.why ?? out.kind}`};
  const prev = viewOf(env, now.s, c);
  const next = viewOf(env, out.s, {...c, side: after});
  const got = clone(out.got ?? {});
  return {s0: now.s, s: out.s, prev, next, got, said: env.rp.replyOf4(prev, next, got)};
}

/** 言った数を、名前ごとに集める（`名前 +n`。1枚に2つ在る字も、祝いのカードの行も） */
function told(said) {
  const by = {};
  const lines = [...said.notices.map((n) => n.text), ...said.gains.flatMap((g) => g.rows.map((r) => r.label))];
  for (const t of lines) for (const m of String(t).matchAll(/([^\s・　]+) \+([\d,]+)/g)) (by[m[1]] ??= []).push(Number(m[2].replace(/,/g, "")));
  return by;
}
const sum = (a) => (a ?? []).reduce((x, y) => x + y, 0);

/** 1つの操作の突き合わせ。`paid` はその操作で払ったコイン・`board` は板が見せるコイン */
function match(env, t, {paid = 0, board = 0, lines = []} = {}) {
  const say = t.bad ? {} : told(t.said);
  const HOBBY = {travel: "旅歩き", cook: "クッキング", gourmet: "美食家", photo: "名所写真家", pet: "ペット"};
  if (t.bad) return t.bad;
  /* 品: 増えた種類の数だけ「+n」が在り、数の並びが同じ（名前は品の表から画面が引く） */
  const up = Object.entries(t.s.bag ?? {}).map(([k, n]) => [k, n - (Number(t.s0.bag?.[k]) || 0)]).filter(([, n]) => n > 0);
  const known = new Set([...Object.values(HOBBY), "コイン", "島民経験値"]);
  const items = Object.entries(say).filter(([k]) => !known.has(k)).flatMap(([, v]) => v);
  const want = up.map(([, n]) => n);
  if (want.length <= 3 && JSON.stringify([...items].sort()) !== JSON.stringify([...want].sort())) return `品: 増えたのは ${JSON.stringify(up)}、言ったのは ${JSON.stringify(items)}`;
  const coin = t.s.coins - t.s0.coins + paid;
  if (sum(say["コイン"]) + board !== coin) return `コイン: 増えたのは ${coin}、言ったのは ${sum(say["コイン"])}（板が ${board}）`;
  for (const [h, name] of Object.entries(HOBBY)) {
    const n = (Number(t.s.xp?.[h]) || 0) - (Number(t.s0.xp?.[h]) || 0);
    if (sum(say[name]) !== n || (say[name] ?? []).length > 1) return `${name}: 増えたのは ${n}、言ったのは ${JSON.stringify(say[name] ?? [])}`;
  }
  const all = [...t.said.notices.map((n) => n.text), ...t.said.gains.flatMap((g) => [g.title, ...g.rows.map((r) => r.label)])];
  for (const re of lines) if (!all.some((x) => re.test(x))) return `言うはずの1行が無い: ${re}（${all.join("／")}）`;
  for (const n of t.said.notices) if (!n.text || /undefined|null|NaN/.test(n.text)) return `字が壊れている: ${n.text}`;
  return true;
}

/** 市場の自分の出品1つ（売れかけ） */
const mine = (o = {}) => ({id: "b".repeat(32), data: {island: W.island, seller: ME, key: "m:tomato", price: 4, step: 0, qty: 5, left: 3, sold: 2, proceeds: 7,
  createdAt: T0 - MIN, expiresAt: T0 + 60 * MIN, status: "open", live: true, ...o}});
const sellers = (left) => ({id: "c".repeat(32), data: {...mine().data, seller: "someone", left, qty: left, sold: 0, proceeds: 0}});
const marketSide = (o) => ({own: [], board: [], one: [], cands: [], ...o});

/** 物語を最後の手前まで進めた書類（受け取る手順だけが残る） */
function toLast(env, s, story) {
  const steps = env.it.itemSteps4(story);
  s.story = {...s.story, done: {...s.story?.done}};
  delete s.story.done[story];
  s.story.items = [...(s.story.items ?? []).filter((x) => x !== story), story];
  for (const st of steps.slice(0, -1)) s.story.done[env.sy.stepKey?.(story, st) ?? `${story}:${st}`] = T0 - MIN;
  return steps[steps.length - 1];
}

/** 操作ごとの場面。`run(一式)` は true か、落ちた理由 */
const CASES = {
  gather(env) {
    const s = base(env);
    const p = viewOf(env, s, ctx()).gather.points[0];
    return match(env, turn(env, s, {type: "gather", point: p.id}));
  },
  daily(env) {
    const s = base(env);
    const p = viewOf(env, s, ctx()).gather.points.find((x) => x.kind === "pick");
    if (!p) blind("拾うポイントが無い");
    /* 名指しの依頼は品の名前で、前の口が作った種類だけの依頼はすることで言う */
    for (const [on, line] of [[`m:${p.food}`, /^(?!食材).+を拾う　達成/], [undefined, /^食材を拾う　達成/]]) {
      const t = base(env);
      t.daily.tasks = [{id: "t0", type: "gather", target: "pick", ...(on ? {on} : {}), need: 1, n: 0, done: null, op: null}];
      const got = match(env, turn(env, t, {type: "gather", point: p.id}), {lines: [line]});
      if (got !== true) return got;
    }
    return true;
  },
  choose(env) {
    const s = base(env);
    s.hobbies = {travel: s.hobbies.travel, cook: s.hobbies.cook};
    let xp = 0;
    while (env.en.view4({...clone(s), residentXp: xp}, ctx(), env.reg).resident.level < env.K["K-03"].choice) xp++;
    s.residentXp = xp;
    return match(env, turn(env, s, {type: "choose", hobby: "gourmet"}), {lines: [/^美食家が始められます$/]});
  },
  trip(env) {
    const s = base(env);
    s.trips = {"trip-1": {city: "sofia", ride: "walk", startedAt: T0 - 90 * MIN, endsAt: T0 - MIN, seed: 1}};
    const t = turn(env, s, {type: "trip.take", slot: "trip-1"});
    return t.bad ?? match(env, t, {board: t.got.trip.coins});
  },
  cooked(env) {
    const s = base(env);
    const plan = {recipe: "assassins-pasta", n: 1, durMs: 100_000, lv: 9, at: [50_000], grace: 20_000};
    s.play = {cook: {1: {id: "a".repeat(16), startedAt: T0 - 400_000, seed: 1, plan, shownAt: null, paid: {}, steps: [{i: 0, input: {t: 51_000}, judge: "hit", at: T0 - 300_000}]}}};
    const t = turn(env, s, {type: "cook.end", stove: 1});
    return t.bad ?? (match(env, t, {lines: [/^クッキング \+\d+$/]}));
  },
  sell(env) {
    const s = base(env);
    put(s, "m:tomato", 9);
    return match(env, turn(env, s, {type: "shop.sell", key: "m:tomato", n: 4}), {lines: [/^コイン \+\d+$/]});
  },
  buy(env) {
    const s = base(env);
    const t = turn(env, s, {type: "shop.buy", key: `m:${env.sh.saleFoods4()[0]}`, n: 2});
    return t.bad ?? match(env, t, {paid: t.got.bought.coins, lines: [/ \+2$/]});
  },
  used(env) {
    const s = base(env);
    const app = "nanitabeyo";
    put(s, `b:${app}`, 2);
    return match(env, turn(env, s, {type: "buff.use", app}), {lines: [/を使った$/]});
  },
  edit(env) {
    const s = base(env);
    s.edit = {queue: [], lanes: {}, done: [{key: "f:river-galleon:3", coins: 30, at: T0 - MIN}]};
    const t = turn(env, s, {type: "edit.take"});
    return t.bad ?? match(env, t, {board: t.got.edit.taken.coins});
  },
  "market.list"(env) {
    const s = base(env);
    put(s, "m:tomato", 9);
    return match(env, turn(env, s, {type: "market.list", key: "m:tomato", lot: 3, step: 0}, ctx({side: marketSide()})), {lines: [/^3こを売りに出した$/]});
  },
  "market.cancel"(env) {
    const s = base(env);
    put(s, "m:tomato", 1);
    return match(env, turn(env, s, {type: "market.cancel", id: mine().id}, ctx({side: marketSide({one: [mine()], own: [mine()]})}), marketSide()), {lines: [/^コイン \+7$/, /取り下げて/]});
  },
  "market.claim"(env) {
    const s = base(env);
    const rows = [mine({expiresAt: T0 - MIN})];
    return match(env, turn(env, s, {type: "market.claim"}, ctx({side: marketSide({own: rows})}), marketSide()), {lines: [/^コイン \+7$/, /売れ残り/]});
  },
  "market.buy"(env) {
    const s = base(env);
    const side = marketSide({cands: [sellers(2)], board: [sellers(2)]});
    const t = turn(env, s, {type: "market.buy", key: "m:tomato", qty: 3, maxStep: 4}, ctx({side}), marketSide());
    return t.bad ?? match(env, t, {paid: t.got.market.coins, lines: [/^3こ頼んで、2こ買えました$/]});
  },
  pet(env) {
    const s = base(env);
    s.pets = ["kuro"];
    s.petState = {kuro: {bond: 0, energy: 1e6, energyAt: T0, full: 90, fullAt: T0, care: {}, tricks: {}}};
    return match(env, turn(env, s, {type: "pet.care", pet: "kuro", kind: "pet"}), {lines: [/^ペット \+\d+$/]});
  },
  ...Object.fromEntries([["petstory", "pet:kuro", /^ペット \+\d+$/], ["tripstory", "trip:sofia", /旅に出られます/], ["recipestory", "recipe:choco-cheesecake", /作れます/],
    ["landmarkstory", "landmark:white-stairs", /撮れます/], ["dishstory", null, /食べられます/]].map(([name, id, line]) => [name, (env) => {
    const s = base(env);
    const story = id ?? env.shelf.allItemStories4().find((x) => x.startsWith("dish:"));
    const step = toLast(env, s, story);
    const kind = story.split(":")[0];
    if (kind === "recipe") s.recipes = s.recipes.filter((x) => `recipe:${x}` !== story);
    if (kind === "pet") s.pets = [];
    delete s.dex?.[`p:${story.split(":")[1]}`];
    return match(env, turn(env, s, {type: "story.step", step}), {lines: [line]});
  }])),
};

const checks = Object.entries(CASES).map(([k, f]) => ({name: `GT-${k}`, run: (env) => {
  const r = f(env);
  return typeof r === "string" || r === true ? r : blind(`${k}: 場面が作れない`);
}}));
checks.push(
  {name: "GT-keys", run(env) {
    const src = readFileSync(join(REPO, "functions/src/game/v4/got4.ts"), "utf8");
    const keys = [...src.slice(src.indexOf("export type Got4 = {")).matchAll(/^ {2}(\w+)\?:/gm)].map((m) => m[1]);
    if (keys.length < 30) blind(`Got4 の欄が ${keys.length} しか読めない`);
    const lost = keys.filter((k) => env.rp.SAY_GOT4[k] === undefined);
    return !lost.length || `言い方の無い欄: ${lost}`;
  }},
  {name: "GT-lost", run(env) {
    const s = base(env);
    s.edit = {queue: [], lanes: {}, done: [{key: "f:river-galleon:3", coins: 30, at: T0 - MIN}]};
    const t = turn(env, s, {type: "edit.take"});
    if (t.bad) return t.bad;
    const said = env.rp.replyOf4(t.prev, t.next, t.got, true);
    return sum(told(said)["コイン"]) === t.s.coins - t.s0.coins || `返事の消えた受け取りのコインを言わない（${said.notices.map((n) => n.text)}）`;
  }},
  {name: "GT-hand", run(env) {
    const over = [];
    const dirs = [join(V4, "screens")];
    while (dirs.length) {
      for (const f of readdirSync(dirs[0])) {
        const p = join(dirs[0], f);
        if (statSync(p).isDirectory()) dirs.push(p);
        else if (/\.tsx?$/.test(f) && p !== REPLY) {
          const n = (env.edit(p, readFileSync(p, "utf8")).match(/(?:notice|notify4)\(\{ text: `[^`]*\+\$\{/g) ?? []).length + (env.edit(p, readFileSync(p, "utf8")).match(/`売り上げ コイン \+\$\{/g) ?? []).length;
          const name = p.slice(V4.length + 1);
          if (n > (LEFT[name] ?? 0)) over.push(`${name} ${n}`);
        }
      }
      dirs.shift();
    }
    return !over.length || `施設の画面が、増えた数を自分でも言う（同じ種類の知らせは足し合わさって2倍になる）: ${over}`;
  }},
);

const S = (file, a, b) => ({[`site:${file}`]: [[a, b]]});
const reply = (a, b) => S("screens/reply4.ts", a, b);
const breaks = {
  quietcoin: {why: "直す前: コインが増えたことを言わない", patches: reply("if (coin > 0) notices.push", "if (false) notices.push"),
    red: ["GT-sell", "GT-market.cancel", "GT-market.claim", "GT-lost"]},
  twice: {why: "同じコインを、市場の言い方でも言う（2倍になる）", patches: reply('one(m.n > 0 ? "取り下げて、持ち物に戻した" : "売り場から下げた")', 'one(`取り下げて、持ち物にもどした　コイン +${m.coins}`)'), red: ["GT-market.cancel"]},
  choose: {why: "直す前: 開いた趣味を、レベルが上がったときだけ祝う", patches: reply("for (const h of p.unlocked) if (!told.has(h) && known4(h))", "for (const h of p.unlocked) if (false)"), red: ["GT-choose"]},
  short: {why: "直す前: 頼んだ数より少なく買えたことを言わない", patches: reply("m.want && m.n < m.want", "false"), red: ["GT-market.buy"]},
  xpfield: {why: "直す前: 物語の終わりに入る経験値を、答えに入れない", patches: {"game/v4/engine": [["if (n > 0)\n            xp[h] = n;", "if (n > 0 && act.type !== \"story.step\")\n            xp[h] = n;"]]}, red: ["GT-petstory"]},
  boardtwice: {why: "板が見せるコインを、知らせでも言う", patches: reply("(lost ? 0 : boardCoins4(got))", "0"), red: ["GT-edit"]},
  lostquiet: {why: "返事の消えた受け取りでも、板が言うことにする", patches: reply("(lost ? 0 : boardCoins4(got))", "boardCoins4(got)"), red: ["GT-lost"]},
  dailytwice: {why: "デイリーのお礼のコインを、増えた数にも足す", patches: reply("- (got.progress?.coins ?? 0)", "- 0"), red: ["GT-daily"]},
  noxp: {why: "経験値を言わない", patches: reply("map(([h, n]) => ({ text: `${HOBBY_NAME4[h]} +${n}`", "map(([h]) => ({ text: `${HOBBY_NAME4[h]}`"), red: ["GT-trip", "GT-cooked", "GT-pet", "GT-petstory"]},
  noitem: {why: "増えた品を言わない", patches: reply("notices.push({ text: `${look.name} +", "if (!look) notices.push({ text: `${look} +"), red: ["GT-gather", "GT-daily", "GT-cooked", "GT-buy", "GT-market.cancel", "GT-market.claim", "GT-market.buy"]},
  mute: {why: "受け取った中身を、次にどこで使うか言わない", patches: reply("prev?.story && next.story ? gotLines4", "false && prev?.story && next.story ? gotLines4"), red: ["GT-tripstory", "GT-recipestory", "GT-landmarkstory", "GT-dishstory"]},
  noapp: {why: "使ったアプリを言わない", patches: reply('"アプリ"}を使った`', '"アプリ"}`'), red: ["GT-used"]},
  nolist: {why: "売りに出したことを言わない", patches: reply("one(`${m.n}こを売りに出した`)", "({})"), red: ["GT-market.list"]},
  unsaid: {why: "言い方の表から1欄を落とす", patches: reply('  region: "board",\n', ""), red: ["GT-keys"]},
  hand: {why: "売店が、売ったコインを自分でも言う（直す前）", patches: S("screens/place/Store4.tsx", "if (r.got?.sold) setSold(true);", "if (r.got?.sold) notice({ text: `コイン +${1}` });"), red: ["GT-hand"]},
};
for (const c of checks) if (!Object.values(breaks).some((b) => b.red.includes(c.name))) blind(`対照の無い足: ${c.name}`);
await runAll({title: "操作で増えたものを、画面がちょうど1度、正しい数で言う（RU-2）", checks, breaks, envOf, mustPass: 1});
