"use client";

/**
 * **初めて起きたときの1行**（物語の仕様 VS-26・表7-1 の「物語の外で補うもの」）。物語の層（`Layer4.tsx`）が中に1つ描く。
 *
 * 初めて拾った・趣味のレベルが初めて上がった（趣味ごと）・迎えた子が初めてご飯をあげられるところまでおなかをすかせた・
 * キャラクターを持つ人が着せ替えを開いた、のどれかが起きたら、案内鳥の1行（台本 `TIPS`）を、その場で字の出る場所
 * （画面の上のまん中）に出す。
 *
 * - 起きたかは `tips.ts` の `tipsBetween`（口の答えの前と今を比べる）と `wearOpenTip`（開いている板が着せ替え `"wear"` で、
 *   口の答えの `card` が true）。出したことのある名前（`view.story.tips`）は出さない
 * - **1人1回。** 読めたら（3秒出ていたか、押して消したら）`{type: "story.tip", tip}` を1回送る（口が `story.done` に覚え、
 *   端末を替えても2回出さない）
 * - 読み飛ばせる: タップか8秒で消える。説明の板は開かない。同時に2つ起きたら、1つずつ順に出す
 * - 出してよいかは `ui/layer4.ts` の `tip`（会話・メニュー・どの板のあいだも待つ。島の出来事の1行なので、読んでいる板の上に残さない）、
 *   置き場は `ui/line4.tsx`（板の題・「？」・「×」にかけない）。出ている途中で引きになった・会話が始まった・全画面を開いたら、
 *   そこで消す。読めていないものは並びの頭に戻し、もう一度出す。
 *   読めたかは、出ていた時間の合計で数える（施設を続けて回る人に、島へ戻るたびに同じ1行が出続けた。2026-12-23）
 */

import { useEffect, useRef, useState } from "react";
import type { StoryHost4 } from "../slot4";
import { Say } from "./Talk";
import { TIPS } from "./script";
import { tipsBetween, wearOpenTip, type TipView } from "./tips";
import { useStage4 } from "../ui/layer4";
import { Line4 } from "../ui/line4";
import "./story4.css";

/** 1行が出ている長さ（ミリ秒。タップでも消える） */
const SHOW_MS = 8000;
/** 読めたとみなす長さ（ミリ秒。これより前に消えたら、あとでもう一度出す） */
const READ_MS = 3000;

type Props = StoryHost4 & {
  /** 小さい写真（`Moment4.tsx` の `MomentChip`）が出ているか。出ているあいだは次の1行を始めない（同じ場所に2枚重ねない） */
  quiet?: boolean;
  /** 1行が出た・消えた（小さい写真は、1行が消えるまで待つ） */
  onShown?: (on: boolean) => void;
};

export default function Tips4({ view, mode, board, send, quiet = false, onShown }: Props) {
  /** 前の口の答え（比べる相手） */
  const prev = useRef<TipView | null>(null);
  /** この画面で並べた名前（同じ1行を2度並べない） */
  const queued = useRef<Set<string>>(new Set());
  /** 送った名前（出し直しても2度送らない） */
  const sent = useRef<Set<string>>(new Set());
  const sendRef = useRef(send);
  sendRef.current = send;
  /** 1行ごとの、これまでに出ていた長さ（ミリ秒） */
  const spent = useRef<Record<string, number>>({});
  const [queue, setQueue] = useState<string[]>([]);
  const [shown, setShown] = useState<string | null>(null);
  const onShownRef = useRef(onShown);
  onShownRef.current = onShown;

  /* 口の答えが替わったら、起きたことを並べる */
  useEffect(() => {
    const got = tipsBetween(prev.current, view).filter((n) => !queued.current.has(n));
    prev.current = view;
    if (!got.length) return;
    for (const n of got) queued.current.add(n);
    setQueue((q) => [...q, ...got]);
  }, [view]);

  /* 着せ替えの板を開いた（キャラクターを持つ人だけ） */
  useEffect(() => {
    const got = wearOpenTip(board, view).filter((n) => !queued.current.has(n));
    if (!got.length) return;
    for (const n of got) queued.current.add(n);
    setQueue((q) => [...q, ...got]);
  }, [board, view]);

  const can = useStage4().may.tip && mode === "near";

  /* 出せるときに、並びの頭を1つ出す（ほかの端末で出したものは、出さずに捨てる） */
  useEffect(() => {
    if (shown !== null || !can || quiet || queue.length === 0) return;
    const [head, ...rest] = queue;
    setQueue(rest);
    if (view?.story?.tips?.includes(head) || !TIPS[head]) return;
    setShown(head);
    /* 出すのと同じ描き直しで伝える（1つ遅れると、そのあいだに小さい写真が出て重なる） */
    onShownRef.current?.(true);
  }, [shown, can, quiet, queue, view]);

  useEffect(() => {
    if (shown === null) onShownRef.current?.(false);
  }, [shown]);

  /* 読めた: 1回だけ送る */
  const read = (name: string) => {
    if (sent.current.has(name)) return;
    sent.current.add(name);
    void sendRef.current({ type: "story.tip", tip: name }).catch(() => {});
  };

  /* 出ているあいだ: 3秒で読めたことにし、8秒で消える。引きになった・会話が始まった・全画面を開いたら、そこで消す（読めて
     いなければ、並びの頭に戻す） */
  useEffect(() => {
    if (shown === null) return;
    if (!can) {
      if (!sent.current.has(shown)) setQueue((q) => [shown, ...q]);
      setShown(null);
      return;
    }
    const was = spent.current;
    const [from, had] = [performance.now(), was[shown] ?? 0];
    const seen = setTimeout(() => read(shown), Math.max(0, READ_MS - had));
    const t = setTimeout(() => setShown(null), SHOW_MS);
    return () => {
      was[shown] = had + performance.now() - from;
      clearTimeout(seen);
      clearTimeout(t);
    };
  }, [shown, can]);

  if (shown === null || !can) return null;
  /* 誰のことかを言う（何匹も暮らしていると、どの子か分からない） */
  const who = shown === "petHungry" ? (view as TipView | null)?.pet?.pets?.find((p) => p.full?.low === true)?.name : null;
  const text = who ? TIPS[shown].replace(/^おなか/, `${who}、おなか`) : TIPS[shown];
  if (!text) return null;
  return (
    <Line4 from="tip">
      <div
        className="st4-tip"
        role="status"
        aria-live="polite"
        onClick={() => {
          read(shown);
          setShown(null);
        }}
      >
        <Say line={{ who: "bird", text }} />
      </div>
    </Line4>
  );
}
