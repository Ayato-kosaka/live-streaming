/**
 * **島のくらし Ver.4 の口が、画面に「次に読み直す時刻」と「使える施設」を正しく返すか。**
 *
 *     node functions/selftest/game_v4_next_selftest.mjs
 *     BREAK=pet node functions/selftest/game_v4_next_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（下ごしらえが壊れている）。
 *
 * ## なぜ要るか（2026-12-23 の総点検）
 *
 * 時間で戻る欄（ペットの元気・市場の期限・編集の仕上がり…）は、画面が時刻を数えていないと、開いたままのあいだ
 * 古い値で止まる。口は `view.nextAt`（部品ごとの `next` のいちばん早いもの。`engine.ts`）で、次に替わる時刻を言う。
 * `next` は型で必ず書かせるが、**時刻が合っているか**は型では分からないので、ここで見る。
 *
 * 1つの欄だけが待っている人の書類を作り、
 * - `nextAt` が、その時刻ちょうど
 * - その1ミリ秒前までは、画面に返す形が、いまと同じ（早すぎない）
 * - その時刻に読むと、画面に返す形が替わる（遅すぎない）
 * を見る。
 *
 * ## 足
 *
 * - NX-idle     何も待っていない人は、日の切れ目だけを待つ
 * - NX-<欄>     その欄だけを待っている人（`CASES`）
 * - NX-soonest  2つ待っている人には、早いほう
 * - NX-places   施設の答え（`view.places`）が、画面の施設の一覧（`district.ts`）と同じ鍵を持ち、美食家と名所写真家の
 *               どちらを先に選んでも編集所が使え、始めていない趣味の施設は、始める趣味と島民レベルを言う
 * - NX-ops      断りの理由の表（`why4.ts` の `OPS4`）が、口の全部の操作をちょうど1行ずつ持つ
 *
 * ## 対照
 *
 * 部品ごとに「時間では替わらない」と言わせると、その欄の足だけが赤くなる。日の切れ目を1日先にすると `NX-idle` が、
 * 早いほうを選ばないと `NX-soonest` が、編集所を美食家だけのものに戻すと `NX-places` が、表から1行抜くと `NX-ops` が赤くなる。
 */

import {readFileSync} from "node:fs";
import {join} from "node:path";
import {EATS, REPO, blind, build, load, ownAll, runAll} from "./game_harness.mjs";

build();

const cache = new Map();
/**
 * 細工を当てた一式を読む。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  /* 部品と口は同じ1枚（`parts`）から辿る。別々に読むと、部品が指す表と口が見る表が別の写しになる */
  const holder = {};
  const parts = load("game/v4/parts", {holder, patches: pick(patches, (k) => k !== "game/v4/why4")});
  const en = load("game/v4/engine", {holder, patches: pick(patches, (k) => k === "game/v4/engine")});
  const env = {
    en, reg: parts.REG4,
    K: load("game/v4/k.gen", {holder}).K,
    cook: load("game/v4/cook", {holder}),
    go: load("game/v4/gourmet", {holder}),
    gather: load("game/v4/gather", {holder}),
    items: load("game/v4/items", {holder}),
    why: load("game/v4/why4", {holder, patches: pick(patches, (k) => k === "game/v4/why4")}),
    places: load("game/v4/places4", {holder, patches: pick(patches, (k) => k === "game/v4/places4")}),
  };
  cache.set(key, env);
  return env;
}
const pick = (o, f) => Object.fromEntries(Object.entries(o).filter(([k]) => f(k)));

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const MIN = 60_000;
const DAY_END = Date.UTC(2026, 11, 20, 15, 0, 0);
const UID = "uidSELFTESTNEXTNEXTNEXTNEXTN";
/** 店の種がまだ無い島（店が1軒も現れない。ほかの待ちを1つずつ見るため） */
const W = {island: "balkans", landmarks: 1};
/** 店が現れる島 */
const TOWN = {...W, eats: EATS};
const clone = (v) => JSON.parse(JSON.stringify(v));

