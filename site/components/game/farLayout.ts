/**
 * **引きの並べかた（カメラ・札・HUD の箱）。**（interaction.md 1.4・1.6・2章、`docs/island-game.md` G-82）
 *
 * 引きは島の上に据えたカメラで、9つの入口の家と札がぜんぶ入る大きさ。札は画面に固定した HTML。
 * ここは「枠の大きさと HUD の箱から、カメラの中心・倍率と、札の矩形を解く」だけの純関数で、
 * 3か所が同じ答えを読む——眠りの1回（`FAR_BOOT`。描画の前の小さな `<script>`）・起きたあとの
 * 島の枠（`GameLive.tsx`。実測の HUD で解き直す）・描き手（`scene.ts` の `setFar`）。
 *
 * ## `farLayout` は外の名前を1つも読まない
 *
 * `FAR_BOOT` は `farLayout` の本体の字（`toString()`）をそのまま `<script>` に焼く。だから関数の中から
 * import した名前・このモジュールの定数・ほかの関数を読むと、焼いた字の中で名前が無くなって壊れる
 * （本番の圧縮で名前が替わっても同じ）。数は全部 `FarIn.k`（`layout.ts` の1か所の定数を `farIn()` が詰める）で受け取る。
 * 補助の関数は本体の中に書く。展開（`...`）など、ビルドが外の補助を差し込む書きかたも使わない。
 *
 * ## 契約の仮（0053 の作り直し・interaction.md 7.0）
 *
 * 型と関数の形は決まり。**中身はまだ素朴な仮**で、包み C が 1.4 のカメラ・2.2 の札の逃がし・よけに入れ替える。
 * 仮のあいだの答え: 倍率は 1.4 の式、中心は島の外形のまん中、札は既定の位置（当たりを見ない）。
 */

import { PLACES } from "@/components/island/layout";
import {
  FAR_EDGE,
  FAR_MARGIN,
  FAR_MIN,
  FAR_NUDGE,
  FAR_PLATE,
  FAR_WEST_LEAN,
  PHONE_MAX,
  PLATE_H,
  SIGN_PX_FAR,
} from "./layout";
import type { IslandDef, Rect } from "./islands/types";

/** HUD の箱の名前（interaction.md 1.6 の表の行） */
export type HudKey = "logo" | "say" | "today" | "menu" | "islandMap" | "walk";
/** HUD の箱（枠の左上からの px の [左, 上, 右, 下]）。出していない箱は無い */
export type Hud = Partial<Record<HudKey, Rect>>;

/** `farLayout` が読む数。`layout.ts` の定数を `farIn()` が名前のまま詰める */
export type FarK = {
  PHONE_MAX: number;
  FAR_MIN: number;
  FAR_MARGIN: number;
  FAR_WEST_LEAN: number;
  FAR_EDGE: number;
  SIGN_PX_FAR: { phone: number; wide: number; floor: number };
  PLATE_H: { phone: number; wide: number };
  FAR_PLATE: {
    minW: number;
    pad: number;
    tapH: number;
    gap: number;
    hudGap: number;
    edge: number;
    artGap: number;
    lift: number;
    maxLead: number;
    leadLine: number;
    placePx: number;
    placeH: number;
  };
  FAR_NUDGE: { step: number; max: number };
};

/** 入口の家1軒（R-20 の順）。art は家の絵の矩形（ワールド単位） */
export type FarHouse = { id: string; label: string; x: number; y: number; h: number; art: Rect; anchor: "roof" | "below" };
/**
 * 札の当たりの相手（遊びの場所・予定地・ツリー・初日から在る橋）。art はワールド単位。
 * 絵が届いたら art.json の w・h・anchor から出す（layout の仮の矩形と違うことがある。例: 町の木の橋は
 * layout_check.py が背 76 単位（artW+14）で数え、目録 assets.json は背 92）
 */
export type FarOther = { id: string; kind: "play" | "plot" | "tree" | "bridge"; art: Rect; label?: string };

