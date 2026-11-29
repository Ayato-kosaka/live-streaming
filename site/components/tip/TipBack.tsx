"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { Gull } from "@/components/island/Guide";
import Phrase from "@/components/ui/Phrase";
import { TIP_NAME } from "@/content/tip";
import { askTipStatus, followTip, settled, sleep, type BackView } from "./back";
import { keepDraft } from "./api";

/**
 * 紙ごとの字。**この4つ（と、払われていなかったときの1つ）だけを、この紙で言う**（#1469 の決め）。
 * 呼び名は `content/tip.ts` から引く（替えるのは1行）。折ってよいのは塊のあいだだけ（`components/ui/Phrase.tsx`）
 */
export const SAY: Record<BackView, string[]> = {
  checking: ["お支払いを", "確認しています。"],
  processing: [`${TIP_NAME}を`, "お届けしています！"],
  recorded: [`${TIP_NAME}が`, "届きました！", "応援ありがとうございます。"],
  unknown: ["お届け状況を", "確認できていません。", "もう一度お支払いせず、", "確認ボタンを", "押してください。"],
  notpaid: ["お支払いは、", "完了していません。"],
};

/**
 * 戻ってきた紙の見た目だけ（決めるのは `TipBack`）。**どの紙も同じ背**: カモメの吹き出しと、下の押しどころの段。
 * 字が替わっても下が跳ねないように、押しどころの段は押しどころが無い紙でも同じ背を取る（`tip.css`）。
 */
export function TipBackView({
  view,
  asking = false,
  onAsk,
}: {
  view: BackView;
  /** 確認ボタンを押して、答えを待っているあいだ */
  asking?: boolean;
  onAsk?: () => void;
}) {
  const wait = view === "checking" || view === "processing";
  return (
    <section className="panel paper tip-paper tip-done" aria-busy={wait || asking ? "true" : undefined} data-view={view}>
      <div className="gsay tip-say">
        <span className="gsay-bird">
          <Gull size={56} />
        </span>
        <p className="gsay-bubble" role="status" aria-live="polite">
          <Phrase parts={SAY[view]} />
        </p>
      </div>
      <div className="tip-done-go">
        {wait ? (
          /* 答えを待つあいだは、押しどころの形の薄い板（`docs/island-design.md` 4章「読み込み中」）。
             答えが来ても下が跳ねない */
          <div className="wait tip-go-wait" aria-hidden>
            <span />
            <span />
          </div>
        ) : (
          <>
            {view === "recorded" && (
              /* 打ちかけは、届いたと答えが来たときに捨ててある（次は空の紙から） */
              <Link prefetch={false} href="/tip" className="blank-go">
                もう一回届ける
              </Link>
            )}
            {view === "unknown" && (
              <button type="button" className="blank-go tip-ask" onClick={onAsk} disabled={asking}>
                {asking ? "確認しています…" : "確認する"}
              </button>
            )}
            {view === "notpaid" && (
              /* 打ちかけは残っている。入力の紙で、そのまま払い直せる */
              <Link prefetch={false} href="/tip" replace className="blank-go">
                入力にもどる
              </Link>
            )}
            <Link prefetch={false} href="/" className="tip-back">
              島へもどる
            </Link>
          </>
        )}
      </div>
    </section>
  );
}

/**
 * 紙が決まったときに、打ちかけをどうするか。**捨てるのは、届いたと口が答えたときだけ。**
 * お届けの途中・払われていない・確かめられないでは残す（払い直すときに打ち直させない）
 */
export function landed(v: BackView) {
  if (v === "recorded") keepDraft(null);
}

/**
 * 支払いの画面から戻ってきた（`?session=…`）。**口が「記録に入った」と答えるまで、届いたと言わない**
 * （決定の記録 0023。`back.ts`）。
 *
 * - 戻ってすぐ聞き、決まらなければ間をあけて約1分まで聞き直す
 * - 決まらなければ「確かめられない」と確認ボタン。押すと1回聞き、答えが来るまで押せない
 * - 届いたら、打ちかけを捨てる（ここだけ）。払われていなければ、打ちかけを残したまま入力へ戻す
 */
export default function TipBack({ session }: { session: string }) {
  const { token } = useAuth();
  const [view, setView] = useState<BackView>("checking");
  const [asking, setAsking] = useState(false);
  /** いまの聞き直しの回。面を離れた・確認ボタンで新しい回を始めたら、前の回は紙を替えない */
  const round = useRef(0);

  const show = useCallback((v: BackView) => {
    landed(v);
    setView(v);
  }, []);

  /* 合言葉の取り出し口は、ログインの状態が動くたびに作り直される。作り直しで聞き直しの回を
     最初からやり直さないように、いちばん新しいものを持っておいて、聞くときに引く */
  const tokenNow = useRef(token);
  tokenNow.current = token;
  const ask = useCallback(
    async () => askTipStatus(session, await tokenNow.current().catch(() => null)),
    [session],
  );

  const follow = useCallback(() => {
    const me = ++round.current;
    void followTip(ask, show, sleep, () => round.current === me);
  }, [ask, show]);

  useEffect(() => {
    follow();
    return () => {
      round.current += 1;
    };
  }, [follow]);

  /* 確認ボタン。**1回だけ聞く。** 答えが来るまで押せない（`asking` は描き直したあとに効くので、
     同じ瞬間の2回目は `busy` で止める）。お届けの途中なら、また聞き直しを続ける */
  const busy = useRef(false);
  const again = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setAsking(true);
    const me = ++round.current;
    const a = await ask();
    busy.current = false;
    setAsking(false);
    if (round.current !== me) return;
    const end = settled(a);
    if (end) return show(end);
    if (a === "processing") {
      show("processing");
      follow();
    }
    /* 答えが無い → 「確かめられない」のまま、また押せる */
  }, [ask, show, follow]);

  return <TipBackView view={view} asking={asking} onAsk={() => void again()} />;
}
