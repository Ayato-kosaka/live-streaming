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
import { AYATO_H_PX, AYATO_W } from "@/lib/ayatoArt";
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
/**
 * 主人公の足元が、画面の縦のどこに居るか（0 が上ふち）。上の帯と下の指の両方から離す。
 * 0053 では 0.62（interaction.md 1.5）。**契約ではいまの 0.58 のまま**にした——いまの広い枠の止まった1枚は
 * この数で置いていて、0.62 にすると 1280×688 の上ふちに 15px の隙間が出るため。寄りのカメラを作り直す回に替える
 */
export const FOOT = 0.58;
/** 寄りで、画面の横幅に主人公が何人ぶん入るか（表紙の島の `ACROSS_PHONE` と同じ） */
export const ACROSS = 5.6;
/** @deprecated 横長の画面で縦に見せる世界（段 1 のとき）。寄せ引きの段と一緒に消える。代わりは `SPAN_H_NEAR` */
export const SPAN_H = 520;
/** これより幅の狭い枠は「スマホ」（横幅で倍率を決める）。広い枠は縦も見る */
export const PHONE_MAX = 640;
/**
 * カメラの物差し。「画面の横幅に主人公が何人ぶん入るか」の**主人公の横幅**（ワールド単位）。
 * 遊ぶ人の姿は人によって違うので、姿では決めない。表紙の島のあやと（背 60）の横幅で固定する
 */
export const FIGURE_W = (AVATAR_H * AYATO_W) / AYATO_H_PX;

/*
 * ---------------------------------------------------------------- 0053 の引きと寄り（interaction.md 1.4〜1.6・2章・4章）
 *
 * **カメラ・札・会話の数は、ここの1か所に置く**（G-82・decisions 2章）。引きの並べかた（`farLayout.ts`）は
 * ここを import せず、`farIn()` が `FarIn.k` に詰めて渡す（`FAR_BOOT` に入る関数は外の名前を読めないため）。
 */
/** 寄りで、広い枠の縦に見せる世界（ワールド単位）。1280×688 であやと 約147px（k ≈ 0.26。decisions 2章） */
export const SPAN_H_NEAR = 280;
/** 焦点の建物の屋根を入れるため、足元を下げてよい上限（持ち上げ。interaction.md 1.5） */
export const NEAR_LIFT_MAX = 0.8;
/** 会話中の足元の割合。板が下3割を覆うので、2人を上の6割に置く（interaction.md 4.7） */
export const FOOT_TALK = 0.5;
/** 寄りの札（Pixi・軒）の字の大きさ（画面の px で一定。interaction.md 1.5） */
export const SIGN_PX_NEAR = { phone: 16, wide: 17 } as const;
/** 引きの倍率の下限（px/単位）。これより引かない */
export const FAR_MIN = 0.4;
/** 広い枠で島ぜんぶを入れるときの外周の余白（8%） */
export const FAR_MARGIN = 1.08;
/** スマホの引きで、川と石の橋を入れるために西へ寄せる上限（単位）。島ごとの値は `IslandDef.far.westLean` */
export const FAR_WEST_LEAN = 70;
/** 引きで、島の幅が枠に入るかを測るときに残す px（interaction.md 1.4 の EDGE） */
export const FAR_EDGE = 16;
/** 引きの札の字（px）。入らない枠だけ floor まで下げる */
export const SIGN_PX_FAR = { phone: 14, wide: 15, floor: 13 } as const;
/** 引きの札の高さ（px） */
export const PLATE_H = { phone: 26, wide: 28 } as const;
/** 引きの札の置きかた（px。interaction.md 2.1〜2.3） */
export const FAR_PLATE = {
  /** 札の幅 = max(minW, 字数 × 字 + pad) */
  minW: 48,
  pad: 16,
  /** 押せる面の縦 */
  tapH: 48,
  /** 札どうし・HUD・枠のふち・ほかの絵との間（これ未満は当たり） */
  gap: 4,
  hudGap: 2,
  edge: 8,
  artGap: 2,
  /** 屋根の上・足元の下に空ける間 */
  lift: 4,
  /** 札のまん中から家の札の点までの長さの上限と、引き出し線を引く長さ */
  maxLead: 108,
  leadLine: 24,
  /** 遊びの場所の小さい札（広い枠だけ）の字と高さ */
  placePx: 13,
  placeH: 24,
} as const;
/** 引きのよけ（札・家の絵が HUD に掛かるときに動かす px。step きざみで max まで） */
export const FAR_NUDGE = { step: 2, max: 398 } as const;
/** 住人と話せる近さ（単位。`hypot(dx, dy·1.4)`） */
export const TALK_REACH = 56;
/** 引き↔寄りの切り替えの長さ（ミリ秒。動きを減らす設定では 0） */
export const TRANSITION_MS = 400;
/** A* の格子（単位）。24 だと幅 32 の北の歩み板に格子の中心が乗らないことがある */
export const CELL = 16;

