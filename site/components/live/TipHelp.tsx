"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { AskScreen } from "@/lib/ask";
import { step } from "@/lib/steps";
import AskPrivate from "./AskPrivate";
import Notes from "./Notes";

/**
 * 応援所の「困ったとき」（#1480。決定の記録 0027）。**応援所の面（`app/tip/`）が組み込む部品。**
 *
 * 上に**みんなの質問**（お題 `tip` の公開の付箋。あやとの返事が付いて溜まり、次の人も読める）、
 * 下に**あやとにだけ送る**（非公開の付箋）。どちらもログインしなくても書ける。
 *
 * 新しい投稿の仕組みは作っていない——どちらも島の付箋で、あやとは机の「付箋に返事」で
 * 同じように返す（非公開のものは「非公開」の札が付いて、同じ棚に並ぶ）。
 *
 * ## 呼びかた
 *
 * ```tsx
 * <TipHelp screen="amount" error="login_popup_blocked" />
 * ```
 *
 * - `id="help"` を持つ。組み込んだ回に、お題 `tip`（`content/themes.ts`）へ `at: "help"` を足すと、
 *   掲示板の棚から `/tip#help` へ着く
 * - `screen` / `error` は、本人が「添える」を選んだときだけ口へ渡る（`lib/ask.ts`）
 * - 数える段（`lib/steps.ts`）: 画面に出たら `help_open`、みんなの質問が画面に入ったら
 *   `faq_view`、公開の質問を貼ったら `question`、非公開で送ったら `ask`
 */
export default function TipHelp({
  screen,
  error,
}: {
  /** 困っていた画面。応援所の面が、いまどこに居るかを渡す */
  screen?: AskScreen;
  /** エラーの種類。応援所の面が名付けたもの（小文字の英数字と `_`） */
  error?: string;
}) {
  const box = useRef<HTMLElement>(null);
  const faq = useRef<HTMLDivElement>(null);
  useSeen(box, () => step("help_open"));
  useSeen(faq, () => step("faq_view"));

  return (
    <section id="help" ref={box} className="panel paper th">
      <h2>どこで、こまった？</h2>
      <div ref={faq}>
        <h3 className="th-h">みんなの質問</h3>
        <Notes theme="tip" bare title={null} onPosted={() => step("question")} />
      </div>
      <AskPrivate screen={screen} error={error} />
    </section>
  );
}

/**
 * 画面に入ったら1回だけ呼ぶ。**開いただけ・置いただけでは数えない**（下にあって
 * 誰も送っていかない欄を「見た」にしない）。
 * @param ref 見る要素
 * @param once 入ったときに呼ぶもの
 */
function useSeen(ref: RefObject<Element | null>, once: () => void) {
  const fn = useRef(once);
  useEffect(() => {
    fn.current = once;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      fn.current();
      return;
    }
    const io = new IntersectionObserver((rows) => {
      if (rows.some((r) => r.isIntersecting)) {
        fn.current();
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
}
