/**
 * **進める物語が無いとき、今日できること1つ。**（帯・「いまやること」・デイリー依頼の画面が、同じ1つを指す）
 *
 * 前は、つぎの話が島民レベルを待っているあいだ、その日の依頼を全部終えても帯が「デイリー依頼でたまる」と言い続け、押すと終わった
 * 依頼の並びが開いた。第8話を読み終えると、帯ごと消えて何をすればよいかが無くなった。
 *
 * 画面を知らない関数だけ（自己テスト `gamev4_today_selftest.mjs`）
 */

import type { StoryNow } from "./aim";
import { dishReady, type LackView } from "./now";

/** 口の欄のうち、ここが読む所 */
export type TodayView = LackView & { daily?: { tasks: readonly { done: boolean }[] } | null };

/** 今日できること。`route` は歩いて行く場所の ID、`board` は開く板 */
export type Today4 = { act: string; go: { route: string } | { board: "daily" | "hobby:cook:book" | "level" } };

/** 今日の依頼を、ぜんぶ終えたか（依頼がまだ届いていなければ終えていない） */
export const dailyDone = (v: TodayView | null | undefined): boolean => !!v?.daily?.tasks.length && v.daily.tasks.every((t) => t.done);

/** 今日の依頼を終えた人への1行（帯の補足。`script.ts` の `waitHint` の代わり） */
export const DAILY_DONE_HINT = "今日の分はおしまい。また明日ね";

/** 物語をいまあるところまで読み終えた人の帯 */
export const OVER_BAND = "いまある物語は、ぜんぶ読んだよ";

/** いまある物語を、ぜんぶ読み終えたか（進める手順も、待っている話も無い） */
export const storyOver = (s: StoryNow | null | undefined): boolean =>
  !!s && s.chapter === null && !s.chooseAt && !s.open.length && s.done.length > 0;

/**
 * 今日できること1つ。待っている受け取り → 残っている依頼 → 買えるレシピ → 図鑑、の順
 * @param v 口の欄
 * @param now いま
 * @param seen 口の欄を受け取った時刻
 * @return 1つ
 */
export function todayNext(v: TodayView | null | undefined, now: number, seen: number = now): Today4 {
  if (v?.travel?.trips?.some((t) => t.ready || t.endsAt <= now)) return { act: "届いた荷物を受け取りに行く", go: { route: "busstop" } };
  if (dishReady(v?.cook?.row ?? [], seen, now)) return { act: "できた料理を受け取りに行く", go: { route: "kitchen" } };
  if (v?.edit?.done?.n || v?.edit?.busy?.some((b) => b.endsAt <= now)) return { act: "できた動画を受け取りに行く", go: { route: "edit" } };
  if (v?.daily?.tasks.some((t) => !t.done)) return { act: "今日のデイリー依頼をする", go: { board: "daily" } };
  if (!v?.hobbies?.some((h) => h.id === "cook" && h.open)) return { act: "島民レベルを見る", go: { board: "level" } };
  if (v.shelf?.cook.some((r) => r.price <= (v.coins ?? 0))) return { act: "新しいレシピを見に行く", go: { route: "recipe" } };
  return { act: "料理の図鑑をながめる", go: { board: "hobby:cook:book" } };
}
