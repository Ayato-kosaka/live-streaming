/**
 * **島のくらし Ver.4 で、データの無い人・欄の欠けた人にも、確かめ台の全部の板の中身が返るか。**
 *
 *     node functions/selftest/game_v4_blank_selftest.mjs
 *     BREAK=fill node functions/selftest/game_v4_blank_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * ## なぜ要るか（2026-12-11 の付箋「別アカでログインは出来たが画面が一部しか表示されない」）
 *
 * 別のアカウント（くらしの書類がまだ無い人）で入った人の画面が、一部しか出なかった。調べると、いまの版（Ver.3）は
 * 書類の無い人にも口が全部の欄を返していて、画面の側もはじめての人で落ちなかった。一方 Ver.4 の読み出し
 * （`engine.ts` の `prepare` → `view4`）は、書類の欄が欠けても落ちはしないが、**コイン・島民経験値・持つ位置が
 * 欠けた人には、画面に返す形からその欄ごと消えていた**（確かめ台はそこを `undefined` のまま描く）。
 * 欄は、版を上げずに足した欄（段ごとに足した `story`・`edit` など）や、移した書類（`migrate.ts`）で欠けうる。
 *
 * ここでは、書類が無い人・空の書類の人・欄を1つずつ欠いた（消した・null にした・種類の違う値にした）人の
 * どれでも、読み出しが落ちず、**画面に返す形が、はじめての人と同じ欄と種類を持つ**ことを見る。
 *
 * 本物の `lib/game/v4/*.js` を読む（`game_harness.mjs`）。本番にも資格情報にも触らない。
 *
 * ## 足
 *
 * - BL-new    書類の無い人・空の書類の人の読み出しで、部品の欄（`view` を持つ部品の名前）と頭の欄が全部返る。
 *             はじめの配りもの（コイン K-66）が付く
 * - BL-hole   欄を1つずつ欠いた人（消す・null・種類の違う値。中まで欄が決まっている欄は中の欄も1つずつ）の読み出しが
 *             落ちず、画面に返す形の欄と種類が、はじめての人と同じ。数の欄に NaN が無い
 * - BL-keep   全部の欄がそろった人の書類は、そろえる処理で1つも変わらない（入っている値を書き換えない）
 * - BL-gift   コインの欄が欠けた人に、はじめの配りもの（K-66）を2度配らない（0 にそろえる）
 * - BL-act    欄を1つずつ欠いた人でも、基本採集の操作が落ちない
 *
 * ## 対照（守りを1本外すと、狙った足だけが赤くなる）
 *
 * - fill      取引の頭で欄をそろえない（直す前の形）→ BL-hole・BL-gift（コインの欄ごと消える）
 * - overwrite 種類が同じ欄も素の値で上書きする → BL-keep
 * - regift    そろえる素を、始めた人の書類（はじめの配りものつき）にする → BL-gift
 */

import {build, load, runAll} from "./game_harness.mjs";

build();

const ENGINE = "game/v4/engine";

const cache = new Map();
/**
 * 細工を当てた一式を読む。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const parts = load("game/v4/parts", {holder, patches});
  const en = load(ENGINE, {holder, patches});
  const env = {
    en,
    reg: en.registry(parts.PARTS),
    K: load("game/v4/k.gen", {holder}).K,
  };
  cache.set(key, env);
  return env;
}

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const MIN = 60_000;
const UID = "uidSELFTESTBLANKBLANKBLANKBL";
const W = {island: "balkans", landmarks: 1};
const ctx = (t, op = "") =>
  ({uid: UID, now: t, world: W, seed: 7, op, place: "trial", ads: false});
const clone = (v) => JSON.parse(JSON.stringify(v));

/** 画面に返す形の欄と種類（配列は中を見ない。null は「欄がある」として数える） */
function shape(v, pre = "", out = new Map()) {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [k, x] of Object.entries(v)) {
    const kind = x === null ? "null" : Array.isArray(x) ? "arr" : typeof x;
    out.set(pre + k, kind);
    shape(x, `${pre}${k}.`, out);
  }
  return out;
}

/** NaN の数の欄（道） */
function nans(v, pre = "", out = []) {
  if (typeof v === "number" && Number.isNaN(v)) out.push(pre || "(頭)");
  if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) nans(x, pre ? `${pre}.${k}` : k, out);
  }
  return out;
}

/** 読み出し1回（書類の写しを渡す）。答えの書類と画面に返す形 */
function read(env, raw, t = T0 + MIN) {
  const out = env.en.me4(raw === null ? null : clone(raw), ctx(t), env.reg);
  if (out.kind !== "done") return {out};
  return {out, view: env.en.view4(out.s, ctx(t), env.reg)};
}

/** はじめての人の書類（読み出しが作って書く形）と、その画面の形 */
function base(env) {
  const r = read(env, null, T0);
  return {doc: clone(r.out.s), view: r.view};
}

/** 欄を欠く道（頭の欄と、中まで欄が決まっている欄の中の欄） */
const STRUCT = ["xp", "wear", "intro", "story", "stamina", "edit", "stall"];
function holes(doc) {
  const out = [];
  for (const [k, v] of Object.entries(doc)) {
    if (k === "v" || k === "made") continue;
    out.push([k]);
    if (STRUCT.includes(k) && v && typeof v === "object") {
      for (const k2 of Object.keys(v)) out.push([k, k2]);
    }
  }
  return out;
}
/** 欠き方: 消す・null・種類の違う値 */
const MODES = [
  ["消す", () => undefined],
  ["null", () => null],
  ["違う種類", (v) => (typeof v === "number" ? "x" : typeof v === "string" ? 7 : Array.isArray(v) ? {} : [])],
];
function punch(doc, path, make) {
  const d = clone(doc);
  const box = path.length === 1 ? d : d[path[0]];
  const v = make(box[path[path.length - 1]]);
  if (v === undefined) delete box[path[path.length - 1]];
  else box[path[path.length - 1]] = v;
  return d;
}

