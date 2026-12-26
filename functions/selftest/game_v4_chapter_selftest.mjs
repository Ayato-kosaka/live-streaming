/**
 * **島のくらし Ver.4 の章の切り替え（#664）が、仕様（`docs/island-game-v4.md` 24章 V-G04-1〜V-G04-6・
 * M-1・U-06、移行の仕様 VM-1・VM-2・VM-38・表8-10・表8-11）どおりか。**（表8-1 T-14）
 *
 *     node functions/selftest/game_v4_chapter_selftest.mjs
 *     BREAK=ch-slot node functions/selftest/game_v4_chapter_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 3つの一式を、**同じ1つの偽の置き場の上で**読み込む（関所はテスターで、書くのは試しの置き場 `gameTrial/` だけ）:
 *
 * - `prod`: 手を入れない（いまの本番の設定。章はバルカン。M-1）
 * - `bal`: 章の島の並び（`CHAPTERS4`）に、仮の次の島 `next` を足しただけ（次の章の中身を先に足した、
 *   切り替えの前の日。表8-11 の1）
 * - `nxt`: `bal` と同じ並びで、章の設定の1か所（`GAME_ISLAND`）を `next` にした（切り替えた日。表8-11 の2）
 *
 * バルカンで施設を開き、旅・編集・調理を枠いっぱいに出したまま `bal` → `nxt` に移り、持ち越し・前の章の
 * 記録・枠を超えた用事の終わり方・前の章の都市と図鑑・前の章の島を訪ねる・資産を下げない・鍵の切り離しを見る。
 * 期待する値は、この見張りが仕様の条と K の表から別に組む（受け口の関数の答えを写さない）。
 *
 * 足（確かめ）の名前の頭は CH。どの足にも、守りを1本外すと赤くなる対照（`BREAK=`）が1本以上ある
 * （`docs/island-standards.md` §15）。
 */

import {readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {
  KINDS,
  LIB,
  REPO,
  UID,
  blind,
  build,
  caller,
  fixedCrypto,
  load,
  EATS,
  makeDb,
  nextEat,
  ownAll,
  runAll,
  sumOf,
} from "./game_harness.mjs";
import {must, readArray} from "../../tools/sprites/tsread.mjs";

build();

/* ================================================================ 読み込み */

/**
 * `lib/` の1枚が読み込む `lib/` の名前を全部（自分を含む）。細工を、読み込みの道の中の名前にだけ渡すため。
 * @param {string} name `game/v4/engine` など
 * @param {Set<string>} seen 辿った名前
 * @return {Set<string>} 名前
 */
function closure(name, seen = new Set()) {
  if (seen.has(name)) return seen;
  seen.add(name);
  const file = join(LIB, `${name}.js`);
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(/require\("(\.[^"]+)"\)/g)) {
    const abs = resolve(dirname(file), m[1]);
    closure(abs.slice(LIB.length + 1), seen);
  }
  return seen;
}

const closures = new Map();
/**
 * 読み込みの道（控えつき）。
 * @param {string} name 名前
 * @return {Set<string>} 名前
 */
const closureOf = (name) => {
  if (!closures.has(name)) closures.set(name, closure(name));
  return closures.get(name);
};

/** 美食家の在庫は大きいので一式で1つだけ読み、ほかの読み込みに差す */
const STOCK = "game/v4/quiz.gen";

/* ---------------------------------------------------------- 仮の次の章 */

/** 仮の次の章の島（`chapters.ts` に無い字。本番の設定には入れない） */
const NEXT = "next";
const BAL = "balkans";
/** いまの本番の名所の予定地（見た日の順） */
const PLOTS0 = load("game/rules.gen", {holder: {}}).plotOrder();
/**
 * 仮の次の章の始まりの日: 予定地の後ろ半分を、次の章の島で見たことにする（前の半分はバルカン）。
 * 同じ日の予定地を2つの島に割らない
 */
const SPLIT = (() => {
  for (let i = Math.floor(PLOTS0.length / 2); i < PLOTS0.length; i++) {
    if (PLOTS0[i].seen.date > PLOTS0[i - 1].seen.date) return i;
  }
  return -1;
})();
if (SPLIT < 1) blind("名所の予定地を2つの島に割れない（予定地が少ない）");
const NEXT_FROM = PLOTS0[SPLIT].seen.date;
const BAL_PLOTS = PLOTS0.slice(0, SPLIT).map((p) => p.id);
const NEXT_PLOTS = PLOTS0.slice(SPLIT).map((p) => p.id);

const LIST_TEXT = "exports.CHAPTERS4 = [\n    { id: \"balkans\", from: \"2026-09-28\" },\n];";
const LIST_NEXT = "exports.CHAPTERS4 = [\n    { id: \"balkans\", from: \"2026-09-28\" },\n" +
  `    { id: "${NEXT}", from: "${NEXT_FROM}" },\n];`;
const ISLAND_TEXT = "exports.GAME_ISLAND = \"balkans\";";

/** 一式ごとの細工（表8-11 の1と2） */
const BASE = {
  prod: {},
  bal: {"game/v4/chapter": [[LIST_TEXT, LIST_NEXT]]},
  nxt: {"game/v4/chapter": [[LIST_TEXT, LIST_NEXT]],
    "game/rules.gen": [[ISLAND_TEXT, `exports.GAME_ISLAND = "${NEXT}";`]]},
};

/**
 * 細工を足し合わせる（同じ名前は並べる）。
 * @param {object} a 細工
 * @param {object} b 細工
 * @return {object} 細工
 */
function merge(a, b = {}) {
  const out = {};
  for (const [k, v] of Object.entries(a)) out[k] = [...v];
  for (const [k, v] of Object.entries(b)) out[k] = [...(out[k] ?? []), ...v];
  return out;
}

