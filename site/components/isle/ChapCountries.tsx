"use client";

import { CHAPTERS, type Chapter } from "@/content/chapters";
import { chapterCountries } from "@/content/walked";
import { NOT_YET, useToday } from "@/lib/useToday";
import { closedWhenBaked } from "./ChapDays";

/**
 * 章で歩いた国の数。**画面が出てから今日で数え直す。**
 *
 * いま歩いている島は、国に入った日（`content/stays.ts` の from）をまたぐたびに
 * 1カ国ずつ増える。焼いたままだと、焼いた日の数が翌日以降も言い切られる
 * （重い見張りの datebake が、焼いた日をずらした2枚の書き出しで見つけた）。
 * 日数（`ChapDays.tsx`）と同じ作り: **終わった章は焼いた数、歩いている章は
 * 今日が分かるまで場所だけ取る**（`lib/useToday.ts` の `NOT_YET`、#339）。
 */
export function useChapterCountryCount(slug: string | undefined, baked: number): number | null {
  const today = useToday();
  const c: Chapter | undefined = CHAPTERS.find((x) => x.slug === slug);
  if (!c) return baked;
  if (today) return chapterCountries(c, today).length;
  return closedWhenBaked(c) ? baked : null;
}

/** 数だけ。`tail` を付けると「5カ国」のように数のうしろへ字を足す（数が無いあいだは字も出さない） */
export default function ChapCountries({
  chapter,
  baked,
  tail = "",
}: {
  chapter: Chapter;
  baked: number;
  tail?: string;
}) {
  const n = useChapterCountryCount(chapter.slug, baked);
  return <>{n === null ? NOT_YET : `${n.toLocaleString()}${tail}`}</>;
}

/** 札の添え字用。章を引けないときは焼いた字を返す（`ChapDays.tsx` の `useSinceWord` と同じ） */
export function useWalkedWord(
  walked: { chapter: string; tail: string } | undefined,
  baked: string,
): string {
  const n = useChapterCountryCount(walked?.chapter, NaN);
  if (!walked) return baked;
  if (n === null) return NOT_YET;
  if (!Number.isFinite(n)) return baked;
  return `${n.toLocaleString()}${walked.tail}`;
}