export type FarIn = {
  k: FarK;
  /** 島の外形（ワールド単位） */
  box: Rect;
  /** スマホで西へ寄せる上限（単位。`IslandDef.far.westLean`） */
  lean: number;
  houses: FarHouse[];
  others: FarOther[];
};

/** 解いた札1枚。rect は枠の左上からの px。lead は札のまん中から家の札の点までの長さ（px） */
export type FarPlate = { id: string; kind: "door" | "place" | "edge"; rect: Rect; lead: number; forced?: boolean };

export type FarOut = {
  /** カメラの中心（ワールド単位）と倍率（px/単位）。世界→画面は sx = (x − cx)·s + W/2、sy = (y − cy)·s + H/2 */
  cx: number;
  cy: number;
  s: number;
  /** 入口の札の字（px） */
  font: number;
  /** 解くのに使った HUD の箱（実測を渡したときはそれ、無ければ 1.6 の表） */
  hud: Hud;
  plates: FarPlate[];
};

/**
 * 引きを解く。**外の名前を読まない閉じた関数**（`FAR_BOOT` がこの字を焼く。頭のコメント）。
 * hud を渡さなければ 1.6 の表の箱で解く（眠りの1回）。guide は案内の行き先（遊びの場所の鍵。ふちの札に使う）
 */
export function farLayout(inp: FarIn, W: number, H: number, hud?: Hud | null, guide?: string | null): FarOut {
  const k = inp.k;
  const phone = W < k.PHONE_MAX;

  /* 1.6 の表（CSS と同じ数）。実測が届くまでの箱 */
  function table(): Hud {
    const t: Hud = {};
    if (phone) {
      t.logo = H < 560 ? [0, 0, 140, 74] : [0, 0, 250, 122];
      if (H >= 640) t.say = [0, 122, 262, 178];
      t.today = [0, H - 66, W, H];
      t.menu = [W - 72, 0, W, 92];
      t.islandMap = H >= 640 ? [W - 72, 92, W, 156] : [W / 2 + 62, H - 130, W / 2 + 118, H - 74];
      t.walk = H >= 640 ? [W / 2 - 100, H - 130, W / 2 + 100, H - 74] : [W / 2 - 118, H - 130, W / 2 + 54, H - 74];
    } else {
      t.logo = H < 640 ? [0, 0, 156, 82] : [0, 0, 300, 146];
      if (H >= 640) {
        t.say = [0, 146, 334, 218];
        t.today = [0, 218, 334, 296];
      }
      t.menu = [W - 88, 0, W, 108];
      t.islandMap = [W - 88, 108, W, 176];
      t.walk = [W / 2 - 140, H - 84, W / 2 + 140, H - 28];
    }
    return t;
  }
  const box = hud || table();

  /* 倍率（1.4）。仮: 中心は島の外形のまん中（街の帯の寄せ・西への寄せ・よけは包み C が入れる） */
  const bw = inp.box[2] - inp.box[0];
  const bh = inp.box[3] - inp.box[1];
  const s = phone ? k.FAR_MIN : Math.max(Math.min(W / (bw * k.FAR_MARGIN), H / (bh * k.FAR_MARGIN)), k.FAR_MIN);
  const cx = (inp.box[0] + inp.box[2]) / 2;
  const cy = (inp.box[1] + inp.box[3]) / 2;
  const sx = (x: number) => (x - cx) * s + W / 2;
  const sy = (y: number) => (y - cy) * s + H / 2;

  /* 札（2.1 の既定の位置）。仮: 当たりを見ない */
  const P = k.FAR_PLATE;
  const font = phone ? k.SIGN_PX_FAR.phone : k.SIGN_PX_FAR.wide;
  const ph = phone ? k.PLATE_H.phone : k.PLATE_H.wide;
  const plates: FarPlate[] = [];
  for (let i = 0; i < inp.houses.length; i++) {
    const h = inp.houses[i];
    const w = Math.max(P.minW, h.label.length * font + P.pad);
    const x0 = sx(h.x) - w / 2;
    const top = h.anchor === "roof" ? sy(h.y - h.h) - P.lift - ph : sy(h.y) + P.lift;
    plates.push({ id: h.id, kind: "door", rect: [x0, top, x0 + w, top + ph], lead: 0 });
  }
  /* 遊びの場所の小さい札は広い枠だけ（2.3）。仮: 絵の上に置くだけで、入らなくても落とさない */
  if (!phone) {
    for (let i = 0; i < inp.others.length; i++) {
      const o = inp.others[i];
      if (o.kind !== "play" || !o.label) continue;
      const w = Math.max(P.minW, o.label.length * P.placePx + P.pad);
      const x0 = sx((o.art[0] + o.art[2]) / 2) - w / 2;
      const top = sy(o.art[1]) - P.lift - P.placeH;
      plates.push({ id: o.id, kind: "place", rect: [x0, top, x0 + w, top + P.placeH], lead: 0 });
    }
  }
  /* guide（案内の行き先のふちの札）は仮では出さない */
  void guide;
  return { cx, cy, s, font, hud: box, plates };
}

