"use client";

/**
 * **島に並べたコンロ（V-C03-1・V-C03-8）。** 試作の `Cook.tsx` と確かめ台の `CookBench.tsx` が同じ形で使う、絵と押す的だけの部品。
 *
 * コンロ1台に1品。1台ごとに「空き・調理中・できあがり・こげた・まだ使えない」のどれかを描く。合図が出ているコンロは
 * 光って揺れ、コンロ全体が押す的になる（48px 以上）。時計と、合図が出ているあいだの残りは毎フレーム動くので、
 * React の外で `paintStove` が書く（`docs/island-design.md` 3章「動きは React の外で」）。
 *
 * 判定・星・時計は持たない。親が「いま何を描くか」（`StoveFace`）を渡し、押された・始めた・受け取ったを受け取る。
 */

import type { RefObject } from "react";
import { Stars, V4Icon } from "./ui";
import "./cook4.css";

export type StoveGrade = "hit" | "miss";
export type StoveDish = { id: string; name: string; art: string | null };
/** 片づけたあとに残す、前の1品の出来（星 null はこげた） */
export type StoveServed = { dish: StoveDish; star: number | null; memo?: string };

export type StoveFace =
  | { no: number; kind: "locked" }
  | { no: number; kind: "empty"; last?: StoveServed | null }
  | { no: number; kind: "cook"; dish: StoveDish; marks: (StoveGrade | null)[]; live: boolean; pop?: { g: StoveGrade; n: number } | null }
  | { no: number; kind: "ready"; dish: StoveDish; marks: (StoveGrade | null)[] }
  | { no: number; kind: "burnt"; dish: StoveDish; marks: (StoveGrade | null)[]; memo?: string };

const POP: Record<StoveGrade, string> = { hit: "よし！", miss: "のがした" };
/** コンロの絵は8台ぶん（`/game/stove/stove-N-open.webp`。使えないコンロは布をかけた `-closed`） */
const art = (no: number, closed: boolean) => `/game/stove/stove-${((no - 1) % 8) + 1}-${closed ? "closed" : "open"}.webp`;

/**
 * 毎フレームの絵（調理の進み p は 0〜1、合図の残り g は 0〜1。合図が出ていなければ負）。
 * @param root コンロの並び
 * @param no コンロの番号
 * @param p 調理の進み
 * @param g 合図が出ているあいだの残り
 */
export function paintStove(root: HTMLElement | null, no: number, p: number, g: number): void {
  const el = root?.querySelector<HTMLElement>(`[data-stove="${no}"]`);
  if (!el) return;
  const bar = el.querySelector<HTMLElement>(".st4-bar i");
  if (bar) bar.style.transform = `scaleX(${Math.max(0, Math.min(1, p)).toFixed(4)})`;
  const ring = el.querySelector<SVGCircleElement>(".st4-ring");
  if (ring) ring.style.strokeDashoffset = String(g < 0 ? 100 : (1 - Math.max(0, Math.min(1, g))) * 100);
}

function Dots({ marks, live }: { marks: (StoveGrade | null)[]; live: boolean }) {
  const now = marks.findIndex((m) => m === null);
  return (
    <ol className="st4-dots" aria-label="合図">
      {marks.map((m, i) => (
        <li key={i} className={m ? `is-${m}` : live && i === now ? "is-now" : undefined}>
          <span className="gv4-sr">{m ? POP[m] : "まだ"}</span>
        </li>
      ))}
    </ol>
  );
}

function Pic({ dish, size, dim }: { dish: StoveDish; size: number; dim?: boolean }) {
  return dish.art ? (
    <img className={dim ? "is-dim" : undefined} src={dish.art} alt="" width={size} height={size} draggable={false} />
  ) : (
    <span className="st4-noart" style={{ width: size, height: size }} aria-hidden="true" />
  );
}

