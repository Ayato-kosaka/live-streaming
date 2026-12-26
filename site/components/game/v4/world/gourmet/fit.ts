/**
 * **席の画の寄りかた。**（VU-103「皿・影・主人公を隠さない所に置く」）木札は問いによって1段〜4段になるので、決まった寄りのままだと、
 * 段の多い問いで主人公の体と皿に木札が重なった。木札の段に合わせて、吹き出しと木札のあいだに収まる大きさと高さを、そのつど決める。
 *
 * 画面を知らない純粋な計算。`site/selftest/gamev4_small_fit_selftest.mjs` が、在庫の全部の問いで、同じ関数の答えに木札が
 * 重ならないことを見る（外の物を読まないこと。字のまま、測るページに渡す）
 */

/** 席の画に入れる広さ（扉の前の立つ所から測る）。`w`・`h` いつもの画の広さ、`up`・`down` かならず見せる、足元から上と下 */
export type SeatBox4 = { w: number; h: number; up: number; down: number };

/**
 * 大きさと、足元を置く高さ。
 * @param o `w`・`h` 画面、`top` 吹き出しの下のふち、`bottom` 木札の上のふち（どちらも画面の px。すきまを含めた値）
 * @param b 席の画に入れる広さ
 * @return `s` 島の1単位の px、`feet` 主人公の足元の、画面の上からの px
 */
export function seatFit4(o: { w: number; h: number; top: number; bottom: number }, b: SeatBox4): { s: number; feet: number } {
  const s = Math.min((o.w - 8) / b.w, (o.h * 0.5) / b.h, Math.max(1, o.bottom - o.top) / (b.up + b.down));
  return { s, feet: Math.max(o.top + b.up * s, Math.min(o.bottom - b.down * s, o.h * 0.42 + 42 * s)) };
}

/**
 * レシピを開いたとき、**看板と扉の両方**を収める寄り（VU-103）。看板は間口の外に掛かるので、足元のまん中へ寄せると、間口の広い店では
 * 看板が画の外に出て、色のつくところが見えなかった。
 * @param o `w`・`h` 画面の px、`s` いつもの近景の倍率
 * @param b 足元のまん中から測った、看板のまん中 `x`・`y` と、扉の `door`
 * @return 画のまん中に置く点（足元から測る）と、いつもの近景の何倍か
 */
export function boardFit4(o: { w: number; h: number; s: number }, b: { x: number; y: number; door: number }): { x: number; y: number; zoom: number } {
  const [x0, x1] = [Math.min(b.x, b.door) - 26, Math.max(b.x, b.door) + 26];
  const top = Math.min(-72, b.y - 20);
  return { x: (x0 + x1) / 2, y: top / 2, zoom: Math.min(1.5, (o.w * 0.9) / (x1 - x0) / o.s, (o.h * 0.6) / -top / o.s) };
}
