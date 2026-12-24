"use client";

/**
 * **旅の荷物に入っている、旅先の写真1枚。**（VU-93・決定の記録 0122。`Station4.tsx` の受け取りの板の中に置く）
 *
 * 新しい板は開かない。アルバムにもう貼ってあるその街の1枚を、受け取るたびに順に替えて見せる（`story/momentPack.ts` の
 * `cityPages`。前に見せた1枚はこの端末に控える）。中身の束か写真が読めなければ、何も出さない（受け取りは止めない）。
 */

import { useEffect, useState } from "react";
import type { StoryNow } from "../../story/aim";
import { memoryThumb } from "../../story/memoryArt";
import type { Page4 } from "../../story/momentPack";
import { DateStamp } from "../../story/Moment4";

const KEY = "island-game:trip-photo";

function readLast(): Record<string, string> {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || "{}") as unknown;
    return v && typeof v === "object" ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

type Pack = typeof import("../../story/momentPack");
let pack: Pack | null = null;
const loadPack = () => import("../../story/momentPack").then((m) => (pack = m));
/** 中身の束を先に読んでおく（乗り場を開いたとき。`Station4.tsx`） */
export const warmTripPhoto = (): void => void loadPack().catch(() => {});

/** この荷物に入れる1枚を決める（順に替わる） */
function pickPage(m: Pack, story: StoryNow | null, city: string, name: string): Page4 | null {
  const all = m.cityPages(story, city, name);
  if (!all.length) return null;
  return all[(all.findIndex((x) => x.step === readLast()[city]) + 1) % all.length];
}

export default function TripPhoto4({ story, city, name }: { story: StoryNow | null; city: string | null; name?: string }) {
  /* 束がもう手元に在れば、はじめの1コマから写真の場所を取る。前は決まるまで何も出さず、荷物の札があとから伸びてボタンが動いた */
  const [page, setPage] = useState<Page4 | null | undefined>(() => (city && name ? (pack ? pickPage(pack, story, city, name) : undefined) : null));
  useEffect(() => {
    if (page !== undefined || !city || !name) return;
    let gone = false;
    loadPack().then(
      (m) => !gone && setPage(pickPage(m, story, city, name)),
      () => !gone && setPage(null),
    );
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 板を開いたときに1枚を決める（途中で替えない）
  }, []);
  const step = page?.step;
  useEffect(() => {
    if (!step || !city) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ ...readLast(), [city]: step }));
    } catch {
      /* 控えられない端末では、いつも最初の1枚 */
    }
  }, [step, city]);
  const src = page ? (page.photo ?? memoryThumb(page.video)) : null;
  if (page === null || (page && !src)) return null;
  return (
    <figure className="st4-post" data-trip-photo={step ?? ""} aria-busy={!page}>
      <div className="st4-mo-print">
        {page && src ? (
          <>
            <img src={src} alt="" width={640} height={512} decoding="async" referrerPolicy="no-referrer" onError={() => setPage(null)} />
            <DateStamp date={page.date} />
          </>
        ) : (
          <span className="st4-post-wait" />
        )}
      </div>
      <figcaption>
        <small>荷物に入っていた写真</small>
        <b>{page?.title ?? "\u00a0"}</b>
      </figcaption>
    </figure>
  );
}
