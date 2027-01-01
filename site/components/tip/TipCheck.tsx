"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Icon from "@/components/ui/IconCore";
import Phrase from "@/components/ui/Phrase";
import { TIP_OTHER_WAY, TIP_PAY_WAYS, tipCount, tipYen } from "@/content/tip";

/**
 * ④ 払う前の、いちばん最後の1枚（特定商取引法 12条の6 の「最終確認」）。
 *
 * ここで言うのは、**払う額・届くもの（提供するサービスの中身）・メッセージ・払いかた・取り消しの条件**と、
 * 押したら何が起きるか。「払う」を押すまでは何も払われない。押したら支払いの画面へ移る。
 * サービスの中身と取り消しの条件は、特商法の表記（`app/tokushoho/page.tsx` の「サービスの内容」「返品・キャンセル」）と
 * 同じことを短く言う。くわしくはそちらへつなぐ。
 *
 * 届けるのは呼び名（`content/tip.ts`）の数で、**払う額は円で言う**（数は円そのもの。法が求めるのは支払う金額の表示）。
 * 「払う」のボタンも円で言う。
 *
 * **開いたら、紙の頭（道のりのピポが「確認」に立っているところ）を画面のいちばん上に出し、題に入る**（決定の記録 0050）。
 * 「内容を確認する」は入力の紙の下の帯にあるので、そのままだと最終確認の紙の途中から見えてしまう。
 * 上に貼り付く看板の背は `tip.css` の `.tip-top` の `scroll-margin-top` が持つ。
 *
 * いちばん下に、**ほかの払いかた**（Doneru）へのリンクを小さく1つ置く（決定の記録 0164。字は `content/tip.ts` の `TIP_OTHER_WAY`）。
 * 「払う」のボタンが主のまま、指が先に行かないよう字だけにする。伝票の「払いかた」には入れない（島の払いかたではない）。
 */
export default function TipCheck({
  yen,
  message,
  effect,
  wish,
  who,
  sending,
  fail,
  canPay,
  onPay,
  onBack,
  signInAgain,
}: {
  yen: number;
  message: string;
  /** 配信に出る演出の名前（入力の紙で選んだもの）。「なし」を選んだ・選べるものが無い額では `null` で、「なし」と出す */
  effect?: string | null;
  /** キャラクターの希望（書いたときだけ行を出す。配信には出ない） */
  wish?: string | null;
  /** 島での名前（アラートに出る名前。入力の紙の「◯◯ として届ける」と同じ字） */
  who?: string;
  sending: boolean;
  /** 口に断られたときの1行（折ってよい塊ごと） */
  fail?: string[] | null;
  /** 今日はもう作れない、のように押しても通らないときは false */
  canPay: boolean;
  onPay: () => void;
  onBack: () => void;
  /** 入りなおしてからでないと通らないときの押しどころ */
  signInAgain?: React.ReactNode;
}) {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const top = document.querySelector<HTMLElement>(".tip-top");
    (top ?? head.current)?.scrollIntoView({ block: "start" });
    head.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section className="panel paper tip-paper tip-check">
      <h2 ref={head} tabIndex={-1}>
        これで届ける？
      </h2>
      <img className="tip-slip-art" src="/tip/parcel-s.webp" alt="" width={134} height={150} />
      <dl className="tip-slip">
        <div className="tip-slip-count">
          <dt>届ける</dt>
          <dd>{tipCount(yen)}</dd>
        </div>
        <div className="tip-slip-yen">
          <dt>払う額</dt>
          <dd>{tipYen(yen)}</dd>
        </div>
        {who ? (
          <div className="tip-slip-who">
            <dt>名前</dt>
            <dd>
              {who}
              <Phrase className="tip-none" parts={["（アラートに", "出る名前）"]} />
            </dd>
          </div>
        ) : null}
        <div className="tip-slip-what">
          <dt>届くもの</dt>
          <dd>
            <Phrase
              parts={[
                "名前と数と",
                "メッセージが、",
                "あやとの YouTube の",
                "配信の画面の",
                "アラートと、",
                "配信のチャットに",
                "出ます。",
                "配信していないときは",
                "出ません。",
                "物の発送は",
                "ありません。",
              ]}
            />
          </dd>
        </div>
        <div className="tip-slip-msg">
          <dt>メッセージ</dt>
          <dd>{message.trim() ? message : <Phrase className="tip-none" parts={["なし", "（名前と数だけ出る）"]} />}</dd>
        </div>
        <div className="tip-slip-fx">
          <dt>演出</dt>
          <dd>{effect ? effect : <span className="tip-none">なし</span>}</dd>
        </div>
        {wish?.trim() ? (
          <div className="tip-slip-wish">
            <dt>キャラクターの希望（配信には出ません）</dt>
            <dd>{wish}</dd>
          </div>
        ) : null}
        <div className="tip-slip-how">
          <dt>払いかた</dt>
          <dd>
            <Phrase parts={[...TIP_PAY_WAYS.map((w, i) => (i < TIP_PAY_WAYS.length - 1 ? `${w}・` : w)), "（Stripe の画面で）"]} />
          </dd>
        </div>
        <div className="tip-slip-no">
          <dt>取り消し</dt>
          <dd>
            <Phrase parts={["払ったあとは、", "取り消せない"]} />
            <small className="tip-slip-but">
              <Phrase parts={["二重に払われたときや、", "島の不具合のときは、", "確かめて返金します。"]} />
            </small>
          </dd>
        </div>
      </dl>
      <p className="tip-slip-more">
        <Link prefetch={false} href="/tokushoho">
          特定商取引法に基づく表記
        </Link>
      </p>

      {fail?.length ? (
        <p className="err tip-err" role="alert">
          <Phrase parts={fail} />
        </p>
      ) : null}
      {signInAgain}
      <button type="button" className="bbtn tip-go" disabled={sending || !canPay} onClick={onPay}>
        {sending ? "つないでいます…" : `${tipYen(yen)}を払う`}
      </button>
      <p className="tip-next">
        <Phrase parts={["押すと、", "Stripe の支払いの画面に移ります。", "払うのは、その画面です。"]} />
      </p>
      <button type="button" className="tip-back" onClick={onBack} disabled={sending}>
        なおす
      </button>
      <p className="tip-other">
        <span className="tip-other-head">{TIP_OTHER_WAY.head}</span>
        <a href={TIP_OTHER_WAY.href} target="_blank" rel="noopener noreferrer">
          {TIP_OTHER_WAY.label}
          <Icon name="external" size={12} />
        </a>
      </p>
    </section>
  );
}