const cache = new Map();
/**
 * 細工を当てた3つの一式を読み込む（同じ細工なら控えを返す）。`patches` は
 * `{prod, game, text}`: `prod` は本番の一式だけ、`game` は `bal` と `nxt` の両方、`text` はファイルの字の
 * 突き合わせ（`textOf`）だけに当てる。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const qg = load(STOCK, {holder});
  const stack = (name) => {
    const all = merge(BASE[name], name === "prod" ? patches.prod : patches.game);
    const one = (mod, stubs = {}) => {
      const names = closureOf(mod);
      const own = Object.fromEntries(Object.entries(all).filter(([k]) => names.has(k)));
      return load(mod, {holder, patches: own, stubs: {[STOCK]: qg, ...stubs}});
    };
    return {
      name,
      rules: one("game/rules.gen"),
      ch: one("game/v4/chapter"),
      sv: one("game/v4/serve"),
      co: one("game/v4/coop"),
      cat: one("game/v4/catalog"),
      ck: one("game/v4/cook"),
      tr: one("game/v4/travel"),
      go: one("game/v4/gourmet"),
      parts: one("game/v4/parts"),
      h4: one("game/v4/http4", {crypto: fixedCrypto(11)}),
    };
  };
  const env = {
    patches,
    holder,
    K: load("game/v4/k.gen", {holder}).K,
    prod: stack("prod"),
    bal: stack("bal"),
    nxt: stack("nxt"),
    /**
     * `lib/` の1枚の字（`text` の細工を当てたもの）。
     * @param {string} rel 名前
     * @return {string} 字
     */
    textOf(rel) {
      let src = readFileSync(join(LIB, `${rel}.js`), "utf8");
      for (const [from, to] of patches.text?.[rel] ?? []) {
        if (!src.includes(from)) throw new Error(`細工が当たらない（${rel}）: ${from}`);
        src = src.split(from).join(to);
      }
      return src;
    },
  };
  cache.set(key, env);
  return env;
}

/* ================================================================ 見本 */

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const MIN = 60_000;
const H = 60 * MIN;
const DAY = 24 * H;
const ME = UID.t;
const TOK = "Bearer t";
const DOC = `gameTrial/${BAL}_${ME}`;
const TRIAL_ISLAND = (isl) => `gameTrial/island/gameIsland/${isl}`;
/** バルカンで開いた施設（旅枠3・同時処理枠4・コンロの段2 = 4台）と、建った名所2つ */
const BAL_OPEN = {"trip-2": T0 - 9 * DAY, "trip-3": T0 - 8 * DAY, "lane-3": T0 - 7 * DAY,
  "lane-4": T0 - 6 * DAY, "stove-2": T0 - 5 * DAY, "stove-3": T0 - 4 * DAY,
  [BAL_PLOTS[0]]: T0 - 3 * DAY, [BAL_PLOTS[1]]: T0 - 2 * DAY};

let opN = 0;
const newOp = () => `op-chapter-${++opN}`;

/**
 * 落とす。
 * @param {boolean} ok 条件
 * @param {string} why 落ちた理由
 */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (v) => structuredClone(v);
const sum = (o) => Object.values(o ?? {}).reduce((a, n) => a + (Number(n) || 0), 0);

/* ---------------------------------------------------------- 場 */

/**
 * 本物の口を3つの一式で叩く場（1つの偽の置き場・時計）。関所はテスター `t`（見る人）と `a`（市場でほかの人）。
 * @param {object} env 一式
 * @return {object} 道具
 */
function place(env) {
  const f = makeDb();
  env.holder.db = f.db;
  const clock = {t: T0};
  const gate = {open: false, testers: new Set([UID.t, UID.a])};
  const of = (st, tok = TOK) => {
    const http = {handleGame: (q, res, deps) => st.h4.handleV4(q, res, deps, gate)};
    const {call} = caller(http, clock);
    return {
      post: async (body) => {
        const r = await call("POST", "/game/v4/act", tok, {op: newOp(), ...body});
        return {status: r.status, ...r.body};
      },
      me: async () => (await call("GET", "/game/v4/me", tok)).body,
    };
  };
  const doc = (path) => clone(f.docs.get(path)?.v ?? null);
  const poke = (path, fn) => {
    const d = f.docs.get(path);
    need(d, `書類が無い: ${path}`);
    const v = clone(d.v);
    fn(v);
    f.docs.set(path, {v, ver: d.ver + 1});
  };
  const shardSum = (isl, kind) => [...f.docs]
    .filter(([p]) => p.startsWith(`${TRIAL_ISLAND(isl)}/shards/`))
    .reduce((a, [, d]) => a + (Number(d.v.counts?.[kind]) || 0), 0);
  return {f, clock, prod: of(env.prod), bal: of(env.bal), nxt: of(env.nxt),
    balA: of(env.bal, "Bearer a"), doc, poke, shardSum};
}

/**
 * 動画素材の鍵（外食の料理の1つ・星1）。
 * @param {object} st 一式
 * @return {string} 鍵
 */
const mediaOf = (st) => `v:${Object.keys(st.go.RARITY4).sort()[0]}:1`;

/**
 * **切り替えの前の日まで**: バルカンの島で施設を開き（旅枠3・同時処理枠4・コンロ4台・名所2つ）、
 * 旅を3つ・編集を4本（1分ずつずらして）と列に2本・調理を3台（コンロ2〜4）出したまま、`bal` の口で読む。
 * @param {object} env 一式
 * @return {Promise<object>} 場
 */
