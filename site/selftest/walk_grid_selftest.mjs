/**
 * **自動で歩く道が、建物の壁で止まらないか**の確かめ（描き手 `site/components/game/scene.ts` の道さがしの升 `grid.ts`）。
 *
 *     node site/selftest/walk_grid_selftest.mjs
 *     BREAK=nopad node site/selftest/walk_grid_selftest.mjs   # 守りを1つ外した形で回す → 1
 *
 * ## なぜ要るか
 *
 * 2026-12-16、受入版（#1852）の通しのプレイが、第3話「コンロで料理を作る」の「オリーブを揺する」で止まった。
 * 道さがしの升（`CELL` 16）は、升の中心が歩けるかだけで「歩ける升」を決めていた。カフェの集合住宅を描き直して、
 * 足元の東西の縁が x 1720・2040（どちらも升の中心）に来ると、半分が足元に入った升が「歩ける」になり、
 * 自動で歩く道がその升の中心（壁の線の上）を通った。壁ぞいに寄るたびに1歩が縮み、角（1720, 2219）・（2037, 2220）で
 * 止まった。型の検査もビルドも、目的地へ升がつながっているかを見る確かめ（`story_reach_selftest`）も通っていた。
 * **升がつながっていても、歩く人が着くとは限らない。**
 *
 * 2026-12-16 の調べ（第4話「あまいものを拾う」）で、市場の石の橋の南東の角 (1711,1558) でも止まると分かった。
 * 升の中心は橋の上なのに升の一部が川にかかり、環状の大通りの南西側から巣箱へ向かう道が、橋のふちと川の岸の作る角に挟まった
 * （町の西半分の 4,750 の出発点のうち 53 本）。北西の角 (1632,1465) では、見通しの両端の1升を 8 刻みで見ていたので、
 * 岸と橋のふちの幅 1〜3 の切れ込みを飛び越えて「見通せる」と返し、同じく止まった。
 *
 * ## 何を見ているか（足は6本）
 *
 *  1. text    描き手の升（`components/game/grid.ts`）が、決まりどおりに総当たりした升と1升も違わない（建物の足元の
 *             まわり、升の半分の内の升は歩けない）。描き手がその升で道を探している
 *  2. inside  Ver.4 の島（予定地が空いた島と、みな建った島）とバルカンの島で、歩ける升がどれも丸ごと建物の足元の外にある（升の四隅の内側が足元に入らない）
 *  3. reach   降り立つ点から、すべての遊び場・採集の点の `ARRIVE_STOP`（縦 1.4 倍の物差し）の内に、歩ける升でつながる
 *  4. walk    描き手と同じ歩き（升の A*・見通しで飛ばす・壁ぞいに滑る・詰まったら3回引き直してあきらめる）を、
 *             降り立つ点・広場・宿の中庭の口・台所から、すべての遊び場と、島の画面が足す点（行き先・飲食店街・採集の場所）へ
 *             回して、`ARRIVE_STOP` の内で止まる。予定地の空いた島（物語のはじめ）では、採集の場所どうしも歩く
 *             （料理の食材を拾ってから揺すりに行く道。12/16 に止まった道）
 *  5. edge    描き手の升が、升の中心から 8 の8点がどれも歩けるときだけ歩ける升になっていて（text と同じ突き合わせ）、
 *             見通し `sees` が両端の1升を `SEE_FINE`（2 以下）刻みで歩けるか見ていて、歩く人が次の点へ 14 手前で
 *             切り替えるのは次の点を見通せるときだけ（見通せなければ 6 まで寄る）
 *  6. bridge  Ver.4 の島の開いた橋ごとに、両たもとのまわり（半径 300・24 刻み、たもとより外）の当たりの外の点から、
 *             対岸のたもとの先へ歩いて着く（川の角に挟まってあきらめない）
 *
 * 島の定義と当たり（`layout.ts` の `makeGeo`）は読むだけ。通れない円は描き手と同じ式（家・施設・飾り・柱・広場の目印）。
 * 乱数で置く木と、住人の円は入れない（`story_reach_selftest` と同じ割り切り）。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * - `nopad`  足元の余白と升の縁の余白を 0 に戻す（いままでの升。縁の余白は足元も「歩けない」と見るので、片方だけ外しても
 *            足元に掛かる升は出ない）→ inside と walk が落ちる（遊び場への道が、建物の角で止まる。採集の場所どうしの道だけでは、
 *            建物を動かすと詰まる道が無くなることがあるので、すべての道を歩かせる）
 * - `wide`   余白を升の6倍にする（路地や石段が升の上でふさがる）→ reach が落ちる
 * - `notext` `grid.ts` の足元の余白を 0 にする → text が落ちる
 * - `noedge` 升の縁の余白を 0 に戻す（升の中心だけで見る）→ bridge が落ちる（市場の石の橋の南東の角）
 * - `nofine` 見通しの両端を 8 刻みに戻す → bridge が落ちる（市場の石の橋の北西の角）
 * - `nocut`  次の点への切り替えを見通しなしに戻す（14 手前でいつも切り替える）→ walk が落ちる（採集の場所どうしの道が、
 *            市場の石の橋の南東の角 (1709,1552) で止まる）
 *            この2つは、カフェの角と香辛料の場所を守りが生まれた頃の所に戻した置き方（`COURSE`）で歩く
 * - `noedgetext` `grid.ts` の縁の8点と、描き手の細かい見通し・切り替えの見通しを外す → edge が落ちる
 */

