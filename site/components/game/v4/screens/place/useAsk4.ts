"use client";

/**
 * **問いを1つずつ答えて進む口。**（V-C05-1・V-C05-11・V-X08-4。美食家のクイズの進め方だけを、画面の見た目から切り離したもの）
 *
 * 画面（`world/gourmet/Meal.tsx`・確かめ台の `GourmetBench.tsx`）は、返ってきた段（問い・答え合わせ・終わり）と、選んだ項目を描くだけにする。
 *
 * ## なぜ切り離したか（2026-12-23）
 *
 * 1問目が時間切れになると、2問目が見ないうちに1問目の選びのまま送られ、3問目だけ自分で答えられた。口の答えが届いた瞬間に
 * 「いまの問い」が2問目に替わるのに、時計と選んだ項目は「1問目のもの」とも「2問目のもの」とも書いておらず、使い切った
 * 1問目の時計が2問目も時間切れと読んだため。片づけ（時計を止める・選びを消す）を順に呼ぶ作りは、呼ぶ前の1コマが必ず空く。
 *
 * ## 決まり
 *
 * - **画面に出す問いは、画面が決める**（`holdAsk4`）。口が次の問いを返しても、答え合わせを見て「つぎの問題」を押すまで替えない。
 *   答え合わせに進むのは、出している問いの判定が口の答えに入ったとき。返事が届かず読み直しで判定が分かったときも、同じ所へ進む
 * - **時計・選んだ項目・ヒント・時間切れの印は、問いの鍵（1回の番号と問いの番号）が合うときだけ読む。** 鍵が替われば、消さなくても
 *   空から始まる。時計は `useGameClock` の `turn` に同じ鍵を渡す（鍵の替わったあとに、前の問いの1コマが走らない）
 * - 送れるのは、いま画面に出ていて、まだ答えていない問いだけ。答えを待つあいだは時計を止める。届かなければ続きから進む
 * - 段が替わった直後の押しは読まない（`steady4.ts`）。「こたえる」と「つぎの問題」は同じ所に出るので、続けて押した指が、
 *   答え合わせと次の問いを読まないうちに飛ばして、何も選ばずに答えたことになった
 *
 * 見張りは `site/selftest/gamev4_ask_selftest.mjs`。
 */

import { useRef, useState } from "react";
import type { Body4, Res4 } from "../../api4";
import { useGameClock } from "../../ui";
import { useSteady4 } from "./steady4";

/** 問い1つ（`fields4.ts` の `Ask4` のうち、進め方が読むところだけ） */
type Q4 = { i: number; pick?: number };
/** 口が返す1回のうち、進め方が読むところ */
export type AskPlay4<Q extends Q4> = { id: string; steps: readonly { i: number }[]; next: Q | null };
/** 画面に出している問い（どの1回の、どの問いか） */
export type Held4<Q extends Q4> = { play: string; q: Q };
/** 段: 問いに答える・答え合わせ・全部答えた */
export type AskPhase4 = "ask" | "review" | "finish";

/**
 * 画面に出す問い。出している問いがいまの1回のものなら、口が次の問いを返していても替えない。
 * @param held 出している問い
 * @param play 口が返した1回
 * @return 出す問い（全部答えたあとに開き直したときと、1回が無いときは null）
 */
export function holdAsk4<Q extends Q4>(held: Held4<Q> | null, play: AskPlay4<Q> | null): Held4<Q> | null {
  if (!play) return null;
  if (held && held.play === play.id) return held;
  return play.next ? { play: play.id, q: play.next } : null;
}

/**
 * いまの段。
 * @param held 画面に出している問い
 * @param play 口が返した1回
 * @return 段
 */
export function askPhase4<Q extends Q4>(held: Held4<Q> | null, play: AskPlay4<Q> | null): AskPhase4 {
  if (!held || !play) return "finish";
  return play.steps.some((s) => s.i === held.q.i) ? "review" : "ask";
}

const NONE: readonly number[] = [];
/** 問いごとの、使った時間（席を立って戻っても、満タンには戻さない。ページを開き直すまで） */
const spent = new Map<string, number>();

