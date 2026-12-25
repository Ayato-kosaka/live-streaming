/**
 * **追う物語**（左上の札を押して選ぶ・図鑑の「物語を見る」。`docs/island-game-v4-screens.md` VU-66）。
 *
 * 帯・目的地の印・決めるボタンは、いつも物語の手順の1つだけを指す（VU-43）。どの物語のそれを指すかを、遊ぶ人が選べる
 * ようにする。選ばなければ今までどおり（メインの章が先、終わっていれば始めた順の頭の中身の物語。`aim.ts` の `bandStep`）。
 * オーナー 2026-12-20「左上のチュートリアルを押して、どの物語を見るかを切り替えたい。買ったほったらかしパンや
 * クリームシチューの物語に切り替えられたら嬉しい」。
 *
 * - 選びは端末に保存する（`localStorage`。口の形と書類は変えない。既存の利用者の書類に触れない）
 * - 選んだ物語が終わった・始まっていない（別の端末で終えた）ときは、選びを見ずに今までどおりに戻る
 *
 * React も `@/` も読まない（自己テスト `site/selftest/story_follow_selftest.mjs` がその場で読む）。
 */

import { actOf, kindOf, type StepNow, type StoryNow } from "./aim";
import { storyLabel } from "./items";

/** 端末に保存する鍵 */
export const FOLLOW_KEY = "ayatojima.v4.follow";
/** 選びが替わったときに窓へ投げる知らせ（同じ端末の別の部品が読み直す） */
export const FOLLOW_EVENT = "ayatojima-v4-follow";

/**
 * 物語の欄に、追う物語を足す（始まっていない物語は足さない）。
 * @param story 口の物語の欄
 * @param follow 端末に保存した選び
 * @return 追う物語を足した欄（足さないときは元のまま）
 */
export function withFollow<S extends StoryNow>(story: S | null | undefined, follow: string | null | undefined): S | null {
  if (!story) return null;
  if (!follow || !story.open.some((x) => x.chapter === follow)) return story.follow ? { ...story, follow: null } : story;
  return story.follow === follow ? story : { ...story, follow };
}

/** 札を押して出す一覧の1行 */
export type FollowChoice = {
  /** 物語の id（章の id か `<種類>:<中身の id>`） */
  id: string;
  /** 題（「第4話 ネクストレベル」「レシピの物語 ほったらかしパン」） */
  label: string;
  /** 次にすること（台本の字） */
  act: string;
  /** いま帯に出しているものか */
  on: boolean;
  /** 受け取るだけの手順か（話す・思い出は、字が同じでも中身が物語ごとに違う） */
  plain: boolean;
};

/**
 * **札を押して出す一覧。** メインの章（始まっていれば）と、始まっていて終えていない中身の物語（始めた順）。
 * @param story 物語の欄（追う物語を足したもの）
 * @param band いま帯に出している手順
 * @return 一覧
 */
export function followChoices(story: StoryNow & { items?: readonly string[] }, band: StepNow | null): FollowChoice[] {
  const order = (id: string) => {
    if (id === story.chapter) return -1;
    const i = story.items?.indexOf(id) ?? -1;
    return i < 0 ? 1e6 : i;
  };
  return story.open
    .filter((st) => st.chapter !== story.chapter || story.ready)
    .map((st, i) => ({ st, i }))
    .sort((a, b) => order(a.st.chapter) - order(b.st.chapter) || a.i - b.i)
    .map(({ st }) => ({ id: st.chapter, label: storyLabel(st.chapter), act: actOf(st) ?? "", on: band?.chapter === st.chapter, plain: kindOf(st.step) === "reward" }));
}

/**
 * **同じ用事は1行にまとめる。** 字も補足も同じ行（名所の布を続けて外した人の「名所を撮れるようにする」）は、どれを選んでも
 * することが同じなので、選ばせない。いま帯に出している物語の行を残す。まとめるのは受け取るだけの手順だけ——「ネクストレベルニキと
 * 話す」が2つの料理で並んだときは、始まる話が違うので、どちらを進めるかを選べる（オーナー 2026-12-20）
 * @param list 一覧
 * @param hintOf 行の補足
 * @return まとめた一覧
 */
export function mergeSame4(list: readonly FollowChoice[], hintOf: (c: FollowChoice) => string | null): FollowChoice[] {
  const by = new Map<string, FollowChoice>();
  for (const c of list) {
    const key = `${c.plain ? "" : c.id}\n${c.act}\n${hintOf(c) ?? ""}`;
    const had = by.get(key);
    if (!had || (c.on && !had.on)) by.set(key, c);
  }
  return list.filter((c) => [...by.values()].includes(c));
}

/**
 * 端末に保存した選びを読む（読めなければ null）。
 * @return 物語の id
 */
export function readFollow(): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(FOLLOW_KEY);
  } catch {
    return null;
  }
}

/**
 * 選びを端末に保存し、窓へ知らせる（null で選びを消す）。
 * @param id 物語の id
 */
export function writeFollow(id: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (id) window.localStorage.setItem(FOLLOW_KEY, id);
    else window.localStorage.removeItem(FOLLOW_KEY);
  } catch {
    /* 保存できない端末（私的な閲覧など）でも、このページのあいだは知らせで効かせる */
  }
  window.dispatchEvent(new CustomEvent(FOLLOW_EVENT, { detail: id }));
}
