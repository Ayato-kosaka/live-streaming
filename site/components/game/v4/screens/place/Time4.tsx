"use client";

/**
 * **時間で進むものの部品（施設の画面の型に足す分）。**（VU-60・V-B08-4）
 *
 * | 部品 | 使い方 |
 * | --- | --- |
 * | `TimeLeft4` | 時間で進むもの（編集中の1本）。帯＋「あと12分」。帯は進んだ分。時刻は口が返した始めた時刻と終わる時刻だけ | `<TimeLeft4 from={startedAt} to={endsAt} now={now} />` |
 * | `useNow4` | 残りの時間を描き直す時計（画面が見えているあいだだけ進む） | `const now = useNow4(15_000);` |
 *
 * 施設の全画面・一番の操作・断りの知らせは `facility4.tsx`（乗り場・台所と同じ型）。
 */

import { useEffect, useState } from "react";
import { now4 } from "../../clock4";
import { leftAt } from "../../story/left";
import "../../ui/ui4.css";
import "./time4.css";

/**
 * 見えているあいだだけ進む時計。
 * @param ms 描き直す間（ミリ秒）
 * @param next 次に何かが変わる時刻（お世話ができるようになる時刻など）。その時刻ちょうどに、もう1回描き直す（無ければ省く）
 * @return いまの時刻
 */
export function useNow4(ms: number, next?: number | null): number {
  const [now, setNow] = useState(() => now4());
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "hidden") setNow(now4());
    };
    const id = window.setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ms]);
  useEffect(() => {
    const left = (next ?? 0) - now4();
    if (left <= 0 || left > ms) return;
    const id = window.setTimeout(() => setNow(now4()), left + 50);
    return () => window.clearTimeout(id);
  }, [ms, next, now]);
  return now;
}

/**
 * 残りの時間の帯（帯は進んだ分。字は残り）。
 * @param from 始めた時刻
 * @param to 終わる時刻
 * @param now いま
 * @param label 読み上げの名前
 */
export function TimeLeft4({ from, to, now, label }: { from: number; to: number; now: number; label?: string }) {
  const span = Math.max(1, to - from);
  const pct = Math.round(Math.min(1, Math.max(0, (now - from) / span)) * 100);
  return (
    <div className="tm4" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <span className="u4-meter-bar" aria-hidden="true">
        <i style={{ width: `${pct}%` }} />
      </span>
      <b className="tm4-n">{leftAt(to, now)}</b>
    </div>
  );
}