/** 読み出し1回（書類の写しを渡す）。画面に返す形 */
function view(env, doc, now, side, world = W) {
  const c = {uid: UID, now, world, seed: 7, op: "", place: "live", ads: false, ...(side ? {side} : {})};
  const out = env.en.me4(clone(doc), c, env.reg);
  if (out.kind !== "done") blind(`読み出しが通らない: ${out.kind}`);
  return env.en.view4(out.s, c, env.reg);
}

/** 何も待っていない人（趣味は全部始めてある） */
function base(env) {
  const s = env.en.blank4(UID, T0);
  s.hobbies = Object.fromEntries(["travel", "cook", "gourmet", "photo", "pet"].map((h) => [h, {at: T0, by: h === "gourmet" ? "choice" : "level"}]));
  s.residentXp = 100000;
  s.stamina = {v: 1e6, at: T0};
  const c = {uid: UID, now: T0, world: W, seed: 7, op: "", place: "live"};
  return clone(env.en.me4(s, c, env.reg).s);
}

/** 画面が手元の時計で数える欄を除いた字（`nextAt` そのものと、鍋の時計・短縮のジュエルの数・まとめて終わる見込み） */
function face(v) {
  const o = clone(v);
  delete o.now;
  delete o.nextAt;
  delete o.boost;
  delete o.edit.lastAt;
  for (const r of o.cook.row) if (r.play) delete r.play.clock;
  return JSON.stringify(o);
}

/**
 * 1つの欄だけが待っている書類。`make(書類, 一式)` が書き、替わる時刻と、取引の外の書類を返す。
 * `part` はその時刻を言う部品（対照が黙らせる。スタミナは部品でなく口が数えるので null）。`still` は、時刻が来ても返す形は同じで、画面が時刻を読む欄。
 * `ahead` は、口が先の時刻まで返し、そのあいだは画面が自分で見せる欄（店の火入れ・開く・閉まる）
 */
