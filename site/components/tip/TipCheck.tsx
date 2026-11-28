"use client";

import Phrase from "@/components/ui/Phrase";
import { tipCount, tipYen } from "@/content/tip";

/**
 * ④ 払う前の、いちばん最後の1枚（特定商取引法 12条の6 の「最終確認」）。
 *
 * ここで言うのは、**払う額・何に払うか・払ったあと取り消せないこと**の3つと、押したら何が起きるか。
 * 「払う」を押すまでは何も払われない。押したら支払いの画面へ移る。
 *
 * 届けるのは呼び名（`content/tip.ts`）の数で、**払う額は円で言う**（数は円そのもの。法が求めるのは支払う金額の表示）。
 * 「払う」のボタンも円で言う。
 */
export default function TipCheck({
  yen,
  message,
  sending,
  fail,
  canPay,
  onPay,
  onBack,
  signInAgain,
}: {
  yen: number;
  message: string;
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
  return (
    <section className="panel paper tip-paper">
      <h2>これで届ける？</h2>
      <dl className="tip-slip">
        <div className="tip-slip-count">
          <dt>届ける</dt>
          <dd>{tipCount(yen)}</dd>
        </div>
        <div className="tip-slip-yen">
          <dt>払う額</dt>
          <dd>{tipYen(yen)}</dd>
        </div>
        <div>
          <dt>なにに</dt>
          <dd>
            <Phrase parts={["メッセージを、", "配信のアラートに", "出す"]} />
          </dd>
        </div>
        <div className="tip-slip-msg">
          <dt>メッセージ</dt>
          <dd>{message.trim() ? message : <Phrase className="tip-none" parts={["なし", "（名前と数だけ出る）"]} />}</dd>
        </div>
        <div className="tip-slip-no">
          <dt>取り消し</dt>
          <dd>
            <Phrase parts={["払ったあとは、", "取り消せない"]} />
          </dd>
        </div>
      </dl>

      {fail?.length ? (
        <p className="err">
          <Phrase parts={fail} />
        </p>
      ) : null}
      {signInAgain}
      <button type="button" className="bbtn tip-go" disabled={sending || !canPay} onClick={onPay}>
        {sending ? "つないでいます…" : `${tipYen(yen)}を払う`}
      </button>
      <p className="tip-next">
        <Phrase parts={["押すと、", "支払いの画面に移ります。"]} />
      </p>
      <button type="button" className="tip-back" onClick={onBack} disabled={sending}>
        なおす
      </button>
    </section>
  );
}