import { readFileSync } from "node:fs";
import { register, stripTypeScriptTypes } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");

/* `@/…` と拡張子の無い import を site/ の .ts に向ける（`story_reach_selftest.mjs` と同じ） */
register(
  "data:text/javascript," +
    encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const json = (r, ctx) => (r.url.endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { return json(await next(spec + ext, ctx), ctx); } catch {} }
    throw e;
  }
}`),
);

const imp = (rel) => import(pathToFileURL(join(GAME, rel)).href);
const LAY = await imp("layout.ts");
const ARTS = await imp("art.ts");
const DIS = await imp("v4/district.ts");
const BAL = await imp("islands/balkans.ts");
const SCENE_TEXT = readFileSync(join(GAME, "scene.ts"), "utf8");
const GRID_TEXT = readFileSync(join(GAME, "grid.ts"), "utf8");
/** 升を作る1枚（`grid.ts`）を、字を書き換えた写しからも読む（値の import を持たないので、そのまま読める） */
const gridFrom = (text) => import("data:text/javascript," + encodeURIComponent(stripTypeScriptTypes(text)));

const CELL = LAY.CELL;
const WALK = LAY.WALK_SPEED;
const ARRIVE = Number(/export const ARRIVE = (\d+);/.exec(SCENE_TEXT)?.[1]);
const ARRIVE_STOP = ARRIVE - Number(/export const ARRIVE_STOP = ARRIVE - (\d+);/.exec(SCENE_TEXT)?.[1]);
/** 1コマ（描き手は画面の書き換えごと。60 コマ/秒で回す） */
const DT = 1 / 60;
/** 1本の上限（秒）。島の端から端は 60 秒以内の決め（`layout.ts` の walkPlan）なので、その倍 */
const WALK_MAX_SEC = 120;

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");

/** 描き手が、この1枚（`grid.ts`）の升で道を探しているか */
const usesGrid = (text) => {
  const s = strip(text);
  return /const grid = await makeGrid\(geo, WORLD, CELL, def\.sand \* 0\.45, cut\);/.test(s) && /const \{ GW, GH, free \} = grid;/.test(s) && /grid\.build\(obstacles\)/.test(s);
};

/** 描き手の字から、次の点へ 14 手前で切り替えるのを、次の点を見通せるときだけにしているかを読む */
function cutOf(text) {
  const s = strip(text);
  return s.includes("if (d < 6 || (me.path.length && d < 14 && sees(me.x, me.y, me.path[0].x, me.path[0].y))) me.target = me.path.shift() ?? null;");
}

/** 描き手の字から、見通しの両端の1升で歩けるかを見る刻み（`SEE_FINE`）を読む。見ていなければ null */
function fineOf(text) {
  const s = strip(text);
  const m = /const SEE_FINE = (\d+);/.exec(s);
  const at = s.indexOf("const sees = (");
  const loop = at >= 0 && /for \(let s = SEE_FINE; s < Math\.min\(d, CELL\); s \+= SEE_FINE\) \{\s*if \(!walkable\(ax[^;]*\)\) return false;\s*if \(!walkable\(bx[^;]*\)\) return false;/.test(s.slice(at, at + 600));
  return m && loop ? Number(m[1]) : null;
}

/* ---------------------------------------------------------------- 描き手と同じ当たり */

/** 通れない円（描き手の `obstacles` のうち、島の定義から決まるもの） */
function obstaclesOf(def) {
  const obs = [...(def.blocks ?? [])];
  const houses = [
    ...Object.values(def.town),
    def.recipe,
    def.wardrobe,
    def.petShop,
    def.store,
    ...LAY.newFacilities(def).filter(([, h]) => ARTS.hasGameArt(h.art)).map(([, h]) => h),
    ...(def.homes ?? []),
  ].filter(Boolean);
  for (const h of houses) {
    obs.push(...LAY.footRounds(h.x, h.y, h.footprint.w, h.footprint.d));
  }
  for (const d of def.decor) {
    if (d.r) obs.push({ x: d.x, y: d.y, r: d.r });
    for (const px of def.posts?.[d.art] ?? []) obs.push({ x: d.x + (d.flip ? -px : px), y: d.y - 4, r: 9 });
  }
  if (def.centerpiece?.r) obs.push({ x: def.centerpiece.x, y: def.centerpiece.y, r: def.centerpiece.r });
  return obs;
}

/** 島の定義 → 条件 → 島（2つの島の `key` は同じなので、定義そのもので引く） */
const worlds = new Map();
/** 同じ条件の島は1回だけ作る（升の総当たりが重く、対照ごとに作り直すと1本の上限 300 秒に届く） */
function worldOf(def, pad, bare, edge = 0, fine = 0, cut = false, built = false) {
  const key = [pad, bare, edge, fine, cut, built].join(":");
  const mine = worlds.get(def) ?? worlds.set(def, new Map()).get(def);
  if (!mine.has(key)) mine.set(key, makeWorld(def, pad, bare, edge, fine, cut, built));
  return mine.get(key);
}
/**
 * 島1つぶんの歩き（描き手の升・`plan`・`stepMe` と同じ式）。
 * @param bare 予定地の足元を空ける（Ver.4 の島は、置かれていない予定地を描かず、足元を歩ける所に戻す。描き手の `freeFoot`）
 */
function makeWorld(def, pad, bare, edge, fine, cut, built) {
  const geo = LAY.makeGeo(def);
  if (built) geo.setOpen(Object.fromEntries(geo.sites.map((x) => [x.id, true])));
  if (bare) for (const f of geo.feet) if (f.id.startsWith("plot:")) f.r = [0, 0, 0, 0];
  const obs = obstaclesOf(def);
  const { walkable } = geo;
  const GW = Math.ceil(def.world.w / CELL);
  const GH = Math.ceil(def.world.h / CELL);
  const free = new Uint8Array(GW * GH);
  /* 当たりの円は200あまりあり、総当たりがこの確かめの時間の半分だった（2026-12-23。遅い日に 209 秒）。
     円を囲む四角の外なら距離を測らない——縦か横だけで半径以上離れていれば、距離も必ず半径以上（答えは同じ） */
  const clearOf = (x, y, p) => {
    if (!walkable(x, y)) return false;
    for (const o of obs) {
      const m = o.r + p;
      const dx = x - o.x;
      const dy = (y - o.y) * 2;
      if (dx >= m || dx <= -m || dy >= m || dy <= -m) continue;
      if (!(Math.hypot(dx, dy) >= m)) return false;
    }
    return true;
  };
  /* 描き手の `edgeOk`: 升の中心から edge の8点（四隅と上下左右）がどれも歩ける */
  const AROUND = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]];
  const edgeOk = (x, y) => !edge || AROUND.every(([a, b]) => walkable(x + a * edge, y + b * edge));
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) free[j * GW + i] = clearOf((i + 0.5) * CELL, (j + 0.5) * CELL, 8) && edgeOk((i + 0.5) * CELL, (j + 0.5) * CELL) ? 1 : 0;
  const feet = geo.feet.filter((f) => !f.plot && f.r[2] > f.r[0] && f.r[3] > f.r[1]);
  if (pad > 0) {
    for (const f of feet) {
      const [l, t, r, b] = f.r;
      const i0 = Math.max(0, Math.ceil((l - pad) / CELL - 0.5));
      const i1 = Math.min(GW - 1, Math.floor((r + pad) / CELL - 0.5));
      const j0 = Math.max(0, Math.ceil((t - pad) / CELL - 0.5));
      const j1 = Math.min(GH - 1, Math.floor((b + pad) / CELL - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) free[j * GW + i] = 0;
    }
  }
  const cellOf = (x, y) => [Math.max(0, Math.min(GW - 1, Math.floor(x / CELL))), Math.max(0, Math.min(GH - 1, Math.floor(y / CELL)))];
  function nearestFree(i, j) {
    for (let r = 0; r < 12; r++) {
      let best = null;
      let bd = Infinity;
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const a = i + di;
          const b = j + dj;
          if (a < 0 || b < 0 || a >= GW || b >= GH || !free[b * GW + a]) continue;
          const d = di * di + dj * dj;
          if (d < bd) {
            bd = d;
            best = b * GW + a;
          }
        }
      }
      if (best !== null) return best;
    }
    return null;
  }
  const sees = (ax, ay, bx, by) => {
    const d = Math.hypot(bx - ax, by - ay);
    /* 描き手の `SEE_FINE`: 両端の1升は細かい刻みで歩けるかを見る */
    if (fine > 0) {
      for (let s = fine; s < Math.min(d, CELL); s += fine) {
        if (!walkable(ax + ((bx - ax) * s) / d, ay + ((by - ay) * s) / d)) return false;
        if (!walkable(bx - ((bx - ax) * s) / d, by - ((by - ay) * s) / d)) return false;
      }
    }
    const n = Math.ceil(d / 8);
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const px = ax + (bx - ax) * t;
      const py = ay + (by - ay) * t;
      if (t * d < CELL || (1 - t) * d < CELL) {
        if (!walkable(px, py)) return false;
        continue;
      }
      const i = Math.floor(px / CELL);
      const j = Math.floor(py / CELL);
      if (i < 0 || j < 0 || i >= GW || j >= GH || !free[j * GW + i]) return false;
    }
    return true;
  };
  function plan(me, tx, ty) {
    if (sees(me.x, me.y, tx, ty)) return [{ x: tx, y: ty }];
    const [si, sj] = cellOf(me.x, me.y);
    const [ti, tj] = cellOf(tx, ty);
    const start = free[sj * GW + si] ? sj * GW + si : nearestFree(si, sj);
    const goal = free[tj * GW + ti] ? tj * GW + ti : nearestFree(ti, tj);
    if (start === null || goal === null) return [{ x: tx, y: ty }];
    const g = new Float32Array(GW * GH).fill(Infinity);
    const from = new Int32Array(GW * GH).fill(-1);
    const shut = new Uint8Array(GW * GH);
    const gx = goal % GW;
    const gy = Math.floor(goal / GW);
    const h = (c) => Math.hypot((c % GW) - gx, Math.floor(c / GW) - gy);
    const heap = [];
    const push = (f, c) => {
      heap.push([f, c]);
      let k = heap.length - 1;
      while (k > 0) {
        const up = (k - 1) >> 1;
        if (heap[up][0] <= heap[k][0]) break;
        [heap[up], heap[k]] = [heap[k], heap[up]];
        k = up;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let k = 0;
        for (;;) {
          const l = k * 2 + 1;
          const r = l + 1;
          let m = k;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]];
          k = m;
        }
      }
      return top[1];
    };
    g[start] = 0;
    push(h(start), start);
    while (heap.length) {
      const c = pop();
      if (c === goal) break;
      if (shut[c]) continue;
      shut[c] = 1;
      const ci = c % GW;
      const cj = Math.floor(c / GW);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const a = ci + di;
          const b = cj + dj;
          if (a < 0 || b < 0 || a >= GW || b >= GH) continue;
          const nc = b * GW + a;
          if (!free[nc] || shut[nc]) continue;
          if (di && dj && (!free[cj * GW + a] || !free[b * GW + ci])) continue;
          const ng = g[c] + (di && dj ? Math.SQRT2 : 1);
          if (ng < g[nc]) {
            g[nc] = ng;
            from[nc] = c;
            push(ng + h(nc), nc);
          }
        }
      }
    }
    if (from[goal] === -1 && goal !== start) return [{ x: tx, y: ty }];
    const cells = [];
    for (let c = goal; c !== -1 && c !== start; c = from[c]) cells.push({ x: ((c % GW) + 0.5) * CELL, y: (Math.floor(c / GW) + 0.5) * CELL });
    cells.reverse();
    const end = free[tj * GW + ti] ? { x: tx, y: ty } : cells[cells.length - 1] ?? { x: tx, y: ty };
    if (free[tj * GW + ti]) cells.push(end);
    const out = [];
    let ax = me.x;
    let ay = me.y;
    let k = 0;
    while (k < cells.length) {
      let far = k;
      for (let m = cells.length - 1; m > k; m--) {
        if (sees(ax, ay, cells[m].x, cells[m].y)) {
          far = m;
          break;
        }
      }
      out.push(cells[far]);
      ax = cells[far].x;
      ay = cells[far].y;
      k = far + 1;
    }
    return out;
  }
  function resolve(x, y) {
    for (const o of obs) {
      const dx = x - o.x;
      const dy = (y - o.y) * 2;
      if (dx >= o.r || dx <= -o.r || dy >= o.r || dy <= -o.r) continue;
      const d = Math.hypot(dx, dy);
      if (d < o.r && d > 0.001) {
        x = o.x + (dx / d) * o.r;
        y = o.y + (dy / d) * o.r * 0.5;
      }
    }
    return { x, y };
  }
  /** from から (tx, ty) へ自動で歩いて、止まった所 */
  function walk(fx, fy, tx, ty) {
    const me = { x: fx, y: fy, path: [], target: null, stuck: 0, replan: 0 };
    me.path = plan(me, tx, ty);
    me.target = me.path.shift() ?? null;
    let gaveUp = null;
    for (let f = 0; f < WALK_MAX_SEC / DT && me.target; f++) {
      const ex = me.target.x - me.x;
      const ey = me.target.y - me.y;
      const d = Math.hypot(ex, ey);
      if (d < 6 || (me.path.length && d < 14 && (!cut || sees(me.x, me.y, me.path[0].x, me.path[0].y)))) {
        me.target = me.path.shift() ?? null;
        continue;
      }
      const dx = ex / d;
      const dy = ey / d;
      const speed = me.path.length ? WALK : Math.min(WALK, d / DT);
      const step = speed * DT;
      let nx = me.x + dx * step;
      let ny = me.y + dy * step;
      if (!walkable(nx, ny)) {
        if (walkable(nx, me.y)) ny = me.y;
        else if (walkable(me.x, ny)) nx = me.x;
        else {
          nx = me.x;
          ny = me.y;
        }
      }
      const p = resolve(nx, ny);
      if (!walkable(p.x, p.y)) {
        p.x = me.x;
        p.y = me.y;
      }
      const gone = Math.hypot(p.x - me.x, p.y - me.y);
      if (gone < step * 0.2) {
        me.stuck += DT;
        if (me.stuck > 0.35) {
          const goal = me.path.length ? me.path[me.path.length - 1] : me.target;
          me.stuck = 0;
          if (me.replan < 3) {
            const n = me.replan + 1;
            me.path = plan(me, goal.x, goal.y);
            me.target = me.path.shift() ?? null;
            me.replan = n;
          } else {
            gaveUp = { x: Math.round(me.x), y: Math.round(me.y) };
            me.target = null;
            me.path = [];
          }
        }
      } else me.stuck = 0;
      me.x = p.x;
      me.y = p.y;
    }
    return { x: me.x, y: me.y, gaveUp, timedOut: !!me.target };
  }
  /** 降り立つ点から歩ける升でつながる升 */
  function flood(sx, sy) {
    const seen = new Uint8Array(GW * GH);
    const [ci, cj] = cellOf(sx, sy);
    const s = free[cj * GW + ci] ? cj * GW + ci : nearestFree(ci, cj);
    if (s === null) return seen;
    const q = [s];
    seen[s] = 1;
    while (q.length) {
      const c = q.pop();
      const i = c % GW;
      const j = (c - i) / GW;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = i + di;
        const b = j + dj;
        if (a < 0 || b < 0 || a >= GW || b >= GH) continue;
        const n = b * GW + a;
        if (!free[n] || seen[n]) continue;
        if (di && dj && (!free[j * GW + a] || !free[b * GW + i])) continue;
        seen[n] = 1;
        q.push(n);
      }
    }
    return seen;
  }
  return { geo, obs, feet, free, GW, GH, walk, flood, walkable, clearOf };
}

/** 着いたか（描き手が足あとを消す近さ。縦 1.4 倍の物差し） */
const arrived = (x, y, tx, ty) => Math.hypot(x - tx, (y - ty) * 1.4) < ARRIVE_STOP;

/* ---------------------------------------------------------------- 確かめ */

const LEGS = ["text", "inside", "reach", "walk", "edge", "bridge"];
/** 橋のたもとのまわりの出発点（半径と刻み） */
const BRIDGE_R = 300;
const BRIDGE_STEP = 24;
/** Ver.4 の島に足す点（島の画面が描き手に渡す。`Isle4.tsx` の spots: 乗り場・展望台・編集所・飲食店街・採集の場所と、行き方の行き先） */
const V4_EXTRA = [
  ...Object.entries(DIS.PLACES4).map(([id, p]) => [`行き先 ${id}`, p.at[0], p.at[1]]),
  ["展望台", DIS.DECK4[0], DIS.DECK4[1]],
  ...DIS.EATS4.map((e) => [`飲食店街 ${e.district}`, e.area.x, e.area.y]),
  ...Object.entries(DIS.GATHER4).flatMap(([k, list]) => list.map((p, i) => [`採集 ${k}#${i}`, p[0], p[1]])),
];
/** [名前, 島, 足す点, 予定地を空けるか]。Ver.4 は、予定地が空いた島（はじめ）と、みな建った島の両方で歩く */
const ISLES = [
  ["Ver.4（予定地は空き）", DIS.ISLAND4, V4_EXTRA, true],
  ["Ver.4（予定地がみな建った）", DIS.ISLAND4, V4_EXTRA, false],
  ["バルカン", BAL.BALKANS, [], false],
];