const CASES = {
  stamina: {part: null, make(s, env) {
    s.stamina = {v: 3, at: T0 - 1000};
    return T0 - 1000 + env.K["K-13"].secPerPoint * 1000;
  }},
  gather: {part: "gather", make(s, env) {
    const l = (s.local[W.island] ??= {});
    l.points = {[env.gather.pointsOf(s, W.island, UID, T0).find((x) => x.kind === "shake").id]: T0 - MIN};
    const w = env.gather.pointsOf(s, W.island, UID, T0).find((x) => x.wait > 0);
    if (!w) blind("採集のポイントが待ちにならない");
    return T0 + w.wait;
  }},
  trip: {part: "travel", make(s) {
    s.trips = {"trip-1": {city: "sofia", ride: "walk", startedAt: T0 - MIN, endsAt: T0 + 90 * MIN, seed: 1}};
    return T0 + 90 * MIN;
  }},
  cook: {part: "cook", make(s, env) {
    const plan = {recipe: "assassins-pasta", n: 1, durMs: 600_000, lv: 9, at: [200_000], grace: 20_000};
    const p = {id: "a".repeat(16), startedAt: T0 - 210_000, seed: 1, plan, shownAt: null, paid: {},
      steps: [{i: 0, input: {t: 205_000}, judge: "hit", at: T0 - 5_000}]};
    if (!env.cook.planOf(p)) blind("鍋の中身の形が違う");
    s.play = {cook: {1: p}};
    /* 205秒まで火が通り、5秒たった。あと 390秒（終わりの 1秒前から終えられる。K-80） */
    return T0 + (600_000 - 210_000) - env.K["K-80"].earlyMs;
  }},
  edit: {part: "edit", make(s) {
    s.edit = {queue: [], lanes: {"lane-1": {key: "f:river-galleon:3", startedAt: T0 - MIN, endsAt: T0 + 40 * MIN}}, done: []};
    return T0 + 40 * MIN;
  }},
  /* 美食家の店は、まだ返していない店が匂わせ始める所まで来たときに読み直す（店のある街で見る） */
  eat: {part: "gourmet", world: TOWN, still: true, ahead: true, make(s, env) {
    const seen = (at) => new Set(view(env, s, at, undefined, TOWN).gourmet.shops.map((x) => x.id));
    const now = seen(T0);
    const soon = env.go.STREETS4.flatMap((st) => env.go.shopsOf4(s, TOWN.island, EATS, st, T0, T0 + 3 * 60 * MIN))
      .filter((e) => e.openAt > T0 && !now.has(e.id)).sort((x, y) => x.openAt - y.openAt)[0];
    const at = soon.openAt - env.K["K-15"].soonMin * MIN - env.K["K-15"].litSec * 1000;
    if (!seen(at).has(soon.id)) blind("読み直しても、次の店が返らない");
    return at;
  }},
  shot: {part: "photo", make(s, env) {
    (s.local[W.island] ??= {}).shots = {0: T0 - MIN};
    const at = view(env, s, T0).photo.chances.nextAt;
    if (!at) blind("撮影の機会が待ちにならない");
    return at;
  }},
  energy: {part: "pet", make(s, env) {
    s.pets = ["kuro"];
    /* 元気は、押せるようになる点（遊ぶ・芸）と5点ごとの切れ目で読み直す。1点ごとは NX-rate が止める */
    s.petState = {kuro: {bond: 0, energy: env.K["K-17"].play - 1, energyAt: T0 - 1000, full: 0, fullAt: T0, care: {}, tricks: {}}};
    return T0 - 1000 + env.K["K-17"].secPerPoint * 1000;
  }},
  full: {part: "pet", make(s, env) {
    s.pets = ["kuro"];
    s.petState = {kuro: {bond: 0, energy: 1e6, energyAt: T0, full: 50.5, fullAt: T0, care: {}, tricks: {}}};
    return T0 + 0.5 * 3_600_000 / env.K["K-72"].lossPerHour + 1;
  }},
  market: {part: "market", make() {
    const at = T0 + 25 * MIN;
    const data = {island: W.island, seller: UID, key: "m:tomato", price: 4, step: 0, qty: 5, left: 5, sold: 0, proceeds: 0, createdAt: T0 - MIN, expiresAt: at, status: "open", live: true};
    return [at, {own: [{id: "b".repeat(32), data}], board: []}];
  }},
  board: {part: "market", make() {
    const at = T0 + 35 * MIN;
    const data = {island: W.island, seller: "someone", key: "m:tomato", price: 4, step: 0, qty: 5, left: 5, sold: 0, proceeds: 0, createdAt: T0 - MIN, expiresAt: at, status: "open", live: true};
    return [at, {own: [], board: [{id: "c".repeat(32), data}]}];
  }},
  story: {part: "story", still: true, make(s, env) {
    const id = "recipe:hottarakashi-bread";
    env.items.startItem4(s, id);
    const steps = env.items.ITEM_STEPS_BY_ID4[id];
    for (const st of steps.slice(0, steps.indexOf("wait:ferment"))) s.story.done[`${id}:${st}`] = T0 - MIN;
    const until = view(env, s, T0).story.open.find((x) => x.step === "wait:ferment")?.until;
    if (!until) blind("物語が待つ手順にならない");
    return until;
  }},
};

/** 1つの足を回す */
function run1(env, name) {
  const s = base(env);
  const r = CASES[name].make(s, env);
  const [at, side] = Array.isArray(r) ? r : [r, undefined];
  if (!(at > T0 && at < DAY_END)) blind(`${name}: 替わる時刻が今日のうちに無い`);
  const town = CASES[name].world;
  const now = view(env, s, T0, side, town);
  if (now.nextAt !== at) return `nextAt が ${now.nextAt === null ? "null" : (now.nextAt - T0) / 1000} 秒後（正しくは ${(at - T0) / 1000} 秒後）`;
  if (!CASES[name].ahead && face(view(env, s, at - 1, side, town)) !== face(now)) return "その時刻より前に、返す形が替わった（読み直しが遅い）";
  if (!CASES[name].still && face(view(env, s, at, side, town)) === face(now)) return "その時刻に読んでも、返す形が替わらない（読み直しが早い）";
  return true;
}

