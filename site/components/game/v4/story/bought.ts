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
import { hintOf, needRows, type NeedRows } from "./hint";

/** 準備中の行の札の字（残りが分からないとき） */
export const BOUGHT_WORD = "準備中";

/** 中身の種類（`pet` は迎えた子。物語を終えると家に来る。`landmark` は布を外した名所）。絵と名前の引き方は `screens/place/bought4.tsx` */
export type BoughtKind4 = "recipe" | "trip" | "dish" | "pet" | "landmark";
/** 使えるようになると何ができるか（中身の種類ごと） */
const SOON: Readonly<Record<BoughtKind4, string>> = { recipe: "作れる", trip: "行ける", dish: "食べられる", pet: "家に来る", landmark: "撮れる" };

/**
 * 準備中の行の札（「お話のあとで作れる」。最後の1つだけは「つぎで作れる」）。「準備中」だけでは、買ったのに作れない理由も、いつ
 * 作れるかも分からなかった（通しのプレイ 2026-12-22）。残りの手順の数は言わない（「あと8つで作れる」は、すぐ下に並ぶ材料の数に
 * 読めた。同日の点検）。
 * @param kind 中身の種類
 * @param left 残っている手順の数（いまの手順を含む。古い口は返さない）
 * @param later お話を聞き終えても、まだ撮れない名所か（名所写真家を始める前・レベルが届く前）
 * @return 字
 */
export const soonWord = (kind: BoughtKind4, left?: number, later = false): string => later ? "お話のとちゅう" : `${left === 1 ? "つぎで" : "お話のあとで"}${SOON[kind]}`;

/** 買って、まだ使えない中身1つ（`needs` は、品をそろえる手順の材料の並び。あるときは `hint` の代わりに絵で出す。`line` は次にすることの1行。決まらなければ null。`soon` は札の字。`story` は物語の id。図鑑の「物語を見る」が追う物語にする） */
export type Bought = { id: string; line: string | null; soon: string; story: string; hint: string | null; needs?: NeedRows };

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
 * @param kind 中身の種類（レシピ・行き先・料理・ペット）
 * @param now いま（ミリ秒）
 * @param names 食材・街の名前（渡すと補足を足す）
 * @return 中身の id と、次にすることの1行
 *
 * 画面は、これを直に呼ばずに `screens/place/bought4.tsx` の `boughtRows4` から取る（絵・名前・材料・押す所がそろう）
 */
export function boughtOf(
  story: BoughtStory | null | undefined,
  kind: BoughtKind4,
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
    const needs = st && names ? needRows(st.needs, names.name, names.city) : null;
    const hint = st && names && !needs ? hintOf(st, { ...names, now, done: story.done, book: true }) : null;
    out.push({ id, line: st ? boughtLine(st, now) : null, soon: soonWord(kind, st?.left, !!st?.later), story: sid, hint, ...(needs ? { needs } : {}) });
  }
  return out;
}
