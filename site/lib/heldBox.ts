/**
 * 持たせた料理の**置き場所の計算だけ**（`lib/held.ts` から切り出した。何も import しない）。
 *
 * 料理の表（`content/game.ts`。約 100KB）を読む `held.ts` に置いたままだと、置き場所を計算するだけの
 * `components/nordic/stamp.ts`（全面の `notePic` が読む）が表ごと運び、島に関係ない面
 * （/travel・/goods・/board…24面）の JS が 11KB 増えた。計算は `held.ts` からも同じ名前で読める。
 */

/**
 * 手に持つ品の向き（#1979）。**先に左右を返し、それから品の中心のまわりに傾ける**（返しても、見たままの傾きが残る）。
 * `r` は度（右まわりが正）、`f` は左右の反転。無ければ傾けず返さない
 */
export type Turn = { r?: number; f?: boolean };

/** 向きを CSS の `transform` にする。傾けず返さない品は undefined（何も書かない。前の絵と1画素も変えない） */
export function turnCss(t: Turn | null | undefined): string | undefined {
  const out = [t?.r ? `rotate(${t.r}deg)` : "", t?.f ? "scaleX(-1)" : ""].filter(Boolean).join(" ");
  return out || undefined;
}

/** 傾けた正方形を囲む範囲が、もとの一辺の何倍か（0度で 1、45度で √2） */
export function turnGrow(r: number | undefined): number {
  if (!r) return 1;
  const a = (r * Math.PI) / 180;
  return Math.abs(Math.cos(a)) + Math.abs(Math.sin(a));
}

/** 持たせている料理と位置。`dish` は料理の slug（`content/game.ts` の `GAME_RECIPES`） */
export type Held = { dish: string; x: number; y: number; s: number } & Turn;

/** 枠の中の矩形（左上と幅・高さ）。単位は呼ぶ側の単位のまま */
export type Rect = { x: number; y: number; w: number; h: number };


/**
 * 枠（幅 `w`・高さ `h`。左上が原点）の中で、料理を収める正方形。
 * 枠の外へはみ出すことがある（端に寄せた料理）。切らずにそのまま返す。
 */
export function heldRect(held: Held, w: number, h: number): Rect {
  const side = held.s * Math.min(w, h);
  return { x: held.x * w - side / 2, y: held.y * h - side / 2, w: side, h: side };
}

/**
 * 正方形 `r` の中に、縦横比 `ar`（幅÷高さ）の絵を `contain` で置いた矩形。
 * 絵の比が読めないうち（`ar` が 0 や NaN）は正方形のまま返す。
 */
export function containIn(r: Rect, ar: number): Rect {
  if (!(ar > 0) || !Number.isFinite(ar)) return r;
  const w = ar >= 1 ? r.w : r.w * ar;
  const h = ar >= 1 ? r.h / ar : r.h;
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
}

/**
 * 描かれた体の範囲（枠に対する割合 `[左, 上, 幅, 高さ]`）と、料理の正方形を
 * 合わせた範囲。**アラートの箱に収めるときだけ使う**（字と重ねないため。C-13）。
 *
 * 傾けた品は、傾けた正方形を囲む範囲で数える（角が箱からはみ出さない）。
 * 料理は正方形のまま数える。絵が届く前と後で、体の大きさが跳ねないように。
 * @param ar 絵の枠の縦横比（幅÷高さ）
 */
export function heldUnion(
  body: readonly [number, number, number, number],
  held: Held,
  ar: number,
): [number, number, number, number] {
  /* 割合のまま重ねるために、枠を「幅 ar・高さ 1」と見て正方形を出し、割合へ戻す */
  const a = ar > 0 && Number.isFinite(ar) ? ar : 1;
  const r0 = heldRect(held, a, 1);
  const more = (r0.w * (turnGrow(held.r) - 1)) / 2;
  const r = more > 0 ? { x: r0.x - more, y: r0.y - more, w: r0.w + more * 2, h: r0.h + more * 2 } : r0;
  const x0 = Math.min(body[0], r.x / a);
  const y0 = Math.min(body[1], r.y);
  const x1 = Math.max(body[0] + body[2], (r.x + r.w) / a);
  const y1 = Math.max(body[1] + body[3], r.y + r.h);
  return [x0, y0, x1 - x0, y1 - y0];
}
