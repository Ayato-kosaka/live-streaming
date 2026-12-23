"use client";

/**
 * **`/me`・`/tip` の着せ替えの入口。** 押すと、島のくらしと同じ着せ替えの板（`WearPanel.tsx`）が開く（VU-34。決定の記録 0040 決定3）。
 *
 * | 置き場 | 形 | 出す人 |
 * | --- | --- | --- |
 * | `/me`（`MyPage.tsx`） | 札1枚（いまの姿の絵・「着せ替え」） | キャラクターを持つ人と、島のくらしを開いているときのログインした人 |
 * | `/tip`（`TipWear.tsx`） | 「◯◯ として届ける」の行の右端の小さな札 | キャラクターを持つ人（アラートに出る姿を、届ける前に見て替えられる） |
 *
 * - 板は押されてから読み込む（`/me`・`/tip` を開いただけの人に、着せ替えの束を運ばない）
 * - 島のくらしを開いているか（`pause.ts`）は画面が出てから読む（焼いた HTML と、最初の描画をそろえる）
 */

import { Suspense, lazy, useEffect, useState } from "react";
import { AYATO_SRC } from "@/lib/ayatoArt";
import { useAuth } from "@/lib/auth";
import { pausedFor } from "@/components/game/pause";
import { charImg } from "@/lib/charImg";
import { outfitPic, type ShelfHook } from "@/components/me/Wardrobe";
import { wearSelfOf, type SelfChar, type SelfMe } from "./self";
import { useSelfRead } from "./useSelfChar";
import "./wardrobe.css";

const PageWear = lazy(() => import("./PageWear"));

/** キャラクターを持つ人か（棚に絵を足していない人も、姿は在る） */
const hasLook = (shelf: ShelfHook) => shelf.s.st === "ok";

/** いま着ている絵（無ければ棚の1枚目。棚に絵の無い人は、そのキャラクターの1枚） */
function wornPic(shelf: ShelfHook, w: 128 | 256): string | null {
  if (shelf.s.st !== "ok") return null;
  const os = shelf.s.w.outfits;
  const o = os.find((x) => x.id === (shelf.s.st === "ok" ? shelf.s.w.wearing.outfit : "")) ?? os[0];
  return (o && outfitPic(o, w)) || charImg(shelf.s.who, w);
}

/** 島のくらしを開いているか（画面が出てから読む） */
function useGameOpen(): boolean {
  const { owner } = useAuth();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(!pausedFor(owner === "yes")), [owner]);
  return open;
}

/**
 * 札の絵。**棚が引けないだけで、あやとの姿を出さない**（VU-35）。島を歩く姿と同じ決まり（`self.ts`）で選び、まだ言えなければ空ける
 */
function doorPic(shelf: ShelfHook, self: SelfChar | undefined, me: SelfMe | undefined, w: 128 | 256): string | null {
  const s = shelf.s;
  const t = wearSelfOf(s.st === "ok" ? { st: "ok", who: s.who, pics: s.w.outfits.length } : s, self?.id, self?.wait, me);
  if (t.kind === "char") return charImg(t.id, w) ?? null;
  return t.kind === "shelf" ? wornPic(shelf, w) : t.kind === "wait" || t.kind === "down" ? null : AYATO_SRC;
}

export default function WearDoor({ shelf, at, self }: { shelf: ShelfHook; at: "me" | "tip"; self?: SelfChar }) {
  const [open, setOpen] = useState(false);
  const gameOpen = useGameOpen();
  const read = useSelfRead();
  const look = hasLook(shelf);
  const show = at === "tip" ? look : look || gameOpen;
  if (!show) return null;
  const pic = doorPic(shelf, self, read.me, at === "tip" ? 128 : 256);
  return (
    <>
      {at === "tip" ? (
        <button type="button" className="tip-wear-go" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {pic ? <img src={pic} alt="" /> : null}
          <span>着せ替える</span>
        </button>
      ) : (
        <button type="button" className="wd-door" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {pic ? <img src={pic} alt="" /> : <span className="wd-door-blank" aria-hidden="true" />}
          <span className="wd-door-t">
            <b>着せ替え</b>
            {/* 狭い幅で語の途中で折れないよう、ひとまとまりずつ折る */}
            <i>{(gameOpen ? ["姿・", "手に持つもの・", "いっしょに歩く子"] : ["いまの姿と、", "配信での姿"]).map((w) => <span key={w}>{w}</span>)}</i>
          </span>
          <span className="wd-door-go" aria-hidden="true">
            ›
          </span>
        </button>
      )}
      {open ? (
        <Suspense fallback={null}>
          <PageWear shelf={shelf} onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}