async function before(env) {
  const p = place(env);
  p.f.docs.set(TRIAL_ISLAND(BAL), {v: {island: BAL, v: 4, eats: EATS, open: clone(BAL_OPEN),
    counts: {cook: 0, trip: 0, dine: 0, shot: 0, gather: 0, edit: 0}, cooks: {}, base: {},
    people: {}, first: T0 - 10 * DAY, rolledAt: T0}, ver: 1});
  const m0 = await p.bal.me();
  need(m0?.ok, `始められない: ${JSON.stringify(m0).slice(0, 200)}`);
  const rec = env.bal.ck.starterRecipe();
  p.poke(DOC, (s) => {
    for (const h of ["travel", "cook", "gourmet", "photo", "pet"]) s.hobbies[h] = {at: T0, by: "level"};
    // 料理を覚え終えた人（こげない合図 K-84 にしない）
    s.intro = {...(s.intro ?? {}), done: {...(s.intro?.done ?? {}), [env.K["K-77"].find((x) => x.ev.startsWith("n:cook:")).ev]: T0}, seen: {...(s.intro?.seen ?? {}), cook: 1}};
    s.residentXp = 5000;
    s.coins = 1000;
    for (const [f, n] of Object.entries(rec.uses)) s.bag[`m:${f}`] = (Number(s.bag[`m:${f}`]) || 0) + n * 3;
    s.bag[mediaOf(env.bal)] = 6;
    s.wear = {...s.wear, pet: null};
    ownAll(s, T0); // 行き先・料理・名所は、どれも物語を終えて持っている（決定の記録 0092）
  });
  for (const city of ["tirana", "tirana", "tirana"]) {
    const r = await p.bal.post({type: "trip.go", city, ride: "walk"});
    need(r.ok, `旅に出せない（${r.why ?? r.why}）`);
  }
  for (let i = 0; i < 4; i++) {
    p.clock.t = T0 + i * MIN;
    const r = await p.bal.post({type: "edit.add", items: {[mediaOf(env.bal)]: 1}});
    need(r.ok, `列に入れられない（${r.why ?? r.why}）`);
  }
  const q = await p.bal.post({type: "edit.add", items: {[mediaOf(env.bal)]: 2}});
  need(q.ok, `列に入れられない（${q.why ?? q.why}）`);
  for (const stove of [2, 3, 4]) {
    const r = await p.bal.post({type: "cook.start", stove, recipe: rec.id});
    need(r.ok, `コンロ${stove}で始められない（${r.why ?? r.why}）`);
  }
  p.clock.t = T0 + 4 * MIN;
  const m1 = await p.bal.me();
  need(m1?.ok, "バルカンで読めない");
  p.balMe = m1.me;
  p.balDoc = p.doc(DOC);
  p.balIsland = p.doc(TRIAL_ISLAND(BAL));
  return p;
}

/**
 * **切り替えた日**: `before` のあと、同じ時刻に `nxt` の口で読む。
 * @param {object} env 一式
 * @return {Promise<object>} 場（`nxtMe` が切り替えた直後の画面）
 */
async function switched(env) {
  const p = await before(env);
  const m = await p.nxt.me();
  need(m?.ok, `次の章で読めない: ${JSON.stringify(m).slice(0, 200)}`);
  p.nxtMe = m.me;
  return p;
}

/**
 * 旅の入っている旅枠（番号の順）。
 * @param {object} s 書類
 * @return {string[]} 旅枠
 */
const tripSlots = (s) => Object.keys(s?.trips ?? {}).sort();
/**
 * 処理中の同時処理枠（番号の順）。
 * @param {object} s 書類
 * @return {string[]} 枠
 */
const busyLanes = (s) => Object.entries(s?.edit?.lanes ?? {}).filter(([, l]) => l).map(([id]) => id).sort();
/**
 * 調理中のコンロの番号。
 * @param {object} s 書類
 * @return {string[]} 番号
 */
const busyStoves = (s) => Object.keys(s?.play?.cook ?? {}).sort();
/**
 * 旅のいちばん遅い帰りの時刻。
 * @param {object} s 書類
 * @return {number} 時刻
 */
const lastBack = (s) => Math.max(...Object.values(s.trips).map((t) => Number(t.endsAt)));

/**
 * 章を越えて持つ資産（V-G04-1 の一覧と、コイン・持ち物。V-G04-4）の、数で比べられる形。
 * @param {object} s 書類
 * @return {object} 形
 */
function assets(s) {
  return {
    coins: Number(s.coins) || 0,
    bag: {...s.bag},
    dex: {...s.dex},
    best: {...s.best},
    rares: {...s.rares},
    pets: [...(s.pets ?? [])],
    petState: clone(s.petState ?? {}),
    residentXp: Number(s.residentXp) || 0,
    xp: {...s.xp},
    recipes: [...(s.recipes ?? [])],
    wear: clone(s.wear ?? null),
  };
}

/**
 * 資産が下がっていないか（数は減らない・一覧から消えない・着せ替えは同じ）。下がったものの説明を返す。
 * @param {object} a 前
 * @param {object} b 後
 * @return {string[]} 下がったもの
 */
function lowered(a, b) {
  const out = [];
  if (b.coins < a.coins) out.push(`coins ${a.coins}→${b.coins}`);
  if (b.residentXp < a.residentXp) out.push("residentXp");
  for (const f of ["bag", "dex", "best", "rares", "xp"]) {
    for (const [k, n] of Object.entries(a[f])) {
      if ((Number(b[f][k]) || 0) < (Number(n) || 0)) out.push(`${f}.${k}`);
    }
  }
  for (const f of ["pets", "recipes"]) {
    for (const k of a[f]) if (!b[f].includes(k)) out.push(`${f}.${k}`);
  }
  for (const [k, p] of Object.entries(a.petState)) {
    if ((Number(b.petState[k]?.bond) || 0) < (Number(p?.bond) || 0)) out.push(`petState.${k}`);
  }
  if (!same(a.wear, b.wear)) out.push("wear");
  return out;
}

/* ================================================================ 確かめ */

const checks = [];
/**
 * 確かめを1本足す。
 * @param {string} name 名前
 * @param {Function} run 中身（true か、落ちた理由）
 */
const add = (name, run) => checks.push({name, run});

/* ---------------- M-1: 本番の章はバルカンのまま ---------------- */

add("CH-1 本番の章はバルカンのまま（M-1）: 章の設定の1か所（GAME_ISLAND）がバルカンで、Ver.4 の章の島もバルカン。並びの中に在り、前の章の島は無い。口が読む島の書類も、画面に返す `region` もバルカン", async (env) => {
  const st = env.prod;
  need(st.rules.GAME_ISLAND === BAL, `GAME_ISLAND が ${st.rules.GAME_ISLAND}`);
  need(st.ch.CHAPTER4 === BAL, `CHAPTER4 が ${st.ch.CHAPTER4}`);
  need(st.ch.CHAPTERS4.some((c) => c.id === st.ch.CHAPTER4), "いまの章の島が並びに無い");
  need(same(st.ch.pastIslands4(), []), `前の章の島が在る: ${st.ch.pastIslands4()}`);
  const src = readFileSync(join(REPO, "site/content/game.ts"), "utf8");
  need(/export const GAME_ISLAND = "balkans";/.test(src), "site/content/game.ts の GAME_ISLAND がバルカンでない");
  const p = place(env);
  const w = await st.sv.readWorld(p.f.db);
  need(w.island === BAL, `readWorld の島が ${w.island}`);
  const m = await p.prod.me();
  need(m?.ok, "読めない");
  need(same(m.me.region, {chapter: BAL, here: BAL, past: []}), `region: ${JSON.stringify(m.me.region)}`);
  const go = await p.prod.post({type: "region.go", island: NEXT});
  need(go.ok === false && go.why === "closed", `まだ来ていない島へ行けた: ${JSON.stringify(go).slice(0, 120)}`);
  need(!p.f.docs.has(TRIAL_ISLAND(NEXT)), "本番の設定で次の島の書類を書いた");
  return true;
});

