/**
 * 予定表に出す「日を持つ企画と、定例の回」（`lib/schedule.ts` の `agenda` に渡す）。
 *
 * **面（サーバ側）で引いて渡す。** 企画の表とお題の表は重いので、画面に連れて行かない
 */
import { PROJECTS } from "@/content/projects";
import { AHEAD } from "@/lib/leadPlan";
import { dayAfter, nightOf, type SchedEvent } from "@/lib/schedule";
import { BUILT_AT } from "@/lib/builtAt";

export const scheduleEvents = (): SchedEvent[] => {
  const from = dayAfter(nightOf(BUILT_AT), -2);
  return AHEAD.filter((a) => (a.until ?? a.date) >= from).map((a) => ({
    date: a.date,
    ...(a.until ? { until: a.until } : {}),
    title: PROJECTS.find((p) => p.slug === a.id)?.call ?? a.title,
    href: a.href,
  }));
};
