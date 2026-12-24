"use client";

/**
 * **一歩ごとの思い出の1枚**（VS-4-1。いつ出すかは `useMoments.ts`）。
 *
 * 島の画面いっぱいの幕の上に、アルバムの台紙を1枚出す: 上に「このとき、こんなことがありました」、テープで貼った写真と
 * 日付の判子、題、その日のこと2行、あやとの一言。金のボタン1つで閉じる。
 *
 * - **連打で次を押し間違えない**: 出てすぐと、続けて押しているあいだは閉じず（`tapGuard.ts`）、閉じる動きのあいだも幕が押した指を受け止める
 *   （売店の「売る」を続けて押していた人が、読む前に閉じたり、下の板の別の品を売ったりしない）
 * - 幕を押しても閉じない（金のボタンか Esc だけ）
 * - 動きを減らす設定では、動かさずに出して、すぐ閉じる
 */

import { useCallback, useEffect, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import { dateLabel, memoryHref, timeLabel } from "./script";
import { useReading4 } from "../ui/layer4";
import { useTipRoom4 } from "../ui/tipRoom4";
import { useTapGuard } from "./tapGuard";
import type { Shown4 } from "./useMoments";
import { Ph4 } from "../ui/phrase4";
import "./moment4.css";

/** 閉じる動きの長さ（`moment4.css` の `st4-mo-out` と同じ） */
const OUT_MS = 300;

const still = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** 判子の日付（「2026」「9.28」の2段） */
export function DateStamp({ date }: { date: string }) {
  const [y, m, d] = date.split("-").map(Number);
  return (
    <span className="st4-mo-stamp" aria-hidden="true">
      <small>{y}</small>
      <b>{m}.{d}</b>
    </span>
  );
}

/**
 * **小さく見せる1枚**（続けて閉じさせないための形。`useMoments.ts` の `QUIET_MS`）。帯の下に写真が出て、メニュー（アルバムの入口）の
 * ほうへ入っていく。押すものは無く、島の操作をふさがない。島の層の中に描く（板・メニューの上には出ない）
 */
export function MomentChip({ shown }: { shown: Shown4 }) {
  const { m } = shown;
  const room = useTipRoom4();
  return (
    <div ref={room} className="st4-mo-chip" role="status" aria-live="polite" data-moment-chip={shown.key}>
      <span className="st4-mo-chip-print">
        <img src={m.photo} alt="" width={60} height={48} decoding="async" />
      </span>
      <span className="st4-mo-chip-body">
        <small>アルバムに1枚</small>
        <b>{m.title}</b>
      </span>
    </div>
  );
}

export default function Moment4({ shown, onDone, box }: { shown: Shown4; onDone: () => void; box: Ref<HTMLDivElement> }) {
  const { m, n } = shown;
  useReading4();
  const [out, setOut] = useState(false);
  const leaving = useRef(false);
  const tap = useRef(useTapGuard());
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const close = useCallback(() => {
    if (leaving.current || !tap.current()) return;
    leaving.current = true;
    setOut(true);
    window.setTimeout(() => doneRef.current(), still() ? 0 : OUT_MS);
  }, []);
  /* Esc はこの1枚だけを閉じる（下で開いている売店の板まで閉じない。島の画面より先に受ける） */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [close]);
  return createPortal(
    <div className="st4-mo-scrim" data-out={out ? "1" : undefined}>
      <div ref={box} className="lv4 st4-isle st4-mo" role="dialog" aria-modal="true" aria-label={m.title} tabIndex={-1} data-moment={shown.key}>
        <p className="st4-mo-lead">このとき、こんなことがありました</p>
        <div className="st4-mo-print">
          <img src={m.photo} alt="" width={640} height={512} decoding="async" />
          <DateStamp date={m.date} />
        </div>
        <div className="st4-mo-body">
          <p className="st4-mo-date"><span className="g-sr">{dateLabel(m.date)}・</span>{m.place}</p>
          <h2 className="st4-mo-title"><Ph4 t={m.title} /></h2>
          {m.text.map((t) => (
            <p key={t} className="st4-mo-text"><Ph4 t={t} /></p>
          ))}
          {m.quote ? <p className="st4-mo-quote"><Ph4 t={`「${m.quote}」`} /></p> : null}
        </div>
        <div className="st4-mo-end">
          <button type="button" className="lv4-btn is-gold" onClick={close}>アルバムに貼る</button>
          <p className="st4-mo-foot">
            <span>{n}枚目</span>
            <a href={memoryHref(m)} target="_blank" rel="noopener noreferrer">配信で見る（{timeLabel(m.at)}）</a>
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