/**
 * 対照（`nopad`・`nocut`）だけが歩く、引っ掛かる道のある置き方。2026-12-23 に川沿いの大通りを通してカフェの角と香辛料の場所が動き、
 * いまの島では守りを外しても止まる道が無くなった。守りが効いていることを、守りが生まれた頃の置き方で見続ける
 */
const OLD_SPICE = [1639, 1219];
const COURSE = [
  [
    "前のカフェの角",
    { ...DIS.ISLAND4, homes: DIS.ISLAND4.homes.map((h) => (h.kind === "cafe-block" ? { ...h, x: 1880 } : h)) },
    V4_EXTRA.filter(([id]) => id.startsWith("採集 ")).map((p) => (p[0] === "採集 pick#10" ? [p[0], ...OLD_SPICE] : p)),
    true,
  ],
];

async function check(opt) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  let n = 0;
  const ok = (leg, cond, what) => {
    n++;
    if (!cond) bad[leg].push(what);
  };
  /* 足元の余白は升の半分、縁の余白は 8（いまの決まり）。対照は升の余白だけを替える */
  const pad = opt.pad ?? CELL / 2;
  const edge = opt.edge ?? 8;
  const fineSaid = fineOf(opt.text);
  const fine = opt.fine ?? fineSaid ?? 0;
  const cutSaid = cutOf(opt.text);
  const cut = opt.cut ?? cutSaid;
  ok("edge", fineSaid !== null && fineSaid <= 2, `描き手の sees が、見通しの両端の1升を 2 以下の刻みで歩けるか見ていない（刻み ${fineSaid}）`);
  ok("edge", cutSaid, "描き手の stepMe が、次の点を見通せないのに 14 手前で切り替える");
  ok("text", usesGrid(opt.text), "描き手が、grid.ts の makeGrid の升で道を探していない");
  /* 描き手の升（`grid.ts`）が、決まりどおりに総当たりした升と1升も違わない。足元の余白だけが違うなら text、
     縁の余白だけが違うなら edge（どちらを外しても、どれかの島の升が違う） */
  const { makeGrid } = await gridFrom(opt.grid ?? GRID_TEXT);
  /* 升の1枚を書き換えない対照では、本物と同じ答えになるので見ない */
  for (const [name, def, , bare] of opt.real || opt.grid ? ISLES : []) {
    for (const built of [false, true]) {
      const want = worldOf(def, CELL / 2, bare, 8, 2, true, built);
      const got = await makeGrid(want.geo, def.world, CELL, def.sand * 0.45);
      got.build(want.obs);
      const no = (w) => w.free.reduce((a, v, i) => a + (v !== got.free[i] ? 1 : 0), 0);
      const off = no(want);
      const leg = off && no(worldOf(def, 0, bare, 8, 2, true, built)) === 0 ? "text" : off && no(worldOf(def, CELL / 2, bare, 0, 2, true, built)) === 0 ? "edge" : "text";
      ok(leg, off === 0, `${name}${built ? "・橋がみな開いた" : ""}: 描き手の升が、決まりの升と ${off} 升ちがう`);
    }
  }
  ok("text", Number.isFinite(ARRIVE_STOP) && ARRIVE_STOP > 0, "描き手に ARRIVE・ARRIVE_STOP が無い");
  for (const [name, def, extra, bare] of opt.isles ?? ISLES) {
    const w = worldOf(def, pad, bare, edge, fine, cut);
    /* 2. inside: 歩ける升の四隅の内側が、どの足元にも入らない */
    let over = 0;
    let first = null;
    for (let j = 0; j < w.GH; j++) {
      for (let i = 0; i < w.GW; i++) {
        if (!w.free[j * w.GW + i]) continue;
        const l = i * CELL;
        const t = j * CELL;
        const f = w.feet.find((q) => l < q.r[2] && l + CELL > q.r[0] && t < q.r[3] && t + CELL > q.r[1]);
        if (f) {
          over++;
          first ??= `${f.id} の升 (${(i + 0.5) * CELL}, ${(j + 0.5) * CELL})`;
        }
      }
    }
    ok("inside", over === 0, `${name}: 足元に掛かる歩ける升 ${over}（はじめ: ${first}）`);
    /* 遊び場と、島の画面が足す点 */
    const pts = [...w.geo.spots.map((s) => [`遊び場 ${s.id}`, s.x, s.y]), ...extra];
    /* 3. reach */
    const seen = w.flood(def.spawn.x, def.spawn.y);
    for (const [id, x, y] of pts) {
      let hit = false;
      const r = Math.ceil(ARRIVE_STOP / CELL) + 1;
      const ci = Math.floor(x / CELL);
      const cj = Math.floor(y / CELL);
      for (let j = cj - r; j <= cj + r && !hit; j++) {
        for (let i = ci - r; i <= ci + r && !hit; i++) {
          if (i < 0 || j < 0 || i >= w.GW || j >= w.GH || !seen[j * w.GW + i]) continue;
          if (arrived((i + 0.5) * CELL, (j + 0.5) * CELL, x, y)) hit = true;
        }
      }
      ok("reach", hit, `${name}: ${id} [${Math.round(x)}, ${Math.round(y)}] の ${ARRIVE_STOP} の内に、降り立つ点から歩いて着けない`);
    }
    /*
     * 4. walk: (a) 降り立つ点・広場・宿の中庭の口・台所（料理のあとに採集へ出る所）から、着けるはずの点へ歩く。
     * (b) 予定地の空いた島（物語のはじめ）で、採集の場所どうしを歩く（料理の食材を、拾ってから揺すりに行く。
     *     12/16 に止まったのは、トマトの点（1900, 1880）からオリーブの点（1880, 2948）への道で、カフェの角だった）
     */
    /*
     * 6. bridge: 開いた橋ごとに、両たもとのまわり（たもとより外）の点から、対岸のたもとの先へ歩く。
     * 12/16 に止まったのは、市場の石の橋の南東の角 (1711,1558)（升の縁）と北西の角 (1632,1465)（見通しの刻み）
     */
    if (opt.bridge !== false && extra.length) {
      for (const b of w.geo.bridges) {
        const [[ax, ay], [bx, by]] = b.ends;
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        if (!w.walkable(mx, my)) continue;
        const L = Math.hypot(bx - ax, by - ay);
        const ux = (bx - ax) / L;
        const uy = (by - ay) / L;
        for (const [ex, ey, sgn, ox, oy] of [[ax, ay, -1, bx, by], [bx, by, 1, ax, ay]]) {
          let tx = null;
          let ty = null;
          for (let k = 24; k <= 160 && tx === null; k += 8) {
            const px = ox - sgn * ux * k;
            const py = oy - sgn * uy * k;
            if (w.clearOf(px, py, 8)) [tx, ty] = [px, py];
          }
          ok("bridge", tx !== null, `${name}: ${b.id} の対岸のたもと (${ox}, ${oy}) の先に立てる所が無い`);
          if (tx === null) continue;
          for (let y = ey - BRIDGE_R; y <= ey + BRIDGE_R; y += BRIDGE_STEP) {
            for (let x = ex - BRIDGE_R; x <= ex + BRIDGE_R; x += BRIDGE_STEP) {
              if (Math.hypot(x - ex, y - ey) > BRIDGE_R || sgn * ((x - mx) * ux + (y - my) * uy) < L / 2 || !w.clearOf(x, y, 0)) continue;
              const r = w.walk(x, y, tx, ty);
              const why = r.gaveUp ? `（${r.gaveUp.x}, ${r.gaveUp.y}）で詰まってあきらめた` : r.timedOut ? `${WALK_MAX_SEC} 秒で着かない` : `（${Math.round(r.x)}, ${Math.round(r.y)}）で止まった`;
              ok("bridge", arrived(r.x, r.y, tx, ty), `${name}: ${b.id} (${x}, ${y}) → 対岸 [${Math.round(tx)}, ${Math.round(ty)}] が ${why}`);
            }
          }
        }
      }
    }
    if (opt.walk === false) continue;
    const from = [
      ["降り立つ点", def.spawn.x, def.spawn.y],
      ["広場", def.square.x, def.square.y + 40],
      ...(def.inn?.stand ? [["宿の中庭の口", def.inn.stand[0], def.inn.stand[1]]] : []),
      ...(extra.length ? [["台所", DIS.PLACES4.kitchen.at[0], DIS.PLACES4.kitchen.at[1]]] : []),
    ];
    const gathers = extra.filter(([id]) => id.startsWith("採集 "));
    const legs = [
      ...(opt.walk === "pairs" ? [] : from.flatMap((f) => pts.map((t) => [f, t]))),
      ...(bare ? gathers.flatMap((f) => gathers.filter((t) => t !== f).map((t) => [f, t])) : []),
    ];
    for (const [[fid, fx, fy], [id, x, y]] of legs) {
      const r = w.walk(fx, fy, x, y);
      const fine = arrived(r.x, r.y, x, y);
      const why = r.gaveUp ? `（${r.gaveUp.x}, ${r.gaveUp.y}）で詰まってあきらめた` : r.timedOut ? `${WALK_MAX_SEC} 秒で着かない` : `（${Math.round(r.x)}, ${Math.round(r.y)}）で止まった`;
      ok("walk", fine, `${name}: ${fid} → ${id} [${Math.round(x)}, ${Math.round(y)}] が ${why}`);
    }
  }
  return { bad, n };
}

