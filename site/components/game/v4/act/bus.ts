/**
 * **合図の束。** 島の中で起きたことを、起きた瞬間に1か所へ流す。音（`v4/sound/`）は、これを聞いて鳴らす
 * （遊びの側は音を直接鳴らさない。決定の記録 0118）。聞く人がいなくても、出してよい
 *
 *     emit({ id: "scent", near: 0.6, pan: -0.4 });
 */

/** 足の下の地面 */
export type Ground = "snow" | "cobble" | "pave" | "asphalt" | "gravel" | "board" | "stairs";

export type ActId =
  | "press" | "step" | "shake1" | "shake2" | "dig1" | "dig2" | "pick" | "fall" | "land" | "get" | "bag" | "first" | "deny"
  | "brush" | "notice" | "talkStart" | "talkLine" | "talkEnd"
  | "open" | "close" | "coin" | "eat" | "levelUp" | "cookStart" | "cookHit" | "cookMiss" | "cookDone"
  | "busIn" | "busOut"
  /* 食べ歩き: 匂い（`near`・`pan`）・珍しい店の鈴（`rare`）・扉・座る・皿が置かれる・ひと口・当たり・はずれ・灯りがともる・こぼれる */
  | "scent" | "shopBell" | "door" | "sit" | "plate" | "bite" | "right" | "wrong" | "lampOn" | "crumble"
  /* 気づく・のぞく（体の動きと同じ時に） */
  | "peek"
  /* 料理: 火が入る・焼ける音・混ぜる・いま・焦げそう（`step` 1〜3）・焦げた・片づいた（`rare`） */
  | "fire" | "sizzle" | "stir" | "now" | "warn" | "burnt" | "clear"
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
  /** `press` だけに付ける。押したら採集の体の動きが始まるときの、その動き */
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
