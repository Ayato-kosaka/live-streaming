/**
 * **島の中で遊びを起こすための差し込み口（型だけ）。**（決定の記録 0135・画面の仕様 VU-102〜VU-106）
 *
 * 美食家・料理・名所写真家は、別の画面を開かず、歩いている島の中で始まって終わる。3つの遊びは描き手（`../../scene.ts`）と
 * 島の画面（`../Isle4.tsx`）を触らず、この口だけで、島に物を置き、主人公を動かし、カメラを寄せる。
 *
 * - 中身は `core.ts`（描き手が `scene.stage()` で返す）。使い手ごとに1つもらい、使い終わったら `dispose()`（`World4.tsx` が
 *   呼ぶ）。**置いた物・外し忘れた `tick`・歩きの止め・カメラは、`dispose` でぜんぶ元に戻る**（1つの遊びが落ちても、
 *   島が止まったままにならない）
 * - 長さの単位は島の単位（主人公の背が 60・歩く速さが1秒に 110）。`y` は下へ増え、物の `y` は足元
 */

import type { Container, Sprite, Texture } from "pixi.js";

export type P4 = { x: number; y: number };

/**
 * 主人公の体の動き。
 *
 * | 名前 | 見え方 | 終わり |
 * | --- | --- | --- |
 * | `look` | 振り向く | 0.5秒 |
 * | `notice` | 小さく跳ねて見上げる | 0.8秒 |
 * | `peek` | 背伸びして窓をのぞきこむ | 1.3秒 |
 * | `panic` | 頭を抱えて慌てる | 1.2秒 |
 * | `toss` | 振りかぶって、材料が手から `to` へ飛ぶ（`art`） | 0.7秒 |
 * | `swing` | 鍋・フライ返し・ほうきを振る（`hold`） | 0.9秒 |
 * | `lift` | 受けて、頭の上へ掲げる（`art`） | 1.4秒 |
 * | `down` | 肩を落とす（`hold: "plate"` と `art` で、皿を手元で見つめる） | 1.4秒 |
 * | `aim` | カメラを構える（`to` へ向ける） | `stop()` まで |
 * | `sit` | 椅子に座る | `stand` か `stop()` まで |
 * | `eat` | 座ったまま、匙をひと口ずつ運ぶ | 1.24秒（2口） |
 * | `hmm` | 座ったまま、首をかしげる（ちがった） | 0.95秒 |
 * | `yum` | 座ったまま、笑ってはずむ（合っていた） | 0.9秒 |
 * | `tend` | 火のそばで待つ（スマホとパソコンを持たない立ち姿。`hold` でフライ返し） | `stop()` まで |
 * | `stand` | 立つ（座る・構えるを終える） | 0.25秒 |
 */
export type Motion4 = "look" | "notice" | "peek" | "panic" | "toss" | "swing" | "lift" | "down" | "aim" | "sit" | "eat" | "hmm" | "yum" | "tend" | "stand";
/** 手に持つ物（絵を読まずに描く） */
export type Hold4 = "pan" | "turner" | "camera" | "plate" | "broom";

export type MotionOpt4 = {
  /** 向く先・投げる先・構える先（世界の点）。手に物を持つ動きは、かならず横を向いて、体の手前に物を出す */
  to?: P4;
  /** 手に持つ物（`swing` は無ければ鍋、`lift`・`sit`・`eat` は無ければ皿、`aim` はカメラ） */
  hold?: Hold4 | null;
  /** 持つ物に載せる絵・投げる絵（投げるときは並びで渡すと、順に飛ぶ） */
  art?: string | readonly string[] | null;
  /** 長さ（ミリ秒）。`Infinity` は `stop()` まで続ける */
  ms?: number;
  /** `sit` で、椅子も描く（置き物の椅子に座るときは false） */
  seat?: boolean;
  /** 投げた絵が着いたとき（1つごと） */
  onLand?: () => void;
};
export type Moving4 = {
  /** 終わった（歩き出した・次の動きに替わった・`stop` も含む）ときに解ける */
  done: Promise<void>;
  stop: () => void;
  /** 向ける先を替える（`aim` の構えたまま追う） */
  to: (p: P4) => void;
  /** 手の物だけを消す（体の動きは続ける。持っていた物が崩れた・飛んでいった） */
  drop: () => void;
};

export type ShotOpt4 = {
  /** 画面のまん中に置く点。動く物を追うなら関数で渡す */
  at: P4 | (() => P4);
  /** いつもの近景の何倍か（1 はそのまま・2 は寄る・0.5 は引く）。既定 1 */
  zoom?: number;
  /** この広さ（単位）が入るまで引く（`zoom` より引くときだけ効く） */
  fit?: { w: number; h: number };
  /** `at` を画面の縦のどこに置くか（0 上・1 下）。下に選び口が出ているなら 0.38 くらい。既定 0.5 */
  fy?: number;
  /** `at` を画面の横のどこに置くか（0 左・1 右）。横向きで、右に選び口や名前が出ているなら 0.24 くらい。既定 0.5 */
  fx?: number;
  /** 寄せる長さ（ミリ秒）。既定 380 */
  ms?: number;
  /** 帯・元気・ボタン・スティックを残すか。既定 false（引っ込める） */
  hud?: boolean;
};

export type Point4 = { type: "down" | "move" | "up" | "cancel"; id: number; /** 世界の点 */ x: number; y: number; /** 島の枠の中の px */ sx: number; sy: number };
/** 画面の外の点を、ふちに寄せた答え。`out` が false なら画面の中（`x`・`y` はその点のまま） */
export type Edge4 = { out: boolean; /** 島の枠の中の px */ x: number; y: number; /** ふちから見た向き（ラジアン。右が 0・下が正） */ angle: number; /** 主人公から点までの世界の距離 */ far: number };
/**
 * 毎フレーム呼ぶもの。`lite` は、軽くした段か動きを減らす設定（粒を減らし、流れる物は止めた1枚にする。灯り・合図・影は消さない）。
 * `calm` は動きを減らす設定だけ
 */
