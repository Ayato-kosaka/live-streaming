/**
 * **買ったが、まだ使えない中身**（レシピ屋で買ったレシピ・行き先・料理のうち、物語の最後で受け取る前のもの。
 * `docs/island-game-v4-screens.md` VU-61 の注）。レシピ屋の板と、台所・乗り場の一覧に「準備中」の行で出し、次にすることを1行添える。
 *
 * 買った直後は使えないので、一覧に何も出さないと「買ったものが消えた」に見える（利用者の付箋 2026-12-20）。
 * 字は台本（`script.ts`）の手順の字だけを使い、仕組みの言葉（物語・手順など）を画面に出さない（§6）。
 * 進め方の案内は島の上の決めるボタン（`aim.ts` の `wantOf`・`sideStepOf`）と NPC のそばの「話す」がそのまま担う。
 *
 * React も `@/` も読まない（自己テスト `site/selftest/bought_pending_selftest.mjs` がその場で読む）。
 */

import { actOf, type StepNow } from "./aim";
import { waitLeft } from "./left";
import { stepOf } from "./items";
import { hintOf } from "./hint";

/** 準備中の行の札の字（残りが分からないとき） */
export const BOUGHT_WORD = "準備中";

/** 使えるようになると何ができるか（中身の種類ごと） */
const SOON: Readonly<Record<"recipe" | "trip" | "dish", string>> = { recipe: "作れる", trip: "行ける", dish: "食べられる" };

/**
 * 準備中の行の札（「あと3つで作れる」）。「準備中」だけでは、買ったのに作れない理由も、いつ作れるかも分からなかった
 * （通しのプレイ 2026-12-22）。「つ」で数えられるのは9まで。10を超える長いお話（ほったらかしパンは15）は、数でなく
 * 「お話のあとで作れる」と言う。
 * @param kind 中身の種類
 * @param left 残っている手順の数（いまの手順を含む。古い口は返さない）
 * @return 字
 */
export const soonWord = (kind: "recipe" | "trip" | "dish", left?: number): string =>
  !left || left < 1 ? `もうすぐ${SOON[kind]}` : left === 1 ? `つぎで${SOON[kind]}` : left > 9 ? `お話のあとで${SOON[kind]}` : `あと${left}つで${SOON[kind]}`;

/** 買って、まだ使えない中身1つ（`line` は次にすることの1行。決まらなければ null。`soon` は札の字。`story` は物語の id。図鑑の「物語を見る」が追う物語にする） */
export type Bought = { id: string; line: string | null; soon: string; story: string; hint: string | null };

/** ここが読む物語の欄（口の `story` のうち、始めた中身・終えた章・いまの手順） */
export type BoughtStory = {
  open: readonly StepNow[];
  done: readonly string[];
  items?: readonly string[];
};

/**
 * 次にすることの1行（台本の字。待つ手順は残りの時間を添える）。
 * @param st いまの手順
 * @param now いま（ミリ秒）
 * @return 字（台本に無い手順は null）
 */
export function boughtLine(st: StepNow, now: number): string | null {
  const s = stepOf(st.step);
  if (!s) return null;
  if (s.kind === "wait") {
    const left = waitLeft(st.until, now);
    return left ? `${s.act}（${left}）` : `${s.act}（もう終わったころ）`;
  }
  return actOf(st);
}

/**
 * **買って、まだ使えない中身**（買った順）。受け取ったもの・買っていないものは入れない。
 * @param story 物語の欄（無ければ空）
 * @param kind 中身の種類（レシピ・行き先・料理）
 * @param now いま（ミリ秒）
 * @param names 食材・街の名前（渡すと補足を足す）
 * @return 中身の id と、次にすることの1行
 */
export function boughtOf(
  story: BoughtStory | null | undefined,
  kind: "recipe" | "trip" | "dish",
  now: number,
  names?: { name: (food: string) => string; city?: (id: string) => string | null },
): Bought[] {
  if (!story) return [];
  const head = `${kind}:`;
  const out: Bought[] = [];
  for (const sid of story.items ?? []) {
    if (!sid.startsWith(head) || story.done.includes(sid)) continue;
    const id = sid.slice(head.length);
    if (out.some((b) => b.id === id)) continue;
    const st = story.open.find((x) => x.chapter === sid);
    /* 補足（どこで・いくつ。`hint.ts`）は、食材の名前を渡されたときだけ（図鑑・レシピ屋） */
    const hint = st && names ? hintOf(st, { ...names, now, done: story.done, book: true }) : null;
    out.push({ id, line: st ? boughtLine(st, now) : null, soon: soonWord(kind, st?.left), story: sid, hint });
  }
  return out;
}