const checks = [
  {name: "NX-idle", run(env) {
    const v = view(env, base(env), T0);
    return v.nextAt === DAY_END || `何も待っていないのに nextAt が ${(v.nextAt - T0) / MIN} 分後（日の切れ目は ${(DAY_END - T0) / MIN} 分後）`;
  }},
  ...Object.keys(CASES).map((n) => ({name: `NX-${n}`, run: (env) => run1(env, n)})),
  {name: "NX-soonest", run(env) {
    const s = base(env);
    /* 旅2つ（あと90分と、あと30分）。書類の並びは遅いほうが先 */
    s.trips = {"trip-1": {city: "sofia", ride: "walk", startedAt: T0 - MIN, endsAt: T0 + 90 * MIN, seed: 1},
      "trip-2": {city: "sofia", ride: "walk", startedAt: T0 - MIN, endsAt: T0 + 30 * MIN, seed: 1}};
    return view(env, s, T0).nextAt === T0 + 30 * MIN || "早いほうの旅を言わない";
  }},
  {name: "NX-rate", run(env) {
    /* 1人が1時間、画面を開いたままにしたときの `GET /me` の回数（画面は `nextAt` の0.5秒あとに読む。`next4.ts`）。
       スタミナを使ったばかりで、旅・編集・撮影・ペット2匹が動き、料理のレシピを全部持って街に店が現れている、いちばん多い人 */
    const s = ownAll(base(env), T0 - MIN);
    s.stamina = {v: 3, at: T0 - 1000};
    s.pets = ["kuro", "shiro"];
    s.petState = Object.fromEntries(s.pets.map((id, i) => [id, {bond: 0, energy: 3, energyAt: T0 - 1000 - i * 37_000, full: 80, fullAt: T0 - i * 51_000, care: {}, tricks: {}}]));
    s.trips = {"trip-1": {city: "sofia", ride: "walk", startedAt: T0 - MIN, endsAt: T0 + 20 * MIN, seed: 1}};
    s.edit = {queue: [], lanes: {"lane-1": {key: "f:river-galleon:3", startedAt: T0, endsAt: T0 + 25 * MIN}}, done: []};
    (s.local[W.island] ??= {}).shots = {0: T0 - MIN};
    let now = T0;
    let n = 0;
    for (;;) {
      const at = view(env, s, now, undefined, TOWN).nextAt;
      now += Math.min(30 * MIN, Math.max(1000, (at ?? Infinity) - now + 500));
      if (now > T0 + 60 * MIN) break;
      n++;
    }
    run1.rate = n;
    return n <= 45 || `1時間に ${n} 回読む（45回まで。スタミナだけで24回）`;
  }},
  {name: "NX-places", run(env) {
    const src = readFileSync(join(REPO, "site/components/game/v4/district.ts"), "utf8");
    const line = /export const PLACE_IDS4[^=]*= (\[[^\]]*\]);/.exec(src);
    if (!line) blind("district.ts に施設の一覧が見つからない");
    const s = base(env);
    const all = view(env, s, T0).places;
    if (JSON.stringify(Object.keys(all)) !== JSON.stringify(JSON.parse(line[1]))) return "画面の施設の一覧と違う";
    const shut = Object.keys(all).filter((k) => !all[k].open);
    if (shut.length) return `全部の趣味を始めた人に、使えない施設がある: ${shut}`;
    /* 島民レベルが選ぶ段に着いた人。片方だけを選ぶ */
    const u = env.K["K-03"];
    for (const [mine, other] of [["gourmet", "photo"], ["photo", "gourmet"]]) {
      const doc = {hobbies: {travel: {at: 1, by: "level"}, cook: {at: 1, by: "level"}, [mine]: {at: 1, by: "choice"}}};
      const p = env.places.placesView4(doc);
      if (!p.edit.open) return `${mine} を選んだ人に、編集所が使えないと言う`;
      const place = other === "photo" ? "tower" : "diner";
      if (p[place].open || p[place].hobby !== other || p[place].level !== u.remaining) return `${place} の始め方が違う: ${JSON.stringify(p[place])}`;
    }
    const none = env.places.placesView4({hobbies: {}});
    if (none.edit.open || none.edit.level !== u.choice) return `選ぶ前の編集所の島民レベルが違う: ${JSON.stringify(none.edit)}`;
    if (none.recipe.open || none.recipe.hobby !== "travel") return `レシピ屋が、いちばん早く始められる趣味を言わない: ${JSON.stringify(none.recipe)}`;
    return none.store.open && none.gather.open || "趣味の要らない施設が使えない";
  }},
  {name: "NX-ops", run(env) {
    const table = Object.keys(env.why.OPS4).sort();
    const real = Object.keys(env.reg.ops).sort();
    const miss = real.filter((x) => !table.includes(x));
    const extra = table.filter((x) => !real.includes(x));
    return !miss.length && !extra.length || `表に無い操作 [${miss}]・口に無い操作 [${extra}]`;
  }},
];

