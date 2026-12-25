/**
 * **名所4軒の同時進行（決定の記録 0126）が、止まらず・減らず・仕様の表どおりに進むか**
 * （`docs/island-game-v4.md` 20章 V-F01-4〜V-F01-6・表20-1、数値の仕様 K-85）。
 *
 *     node functions/selftest/game_v4_quest_selftest.mjs
 *     BREAK=qs-seen node functions/selftest/game_v4_quest_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 見るのは「全部の組み合わせ」（1つの筋書きだけを通すと、ほかの状態で止まる・減る形に気づけない）:
 * 効き方は 名所の全部 × 遊びの全部、止まらないかは 何も持たない島の遊び方ごと、切り替えは
 * 建ち済みの数の全部 × 建設中の進み × 人数と、前の版・新しい版が交じるでたらめな並び。
 * 点の合計と前の版のまとめは、この見張りが別に組む（受け口の関数の答えを写さない）。
 *
 * 足の名前の頭は QA（依頼書の番号）。どの足にも、守りを1本外すと赤くなる対照（`BREAK=`）がある。
 */

import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {join} from "node:path";
import {FUNCTIONS, LIB, REPO, blind, build, loadAll, runAll} from "./game_harness.mjs";
import {must as whole, readArray} from "../../tools/sprites/tsread.mjs";

build();
const need = createRequire(import.meta.url);

/* ================================================================ 読み込み */

/** 美食家の在庫は大きいので、どの細工でも同じ1つを使う */
const STOCK = "game/v4/quiz.gen";
const quiz = need(join(LIB, `${STOCK}.js`));
const NAMES = ["game/rules.gen", "game/v4/k.gen", "game/v4/catalog", "game/v4/chapter", "game/v4/content4",
  "game/v4/cook", "game/v4/coop", "game/v4/did", "game/v4/gather"];
const cache = new Map();
/**
 * 細工を当てた一式（同じ細工なら控えを返す）。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (!cache.has(key)) {
    const [rules, k, cat, ch, c4, ck, co, did, gather] =
      loadAll(NAMES, {holder: {}, patches, stubs: {[STOCK]: quiz}});
    cache.set(key, {patches, rules, K: k.K, cat, ch, c4, ck, co, did, gather});
  }
  return cache.get(key);
}

/* ================================================================ 見本 */

const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const H = 3_600_000;
const DAY = 24 * H;
const ISL = "balkans";
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (v) => structuredClone(v);

/** 落とす */
function must(ok, why) {
  if (!ok) throw new Error(why);
}

/** 決まった並びの乱数 */
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a * 1103515245 + 12345) % 2147483648;
    return a / 2147483648;
  };
}

/** 数え札に数える6種（島の `counts`）と、種類ごとの対象の頭 */
const COUNTED = ["cook", "trip", "dine", "shot", "gather", "edit"];
/** 1回の点（表20-1 の下の決まり。採集とペットの世話だけ小さい） */
const POINT = {cook: 5, trip: 5, dine: 5, shot: 5, edit: 5, gather: 1, pet: 1};
const LIKE = 5;

/**
 * 遊びの全部（種類 × 対象）。図鑑の一覧から組む。
 * @param {object} env 一式
 * @return {Array<{kind: string, on: string}>} 遊び
 */
function allDeeds(env) {
  const dishes = env.ck.RECIPES4.map((r) => `d:${r.id}`);
  const eats = quiz.QUIZ_DISHES4.map((d) => `o:${d.id}`);
  const marks = env.rules.plotOrder().map((p) => `l:${p.id}`);
  const row = (kind, list) => list.map((on) => ({kind, on}));
  return [...row("gather", gatherFoods(env).map((f) => `m:${f}`)), ...row("trip", env.c4.CITIES4.map((c) => `t:${c.id}`)),
    ...row("cook", dishes), ...row("dine", eats), ...row("shot", marks), ...row("edit", [...eats, ...marks]),
    ...["pet", "feed", "bath", "play", "trick", "walk"].map((c) => ({kind: "pet", on: "p:kuro", care: c}))];
}

/**
 * その名所に効くか（この見張りが、名所の表と並びから別に組む）。
 * @param {object} env 一式
 * @param {string} id 名所
 * @param {{kind: string, on: string | null}} d 遊び
 * @return {boolean} 効くか
 */
function hot(env, id, d) {
  if (d.on === null) return false;
  const order = env.rules.plotOrder().map((p) => p.id);
  const at = order.indexOf(id);
  const q = env.rules.PLOTS.find((p) => p.id === id).likes;
  const [head, name] = [d.on.slice(0, 2), d.on.slice(2)];
  if (head === "l:") return at > 0 && name === order[Math.max(0, at - 4)];
  const list = {"m:": q.food, "t:": q.city, "d:": q.dish, "o:": q.eat}[head];
  return !!list && list.includes(name);
}
const points = (env, id, d) => POINT[d.kind] * (hot(env, id, d) ? LIKE : 1);

/* ---------------------------------------------------------- 島 */

/** 空の数え札10枚 */
const newShards = () => Array.from({length: 10}, () => ({v: 4, counts: {}, plays: {}, active: {}}));