add("CH-2 Ver.4 の章の島の並び（CHAPTERS4）は、site/content/chapters.ts の章と同じ字・同じ始まりの日で、章の順（表8-11 の1。名所の予定地の割り当ての基準）", async (env) => {
  const src = readFileSync(join(REPO, "site/content/chapters.ts"), "utf8");
  // 焼き込みは寄せた読み口で読む（自前の正規表現を生やさない。tsread_selftest）
  const site = must(readArray(src, "CHAPTERS", {keys: ["slug", "from"]}),
    "site/content/chapters.ts の CHAPTERS");
  const list = env.prod.ch.CHAPTERS4;
  need(list.length >= 1, "並びが空");
  let at = -1;
  let prev = "";
  for (const c of list) {
    const i = site.findIndex((r) => r.slug === c.id);
    need(i >= 0, `chapters.ts に ${c.id} が無い`);
    need(i > at, `章の順が chapters.ts と違う: ${c.id}`);
    at = i;
    const from = site[i].from;
    need(from === c.from, `${c.id} の始まりの日が違う: ${c.from} / ${from}`);
    need(c.from > prev, `始まりの日が章の順でない: ${c.id}`);
    prev = c.from;
  }
  return true;
});

/* ---------------- V-G04-2: 施設・名所・共同クエストは島ごと ---------------- */

add("CH-3 施設（旅枠・コンロ・同時処理枠）と名所・共同クエストの数えは、章の島ごとに持つ。次の章の島は初めの数から始まり、前の章の島の施設と名所の記録は消さない。次の章の島に置く名所は、その島で見た予定地だけで、条件の量はその島の1軒目から引く（V-G04-2・表8-10）。書くのは試しの置き場だけ（VM-38）", async (env) => {
  const p = await switched(env);
  const K = env.K;
  const bm = p.balMe;
  const nm = p.nxtMe;
  need(bm.travel.slots === 3, `バルカンの旅枠が ${bm.travel.slots}`);
  need(nm.travel.slots === 1, `次の島の旅枠が ${nm.travel.slots}（初めは1）`);
  need(nm.edit.lanes === K["K-43"].initial, `次の島の同時処理枠が ${nm.edit.lanes}`);
  need(nm.cook.stoves === K["K-70"].byTier[0], `次の島のコンロが ${nm.cook.stoves}`);
  need(nm.coop && nm.coop.rows.find((r) => r.kind === "landmark")?.now === 0, "次の島の名所の数が 0 でない");
  /* 次の島で旅を受け取り（数えが次の島の数え札に入る）、時間をおいて読む（まとめが回る） */
  p.clock.t = lastBack(p.doc(DOC)) + MIN;
  need((await p.nxt.post({type: "trip.take", slot: "trip-1"})).ok, "次の島で受け取れない");
  for (const dt of [2 * MIN, 2 * H, 3 * DAY]) {
    p.clock.t += dt;
    need((await p.nxt.me())?.ok, "次の島で読めない");
  }
  const kept = p.doc(TRIAL_ISLAND(BAL));
  for (const [id, at] of Object.entries(BAL_OPEN)) {
    need(kept.open[id] === at, `前の章の島の記録が変わった: ${id}`);
  }
  need(same(kept.counts, p.balIsland.counts), "前の章の島の数えが変わった");
  const nx = p.doc(TRIAL_ISLAND(NEXT));
  need(nx && nx.island === NEXT, "次の島の書類が無い");
  need(nx.counts?.trip === 1, `次の島の数え: ${JSON.stringify(nx.counts)}`);
  for (const id of Object.keys(BAL_OPEN)) need(nx.open?.[id] === undefined, `次の島に前の島の ${id} が在る`);
  /* 次の島のまとめに、どれだけ数えが来ても、置く名所は次の島で見た予定地だけ */
  const co = env.nxt.co;
  const huge = sumOf(Object.fromEntries(KINDS.map((k) => [k, 1e7])));
  const book = co.step4(co.bookOf4(null), huge, T0, NEXT);
  const marks = Object.keys(book.open).filter((id) => PLOTS0.some((x) => x.id === id));
  need(marks.length > 0, "次の島に名所が建たない");
  need(marks.every((id) => NEXT_PLOTS.includes(id)), `次の島に前の章の名所: ${marks.filter((id) => !NEXT_PLOTS.includes(id))}`);
  const first = (ids) => ids.find((id) => env.nxt.cat.landmark4(id));
  const a = env.nxt.cat.landmark4(first(BAL_PLOTS));
  const b = env.nxt.cat.landmark4(first(NEXT_PLOTS));
  need(a && b && same(a.need ?? a.goal ?? a.n, b.need ?? b.goal ?? b.n) && same(a.weights, b.weights),
    "次の島の1軒目の条件の量が、バルカンの1軒目と違う");
  const outside = [...p.f.stats.writes].filter((w) => !w.startsWith("gameTrial/"));
  need(!outside.length, `試しの置き場の外に書いた: ${outside.slice(0, 3)}`);
  return true;
});

/* ---------------- V-G04-4: 持ち越し ---------------- */

