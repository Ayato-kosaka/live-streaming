"use client";

/**
 * **Ver.4 の島のメニューの赤い点を、画面に持つ。**（数え方は `fresh4.ts`。読み方は移行の文書 表8-13）
 *
 * 覚え（タイルごとに、前に開いたときの数）は端末に置く。手元の配りの撮影（`?v4mock=1`）は、置き場の名前を分ける。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { View4 } from "./api4";
import { DOT_TILES4, SEEN_KEY4, countsOf4, dotsOf4, nextReady4, readyOf4, settleSeen4, type Dot4, type Seen4 } from "./fresh4";

function readSeen(key: string): Seen4 {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}") as Seen4;
  } catch {
    return {};
  }
}
function writeSeen(key: string, s: Seen4) {
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    /* 覚えられない端末では、点が開くたびに消えるだけ */
  }
}

/**
 * タイルごとの点と、時計の点（どれかに点がある）と、開いたタイルの覚えを今の数にする口。
 * @param view 口の答え（読めていなければ null。点は出さない）
 * @param mock 手元の配りの撮影か
 */
export function useFresh4(view: View4 | null, mock: boolean) {
  const key = mock ? `${SEEN_KEY4}:v4mock` : SEEN_KEY4;
  const [seen, setSeen] = useState<Seen4>({});
  const loaded = useRef(false);
  /* 旅が帰る・編集が終わる時刻に数え直す（口を読み直さなくても、帰る時刻を過ぎた旅は受け取れる） */
  const [tick, setTick] = useState(0);
  const counts = useMemo(() => (view ? countsOf4(view) : null), [view]);
  const ready = useMemo(
    () => (view ? readyOf4(view, Date.now()) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 時刻が進んだら tick で数え直す
    [view, tick],
  );
  useEffect(() => {
    if (!view) return;
    const at = nextReady4(view, Date.now());
    if (at === null) return;
    const id = window.setTimeout(() => setTick((n) => n + 1), Math.min(30 * 60_000, Math.max(1000, at - Date.now() + 500)));
    return () => window.clearTimeout(id);
  }, [view, tick]);
  useEffect(() => {
    if (!counts) return;
    const base = loaded.current ? seen : readSeen(key);
    loaded.current = true;
    const next = settleSeen4(base, counts);
    if (next !== base) writeSeen(key, next);
    if (next !== seen) setSeen(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 数が変わったときだけ見直す
  }, [counts]);
  const fresh = useMemo(() => {
    if (!counts || !ready) return Object.fromEntries(DOT_TILES4.map((id) => [id, false])) as Record<Dot4, boolean>;
    return dotsOf4(seen, counts, ready);
  }, [seen, counts, ready]);
  const mark = useCallback(
    (id: string) => {
      if (!counts || !(DOT_TILES4 as readonly string[]).includes(id)) return;
      const t = id as Dot4;
      setSeen((s) => {
        if (s[t] === counts[t]) return s;
        const next = { ...s, [t]: counts[t] };
        writeSeen(key, next);
        return next;
      });
    },
    [counts, key],
  );
  return { fresh, any: DOT_TILES4.some((id) => fresh[id]), mark };
}
