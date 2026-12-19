/**
 * **束（チャンク）を取りにいって落ちたら、少し待って取り直す。**（2026-12-19 島のくらし Ver.4 の公開の夜）
 *
 * 「島を歩く」を押すと、歩く画面の束（`PlayPick` → `v4/Isle4` と描き手）をそのとき取りにいく。電話の回線や
 * YouTube の中の窓では、この取りにいく1回が落ちることがある（画面の出来事の記録に `ChunkLoadError` が2件。
 * 束は配り先に在り、取り直せば読める）。`next/dynamic` は落ちた1回をそのまま描画の例外にし、受け止める所が
 * 無ければページごと消える（真っ白）。webpack は落ちた束の印を消すので、同じ `import()` をもう一度呼べば
 * 取り直しにいく。ここで数回だけ取り直す。それでも落ちたら投げる（`v4/Guard.tsx` の `whole` が受け止めて
 * 「読み込み直す」を出す）。見張りは `site/selftest/gamev4_chunk_selftest.mjs`。
 */

/** 取り直す回数（最初の1回を含めない） */
export const RETRY_TIMES = 3;
/** 取り直すまでの間（ミリ秒）。回ごとに伸ばす */
export const RETRY_MS = 800;

export function retryImport<T>(load: () => Promise<T>, times = RETRY_TIMES, wait = RETRY_MS): Promise<T> {
  return load().catch((e: unknown) => {
    if (times <= 0) throw e;
    return new Promise<T>((ok, ng) => {
      setTimeout(() => {
        retryImport(load, times - 1, wait * 2).then(ok, ng);
      }, wait);
    });
  });
}
