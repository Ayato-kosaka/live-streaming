/**
 * **サーバーの型をたどるときの差し込み（型だけ。実行には何も入らない）。**
 *
 * 画面は、口の答えの型（`functions/src/game/v4/got4.ts` ほか）をサーバーから直に読む。型の先に
 * ジュエルの台帳（`functions/src/game/ledger.ts`）が在り、そこだけがサーバーの部品（`firebase-functions` と
 * Firestore の型）を使う。画面を書き出す Actions と本番の配りは `functions` の部品を入れないので、これが
 * 無いと書き出しが型の検査で止まる（2026-12-25 の #1998。手元には部品が入っていて気づけなかった）。
 *
 * サーバーの側の型の検査は `functions` の `tsc` が、本物の部品で見る。ここに足すのは、画面からたどれる
 * サーバーのファイルが新しい部品を使ったときだけ。見張りは `selftest/functions_graph_selftest.mjs`。
 */

declare module "firebase-functions" {
  export const logger: Record<"debug" | "log" | "info" | "warn" | "error", (...args: unknown[]) => void>;
}

declare namespace FirebaseFirestore {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  type DocumentReference = any;
  type Query = any;
  type Transaction = any;
  type Firestore = { collection(name: string): any; runTransaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> };
  type QuerySnapshot = { size: number; forEach(fn: (d: { id: string; data(): Record<string, unknown> }) => void): void };
}
