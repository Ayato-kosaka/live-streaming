"use client";

/**
 * **くらしを読み直す時刻。**（画面で自分から `GET /me` を読むのは、この1か所だけ）
 *
 * 「次に替わる時刻」は口が `view.nextAt` で言う（スタミナ・採集・旅・コンロ・席・撮影・編集・ペット・市場・日の切れ目の
 * いちばん早いもの。口の部品は、替わる時刻を書かないと型検査が通らない）。画面は自分で数えない。前は画面が元気と採集だけを
 * 数え、施設ごとに同じ式を書き足していたので、書き忘れた所（ペットの元気・市場の期限・飲食店の席）は、開いているあいだ
 * 古いままだった（2026-12-23 の総点検）。
 *
 * 秒ごとに減る残り時間の字と鍋の針は、これまでどおり画面が手元の時計で数える。
 */

import { useEffect, useRef } from "react";
import type { View4 } from "./api4";
import { now4 } from "./clock4";

/**
 * 次に何かが替わる時刻（読み直す合図）。
 * @param v 口の答え
 * @return 時刻（無い・前の口の答えなら null。null のあいだは30分おきに読む）
 */
export const nextChange4 = (v: Pick<View4, "nextAt"> | null | undefined): number | null => (typeof v?.nextAt === "number" ? v.nextAt : null);

/**
 * 読み直すまで待つ長さ。長くても30分で1度読み直す。過ぎているのに口がまだ替わっていない（時計が少し進んでいる）ときは、
 * 15秒おき（続けて叩かない）
 * @param due 次に替わる時刻（無ければ null）
 * @param now 島の時計の、いま
 */
export const waitChange4 = (due: number | null, now: number): number =>
  due !== null && due <= now - 1000 ? 15_000 : Math.min(30 * 60_000, Math.max(1000, (due ?? Infinity) - now + 500));

/**
 * **次に替わる時刻に、1度だけ読み直す。** 見えていないタブでは読まず、見えたときに1度読む。端末が眠っていて時計が進まなかった
 * ときも、見えた・板を開いた（`look` が替わった）ときに、過ぎていれば読む。読めなかったら、同じ待ちかたでまた読む。
 * @param view いまのくらし（読む前は null。読む前は待たない）
 * @param read 読み直す
 * @param look 開いている板（替わったときに、過ぎていないかを見る）
 */
export function useNext4(view: View4 | null | undefined, read: () => Promise<unknown> | void, look?: unknown): void {
  const ref = useRef(read);
  useEffect(() => {
    ref.current = read;
  });
  const due = nextChange4(view);
  const dueRef = useRef(due);
  useEffect(() => {
    dueRef.current = due;
  }, [due]);
  useEffect(() => {
    let gone = false;
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (document.visibilityState === "hidden") return;
        void go();
      }, waitChange4(due, now4()));
    };
    const go = async () => {
      window.clearTimeout(timer);
      await ref.current();
      /* くらしが替わっていれば、この組は片づいている。替わらなかった（届かなかった）ときだけ、もう1度待つ */
      if (!gone && view) arm();
    };
    const onShow = () => {
      if (document.visibilityState === "visible") void go();
    };
    if (view) arm();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [view, due]);
  useEffect(() => {
    if (look && dueRef.current !== null && now4() > dueRef.current + 1000) void ref.current();
  }, [look]);
}