add("CH-4 進行中の旅と編集と調理は、次の章へそのまま持ち越す。人ごとの書類は同じ1枚（章の島で引き直さない）で、切り替えた瞬間に何も変わらない（V-G04-4・VM-1）", async (env) => {
  const p = await switched(env);
  const s = p.doc(DOC);
  need(same(tripSlots(s), ["trip-1", "trip-2", "trip-3"]), `旅: ${tripSlots(s)}`);
  need(same(s.trips, p.balDoc.trips), "旅の中身が変わった");
  need(same(busyLanes(s), ["lane-1", "lane-2", "lane-3", "lane-4"]), `編集: ${busyLanes(s)}`);
  need(same(s.edit.lanes, p.balDoc.edit.lanes) && same(s.edit.queue, p.balDoc.edit.queue), "編集の中身が変わった");
  need(same(busyStoves(s), ["2", "3", "4"]), `調理: ${busyStoves(s)}`);
  need(same(s.play.cook, p.balDoc.play.cook), "調理の中身が変わった");
  const others = [...p.f.docs.keys()].filter((k) => /^gameTrial\/[^/]+_/.test(k) && k !== DOC);
  need(!others.length, `人ごとの書類が増えた: ${others}`);
  return true;
});

add("CH-5 持ち越した旅は、次の章の島の旅枠（1）を超えていても終わるまで続き、受け取れる。新しく出すのは、出ている旅の数が枠より少なくなってから（V-G04-4）", async (env) => {
  const p = await switched(env);
  const g0 = await p.nxt.post({type: "trip.go", city: "tirana", ride: "walk"});
  need(g0.ok === false && g0.why === "full", `枠を超えて新しく出せた: ${JSON.stringify(g0).slice(0, 120)}`);
  p.clock.t = lastBack(p.doc(DOC)) + MIN;
  /* 番号の小さい旅枠から受け取る（旅枠1が空いても、出ている旅が2つあるうちは出せない） */
  const order = ["trip-1", "trip-2", "trip-3"];
  for (const [i, slot] of order.entries()) {
    if (i > 0) {
      const g = await p.nxt.post({type: "trip.go", city: "tirana", ride: "walk"});
      need(g.ok === false && g.why === "full", `出ている旅が ${3 - i} つで新しく出せた`);
    }
    const r = await p.nxt.post({type: "trip.take", slot});
    need(r.ok, `${slot} を受け取れない（${r.why}）`);
  }
  need(!tripSlots(p.doc(DOC)).length, "旅が残る");
  const g = await p.nxt.post({type: "trip.go", city: "tirana", ride: "walk"});
  need(g.ok, `枠が空いても出せない（${g.why}）`);
  need(same(tripSlots(p.doc(DOC)), ["trip-1"]), `新しい旅の枠: ${tripSlots(p.doc(DOC))}`);
  return true;
});

add("CH-6 持ち越した編集は、次の章の島の同時処理枠（K-43 の初めの数）を超えていても終わるまで進む。列の次の1本が始まるのは、処理中が枠より少なくなってからで、枠の中の番号に入る。最後はどれも受け取れる（V-G04-4）", async (env) => {
  const p = await switched(env);
  const lanes = env.K["K-43"].initial;
  const s0 = p.doc(DOC);
  const ends = busyLanes(s0).map((id) => s0.edit.lanes[id].endsAt).sort((a, b) => a - b);
  need(ends[0] < ends[1] && ends[1] < ends[2], "編集の終わりがずれていない（見本が違う）");
  /* 1本目が終わった: バルカンなら列の先頭が入るが、次の島では処理中3つが枠2を超えているので入らない */
  p.clock.t = ends[0] + 1000;
  need((await p.nxt.me())?.ok, "読めない");
  let s = p.doc(DOC);
  need(busyLanes(s).length === 3 && s.edit.queue.length === 2, `1本目のあと: 処理中 ${busyLanes(s)} / 列 ${s.edit.queue.length}`);
  p.clock.t = ends[1] + 1000;
  need((await p.nxt.me())?.ok, "読めない");
  s = p.doc(DOC);
  need(busyLanes(s).length === 2 && s.edit.queue.length === 2, `2本目のあと: 処理中 ${busyLanes(s)} / 列 ${s.edit.queue.length}`);
  /* 3本目が終わると処理中が1つ → 列の先頭が、その時刻に枠の中の番号へ入る */
  p.clock.t = ends[2] + 1000;
  need((await p.nxt.me())?.ok, "読めない");
  s = p.doc(DOC);
  need(busyLanes(s).length === lanes && s.edit.queue.length === 1, `3本目のあと: 処理中 ${busyLanes(s)} / 列 ${s.edit.queue.length}`);
  const fresh = busyLanes(s).filter((id) => !(id in s0.edit.lanes) || s.edit.lanes[id].startedAt !== s0.edit.lanes[id].startedAt);
  need(fresh.length === 1 && Number(fresh[0].split("-")[1]) <= lanes, `新しく入った枠: ${fresh}`);
  need(s.edit.lanes[fresh[0]].startedAt === ends[2], "列の先頭が、前の1本の終わった時刻に始まらない");
  p.clock.t = ends[2] + 30 * DAY;
  const t = await p.nxt.post({type: "edit.take"});
  need(t.ok && t.got.edit.taken.n === 6, `受け取れた数: ${t.got?.edit?.taken?.n}（6本）`);
  return true;
});