const noText = GRID_TEXT.replace("const FOOT_PAD = CELL / 2;", "const FOOT_PAD = 0;");
/* 縁の8点を見ない（升の中心だけ） */
const noEdgeText = GRID_TEXT.replace(/ok\[a \+ u\] & [^;]*;/, "ok[m + u + 1];");
const noSeeText = SCENE_TEXT.replace(/const SEE_FINE = \d+;/, "").replace("if (d < 6 || (me.path.length && d < 14 && sees(me.x, me.y, me.path[0].x, me.path[0].y))) me.target", "if (d < (me.path.length ? 14 : 6)) me.target");
const CONTROLS = [
  ["nopad", ["inside", "walk"], { text: SCENE_TEXT, pad: 0, edge: 0, bridge: false, isles: COURSE }],
  ["wide", ["reach"], { text: SCENE_TEXT, pad: CELL * 6, walk: false, bridge: false }],
  ["notext", ["text"], { text: SCENE_TEXT, grid: noText, walk: false, bridge: false }],
  ["noedge", ["bridge"], { text: SCENE_TEXT, edge: 0, walk: false }],
  ["nofine", ["bridge"], { text: SCENE_TEXT, fine: 0, walk: false }],
  ["nocut", ["walk"], { text: SCENE_TEXT, cut: false, walk: "pairs", bridge: false, isles: COURSE }],
  ["noedgetext", ["edge"], { text: noSeeText, grid: noEdgeText, fine: 2, cut: true, walk: false, bridge: false }],
];

