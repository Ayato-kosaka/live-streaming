"use client";

/**
 * **電波が切れたときの島**（レビュー 2026-12-23・記録 #425）。
 *
 * - 絵: 読めなかった絵は、壊れた絵の四角を出さず、下地だけにする。つながったら取り直す（`usePics4`）
 * - よく使う小さい絵（食材・住人の顔・料理）は、島に降りたあとの手の空いた時間に先に読んでおく（`warmPics4`）
 * - 島から別の面へ出る前に、その面が読めるかを確かめる（`reach4`）。確かめずに移ると、ブラウザの誤りの画面になり、島に戻れない
 * - 切れているあいだの1行は、送っている途中の1行と同じ場所に出す（`sending4.tsx`。VU-91）
 */
import { useEffect, useSyncExternalStore } from "react";
import { warmArt, mayWarm } from "../../warm";

/** 別の面が読めるかを待つ長さ（ミリ秒） */
const REACH_MS = 5000;
/** 読めなかった絵を取り直す間（ミリ秒。つながった知らせが来ない端末のため） */
const AGAIN_MS = 8000;

/**
 * 面が読めるか（島から出る前に確かめる）。答えが来れば、中身は問わない。
 * @param href 行き先
 * @return 読めるか
 */
export async function reach4(href: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), REACH_MS);
  try {
    await fetch(href, { method: "HEAD", cache: "no-store", signal: stop.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** 電波が切れているか（押した瞬間に見る） */
export const offline4 = (): boolean => typeof navigator !== "undefined" && navigator.onLine === false;

/** 電波が切れているか（端末がそう言っているとき） */
export const useOffline4 = (): boolean =>
  useSyncExternalStore(
    (f) => {
      window.addEventListener("online", f);
      window.addEventListener("offline", f);
      return () => {
        window.removeEventListener("online", f);
        window.removeEventListener("offline", f);
      };
    },
    () => navigator.onLine === false,
    () => false,
  );

/** 読めなかった絵の印（`ui4.css` が隠し、下地を敷く） */
const OFF = "data-off";

/** 歩く画面の絵（島の枠と、その上の板）の、読めなかったときの受け止め */
export function usePics4(): void {
  useEffect(() => {
    const mine = (e: Event) => (e.target instanceof HTMLImageElement && !e.target.dataset.own ? e.target : null);
    let timer = 0;
    const again = () => {
      window.clearTimeout(timer);
      timer = 0;
      for (const img of document.querySelectorAll<HTMLImageElement>(`img[${OFF}]`)) {
        const src = img.getAttribute("src");
        if (src) img.src = src;
      }
    };
    const fail = (e: Event) => {
      const img = mine(e);
      if (!img || !img.getAttribute("src")) return;
      img.setAttribute(OFF, "");
      if (!timer) timer = window.setTimeout(again, AGAIN_MS);
    };
    const ok = (e: Event) => mine(e)?.removeAttribute(OFF);
    /* 絵の知らせは上へ流れないので、つかまえる向きで受ける */
    document.addEventListener("error", fail, true);
    document.addEventListener("load", ok, true);
    window.addEventListener("online", again);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("error", fail, true);
      document.removeEventListener("load", ok, true);
      window.removeEventListener("online", again);
    };
  }, []);
}

/**
 * よく使う小さい絵を、手の空いた時間に読んでおく（データを節約する端末・遅い回線では読まない）。
 * @param srcs 絵の道（`null` は飛ばす）
 * @param on 始めてよいか（島に降りて、描き終わったあと）
 */
export function useWarmPics4(srcs: () => readonly (string | null | undefined)[], on: boolean): void {
  useEffect(() => {
    if (!on || !mayWarm()) return;
    let stop: (() => void) | null = null;
    const timer = window.setTimeout(() => {
      stop = warmArt([...new Set(srcs().filter((s): s is string => !!s))]);
    }, 1200);
    return () => {
      window.clearTimeout(timer);
      stop?.();
    };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps -- 降りたときの1回だけ
}
