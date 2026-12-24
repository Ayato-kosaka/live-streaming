"use client";

/**
 * 一歩ごとの思い出（VS-4-1）を、いつ出すか。物語の欄の前と後を比べ、済んだ手順の1枚を順に渡す。
 *
 * - 島を開いた最初の読み込みでは出さない（前と比べられない）。同じ手順の1枚は、開いているあいだに2回出さない
 *   （口の答えが前後して届くと、手順が戻ってまた進んだように見える）
 * - 島の上（近景・板なし）ではすぐ、売店・レシピ屋の板の中では、買った・売ったの返事を見てから出す。ほかの板（料理・旅・撮影…）は
 *   できたものを見る板なので、閉じてから出す
 * - **続けて閉じさせない。** 思い出の場面か1枚を見て閉じてから 30 秒のあいだに次の1枚が来たら、大きく開かず、帯の下に小さい写真で
 *   見せてアルバムへ入れる（押さなくてよい。`Moment4.tsx` の `MomentChip`。決定の記録 0115）。どの1枚も、あとからアルバムで見られる
 * - **小さい写真は、島だけが見えているときに1回だけ。** 会話・メニュー・板のあいだは待つ。出ている途中で何かが開いたら、見たことにして引っ込め、
 *   閉じたあとに出し直さない（メニューと話し相手の顔に重なり、閉じると同じ写真がもう一度出ていた）
 * - 中身の束が読めなければ、出さずに進む（物語は止めない）
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { Board4 } from "../slot4";
import type { StoryNow } from "./aim";
import { movedOf, type Moment4 } from "./moments";

const load = () => import("./momentPack");
/** 板の上に出してよい施設（1回で済む買い物の板） */
const OVER: ReadonlySet<Board4> = new Set<Board4>(["store", "recipe"]);
/** 板の返事（コインの動き・知らせ）を見せてから出すまで */
const OVER_MS = 900;
/** 見て閉じてから、次に大きく開くまでに空ける間（この間に来た1枚は小さく見せる） */
const QUIET_MS = 30_000;
/** 小さく見せる長さ（`moment4.css` の `st4-mo-chip` と同じ） */
export const CHIP_MS = 3400;
/** ためておく枚数（まとめて進んだときに、続けて何枚も見せない） */
const KEEP = 2;

/** 出す1枚（`n` はアルバムの何枚目か） */
export type Shown4 = { key: string; m: Moment4; n: number };
/** 出すもの: 大きい1枚（閉じる）か、小さい写真（ひとりでに消える） */
export type MomentsNow = { card: Shown4 | null; chip: Shown4 | null; done: () => void };

/**
 * @param story 物語の欄
 * @param near 近景か
 * @param board 開いている板
 * @param tip 案内鳥の1行（`Tips4.tsx`）が出ているか。小さい写真は、1行が消えてから出す（1行の字に重なるため）
 * @param covered 会話の板・メニュー・住人との会話などが開いているか（小さい写真は重ねない）
 * @return いま出す1枚（大きい1枚か、小さい写真。無ければどちらも null）と、大きい1枚を済ませる口
 */
export function useMoments(story: StoryNow | null, near: boolean, board: Board4 | null, tip = false, covered = false): MomentsNow {
  const [queue, setQueue] = useState<readonly Shown4[]>([]);
  const was = useRef<StoryNow | null>(null);
  const seen = useRef(new Set<string>());
  /** 大きい絵（思い出の場面・1枚）を、最後に閉じた時刻 */
  const looked = useRef(-QUIET_MS);
  /** いま出している1枚を、小さく見せるか（出し始めたときに決め、途中で替えない） */
  const way = useRef({ key: "", small: false });

  const has = story !== null;
  useEffect(() => {
    if (has) void load().catch(() => {});
  }, [has]);

  useEffect(() => {
    const moved = movedOf(was.current, story);
    was.current = story;
    if (!moved.length) return;
    if (moved.some((x) => x.from.startsWith("memory:"))) looked.current = performance.now();
    load().then(
      (pack) => {
        const n = pack.albumCount(story);
        const got = moved.flatMap((x) => {
          const hit = pack.momentFor(x);
          const key = hit ? `${x.chapter}|${hit.step}` : "";
          if (!hit || seen.current.has(key)) return [];
          seen.current.add(key);
          /* 写真を先に読んでおく（板を閉じてから出すときに、白い枠で待たせない） */
          new Image().src = hit.m.photo;
          return [{ key, m: hit.m, n }];
        });
        if (got.length) setQueue((q) => [...q, ...got].slice(0, KEEP));
      },
      () => {},
    );
  }, [story]);

  const head = queue[0] ?? null;
  const over = board !== null && OVER.has(board);
  const [late, setLate] = useState("");
  const wait = head && over ? head.key : "";
  useEffect(() => {
    if (!wait) return;
    const t = window.setTimeout(() => setLate(wait), OVER_MS);
    return () => window.clearTimeout(t);
  }, [wait]);

  const done = useCallback(() => {
    looked.current = performance.now();
    setQueue((q) => q.slice(1));
  }, []);
  const may = head !== null && near && (board === null || (over && late === head.key));
  const fresh = may && way.current.key !== head.key;
  const tiny = fresh ? performance.now() - looked.current < QUIET_MS : way.current.small;
  /* 小さい写真は、案内鳥の1行が消えて、島だけが見えるまで出さない */
  const clear = near && board === null && !covered;
  const on = may && !(tiny && (tip || !clear));
  if (on && fresh) way.current = { key: head.key, small: tiny };
  /* 出ている途中で何かが開いた: 見たことにして、出し直さない */
  const cut = head !== null && way.current.key === head.key && way.current.small && !clear;
  useEffect(() => {
    if (cut) setQueue((q) => q.slice(1));
  }, [cut]);
  const small = on && tiny;
  const chipKey = small ? head.key : "";
  useEffect(() => {
    if (!chipKey) return;
    const t = window.setTimeout(() => setQueue((q) => q.slice(1)), CHIP_MS);
    return () => window.clearTimeout(t);
  }, [chipKey]);
  return { card: on && !small ? head : null, chip: small ? head : null, done };
}
