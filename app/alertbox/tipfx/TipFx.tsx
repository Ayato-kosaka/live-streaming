/**
 * 島の応援の配信エフェクト（決定の記録 0036・0038）を、通知1件に重ねる。**島の応援でなければ何も組まない**
 * （DOM も板も作らない。スパチャと Doneru は今のまま）。どれを出すかは `pick.ts` の `tipFxOf`。
 *
 * 重なりはキャラ絵（zIndex 1）と字（zIndex 3）を挟む: back（zIndex 0。季節の後ろの板より後に置くので、その上）と
 * front（zIndex 2。顔と字は穴あき）。季節の段が出ているときは、キャラ絵の箱の外（季節の主役の帯）には描かない（`run.ts`）。
 */
import React, { useEffect, useRef } from "react";
import type { TipEffectId } from "@/site/content/tip";
import type { NotificationData } from "../types";
import { tipFxOf } from "./pick";
import { runTipFx } from "./run";

type Props = {
  notification: NotificationData;
  durationSec: number;
  W: number;
  H: number;
  /** 季節の段が出ているときの、キャラ絵の箱の上と下（CSS px）。その外（季節の主役の帯）には描かない */
  band: [number, number] | null;
};

export function TipFx({ notification, ...p }: Props) {
  const effect = tipFxOf(notification);
  if (!effect || notification.type !== "donation") return null;
  /* 乱数の種は通知の id（同じ通知からは同じ絵。録り直しても同じ並び） */
  return <FxRun {...p} effect={effect} seed={notification.id} />;
}

const layer: React.CSSProperties = {
  position: "absolute",
  left: 0,
  top: 0,
  width: "100%",
  height: "100%",
  pointerEvents: "none",
};

function FxRun(p: Omit<Props, "notification"> & { effect: TipEffectId; seed: string }) {
  const back = useRef<HTMLCanvasElement | null>(null);
  const front = useRef<HTMLCanvasElement | null>(null);
  /* 箱の大きさと帯は、流しているあいだに変わる（手で広げる）。流れを組み直さずに、毎コマ ref から読む */
  const size = useRef({ W: p.W, H: p.H });
  size.current = { W: p.W, H: p.H };
  const band = useRef(p.band);
  band.current = p.band;
  useEffect(() => {
    if (!back.current || !front.current) return;
    return runTipFx({
      back: back.current,
      front: front.current,
      effect: p.effect,
      seed: p.seed,
      durationSec: p.durationSec,
      size: () => size.current,
      band: () => band.current,
    });
    // 通知1件につき1回（呼ぶ側が key で組み直す）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <canvas ref={back} data-tipfx="back" data-tipfx-effect={p.effect} aria-hidden style={{ ...layer, zIndex: 0 }} />
      <canvas ref={front} data-tipfx="front" data-tipfx-effect={p.effect} aria-hidden style={{ ...layer, zIndex: 2 }} />
    </>
  );
}
