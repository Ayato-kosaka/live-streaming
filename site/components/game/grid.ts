/**
 * **道さがしの升を、速く作る。**（決定の記録 0108）
 *
 * 歩ける升の決まりは変えていない:
 * - 升の中心が歩けて（`layout.ts` の `walkable`）、どの当たりの円からも 8 離れている
 * - 升の中心から `EDGE_PAD` の8点（四隅と上下左右）がどれも歩ける
 * - 建物の足元のまわり `FOOT_PAD` の内に中心がある升は歩けない
 *
 * 前は升ごとに 9 回、川の折れ線・建物の足元・当たりの円を総当たりしていた。低い端末の条件で、降りるまでの
 * 計算の半分（35 秒のうち 18 秒。2026-12-22 実測）がここだった。見る点はどれも升の半分の格子の上に並ぶので、
 * 1. 変わらない地形（陸・川・崖・池・湯）は、格子に1回だけ焼いて使い回す
 * 2. 足元・当たりの円・開いた橋は、それぞれの広さの中の点だけを塗る
 * 答えは前の決まりと1升も違わない（`site/selftest/walk_grid_selftest.mjs` の足 text・edge が、決まりどおりに
 * 総当たりした升と突き合わせる）。
 *
 * 値の import を持たない（確かめが、わざと壊した写しを読めるように）。
 */
import type { Geo } from "./layout";

export type GridOb = { x: number; y: number; r: number };
type GridGeo = Pick<Geo, "onLand" | "onPier" | "inRiver" | "inCliff" | "inPond" | "inSpring" | "onBridge" | "isBuilt" | "feet" | "riverPath"> & { def: Pick<Geo["def"], "river"> };

/** 当たりの円から空ける幅 */
const OB_PAD = 8;

/** 地形の格子: 歩けない・歩ける・川の中（橋が架かっていれば歩ける） */
const NO = 0;
const YES = 1;
const RIVER = 2;

export type Grid = {
  GW: number;
  GH: number;
  /** 歩ける升（1）。`build` が書き直す（同じ配列のまま） */
  free: Uint8Array;
  /** いまの足元・橋・当たりの円で升を引き直す */
  build: (obstacles: readonly GridOb[]) => void;
};

/**
 * 地形を焼いて、升の入れ物を作る。
 * @param geo 島（`makeGeo`）
 * @param world 世界の広さ
 * @param CELL 升の一辺
 * @param landInset 陸の縁からどれだけ内側を歩けるとするか（`walkable` と同じ `sand * 0.45`）
 * @param cut 割れ目（`slice.ts` の `tick`）。1列ごとに呼ぶ
 * @return 升
 */
