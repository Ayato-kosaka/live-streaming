"use client";

/**
 * 一歩ごとの思い出（VS-4-1）を、いつ出すか。物語の欄の前と後を比べ、済んだ手順の1枚を順に渡す。
 *
 * - 島を開いた最初の読み込みでは出さない（前と比べられない）。同じ手順の1枚は、開いているあいだに2回出さない
 *   （口の答えが前後して届くと、手順が戻ってまた進んだように見える）
 * - 島の上（近景・板なし）ではすぐ、売店・レシピ屋の板の中では、買った・売ったの返事を見てから出す。ほかの板（料理・旅・撮影…）は
 *   できたものを見る板なので、閉じてから出す
 * - 中身の束が読めなければ、出さずに進む（物語は止めない）
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { retryImport } from "../../retry";
import type { Board4 } from "../slot4";
import type { StoryNow } from "./aim";
import { movedOf, type Moment4 } from "./moments";

const load = () => retryImport(() => import("./momentPack"));
/** 板の上に出してよい施設（1回で済む買い物の板） */
const OVER: ReadonlySet<Board4> = new Set<Board4>(["store", "recipe"]);
/** 板の返事（コインの動き・知らせ）を見せてから出すまで */
const OVER_MS = 900;
/** ためておく枚数（まとめて進んだときに、続けて何枚も見せない） */
const KEEP = 2;

/** 出す1枚（`n` はアルバムの何枚目か） */
export type Shown4 = { key: string; m: Moment4; n: number };

/**
 * @param story 物語の欄
 * @param near 近景か
 * @param board 開いている板
 * @return いま出す1枚（無ければ null）と、それを済ませる口
 */
export function useMoments(story: StoryNow | null, near: boolean, board: Board4 | null): [Shown4 | null, () => void] {
  const [queue, setQueue] = useState<readonly Shown4[]>([]);
  const was = useRef<StoryNow | null>(null);
  const seen = useRef(new Set<string>());

  const has = story !== null;
  useEffect(() => {
    if (has) void load().catch(() => {});
  }, [has]);

  useEffect(() => {
    const moved = movedOf(was.current, story);
    was.current = story;
    if (!moved.length) return;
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

  const done = useCallback(() => setQueue((q) => q.slice(1)), []);
  const on = head !== null && near && (board === null || (over && late === head.key));
  return [on ? head : null, done];
}
