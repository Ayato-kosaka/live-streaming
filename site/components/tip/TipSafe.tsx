"use client";

import Link from "next/link";

/* ---------------------------------------------------------------- 安心の案内 */

/**
 * 安心の短い案内（#1480。決定の記録 0050 で書き直し）。**事実と違う言い切り（「一切取得しない」など）をしない。**
 * 何を受け取り何に使うかの詳しいところは `/privacy`、売り手と取り消しの決まりは `/tokushoho` が持つ。
 *
 * 「あやと島に残るもの」は、台帳を書く1本（`functions/src/tip.ts` の `recordPaid`。`islandSiteTips` に書く欄）と
 * ログインで残す欄（`islandUsers` の channelId・handle・name・photo）に合わせてある。メールアドレスは
 * どちらにも書かない（Stripe の知らせには入ってくるが、読まない。ID トークンの `email` も `idToken.ts` が捨てる）。
 * 欄を足したら、ここと `/privacy` の `TIP_STORED` を同じに直す。
 */
export default function TipSafe() {
  return (
    <section className="tip-safe" aria-labelledby="tip-safe-h">
      <h2 id="tip-safe-h">カード番号やパスワードは、あやと島に届きません</h2>
      <ul>
        <li>お支払いは Stripe（世界中のお店が使う決済の会社）の画面で。カード番号は Stripe に入れます。</li>
        <li>ログインは Google の画面で。パスワードは Google に入れます。</li>
        <li>
          あやと島に残るのは、YouTube のチャンネル（ID・名前・アイコン）と、届けた額・メッセージ・選んだ演出・キャラクターの希望・お支払いの番号です。Stripe
          の画面で入れるメールアドレスは残しません。
        </li>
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