add("CH-7 持ち越した調理は、次の章の島のコンロの台数を超えた番号でも終えられる。新しく始めるのは、調理中の数が台数より少なくなってから（V-G04-4）", async (env) => {
  const p = await switched(env);
  const rec = env.nxt.ck.starterRecipe().id;
  const stoves = env.K["K-70"].byTier[0];
  need(stoves === 1, `見本の前提が違う（はじめのコンロ ${stoves} 台）`);
  const s0 = await p.nxt.post({type: "cook.start", stove: 1, recipe: rec});
  need(s0.ok === false && s0.why === "stove", `調理中3つで新しく始められた: ${JSON.stringify(s0).slice(0, 120)}`);
  p.clock.t += MIN;
  /* 台数（1台）の外の番号を、大きい順に終える。調理中が台数より少なくなるまでは新しく始められない */
  /* 逃しは、合図を出して、出ているあいだを見ていて過ぎたときだけ（V-X08-4） */
  const pass = async (stove) => {
    const sh = await p.nxt.post({type: "cook.show", stove, i: 0});
    need(sh.ok, `コンロ${stove}の合図を出せない（${sh.why}）`);
    p.clock.t += 5000;
    return p.nxt.post({type: "cook.step", stove, i: 0, t: null});
  };
  for (const [no, left] of [[4, ["2", "3"]], [3, ["2"]]]) {
    const miss = await pass(no);
    need(miss.ok, `コンロ${no}の合図を逃せない（${miss.why}）`);
    const end = await p.nxt.post({type: "cook.end", stove: no});
    need(end.ok && end.got?.cooked?.stove === no, `コンロ${no}（台数の外）を終えられない（${end.why}）`);
    need(same(busyStoves(p.doc(DOC)), left), `調理中: ${busyStoves(p.doc(DOC))}`);
  }
  const s9 = await p.nxt.post({type: "cook.start", stove: 1, recipe: rec});
  need(s9.ok === false && s9.why === "stove", `調理中1つ・台数1台で新しく始められた: ${JSON.stringify(s9).slice(0, 120)}`);
  need((await pass(2)).ok && (await p.nxt.post({type: "cook.end", stove: 2})).ok,
    "コンロ2（台数の外）を終えられない");
  const s1 = await p.nxt.post({type: "cook.start", stove: 1, recipe: rec});
  need(s1.ok, `調理中0で始められない（${s1.why}）`);
  return true;
});

/* ---------------- V-G04-3: 都市と図鑑 ---------------- */

add("CH-8 前の章の都市は、章が進んでも開いたまま残り、旅に出られる。受け取ると、前の章の図鑑（都市・その土地の食材）が次の章でも埋まる（V-G04-3）", async (env) => {
  const p = await switched(env);
  const open = p.nxtMe.travel.cities.filter((c) => c.open).map((c) => c.id);
  const was = p.balMe.travel.cities.filter((c) => c.open).map((c) => c.id);
  need(was.length >= 2 && same(open, was), `開いている都市が変わった: ${was} → ${open}`);
  p.clock.t = lastBack(p.doc(DOC)) + MIN;
  for (const slot of ["trip-1", "trip-2", "trip-3"]) {
    need((await p.nxt.post({type: "trip.take", slot})).ok, `${slot} を受け取れない`);
  }
  const city = was.find((c) => c !== "tirana");
  need(!(p.doc(DOC).dex?.[`t:${city}`] > 0), `見本の前提が違う（${city} がもう図鑑に在る）`);
  const go = await p.nxt.post({type: "trip.go", city, ride: "walk"});
  need(go.ok, `前の章の都市（${city}）へ出られない（${go.why}）`);
  p.clock.t = lastBack(p.doc(DOC)) + MIN;
  const take = await p.nxt.post({type: "trip.take", slot: "trip-1"});
  need(take.ok && take.got.trip.firstCity, `受け取れない・初めての都市にならない（${take.why}）`);
  need(p.doc(DOC).dex?.[`t:${city}`] > 0, "前の章の都市が図鑑に載らない");
  return true;
});

/* ---------------- V-G04-4・V-G04-5: 前の章の島を訪ねる ---------------- */

add("CH-9 前の章の島を訪ねると、その島の店（飲食店街）で外食し、その島の名所を撮れる（次の章の島には出さない）。訪ねているあいだの数えはその島に入り、施設の枠はいまの章の島のまま。戻れば次の章の島（V-G04-4・V-G04-5・表8-10）", async (env) => {
  const p = await switched(env);
  need(same(p.nxtMe.region, {chapter: NEXT, here: NEXT, past: [BAL]}), `region: ${JSON.stringify(p.nxtMe.region)}`);
  need(!(p.nxtMe.gourmet?.streets ?? []).length, "次の島に前の章の飲食店街が出る");
  const e0 = await p.nxt.post({type: "gourmet.enter", street: "s1", seat: 0});
  need(e0.ok === false, "次の島で前の章の店に入れた");
  const ph0 = await p.nxt.post({type: "photo.start"});
  need(ph0.ok === false, "次の島で前の章の名所を撮れた");
  /* 旅を全部受け取って、次の島の数えに入るのを見る */
  p.clock.t = lastBack(p.doc(DOC)) + MIN;
  const home0 = p.shardSum(NEXT, "trip");
  const bal0 = p.shardSum(BAL, "trip");
  need((await p.nxt.post({type: "trip.take", slot: "trip-1"})).ok, "受け取れない");
  need(p.shardSum(NEXT, "trip") === home0 + 1 && p.shardSum(BAL, "trip") === bal0, "次の島で受け取った数えが次の島に入らない");
  /* 訪ねる */
  const go = await p.nxt.post({type: "region.go", island: BAL});
  need(go.ok && same(go.me.region, {chapter: NEXT, here: BAL, past: [BAL]}), `訪ねられない: ${JSON.stringify(go).slice(0, 160)}`);
  need(p.doc(DOC).away === BAL, "訪ねた島を書類に書かない");
  need((go.me.gourmet?.streets ?? []).length > 0, "訪ねた答えに前の章の飲食店街が無い");
  need((await p.nxt.post({type: "trip.take", slot: "trip-2"})).ok, "訪ねて受け取れない");
  need(p.shardSum(BAL, "trip") === bal0 + 1 && p.shardSum(NEXT, "trip") === home0 + 1, "訪ねているあいだの数えが訪ねた島に入らない");
  need((await p.nxt.post({type: "trip.take", slot: "trip-3"})).ok, "訪ねて受け取れない");
  const g1 = await p.nxt.post({type: "trip.go", city: "tirana", ride: "walk"});
  need(g1.ok, `訪ねて旅に出られない（${g1.why}）`);
  const g2 = await p.nxt.post({type: "trip.go", city: "tirana", ride: "walk"});
  need(g2.ok === false && g2.why === "full", "訪ねた島の旅枠（3）で出せた。施設はいまの章の島（1）のはず");
  const st = go.me.gourmet.streets[0];
  /* 訪ねた島の時刻表で、レシピのある店が開くまで待つ（前の章の島の店は、前の章の島の種で現れる） */
  const at = nextEat(env.nxt.go, p.doc(DOC), {island: BAL, eats: p.f.docs.get(TRIAL_ISLAND(BAL)).v.eats}, p.clock.t, (x) => x.street === st.id);
  p.clock.t = at.now;
  const e1 = await p.nxt.post(at.body);
  need(e1.ok, `前の章の店に入れない（${e1.why}）`);
  const ph1 = await p.nxt.post({type: "photo.start"});
  need(ph1.ok, `前の章の名所を撮れない（${ph1.why}）`);
  /* 戻る */
  const back = await p.nxt.post({type: "region.go", island: NEXT});
  need(back.ok && back.me.region.here === NEXT, "戻れない");
  need(p.doc(DOC).away === undefined, "戻っても訪ねた島が残る");
  need(!(back.me.gourmet?.streets ?? []).length, "戻っても前の章の飲食店街が出る");
  return true;
});

