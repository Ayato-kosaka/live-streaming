/**
 * **遊ぶ島の地形と遊び場の決まり（全部の島で同じ）。** 置き場そのものは島ごとの定義
 * （`islands/*.ts`）が持ち、ここは定義から「歩ける所・遊び場・かまどと予定地の置き場」を組む。
 *
 * ## 数の単位
 *
 * ワールド単位（あやとの背が 60）。歩く速さは表紙の島と同じ 252 単位/秒
 * （`components/isle/IsleStage.tsx` の 4.2/フレーム × 60）。
 * 歩く遠さは**秒**で決めた（調べの記録 balkan-art 4-4）:
 *
 * | 決め | 上限 | ここ（`walkPlan()` が数える） |
 * | --- | --- | --- |
 * | 広場の真ん中 → どの遊び場も | 8 秒 | `walkPlan().fromSquare` |
 * | 市場 → かまど → レシピ屋 → 市場 の一周 | 15 秒 | `walkPlan().loop` |
 * | 島の端から端 | 30 秒 | `walkPlan().across` |
 *
 * 字（名前）は持たない——街の9つは `components/island/layout.ts` の `PLACES`、
 * かまどと予定地は `content/game.ts` の `STOVES`・`PLOTS` が名前の持ち主。
 */

import { STOVES } from "@/content/game";
import type { SpotId } from "@/components/island/layout";
import type { IslandDef, Pt } from "./islands/types";

/** あやとの背（ワールド単位）。表紙の島と同じ */
export const AVATAR_H = 60;
/** 歩く速さ（ワールド単位/秒）。表紙の島と同じ */
export const WALK_SPEED = 252;
/*
 * カメラの物差し（描き手 `scene.ts` と、表紙の止まった1枚 `GameIsland.tsx` が同じ数を読む）。
 * 止まった1枚は CSS で同じ位置に置くので、ここを変えたら絵を焼き直す（`tools/sprites/gameposter.mjs`）
 */
/** 主人公の足元が、画面の縦のどこに居るか（0 が上ふち）。上の帯と下の指の両方から離す */
export const FOOT = 0.58;
/** 寄りで、画面の横幅に主人公が何人ぶん入るか（表紙の島の `ACROSS_PHONE` と同じ） */
export const ACROSS = 5.6;
/** 横長の画面では、縦にこれだけの世界を見せる（ワールド単位。段 1 のとき） */
export const SPAN_H = 520;
/** これより幅の狭い枠は「スマホ」（横幅で倍率を決める）。広い枠は縦も見る */
export const PHONE_MAX = 640;

/** これより近づいたら、その遊び場の札（大きいボタン1つ）が出る */
export const REACH = 112;
/** かまどの広場は広いので、広場の中ならどこでも */
export const REACH_KITCHEN = 230;

/** 遊び場（押せば札が開くもの）の種類 */
export type SpotKind = "town" | "market" | "recipe" | "kitchen" | "errand" | "plot";

export type Spot = {
  /** 遊び場の鍵。街は `town:<SpotId>`、予定地は `plot:<id>` */
  id: string;
  kind: SpotKind;
  /** 近づいたかを測る点（入口の前） */
  x: number;
  y: number;
  /** 街の入口なら、どの軒か */
  town?: SpotId;
  /** 予定地なら、どの予定地か */
  plot?: string;
};

export type Geo = ReturnType<typeof makeGeo>;

