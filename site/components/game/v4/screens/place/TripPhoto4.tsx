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

export default function TripPhoto4({ story, city, name }: { story: StoryNow | null; city: string | null; name?: string }) {
  const [page, setPage] = useState<Page4 | null>(null);
  useEffect(() => {
    if (!city || !name) return;
    let gone = false;
    import("../../story/momentPack").then(
      (m) => {
        const all = m.cityPages(story, city, name);
        if (gone || !all.length) return;
        const last = readLast();
        const p = all[(all.findIndex((x) => x.step === last[city]) + 1) % all.length];
        setPage(p);
        try {
          window.localStorage.setItem(KEY, JSON.stringify({ ...last, [city]: p.step }));
        } catch {
          /* 控えられない端末では、いつも最初の1枚 */
        }
      },
      () => {},
    );
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 板を開いたときに1枚を決める（途中で替えない）
  }, []);
  const src = page ? (page.photo ?? memoryThumb(page.video)) : null;
  if (!page || !src) return null;
  return (
    <figure className="st4-post" data-trip-photo={page.step}>
      <div className="st4-mo-print">
        <img src={src} alt="" width={640} height={512} decoding="async" referrerPolicy="no-referrer" onError={() => setPage(null)} />
        <DateStamp date={page.date} />
      </div>
      <figcaption>
        <small>荷物に入っていた写真</small>
        <b>{page.title}</b>
      </figcaption>
    </figure>
  );
}
