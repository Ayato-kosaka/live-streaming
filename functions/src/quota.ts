/**
 * **1日の回数を1つ数える**（`islandRate`）。`islandApi.ts` の `takeQuota` の中身。
 *
 * 数える取引そのものが失敗したとき（混み合い・時間切れ）に、断るか通すかは呼ぶ側が決める（`onFail`）。
 * ふだんの口は断る（投稿・決済など、数えずに通すと困るもの）。島のくらしの口は通す——数えられなかった
 * だけで、上限に遠い人の遊びを止めないため（決定の記録 0106・`docs/island-game-v4.md` V-X08-7）。
 */

/** 使う形だけの Firestore（見張りが偽物を渡せるように） */
export type QuotaDb = {
  runTransaction: <T>(fn: (tx: {
    get: (ref: never) => Promise<{
      exists: boolean;
      data: () => Record<string, unknown> | undefined;
    }>;
    set: (ref: never, v: Record<string, unknown>, o: {merge: true}) => unknown;
  }) => Promise<T>) => Promise<T>;
};

/**
 * 1日の回数を1つ使う。
 * @param {QuotaDb} db 置き場
 * @param {unknown} ref 数えの書類
 * @param {object} row 種別と日
 * @param {number} limit 1日あたりの上限
 * @param {boolean} onFail 数える取引が失敗したときの答え（true なら通す）
 * @param {Function} warn 失敗を記録に残す
 * @return {Promise<boolean>} 上限内なら true
 */
export async function countOne(
  db: QuotaDb,
  ref: unknown,
  row: {kind: string; day: string},
  limit: number,
  onFail: boolean,
  warn: (e: unknown) => void,
): Promise<boolean> {
  try {
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref as never);
      const n = (snap.exists ? (snap.data()?.n as number) : 0) ?? 0;
      if (n >= limit) return false;
      tx.set(ref as never, {...row, n: n + 1, updatedAt: Date.now()},
        {merge: true});
      return true;
    });
  } catch (e) {
    warn(e);
    return onFail;
  }
}