add("CH-13 行き先は、いまの章の島と、それより前の章の島だけ。まだ来ていない島・並びに無い島には行けず、何も書かない。形の違う行き先は断る（V-G04-5・表8-10）", async (env) => {
  const p = await switched(env);
  const pre = await p.bal.post({type: "region.go", island: NEXT});
  need(pre.ok === false && pre.why === "closed", `切り替えの前に次の島へ行けた: ${JSON.stringify(pre).slice(0, 120)}`);
  const before0 = JSON.stringify(p.doc(DOC));
  for (const island of ["india", "nordic"]) {
    const r = await p.nxt.post({type: "region.go", island});
    need(r.ok === false && r.why === "closed", `${island} へ行けた: ${JSON.stringify(r).slice(0, 120)}`);
  }
  const bad = await p.nxt.post({type: "region.go", island: "Balkans!"});
  need(bad.status === 400, `形の違う行き先を断らない（${bad.status}）`);
  const after = p.doc(DOC);
  need(after.away === undefined, "行けない島を書類に書いた");
  const strip = (s) => JSON.stringify({...JSON.parse(s), rev: 0, updatedAt: 0, ops: []});
  need(strip(before0) === strip(JSON.stringify(after)), "断った行き先で書類が変わった");
  return true;
});

add("CH-10 章の切り替えと、前の章の島を訪ねて戻るあいだに、資産（コイン・持ち物・図鑑と最高品質・珍品・ペット・島民レベルと趣味の経験値・レシピ・着せ替え）を取り上げない・下げない（V-G04-5・V-G04-1）", async (env) => {
  const p = await switched(env);
  const a0 = assets(p.balDoc);
  const a1 = assets(p.doc(DOC));
  const d1 = lowered(a0, a1);
  need(!d1.length, `切り替えで下がった: ${d1}`);
  need(same(a0, a1), "切り替えた瞬間に資産が変わった");
  for (const island of [BAL, NEXT, BAL, NEXT]) {
    p.clock.t += MIN;
    const r = await p.nxt.post({type: "region.go", island});
    need(r.ok, `${island} へ移れない`);
    const d = lowered(a1, assets(p.doc(DOC)));
    need(!d.length, `${island} へ移って下がった: ${d}`);
  }
  need(same(a1, assets(p.doc(DOC))), "島を移っただけで資産が変わった");
  return true;
});

/* ---------------- V-G04-6: 鍵の切り離し ---------------- */

add("CH-11 人ごとの書類とジュエルの台帳を引く鍵は章の島から切り離してある: 次の章でも同じ書類と台帳の道。いまの版の投げ銭の返金・一部の返金・ジュエルを付ける口、着せ替えの口、いまのくらしの置き場も、章の島（GAME_ISLAND）でなく台帳の接頭辞で引く（V-G04-6・VM-1・VM-2）", async (env) => {
  for (const route of ["trial", "live"]) {
    need(env.nxt.sv.pathOf(route, ME) === env.bal.sv.pathOf(route, ME), `${route} の書類の道が章で変わる`);
    need(env.nxt.sv.sidePath(route, "jewels", ME) === env.bal.sv.sidePath(route, "jewels", ME), `${route} の台帳の道が章で変わる`);
  }
  need(env.nxt.sv.pathOf("live", ME) === `gamePlayers/${BAL}_${ME}`, "本番の書類の道が gamePlayers/balkans_{uid} でない");
  const sites = [
    ["tip", /readBook\)\(tx, db, ([\w.]+), String\(md\.uid\)/],
    ["tip", /revokeTipGrant\)\(db, ([\w.]+), uid,/],
    ["tip", /cutTipGrant\)\(db, ([\w.]+), uid,/],
    ["wardrobe", /PLAYERS\.doc\(`\$\{([\w.]+)\}_\$\{uid\}`\)/],
    ["game/store", /playerId\)\(([\w.]+), uid\)/],
    ["game/store", /starterLife\)\(([\w.]+), uid,/],
    ["game/store", /readBook\)\(tx, db, ([\w.]+), uid, now\)/],
  ];
  for (const [rel, re] of sites) {
    const m = re.exec(env.textOf(rel));
    need(m, `${rel} で鍵を引くところが見つからない: ${re}`);
    need(/\.LEDGER_PREFIX$/.test(m[1]), `${rel} が ${m[1]} で鍵を引く（台帳の接頭辞でない）`);
  }
  const ledger = env.textOf("game/ledger");
  need(!/GAME_ISLAND/.test(ledger), "台帳（ledger）が章の島を読む");
  return true;
});

/* ---------------- 市場: 自分の出品は章をまたぐ ---------------- */