/** 定義1つから、歩ける所・遊び場・置き場を組む */
export function makeGeo(def: IslandDef) {
  const { shore, sand, river, bridge, kitchen } = def;

  /** 島の輪郭の半径（中心からの角度 a ラジアン。北が 0、時計回り） */
  function shoreRadius(a: number): number {
    const n = shore.radii.length;
    const t = (((a / (Math.PI * 2)) * n) % n + n) % n;
    const i = Math.floor(t);
    const f = t - i;
    const r0 = shore.radii[i];
    const r1 = shore.radii[(i + 1) % n];
    const s = f * f * (3 - 2 * f);
    return r0 + (r1 - r0) * s;
  }
  /** その点が、陸（砂浜の内側から `inset` だけ入った所）か */
  function onLand(x: number, y: number, inset = 0): boolean {
    const dx = x - shore.cx;
    const dy = (y - shore.cy) / shore.squash;
    const a = Math.atan2(dx, -dy);
    return Math.hypot(dx, dy) <= shoreRadius(a) - inset;
  }
  const riverY = (x: number) => (river ? river.y + river.amp * Math.sin(x / river.len) : -1e9);
  /** 川の中か（橋の上は川ではない） */
  function inRiver(x: number, y: number): boolean {
    if (!river) return false;
    if (bridge && Math.abs(x - bridge.x) < bridge.half) return false;
    return Math.abs(y - riverY(x)) < river.half + 8;
  }
  /** 歩いてよい所か（建物の当たりは別に見る） */
  const walkable = (x: number, y: number) => onLand(x, y, sand * 0.45) && !inRiver(x, y);

  /** かまどの広場の入口（北）。ぶどう棚をくぐって入る */
  const kitchenGate = { x: kitchen.x, y: kitchen.y - 158 };
  /**
   * かまどの置き場。**広場のまん中を空けて、輪に並べる**（まん中が遊ぶ人の立つ所）。
   * `STOVES` の並び（開く順）で、**入口に近い口から**開く。開いていない口も布をかけて置いてある
   */
  const stoveAt: Record<string, Pt> = (() => {
    const ring = Array.from({ length: STOVES.length }, (_, i) => {
      const a = -Math.PI / 2 + Math.PI / STOVES.length + (i * Math.PI * 2) / STOVES.length;
      return { x: Math.round(kitchen.x + Math.cos(a) * 190), y: Math.round(kitchen.y + 4 + Math.sin(a) * 112) };
    });
    ring.sort((a, b) => Math.hypot(a.x - kitchenGate.x, a.y - kitchenGate.y) - Math.hypot(b.x - kitchenGate.x, b.y - kitchenGate.y) || a.x - b.x);
    return Object.fromEntries(STOVES.map((s, i) => [s.id, ring[i]]));
  })();
  /** 予定地の置き場。定義の並び（見た日の順）で区画を埋める。区画より多い予定地は置かない */
  const plotAt: Record<string, Pt> = Object.fromEntries(
    def.plots.slice(0, def.lots.length).map((id, i) => [id, def.lots[i]]),
  );
  /** まだ予定地の無い区画（次の予定地のために空けてある） */
  const spareLots = def.lots.slice(def.plots.length);

  const spots: Spot[] = [
    ...(Object.entries(def.town) as [SpotId, { x: number; y: number }][]).map(([id, p]) => ({
      id: `town:${id}`,
      kind: "town" as const,
      town: id,
      x: p.x,
      y: p.y + 34,
    })),
    { id: "market", kind: "market", x: def.market.x, y: def.market.y + 20 },
    { id: "recipe", kind: "recipe", x: def.recipe.x, y: def.recipe.y + 34 },
    { id: "kitchen", kind: "kitchen", x: kitchen.x, y: kitchen.y + 8 },
    { id: "errand", kind: "errand", x: def.errand.x - 8, y: def.errand.y + 46 },
    ...Object.entries(plotAt).map(([id, p]) => ({ id: `plot:${id}`, kind: "plot" as const, plot: id, x: p.x, y: p.y + 56 })),
  ];
  const spotById = (id: string) => spots.find((s) => s.id === id);

  /** 2点のあいだを、川は橋で渡るとして歩く遠さ（ワールド単位） */
  function walkDistance(a: Pt, b: Pt): number {
    if (!river || !bridge) return Math.hypot(a.x - b.x, a.y - b.y);
    const north = (p: Pt) => p.y < riverY(p.x);
    if (north(a) === north(b)) return Math.hypot(a.x - b.x, a.y - b.y);
    const top = { x: bridge.x, y: riverY(bridge.x) - river.half - 10 };
    const bottom = { x: bridge.x, y: riverY(bridge.x) + river.half + 10 };
    const [n, s] = north(a) ? [a, b] : [b, a];
    return Math.hypot(n.x - top.x, n.y - top.y) + (bottom.y - top.y) + Math.hypot(s.x - bottom.x, s.y - bottom.y);
  }

  /**
   * 歩く遠さの表（秒）。数を書き写さずに、置き場からその場で数える。
   * 決め（8秒・15秒・30秒）を超えていないかを、確かめる道具がこれを読む。
   */
  function walkPlan() {
    const sec = (d: number) => Math.round((d / WALK_SPEED) * 10) / 10;
    const sq = { x: def.square.x, y: def.square.y };
    const play = spots.filter((s) => s.kind !== "town");
    const fromSquare = Object.fromEntries(play.map((s) => [s.id, sec(walkDistance(sq, s))]));
    const at = (id: string) => spotById(id)!;
    const loop = sec(
      walkDistance(at("market"), at("kitchen")) + walkDistance(at("kitchen"), at("recipe")) + walkDistance(at("recipe"), at("market")),
    );
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < 360; i++) {
      const a = (i / 360) * Math.PI * 2;
      const r = shoreRadius(a) - sand * 0.45;
      const x = shore.cx + Math.sin(a) * r;
      const y = shore.cy - Math.cos(a) * r * shore.squash;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const across = sec(Math.max(maxX - minX, walkDistance({ x: shore.cx, y: minY }, { x: shore.cx, y: maxY })));
    return { fromSquare, loop, across, spawnToKitchen: sec(walkDistance(def.spawn, at("kitchen"))) };
  }

  return { def, shoreRadius, onLand, riverY, inRiver, walkable, kitchenGate, stoveAt, plotAt, spareLots, spots, spotById, walkPlan };
}
