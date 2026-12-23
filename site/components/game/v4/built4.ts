/**
 * **建った名所を、本人に知らせる。**（V-F01-1・VU-31-1）島のみんなで建てた名所は布をかぶって立ち、本人が前に立って布を外す。
 *
 * 前は「+25」の知らせのあと、完成しても何も言わなかった。島クエストからは工事の行が消えるだけで、どこへ行けばよいかも分からなかった
 * （遊んだ点検 2026-12-23）。いまは、完成したら1回（留守のあいだの完成は、次に降りたときに1回）、名前と「行き方」を1枚で出す。
 * 布を外すまでは、島クエストの頭にも行が残る（`Hobby4.tsx` の `Quest`）。
 *
 * どこまで言ったかは端末に覚える。覚えの無い端末（初めて・消えた）では、前から建っていたものを「完成しました」と言わない。
 */

import type { View4 } from "./api4";
import { veilNames4 } from "./screens/hobby/hobby4";
import { towerOf } from "./screens/place/fields4";

/** 覚えの置き場（言い終えた名所の id） */
export const BUILT_KEY4 = "ayato-v4-built";

/** 本人がまだ布を外していない名所（建つ順） */
export const veiledOf4 = (view: View4 | null | undefined): string[] => (view ? (towerOf(view)?.veils ?? []) : []).filter((v) => v.state === "veil").map((v) => v.id);

/** 言うこと（`ids` は新しい順。`fresh` は、いま完成したものか） */
export type BuiltNews4 = { ids: string[]; fresh: boolean };

/**
 * まだ言っていない完成
 * @param was 覚え（無ければ null）
 * @param now いま布をかぶっている名所（建つ順）
 * @param free 導入（第7話まで）を終えた人か。終えるまでは、前から建っていた名所のことを言わない（いまの手順の邪魔をしない）
 * @return 言うこと（無ければ null）
 */
export function builtNews4(was: readonly string[] | null, now: readonly string[], free: boolean): BuiltNews4 | null {
  const ids = (was ? now.filter((id) => !was.includes(id)) : free ? [...now] : []).reverse();
  return ids.length ? { ids, fresh: !!was } : null;
}

/** 知らせの1枚の字 */
export const builtLine4 = (n: BuiltNews4): string => (n.fresh ? `${veilNames4(n.ids)}が完成しました` : `${veilNames4(n.ids)}の布を外せます`);

/** 覚えを読む（無い・読めないなら null） */
export function readBuilt4(): string[] | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(BUILT_KEY4) ?? "null") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : null;
  } catch {
    return null;
  }
}

/** 覚える（覚えられない端末では、次に降りたときにもう1回言う） */
export function writeBuilt4(ids: readonly string[]): void {
  try {
    window.localStorage.setItem(BUILT_KEY4, JSON.stringify(ids));
  } catch {
    /* 覚えなくてよい */
  }
}