add("CH-12 市場の自分の出品は、どの章の島で出したものも、次の章で一覧に出て、取り下げて品を戻せる。売り台は、いま居る島の出品だけ（次の章の島には前の章の島の出品を出さず、前の章の島を訪ねればその島の売り台）（V-G04-4・V-G04-5・表8-10）", async (env) => {
  const p = await before(env);
  const key = Object.keys(p.doc(DOC).bag).find((k) => /^m:/.test(k));
  need(key, "見本の前提が違う（食材を持っていない）");
  const s0 = p.doc(DOC);
  need((await p.balA.me())?.ok, "ほかの人が始められない");
  p.poke(`gameTrial/${BAL}_${UID.a}`, (s) => {
    s.bag[key] = (Number(s.bag[key]) || 0) + 1;
  });
  const la = await p.balA.post({type: "market.list", key, lot: 1, step: 0});
  need(la.ok, `ほかの人が出品できない（${la.why}）`);
  const l = await p.bal.post({type: "market.list", key, lot: 1, step: 0});
  need(l.ok, `出品できない（${l.why}）`);
  const id = l.got.market.id;
  const onBoard = (me) => (me.market?.board ?? []).some((x) => x.key === key);
  need(onBoard(l.me), "見本の前提が違う（バルカンの売り台に、ほかの人の出品が無い）");
  const m = await p.nxt.me();
  need(m?.ok, "次の章で読めない");
  need((m.me.market?.mine ?? []).some((x) => x.id === id), "前の章の島で出した出品が、次の章の一覧に出ない");
  need(!onBoard(m.me), "前の章の島の出品が、次の章の島の売り台に出る");
  const go = await p.nxt.post({type: "region.go", island: BAL});
  need(go.ok && onBoard(go.me), "前の章の島を訪ねても、その島の売り台が出ない");
  need((await p.nxt.post({type: "region.go", island: NEXT})).ok, "戻れない");
  const c = await p.nxt.post({type: "market.cancel", id});
  need(c.ok, `前の章の島で出した出品を取り下げられない（${c.why}）`);
  need((Number(p.doc(DOC).bag[key]) || 0) === (Number(s0.bag[key]) || 0), "取り下げても品が戻らない");
  return true;
});

/* ================================================================ 対照 */

/**
 * 細工1本（`game` の一式に当てる）。
 * @param {string} rel 名前
 * @param {string} from 外す字
 * @param {string} to 入れる字
 * @return {object} 細工
 */
const G = (rel, from, to) => ({game: {[rel]: [[from, to]]}});

const breaks = {
  "ch-prod": {why: "本番の章の設定を、次の島にする",
    patches: {prod: {"game/rules.gen": [[ISLAND_TEXT, `exports.GAME_ISLAND = "${NEXT}";`]]}},
    red: ["CH-1"]},
  "ch-from": {why: "章の島の並びの始まりの日を、chapters.ts とずらす",
    patches: {prod: {"game/v4/chapter": [["{ id: \"balkans\", from: \"2026-09-28\" }", "{ id: \"balkans\", from: \"2026-09-29\" }"]]}},
    red: ["CH-2"]},
  "ch-plots": {why: "島ごとでなく、全部の予定地から次の名所を置く",
    patches: G("game/v4/coop", "return island === undefined ? (0, rules_gen_1.plotOrder)() :", "return true ? (0, rules_gen_1.plotOrder)() :"),
    red: ["CH-3"]},
  "ch-carry": {why: "章が移ったら、持ち越した旅を次の島で出し直す（帰りを1時間のばす）",
    patches: G("game/v4/engine", "        s = clone(raw);", "        s = clone(raw);\n" +
      "        if (c.world.island !== \"balkans\") for (const [k, t] of Object.entries(s.trips || {})) " +
      "if (k === \"trip-3\" && !t.again) { t.endsAt += 3600000; t.again = 1; }"),
    red: ["CH-4"]},
  "ch-slot": {why: "旅を新しく出すとき、出ている旅の数を見ず、空いた番号だけを見る",
    patches: G("game/v4/travel", "    if (out >= slots)\n        return null;", ""),
    red: ["CH-5"]},
  "ch-lane": {why: "編集の1本が終わったら、処理中の数を見ずに列の先頭を入れる",
    patches: G("game/v4/studio", "    if (busyLanes(e).length >= lanes)\n        return;\n    let to", "    let to"),
    red: ["CH-6"]},
  "ch-stove": {why: "調理を新しく始めるとき、調理中の数を見ない",
    patches: G("game/v4/parts/cook", "busy >= (0, cook_1.stovesOpen)(c.world)", "false"),
    red: ["CH-7"]},
  "ch-dex": {why: "章が移ったら、前の章の都市を図鑑に載せない",
    patches: G("game/v4/travel", "if (!t.old && city) {", "if (!t.old && city && require(\"./chapter\").CHAPTER4 === \"balkans\") {"),
    red: ["CH-8"]},
  "ch-visit": {why: "訪ねているあいだの施設の枠を、訪ねた島のものにする",
    patches: G("game/v4/serve", "return Object.assign(Object.assign({}, there), { tripSlots: home.tripSlots, editLanes: home.editLanes, stoveTier: home.stoveTier });",
      "return there;"),
    red: ["CH-9"]},
  "ch-anywhere": {why: "並びに無い島・まだ来ていない島へも行ける",
    patches: G("game/v4/parts/region", "if (!(0, chapter_1.pastIslands4)().includes(b.island))", "if (false)"),
    red: ["CH-13"]},
  "ch-asset": {why: "章が移ったら、コインを0にする",
    patches: G("game/v4/engine", "        s = clone(raw);", "        s = clone(raw);\n        if (c.world.island !== \"balkans\") s.coins = 0;"),
    red: ["CH-10"]},
  "ch-key": {why: "投げ銭の返金で、ジュエルの台帳を章の島で引く",
    patches: {text: {tip: [["revokeTipGrant)(db, shape_1.LEDGER_PREFIX, uid,", "revokeTipGrant)(db, rules_gen_1.GAME_ISLAND, uid,"]]}},
    red: ["CH-11"]},
  "ch-own": {why: "自分の出品も、いまの章の島のものだけにする",
    patches: G("game/v4/market", "function ownListings4(rows) {", "function ownListings4(rows) {\n    return listingsOf4(rows, require(\"./chapter\").CHAPTER4);"),
    red: ["CH-12"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`CH-1` など）で書き、ここで確かめの名前に直す */
const legName = (leg) => {
  const c = checks.find((x) => x.name.startsWith(`${leg} `));
  if (!c) blind(`対照の狙いの足が無い: ${leg}`);
  return c.name;
};
for (const b of Object.values(breaks)) b.red = b.red.map(legName);
/* どの足にも、赤くする対照が1本ある */
for (const c of checks) {
  if (!Object.values(breaks).some((b) => b.red.includes(c.name))) blind(`対照の無い足: ${c.name}`);
}

await runAll({
  title: "島のくらし Ver.4 の章の切り替え（#664・表8-10・表8-11）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
