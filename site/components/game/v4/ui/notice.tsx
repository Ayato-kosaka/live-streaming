"use client";

/**
 * **行動への返事: 知らせ・短い祝い・増えたもののカード。**（VU-45。決まった位置で必ず返す）
 *
 * | 返事 | 位置・長さ | 呼び方 |
 * | --- | --- | --- |
 * | 品を手に入れた（品のイラストがメニューのボタンへ飛ぶ。持ち物はメニューから開く） | 画面の下の中央・1.5秒 | `push({ text: "トマト +1", art, fly: true })` |
 * | 経験値が入った（趣味のアイコンつき） | 同じ位置・1.5秒 | `push({ text: "旅歩き +30", art })` |
 * | デイリー依頼を達成した | 同じ位置・2秒 | `push({ text: …, tone: "done", ms: 2000 })` |
 * | 習熟度・島民レベルが上がった・新しく使えるようになった | 1.2秒の短い祝いの全画面 → 増えたもののカード（押して閉じる） | `celebrate({ title, rows })` |
 *
 * 使い方: 画面の根で `const notices = useNotices4();` を1つ持ち、`{notices.node}` を描く。知らせは来た順に1つずつ出し、
 * 祝いは知らせより先に出す。位置は `hud4.ts` の `HUD4.notice`（CSS の `--h4-notice-bottom`）。
 *
 * **会話・全画面の画面を開いているあいだ、祝いは待たせる**（`notices.hold(true)`。閉じたら `hold(false)` で出す）。
 * 祝いのカードが会話と台所の画面の上に残ってふさいでいた（Q1-3）。待たせているあいだの知らせ（品・経験値）は、
 * 祝いを追い越して出す（遊んだ返事を遅らせない。VU-45）
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { hudVars4 } from "../hud4";
import { useInner4 } from "./inner4";
import { noticeMs4 } from "./noticeMs";
import "./ui4.css";

export type Notice4 = {
  text: ReactNode;
  /** 左に置く絵（品・趣味のアイコン） */
  art?: string | null;
  /** 品の絵をメニューのボタンへ飛ばす（持ち物はメニューから開く） */
  fly?: boolean;
  tone?: "plain" | "done";
  /** 出しておく長さ（既定は字の数で決まる。短い知らせは 1500ms。`noticeMs.ts`） */
  ms?: number;
};

export type Gain4 = {
  /** 祝いの全画面の1行（「島民レベル 4」など） */
  title: string;
  /** 増えたもの（絵と字）。無ければカードを出さず祝いだけ */
  rows: { art: string; label: ReactNode }[];
};

/** 祝いの全画面の長さ */
export const CELEBRATE_MS = 1200;

/**
 * 知らせと祝いを持つ口。
 * @return push（知らせ）・celebrate（祝い）・hold（祝いを待たせる・出す）・node（描くもの）
 */
export function useNotices4() {
  const [queue, setQueue] = useState<(Notice4 & { id: number })[]>([]);
  const [gains, setGains] = useState<(Gain4 & { id: number })[]>([]);
  const [phase, setPhase] = useState<"burst" | "card">("burst");
  /** 会話・全画面のあいだは祝いを待たせる（包む側が `hold` で立てる） */
  const [held, hold] = useState(false);
  const seq = useRef(0);
  const push = useCallback((n: Notice4) => setQueue((q) => [...q, { ...n, id: ++seq.current }]), []);
  const celebrate = useCallback((g: Gain4) => setGains((q) => [...q, { ...g, id: ++seq.current }]), []);

  const now = queue[0];
  /** いま出す祝い（待たせているあいだは無い。待たせた祝いは閉じたあと、祝いの全画面から出し直す） */
  const gain = held ? undefined : gains[0];
  /* 祝いのあいだは知らせを待たせる */
  useEffect(() => {
    if (!now || gain) return;
    const t = window.setTimeout(() => setQueue((q) => q.slice(1)), now.ms ?? noticeMs4(now.text));
    return () => window.clearTimeout(t);
  }, [now, gain]);
  useEffect(() => {
    if (!gain) return;
    setPhase("burst");
    const t = window.setTimeout(() => {
      if (gain.rows.length) setPhase("card");
      else setGains((q) => q.slice(1));
    }, CELEBRATE_MS);
    return () => window.clearTimeout(t);
  }, [gain]);
  /* 待たせたら、出し直すときは祝いの全画面から（カードの段のまま戻らない） */
  useEffect(() => {
    if (held) setPhase("burst");
  }, [held]);
  const closeGain = useCallback(() => setGains((q) => q.slice(1)), []);

  /* 祝いのカードも戻るの1段を持つ（戻るでカードだけを閉じ、島から出ない） */
  useInner4(!!gain && phase === "card", closeGain);

  const node =
    typeof document === "undefined"
      ? null
      : createPortal(
          /* 置き場の数（`hud4.ts`）を、島の枠の外（body）へ出す知らせにも渡す */
          <div className="u4-layer" style={hudVars4() as CSSProperties}>
            {gain && phase === "burst" && (
              <div className="u4-cele" role="status" aria-live="polite">
                <p>{gain.title}</p>
              </div>
            )}
            {gain && phase === "card" && (
              <div className="u4-gain" role="dialog" aria-label={gain.title}>
                <h2>{gain.title}</h2>
                <ul>
                  {gain.rows.map((r, i) => (
                    <li key={i}>
                      <img src={r.art} alt="" width={44} height={44} />
                      <span>{r.label}</span>
                    </li>
                  ))}
                </ul>
                <button type="button" className="u4-btn" onClick={closeGain} autoFocus>
                  とじる
                </button>
              </div>
            )}
            {now && !gain && (
              <>
                <div key={now.id} className={now.tone === "done" ? "u4-notice is-done" : "u4-notice"} role="status" aria-live="polite">
                  {now.art ? <img src={now.art} alt="" width={40} height={40} /> : null}
                  <span>{now.text}</span>
                </div>
                {now.fly && now.art ? <img key={`f${now.id}`} className="u4-fly" src={now.art} alt="" width={40} height={40} /> : null}
              </>
            )}
          </div>,
          document.body,
        );
  return { push, celebrate, hold, node };
}