/** 部品を黙らせる（`next` を読まない） */
const mute = (part) => ({"game/v4/engine": [["p.next === exports.NEVER4 ?", `p.name === "${part}" || p.next === exports.NEVER4 ?`]]});
const breaks = {
  ...Object.fromEntries([...new Set(Object.values(CASES).map((c) => c.part))].filter(Boolean).map((part) => [part, {
    why: `部品 ${part} の、次に替わる時刻を読まない`,
    patches: mute(part),
    red: [...Object.keys(CASES).filter((n) => CASES[n].part === part).map((n) => `NX-${n}`), ...(part === "travel" ? ["NX-soonest"] : [])],
  }])),
  nostamina: {why: "スタミナの次の1つを数えない", red: ["NX-stamina"],
    patches: {"game/v4/engine": [["(0, stamina_1.staminaView)(s, c.now).nextAt, ", ""]]}},
  late: {why: "日の切れ目を、1日先に言う", red: ["NX-idle"],
    patches: {"game/v4/day": [["/ 86400000) + 1) * 86400000", "/ 86400000) + 2) * 86400000"]]}},
  last: {why: "先に見つけた時刻を言い、早いほうを選ばない", red: ["NX-soonest"],
    patches: {"game/v4/parts/travel": [["next: (s, c) => (0, cooldown_1.soonest4)(", "next: (s, c) => (([x]) => x !== null && x !== void 0 ? x : null)("]]}},
  eachpoint: {why: "ペットの元気を、1点戻るたびに読み直させる（直す前の数え）", red: ["NX-rate"],
    patches: {"game/v4/pet": [["(aim - v - 1) * step", "0"]]}},
  eachopen: {why: "店が開く・閉まるたびに読み直させる", red: ["NX-eat", "NX-rate"],
    patches: {"game/v4/gourmet": [[".filter((e) => e.openAt >= seen).map((e) => e.openAt - (0, exports.soonMs4)())", ".flatMap((e) => [e.openAt - (0, exports.soonMs4)(), e.openAt - (0, exports.soonMs4)() - 60 * SEC, e.openAt - 60 * SEC, e.openAt - 180 * SEC])"]]}},
  onlyeat: {why: "編集所を、美食家だけの施設にする（直す前）", red: ["NX-places"],
    patches: {"game/v4/places4": [["edit: [\"gourmet\", \"photo\"]", "edit: [\"gourmet\"]"]]}},
  norow: {why: "断りの理由の表から、操作を1行抜く", red: ["NX-ops"],
    patches: {"game/v4/why4": [["    gather: [\"not-now\", \"stamina\"],\n", ""]]}},
};

await runAll({title: "Ver.4 の口: 次に読み直す時刻と、使える施設", checks, breaks, envOf, mustPass: 8});
