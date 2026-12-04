"use client";

import Link from "next/link";

/* ---------------------------------------------------------------- 安心の案内 */

/**
 * 安心の短い案内（#1480）。**事実と違う言い切り（「一切取得しない」など）をしない。**
 * 何を受け取り何に使うかの詳しいところは `/privacy`、売り手と取り消しの決まりは `/tokushoho` が持つ。
 */
export default function TipSafe() {
  return (
    <section className="tip-safe" aria-labelledby="tip-safe-h">
      <h2 id="tip-safe-h">パスワードやカードの番号は、どこで入れるの？</h2>
      <ul>
        <li>
          Google のパスワードやクレジットカード番号を、あやと島に入力する必要はありません。ログインは Google、お支払いは Stripe
          の画面で行います。
        </li>
        <li>YouTube のチャンネル情報は、配信にお名前を表示したり、応援の記録を残したりするために使用します。</li>
      </ul>
      <p className="tip-safe-go">
        <Link prefetch={false} href="/privacy">
          プライバシーポリシー
        </Link>
        <Link prefetch={false} href="/tokushoho">
          特定商取引法に基づく表記
        </Link>
      </p>
    </section>
  );
}