export type Tick4 = (dt: number, now: number, lite: boolean, calm: boolean) => void;

export interface Stage4 {
  /**
   * 遊びの物を入れる容れ物。`under` は人と建物より下（影・灯りの輪・足元の光）、`over` は全部より上。
   * `things` は建物・人と同じ容れ物で、足元の `y`（`zIndex`）で前後する。**`things` へ足すのは `put` を使う**（片づけを忘れない）
   */
  layer(l: "under" | "things" | "over"): Container;
  /** 島に物を1つ置く（`things` なら `zIndex = y`。既定は物の `y`）。返す関数で消す */
  put<T extends Container>(obj: T, l?: "under" | "things" | "over", y?: number): () => void;
  /** 絵を1枚、足元を (x, y) にして置く。読めるまで何も描かない（割れた印を出さない）。`h` は島での背 */
  sprite(url: string, o: { x: number; y: number; h: number; layer?: "under" | "things" | "over"; flip?: boolean; anchor?: [number, number]; z?: number }): Sprite;
  /** 絵を読む（読めなければ null）。`h` は島での背（渡すと、要る細かさだけを持つ） */
  tex(url: string, h?: number): Promise<Texture | null>;

  /** 毎フレーム。返す関数で外す */
  tick(fn: Tick4): () => void;
  /** 粒を減らす段か（`Tick4` の `lite` と同じ） */
  lite(): boolean;
  /** 動きを減らす設定か */
  calm(): boolean;

  toScreen(p: P4): P4;
  toWorld(p: P4): P4;
  /** 画面に映っているか（`pad` は世界の単位の余白。負なら内側） */
  inView(p: P4, pad?: number): boolean;
  edge(p: P4): Edge4;
  /** 帯・元気・ボタンに隠れない広さ（島の枠の中の px。`x` を渡すと、左右の丸いボタンの列の下まで空ける）。引っ込んでいるあいだは、画面いっぱいに近い */
  safe(x?: number): { x0: number; y0: number; x1: number; y1: number };
  /** 画面の倍率（px／単位） */
  scale(): number;
  /** 島の枠の大きさ（px） */
  size(): { w: number; h: number };

  /** 画面に出ている住人（立っている人・話している人は除く）。島の人のひとことを、その人の頭の上に出すため */
  folk(): readonly { id: string; x: number; y: number }[];
  me(): { x: number; y: number; dir: "side" | "front" | "back"; left: boolean; walking: boolean };
  /** 主人公を、その点の方へ向ける */
  face(p: P4): void;
  /** 主人公を歩いて行かせる。着いたら true、途中で止まったら（本人が歩き出した・板が開いた）false */
  goTo(p: P4): Promise<boolean>;
  body(kind: Motion4, opt?: MotionOpt4): Moving4;
  /**
   * 主人公から点までの、道の上の歩く秒。主人公が 40 単位動くまで前の答えを返すので、毎フレーム呼んでよい
   * （はじめて聞いた点は、道を引くまで、まっすぐの距離から見積もった秒）
   */
  reach(p: P4): number;

  /**
   * カメラの見せ場。返す関数で主人公へ戻す（`ms` は戻す長さ）。呼び直すと、いまの画からそのまま次の画へ動く。
   * 会話・板が開いたら、その場でいつもの近景に戻り、閉じたら続きに戻る（戻す関数を呼び終えていれば戻らない）。
   * 動きを減らす設定では、カメラを動かさず、画をふわっと替える。見せ場のあいだ、主人公は指では歩かない
   */
  shot(o: ShotOpt4): (ms?: number) => void;
  /**
   * **歩きながら、画を少しだけ寄せる。** まん中の x・上の端 `top`・幅 `w` の物が、帯と元気の下・画面の左右の内に入るまで
   * （上限 120 単位）。見せ場（`shot`）と違い、歩きも決めるボタンも止めない。`null` で戻す
   */
  lean(b: { x: number; top: number; w: number } | null): void;
  /**
   * **高い所からの眺め。** `over` に置いた眺めの手前に、主人公だけを出す（建物・人・足あとは描かない）。`false` で元の
   * 並びに戻す。塔の上のように、島の別の高さに立つ場面だけが使う
   */
  aloft(on: boolean): void;
  /** 歩き・遊び場の的・住人の「話す」を止める（`goTo` は効く）。使い手ごとに数え、全員が外したら戻る */
  lock(on: boolean): void;
  /** 帯・元気・ボタン・スティックを出しておくか。`false` で引っ込める（カメラは動かさない）・`true` で戻す */
  hud(on: boolean): void;
  /** この口が片づくときに呼ぶ（遊びの部品が外れた・島から引いた）。返す関数で外す */
  onGone(fn: () => void): () => void;
  /** 島に置いた指を、世界の点で受ける。返す関数で外すと、いつもの島に戻る */
  pointer(fn: (e: Point4) => void): () => void;
}

/** 描き手と `World4.tsx` のあいだだけの口（遊びは使わない） */
export interface StageScope4 extends Stage4 {
  /** 気配が届いているあいだ、物語の足あと・矢印を3割の濃さにする。`off` は消す（選び口の皿に重なるとき）。`play` は濃さは同じで、通りすがりの人も透かす */
  dim(on: boolean | "off" | "play"): void;
  dispose(): void;
}
