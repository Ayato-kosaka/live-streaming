"use client";

/**
 * **宿の台所のコンロの並び。**（V-C03-1・V-C03-8。絵と押す的だけの部品。判定・星・時計は持たない）
 *
 * コンロ1台が1つのボタン（48px 以上）。何を描くかは親が渡す（`useStoves4.ts` の `StoveFace4`）:
 *
 * | いま | 絵 | 押すと |
 * | --- | --- | --- |
 * | 空き | コンロ（前の1品の出来があれば、その料理の絵と星） | 選んだ料理を火にかける |
 * | 作っている | 鍋の上に料理の小さい絵・進みの帯 | 合図が出ているあいだ（光って揺れる）だけ、押せた |
 * | できた | 鍋の上に料理の大きい絵 | 受け取る |
 * | こげた | 鍋の上に暗くなった料理の絵 | 片づける |
 * | まだ使えない | 布をかけたコンロ（押せない） | — |
 *
 * 進みの帯と合図の輪は毎フレーム動くので、React の外で `paintStove4` が書く。字は短い一言だけ（合図の数・秒を出さない）。
 * 作っているあいだの字は「調理中」（パンにも炒め物にも合う言葉。前の「にこみ中」はパンに合わなかった。
 * `docs/island-standards.md` 36.13・#384 ⑪）。合図が出たら、鍋が跳ねて揺れ、音が1回鳴る（`chime4.ts`）。
 *
 * 火にかけたコンロと光ったコンロは、画面の外に出ていれば見える所へ戻す。レシピが10種あると、下の並びから選んで火にかけた人の
 * コンロは画面の外で、光ったのに気づけずこげた（VU-60・記録 #440）。
 */

import { useEffect, useRef, type RefObject } from "react";
import { dishName4 } from "./look4";
import { dishPic4 } from "../../pics";
import { bring4 } from "../../ui/sight4";
import { Stars4 } from "../../ui/state";
import type { StoveFace4 } from "./useStoves4";

const POP = { hit: "よし！", miss: "あっ…" } as const;
/** 作っているあいだのコンロの字（どの料理にも合う言葉。`docs/island-standards.md` 36.13） */
export const STOVE_COOKING4 = "調理中";
/** 電波が切れて、鍋を止めて待っているあいだの字（押した1回は控えてあり、つながりしだい送り直す。V-X08-4） */
export const STOVE_WAIT4 = "つながり待ち";
/** コンロの絵は8台ぶん（使えないコンロは布をかけた `-closed`） */
const art = (no: number, closed: boolean) => `/game/stove/stove-${((no - 1) % 8) + 1}-${closed ? "closed" : "open"}.webp`;

function Dish({ id }: { id: string }) {
  const src = dishPic4(id);
  return <span className="kc4-dish">{src ? <img src={src} alt="" width={56} height={56} draggable={false} /> : null}</span>;
}

