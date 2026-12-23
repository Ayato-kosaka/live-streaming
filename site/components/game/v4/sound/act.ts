/**
 * **合図の口の仮置き。** 正は `v4/act/bus.ts`（描き手の外の1つの口。持ち主は採集の手触りの担当）。
 *
 * TODO(差し込み): `v4/act/bus.ts` ができたら、このファイルの中身を次の2行に替える（呼ぶ側は触らない）。
 *
 *     export type { ActEvent, ActId, Ground } from "../act/bus";
 *     export { emit, on } from "../act/bus";
 *
 * それまでは、同じ型・同じ形の小さい口をここに置き、音の側と自己テストがこれで動く。`verb` の1欄だけは、音の側から足した
 * （`bus.ts` の型にも要る。無いまま替えると `route.ts` の型が通らないので、気づける）。
 * 音は合図を**聞くだけ**で、自分からは出さない。ほかの担当は音を直接鳴らさず、合図だけを出す（決定の記録 0118）。
 */

/** 足の下の地面 */
export type Ground = "snow" | "cobble" | "pave" | "asphalt" | "gravel" | "board" | "stairs";

export type ActId =
  | "press" | "step" | "shake1" | "shake2" | "dig1" | "dig2" | "pick" | "fall" | "land" | "get" | "bag" | "first" | "deny"
  | "brush" | "notice" | "talkStart" | "talkLine" | "talkEnd"
  | "open" | "close" | "coin" | "eat" | "levelUp" | "cookStart" | "cookHit" | "cookMiss" | "cookDone"
  | "busIn" | "busOut";

/** 合図1つ。`at` は起きた時刻（`performance.now()` の字。無ければ、いま） */
export type ActEvent = {
  id: ActId;
  at?: number;
  x?: number;
  ground?: Ground;
  who?: string;
  slot?: number;
  n?: number;
  door?: "wood" | "bell" | "shutter" | "bus";
  /** `press` だけに付ける。押したら採集の体の動きが始まるときの、その動き。採らずに画面が開くとき（ログインなど）は付けない */
  verb?: "shake" | "dig" | "pick";
};

const ears = new Set<(e: ActEvent) => void>();

/** 合図を出す */
export function emit(e: ActEvent): void {
  for (const f of [...ears]) f(e);
}

/** 合図を聞く。返す関数で外す */
export function on(f: (e: ActEvent) => void): () => void {
  ears.add(f);
  return () => {
    ears.delete(f);
  };
}
