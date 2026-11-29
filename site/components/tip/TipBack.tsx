"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import Phrase from "@/components/ui/Phrase";
import { TIP_NAME } from "@/content/tip";
import { askTipStatus, followTip, settled, sleep, type BackView } from "./back";
import { keepDraft } from "./api";
import TipFrame from "./TipFrame";
import { mark } from "./mark";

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
 * 戻ってきた紙の見た目だけ（決めるのは `TipBack`）。**どの紙も同じ背**: 配送の絵・字・下の押しどころの段。
 * 字が替わっても下が跳ねないように、押しどころの段は押しどころが無い紙でも同じ背を取る（`tip.css`）。
 *
 * **絵は字のあとを追うだけ。** 届いたかは口の答え（`view`）で決まっていて、絵の動きの終わりで何かを決めることはない
 * （あやと #1469「単なるアニメーションの終了をもって、決済完了やお届け完了と判定しないでください」）。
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
      <h2>お届けのようす</h2>
      <TipTrip view={view} />
      <p className="tip-done-say" role="status" aria-live="polite">
        <Phrase parts={SAY[view]} />
      </p>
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

/** 配送の絵に使う絵。戻ってきた紙が出たら、まだ出ていない場面の絵も先に取っておく（場面が替わったときに抜けない） */
const TRIP_ART = [
  "bird-receive",
  "bird-pack",
  "bird-fly",
  "bird-deliver",
  "pipo-sit",
  "pipo-hug",
  "pipo-cheer",
  "parcel",
] as const;
const art = (n: (typeof TRIP_ART)[number]) => `/tip/${n}.webp`;

/**
 * 配送の絵。**受け取る → 荷物に詰める → 抱えて飛ぶ → ピポに届く → ピポが喜ぶ**を、口の答えごとの場面で見せる。
 *
 * | 紙 | 場面 |
 * | --- | --- |
 * | 確認しています | 案内鳥が受け付けで待つ（ゆっくり揺れる） |
 * | お届けしています | 荷物に詰めて、抱えて飛ぶ（飛んでいるあいだ、ゆっくり揺れる） |
 * | 届きました | ピポの前に降りて渡す → ピポが抱える → 喜ぶ。荷物はピポの横に置かれ、鳥は手ぶらで立つ（約1.5秒で止まる） |
 * | 確かめられない | 荷物を置いたまま待つ（動かない） |
 * | 完了していません | 案内鳥だけ（荷物は無い。動かない） |
 *
 * 動きは CSS だけで、**止まったときの形が最後の場面**になるように書いてある（`tip.css` の `.tip-trip`）。
 * 動きを減らす設定では動かさず、最後の場面だけを出す。絵は読み上げない（字が同じことを言う）。
 */
function TipTrip({ view }: { view: BackView }) {
  useEffect(() => {
    const t = setTimeout(() => {
      for (const n of TRIP_ART) {
        const i = new Image();
        i.src = art(n);
      }
    }, 400);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="tip-trip" data-view={view} aria-hidden>
      <span className="tt-ground" />
      {view === "checking" && (
        <>
          <img className="tt-bird tt-receive tt-bob" src={art("bird-receive")} alt="" width={278} height={284} />
          <img className="tt-pipo tt-sit" src={art("pipo-sit")} alt="" width={193} height={245} />
        </>
      )}
      {view === "processing" && (
        <>
          <img className="tt-bird tt-pack" src={art("bird-pack")} alt="" width={321} height={287} />
          <img className="tt-bird tt-fly" src={art("bird-fly")} alt="" width={331} height={268} />
          <img className="tt-pipo tt-sit" src={art("pipo-sit")} alt="" width={193} height={245} />
        </>
      )}
      {view === "recorded" && (
        <>
          <img className="tt-bird tt-fly-in" src={art("bird-fly")} alt="" width={331} height={268} />
          <img className="tt-bird tt-deliver" src={art("bird-deliver")} alt="" width={299} height={286} />
          <img className="tt-bird tt-done-bird" src={art("bird-receive")} alt="" width={278} height={284} />
          <img className="tt-parcel tt-done-parcel" src={art("parcel")} alt="" width={241} height={270} />
          <img className="tt-pipo tt-sit tt-sit-out" src={art("pipo-sit")} alt="" width={193} height={245} />
          <img className="tt-pipo tt-hug" src={art("pipo-hug")} alt="" width={206} height={265} />
          <img className="tt-pipo tt-cheer" src={art("pipo-cheer")} alt="" width={169} height={270} />
        </>
      )}
      {view === "unknown" && (
        <>
          <img className="tt-bird tt-receive" src={art("bird-receive")} alt="" width={278} height={284} />
          <img className="tt-parcel" src={art("parcel")} alt="" width={241} height={270} />
          <img className="tt-pipo tt-sit" src={art("pipo-sit")} alt="" width={193} height={245} />
        </>
      )}
      {view === "notpaid" && (
        <>
          <img className="tt-bird tt-receive" src={art("bird-receive")} alt="" width={278} height={284} />
          <img className="tt-pipo tt-sit" src={art("pipo-sit")} alt="" width={193} height={245} />
        </>
      )}
    </div>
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
    if (v === "processing" || v === "recorded") mark("paid");
    if (v === "recorded") mark("saved");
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

  return (
    <TipFrame at="back" view={view} err={view === "unknown" || view === "notpaid" ? `back_${view}` : undefined}>
      <TipBackView view={view} asking={asking} onAsk={() => void again()} />
    </TipFrame>
  );
}
