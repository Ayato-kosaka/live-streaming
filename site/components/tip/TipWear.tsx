"use client";

import { useState } from "react";
import Wardrobe, { canPick, outfitPic, wornOutfit, type ShelfHook } from "@/components/me/Wardrobe";

/**
 * 応援所の着せ替えの入口（決定の記録 0040 の3「応援所でも、いまの絵を見せて同じ棚を開ける」）。
 *
 * ## 置き場所は「◯◯ として届ける」の行の右端
 *
 * アラートに出るのは、この名前とキャラクターの絵。**「誰として届けるか」の行**に寄せれば、
 * 札が何のためにあるかを字で説明しなくていい。金額・メッセージ・「内容を確認する」の
 * 流れ（①②③）の途中には割り込ませない。閉じているあいだは小さな札1枚で、行の背も変えない。
 *
 * 棚が2枚以上ある人にだけ出す。読めない・1枚以下なら何も描かない（`Wardrobe.tsx`）。
 * ここに来るのはログインしてチャンネルを結んだ人だけ（`TipDesk.tsx` の分かれ道）。
 *
 * 行（`.tip-who`）は折り返す flex なので、開いた棚は `flex-basis: 100%` で行の下に出る。
 *
 * 棚は `TipDesk` が1回だけ引いて渡す（同じ棚で「キャラクターがまだ無い人か」も決める。決定の記録 0050）。
 */
export default function TipWear({ shelf }: { shelf: ShelfHook }) {
  const [open, setOpen] = useState(false);
  if (!canPick(shelf.s)) return null;
  const worn = wornOutfit(shelf.s);
  const src = worn ? outfitPic(worn, 128) : null;
  return (
    <>
      <button
        type="button"
        className="tip-wear-go"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {src ? <img src={src} alt="" /> : null}
        <span>{open ? "閉じる" : "着せ替える"}</span>
      </button>
      {open && (
        <div className="tip-wear">
          <Wardrobe shelf={shelf} />
        </div>
      )}
    </>
  );
}