export default function Stoves({
  faces,
  rootRef,
  busy,
  canStart,
  onStart,
  onTap,
  onCollect,
}: {
  faces: readonly StoveFace[];
  rootRef: RefObject<HTMLUListElement | null>;
  /** 口を待っているあいだ（始める・受け取るを押させない） */
  busy?: boolean;
  /** 空いているコンロに入れられるか（選んだ料理の材料があるか） */
  canStart: boolean;
  onStart: (no: number) => void;
  onTap: (no: number) => void;
  onCollect: (no: number) => void;
}) {
  return (
    <ul className="st4-row" ref={rootRef} aria-label="コンロ">
      {faces.map((f) => {
        if (f.kind === "locked") {
          return (
            <li key={f.no} className="st4 is-locked" data-stove={f.no} aria-label="まだ使えないコンロ">
              <div className="st4-pot">
                <img className="st4-art" src={art(f.no, true)} alt="" draggable={false} />
              </div>
            </li>
          );
        }
        if (f.kind === "empty") {
          const last = f.last;
          return (
            <li key={f.no} className="st4 is-empty" data-stove={f.no}>
              <div className="st4-pot">
                <img className="st4-art" src={art(f.no, false)} alt="" draggable={false} />
                {last ? (
                  <div className={`st4-out${last.star === null ? " is-fail" : ""}`} role="status">
                    <Pic dish={last.dish} size={56} dim={last.star === null} />
                    {last.star === null ? <b>こげてしまった…</b> : <Stars n={last.star} size={14} />}
                  </div>
                ) : null}
              </div>
              {last?.memo ? <p className="st4-memo">{last.memo}</p> : null}
              <button type="button" className="st4-btn is-gold" disabled={busy || !canStart} onClick={() => onStart(f.no)}>
                <V4Icon name="pot" size={20} />
                火にかける
              </button>
            </li>
          );
        }
        const live = f.kind === "cook" && f.live;
        const tap = (e: React.PointerEvent) => {
          if (!live) return;
          e.preventDefault();
          onTap(f.no);
        };
        return (
          <li key={f.no} className={`st4 is-${f.kind}${live ? " is-live" : ""}`} data-stove={f.no}>
            <div className="st4-pot" onPointerDown={live ? tap : undefined}>
              <img className="st4-art" src={art(f.no, false)} alt="" draggable={false} />
              <span className="st4-dish">
                <Pic dish={f.dish} size={f.kind === "cook" ? 40 : 64} dim={f.kind === "burnt"} />
              </span>
              {f.kind === "cook" ? (
                <span className="st4-sig" aria-hidden>
                  <svg className="st4-sigring" viewBox="0 0 40 40">
                    <circle cx="20" cy="20" r="17" className="st4-ring-bg" />
                    <circle cx="20" cy="20" r="17" pathLength={100} className="st4-ring" />
                  </svg>
                  <V4Icon name="spatula" size={26} />
                </span>
              ) : null}
              {f.kind === "cook" && f.pop ? (
                <span key={f.pop.n} className={`st4-pop is-${f.pop.g}`} role="status">
                  {POP[f.pop.g]}
                </span>
              ) : null}
              {f.kind === "burnt" ? <b className="st4-burnt">こげてしまった…</b> : null}
            </div>
            <span className="st4-bar" aria-hidden>
              <i />
            </span>
            <Dots marks={f.marks} live={live} />
            {f.kind === "burnt" && f.memo ? <p className="st4-memo">{f.memo}</p> : null}
            {f.kind === "cook" ? (
              <button type="button" className="st4-btn is-hot" disabled={!live} onPointerDown={tap}>
                <V4Icon name="flame" size={20} />
                火加減
              </button>
            ) : (
              <button type="button" className={`st4-btn${f.kind === "ready" ? " is-gold" : ""}`} disabled={busy} onClick={() => onCollect(f.no)}>
                {f.kind === "ready" ? "受け取る" : "片づける"}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
