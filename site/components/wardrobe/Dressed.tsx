"use client";

/**
 * **着た姿を1枚に描く。**（大きな見本と、アラートでの見え方。VU-34・VU-35）
 *
 * | `mode` | 置き方 | 使う所 |
 * | --- | --- | --- |
 * | `stage` | 体だけで `area` に収めて足を床に付ける（`fitBody`）。品を指で動かしても体が跳ねない | 着せ替えの上の大きな見本 |
 * | `alert` | 体・品・子を合わせた範囲で箱に収める（`fitWear`）。投げ銭のアラートと同じ式 | 「配信での姿」の小さな見本 |
 *
 * 描く順と見た目はアラート（`app/alertbox/components/CharFit.tsx`）と同じ: 体 → 子（持ち主の足の前。右に立つ子は左右を返す）→ 品
 * （料理と珍品は縦横比のまま、写真は白い縁の1枚）。絵を測り終わるまでは何も描かない（先に出すと、測れた瞬間に跳ぶ）。
 * **ただし前に描けた絵があれば、次の絵を測るあいだはそれを出しておく**（着替えた・棚が読めたときに、姿が一瞬消えない）。
 * 絵が読めなかったら、空のままにせず1行を出す。
 */

import { useRef, type MutableRefObject } from "react";
import { PHOTO_EDGE, PHOTO_EDGE_BOTTOM, petSide, type Carry, type PetAt } from "@/lib/held";
import { fitBody, fitWear, useFit, type Fit, type Rect } from "./fit";

export function Dressed({
  body,
  carry,
  pet,
  width,
  height,
  area,
  mode,
  frame,
  cue = false,
}: {
  /** 体の絵 */
  body: string;
  carry: Carry | null;
  /** 子の絵（`petSrc` を通したもの） */
  pet: string | null;
  /** 描く箱の大きさ（px） */
  width: number;
  height: number;
  /** 体を収める範囲（箱の中の px。`stage` だけ。無ければ箱いっぱい） */
  area?: Rect;
  mode: "stage" | "alert";
  /** 体の絵の枠（px）を書き込む所（指の位置を品の位置に直すため） */
  frame?: MutableRefObject<Rect | null>;
  /** 品に「動かせる」の印を付ける */
  cue?: boolean;
}) {
  const got = useFit(body);
  const petFit = useFit(pet);
  const last = useRef<{ src: string; fit: Fit } | null>(null);
  if (got) last.current = { src: body, fit: got };
  const shown = got === null ? null : last.current;
  if (!shown || (pet && petFit === undefined)) {
    if (frame) frame.current = null;
    return got === null ? <p className="wd-nopic">絵を読めませんでした</p> : null;
  }
  const fit = shown.fit;
  const petAt: PetAt | null = pet && petFit ? { side: petSide(carry), ar: petFit.natW / petFit.natH } : null;
  const a = area ?? { left: 0, top: 0, width, height };
  const at = mode === "alert" ? fitWear(fit, carry, petAt, a.width, a.height) : fitBody(fit, carry, petAt, a.width, a.height);
  const move = (r: Rect): Rect => ({ left: r.left + a.left, top: r.top + a.top, width: r.width, height: r.height });
  const img = move(at.img);
  if (frame) frame.current = img;
  const c = at.carry ? move(at.carry) : null;
  const p = at.pet ? move(at.pet) : null;
  return (
    <>
      <img className="wd-body" src={shown.src} alt="" draggable={false} style={{ ...img }} />
      {p && petAt && pet ? (
        <img className="wd-pet" src={pet} alt="" draggable={false} data-side={petAt.side} style={{ ...p, transform: petAt.side === "right" ? "scaleX(-1)" : undefined }} />
      ) : null}
      {c && carry && !carry.photo ? <img className={cue ? "wd-carry is-cue" : "wd-carry"} src={carry.src} alt="" draggable={false} style={{ ...c }} /> : null}
      {c && carry && carry.photo ? (
        <span
          className={cue ? "wd-photo is-cue" : "wd-photo"}
          style={{
            ...c,
            padding: `${c.width * PHOTO_EDGE}px ${c.width * PHOTO_EDGE}px ${c.width * PHOTO_EDGE_BOTTOM}px`,
            borderRadius: c.width * 0.03,
          }}
        >
          <img src={carry.src} alt="" draggable={false} />
        </span>
      ) : null}
    </>
  );
}
