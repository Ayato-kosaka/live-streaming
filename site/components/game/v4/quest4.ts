/**
 * **建設中の名所の進み。前に見せた値より戻さない。**（VU-31-1・決定の記録 0126）
 *
 * 島のまとめは1分に1回なので、遊んだ直後に口が返す進みには、自分の分がまだ入っていない。そのまま出すと、「+25」と出た
 * すぐあとに名所の板を開いても帯が動いておらず、次に開いたときには前より短く見えることもある。操作の答えの `got.quest`
 * （自分の分）を先に重ね、同じ軒なら、見せた値と口の値の大きい方を出す（まとめに入れば口の値が追いつくので、二重に数えない）。
 *
 * React を読まない。
 */

import type { Plot4, Quest4 } from "./api4";

/** 閉じて開き直しても戻さない（まとめまでの1分のあいだ） */
const KEY = "v4-quest-seen";
let seen: Record<string, number> | null = null;

function load(): Record<string, number> {
  if (seen) return seen;
  try {
    seen = JSON.parse(window.sessionStorage.getItem(KEY) ?? "{}") as Record<string, number>;
  } catch {
    seen = {};
  }
  return seen;
}
function keep(): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(seen));
  } catch {
    /* 書けない端末では、開いているあいだだけ覚える */
  }
}

/**
 * 板に出す進み（同じ軒なら、前に見せた値より戻さない。`need` で止める）。
 * @param plots 口の建設中の名所
 * @return 進みを直した名所
 */
export function shownPlots4(plots: readonly Plot4[]): Plot4[] {
  const s = load();
  const out = plots.map((p) => ({ ...p, have: Math.min(p.need, Math.max(p.have, s[p.id] ?? 0)) }));
  /* 建った軒は忘れる */
  seen = Object.fromEntries(out.map((p) => [p.id, p.have]));
  keep();
  return out;
}

/**
 * 操作の答えの自分の分を、先に重ねる。
 * @param before 操作の前の、口の建設中の名所
 * @param got 操作の答えの `got.quest`
 */
export function addQuest4(before: readonly Plot4[] | undefined, got: readonly Quest4[]): void {
  const s = load();
  for (const q of got) {
    const at = Math.max(s[q.id] ?? 0, before?.find((p) => p?.id === q.id)?.have ?? 0);
    s[q.id] = at + q.add;
  }
  keep();
}

/**
 * 知らせに出す並び（効いた名所を先に・多く入った順。0 は出さない）。
 * @param quest 操作の答えの `got.quest`
 * @return 並べたもの
 */
export const questLine4 = (quest: readonly Quest4[]): Quest4[] => quest.filter((q) => q.add > 0).sort((a, b) => Number(b.hot) - Number(a.hot) || b.add - a.add);

/** 選ぶ所の品に添えるもの: 効く名所と、デイリー依頼に要る品か */
export type Pick4 = { plots: string[]; asked: boolean };

/** 素材（`v:` 動画・`f:` 写真）を、もとの対象（お店の料理 `o:`・名所 `l:`）の鍵にする。ほかの鍵はそのまま */
export const sourceKey4 = (key: string): string => {
  const [head, id] = key.split(":");
  return head === "v" ? `o:${id}` : head === "f" ? `l:${id}` : key;
};

/**
 * 選ぶ所の品1つに、効く名所と依頼の印を付けるか（VU-31-1 の「選ぶところ」。前の口では何も付かない）。
 * @param view くらし
 * @param type 選んですること（依頼の種類）
 * @param key 選ぶ品の鍵（`t:tirana`・`v:sufllaqe:2`）
 * @return 効く名所（板の並び）と、まだ達成していない依頼の品か
 */
export function pickOf4(view: { coop?: { plots?: readonly Plot4[] }; daily?: { tasks: readonly { type: string; on?: string; done: boolean }[] } }, type: string, key: string): Pick4 {
  const on = sourceKey4(key);
  return {
    plots: (view.coop?.plots ?? []).filter((p) => p?.shot === on || !!p?.likes?.includes(on)).map((p) => p.id),
    asked: (view.daily?.tasks ?? []).some((t) => t?.type === type && !t.done && !!t.on && sourceKey4(t.on) === on),
  };
}