/** 寄りの倍率（px/単位）。スマホは横幅で、広い枠は縦も見る（interaction.md 1.5） */
export function sNear(W: number, H: number): number {
  const byW = W / (FIGURE_W * ACROSS);
  return W < PHONE_MAX ? byW : Math.min(byW, H / SPAN_H_NEAR);
}

/** 岸の雪の土手の幅（単位）。いまの川の形は土手を持たないので、仮にここで持つ（`RiverDef.bank` に移る） */
const RIVER_BANK = 18;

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
  /** @deprecated いまの川（正弦）の中心線。包み A が折れ線の川に替えるときに消す。新しく書くところは `riverDist` を使う */
  const riverY = (x: number) => (river ? river.y + river.amp * Math.sin(x / river.len) : -1e9);
  /**
   * 川の中心線への最短距離と、その所の川幅（interaction.md 6.2）。
   * 仮: いまの川（正弦）の縦の差と、いまの当たりの幅（half + 8）で答える。包み A が折れ線に替える
   */
  function riverDist(x: number, y: number): { d: number; w: number } {
    if (!river) return { d: Infinity, w: 0 };
    return { d: Math.abs(y - riverY(x)), w: (river.half + 8) * 2 };
  }
  /** 水の中か（橋の下も水。歩けるかは `walkable` が橋と合わせて見る） */
  function inRiver(x: number, y: number): boolean {
    const r = riverDist(x, y);
    return r.d < r.w / 2;
  }
  /** 岸の土手を含めて川か（木と飾りを避ける） */
  function inBank(x: number, y: number): boolean {
    const r = riverDist(x, y);
    return r.d < r.w / 2 + RIVER_BANK;
  }
  /** 建った予定地（`setOpen` で受ける）。橋の開け閉めに使う */
  let open: Record<string, boolean> = {};
  /** 建った予定地を受け、渡れる橋を替える（`scene.setView` から呼ぶ） */
  function setOpen(built: Record<string, boolean>) {
    open = built;
  }
  /** 開いている橋（`dayOne` か、`plot` が建った橋）の板の帯の上か。両端を結ぶ線から walkW/2 以内 */
  function onBridge(x: number, y: number): boolean {
    for (const b of def.bridges) {
      if (!b.dayOne && !(b.plot && open[b.plot])) continue;
      const [[ax, ay], [bx, by]] = b.ends;
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(x - (ax + dx * t), y - (ay + dy * t)) < b.walkW / 2) return true;
    }
    return false;
  }
  /** 歩いてよい所か（建物の当たりは別に見る） */
  const walkable = (x: number, y: number) => onLand(x, y, sand * 0.45) && (!inRiver(x, y) || onBridge(x, y));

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
  /** @deprecated まだ予定地の無い区画。0053 では空き地（`reservedSites`）を割り当てるまで描かないので、統合の最後に消す */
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

  return {
    def,
    shoreRadius,
    onLand,
    riverY,
    riverDist,
    inRiver,
    inBank,
    onBridge,
    setOpen,
    walkable,
    kitchenGate,
    stoveAt,
    plotAt,
    spareLots,
    spots,
    spotById,
    walkPlan,
  };
}