/**
 * 問いを1つずつ進める。
 * @param play 口が返した1回（遊んでいなければ null）
 * @param limit 1問の時間（ミリ秒。0 なら数えない）
 * @param send 送る口（断りの知らせは送る側が出す）
 * @param onLeft 毎コマの、残りの割合（1〜0。React の外で帯を描くため）
 * @return 段・出す問い・選んだ項目と、押したときに呼ぶもの
 */
export function useAsk4<Q extends Q4>({
  play,
  limit,
  send,
  onLeft,
}: {
  play: AskPlay4<Q> | null;
  limit: number;
  send: (body: Body4) => Promise<Res4>;
  onLeft: (left: number) => void;
}): {
  phase: AskPhase4;
  /** 出している問い（答え合わせのあいだも、答えた問いのまま） */
  q: Q | null;
  /** 選んだ項目の番号 */
  picked: readonly number[];
  hint: boolean;
  /** 答えを送って待っている */
  waiting: boolean;
  /** 時計が切れて送った問いか（答え合わせで「時間切れ」と言う） */
  late: boolean;
  /** 答え合わせのあとに、次の問いがあるか */
  more: boolean;
  toggle: (i: number) => void;
  openHint: () => void;
  answer: () => Promise<void>;
  toNext: () => void;
} {
  const [held, setHeld] = useState<Held4<Q> | null>(null);
  const [pen, setPen] = useState<{ key: string; picked: readonly number[]; hint: boolean } | null>(null);
  const [waiting, setWaiting] = useState(false);

  const shown = holdAsk4(held, play);
  /* 初めて見た問いを、ここで控える（次の問いが届いてからでは遅い） */
  if (shown !== held) setHeld(shown);
  const phase = askPhase4(shown, play);
  const key = shown ? `${shown.play}:${shown.q.i}` : "";
  const mine = pen?.key === key ? pen : { key, picked: NONE, hint: false };

  /** いま描いている段（時計と押したときの口が読む） */
  const now = useRef({ key, phase, i: shown?.q.i ?? -1, picked: mine.picked });
  now.current = { key, phase, i: shown?.q.i ?? -1, picked: mine.picked };

  const sending = useRef(false);
  /** 時間切れで送った問い（1問に1度だけ。届かなかったら、本人が「こたえる」で送り直す） */
  const fired = useRef("");
  const steady = useSteady4(`${phase}:${key}`);

  const post = async () => {
    const n = now.current;
    if (n.phase !== "ask" || sending.current) return;
    sending.current = true;
    setWaiting(true);
    try {
      await send({ type: "gourmet.answer", i: n.i, picked: [...n.picked] });
    } finally {
      sending.current = false;
      setWaiting(false);
    }
  };

  useGameClock({
    running: phase === "ask" && limit > 0 && !waiting,
    turn: key,
    base: spent.get(key) ?? 0,
    onFrame: (t) => {
      spent.set(key, t);
      onLeft(Math.max(0, 1 - t / limit));
      if (t < limit || fired.current === key) return;
      fired.current = key;
      void post();
    },
    onHide: () => {},
  });

  const write = (f: (p: { picked: readonly number[]; hint: boolean }) => { picked: readonly number[]; hint: boolean }) =>
    setPen((p) => ({ key, ...f(p?.key === key ? p : { picked: NONE, hint: false }) }));

  return {
    phase,
    q: shown?.q ?? null,
    picked: mine.picked,
    hint: mine.hint,
    waiting,
    late: !!key && fired.current === key,
    more: !!play?.next,
    toggle: (i) => write((p) => ({ hint: p.hint, picked: shown?.q.pick === 1 ? [i] : p.picked.includes(i) ? p.picked.filter((x) => x !== i) : [...p.picked, i] })),
    openHint: () => write((p) => ({ picked: p.picked, hint: true })),
    answer: async () => {
      if (steady()) await post();
    },
    toNext: () => {
      if (phase === "review" && play?.next && steady()) setHeld({ play: play.id, q: play.next });
    },
  };
}
