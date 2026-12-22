/**
 * **一歩ごとの思い出**（物語の仕様 VS-4-1・決定の記録 0110）の型と、「いま済んだ手順」の拾い方。
 *
 * 物語の手順を1つ済ませるたびに、その行動に合う配信の出来事を、写真1枚・日付・2行で見せる（`Moment4.tsx`）。
 * 見せたものは、そのままアルバム（`Album4.tsx`）に残る。
 *
 * - 中身は `moments.data.ts`（元の表 `tools/game/story/moments.tsv` から焼く。手で直さない）
 * - 引き方とアルバムの組み立ては `momentPack.ts`（中身といっしょに、歩き始めてから別の束で読む。島に降りるまでの荷を増やさない）
 * - ここは、島の物語の層がいつも読む小さい所だけを持つ
 *
 * 済んだかどうかは、口の答え（`view.story`）の前と後を比べて決める。手順は、物語の層が送るもの・板の中ですること・行動から
 * 数えるものの3通りで進むので、送った所で出すと、売店で売った・レシピを買った、のような板の中の手順に出せない。
 */

import type { StoryNow } from "./aim";

/** 思い出1つ */
export type Moment4 = {
  /** 配信の日（`YYYY-MM-DD`） */
  date: string;
  place: string;
  title: string;
  /** その日のこと（2行） */
  text: readonly [string, string];
  /** あやとの一言（文字起こしに一字一句あるもの。無い場面もある） */
  quote?: string;
  /** 配信の動画と、その場面の秒 */
  video: string;
  at: number;
  photo: string;
};

/** 物語が1つ進んだ（`to` は次の手順。その物語を終えたら null） */
export type Moved = { chapter: string; from: string; to: string | null };

/**
 * 前と後の物語の欄を比べて、進んだ物語を拾う（始まっただけの物語・変わっていない物語は拾わない）。
 * @param was 前の物語の欄
 * @param now いまの物語の欄
 * @return 進んだ物語
 */
export function movedOf(was: StoryNow | null, now: StoryNow | null): Moved[] {
  if (!was || !now || was === now) return [];
  const out: Moved[] = [];
  for (const a of was.open) {
    const b = now.open.find((x) => x.chapter === a.chapter);
    if (b ? b.step !== a.step : now.done.includes(a.chapter)) out.push({ chapter: a.chapter, from: a.step, to: b?.step ?? null });
  }
  return out;
}
