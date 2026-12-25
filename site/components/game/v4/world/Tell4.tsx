"use client";

/**
 * **島の上の、1行と、手に入れたものの見せ方。**（VU-102 の表13-1）
 *
 * - `Tell4`: 画面の上の、黒い半透明の1行（火の知らせなど）。いつもの帯と同じ場所に入れ替わりで出る
 * - `Name4`: 名前 → 星が1つずつ → ひとこと（2行まで。板は敷かない）
 * - `Fly4`: 手に入れた1枚が、弧を描いてメニュー（図鑑・持ち物）へ飛ぶ
 */

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { HUD4 } from "../hud4";
import { Ph4 } from "../ui/phrase4";
import { usePress4 } from "../ui/press4";
import { emit } from "../act/bus";
import type { P4, Stage4 } from "./stage";

/** 画面の上の1行。`onPress` を渡すと押せる（火の知らせを押して、その台へ道を出すなど） */
export function Tell4({ text, art, tone = "plain", onPress }: { text: string; art?: string; tone?: "plain" | "hot"; onPress?: () => void }) {
  const press = usePress4(() => onPress?.());
  const inner = (
    <>
      {art ? <img src={art} alt="" width={30} height={30} draggable={false} /> : null}
      <span>
        <Ph4 t={text} />
      </span>
    </>
  );
  return onPress ? (
    <button type="button" className="w4-tell" data-tone={tone} role="status" {...press}>
      {inner}
    </button>
  ) : (
    <div className="w4-tell" data-tone={tone} role="status" aria-live="polite">
      {inner}
    </div>
  );
}

const STAR = "M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8l-5.8 3.3 1.4-6.4L2.7 9.3l6.5-.7z";
/** 星が出る間（秒） */
const STAR_S = 0.12;

/**
 * 名前と星。星が1つ出るたびに合図（`star`）を出す
 * @param fresh はじめて手に入れた
 * @param foot いちばん下に添えるもの（撮った光の丸など）
 */
export function Name4({ name, stars = 0, line, fresh = false, foot }: { name: string; stars?: number; line?: string; fresh?: boolean; foot?: ReactNode }) {
  useEffect(() => {
    const ids = Array.from({ length: stars }, (_, i) => window.setTimeout(() => emit({ id: "star", n: i + 1 }), 300 + i * STAR_S * 1000));
    return () => ids.forEach((t) => window.clearTimeout(t));
  }, [name, stars]);
  return (
    <div className="w4-name" role="status" aria-live="polite">
      <p className="w4-name-1">
        {fresh ? <i>はじめて</i> : null}
        <b>{name}</b>
      </p>
      {stars ? (
        <p className="w4-stars" role="img" aria-label={`星${stars}`}>
          {Array.from({ length: stars }, (_, i) => (
            <svg key={i} viewBox="0 0 24 24" width={26} height={26} aria-hidden="true" style={{ animationDelay: `${0.3 + i * STAR_S}s` }}>
              <path d={STAR} />
            </svg>
          ))}
        </p>
      ) : null}
      {line ? (
        <p className="w4-name-2" style={{ animationDelay: `${0.4 + stars * STAR_S}s` }}>
          <Ph4 t={line} />
        </p>
      ) : null}
      {foot ? <div className="w4-name-foot">{foot}</div> : null}
    </div>
  );
}

/**
 * 1枚がメニューへ飛ぶ。
 * @param from 飛び出す所（世界の点）
 * @param onDone 着いた（図鑑の印を光らせるなど）
 */
export function Fly4({ stage, from, art, size = 64, onDone }: { stage: Stage4; from: P4; art: string; size?: number; onDone?: () => void }) {
  const el = useRef<HTMLImageElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const start = useRef(from);
  useLayoutEffect(() => {
    const e = el.current;
    if (!e) return;
    const a = stage.toScreen(start.current);
    const b = { x: stage.size().w - HUD4.buttons.right - HUD4.buttons.size / 2, y: HUD4.buttons.top + HUD4.buttons.size / 2 };
    const calm = stage.calm();
    const at = (x: number, y: number, k: number, rot: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${k}) rotate(${rot}deg)`;
    const N = 12;
    const frames: Keyframe[] = calm
      ? [
          { transform: at(a.x, a.y, 1, 0), opacity: 1 },
          { transform: at(a.x, a.y, 1, 0), opacity: 0 },
        ]
      : [
          { transform: at(a.x, a.y, 0.6, 0), opacity: 1, offset: 0 },
          { transform: at(a.x, a.y - 14, 1.15, -4), opacity: 1, offset: 0.2 },
          ...Array.from({ length: N }, (_, i) => {
            const p = (i + 1) / N;
            const q = p * p * (3 - 2 * p);
            return { transform: at(a.x + (b.x - a.x) * q, a.y - 14 + (b.y - a.y + 14) * q - Math.sin(p * Math.PI) * 70, 1.15 - 0.75 * q, 14 * p), opacity: 1, offset: 0.2 + 0.8 * p };
          }),
        ];
    const run = e.animate?.(frames, { duration: calm ? 700 : 950, easing: "linear", fill: "forwards" });
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      done.current?.();
    };
    if (!run) end();
    else run.onfinish = end;
    return () => {
      over = true;
      run?.cancel();
    };
  }, [stage]);
  return <img ref={el} className="w4-fly" src={art} alt="" width={size} height={size} draggable={false} />;
}