export default function StoveRow4({
  faces,
  rootRef,
  hold,
  busy,
  canStart,
  onStart,
  onTap,
  onCollect,
}: {
  faces: readonly StoveFace4[];
  rootRef: RefObject<HTMLUListElement | null>;
  /** 調理中か、受け取りを待つ料理がある（開いたときに、下の並びの品へ送らない。`ui/sight4.ts`） */
  hold: boolean;
  busy: boolean;
  canStart: boolean;
  onStart: (no: number) => void;
  onTap: (no: number) => void;
  onCollect: (no: number) => void;
}) {
  /* 前に描いたときの、コンロごとの様子（空き → 調理中、調理中 → 光った、の替わり目だけ送る） */
  const was = useRef<Record<number, string>>({});
  useEffect(() => {
    const now = Object.fromEntries(faces.map((f) => [f.no, f.kind === "cook" && f.live ? "live" : f.kind]));
    const call = faces.find((f) => now[f.no] === "live" && was.current[f.no] !== "live") ?? faces.find((f) => f.kind === "cook" && was.current[f.no] === "empty");
    was.current = now;
    if (call) bring4(rootRef.current?.querySelector<HTMLElement>(`[data-stove="${call.no}"]`) ?? null, "call");
  });
  return (
    <ul className="kc4-row" ref={rootRef} data-hold4={hold ? "" : undefined} aria-label="コンロ" style={{ ["--kc4-n" as string]: faces.length <= 4 ? Math.max(3, faces.length) : Math.ceil(faces.length / 2) }}>
      {faces.map((f) => {
        if (f.kind === "locked") {
          return (
            <li key={f.no} data-stove={f.no}>
              <div className="kc4-stove is-locked" aria-label="まだ使えないコンロ" role="img">
                <span className="kc4-pot">
                  <img className="kc4-art" src={art(f.no, true)} alt="" draggable={false} />
                </span>
                <span className="kc4-cap">これから</span>
              </div>
            </li>
          );
        }
        if (f.kind === "empty") {
          const last = f.last;
          return (
            <li key={f.no} data-stove={f.no}>
              <button type="button" className="kc4-stove is-empty" data-spend4="" disabled={busy || !canStart} aria-label="このコンロで火にかける" onClick={() => onStart(f.no)}>
                <span className="kc4-pot">
                  <img className="kc4-art" src={art(f.no, false)} alt="" draggable={false} />
                  {last ? <span className="kc4-last"><Dish id={last.dish} /></span> : null}
                </span>
                {/* 進みの帯の場所を空けておく（火にかけた・受け取ったのたびに、下の並びが上下に動かない） */}
                <span className="kc4-bar is-none" aria-hidden="true" />
                <span className="kc4-cap">
                  {/* 受け取った品の出来は少しのあいだだけ見せて、「あき」に戻る（星が残ったままだと、空いているのか分からなかった） */}
                  {last ? <span className="kc4-last">{last.star === null ? "こげた…" : <Stars4 n={last.star} size={13} inline />}</span> : null}
                  <span className={last ? "kc4-free is-late" : "kc4-free"}>あき</span>
                </span>
              </button>
            </li>
          );
        }
        if (f.kind === "cook") {
          const press = (e: React.PointerEvent) => {
            if (!f.live) return;
            e.preventDefault();
            onTap(f.no);
          };
          return (
            <li key={f.no} data-stove={f.no}>
              <button
                type="button"
                className={f.live ? "kc4-stove is-cook is-live" : f.wait ? "kc4-stove is-cook is-wait" : "kc4-stove is-cook"}
                aria-label={f.live ? `${dishName4(f.dish)}。いま押す` : f.wait ? `${dishName4(f.dish)}。つながりを待っています` : `${dishName4(f.dish)}を作っています`}
                aria-disabled={!f.live}
                data-quick4=""
                onPointerDown={press}
                onClick={() => f.live && onTap(f.no)}
              >
                <span className="kc4-pot">
                  <img className="kc4-art" src={art(f.no, false)} alt="" draggable={false} />
                  <Dish id={f.dish} />
                  <span className="kc4-sig" aria-hidden="true">
                    <svg viewBox="0 0 40 40">
                      <circle cx="20" cy="20" r="16" className="kc4-ring-bg" />
                      <circle cx="20" cy="20" r="16" pathLength={100} className="kc4-ring" />
                    </svg>
                  </span>
                  {f.pop ? (
                    <span key={f.pop.n} className={`kc4-pop is-${f.pop.g}`} role="status">
                      {POP[f.pop.g]}
                    </span>
                  ) : null}
                </span>
                <span className="kc4-bar" aria-hidden="true">
                  <i />
                </span>
                <span className="kc4-cap">{f.live ? "いま！" : f.wait ? STOVE_WAIT4 : STOVE_COOKING4}</span>
              </button>
            </li>
          );
        }
        return (
          <li key={f.no} data-stove={f.no}>
            <button
              type="button"
              className={`kc4-stove is-${f.kind}`}
              disabled={busy}
              aria-label={f.kind === "ready" ? `${dishName4(f.dish)}を受け取る` : "こげた鍋を片づける"}
              onClick={() => onCollect(f.no)}
            >
              <span className="kc4-pot">
                <img className="kc4-art" src={art(f.no, false)} alt="" draggable={false} />
                <Dish id={f.dish} />
              </span>
              <span className="kc4-bar is-none" aria-hidden="true" />
              <span className="kc4-cap">{f.kind === "ready" ? "できた！" : "こげた…"}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
