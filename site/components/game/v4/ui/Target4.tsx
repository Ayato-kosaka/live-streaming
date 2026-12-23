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

import { wrapName4 } from "./ItemCell4";
import { artOfKey4, canName4, nameOfKey4 } from "../name4";
import "./ui4.css";

/** 写真の対象（お店の料理と、その動画） */
const PHOTO = /^[ov]:/;

export function Target4({ k, size = 40, name = false, on = false }: { k: string; size?: number; /** 名前も出す */ name?: boolean; /** 今できる（色を付ける） */ on?: boolean }) {
  if (!canName4(k)) return null;
  const label = nameOfKey4(k);
  return (
    <span className={["u4-target", name ? "has-name" : "", on ? "is-on" : ""].filter(Boolean).join(" ")} data-key={k} title={name ? undefined : label}>
      <img src={artOfKey4(k)!} alt={name ? "" : label} width={size} height={size} style={{ width: size, height: size }} className={PHOTO.test(k) ? "is-photo" : undefined} draggable={false} />
      {name ? <span>{wrapName4(label)}</span> : null}
    </span>
  );
}
