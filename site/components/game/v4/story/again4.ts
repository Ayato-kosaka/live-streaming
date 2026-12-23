"use client";

/**
 * **画面が自分から送る手順の、やり直し。**（VU-91。着いた・建物に入った・品がそろった・身に付けた）
 *
 * 自動で進む手順には押すボタンが無い。前は、送るのに1回失敗すると「送った」の印が残り、目的地に立っているのに物語が
 * 進まないまま、離れて戻るか開き直すまで止まっていた。届かなかった・島の手入れ中・混んでいた、なら間を空けて送り直し、
 * 電波が戻った・画面に戻ってきたときは待たずに送る。断られた（まだそろっていない）ときは送り直さない。
 */

import { useEffect, useRef, useState } from "react";

/** 送り直すまでの間（ミリ秒。3回目からは最後の間をくり返す） */
export const AGAIN_MS: readonly number[] = [3000, 10_000, 30_000];
/** 待てば通る断り */
const LATER = new Set(["down", "maintenance", "quota"]);

/** 送った結果。`busy` は、ほかの手順を送っている途中で送れなかった（済みしだい送る） */
export type AutoEnd = "done" | "later" | "busy";

/** 送り直せば通るかもしれない断りか */
export const again4 = (why: string): boolean => LATER.has(why);

/**
 * 鍵が立ったら1回送り、届かなければ送り直す。
 * @param key 送る手順の鍵（`""` は送るものが無い。鍵が消えたら忘れ、次に立ったときにまた送る）
 * @param busy ほかの手順を送っている途中か（そのあいだは待つ）
 * @param send 送る
 */
export function useAuto4(key: string, busy: boolean, send: () => Promise<AutoEnd>): void {
  const live = useRef(send);
  live.current = send;
  /** 送った鍵（同じ鍵を2回送らない） */
  const sent = useRef("");
  /** 続けて届かなかった回数 */
  const miss = useRef({ key: "", n: 0 });
  /** 送り直しを待っている鍵 */
  const [late, setLate] = useState("");
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (!key) {
      sent.current = "";
      miss.current = { key: "", n: 0 };
      setLate("");
      return;
    }
    if (busy || sent.current === key) return;
    sent.current = key;
    void live.current().then((r) => {
      if (sent.current !== key) return;
      /* 送っている途中の手順が済めば `busy` が下り、この effect がもう一度走る */
      if (r === "busy") sent.current = "";
      else if (r === "later") setLate(key);
    });
  }, [key, busy, turn]);

  useEffect(() => {
    if (!late || late !== key) return;
    const n = miss.current.key === key ? miss.current.n : 0;
    const go = () => {
      miss.current = { key, n: n + 1 };
      sent.current = "";
      setLate("");
      setTurn((t) => t + 1);
    };
    const timer = window.setTimeout(go, AGAIN_MS[Math.min(n, AGAIN_MS.length - 1)]);
    const seen = () => {
      if (document.visibilityState === "visible") go();
    };
    window.addEventListener("online", go);
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", go);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [late, key]);
}
