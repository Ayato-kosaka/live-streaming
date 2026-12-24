/**
 * **名所の布を外す見せ場（`scene.ts` の `unveil`）で、手前のどれを退けるか。**
 *
 * 旧市街の段の路地では、1つ南の段の家と名所の屋根が、名所の下半分と、その前に立つ主人公を隠す（決定の記録 0096 の「対象外」の
 * 9か所）。1度しか無い見せ場が屋根の向こうで終わっていたので、カメラが寄るあいだだけ薄くし、戻るときに濃さを戻す。
 * 歩いているあいだは透かさない（建物の後ろの路地で、半透明の家が何枚も重なって崩れるため。`docs/island-design.md` 2章）。
 *
 * React も `@/` も読まない（自己テスト `site/selftest/gamev4_heroview_selftest.mjs` が、9か所を絵の画素で数える）。
 */

/** 薄くしたときの濃さ（元の濃さに掛ける） */
export const FRONT_A4 = 0.1;
/** 足元の線が名所よりこれだけ手前なら、別の通りの物。これより近いのは、同じ通りに並ぶ隣の家（名所を隠していない） */
const ROW = 50;

/**
 * 名所（と、その前に立つ主人公）を隠す物か。
 * @param p 名所の区画（足元の線の中央・幅・背・立つ所）
 * @param o 物の絵の箱と、前後を決める線
 * @return 見せ場のあいだ薄くするか
 */
export function hidesPlot4(p: { x: number; y: number; w: number; h: number; stand: readonly [number, number] }, o: { x0: number; x1: number; y0: number; y1: number; z: number }): boolean {
  return o.z > p.y + ROW && o.x0 < p.x + p.w / 2 && o.x1 > p.x - p.w / 2 && o.y0 < Math.max(p.y, p.stand[1]) && o.y1 > p.y - p.h;
}