const checks = [
  {
    name: "BL-new",
    run(env) {
      const b = base(env);
      const want = ["place", "day", "coins", "stamina", "resident", "next", "hobbies", "choice", "intro", "daily",
        ...env.reg.parts.filter((p) => p.view).map((p) => p.name)];
      for (const [label, raw] of [["書類なし", null], ["空の書類", {}]]) {
        const r = read(env, raw, T0);
        if (r.out.kind !== "done") return `${label}: 読み出しが ${r.out.kind}`;
        const miss = want.filter((k) => !(k in r.view));
        if (miss.length) return `${label}: 欄が無い ${miss.join(",")}`;
        if (r.view.coins !== env.K["K-66"].coins) return `${label}: コイン ${r.view.coins}（K-66 は ${env.K["K-66"].coins}）`;
        if (shape(r.view).size !== shape(b.view).size) return `${label}: 形が違う`;
      }
      return true;
    },
  },
  {
    name: "BL-hole",
    run(env) {
      const b = base(env);
      const want = shape(b.view);
      const bad = [];
      for (const path of holes(b.doc)) {
        for (const [how, make] of MODES) {
          const tag = `${path.join(".")}（${how}）`;
          let r;
          try {
            r = read(env, punch(b.doc, path, make));
          } catch (e) {
            bad.push(`${tag} 落ちた: ${String(e.message).slice(0, 60)}`);
            continue;
          }
          if (r.out.kind !== "done") {
            bad.push(`${tag} 読み出しが ${r.out.kind}`);
            continue;
          }
          const got = shape(r.view);
          const lost = [...want].filter(([k, kind]) => {
            /* 手順ごとの名指し（`asks.ev`）は、名指しできるものが無ければ欄ごと無いのが正しい（持ち物が空なら、売る品も無い。画面は `story/named.ts` で欠けを読む） */
            if (k.startsWith("asks.ev.")) return false;
            const g = got.get(k);
            if (g === undefined) return true;
            return g !== kind && g !== "null" && kind !== "null";
          }).map(([k]) => k);
          if (lost.length) bad.push(`${tag} 画面の欄が崩れた: ${lost.slice(0, 3).join(",")}`);
          const nan = nans(r.view);
          if (nan.length) bad.push(`${tag} NaN: ${nan.slice(0, 3).join(",")}`);
        }
      }
      return bad.length ? `${bad.length} 件: ${bad.slice(0, 4).join(" / ")}` : true;
    },
  },
  {
    name: "BL-keep",
    run(env) {
      const b = base(env);
      /* 値を入れた人（はじめの人の値と違う値を、決まった欄にも入れる） */
      const d = clone(b.doc);
      d.coins = 4321;
      d.residentXp = 77;
      d.xp.cook = 33;
      d.wear = {item: "d:hottarakashi-bread", x: 0.31, y: 0.62, s: 0.4, pet: null};
      d.stamina = {v: 3, at: T0 - 5 * MIN};
      d.stall = {day: "2026-12-19", n: 2, sold: 1, coins: 50};
      const before = clone(d);
      const n = env.en.fill4(d, UID, T0 + MIN);
      if (n !== 0) return `そろえた欄が ${n}（0 のはず）`;
      if (JSON.stringify(d) !== JSON.stringify(before)) return "値の入った書類が変わった";
      return true;
    },
  },
  {
    name: "BL-gift",
    run(env) {
      const b = base(env);
      const d = clone(b.doc);
      delete d.coins;
      const r = read(env, d);
      if (r.view.coins !== 0) return `コインが ${r.view.coins}（欠けた人には 0。はじめの配りもの K-66 を2度配らない）`;
      return true;
    },
  },
  {
    name: "BL-act",
    run(env) {
      const b = base(env);
      const pt = b.view.gather?.points?.[0]?.id;
      if (!pt) return "基本採集のポイントが無い（見本が組めない）";
      const def = env.reg.ops.gather;
      const bad = [];
      let n = 0;
      for (const path of holes(b.doc)) {
        const d = punch(b.doc, path, () => undefined);
        const op = `op-blank-${String(++n).padStart(4, "0")}`;
        try {
          const out = env.en.act4(d, {type: "gather", op, body: {point: pt}}, def, ctx(T0 + MIN, op), env.reg);
          if (out.kind !== "done") bad.push(`${path.join(".")} ${out.kind}`);
        } catch (e) {
          bad.push(`${path.join(".")} 落ちた: ${String(e.message).slice(0, 60)}`);
        }
      }
      return bad.length ? `${bad.length} 件: ${bad.slice(0, 4).join(" / ")}` : true;
    },
  },
];

const breaks = {
  fill: {
    why: "取引の頭で欄をそろえない（直す前の形）",
    patches: {[ENGINE]: [["fill4(s, c.uid, c.now);", ""]]},
    red: ["BL-hole", "BL-gift"],
  },
  overwrite: {
    why: "種類が同じ欄も素の値で上書きする",
    patches: {[ENGINE]: [["if (!sameKind(t[k], d)) {", "if (true) {"]]},
    red: ["BL-keep"],
  },
  regift: {
    why: "そろえる素を、始めた人の書類（はじめの配りものつき）にする",
    patches: {[ENGINE]: [["const base = blank4(uid, now);", "const base = fresh4(uid, now);"]]},
    red: ["BL-gift"],
  },
};

await runAll({
  title: "島のくらし Ver.4 の、データの無い人・欄の欠けた人の読み出し",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
