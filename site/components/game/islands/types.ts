/**
 * **遊びの定義の形。** 島ごとに違うもの（並び・絵・街の入口と遊びの場所の置き場・予定地・飾り）は
 * この形の1つにまとめ、遊びの仕組み（歩く・おつかい・かまど・市場・図鑑・時短）は全部の島で同じ
 * 描き手（`scene.ts`）と板を使う（`docs/island-game.md` G-10、決定の記録 0051 決定1）。
 *
 * 次の章の島を遊べるようにするときは、`balkans.ts` と同じ形のファイルを1つ足して
 * `index.ts` の表に1行足す。描き手は触らない。
 *
 * ## 数の単位
 *
 * ワールド単位（あやとの背が 60）。家の `h` は屋根のてっぺんまでの背。
 * 絵の鍵（`art`）は `art.ts` の `ART`、家の絵（`sprite`）は表紙の島のスプライト
 * （`site/public/sprites/`）の名前。
 */

import type { SpotId } from "@/components/island/layout";

export type Pt = { x: number; y: number };

/** その辺にありそうな家1軒（G-37）。札と小物1つで、どこへの入口かを見せる */
export type HouseDef = {
  /** 足元（家の正面のまん中の地面） */
  x: number;
  y: number;
  /** 家の絵（表紙の島のスプライトの名前） */
  sprite: string;
  /** 屋根のてっぺんまでの背 */
  h: number;
  flip?: boolean;
  /** 軒先の小物（郵便受け・地球儀・屋台の日よけ…）。足元からのずれと背 */
  prop?: { sprite: string; dx: number; dy: number; h: number; flip?: boolean };
};

/** 置き物1つ（飾り・平らな地面の絵）。`art` は `art.ts` の `ART` の鍵 */
export type PropDef = {
  art: string;
  x: number;
  y: number;
  /** 当たり（歩いて通り抜けない半径。0 なら通り抜ける） */
  r?: number;
  flip?: boolean;
  /** 遊び場の鍵（押したらそこへ歩く） */
  spot?: string;
};

/** 道。点の列を太い線で結ぶ（地面に描くだけ。歩くのはどこでもよい） */
export type PathDef = { pts: [number, number][]; w: number; kind: "dirt" | "stone" };

/** 最初の1枚（軽い絵）。描き手が届くまで、この絵が島の代わりに出る（G-83） */
export type PosterDef = {
  /** 絵の道 */
  src: string;
  /** 絵が写しているワールドの範囲 */
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** 1ワールド単位あたりの画素 */
  res: number;
};

export type IslandDef = {
  /** 章の slug。口の島の鍵（`GAME_ISLAND`）と同じ */
  key: string;
  /** 世界の広さ（海を含む） */
  world: { w: number; h: number };
  /** 島（砂浜のいちばん外）。中心と16方位の半径（北から時計回り）。縦はつぶす */
  shore: { cx: number; cy: number; squash: number; radii: readonly number[] };
  /** 砂浜の幅 */
  sand: number;
  /** 島を東西に流れる川（無い島は null）。渡れるのは橋だけ */
  river: { y: number; amp: number; len: number; half: number } | null;
  bridge: { x: number; half: number } | null;
  /** 町の広場 */
  square: { x: number; y: number; rx: number; ry: number };
  /** 降り立つところ（最初の1枚もここを写す） */
  spawn: Pt;
  /** 街の9つの入口（G-84）。名前・行き先は `PLACES` が持ち、ここは置き場と絵だけ */
  town: Record<SpotId, HouseDef>;
  /** レシピ屋（その辺にありそうな家。G-37） */
  recipe: HouseDef;
  /** 市場の通り */
  market: Pt;
  /** かまどの広場（輪に並べる） */
  kitchen: { x: number; y: number; rx: number; ry: number };
  /** 冒険の入口（おつかいの小鳥） */
  errand: Pt;
  /**
   * 予定地の置き場。**まだ無い予定地のぶんも先に置いておく**（G-84: あとから継ぎ足さない）。
   * `PLOTS` を見た日の順に、ここの順で埋める
   */
  lots: Pt[];
  /** この島の予定地（`PLOTS` の id）。並びの順に `lots` を埋める */
  plots: readonly string[];
  /** 平らな地面の絵（石だたみ・敷石・水路）。人や物より必ず下 */
  ground: PropDef[];
  /** 平らな絵のうち、歩いて入れない所 */
  blocks: { x: number; y: number; r: number }[];
  /** 立っている飾り */
  decor: PropDef[];
  /** ぶどう棚・電球の綱は柱だけが当たる。足元から柱までの横の距離 */
  posts: Record<string, number[]>;
  paths: PathDef[];
  /** 地面に描く前庭（土の楕円） */
  yards: { x: number; y: number; rx: number; ry: number }[];
  /** 木と茂み。種つきで毎回同じ所に */
  trees: {
    seed: number;
    /** 木の本数・茂みと花の数・浜の岩の数 */
    count: number;
    small: number;
    rocks: number;
    kinds: string[];
    smallKinds: string[];
    /** 木を植えない楕円（町・遊び場のまわり） */
    clear: { x: number; y: number; rx: number; ry: number }[];
  };
  /** 寄せ引きの段と、降り立ったときの段 */
  zooms: readonly number[];
  zoomStart: number;
  /** 最初の1枚。スマホ（幅 480 まで）と、それより広い画面 */
  poster: { phone: PosterDef; wide: PosterDef };
};
