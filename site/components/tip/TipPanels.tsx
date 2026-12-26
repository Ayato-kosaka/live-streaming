"use client";

import { useEffect, useRef } from "react";
import { readySignIn, useAuth } from "@/lib/auth";
import { ChannelFix, SignInHowGo, SignInNote } from "@/components/live/SignIn";
import Phrase from "@/components/ui/Phrase";
import { TIP_NAME } from "@/content/tip";
import { useTipLimits } from "./api";
import TipFrame from "./TipFrame";
import { mark } from "./mark";

/**
 * 応援所の、入力のほかの1枚ずつ。どれも紙1枚（`.panel.paper`）で、見出しは紙に貼った札。
 *
 * 画面に書くのは**その人がこれから何をするか／何が起きるか**だけ（`docs/island-standards.md` §6）。
 * 決済の仕組み・口・置き場の名前は出さない。
 */

/** 取りに行っている最中。入力の紙と同じ背を先に取る（出たときに下が跳ねない） */
export function TipWaiting() {
  return (
    <section className="panel paper tip-paper" aria-busy="true">
      <div className="wait tip-wait" aria-hidden>
        <span />
        <span />
        <span />
      </div>
    </section>
  );
}

/** 開いた直後（入っているか分からない）。道のりの枠ごと先に置く（出たときに上が跳ねない） */
export function TipLoading() {
  return (
    <TipFrame at="enter" waiting>
      <TipWaiting />
    </TipFrame>
  );
}

/**
 * ログインのボタン。**押されたらその場でポップアップを開く**ために、画面に出た時点で一式を取っておく
 * （`components/live/SignIn.tsx` と同じ。押してから取りに行くと iPhone が塞ぐ）。
 */
function GoSignIn({ label }: { label: string }) {
  const { signIn, busy, error } = useAuth();
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (go.current) void readySignIn().catch(() => {});
  }, []);
  useEffect(() => {
    if (error) mark("login_fail");
  }, [error]);
  return (
    <>
      <SignInNote />
      <button
        ref={go}
        className="signin-go tip-signin"
        data-to="signin"
        onClick={() => {
          mark("login_start");
          void signIn();
        }}
        disabled={busy}
      >
        {busy ? "つないでいます…" : label}
      </button>
      {error && (
        <p className="err tip-err" role="alert">
          {error}
        </p>
      )}
      <SignInHowGo />
    </>
  );
}

/**
 * ① 入っていない。**入る理由と、次に押すところ**を案内鳥が言う（あやと 2026-11-28:「ログインが要る所では、
 * ログインする理由と次の操作を言う」）。下に、入らなくても見られる応援所のあらまし。
 */
export function TipSignIn() {
  const { error } = useAuth();
  const [lim] = useTipLimits();
  return (
    <TipFrame
      at="signin"
      err={error ? "login_failed" : undefined}
      about={lim}
      guide={
        error ? (
          <p>
            <Phrase
              parts={[
                "ログインが、",
                "まだ終わっていません。",
                "もう一度「YouTubeでログイン」を",
                "押してください。",
                "うまくいかないときは",
                "「困ったときはこちら」を",
                "見てください。",
              ]}
            />
          </p>
        ) : (
          <>
            <p>
              <Phrase parts={["お越しいただき", "ありがとうございます！"]} />
            </p>
            <p>
              <Phrase
                parts={[
                  `${TIP_NAME}を届けるには、`,
                  "はじめに YouTube の",
                  "アカウントで",
                  "ログインしてください。",
                  "アラートに、",
                  "あなたのチャンネルの名前を",
                  "出すためです。",
                ]}
              />
            </p>
            <p>
              <Phrase parts={["下の「YouTubeでログイン」を", "押してください。"]} />
            </p>
          </>
        )
      }
    >
      <section className="panel paper tip-paper">
        <h2>YouTube で入ろう</h2>
        <GoSignIn label="YouTubeでログイン" />
      </section>
    </TipFrame>
  );
}

/**
 * ② 入っているが、チャンネルが結ばれていない（口の 403 もここ）。
 *
 * **文とボタンは、結べなかった理由ごとに分ける**（`components/live/SignIn.tsx` の `ChannelFix`。#1469）。
 * 前はどの理由でも「見つからなかった」1枚で、ボタンは同じ要求を出し直すだけだった。
 * 同意画面で YouTube のチェックを外した人は、何度押しても同じところへ戻っていた。
 */
export function TipNoChannel({ name }: { name: string }) {
  return (
    <section className="panel paper tip-paper">
      <ChannelFix name={name} />
    </section>
  );
}

/* ⑤ 払い終わって戻ってきた紙は `TipBack.tsx`（口に聞いた答えで出す。#1469） */

/** ⑥ 受け取れない（口が 503・投げ銭の幅がまだ口から出ていない） */
export function TipClosed() {
  return (
    <section className="panel paper tip-paper tip-closed">
      <h2>いまはお休み</h2>
      <img className="tip-closed-art" src="/tip/pipo-sit.webp" alt="" width={116} height={147} />
      <div className="blank is-off">
        <b>
          <Phrase parts={["いまは、", `${TIP_NAME}の受け付けを`, "お休みしています"]} />
        </b>
        <p>少しあとで、もう一度開いてください。</p>
      </div>
    </section>
  );
}