export async function makeGrid(geo: GridGeo, world: { w: number; h: number }, CELL: number, landInset: number, cut: (id?: number) => Promise<void> = async () => {}): Promise<Grid> {
  /** 足元のまわりの余白（升の半分。歩ける升はどれも丸ごと足元の外にある） */
  const FOOT_PAD = CELL / 2;
  /** 川・橋・崖のふちの余白。格子の1目と同じ（8 点がどれも格子に載る） */
  const EDGE_PAD = CELL / 2;
  const GW = Math.ceil(world.w / CELL);
  const GH = Math.ceil(world.h / CELL);
  const free = new Uint8Array(GW * GH);
  const LW = GW * 2 + 1;
  const LH = GH * 2 + 1;
  const land = new Uint8Array(LW * LH);
  const near = new Uint8Array(LW * LH);
  const ok = new Uint8Array(LW * LH);
  const lo = (v: number, max: number) => Math.max(0, Math.min(max, Math.ceil(v / EDGE_PAD)));
  const hi = (v: number, max: number) => Math.max(-1, Math.min(max, Math.floor(v / EDGE_PAD)));

  /* 川に近い点だけ、最寄りの線分を探す（線分の箱を、いちばん広い川幅の半分だけ広げた中と、滝つぼの箱の中） */
  const path = geo.riverPath;
  const half = Math.max(0, ...path.map((p) => p.w)) / 2 + 1;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i];
    const b = path[i + 1];
    const u0 = lo(Math.min(a.x, b.x) - half, LW - 1);
    const u1 = hi(Math.max(a.x, b.x) + half, LW - 1);
    for (let v = lo(Math.min(a.y, b.y) - half, LH - 1); v <= hi(Math.max(a.y, b.y) + half, LH - 1); v++) near.fill(1, v * LW + u0, v * LW + u1 + 1);
  }
  const pool = geo.def.river?.waterfall?.pool;
  if (pool) {
    const u0 = lo(pool.x - pool.r - 1, LW - 1);
    const u1 = hi(pool.x + pool.r + 1, LW - 1);
    for (let v = lo(pool.y - pool.r - 1, LH - 1); v <= hi(pool.y + pool.r + 1, LH - 1); v++) near.fill(1, v * LW + u0, v * LW + u1 + 1);
  }
  /** 川の中の点（橋が開いたときに見直す所） */
  const wet: number[] = [];
  for (let v = 0; v < LH; v++) {
    await cut();
    const y = v * EDGE_PAD;
    for (let u = 0; u < LW; u++) {
      const x = u * EDGE_PAD;
      if (!geo.onLand(x, y, landInset) && !geo.onPier(x, y)) continue;
      if (geo.inCliff(x, y) || geo.inPond(x, y) || geo.inSpring(x, y)) continue;
      const c = v * LW + u;
      if (near[c] && geo.inRiver(x, y)) {
        land[c] = RIVER;
        wet.push(c);
      } else land[c] = YES;
    }
  }
  function build(obstacles: readonly GridOb[]) {
    ok.set(land);
    for (const c of wet) ok[c] = geo.onBridge((c % LW) * EDGE_PAD, Math.floor(c / LW) * EDGE_PAD) ? YES : NO;
    /* 足元の矩形（ふちの線の上は歩ける） */
    for (const f of geo.feet) {
      const [l, t, r, b] = f.r;
      if (r <= l || b <= t || (f.plot && geo.isBuilt(f.plot))) continue;
      const u0 = Math.max(0, Math.floor(l / EDGE_PAD) + 1);
      const u1 = Math.min(LW - 1, Math.ceil(r / EDGE_PAD) - 1);
      const v0 = Math.max(0, Math.floor(t / EDGE_PAD) + 1);
      const v1 = Math.min(LH - 1, Math.ceil(b / EDGE_PAD) - 1);
      if (u1 >= u0) for (let v = v0; v <= v1; v++) ok.fill(NO, v * LW + u0, v * LW + u1 + 1);
    }
    for (let j = 0; j < GH; j++) {
      const a = 2 * j * LW;
      const m = a + LW;
      const z = m + LW;
      for (let i = 0; i < GW; i++) {
        const u = 2 * i;
        free[j * GW + i] =
          ok[a + u] & ok[a + u + 1] & ok[a + u + 2] & ok[m + u] & ok[m + u + 1] & ok[m + u + 2] & ok[z + u] & ok[z + u + 1] & ok[z + u + 2];
      }
    }
    for (const o of obstacles) {
      const R = o.r + OB_PAD;
      const i0 = Math.max(0, Math.floor((o.x - R) / CELL - 0.5));
      const i1 = Math.min(GW - 1, Math.ceil((o.x + R) / CELL - 0.5));
      const j0 = Math.max(0, Math.floor((o.y - R / 2) / CELL - 0.5));
      const j1 = Math.min(GH - 1, Math.ceil((o.y + R / 2) / CELL - 0.5));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) if (Math.hypot((i + 0.5) * CELL - o.x, ((j + 0.5) * CELL - o.y) * 2) < R) free[j * GW + i] = 0;
      }
    }
    for (const f of geo.feet) {
      const [l, t, r, b] = f.r;
      if (f.plot || r <= l || b <= t) continue;
      const i0 = Math.max(0, Math.ceil((l - FOOT_PAD) / CELL - 0.5));
      const i1 = Math.min(GW - 1, Math.floor((r + FOOT_PAD) / CELL - 0.5));
      const j0 = Math.max(0, Math.ceil((t - FOOT_PAD) / CELL - 0.5));
      const j1 = Math.min(GH - 1, Math.floor((b + FOOT_PAD) / CELL - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) free[j * GW + i] = 0;
    }
  }
  return { GW, GH, free, build };
}
