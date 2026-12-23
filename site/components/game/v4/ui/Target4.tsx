"use client";

/**
 * **対象の絵（と名前）。頼み・島クエスト・帯・知らせ・選ぶ所の印は、全部これで出す。**（VU-31-1・決定の記録 0126）
 *
 * ```tsx
 * <Target4 k="d:ajillo" name />          // 絵と名前
 * <Target4 k="l:white-stairs" size={28} />  // 絵だけ（名前は読み上げに渡す）
 * ```
 *
 * - 名前と絵は `name4.ts` が鍵から引く。画面は鍵だけを渡し、言い換えの表を持たない
 * - 料理の写真は縦長・横長のまま来るので、角丸の正方形に切りそろえる
 * - この画面の知らない対象（サーバーが先に新しくなったとき）は、何も出さない
 */

import { useEffect, useRef } from "react";
import { wrapName4 } from "./ItemCell4";
import { artOfKey4, canName4, nameOfKey4 } from "../name4";
import { shortName4 } from "../say4";
import type { Pick4 } from "../quest4";
import { iconSrc4 } from "../screens/table4";
import "./ui4.css";

/** 写真の対象（お店の料理と、その動画） */
const PHOTO = /^[ov]:/;

export function Target4({ k, size = 40, name = false, on = false }: { k: string; size?: number; /** 名前も出す */ name?: boolean; /** 今できる（色を付ける） */ on?: boolean }) {
  if (!canName4(k)) return null;
  const label = nameOfKey4(k);
  return (
    <span className={["u4-target", name ? "has-name" : "", on ? "is-on" : ""].filter(Boolean).join(" ")} data-key={k} title={name ? undefined : label}>
      <img src={artOfKey4(k)!} alt={name ? "" : label} width={size} height={size} style={{ width: size, height: size }} className={PHOTO.test(k) ? "is-photo" : undefined} draggable={false} />
      {name ? <span>{wrapName4(shortName4(label))}</span> : null}
    </span>
  );
}

/**
 * デイリー依頼の品の印。依頼の品は選んだ形で開く（`askedFirst4`）ので、その品が並びの下のほうで見えないときは、見える所まで送る
 * （下のボタンだけが、見えていない品の名前を言っていた）。見えていれば動かさない
 */
function Asked4() {
  const at = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const cell = at.current?.closest("li")?.querySelector<HTMLElement>('[aria-pressed="true"]');
    let box = cell?.parentElement ?? null;
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    if (!cell || !box) return;
    const c = cell.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (c.top < b.top || c.bottom > b.bottom - SEEN_PAD) box.scrollTop += c.top + c.height / 2 - (b.top + b.height / 2);
  }, []);
  return <img ref={at} src={iconSrc4("daily")} alt="デイリー依頼の品" width={22} height={22} draggable={false} data-asked="1" />;
}
/** 並びの下の端の、薄く消える帯の高さ（ここに掛かる品は見えない。px） */
const SEEN_PAD = 40;

/**
 * **選ぶ所の品に添える小さい絵**（VU-31-1 の「選ぶところ」）: デイリー依頼に要る品にはメニューのデイリーのアイコン、効く名所があればその名所。
 * 品のマスに重ねる（置く側は `position: relative`。品のマス `ItemCell4` は `pick` を渡すだけ）。見出しに添えるときは `inline`。
 * 何も無ければ出さない。**選ぶ所の全部**は `gamev4_named_selftest.mjs` の `CHOOSERS` の表にある（選ぶ所を足したら1行足す）
 */
export function PickMark4({ p, inline = false }: { p: Pick4; inline?: boolean }) {
  if (!p.asked && !p.plots.length) return null;
  return (
    <span className={inline ? "u4-pickmark is-inline" : "u4-pickmark"}>
      {p.asked ? <Asked4 /> : null}
      {p.plots.map((id) => (
        <Target4 key={id} k={`l:${id}`} size={24} />
      ))}
    </span>
  );
}
