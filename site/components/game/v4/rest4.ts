/**
 * **いまいる所と、休んでいるかを突き合わせる。**（V-D03-4。`Isle4.tsx` が近景で0.5秒ごとに呼ぶ）
 *
 * 前は、休む場所に入った・出たの1回だけで送っていた。通り抜けただけで休み始め、答えの前に出ると休んだままになり、休みながら
 * 何か1つ操作すると（口が立たせる）、座ったままでは二度と休み直さなかった。送るかどうかは、入った・出たではなく、いまの2つの
 * 食い違いで決める。
 *
 * - 中で `REST_STILL_MS` 立ち止まっていて、休んでいなくて、満タンでなければ、休む
 * - 外にいて、休んだままなら、立つ
 * - 届かなかったら `REST_AGAIN_MS` の間を空けて送り直す
 */

/** 休み始めるまでに立ち止まっている長さ（通り抜けただけでは休まない） */
export const REST_STILL_MS = 1000;
/** 届かなかったあと、送り直すまでの間（1回目・2回目から） */
export const REST_AGAIN_MS: readonly number[] = [5000, 30_000];

export type RestOp4 = "rest.start" | "rest.stop";

export type RestSee4 = {
  /** いる所と休んでいるかの食い違い（`district.ts` の `restIntent`。合っていれば null） */
  want: RestOp4 | null;
  /** 最後に動いてから（ミリ秒） */
  still: number;
  /** 何かを送っている途中か（その答えで休みの状態が替わるので待つ） */
  sending: boolean;
  /** 続けて失敗した回数（断られた・届かなかった。失敗していなければ 0）と、最後の失敗から（ミリ秒） */
  miss: number;
  since: number;
};

/**
 * いま送る操作。
 * @param s いまのようす
 * @return 送る操作（送らないなら null）
 */
export function restNext4(s: RestSee4): RestOp4 | null {
  if (!s.want || s.sending) return null;
  if (s.miss > 0 && s.since < REST_AGAIN_MS[Math.min(s.miss, REST_AGAIN_MS.length) - 1]) return null;
  return s.want === "rest.stop" || s.still >= REST_STILL_MS ? s.want : null;
}
