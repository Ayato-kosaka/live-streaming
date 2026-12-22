/**
 * 島のくらし Ver.4 の**種と乱数**（字から種を作り、種から決まった並びの数を引く。デイリーの中身・席に出る料理・
 * 採集の置き場・旅の持ち帰りなど、「開き直しても変わらない」ものが使う1本）。
 *
 * ほかの部品を1つも読まない。デイリー（`daily.ts`）が美食家と名所写真家の「いま遊べるか」を読むので、その2つが
 * 読む種はデイリーから切り離して置く。
 */

/**
 * 字から 32 ビットの種（FNV-1a）。
 * @param {string} str 字
 * @return {number} 種
 */
export function seedOf(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * 種から引く乱数（mulberry32。同じ種なら同じ並び）。
 * @param {number} seed 種
 * @return {Function} 0 以上 1 未満を返す関数
 */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
