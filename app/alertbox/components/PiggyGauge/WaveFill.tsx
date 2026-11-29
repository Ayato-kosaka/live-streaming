/**
 * 中身の絵を、波打つ水面で下から切り抜いて見せる（豚と季節の貯金箱。形と段取りは `wave.ts`）。
 *
 * **待機中に JS を起こさない。** 動かすのは transform だけの Web Animations 4本で、合成のスレッドが回す:
 *
 *   切り抜く箱（overflow: hidden）
 *   └ 水面の層（縦: 水位。15 秒ごとに 2.2 秒で溜まる）
 *     └ 波の層（横: 1波長を流す。上の端が波の形の mask）
 *       └ 逆向きの横（波の層と同じだけ戻す）
 *         └ 逆向きの縦（水面の層と同じだけ戻す）
 *           └ 中身の絵（止まって見える）
 *
 * 4本は同じ時刻から流す（`startTime` をそろえる）。ずれると中身の絵が揺れる。
 * 額が変わったら、流れている周期のまま新しい水位にする（前と同じ。溜め直しは周期の頭だけ）。
 * 大きさが変わったら、空から溜め直す（前と同じ）。
 */
import React, { useLayoutEffect, useRef } from "react";
import { waveFrames, wavePlan, PERIOD, WAVE_MS } from "./wave";

type Props = {
  width: number;
  height: number;
  progress: number;
  /** 空と満杯の水面（箱の上からの px。`makeWaveClipPath` と同じ） */
  top?: number;
  bottom?: number;
  children: React.ReactNode;
};

const abs: React.CSSProperties = { position: "absolute", left: 0, top: 0 };

export const WaveFill: React.FC<Props> = ({ width, height, progress, top, bottom, children }) => {
  const plan = wavePlan(width, height, progress, top, bottom);
  const levelRef = useRef<HTMLDivElement | null>(null);
  const driftRef = useRef<HTMLDivElement | null>(null);
  const driftBackRef = useRef<HTMLDivElement | null>(null);
  const levelBackRef = useRef<HTMLDivElement | null>(null);
  /** 周期の頭（document.timeline の時刻）。大きさが変わったら置き直す */
  const origin = useRef<{ key: string; t: number } | null>(null);

  const key = `${width}x${height}:${top ?? ""}:${bottom ?? ""}`;
  const yFull = plan?.yFull;
  useLayoutEffect(() => {
    if (!plan) return;
    const els = [levelRef.current, driftRef.current, driftBackRef.current, levelBackRef.current];
    if (els.some((e) => !e || typeof e.animate !== "function")) return;
    const tl = typeof document !== "undefined" ? document.timeline : null;
    const now = typeof tl?.currentTime === "number" ? tl.currentTime : null;
    if (!origin.current || origin.current.key !== key) origin.current = { key, t: now ?? 0 };
    const fr = waveFrames(plan);
    const anims = [
      els[0]!.animate(fr.level, { duration: PERIOD, iterations: Infinity }),
      els[1]!.animate(fr.drift, { duration: WAVE_MS, iterations: Infinity, easing: "linear" }),
      els[2]!.animate(fr.driftBack, { duration: WAVE_MS, iterations: Infinity, easing: "linear" }),
      els[3]!.animate(fr.levelBack, { duration: PERIOD, iterations: Infinity }),
    ];
    // 同じ時刻から（周期の途中で額が変わったときは、その周期のまま）
    if (now != null) for (const a of anims) a.startTime = origin.current.t;
    return () => anims.forEach((a) => a.cancel());
    // 段取り（plan）は大きさと水位で決まる
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, yFull]);

  if (!plan) return null;
  const mask = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${plan.layerW}" height="${plan.layerH}" viewBox="0 0 ${plan.layerW} ${plan.layerH}"><path d="${plan.maskPath}" fill="#000"/></svg>`
  )}")`;
  const maskSize = `${plan.layerW}px ${plan.layerH}px`;
  // 初めの1コマ（動きが付く前）は空の水位。溜まった形が一瞬出ない
  const t0 = `translate3d(0px, ${plan.yEmpty}px, 0px)`;
  const t0Back = `translate3d(0px, ${-plan.yEmpty}px, 0px)`;
  return (
    <div
      style={{
        ...abs,
        top: plan.clipTop,
        width,
        height: height - plan.clipTop,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      <div ref={levelRef} style={{ ...abs, width: plan.layerW, height: plan.layerH, transform: t0 }}>
        <div
          ref={driftRef}
          style={{
            ...abs,
            width: plan.layerW,
            height: plan.layerH,
            maskImage: mask,
            WebkitMaskImage: mask,
            maskSize,
            WebkitMaskSize: maskSize,
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
            maskPosition: "0px 0px",
            WebkitMaskPosition: "0px 0px",
          }}
        >
          <div ref={driftBackRef} style={abs}>
            <div ref={levelBackRef} style={{ ...abs, transform: t0Back }}>
              {/* 中身は箱の左上が (0, 0)。切り抜く箱が上へ広がったぶん戻す */}
              <div style={{ ...abs, top: -plan.clipTop, width, height }}>{children}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
