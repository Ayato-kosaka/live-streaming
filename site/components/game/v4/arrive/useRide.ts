/**
 * **島に着くまでの場面（`Arrive.tsx`）を、いつ出して・どこまで進め・いつ消すか。**（決定の記録 0109。呼ぶのは `../../GameLive.tsx`）
 *
 * - 押した瞬間に出す。ただし描き手がもう島を描き終えているときは、すぐ降りるので出さない（0.5 秒たっても近景が動き始めない
 *   ときだけ出す）
 * - 近景が動き始めたら、場面は消えていく（島は下でもう動いているので、待ちは延びない）。早く着きすぎたら、
 *   出してから `RIDE_MIN_MS` までは見せる（一瞬の点滅にしない）
 * - `RIDE_LATE_MS` を過ぎても着かなければ、戻り口を出す（読み込みは続けている。着けばそのまま島へ）
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { liteLevel } from "../../guard";
import { replaceUrl } from "../../backStack";
import { heroOf, heroStale, keepHero, type Rider } from "./hero";
import { arriveSrcs, turnNow } from "./legs";

/** 出してから、最低これだけは見せる（ミリ秒） */
export const RIDE_MIN_MS = 700;
/** 着いてから場面が消えるまで（`arrive.css` の `ar-gone` と組） */
export const RIDE_OUT_MS = 640;
/** これを過ぎても着かなければ、もう一度・トップへ戻るを出す */
export const RIDE_LATE_MS = 20000;
/** 描き手がもう島を描き終えているとき、出すまでに待つ長さ */
const LIVE_WAIT_MS = 500;

const reduced = () => {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

/**
 * 弱い端末か（コアが4つまで・メモリが4GB まで）。メモリを教えないブラウザ（iPhone）は、コアの数も当てにならないので見ない。
 * 前に落ちたかを見る `liteLevel()` と違い、はじめて来た端末でも決まる
 */
const weakDevice = () => {
  const n = navigator as Navigator & { deviceMemory?: number };
  return n.deviceMemory !== undefined && (n.deviceMemory <= 4 || n.hardwareConcurrency <= 4);
};

export type RideView = {
  out: boolean;
  still: boolean;
  weak: boolean;
  hero: Rider | null;
  late: boolean;
  onRetry: () => void;
};

/**
 * @param i.busy 近景を頼んだのに、まだ動き始めていない
 * @param i.live 描き手が島を描き終えている
 * @param i.uid ログインしている人（いなければ null・まだ分からないあいだは undefined）
 * @param i.token 合言葉（本人の姿を聞く）
 * @return 出すもの（出さないあいだは null）
 */
export function useRide(i: { busy: boolean; live: boolean; uid: string | null | undefined; token: () => Promise<string | null> }): RideView | null {
  const { busy, live, uid } = i;
  const [on, setOn] = useState(false);
  const [out, setOut] = useState(false);
  const [late, setLate] = useState(false);
  const shown = useRef(0);
  const liveRef = useRef(live);
  liveRef.current = live;

  useEffect(() => {
    if (busy) {
      const show = () => {
        shown.current = performance.now();
        setOut(false);
        setOn(true);
      };
      const t = liveRef.current ? window.setTimeout(show, LIVE_WAIT_MS) : 0;
      if (!t) show();
      const l = window.setTimeout(() => setLate(true), RIDE_LATE_MS);
      return () => {
        window.clearTimeout(t);
        window.clearTimeout(l);
        setLate(false);
      };
    }
    if (!shown.current) return;
    let gone = 0;
    const leave = () => {
      setOut(true);
      gone = window.setTimeout(() => {
        shown.current = 0;
        setOn(false);
        setOut(false);
      }, RIDE_OUT_MS);
    };
    /* 着いた直後は主の処理が混むので、待つ分が無ければ次の番を待たずに消し始める */
    const rest = RIDE_MIN_MS - (performance.now() - shown.current);
    const t = rest > 0 ? window.setTimeout(leave, rest) : 0;
    if (!t) leave();
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(gone);
    };
  }, [busy]);

  /* 出しているあいだは、下のページを送らせない（近景に入ってからは `GameLive` が止める） */
  useEffect(() => {
    if (!on || out) return;
    const no = (e: Event) => e.preventDefault();
    const opt = { passive: false } as const;
    document.addEventListener("touchmove", no, opt);
    document.addEventListener("wheel", no, opt);
    return () => {
      document.removeEventListener("touchmove", no);
      document.removeEventListener("wheel", no);
    };
  }, [on, out]);

  /*
   * 表紙を見ているあいだに、場面の絵と本人の姿を用意しておく。歩く画面の先読み（`../../warm.ts`。約 2MB）より先・軽い
   * （合わせて 0.2MB 弱）ので、人が触れたときか、表紙を見て 1.5 秒たったときに始める。回線を節約している端末では取りにいかない
   */
  const tokenRef = useRef(i.token);
  tokenRef.current = i.token;
  useEffect(() => {
    let done = false;
    let timer = 0;
    const evs = ["pointerdown", "touchstart", "scroll", "keydown", "mousemove"] as const;
    const off = () => {
      window.clearTimeout(timer);
      for (const e of evs) window.removeEventListener(e, run);
    };
    function run() {
      if (done) return;
      done = true;
      off();
      void import("../../warm")
        .then((m) => {
          if (m.mayWarm()) m.warmArt(arriveSrcs(turnNow(), liteLevel() >= 1 || reduced()));
        })
        .catch(() => {});
      if (!uid || !heroStale(uid)) return;
      /* 絵の id は `/me` と同じ口、描かれている範囲は表から（どちらも、ログインしている人が1日に1回だけ読む） */
      void Promise.all([import("../../api"), import("@/content/characterBox")])
        .then(async ([a, b]) => {
          const id = await a.realApi(() => tokenRef.current()).character();
          keepHero(uid, id ? { id, box: b.charBox(id) } : null);
        })
        .catch(() => {});
    }
    const go = () => {
      for (const e of evs) window.addEventListener(e, run, { passive: true });
      timer = window.setTimeout(run, 1500);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      window.removeEventListener("load", go);
      off();
    };
  }, [uid]);

  /* もう一度: 表紙から開き直して、そのまま歩きにいく（`GameLive` の `?walk=1`） */
  const onRetry = useCallback(() => {
    const u = new URL(window.location.href);
    u.searchParams.set("walk", "1");
    replaceUrl(u.pathname + u.search + u.hash);
    window.location.reload();
  }, []);
  if (!on) return null;
  return { out, still: liteLevel() >= 1 || reduced(), weak: weakDevice(), hero: heroOf(uid), late: late && !out, onRetry };
}
