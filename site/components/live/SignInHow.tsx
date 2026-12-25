"use client";

/**
 * **ログインの手順を絵で1枚ずつ見せる札**（「うまくいかない人はこちら」を押すと開く。`SignIn.tsx` の `SignInHowGo`。決定の記録 0139）。
 *
 * - ログインの前と後は、島の画面（ボタンの本物の見た目・降りた直後の図）を見せる
 * - **Google の画面は写さない・似せた絵も描かない**（本物と見分けのつかない絵は、偽の画面にだまされる練習になる）。
 *   選ぶもの・入れるチェックだけを、島の絵で言う
 * - 押すまで読まない（`SignInHowGo` が読みに行く）。札の置き場・戻る・外を押せなくするは `GotCard4`
 */

import { useState } from "react";
import { GotCard4 } from "@/components/game/v4/ui/gotcard4";
import Phrase from "@/components/ui/Phrase";
import "./signinhow.css";

const STEPS: readonly { say: string[]; pic: "press" | "who" | "check" | "in" }[] = [
  { say: ["「YouTubeでログイン」", "を押す"], pic: "press" },
  { say: ["Google の画面で、", "いつもコメントしている", "アカウントを選ぶ"], pic: "who" },
  { say: ["つぎの画面で、", "「YouTube」に", "チェックを入れて進む"], pic: "check" },
  { say: ["島に戻ったら、", "できあがり"], pic: "in" },
];

function Pic({ k }: { k: (typeof STEPS)[number]["pic"] }) {
  if (k === "press")
    return (
      <>
        <span className="sh-btn">YouTubeでログイン</span>
        <svg className="sh-hand" viewBox="0 0 48 56" width="60" height="70">
          <path
            d="M17 5c3 0 5 2 5 5v14l12 3c4 1 6 4 6 8l-1 8c-1 6-5 9-11 9h-5c-4 0-7-2-9-5L5 35c-2-3 1-7 5-5l2 2V10c0-3 2-5 5-5z"
            fill="#fffdf6"
            stroke="#5b3f15"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </svg>
      </>
    );
  if (k === "who")
    return (
      <>
        <img src="/tip/pipo-sit.webp" alt="" width={120} height={120} />
        <span className="sh-says">
          こんばんは！
          <i>いつもの名前</i>
        </span>
      </>
    );
  if (k === "check")
    return (
      <>
        {/* 空の四角に、チェックが入る（入れるまでが、この1枚でする操作） */}
        <svg className="sh-check" viewBox="0 0 64 64" width="104" height="104">
          <rect x="6" y="6" width="52" height="52" rx="12" fill="#fffdf6" stroke="#3f5200" strokeWidth="5" />
          <path d="M18 33l10 10 19-22" fill="none" stroke="#3f8f3a" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
        </svg>
        <b className="sh-yt">YouTube</b>
      </>
    );
  return <img className="sh-shot" src="/play/fig/start.webp" alt="" />;
}

export default function SignInHow({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const last = i === STEPS.length - 1;
  return (
    <GotCard4 label="ログインのしかた" onClose={onClose} className="is-how" got="signin-how">
      <div className="sh">
        <h3 className="sh-h">ログインのしかた</h3>
        <figure className="sh-fig" data-step={i + 1}>
          <div className="sh-pic" data-pic={STEPS[i].pic} aria-hidden="true">
            <Pic k={STEPS[i].pic} />
          </div>
          <figcaption aria-live="polite">
            <b className="sh-n">{i + 1}</b>
            <Phrase parts={STEPS[i].say} />
          </figcaption>
        </figure>
        <p className="sh-app">
          <Phrase parts={["LINE などの", "アプリの中で開いた人は、", "Safari か Chrome で", "開きなおしてね。"]} />
        </p>
        <div className="sh-row">
          <button type="button" className="u4-btn is-sub" onClick={() => (i ? setI(i - 1) : onClose())}>
            {i ? "前へ" : "閉じる"}
          </button>
          <button type="button" className="u4-btn" onClick={() => (last ? onClose() : setI(i + 1))}>
            {last ? "わかった" : "次へ"}
          </button>
        </div>
      </div>
    </GotCard4>
  );
}
