"use client";

/**
 * 3つのミニゲームで共通に使う、小さな絵と時計。
 *
 * 印は絵文字を使わず自前の SVG（`docs/island-design.md` 1章）。上からの光（上を明るくする縦のグラデーション）を
 * 共通の `<defs>` に1つ置いて全部から参照する（2章）。
 */

import { useEffect, useRef } from "react";
import type { Store } from "./run";

/** 印の光（ページに1回だけ置く） */
export function V4Defs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <linearGradient id="gv4-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe68a" />
          <stop offset="1" stopColor="#f6b928" />
        </linearGradient>
        <linearGradient id="gv4-dim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#efe3c2" />
          <stop offset="1" stopColor="#dccb9c" />
        </linearGradient>
        <linearGradient id="gv4-ink" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7a5a26" />
          <stop offset="1" stopColor="#5b3f15" />
        </linearGradient>
        <linearGradient id="gv4-leaf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fe08a" />
          <stop offset="1" stopColor="#3fae54" />
        </linearGradient>
        <linearGradient id="gv4-flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd25a" />
          <stop offset="1" stopColor="#ff7a2e" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const STAR = "M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4L2.8 9.3l6.4-.8z";

/** 星の並び（押せないので厚みを付けない）。`of` 個のうち `n` 個を金に、`cap` を超える分は薄く出さない */
export function Stars({ n, of = 5, size = 20, label }: { n: number; of?: number; size?: number; label?: string }) {
  return (
    <span className="gv4-stars" role="img" aria-label={label ?? `星${n}`}>
      {Array.from({ length: of }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <path d={STAR} fill={i < n ? "url(#gv4-gold)" : "url(#gv4-dim)"} stroke={i < n ? "#d08a12" : "#c9b888"} strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}

export type V4IconName = "camera" | "video" | "spatula" | "flame" | "film" | "bulb" | "pot" | "seat";

/** 小さな印。色は CSS の color に従う線と、光のグラデーションの面で描く */
export function V4Icon({ name, size = 22 }: { name: V4IconName; size?: number }) {
  const s = { width: size, height: size };
  switch (name) {
    case "camera":
      return (
        <svg {...s} viewBox="0 0 24 24" aria-hidden>
          <rect x="2.5" y="6.5" width="19" height="13" rx="3.5" fill="url(#gv4-ink)" />
          <path d="M8 6.5l1.6-2.4h4.8L16 6.5z" fill="url(#gv4-ink)" />
          <circle cx="12" cy="13" r="4.4" fill="#fffae4" />
          <circle cx="12" cy="13" r="2.6" fill="#5b8fd6" />
          <circle cx="11" cy="12" r="0.9" fill="#fff" />
          <circle cx="18" cy="9.4" r="1" fill="#ffd25a" />
        </svg>
      );
    case "video":
      return (
        <svg {...s} viewBox="0 0 24 24" aria-hidden>
          <rect x="2.5" y="6" width="13.5" height="12" rx="3" fill="url(#gv4-ink)" />
          <path d="M16 10.2l5-3v9.6l-5-3z" fill="url(#gv4-ink)" />
          <circle cx="7" cy="10" r="1.5" fill="#ff7092" />
        </svg>
      );
    case "spatula":
      return (
        <svg {...s} viewBox="0 0 24 24" aria-hidden>
          <rect x="5" y="2.8" width="9" height="9.5" rx="2.2" fill="url(#gv4-ink)" transform="rotate(-18 9.5 7.5)" />
          <path d="M9.8 8.4h1.2M8.9 6h3" stroke="#fffae4" strokeWidth="1.1" strokeLinecap="round" transform="rotate(-18 9.5 7.5)" />
          <rect x="11.2" y="11" width="2.6" height="10.5" rx="1.3" fill="#c97a2a" transform="rotate(-18 12.5 16)" />
        </svg>
      );
    case "flame":
      return (
        <svg {...s} viewBox="0 0 24 24" aria-hidden>
          <path d="M12 2.5c1.2 3.4 5.6 5.6 5.6 10.6A5.6 5.6 0 0 1 12 21a5.6 5.6 0 0 1-5.6-5.6c0-3 1.8-4.4 2.6-6.4.6 1.6 1.4 2.4 2.2 2.6C10.6 8.8 11 5.6 12 2.5z" fill="url(#gv4-flame)" />
          <path d="M12 12.2c.8 1.6 2.6 2.4 2.6 4.4a2.6 2.6 0 0 1-5.2 0c0-1.6 1.4-2.4 2.6-4.4z" fill="#fff1b0" />
        </svg>
      );
    case "film":
      return (
        <svg {...s} viewBox="0 0 24 24" aria-hidden>
          <rect x="4" y="3" width="16" height="18" rx="3" fill="currentColor" />
          <rect x="7" y="7" width="10" height="10" rx="1.6" fill="#fffae4" opacity="0.9" />
        </svg>
      );
    case "bulb":
      return (
        <svg {...s} viewBox="0 0 24 24" aria-hidden>
          <path d="M12 3a6 6 0 0 1 3.6 10.8c-.8.6-1.1 1.3-1.1 2.2h-5c0-.9-.3-1.6-1.1-2.2A6 6 0 0 1 12 3z" fill="url(#gv4-gold)" />
          <rect x="9.3" y="17" width="5.4" height="3.6" rx="1.4" fill="url(#gv4-ink)" />
        </svg>
      );
    case "pot":
      return (
        <svg {...s} viewBox="0 0 24 24" aria-hidden>
          <path d="M4 10h16v5.5A4.5 4.5 0 0 1 15.5 20h-7A4.5 4.5 0 0 1 4 15.5z" fill="url(#gv4-ink)" />
          <rect x="3" y="8" width="18" height="3" rx="1.5" fill="#8a6730" />
          <path d="M9 6.5c0-1.2 1-1.8 1-3M13 6.5c0-1.2 1-1.8 1-3" stroke="#c9b888" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "seat":
      return (
        <svg {...s} viewBox="0 0 24 24" aria-hidden>
          <rect x="6" y="3.5" width="12" height="9" rx="3" fill="url(#gv4-ink)" />
          <rect x="4.5" y="11.5" width="15" height="4" rx="2" fill="#8a6730" />
          <path d="M7 15.5V21M17 15.5V21" stroke="#8a6730" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

/** ブラウザの保存（localStorage）を `Store` にする。使えない端末では、その場かぎりの保存に落ちる */
export function browserStore(): Store {
  const mem = new Map<string, string>();
  const ls = (() => {
    try {
      const k = "gv4.__probe";
      window.localStorage.setItem(k, "1");
      window.localStorage.removeItem(k);
      return window.localStorage;
    } catch {
      return null;
    }
  })();
  return {
    get: (k) => (ls ? ls.getItem(k) : (mem.get(k) ?? null)),
    set: (k, v) => {
      if (ls) ls.setItem(k, v);
      else mem.set(k, v);
    },
    del: (k) => {
      if (ls) ls.removeItem(k);
      else mem.delete(k);
    },
  };
}

/**
 * **遊んでいる時間の時計。** 画面が見えているあいだだけ進む（V-X08-4: 離れているあいだ、時間を進めない）。
 * `running` のあいだ毎フレーム `onFrame(t)` を呼ぶ（React の外で絵を動かすため）。見えなくなったら `onHide(t)` を1回呼んで止まる。
 * `base` は再開したときの、ここまで遊んだ時間。
 *
 * **1つの遊びの中で段（問いなど）ごとに数え直すときは、`turn` に段の鍵を渡す**（鍵が替わると、`base` から数え直す）。
 * 止めた・段の替わった時計は、片づけ（効果の後始末）が回る前でも `onFrame` を呼ばない。React は描いたあとの片づけを次の1コマより
 * 後に回すことがあり、前は、使い切った前の問いの時間のまま新しい問いの `onFrame` が1回走って、答えていない2問目が時間切れで送られた
 */
export function useGameClock({
  running,
  turn = "",
  base,
  onFrame,
  onHide,
}: {
  running: boolean;
  turn?: string;
  base: number;
  onFrame: (t: number) => void;
  onHide: (t: number) => void;
}): { current: () => number } {
  const clock = useRef<() => number>(() => base);
  const frame = useRef(onFrame);
  const hide = useRef(onHide);
  frame.current = onFrame;
  hide.current = onHide;
  /** いま回っていてよい段（止まっていれば null）。描いた時点で替わるので、片づけを待たない */
  const want = useRef<string | null>(null);
  want.current = running ? turn : null;
  useEffect(() => {
    if (!running) return;
    const mine = turn;
    let origin = performance.now();
    let from = base;
    let id = 0;
    let live = document.visibilityState !== "hidden";
    const now = () => (live ? from + (performance.now() - origin) : from);
    clock.current = now;
    const loop = () => {
      if (!live) return;
      if (want.current === mine) frame.current(now());
      id = requestAnimationFrame(loop);
    };
    const away = () => {
      if (!live) return;
      const t = now();
      live = false;
      cancelAnimationFrame(id);
      from = t;
      hide.current(t);
    };
    const back = () => {
      if (live || document.visibilityState === "hidden") return;
      live = true;
      origin = performance.now();
      id = requestAnimationFrame(loop);
    };
    const vis = () => (document.visibilityState === "hidden" ? away() : back());
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", away);
    window.addEventListener("pageshow", back);
    if (live) id = requestAnimationFrame(loop);
    return () => {
      /* 面を閉じた・ほかのミニゲームへ移った・1回が終わった。終わっていなければ、離れたのと同じに扱う */
      if (live) {
        const t = now();
        live = false;
        cancelAnimationFrame(id);
        hide.current(t);
      }
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", away);
      window.removeEventListener("pageshow", back);
    };
    /* 1回の中の再開は、この中で数える。base は始めたとき・開き直したとき・段が替わったときだけ読む */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, turn]);
  return clock;
}
