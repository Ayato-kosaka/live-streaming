"use client";

/**
 * **Ver.4 の島の、コインとジュエルの増減（+N）。**（#1713。いまの版の `../PlayLayer.tsx` の +N と同じ見え方。
 * interaction.md 3.6・いまの G-88 の「いつも出ているコインの丸は置かず、増減したときだけ数を出す」・G-152）
 *
 * - 数えるのは Ver.4 の口の答えだけ（コインは `coins`、ジュエルは `boost.jewels.n`）。板が口を直に呼んで受け取った答えも、
 *   島の状態に映したところで数える（増えた元を見分けない）
 * - **はじめて読めたときは出さない**（増えたのではなく、知っただけ）
 * - 600ms のあいだの増減は足して1つにする。板が開いている・話しているあいだは貯めて、閉じたあとに出す（`ui/layer4.ts` の `purse`）
 * - 並びはジュエル、コイン（G-152）。読み上げは「コイン 12 ふえた」
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { UI_ART } from "../art";
import { emit } from "./act/bus";
import type { View4 } from "./api4";
import { PURSE4_GATHER_MS, PURSE4_SHOW_MS, purseDiff4, purseOf4, type Purse4 } from "./money4";
import { useStage4 } from "./ui/layer4";
import { Line4 } from "./ui/line4";

/**
 * 出している +N（無ければ null）。`k` は出し直すたびに替え、浮く動きを最初からにする。
 * @param view 口の答え（読めていなければ null）
 */
export function usePurse4(view: View4 | null) {
  const hold = !useStage4().may.purse;
  const [purse, setPurse] = useState<(Purse4 & { k: number }) | null>(null);
  const last = useRef<Purse4 | null>(null);
  const sum = useRef<Purse4>({ coins: 0, jewels: 0 });
  const gather = useRef(0);
  const hide = useRef(0);
  const holdRef = useRef(hold);
  holdRef.current = hold;
  const flush = useCallback(() => {
    gather.current = 0;
    if (holdRef.current) return;
    const { coins, jewels } = sum.current;
    if (!coins && !jewels) return;
    sum.current = { coins: 0, jewels: 0 };
    setPurse({ coins, jewels, k: Date.now() });
    if (coins) emit({ id: "coin", n: coins });
    window.clearTimeout(hide.current);
    hide.current = window.setTimeout(() => setPurse(null), PURSE4_SHOW_MS);
  }, []);
  useEffect(() => {
    if (!view) {
      last.current = null;
      return;
    }
    const now = purseOf4(view);
    const d = purseDiff4(last.current, now);
    last.current = now;
    if (!d) return;
    sum.current = { coins: sum.current.coins + d.coins, jewels: sum.current.jewels + d.jewels };
    if (!gather.current) gather.current = window.setTimeout(flush, PURSE4_GATHER_MS);
  }, [view, flush]);
  useEffect(() => {
    if (!hold && !gather.current) flush();
  }, [hold, flush]);
  useEffect(
    () => () => {
      window.clearTimeout(gather.current);
      window.clearTimeout(hide.current);
    },
    [],
  );
  return purse;
}

/** +N の1つ（コインかジュエル）。見た目は「+12」、読み上げは「コイン 12 ふえた」 */
export function PurseDiff4({ kind, n }: { kind: "coin" | "jewel"; n: number }) {
  const label = kind === "coin" ? "コイン" : "ジュエル";
  return (
    <span className={`gm-toast-n is-${kind}`}>
      <img src={UI_ART[kind]} alt="" width={20} height={20} draggable={false} />
      <b aria-hidden="true">{n > 0 ? `+${n}` : `−${-n}`}</b>
      <span className="g-sr">{`${label} ${Math.abs(n)} ${n > 0 ? "ふえた" : "へった"}`}</span>
    </span>
  );
}

/** +N の置き場。いつも置いておき（読み上げの場所を先に作る）、増減したときだけ中身を入れる */
export function PurseBand4({ purse }: { purse: (Purse4 & { k: number }) | null }) {
  return (
    <Line4 from="purse">
      <div className="gm-toast p4-toast" role="status" aria-live="polite">
        {purse && (
          <span className="gm-toast-in" key={purse.k}>
            {/* 並びはジュエル、コイン（G-152） */}
            {purse.jewels !== 0 && <PurseDiff4 kind="jewel" n={purse.jewels} />}
            {purse.coins !== 0 && <PurseDiff4 kind="coin" n={purse.coins} />}
          </span>
        )}
      </div>
    </Line4>
  );
}