/**
 * 遊び1回を数え札に足す。
 * @param {object} shard 数え札
 * @param {object} d 遊び
 * @param {string} uid 本人
 * @param {number} now いま
 * @param {boolean} fresh 新しい版が書くか（前の版は `plays` を書かない）
 */
function tally(shard, d, uid, now, fresh = true) {
  if (d.kind !== "pet") shard.counts[d.kind] = (shard.counts[d.kind] ?? 0) + 1;
  shard.active[uid] = now;
  if (!fresh || d.on === null) return;
  const key = `${d.kind}:${d.on}`;
  shard.plays[key] = (shard.plays[key] ?? 0) + 1;
}

/**
 * 新しい版のまとめ（`serve.ts` の `islandNow4` と同じ書き方）。
 * @param {object} env 一式
 * @param {object | null} raw 島の書類
 * @param {object[]} shards 数え札
 * @param {number} now いま
 * @return {object} 次の島の書類
 */
function roll(env, raw, shards, now) {
  const next = env.co.step4(env.co.bookOf4(raw), env.co.sumShards4(shards, now), now, ISL);
  return clone({...(raw ?? {}), island: ISL, ...env.co.bookData4(next), rolledAt: now, v: 4});
}

/**
 * **前の版のまとめ**（この見張りが、切り替えの前の決まりから別に組む）。名所は1軒ずつ、数えの重みつきの
 * 差を K-60 の量と比べる。施設は両方の版で同じなので、いまの答えを使う。前の版は `works`・`seen` を
 * 知らず、読んだ書類の欄をそのまま残す。
 * @param {object} env 一式
 * @param {object | null} raw 島の書類
 * @param {object[]} shards 数え札
 * @param {number} now いま
 * @return {object} 次の島の書類
 */
function oldRoll(env, raw, shards, now) {
  const prev = env.co.bookOf4(raw);
  const sum = env.co.sumShards4(shards, now);
  /* 前の版は、人が減っても量を軽くしない（軽くしたときの人数の控えを0にすると、いまの版も軽くしない） */
  const held = Object.fromEntries(Object.keys(prev.people).map((id) => [id, 0]));
  const fac = env.co.step4({...prev, works: {}, seen: null, crowd: held}, sum, now, ISL);
  const marks = new Set(env.rules.PLOTS.map((p) => p.id));
  const pick = (a, b) => ({...Object.fromEntries(Object.entries(a).filter(([id]) => !marks.has(id))),
    ...Object.fromEntries(Object.entries(b).filter(([id]) => marks.has(id)))});
  const out = {counts: sum.counts, open: pick(fac.open, prev.open), base: pick(fac.base, prev.base),
    people: pick(fac.people, prev.people), first: fac.first};
  if (out.first !== null) {
    const fresh = prev.first === null;
    const who = Math.max(1, sum.active);
    const order = env.ch.islandPlots4(ISL).map((p) => p.id);
    let carry = 0;
    for (let guard = 0; guard < 99; guard++) {
      const on = order.filter((id) => out.base[id] && out.open[id] === undefined);
      const done = on.filter((id) => {
        const p = env.cat.landmark4(id);
        const have = env.cat.progress4(p, out.counts, out.base[id]);
        const goal = env.cat.goal4(p, out.people[id] ?? who);
        if (have < goal) return false;
        out.open[id] = now;
        carry = have - goal;
        return true;
      });
      if (on.length > done.length) break;
      const next = order.find((id) => out.open[id] === undefined && !out.base[id]);
      if (!next) break;
      out.base[next] = Object.fromEntries(COUNTED.map((k) => [k, fresh ? 0 : out.counts[k]]));
      out.base[next].cook -= carry;
      out.people[next] = who;
      carry = 0;
    }
  }
  return clone({...(raw ?? {}), island: ISL, ...out, rolledAt: now, v: 4});
}

/** 画面の名所の割合（新しい版の板） */
function newRatios(env, raw) {
  const v = env.co.coopView4(env.co.bookOf4(raw), {landmarks: 0, tripSlots: 1, stoves: 1, lanes: 2}, ISL);
  return Object.fromEntries(v.plots.map((p) => [p.id, p.have / p.need]));
}
/** 画面の名所の割合（前の版の板の式） */
function oldRatios(env, raw) {
  const b = env.co.bookOf4(raw);
  const out = {};
  for (const p of env.ch.islandPlots4(ISL)) {
    if (b.open[p.id] !== undefined || !b.base[p.id]) continue;
    const g = env.cat.landmark4(p.id);
    out[p.id] = Math.min(1, env.cat.progress4(g, b.counts, b.base[p.id]) / env.cat.goal4(g, b.people[p.id] ?? 1));
  }
  return out;
}

/**
 * 書類の、減ってはいけないものを前と後で比べる。
 * @param {object} a 前の書類
 * @param {object} b 後の書類
 * @param {object} ra 前の割合
 * @param {object} rb 後の割合
 * @param {number} slack 割合の端数（点の1未満。板は整数に切り捨てる）
 * @return {string | null} 減ったもの
 */
