/**
 * 「この国の歩きかた」を、**その日のぶんだけ**選ぶ。
 *
 * ## なぜ、これだけで1つのファイルなのか
 *
 * 選ぶ所が2つある。島を組む側（`components/isle/spec.ts`。サーバ）と、
 * 表紙の紙の板（`components/live/NextUp.tsx`。ブラウザ）。
 * **同じ式を2か所に書いていた**ので、片方だけ直すと、島の札と紙の板が
 * 別の国を指す。式はここに1本だけ置いて、両方がこれを呼ぶ。
 *
 * `spec.ts` に置かないのは、あちらを `"use client"` の部品から読むと
 * 島の材料（配信の一覧・伝説・国の表）が丸ごと束に入るから。
 * **ここは何も import しない。**
 */

/** 案内が当たる期間。**手で書かない**——国の表から導く（`spec.ts` の `guidesOf`） */
export type GuideSpan = {
  /** その国に入った日（JST の `YYYY-MM-DD`、その日を含む） */
  from: string;
  /** その国に居た最後の日（その日を含む）。まだ居れば無い */
  to?: string;
};

/** JST のその日（`YYYY-MM-DD`）。**ブラウザの時間帯で切らない**——
    日本の夜に見ている人と、現地（UTC+2）で見ているあやとで、入れ替わる日が1日ずれる */
export const guideDay = (d: Date) =>
  new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

/**
 * その日に当たる案内。**無ければ `null`。**
 *
 * 「いつでも当たる行」は無い。前は期間を書かない行が受け皿になっていて、
 * 滞在の期間が過ぎた日に**もう居ない国**の案内へ戻っていた。
 * どの行にも当たらない日は、案内を出さないのが本当のこと。
 */
export function guideOn<T extends GuideSpan>(items: readonly T[], on: Date): T | null {
  const day = guideDay(on);
  return items.find((g) => g.from <= day && (!g.to || day <= g.to)) ?? null;
}

/**
 * 1つの滞在が持つ案内を、**滞在の期間を案内の `from` で切って**、当たる期間を付ける。
 *
 * 滞在は国ごと（`docs/spec/model.md` M-13）なので、1つの国で街を移っても行は割らない。
 * 案内の `from` が、その案内に替わる日（無ければ滞在の `from`）。前の案内は、つぎの案内の `from` の前日まで。
 * 滞在が閉じていれば（`to`）、最後の案内もそこまで。**案内の `from` より前に滞在が終わっていれば、その案内は無い**
 * （当たらない日の無い案内を作らない）。
 *
 * @param span 滞在の期間（`spec.ts` の `staysOf` が表から導く）
 * @param guides 滞在の `guides`。`from` の順
 */
export function cutGuides<G extends { from?: string }>(
  span: GuideSpan,
  guides: readonly G[],
): (Omit<G, "from"> & GuideSpan)[] {
  const before = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) - 86400_000).toISOString().slice(0, 10);
  return guides.flatMap((g, i) => {
    const from = g.from && g.from > span.from ? g.from : span.from;
    const nextFrom = guides[i + 1] ? (guides[i + 1].from ?? span.from) : "";
    const to = [span.to ?? "", nextFrom ? before(nextFrom) : ""].filter(Boolean).sort()[0];
    return to && to < from ? [] : [{ ...g, from, ...(to ? { to } : {}) }];
  });
}

/**
 * 表紙の札（滞在1行）に付ける案内。**その滞在のものだけ**（同じ国・同じ着いた日）。前の国の案内を、つぎの国の札に付けない。
 *
 * - ［いまここ］（`here`）: 今日までに終わった案内は出さない
 * - ［つぎ］（`next`）: **日付に関係なく全部**。着く日の正午で1本選ぶと、あとから始まる街が札に付かなかった
 *
 * 並びは始まる日の順。
 */
export function guidesForStay<T extends GuideSpan & { country: string; stay: string }>(
  guides: readonly T[],
  stay: { country: string; from: string },
  role: "here" | "next",
  on: Date,
): T[] {
  const day = guideDay(on);
  return guides
    .filter((g) => g.country === stay.country && g.stay === stay.from)
    .filter((g) => role === "next" || !g.to || g.to >= day)
    .sort((a, b) => a.from.localeCompare(b.from));
}
