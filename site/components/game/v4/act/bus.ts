/**
 * **島で体や物が動いた瞬間の合図。口はここ1つ。**（決定の記録 0118・VU-71）
 *
 * 描き手（`scene.ts`）も、島の中の遊び（`world/`）も、板・会話の部品も、動いた瞬間にここへ1つ出す。音（`v4/sound/`）は聞くだけで、
 * 出す側は鳴るかどうかを知らない。描き手の外に置くのは、描き手の無い所（板）でもお金の音が鳴るようにするため。
 *
 *     emit({ id: "scent", near: 0.6, pan: -0.4 });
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
  | "busIn" | "busOut"
  /* 食べ歩き: 匂い（`near`・`pan`）・珍しい店の鈴（`rare`）・扉・座る・皿が置かれる・ひと口・当たり・はずれ・灯りがともる・こぼれる */
  | "scent" | "shopBell" | "door" | "sit" | "plate" | "bite" | "right" | "wrong" | "lampOn" | "crumble"
  /* 店が火を入れる（鍋のふた）・軒の灯りが1つ落ちる（`near`・`pan`） */
  | "kitchen" | "lampOut"
  /* 気づく・のぞく（体の動きと同じ時に） */
  | "peek"
  /* 料理: 焼ける音・焦げそう（`step` 1〜3）・焦げた・片づいた（`rare`）。火が入る・混ぜる・できたは `cookStart`・`cookHit`・`cookDone` */
  | "sizzle" | "warn" | "burnt" | "clear"
  /* 名所写真: 登る・影（`kira`）・輪に入った・狙いを放す・撮れた・星（`n` 個目） */
  | "climb" | "shade" | "aimOn" | "cast" | "snap" | "star";

/** 合図1つ。`at` は起きた時刻（`performance.now()` の字。無ければ、いま） */
export type ActEvent = {
  id: ActId;
  at?: number;
  /** 画面の左右の位置（0 左・1 右） */
  x?: number;
  ground?: Ground;
  who?: string;
  slot?: number;
  n?: number;
  door?: "wood" | "bell" | "shutter" | "bus";
  /** `press` だけに付ける。押したら採集の体の動きが始まるときの、その動き。採らずに画面が開くとき（ログインなど）は付けない */
  verb?: "shake" | "dig" | "pick";
  /** 近さ（0 遠い・1 目の前） */
  near?: number;
  /** 左右（-1 左・1 右） */
  pan?: number;
  /** 珍しいもの */
  rare?: boolean;
  /** きらめく影 */
  kira?: boolean;
  /** 焦げの段（1〜3） */
  step?: 1 | 2 | 3;
};

const ears = new Set<(e: ActEvent) => void>();

/** 合図を出す（聞く側が投げても、遊びは止めない） */
export function emit(e: ActEvent): void {
  if (watched()) {
    const w = window as unknown as { __act?: ActEvent[] };
    const a = (w.__act ??= []);
    if (a.length < 5000) a.push({ ...e, at: e.at ?? performance.now() });
  }
  for (const f of [...ears]) {
    try {
      f(e);
    } catch (err) {
      console.error("[game-v4] 合図を受ける側が投げました", err);
    }
  }
}

/** 合図を聞く。返す関数で外す */
export function on(f: (e: ActEvent) => void): () => void {
  ears.add(f);
  return () => {
    ears.delete(f);
  };
}