const show = (bad) =>
  LEGS.filter((l) => bad[l].length)
    .map((l) => `  ✕ ${l}（${bad[l].length}）: ${bad[l].slice(0, Number(process.env.SHOW || 3)).join("\n      ")}`)
    .join("\n");

const only = process.env.BREAK;
if (only) {
  const ctl = CONTROLS.find((c) => c[0] === only);
  if (!ctl) {
    console.error(`BREAK=${only} は無い（${CONTROLS.map((c) => c[0]).join("・")}）`);
    process.exit(2);
  }
  const { bad } = await check(ctl[2]);
  console.log(show(bad) || "  （どの足も落ちなかった）");
  process.exit(LEGS.some((l) => bad[l].length) ? 1 : 0);
}

let fail = false;
const real = await check({ text: SCENE_TEXT, real: true });
if (LEGS.some((l) => real.bad[l].length)) {
  fail = true;
  console.log("✕ いまの描き手で落ちた\n" + show(real.bad));
} else console.log(`ok  いまの描き手（確かめ ${real.n}）`);
for (const [name, want, opt] of CONTROLS) {
  const { bad } = await check(opt);
  const red = LEGS.filter((l) => bad[l].length);
  const hit = want.every((l) => red.includes(l)) && red.every((l) => want.includes(l));
  if (!hit) fail = true;
  console.log(`${hit ? "ok " : "✕ "} BREAK=${name} → 赤 ${red.join("・") || "なし"}（狙い ${want.join("・")}）`);
}
for (const l of LEGS) {
  if (!CONTROLS.some((c) => c[1].includes(l))) {
    fail = true;
    console.log(`✕ 足 ${l} に対照が無い`);
  }
}
console.log(fail ? "\n落ちた" : `\n通った（足 ${LEGS.length}・対照 ${CONTROLS.length}）`);
process.exit(fail ? 1 : 0);
