"use client";

/**
 * **島の物の上に浮かぶ丸い泡。**（VU-102 の表13-1）世界の点に付いて動き、離れると小さく（36px）、近いと大きく（64px）なる。
 * 画面の外なら、ふちに寄って向きを指す。押せる広さはいつも 48px 以上
 *
 * 輪・時計は毎フレーム変わるので、数でなく**関数**（`dial`）で渡す（React は描き直さない）
 */

import { useRef, type CSSProperties, type ReactNode } from "react";
import { usePress4 } from "../ui/press4";
import type { P4, Stage4 } from "./stage";
import { useTick4 } from "./World4";

/** 輪の色（ちょうどよい・急ぐ・危ない） */
export const RING4 = { good: "#35a853", hurry: "#ffb81c", bad: "#f0483a", plain: "#a86115" } as const;

export type Dial4 = {
  /** ふちの輪の残り（0〜1。無ければ輪を出さない） */
  ring?: number;
  color?: string;
  /** まん中に埋まっていく扇の時計（0〜1。12時から右まわり） */
  pie?: number;
  /** ゆれる強さ（0〜1。動きを減らす設定では揺れない） */
  shake?: number;
  /** 出さない */
  off?: boolean;
};

export type BubbleProps4 = {
  stage: Stage4;
  /** 物の足元の点 */
  at: P4;
  /** 足元から、泡の足まで（単位） */
  up?: number;
  /** まん中の絵。無ければ `children`（SVG など） */
  art?: string;
  children?: ReactNode;
  /** 読み上げの名前（押せるときは、することを言う） */
  label: string;
  /** 押せる泡にする */
  onPress?: () => void;
  /** 毎フレーム聞く、輪と時計 */
  dial?: () => Dial4;
  /** 重なったときの前後（大きいほうが前） */
  rank?: number;
  /** 大きくなる近さ（単位） */
  near?: number;
  /** 画面の外でも、ふちに出すか（既定 true） */
  edge?: boolean;
  /** いま一番に押してほしい1つ。画面のふちでも大きいまま、脈を打つ */
  top?: boolean;
  /** 出た合図をすぐ押す泡（続けて押した指でも読む。`ui/tap4.ts`） */
  quick?: boolean;
};

/** 泡のふちの丸（`viewBox` 64） */
const R = 28.5;

export function Bubble4({ stage, at, up = 78, art, children, label, onPress, dial, rank = 0, near = 170, edge = true, top = false, quick = false }: BubbleProps4) {
  const box = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const pie = useRef<SVGCircleElement>(null);
  const tail = useRef<HTMLElement>(null);
  const was = useRef({ ring: -1, pie: -1, color: "", size: "", off: false, tail: NaN });
  useTick4(stage, (_dt, now, _lite, calm) => {
    const el = box.current;
    if (!el) return;
    const w = was.current;
    const d = dial?.() ?? {};
    const e = stage.edge({ x: at.x, y: at.y - up });
    const off = !!d.off || (e.out && !edge);
    if (off !== w.off) el.style.visibility = (w.off = off) ? "hidden" : "";
    if (off) return;
    const size = e.out ? "edge" : e.far < near ? "near" : "far";
    if (size !== w.size) el.dataset.size = w.size = size;
    /* 揺れは3段の強さで（危ないほど大きく）。ふだんは、ゆっくり浮き沈みする */
    const sh = calm ? 0 : (d.shake ?? 0);
    const dx = sh ? Math.sin(now * 0.06) * 3.5 * sh : 0;
    const dy = calm || sh || e.out ? 0 : Math.sin(now * 0.0032 + at.x) * 2;
    /* 帯・元気・ボタンの下と、画面の左右の端にはもぐらせない（ずらしたぶん、足が物を指し直す） */
    const f = stage.safe();
    const x = e.out ? e.x : Math.max(f.x0, Math.min(f.x1, e.x));
    const y = e.out ? e.y : Math.max(f.y0, Math.min(f.y1, e.y));
    el.style.transform = `translate3d(${(x + dx).toFixed(1)}px, ${(y + dy).toFixed(1)}px, 0) rotate(${(sh ? Math.sin(now * 0.05) * 6 * sh : 0).toFixed(1)}deg)`;
    const s = stage.toScreen({ x: at.x, y: at.y - up * 0.35 });
    const a = e.out ? e.angle : Math.abs(x - e.x) + Math.abs(y - e.y) < 3 ? Math.PI / 2 : Math.atan2(s.y - y, s.x - x);
    if (tail.current && a !== w.tail) tail.current.style.transform = `rotate(${(w.tail = a)}rad)`;
    if (ring.current && d.ring !== undefined && Math.abs(d.ring - w.ring) > 0.003) ring.current.style.strokeDasharray = `${Math.max(0, Math.min(1, (w.ring = d.ring)))} 1.01`;
    if (ring.current && d.color && d.color !== w.color) ring.current.style.stroke = w.color = d.color;
    if (pie.current && d.pie !== undefined && Math.abs(d.pie - w.pie) > 0.003) pie.current.style.strokeDasharray = `${Math.max(0, Math.min(1, (w.pie = d.pie)))} 1.01`;
    const has = `${d.ring !== undefined ? "r" : ""}${d.pie !== undefined ? "p" : ""}`;
    if (el.dataset.dial !== has) el.dataset.dial = has;
  });
  const press = usePress4(() => onPress?.());
  const inner = (
    <>
      <i ref={tail} className="w4-tail" aria-hidden="true" />
      <svg className="w4-dial" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="30" className="w4-paper" />
        <circle ref={pie} cx="32" cy="32" r="14.5" pathLength={1} className="w4-pie" />
        <circle cx="32" cy="32" r={R} className="w4-groove" />
        <circle ref={ring} cx="32" cy="32" r={R} pathLength={1} className="w4-ring" />
      </svg>
      <span className="w4-ico">{art ? <img src={art} alt="" draggable={false} /> : children}</span>
    </>
  );
  const style: CSSProperties = { zIndex: rank };
  return (
    <div ref={box} className="w4-bubble" data-size="far" data-top={top ? "" : undefined} style={style}>
      {onPress ? (
        <button type="button" className="w4-bub" aria-label={label} data-quick4={quick ? "" : undefined} {...press}>
          {inner}
        </button>
      ) : (
        <span className="w4-bub" role="img" aria-label={label}>
          {inner}
        </span>
      )}
    </div>
  );
}
