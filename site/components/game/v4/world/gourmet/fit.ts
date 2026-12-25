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
