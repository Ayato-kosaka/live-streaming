/**
 * **島で体や物が動いた瞬間の合図。口はここ1つ。**（決定の記録 0118・VU-71）
 *
 * 描き手（`scene.ts`）も、板・台所・会話の部品も、動いた瞬間にここへ1つ出す。音（`v4/sound/`）は聞くだけで、出す側は鳴るかどうかを
 * 知らない。描き手の外に置くのは、描き手の無い所（板・台所）でも料理やお金の音が鳴るようにするため。
 *
 * 見本の口が開いているときだけ、出た合図を `window.__act` に時刻つきで残す（`tools/game/sound/mixdown.mjs` が、鳴らなかった
 * 合図を数える）。
 */
import { watched } from "../../local";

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
  if (watched()) {
    const w = window as unknown as { __act?: ActEvent[] };
    const a = (w.__act ??= []);
    if (a.length < 5000) a.push({ ...e, at: e.at ?? performance.now() });
  }
  for (const f of [...ears]) f(e);
}

/** 合図を聞く。返す関数で外す */
export function on(f: (e: ActEvent) => void): () => void {
  ears.add(f);
  return () => {
    ears.delete(f);
  };
}
