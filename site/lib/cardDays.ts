/**
 * カードの「その日」の札。**その日の企画と、その日の滞在から引く**（#173・#202・#1277）。
 *
 * カードは「その日の画像 × その日に投げてくれた人」でできていて、札とは日付で結ぶ（M-6・M-7）。
 * 札は3種類:
 *
 * | 札 | どこから | 押した先 |
 * | --- | --- | --- |
 * | その日に始まった企画 | 企画の表（`content/projects.ts`） | 伝説の企画はその面、単発の企画は掲示板のそのお題（`lib/leadPlan.ts` の `projectHref`） |
 * | 旅の1日 | 北欧の旅程（`content/nordic.ts` の `DAY_PAGES`） | その日の面。**ページのある日だけ** |
 * | その日に居た所 | 滞在の表（`content/stays.ts`） | 街のガイドか国の面。面の無い国は札にしない（押した先の無い札を建てない） |
 *
 * 前は告知の札の表（`content/plans.ts`）から引いていて、札は `/next#<id>` を指していた。
 * 企画を並べる面（`/next`）を畳んだので、札は企画そのものの行き先へ向ける。
 *
 * **期間のある企画は、始まった日にしか付けない。** 10日ものを毎日に付けると、旅の写真ぜんぶに同じ名前が並ぶ。
 * 滞在は毎日付く——「どこで撮ったか」は、どの日のカードにも要る1行なので。
 *
 * ## 滞在は、日ごとに焼かない
 *
 * 滞在は日をまたぐので、日ごとの表に開くと何百日ぶんになる。この表は面（server）が client へ
 * 値で渡す（カードは client で Firestore から読む）ので、**期間の並び（30行あまり）のまま渡して**、
 * 日はカードの側で引く（`components/cards/cards.ts` の `briefsOn`）。
 *
 * ここを画面（client）から直に読まない。旅程表（44KB）と企画の表を連れていくことになる。
 */
import type { DayBriefs, PlanBrief, StaySpan } from "@/components/cards/cards";
import { PROJECTS } from "@/content/projects";
import { STAYS } from "@/content/stays";
import { cutGuides } from "@/lib/guideDay";
import { DAY_PAGES, dayHref, dayName } from "@/content/nordic";
import { TRAVEL_CITIES, travelPlace } from "@/content/travel";
import { projectHref, stayCard } from "@/lib/leadPlan";

const byDay = (() => {
  const out: Record<string, PlanBrief[]> = {};
  const put = (date: string, brief: PlanBrief) => {
    (out[date] ??= []).push(brief);
  };
  /* 並びは企画の表のまま（9月11日は3本立つ。表の並びがその日の札の並び） */
  for (const p of PROJECTS) put(p.date, { title: p.title, href: projectHref(p) });
  /* 名前は「北欧旅 出発」「北欧旅 3日目」。カードは島じゅうの並びに出るので、何の3日目かを付ける */
  for (const d of DAY_PAGES) if (d.date) put(d.date, { title: `北欧旅 ${dayName(d)}`, href: dayHref(d) });
  return out;
})();

/**
 * 滞在の札の行き先と、それが当たる期間。案内の面が街のガイドならそこ（ソフィア・ブカレスト）、それ以外は国の面。
 * **字で街を当てない**（M-6）——滞在の案内の街の鍵（`guides[].city`）と国の slug で、街の名簿から引く。
 * 前は案内の面の道（`guide.href`）と街の面の道を字で突き合わせていた（#1279）。
 *
 * 案内が2本以上ある滞在（街を移る国。クロアチアのスプリト → ドゥブロヴニク）は、**案内の `from` で期間を切って**、
 * 日ごとにその日の街を指す（切りかたは表紙の札・足もとと同じ `lib/guideDay.ts` の `cutGuides`）。
 * 前は滞在の初日の案内1本だけを期間全体に付けていて、ドゥブロヴニクに着いた日のカードもスプリトを指していた（2026-12-08）。
 * 境目の日（前の案内の終わり＝つぎの国の初日）は、`briefsOn` があとに始まる行を取る。
 */
const stayRows = (s: (typeof STAYS)[number]): { from: string; to?: string; href?: string }[] => {
  const span = { from: s.from, ...(s.to ? { to: s.to } : {}) };
  const place = travelPlace(s.country)?.href;
  const cut = cutGuides(span, s.guides ?? []);
  if (!cut.length) return [{ ...span, href: place }];
  return cut.map((g) => ({
    from: g.from,
    ...(g.to ? { to: g.to } : {}),
    href: (g.city ? TRAVEL_CITIES.find((c) => c.country === s.country && c.slug === g.city)?.href : undefined) ?? place,
  }));
};

const stays: StaySpan[] = STAYS.flatMap((s) =>
  stayRows(s).flatMap((r) => (r.href ? [{ from: r.from, ...(r.to ? { to: r.to } : {}), title: stayCard(s).place, href: r.href }] : [])),
);

export const DAY_BRIEFS: DayBriefs = { byDay, stays };