/** 1.6 の表の HUD の箱（実測が無いときの値）。`farLayout` の中の表をそのまま返す */
export function hudRects(W: number, H: number): Hud {
  return farLayout({ k: farK(), box: [0, 0, 1, 1], lean: 0, houses: [], others: [] }, W, H).hud;
}

/** `layout.ts` の定数を `FarIn.k` に詰める */
function farK(): FarK {
  return { PHONE_MAX, FAR_MIN, FAR_MARGIN, FAR_WEST_LEAN, FAR_EDGE, SIGN_PX_FAR, PLATE_H, FAR_PLATE, FAR_NUDGE };
}

/**
 * 島の定義から、引きを解く入力を作る（家の絵の矩形・ツリー・遊びの場所・予定地・初日の橋）。
 * 名前は `PLACES`（R-20 の順）が持つ。仮: 遊びの場所の絵の矩形は立つ所のまわりの素朴な箱
 */
export function farIn(def: IslandDef): FarIn {
  const houses: FarHouse[] = [];
  for (const p of PLACES) {
    const h = def.town[p.id];
    if (!h) continue;
    const fw = h.footprint.w;
    houses.push({ id: p.id, label: p.label, x: h.x, y: h.y, h: h.h, art: [h.x - fw / 2, h.y - h.h, h.x + fw / 2, h.y], anchor: h.signAnchor });
  }
  const around = (x: number, y: number, w: number, h: number): Rect => [x - w / 2, y - h, x + w / 2, y];
  const others: FarOther[] = [
    { id: "kitchen", kind: "play", label: "かまどの広場", art: around(def.kitchen.x, def.kitchen.y, def.kitchen.rx * 2, def.kitchen.ry * 2) },
    { id: "market", kind: "play", label: "市場", art: around(def.market.x, def.market.y, def.market.len, 110) },
    {
      id: "recipe",
      kind: "play",
      label: "レシピ屋",
      art: around(def.recipe.x, def.recipe.y, def.recipe.footprint.w, def.recipe.h),
    },
    { id: "errand", kind: "play", label: "冒険の入口", art: around(def.errand.x, def.errand.y, 120, 122) },
    ...def.plotSites.map((p): FarOther => ({ id: `plot:${p.id}`, kind: "plot", art: around(p.x, p.y, p.w, p.h) })),
    ...def.bridges.filter((b) => b.dayOne).map((b): FarOther => ({ id: b.id, kind: "bridge", art: around(b.x, b.y, b.artW, 76) })),
  ];
  if (def.centerpiece) {
    const c = def.centerpiece;
    others.push({ id: "square", kind: "tree", art: around(c.x, c.y, c.w, c.h) });
  }
  return { k: farK(), box: def.far.box, lean: def.far.westLean, houses, others };
}

/**
 * 眠りの1回に焼く字（`GameIsland.tsx` が `<script>` に出す。interaction.md 1.11）。`farLayout` の本体そのもの。
 * 仮: 字を持つだけ（焼く・CSS 変数に書く小さな前後の字は包み C が足す）
 */
export const FAR_BOOT: string = String(farLayout);