function lost(a, b, ra, rb, slack = 0) {
  for (const [id, t] of Object.entries(a?.open ?? {})) {
    if (b.open[id] !== t) return `開いた ${id} が消えたか、時刻が動いた`;
  }
  for (const [id, r] of Object.entries(ra)) {
    if (b.open[id] !== undefined) continue;
    if (rb[id] === undefined) return `建設中の ${id} が消えた`;
    if (rb[id] < r - slack - 1e-9) return `${id} の割合が ${r} から ${rb[id]} に減った`;
  }
  for (const k of COUNTED) {
    if ((b.counts?.[k] ?? 0) < (a?.counts?.[k] ?? 0)) return `数え ${k} が減った`;
  }
  return null;
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

add("QA-5 どの名所にも、どの遊びでも1点以上が入り、効く遊びは K-85 の倍率で入る（名所の全部 × 遊びの種類と対象の全部。対象の無い数えも1倍で入る。V-F01-4・V-F01-5）", (env) => {
  const deeds = allDeeds(env);
  must(deeds.length > 100, `遊びの見本が ${deeds.length} 件しか無い`);
  const kinds = new Set(deeds.map((d) => d.kind));
  must(same([...kinds].sort(), Object.keys(env.did.DEED4).sort()), `遊びの種類が ${[...kinds]}`);
  for (const p of env.rules.plotOrder()) {
    for (const d of [...deeds, ...Object.keys(POINT).map((kind) => ({kind, on: null}))]) {
      const got = env.cat.gain4(p.id, d);
      must(Number.isInteger(got) && got >= 1, `${p.id} に ${d.kind}:${d.on} で ${got} 点`);
      must(got === points(env, p.id, d), `${p.id} に ${d.kind}:${d.on} で ${got} 点（${points(env, p.id, d)} のはず）`);
    }
    const q = env.cat.likesOf4(p.id);
    const by = (h) => q.keys.some((k) => k.startsWith(h));
    must(by("m:") && by("t:") && by("d:") && by("o:"), `${p.id} に、効く遊びの無い種類がある`);
  }
  /* 編集は、入れた素材（食べた料理・撮った名所）の側で効く */
  const e = deeds.filter((d) => d.kind === "edit");
  must(e.some((d) => d.on.startsWith("o:") && env.rules.plotOrder().some((p) => env.cat.likes4(p.id, d))) &&
    e.some((d) => d.on.startsWith("l:") && env.rules.plotOrder().some((p) => env.cat.likes4(p.id, d))),
  "編集が、どの名所にも効かない");
  return true;
});

/**
 * 仕様の表20-1（字で読む。無ければ見張れない）。
 * @param {object} env 一式
 * @return {object[]} 行
 */
function specRows(env) {
  const src = readFileSync(join(REPO, "docs/island-game-v4.md"), "utf8");
  const at = src.indexOf("**表20-1");
  if (at < 0) blind("仕様の表20-1 が見つからない");
  const rows = src.slice(at, src.indexOf("表の決まり", at)).split("\n")
    .map((l) => /^\| *(\d+) *\|(.+)\|$/.exec(l)).filter(Boolean).map((m) => m[2].split("|").map((x) => x.trim()));
  if (rows.length < 20) blind(`仕様の表20-1 の行が ${rows.length}`);
  const bare = (x) => x.replace(/^「|」$/g, "");
  const ids = (list, name) => Object.fromEntries(list.map((x) => [bare(name(x)), x.id ?? x]));
  const recipes = whole(readArray(readFileSync(join(REPO, "site/content/recipes.ts"), "utf8"), "RECIPES", {keys: ["slug", "name"]}), "料理")
    .map((r) => ({id: r.slug, name: r.name}));
  const plot = ids(env.rules.PLOTS, (p) => p.name);
  const maps = [ids(env.cat.FOODS4, (f) => env.cat.foodName4(f)), ids(env.c4.CITIES4, (c) => c.name),
    ids(recipes, (r) => r.name), ids(quiz.QUIZ_DISHES4, (d) => d.name)];
  const cell = (s, map) => s.split(/・(?![^「]*」)/).map((x) => {
    if (!map[bare(x)]) throw new Error(`仕様の表20-1 の「${x}」が図鑑に無い`);
    return map[bare(x)];
  });
  return rows.map((c) => ({id: cell(c[0], plot)[0], food: cell(c[1], maps[0]), city: cell(c[2], maps[1]),
    dish: cell(c[3], maps[2]), eat: cell(c[4], maps[3]), shot: c[5] === "なし" ? null : cell(c[5], plot)[0],
    step: Number(c[6])}));
}

add("QA-6 名所の表（`PLOTS` の `likes`）が、仕様の表20-1 と1行ずつ同じで、表の決まり①〜⑥を守る（続く4軒の窓の全部。V-F01-5）", (env) => {
  const spec = specRows(env);
  const order = env.rules.plotOrder().map((p) => p.id);
  must(same(spec.map((r) => r.id), order), "仕様の表20-1 の並びが、名所の並びと違う");
  const step = env.K["K-85"].step;
  spec.forEach((r, i) => {
    const q = env.rules.PLOTS.find((p) => p.id === r.id).likes;
    for (const k of ["food", "city", "dish", "eat"]) {
      must(same([...r[k]].sort(), [...q[k]].sort()), `${r.id} の ${k}: 仕様 ${r[k]}・表 ${q[k]}`);
    }
    must(env.cat.shotLikesOf(r.id) === r.shot, `${r.id} で効く撮影が ${env.cat.shotLikesOf(r.id)}（仕様 ${r.shot}）`);
    must(step[Math.min(i, step.length - 1)] === r.step, `${r.id} の段の量が、仕様 ${r.step} と違う`);
  });
  const EASY = ["flour", "tomato", "honey", "olive"];
  const SELF = ["raisin-walnut-bread", "assassins-pasta", "hottarakashi-bread"];
  const of = (id) => env.rules.PLOTS.find((p) => p.id === id).likes;
  for (const id of order) {
    must(of(id).food.some((f) => EASY.includes(f)), `① ${id} に、島に3つ以上出る食材が無い`);
    must(of(id).dish.some((d) => SELF.includes(d)), `② ${id} に、島の食材だけで作れる料理が無い`);
  }
  for (let i = 0; i + 4 <= order.length; i++) {
    const win = order.slice(i, i + 4).map(of);
    const self = new Set(win.flatMap((q) => q.dish).filter((d) => SELF.includes(d)));
    const easy = new Set(win.flatMap((q) => q.food).filter((f) => EASY.includes(f)));
    const times = {};
    for (const k of win.flatMap((q) => ["food", "city", "dish", "eat"].flatMap((f) => q[f]))) times[k] = (times[k] ?? 0) + 1;
    for (const [k, n] of Object.entries(times)) must(n <= 2, `⑥ ${i + 1}軒目からの4軒のうち${n}軒に、同じ ${k} が効く`);
    must(win.some((q) => q.city.some((c) => ["tirana", "skopje"].includes(c))), `⑥ ${i + 1}軒目からの4軒に、はじめから行ける街が無い`);
    must(self.has(SELF[0]) && self.size >= 2 && easy.size >= 3, `③ ${i + 1}軒目からの4軒で、はじめから効くものが足りない`);
  }
  const used = new Set(order.flatMap((id) => env.cat.likesOf4(id).keys));
  const all = new Set(allDeeds(env).filter((d) => ["cook", "dine", "trip"].includes(d.kind)).map((d) => d.on));
  for (const f of gatherFoods(env)) all.add(`m:${f}`);
  for (const k of all) must(used.has(k), `④ ${k} が、どの名所にも効かない`);
  for (const k of used) must(all.has(k), `⑤ 図鑑に無い ${k} が名所の表にある`);
  return true;
});

/**
 * 島で採れる食材。
 * @param {object} env 一式
 * @return {string[]} 食材
 */
const gatherFoods = (env) => [...new Set(Object.values(env.gather.SPOT_FOODS).flat().map((x) => x.food))];

add("QA-7 レシピも・お店の料理も・撮れる名所も無い島で、遊びが1種類だけでも、名所が全部建つ（採集だけ・旅だけ・ペットの世話だけ・効かない遊びだけ・対象の無い数えだけ。V-F01-4）", (env) => {
  const total = env.ch.islandPlots4(ISL).length;
  must(total >= 23, `名所の並びが ${total} 軒`);
  const lone = {
    "採集だけ": [{kind: "gather", on: "m:spice"}],
    "旅だけ": [{kind: "trip", on: "t:tirana"}],
    "ペットの世話だけ": [{kind: "pet", on: "p:kuro"}],
    "どの名所にも効かない料理だけ": [{kind: "cook", on: "d:selftest-nothing"}],
    "対象の無い数えだけ": [{kind: "cook", on: null}, {kind: "trip", on: null}],
  };
  for (const who of [1, 7, 200]) {
    for (const [name, list] of Object.entries(lone)) {
      const shards = newShards();
      let raw = null;
      let last = 0;
      for (let i = 0; i <= total + 2; i++) {
        const t = T0 + i * H;
        for (let u = 0; u < who; u++) shards[u % 10].active[`u${u}`] = t;
        for (const d of list) tally(shards[0], d, "u0", t);
        /* ペットの世話だけの島も「島が始まった」になるように、はじめの1回だけ採集を足す */
        if (i === 0) tally(shards[0], {kind: "gather", on: "m:spice"}, "u0", t);
        for (const d of list) {
          const big = 4000 * who;
          if (d.kind !== "pet") shards[1].counts[d.kind] = (shards[1].counts[d.kind] ?? 0) + big;
          if (d.on !== null) shards[1].plays[`${d.kind}:${d.on}`] = (shards[1].plays[`${d.kind}:${d.on}`] ?? 0) + big;
        }
        raw = roll(env, raw, shards, t);
        const n = env.ch.islandPlots4(ISL).filter((p) => raw.open[p.id] !== undefined).length;
        must(n >= last, `${who}人・${name}: 建った数が減った`);
        last = n;
      }
      must(last === total, `${who}人・${name}: ${last}/${total} 軒で止まった`);
      must(Object.keys(raw.works).length === 0, `${who}人・${name}: 全部建ったのに、建設中が残る`);
    }
  }
  return true;
});

add("QA-8a 切り替えの1回目のまとめで、建ち済み0軒〜全部 × 建設中の進み 0・1・50・99% × 人数 1・7・200 のどれでも、開いたもの・割合・数えが減らず、建設中が4軒（残りが少なければ残り全部）にそろう。2度流しても同じで、前の版の式で読んでも割合が同じ（V-F01-6）", (env) => {
  const order = env.ch.islandPlots4(ISL).map((p) => p.id);
  for (let built = 0; built <= order.length; built++) {
    for (const part of [0, 0.01, 0.5, 0.99]) {
      for (const who of [1, 7, 200]) {
        const label = `建ち済み${built}・進み${part}・${who}人`;
        const id = order[built];
        const shards = newShards();
        for (let u = 0; u < who; u++) shards[u % 10].active[`u${u}`] = T0;
        shards[3].counts = {cook: 500, trip: 80, dine: 40, shot: 30, gather: 901, edit: 20};
        const counts = {...shards[3].counts};
        const raw = {island: ISL, v: 4, first: T0 - DAY, rolledAt: T0 - H, counts, cooks: {"assassins-pasta": 9},
          open: {"stove-2": 5, ...Object.fromEntries(order.slice(0, built).map((x, i) => [x, 100 + i]))},
          base: {}, people: {}};
        if (id) {
          const g = env.cat.landmark4(id);
          raw.people[id] = who;
          /* 採集の重み 0.2 が混ざった、割り切れない進み */
          raw.base[id] = {...counts, gather: counts.gather - 1,
            cook: counts.cook - part * env.cat.goal4(g, who)};
        }
        const before = oldRatios(env, raw);
        /* まとめる前でも、板に建設中が出る */
        must(!lost(raw, raw, before, newRatios(env, raw), 1 / 500), `${label}: まとめる前の板で、${lost(raw, raw, before, newRatios(env, raw), 1 / 500)}`);
        const next = roll(env, raw, shards, T0);
        const why = lost(raw, next, before, newRatios(env, next));
        must(!why, `${label}: ${why}`);
        must(same(next.cooks, raw.cooks), `${label}: 前の版だけが書いていた欄を消した`);
        const want = Math.min(4, order.filter((x) => next.open[x] === undefined).length);
        must(Object.keys(next.works).length === want, `${label}: 建設中が ${Object.keys(next.works).length} 軒（${want} のはず）`);
        for (const w of Object.values(next.works)) must(Number.isInteger(w.n) && Number.isInteger(w.need) && w.n >= 0 && w.n < w.need, `${label}: 点が整数でない・届いているのに開かない`);
        must(same(roll(env, next, shards, T0), next), `${label}: 同じ数え札で2度まとめると変わる`);
        const back = lost(next, next, newRatios(env, next), oldRatios(env, next), 1e-6);
        must(!back, `${label}: 前の版の式で読むと、${back}`);
      }
    }
  }
  return true;
});

add("QA-8b 前の版と新しい版が交じり、いったん前の版へ戻しても、開いたもの・割合・数えが1度も減らず、新しい版だけのあいだは、増えた点が遊びの点の合計とぴったり同じ（置いた量は、人が減って軽くなるときのほか動かない。でたらめな並び 60本 × 70回。V-F01-6）", (env) => {
  const deeds = allDeeds(env);
  const order = env.ch.islandPlots4(ISL).map((p) => p.id);
  const tolerance = 1e-6;
  let checked = 0;
  for (let run = 0; run < 60; run++) {
    const R = dice(run * 7919 + 11);
    const pick = (a) => a[Math.floor(R() * a.length)];
    const who = 1 + Math.floor(R() * 12);
    const shards = newShards();
    const start = Math.floor(R() * 40);
    const back = R() < 0.5 ? start + 8 + Math.floor(R() * 12) : Infinity;
    const again = back + 6;
    let raw = null;
    let ratios = {};
    let lastNew = false;
    let now = T0;
    for (let r = 0; r < 70; r++) {
      const mixed = r >= start && r < start + 3;
      const isNew = () => mixed ? R() < 0.5 : r >= start && (r < back || r >= again);
      const was = clone(shards);
      now += 3 * H;
      for (let i = Math.floor(R() * 25 * who); i >= 0; i--) {
        const d = R() < 0.05 ? {kind: "trip", on: null} : pick(deeds);
        tally(pick(shards), d, `u${Math.floor(R() * who)}`, now, isNew());
      }
      const useNew = isNew();
      const next = (useNew ? roll : oldRoll)(env, raw, shards, now);
      const after = (useNew ? newRatios : oldRatios)(env, next);
      const why = lost(raw, next, ratios, after, tolerance);
      must(!why, `${run}本目 ${r}回目（${useNew ? "新しい版" : "前の版"}）: ${why}`);
      if (useNew) {
        const want = Math.min(4, order.filter((x) => next.open[x] === undefined).length);
        must(Object.keys(next.works).length === want, `${run}本目 ${r}回目: 建設中が ${Object.keys(next.works).length} 軒`);
        must(same(roll(env, next, shards, now), next), `${run}本目 ${r}回目: 2度まとめると変わる`);
      }
      if (useNew && lastNew && raw) {
        const gained = grown(was, shards);
        const fewer = active(shards, now) < Math.max(...Object.values(raw.crowd));
        for (const [id, w] of Object.entries(raw.works)) {
          const nw = next.works[id];
          if (!nw) continue;
          /* 量が動くのは、直近7日に遊んだ人が減ったときに軽くなるだけ */
          must(nw.need === w.need || (fewer && nw.need < w.need), `${id} の量が ${w.need} から ${nw.need} に動いた`);
          const add = gained.reduce((a, [d, n]) => a + n * points(env, id, d), 0);
          must(nw.n - w.n === add, `${run}本目 ${r}回目 ${id}: 点が ${nw.n - w.n} 増えた（遊びの点の合計は ${add}）`);
          checked += 1;
        }
      }
      raw = next;
      ratios = after;
      /* 前の版の札が書いた遊びも、新しい版は対象なしで数える。直前が前の版なら、合計は比べない */
      lastNew = useNew;
      if (raw.works && useNew) ratios = Object.fromEntries(Object.entries(raw.works).map(([id, w]) => [id, w.n / w.need]));
    }
  }
  must(checked > 1000, `点の合計を比べたのが ${checked} 回だけ（見張りが壊れている）`);
  return true;
});

/** 直近7日に遊んだ人数 */
const active = (shards, now) => new Set(shards.flatMap((s) => Object.entries(s.active).filter(([, t]) => t >= now - 7 * DAY).map(([u]) => u))).size;

add("QA-8c 人が減った島: 建設中の名所も施設も、残りだけがいまの人数の比で軽くなる（20→3・7→2・200→1・7→7・3→20人 × 建ち済み0軒〜全部 × 進み 0・50・99%）。割合は減らず、増えても重くならず、減って戻ってまた減っても二度は軽くならない。前の版の式で読んでも割合が同じ（V-F01-4）", (env) => {
  const order = env.ch.islandPlots4(ISL).map((p) => p.id);
  const crowd = (n, now) => {
    const shards = newShards();
    for (let u = 0; u < n; u++) shards[u % 10].active[`u${u}`] = now;
    shards[3].counts = {cook: 500, trip: 80, dine: 40, shot: 30, gather: 901, edit: 20};
    return shards;
  };
  /* 施設の残り（前の版の式と同じ、K-60 の基準 × 人数） */
  const rest = (raw) => {
    const b = env.co.bookOf4(raw);
    return Object.fromEntries(env.cat.projects4().filter((p) => p.kind !== "landmark" && b.base[p.id] && b.open[p.id] === undefined)
      .map((p) => [p.id, {n: env.cat.progress4(p, b.counts, b.base[p.id]), need: env.cat.goal4(p, b.people[p.id])}]));
  };
  let eased = 0;
  for (let built = 0; built <= order.length; built++) {
    for (const [from, to] of [[20, 3], [7, 2], [200, 1], [7, 7], [3, 20]]) {
      for (const part of [0, 0.5, 0.99]) {
        const label = `建ち済み${built}・${from}→${to}人・進み${part}`;
        const counts = crowd(1, T0)[3].counts;
        const raw = {island: ISL, v: 4, first: T0 - DAY, counts, open: Object.fromEntries(order.slice(0, built).map((x, i) => [x, 100 + i])), base: {}, people: {}};
        const add = (p) => {
          raw.people[p.id] = from;
          const kind = {tripSlot: "trip", stove: "cook", editSlot: "edit"}[p.kind] ?? "cook";
          raw.base[p.id] = {...counts, [kind]: counts[kind] - part * env.cat.goal4(p, from)};
        };
        if (order[built]) add(env.cat.landmark4(order[built]));
        for (const kind of env.co.FACILITY_KINDS4) add(env.cat.projects4().filter((p) => p.kind === kind).sort((a, b) => a.tier - b.tier)[0]);
        const a = roll(env, raw, crowd(from, T0), T0);
        const b = roll(env, a, crowd(to, T0 + H), T0 + H);
        const why = lost(a, b, newRatios(env, a), newRatios(env, b));
        must(!why, `${label}: ${why}`);
        const rows = [[a.works, b.works], [rest(a), rest(b)]];
        for (const [x, y] of rows) {
          for (const [id, w] of Object.entries(x)) {
            const now = y[id];
            if (!now) continue;
            const want = to < from ? (w.need - w.n) * to / from : w.need - w.n;
            must(Math.abs(now.need - now.n - want) <= 1 && now.n >= w.n - 1e-9, `${label}: ${id} の残りが ${w.need - w.n} から ${now.need - now.n}（${want} のはず）`);
            eased += to < from ? 1 : 0;
          }
        }
        must(!lost(b, b, newRatios(env, b), oldRatios(env, b), 1e-6), `${label}: 前の版の式で読むと、割合が違う`);
        /* 戻って、また減る */
        const c = roll(env, roll(env, b, crowd(from, T0 + 2 * H), T0 + 2 * H), crowd(to, T0 + 3 * H), T0 + 3 * H);
        must(same(c.works, b.works) && same(rest(c), rest(b)), `${label}: 人が戻ってまた減ったら、量が動いた`);
      }
    }
  }
  must(eased > 1000, `軽くなった組が ${eased} だけ`);
  return true;
});

/**
 * 2つの時点の数え札から、増えた遊びを数える（対象の無い分は、種類ごとの差から）。
 * @param {object[]} a 前
 * @param {object[]} b 後
 * @return {Array<[object, number]>} 遊びと回数
 */
function grown(a, b) {
  const sum = (list, f) => list.reduce((o, s) => {
    for (const [k, n] of Object.entries(s[f])) o[k] = (o[k] ?? 0) + n;
    return o;
  }, {});
  const named = (p, kind) => Object.entries(p).reduce((x, [k, n]) => x + (k.startsWith(`${kind}:`) ? n : 0), 0);
  const [p0, p1, c0, c1] = [sum(a, "plays"), sum(b, "plays"), sum(a, "counts"), sum(b, "counts")];
  const out = Object.entries(p1).map(([k, n]) => {
    const i = k.indexOf(":");
    return [{kind: k.slice(0, i), on: k.slice(i + 1)}, n - (p0[k] ?? 0)];
  });
  for (const kind of COUNTED) {
    out.push([{kind, on: null}, (c1[kind] ?? 0) - named(p1, kind) - ((c0[kind] ?? 0) - named(p0, kind))]);
  }
  return out;
}

/** 表の末尾に足す、仮の24軒目（1行。ほかの表は触らない） */
const FRESH = "selftest-fresh-hall";
const freshPatches = {
  "game/rules.gen": [
    ["exports.PLOTS_DRAWN = [\n", `exports.PLOTS_DRAWN = [\n    "${FRESH}",\n`],
    ["exports.PLOTS = [\n", `exports.PLOTS = [\n    { id: "${FRESH}", name: "見本の建物", country: "serbia", seen: { videoId: "AAAAAAAAAAA", date: "2099-01-05", t: 60 }, article: "/travel", memory: "見本", stars: 1, needs: [], likes: { food: ["onion"], city: ["sofia"], dish: ["ajillo"], eat: ["byrek"] } },\n`],
  ],
};

add("QA-11 名所を1軒足す変更は、`PLOTS` の1行（と絵の一覧の1行）だけで済む: 並びの末尾に入り、効き方・4軒前の撮影・遊んだその場の点が動く。`likes` を書かない行は型で落ちる（V-A06-2）", (env) => {
  const e2 = envOf(Object.fromEntries(["game/rules.gen", ...Object.keys(env.patches)].map((k) =>
    [k, [...(env.patches[k] ?? []), ...(freshPatches[k] ?? [])]])));
  const order = e2.rules.plotOrder().map((p) => p.id);
  must(order.at(-1) === FRESH && order.length === env.rules.plotOrder().length + 1, "足した名所が並びの末尾に入らない");
  must(same(e2.cat.likesOf4(FRESH), {keys: ["d:ajillo", "o:byrek", "t:sofia", "m:onion"], shot: `l:${order.at(-5)}`}),
    `足した名所に効くものが ${JSON.stringify(e2.cat.likesOf4(FRESH))}`);
  const got = e2.co.questGains4([{id: FRESH}, {id: order[0]}], [{kind: "cook", on: "d:ajillo"}, {kind: "gather", on: "m:onion"}]);
  must(same(got[0], {id: FRESH, add: 5 * 5 + 5, hot: true}), `遊んだその場の点が ${JSON.stringify(got[0])}`);
  must(same(got[1], {id: order[0], add: 6, hot: false}), `効かない名所の点が ${JSON.stringify(got[1])}`);
  /* 全部が建つまで数える（末尾の名所も、置かれて建つ） */
  let b = e2.co.bookOf4(null);
  const plays = {};
  for (let i = 1; i <= order.length + 3; i++) {
    plays["cook:d:ajillo"] = i * 50_000;
    b = e2.co.step4(b, {counts: Object.fromEntries(COUNTED.map((k) => [k, k === "cook" ? i * 50_000 : 0])), plays: {...plays}, active: 1}, T0 + i * H);
  }
  must(b.open[FRESH] !== undefined, "足した名所が建たない");
  must(typeErrors("likes: { food: [\"onion\"], city: [\"sofia\"], dish: [\"ajillo\"], eat: [\"byrek\"] },") === 0, "正しい1行が、型で落ちる（見張りが壊れている）");
  must(typeErrors("") > 0, "likes の無い行が、型で落ちない");
  must(typeErrors("likes: { food: [], city: [\"sofia\"], dish: [\"ajillo\"], eat: [\"byrek\"] },") > 0, "食材が空の行が、型で落ちない");
  return true;
});

const typed = new Map();
/**
 * 名所の1行を書いた仮のファイルの、型の誤りの数。
 * @param {string} likes `likes` の字（無ければ空）
 * @return {number} 数
 */
function typeErrors(likes) {
  if (typed.has(likes)) return typed.get(likes);
  const ts = need(join(FUNCTIONS, "node_modules/typescript"));
  const file = join(FUNCTIONS, "src/game/v4/selftest_plot_row.ts");
  const src = `import {type Plot} from "../rules.gen";\nexport const row: Plot = {id: "x", name: "x", country: "serbia", ` +
    `seen: {videoId: "AAAAAAAAAAA", date: "2099-01-05"}, article: "/travel", memory: "x", stars: 1, needs: [], ${likes}};\n`;
  const opt = {strict: true, noEmit: true, target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, types: [], skipLibCheck: true};
  const host = ts.createCompilerHost(opt);
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (f, v) => f === file ? ts.createSourceFile(f, src, v) : read(f, v);
  const has = host.fileExists.bind(host);
  host.fileExists = (f) => f === file || has(f);
  const prog = ts.createProgram([file], opt, host);
  const n = prog.getSemanticDiagnostics(prog.getSourceFile(file)).length;
  typed.set(likes, n);
  return n;
}

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "qs-zero": {why: "効かない遊びを0点にする（効くものを持たない島が止まる）",
    patches: B("game/v4/catalog", "k.like : 1)", "k.like : 0)"), red: ["QA-5", "QA-7", "QA-8b", "QA-11"]},
  "qs-one": {why: "1つの対象だけ、入る点を0にする",
    patches: B("game/v4/catalog", "const k = k_gen_1.K[\"K-85\"];\n    return k.unit", "const k = k_gen_1.K[\"K-85\"];\n    if (d.on === \"m:spice\")\n        return 0;\n    return k.unit"),
    red: ["QA-5", "QA-7", "QA-8b"]},
  "qs-edit": {why: "編集した素材の対象を読まない（どの名所にも効かない）",
    patches: B("game/v4/catalog", "if (d.on === null)\n        return false;", "if (d.on === null || d.kind === \"edit\")\n        return false;"),
    red: ["QA-5", "QA-8b"]},
  "qs-row": {why: "名所の1行から、食材を1つ外す",
    patches: B("game/rules.gen", "food: [\"olive\", \"garlic\"], city: [\"tirana\"]", "food: [\"garlic\"], city: [\"tirana\"]"), red: ["QA-6"]},
  "qs-ghost": {why: "名所の1行に、図鑑に無い料理を書く",
    patches: B("game/rules.gen", "dish: [\"assassins-pasta\", \"choco-cheesecake\"]", "dish: [\"assassins-pasta\", \"choco-cheescake\"]"), red: ["QA-6"]},
  "qs-adopt": {why: "引き継ぎで、前の進みを割合で写さず、0から始める",
    patches: B("game/v4/coop", "return { n: Math.max(0, up4(POINT *\n            (0, catalog_1.progress4)(p, b.counts, (_a = b.base[p.id]) !== null && _a !== void 0 ? _a : {}))),",
      "return { n: 0,"), red: ["QA-8a", "QA-8b"]},
  "qs-null": {why: "対象の無い数え（前の版が数えた分）を捨てる",
    patches: B("game/v4/coop", "if (!d || add <= 0)", "if (!d || d.on === null || add <= 0)"), red: ["QA-7", "QA-8b"]},
  "qs-mirror": {why: "前の版へ戻す備え（`base` の書き直し）を外す",
    patches: B("game/v4/coop", "for (const w of building())\n        mirror4(out, w);", "for (const w of building())\n        (out.base)[w.plot.id] ?? (out.base[w.plot.id] = Object.assign({}, out.counts));"),
    red: ["QA-8a", "QA-8b", "QA-8c"]},
  "qs-old": {why: "前の版が最後にまとめたとき、そこで見えていた割合まで上げない",
    patches: B("game/v4/coop", "if (prev.seen && rolledByOld4(prev.counts, prev.seen)) {", "if (false) {"), red: ["QA-8b"]},
  "qs-seen": {why: "島の書類に、どこまで入れたか（`seen`）を書き忘れる",
    patches: B("game/v4/coop", "if (k === \"seen\" && b.seen === null)", "if (k === \"seen\")"), red: ["QA-7", "QA-8b"]},
  "qs-three": {why: "同時に置く数を3軒にする",
    patches: B("game/v4/coop", "on.length < k85.parallel;", "on.length < 3;"), red: ["QA-8a", "QA-8b"]},
  "qs-heavy": {why: "人が減っても、前の人数の量のまま背負わせる",
    patches: B("game/v4/coop", "if (!(was > who) || w.n >= w.need)", "if (true)"), red: ["QA-8c"]},
  "qs-twice": {why: "軽くした人数を控えない（まとめるたびに、また軽くなる）",
    patches: B("game/v4/coop", "works[id] = { n: w.n, need: ease4(w, was, who) };\n        out.crowd[id] = who;", "works[id] = { n: w.n, need: ease4(w, was, who) };"), red: ["QA-8c"]},
  "qs-city": {why: "続く4軒のうち3軒に、同じ街を効かせる",
    patches: B("game/rules.gen", "city: [\"sofia\"], dish: [\"assassins-pasta\"", "city: [\"skopje\"], dish: [\"assassins-pasta\""), red: ["QA-6"]},
  "qs-shot": {why: "効く撮影を、4軒前でなく1軒前にする（まだ建っていない名所を頼む）",
    patches: B("game/v4/catalog", "order[Math.max(0, i - SHOT_BACK)]", "order[Math.max(0, i - 1)]"), red: ["QA-5", "QA-6", "QA-8b", "QA-11"]},
};

const legName = (leg) => {
  const c = checks.find((x) => x.name.startsWith(`${leg} `));
  if (!c) blind(`対照の狙いの足が無い: ${leg}`);
  return c.name;
};
for (const b of Object.values(breaks)) b.red = b.red.map(legName);
for (const c of checks) {
  if (!Object.values(breaks).some((b) => b.red.includes(c.name))) blind(`対照の無い足: ${c.name}`);
}

await runAll({title: "島のくらし Ver.4 の名所4軒の同時進行（決定の記録 0126）", checks, breaks, envOf, mustPass: checks.length});
