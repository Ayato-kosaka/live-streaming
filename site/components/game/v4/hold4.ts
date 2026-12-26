/**
 * **手元の品と、着せ替え（手に持つ品）のつながりを、口の答えから読む。**（V-A02-2・V-A02-3・決定の記録 0141）
 *
 * 手に持てるのは、図鑑に自分で載せた品か、いま手元に1つ以上在る品。市場で買っただけの品は、手元から無くなると外れる
 * （決めるのはサーバーの `book.ts` の `mayHold4`・`dropHeld4`）。ここは、手放す前・買う前に添える1行を決めるだけ。
 * 口の欄が無い（前のサーバー）ときは、何も言わない。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く（自己テスト `gamev4_storyasks_selftest.mjs` が tsc に通して読む）。
 */

/** 図鑑の部か項目（読む所だけ） */
type Book4 = { key?: string | null; at?: number | null; items?: readonly Book4[] };
/** 口の答えのうち、ここが読む所 */
export type HoldIn4 = {
  bag?: { items?: readonly { key: string; n: number }[] };
  book?: { parts?: readonly Book4[]; hand?: readonly Book4[]; wear?: { item?: string | null; hand?: number } | null };
};

/** 手元の品の鍵の頭 → 手に持つときの鍵の頭（サーバーの `handKey4` と同じ） */
const HEADS = new Map([
  ["d", "d"],
  ["v", "o"],
  ["f", "l"],
  ["r", "r"],
]);

/**
 * 手元の品の鍵を、手に持つときの鍵（図鑑の鍵）にする。手に持つ絵の無い種類（食材・アプリの品）は null。
 * @param key 品の鍵（`d:<料理>:<星>` など）
 */
export function handKey4(key: string): string | null {
  const [head, id] = key.split(":");
  const to = HEADS.get(head);
  return to && id ? `${to}:${id}` : null;
}

/**
 * 図鑑に載っているか（旅の記録は、街の下に品が並ぶ。`bookview.ts`）。図鑑の欄が無ければ null（分からないことを言わない）。
 * @param v 口の答え
 * @param key 図鑑の鍵
 */
export function inBook4(v: HoldIn4, key: string): boolean | null {
  const parts = v.book?.parts;
  if (!parts) return null;
  const has = (its: readonly Book4[] | undefined): boolean => !!its?.some((x) => (x.key === key && typeof x.at === "number") || has(x.items));
  return has(parts);
}

/**
 * 買うと、新しく手に持てるようになる品か（図鑑にも手元にもまだ無い、手に持つ絵のある品）。
 * @param v 口の答え
 * @param key 品の鍵
 */
export function newHold4(v: HoldIn4, key: string): boolean {
  const k = handKey4(key);
  /* `hand` を返さない前のサーバーでは、買っても持てない */
  return !!k && !!v.book?.hand && inBook4(v, k) === false && !v.book.hand.some((x) => x.key === k);
}

/**
 * 手放すと、いま手に持っている品が外れるか（買っただけの品の、最後の1つまで無くなる。星のちがう同じ品は合わせて数える）。
 * @param v 口の答え
 * @param out 手放す品の鍵と数
 */
export function losesHold4(v: HoldIn4, out: Readonly<Record<string, number>>): boolean {
  const w = v.book?.wear;
  if (!w?.item || typeof w.hand !== "number") return false;
  const n = Object.entries(out).reduce((a, [key, k]) => a + (handKey4(key) === w.item ? k : 0), 0);
  return n > 0 && n >= w.hand;
}

/**
 * 手放すと、着せ替えの一覧からも無くなるか（買っただけの品〈`book.hand`〉の、最後の1つまで無くなる。手に持っているかは問わない）。
 * @param v 口の答え
 * @param out 手放す品の鍵と数
 */
const leavesHold4 = (v: HoldIn4, out: Readonly<Record<string, number>>): boolean =>
  !!v.book?.hand?.some((x) => {
    const n = Object.entries(out).reduce((a, [key, k]) => a + (handKey4(key) === x.key ? k : 0), 0);
    const have = (v.bag?.items ?? []).reduce((a, it) => a + (handKey4(it.key) === x.key ? it.n : 0), 0);
    return n > 0 && have > 0 && n >= have;
  });

/**
 * 買っただけの品の最後の1つを手放す前に言う1文（句の並び。画面は句の切れ目でだけ折る）。言うことが無ければ空。
 * 手に持っていれば外れること、持っていなければ着せ替えに並ばなくなること（自分で見つけた品の「のこるよ」と取り違えない）
 * @param v 口の答え
 * @param out 手放す品の鍵と数
 * @param verb 手放す操作（「売ると」「出すと」など）
 */
export function partLine4(v: HoldIn4, out: Readonly<Record<string, number>>, verb: string): string[] {
  if (losesHold4(v, out)) return [`${verb}、`, "手に持っている", "品が外れるよ"];
  return leavesHold4(v, out) ? [`${verb}、`, "着せ替えからも", "なくなるよ"] : [];
}

/**
 * 市場で買う前に言うこと（文ごとの句の並び）。図鑑に載っている品・手に持つ絵の無い品では何も言わない。
 * @param v 口の答え
 * @param key 品の鍵
 */
export function buyLines4(v: HoldIn4, key: string): string[][] {
  const k = handKey4(key);
  if (!k || inBook4(v, k) !== false) return [];
  return newHold4(v, key)
    ? [
        ["買うと、", "手に持って", "歩けるよ。"],
        ["図鑑には", "のらないよ"],
      ]
    : [["買っても、", "図鑑には", "のらないよ"]];
}
