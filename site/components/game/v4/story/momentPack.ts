/**
 * **一歩ごとの思い出の引き方と、アルバムの組み立て**（VS-4-1）。中身（`moments.data.ts`）を抱えるので、物語の層からは
 * あとから別の束で読む（`useMoments.ts`）。画面を知らない純粋な関数だけを置く。
 */

import { CHAPTER_STEPS, type StoryNow } from "./aim";
import { stepOf, storyLabel, storyOfStep } from "./items";
import { ITEM_STEPS, MOMENTS } from "./moments.data";
import type { Moment4, Moved } from "./moments";
import { STEPS } from "./script";

/** アルバムの1枚（一歩ごとの思い出か、思い出の場面） */
export type Page4 = {
  /** 手順の id */
  step: string;
  date: string;
  place: string;
  title: string;
  text: readonly string[];
  quotes: readonly string[];
  video: string;
  at: number;
  /** 写真（無い場面は null。画面がその配信の画を出す） */
  photo: string | null;
};
/** アルバムの1つの物語（`left` はこの物語でこれから貼る枚数） */
export type Chapter4 = { id: string; label: string; pages: Page4[]; left: number };

/**
 * 物語の手順の並び。メインの章は `CHAPTER_STEPS`、長い中身の物語は焼いた並び、ほか（会話・思い出・受け取るの3手順）は
 * 台本の思い出の場面から組む。
 * @param chapter 物語の id
 * @return 手順の id
 */
export function stepsOf(chapter: string): readonly string[] {
  if (Object.hasOwn(CHAPTER_STEPS, chapter)) return CHAPTER_STEPS[chapter];
  if (Object.hasOwn(ITEM_STEPS, chapter)) return ITEM_STEPS[chapter];
  const own = Object.keys(STEPS).filter((id) => storyOfStep(id) === chapter);
  const kind = (h: string) => own.filter((id) => id.startsWith(`${h}:`));
  return [...kind("talk"), ...kind("memory"), ...kind("reward")];
}

/**
 * 手順の思い出（その物語だけの1枚が在ればそれ、無ければ手順の1枚。会話は一部だけ、思い出の場面・受け取る手順には無い）。
 * @param chapter 物語の id
 * @param step 手順の id
 * @return 思い出
 */
export function momentOf(chapter: string, step: string): Moment4 | null {
  const own = `${chapter}|${step}`;
  if (Object.hasOwn(MOMENTS, own)) return MOMENTS[own];
  return Object.hasOwn(MOMENTS, step) ? MOMENTS[step] : null;
}

/**
 * **いま見せる1枚。** 済ませた手順の思い出。会話を終えて、その先の「もう済んでいた行動」もまとめて進んだときは、その行動の
 * 1枚を見せる（思い出の場面を見た直後・会話をはさんでも次が思い出の場面のときは重ねない。その手順の1枚はアルバムに貼ってある）。古い答えがあとから届いて手順が戻ったように見えるときは出さない。
 * @param m 進んだ物語
 * @return 手順と思い出（出すものが無ければ null）
 */
export function momentFor(m: Moved): { step: string; m: Moment4 } | null {
  const steps = stepsOf(m.chapter);
  const i = steps.indexOf(m.from);
  const j = m.to === null ? steps.length : steps.indexOf(m.to);
  if (i < 0 || j <= i) return null;
  if (steps.slice(j).find((x) => !x.startsWith("talk:"))?.startsWith("memory:")) return null;
  const passed = m.from.startsWith("memory:") ? [m.from] : steps.slice(i, j);
  for (const step of passed) {
    const got = momentOf(m.chapter, step);
    if (got) return { step, m: got };
  }
  return null;
}

/** 手順を、アルバムの1枚にする（思い出の無い手順は null） */
function pageOf(chapter: string, step: string): Page4 | null {
  const m = momentOf(chapter, step);
  if (m) return { step, date: m.date, place: m.place, title: m.title, text: m.text, quotes: m.quote ? [m.quote] : [], video: m.video, at: m.at, photo: m.photo };
  const s = stepOf(step);
  if (s?.kind !== "memory") return null;
  const k = s.memory;
  return { step, date: k.date, place: k.place, title: k.title, text: [], quotes: k.quotes, video: k.video, at: k.at, photo: k.photo ?? null };
}

/**
 * **アルバム**（済ませた手順の思い出。終えた物語は全部、進めている物語はいまの手順の手前まで）。
 * この仕組みの前に進めていた人も、進みから組むので、過ぎた手順の分が最初から貼ってある。
 * 同じ1枚は、前に出た物語にだけ貼る。
 * @param story 物語の欄
 * @return 物語ごとのページ（1枚も無い物語は出さない）
 */
export function albumOf(story: StoryNow | null): Chapter4[] {
  if (!story) return [];
  const open = new Map(story.open.map((x) => [x.chapter, x.step]));
  const mains = Object.keys(CHAPTER_STEPS).filter((id) => !id.includes(":"));
  const ids = [...mains, ...story.done, ...open.keys()].filter((id, i, all) => (story.done.includes(id) || open.has(id)) && all.indexOf(id) === i);
  const seen = new Set<string>();
  const out: Chapter4[] = [];
  for (const id of ids) {
    const steps = stepsOf(id);
    const at = story.done.includes(id) ? steps.length : Math.max(0, steps.indexOf(open.get(id) ?? ""));
    const all = steps.map((step, i) => ({ i, p: pageOf(id, step) })).filter((x): x is { i: number; p: Page4 } => !!x.p && !seen.has(`${x.p.video}@${x.p.at}`));
    for (const x of all) seen.add(`${x.p.video}@${x.p.at}`);
    const pages = all.filter((x) => x.i < at).map((x) => x.p);
    if (pages.length || open.has(id)) out.push({ id, label: storyLabel(id), pages, left: all.length - pages.length });
  }
  return out.filter((c) => c.pages.length > 0);
}

/**
 * **その街の写真**（旅の荷物を受け取る板に入れる1枚を選ぶもと）。アルバムにもう貼ってある、その街の1枚から選ぶ。物語より先に
 * 見せないので、あとで開く思い出を先に見せてしまわない。まだ1枚も無い人（前の版で行けるようになった街）には、街に着いた日の場面。
 * @param story 物語の欄
 * @param city 街の id
 * @param name 街の名前（思い出の場所の終わりと比べる）
 * @return ページ（写真を持つものがあれば、それだけ）
 */
export function cityPages(story: StoryNow | null, city: string, name: string): Page4[] {
  const got = albumOf(story)
    .flatMap((c) => c.pages)
    .filter((p) => p.place.endsWith(name));
  const own = pageOf(`trip:${city}`, `memory:trip:${city}.2`);
  const all = got.length ? got : own ? [own] : [];
  const shot = all.filter((p) => p.photo);
  return shot.length ? shot : all;
}

/**
 * アルバムに貼った枚数。
 * @param story 物語の欄
 * @return 枚数
 */
export const albumCount = (story: StoryNow | null): number => albumOf(story).reduce((n, c) => n + c.pages.length, 0);
