/**
 * **操作で起きたこと（答えの `got`）の欄の表。**
 *
 * 画面は、ここの欄を1つ残らず「言い方の表」
 * （`site/components/game/v4/screens/reply4.ts` の `SAY_GOT4`）に書く。
 * 欄を足すと、口の部品はこの型に無い欄を返せず、画面は言い方を決めるまで型検査が通らない。
 * 前は `got` が何でも入る形で、市場の取り下げで戻ったコインも、物語の終わりに受け取った中身も、
 * 誰も言わないまま通っていた（2026-12-23 の総点検）。
 *
 * - 経験値は `xp` の1か所。操作の前と後の書類の差を `engine.ts` の `act4` が入れる
 *   （部品ごとの欄を画面が集めない）
 * - コインと品の増減は、画面が答えの前と後の差で1度だけ言う。ここの `coins` は内訳（板に出す数）
 */

import type {Received, Dispatched} from "./travel";
import type {BoostAim} from "./boost";
import type {CookPlay4, Cooked4} from "./parts/cook";
import type {Gathered} from "./gather";
import type {Bought4 as ShopBought4} from "./shop";
import type {Bought4 as ShelfBought4, Unveiled4} from "./shelf";
import type {Dined4, Peeked4} from "./gourmet";
import type {Shot4} from "./photo";
import type {Adopted4, Cared4, Fed4} from "./pet";
import type {Taken4} from "./studio";
import type {Stepped4, Tipped4} from "./story";
import type {WearView4} from "./bookview";
import type {Progress4} from "./engine";
import type {QuestGain4} from "./coop";
import type {Hobby4} from "./shape";

/** 操作で起きたこと。1つの操作は、このうちのいくつかだけを返す */
export type Got4 = {
  /** 進んだもの（島民レベル・デイリー・話の報酬）。`credit` が入れる */
  progress?: Progress4;
  /** 入った趣味の経験値（趣味 → 数）。`act4` が、操作の前と後の差で入れる */
  xp?: Partial<Record<Hobby4, number>>;
  /** 建てている名所に入った分（名所ごと）。`act4` が、起きたことから数えて入れる */
  quest?: QuestGain4[];
  /* 採集・趣味を選ぶ */
  gathered?: Gathered;
  chose?: string;
  /* 旅歩き・時間短縮 */
  sent?: Omit<Dispatched, "did">;
  trip?: Received;
  boost?: BoostAim & {by: "jewel" | "ad"; jewels?: number; ms: number};
  ad?: {ticket: string; waitMs: number};
  ads?: {left: number};
  jewels?: number;
  /* クッキング・レシピ屋・売店 */
  cook?: {stove: number; resumed?: boolean; shown?: number; already?: boolean;
    step?: {i: number; judge: unknown}; play?: CookPlay4};
  cooked?: Cooked4;
  bought?: ShopBought4 | ShelfBought4 |
    {recipe: string; coins: number; story: string};
  ate?: {key: string; gain: number};
  sold?: {key: string; n: number; coins: number};
  used?: {app: string; left: number};
  /* 飲食店・撮影 */
  entered?: {resumed: boolean; id: string};
  answered?: {i: number; pts: number; already: boolean};
  dined?: Dined4;
  peeked?: Peeked4;
  called?: {street: string; at: string};
  started?: {resumed: boolean; id: string};
  shot?: {i: number; star: number | null; already: boolean};
  photo?: Shot4;
  /** 市場。`n` は動いた個数、`want` は買うときに頼んだ個数（売り台に足りないと `n` が少ない） */
  market?: {did: "list" | "cancel" | "buy" | "claim"; n: number;
    key?: string; coins?: number; want?: number; price?: number; id?: string};
  /* ペットの家・着せ替え */
  adopted?: Adopted4;
  cared?: Cared4;
  fed?: Fed4;
  wear?: WearView4;
  /* ショート編集所・名所の布・島の行き来・休む */
  edit?: {added?: number; back?: number; taken?: Taken4};
  unveiled?: Unveiled4;
  region?: {here: string};
  resting?: boolean;
  again?: boolean;
  /* 物語 */
  story?: Stepped4;
  tip?: Tipped4;
  /* 検証用の画面だけの操作 */
  reset?: true;
  ev?: string;
};
