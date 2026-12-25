/**
 * **島の中で始まって終わる3つの遊びの並び。**（決定の記録 0134・画面の仕様 VU-102〜VU-106）
 *
 * 1つの遊びは1つの箱（`gourmet/`・`cook/`・`photo/`）に閉じる。描き手と島の画面は、この並びだけを見る。
 * `ready: false` のあいだ、その遊びはいままでの画面のまま（途中で出しても壊れない）。`true` にすると:
 *
 * - その遊びの点（`ownerOf4`）の決めるボタンと、押したときにすることは `act` に聞く（いままでの板は開かない）
 * - 板を開いていた所（物語・メニュー・ログインのあと）は、その場所への道を出す（`PLACE_OF4`）
 * - 近景のあいだ、`Layer` をいつも置く
 */

import type { ComponentType } from "react";
import type { ExtraSpot } from "../../scene";
import type { Body4, Res4, View4 } from "../api4";
import type { Goal4 } from "../goal4";
import type { Board4 } from "../slot4";
import type { PlayId4 } from "./tier4";
import type { Stage4 } from "./stage";
import { gourmet4 } from "./gourmet";
import { cook4 } from "./cook";
import { photo4 } from "./photo";

export type { PlayId4 } from "./tier4";

export type PlayProps4 = {
  /** 島への差し込み口（この遊びだけの分。部品が外れると、置いた物・カメラ・歩きの止めは自分で元に戻る） */
  stage: Stage4;
  view: View4;
  /** 口へ1つ送り、答えを受け取る（経験値・達成の知らせは島の画面が出す。場面のあいだの知らせは、終わるまで待つ）。断りの字は自分で出す */
  call: (body: Body4) => Promise<Res4>;
  /** 口へ1つ送る（断りの1行も島の画面が出す） */
  send: (body: Body4) => Promise<Res4>;
  /** 撮影の台か */
  mock: boolean;
  /** 会話・帳面・メニュー・ページ隠れ・ほかの遊びの場面のあいだ true（遊びを止める。終わらせない） */
  away: boolean;
  /** 帳面を開く（図鑑・写真のクエストなど。3つの遊びの板の名前を渡すと、その場所への道が出る） */
  open: (board: Board4) => void;
  /** 行き方を頼む（場所か用事。着くまで・材料がそろうまで続く）。点は、その場の道だけ。null で消す */
  route: (to: string | Goal4 | readonly [number, number] | null) => void;
  /** 物語の続きへ（次の手順の所まで歩く。その場でできる手順なら始める。`landmark:<名所の id>`） */
  story: (chapter: string) => void;
  /** スタミナが足りないとき: 持ち物を、いちばん上の料理を選んだ形で開く */
  eat: () => void;
};

export type WorldPlay4 = {
  id: PlayId4;
  /** false のあいだは、いままでの画面のまま */
  ready: boolean;
  /** 遊び場の点。いままでの点と同じ id なら、こちらが勝つ */
  spots: (v: View4) => ExtraSpot[];
  /** 右下の決めるボタン（null なら出さない） */
  act: (spot: string, v: View4) => { label: string; run: () => void; /** 押すと使うスタミナ */ cost?: number } | null;
  /** 近景のあいだ、いつも置く層 */
  Layer: ComponentType<PlayProps4>;
};

export const PLAYS4: readonly WorldPlay4[] = [gourmet4, cook4, photo4];

/** 板の名前 → その遊びの場所（道を出す先。`district.ts` の `PLACES4`） */
export const PLACE_OF4: Readonly<Record<PlayId4, string>> = { gourmet: "diner", cook: "kitchen", photo: "tower" };

/** いままでの島の点のうち、その遊びの持ち場（`<遊び>:` で始まる点は、どれもその遊びのもの） */
const HELD4: Readonly<Record<PlayId4, (spot: string) => boolean>> = {
  gourmet: (s) => s.startsWith("eat:"),
  cook: (s) => s === "kitchen",
  photo: (s) => s === "tower",
};

/**
 * その点を受け持つ遊び（`ready` のものだけ）。
 * @param spot 遊び場の点
 * @param plays 並び（自己テストが差し替える）
 */
export const ownerOf4 = (spot: string, plays: readonly WorldPlay4[] = PLAYS4): WorldPlay4 | null =>
  plays.find((p) => p.ready && (HELD4[p.id](spot) || spot.startsWith(`${p.id}:`))) ?? null;

/** その板を島の中の遊びに替えたか（`ready` か） */
export const playOf4 = (board: string, plays: readonly WorldPlay4[] = PLAYS4): WorldPlay4 | null => plays.find((p) => p.ready && p.id === board) ?? null;

/**
 * 島の点に、遊びの点を足す。同じ id は遊びの点が勝ち、受け持つ点は、遊びが出さないかぎり決めるボタンの的にしない
 * （行き方の行き先としては残す）
 * @param base いままでの点
 * @param view くらし（読めていなければ、遊びの点は無い）
 */
export function withPlays4(base: readonly ExtraSpot[], view: View4 | null, plays: readonly WorldPlay4[] = PLAYS4): ExtraSpot[] {
  const more = view ? plays.filter((p) => p.ready).flatMap((p) => p.spots(view)) : [];
  if (!plays.some((p) => p.ready)) return [...base];
  const won = new Set(more.map((s) => s.id));
  return [...base.filter((s) => !won.has(s.id)).map((s) => (ownerOf4(s.id, plays) ? { ...s, focus: false } : s)), ...more];
}

/** 島の定義の遊び場のうち、的から外すもの（遊びが自分の点を持つ台所） */
export const hush4 = (plays: readonly WorldPlay4[] = PLAYS4): string[] => (playOf4("cook", plays) ? ["kitchen"] : []);
