"use client";

/**
 * **表紙の島の「あそぶ」。** 遊ぶ層（`PlayLayer.tsx`）への入口で、表紙の最初の読み込みに乗るのはここだけ（G-83）。
 *
 * 遊ぶ層の束（描き手・絵の表・板）は、押したとき（と、指やマウスが乗ったとき）にだけ取りにいく。
 * 公開の前は、あやと（ログインした運営）と、`?play=1` を付けて開いた人にだけ見せる。
 *
 * 開いているあいだは:
 * - `<html data-play>` を立てる。表紙の島はこれを見て、キーを受けない・コマ送りを止める
 * - ページを動かさない（`overflow: hidden`）
 * - 戻る（端末の戻るボタン）で閉じる。開いたときに履歴を1つ積む
 */

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useOwner } from "@/lib/auth";

const load = () => import("./PlayLayer");
/* 束が届くまでは海だけを出す（届いたら遊ぶ層の「渡っています」がそのまま続く） */
const PlayLayer = dynamic(load, { ssr: false, loading: () => <div className="isle-play-wait">島へ渡っています</div> });

/** 表紙の島がこれを聞いて、コマ送りを止める・戻す（`components/isle/IsleStage.tsx`） */
export const PLAY_EVENT = "isle:play";

export default function PlayDoor() {
  const owner = useOwner();
  const [asked, setAsked] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setAsked(new URLSearchParams(window.location.search).get("play") === "1");
  }, []);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const was = html.style.overflow;
    html.dataset.play = "";
    html.style.overflow = "hidden";
    window.dispatchEvent(new Event(PLAY_EVENT));
    window.history.pushState({ play: 1 }, "");
    const pop = () => setOpen(false);
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("popstate", pop);
      delete html.dataset.play;
      html.style.overflow = was;
      window.dispatchEvent(new Event(PLAY_EVENT));
    };
  }, [open]);

  /** 出るボタン。積んだ履歴を戻して閉じる（戻るボタンと同じ道） */
  const close = useCallback(() => {
    if ((window.history.state as { play?: number } | null)?.play) window.history.back();
    else setOpen(false);
  }, []);

  if (!owner && !asked) return null;
  return (
    <>
      <button
        className="isle-play"
        data-ui
        onClick={() => setOpen(true)}
        onPointerEnter={() => void load()}
        onFocus={() => void load()}
        onTouchStart={() => void load()}
      >
        <span className="isle-play-dot" aria-hidden />
        あそぶ
      </button>
      {open && <PlayLayer onClose={close} />}
    </>
  );
}
