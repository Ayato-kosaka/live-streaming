import type { Metadata } from "next";
import type { ReactNode } from "react";
import { share } from "@/lib/share";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import { Panel } from "@/components/ui/Bits";
import { OPERATOR, SITE } from "@/content/site";
import { TIP_NAME, TIP_PLACE } from "@/content/tip";
import "./tokushoho.css";

const TITLE = "特定商取引法に基づく表記";

export const metadata: Metadata = share({
  key: "home",
  title: TITLE,
  description: `${SITE.name}の${TIP_PLACE}で届ける${TIP_NAME}（投げ銭）の、販売事業者・価格・支払い・提供の時期・返金について。`,
  /* **検索には出さない**（`lib/pages.ts` でも `listed: false`）。法が求めるのは表示で、Stripe の審査が見るのは
     足もとからのリンク（`components/ui/PageShell.tsx` の `IslandFooter`）。本名を検索で引けるようにする理由は無い */
  robots: { index: false, follow: true },
  path: "/tokushoho",
});

/**
 * 特定商取引法に基づく表記（#1469）。**島の投げ銭（`/tip`）の販売の条件を、1枚の表で言う。**
 *
 * Stripe の手引き（「特定商取引法に基づく表記」ページの作成方法）が求める3つに合わせてある:
 * 題にこの字を入れる・必須の欄を1枚にまとめる・足もとから行ける（島の全部の面の `IslandFooter`）。
 * `/privacy` の1節にしなかった理由は `docs/spec/routes.md` の行と PR #1469 の関所の表。
 *
 * ## 書いてあることは、実装と1対1で合わせる
 *
 * 欄ごとの根拠（直したら、ここも直す）:
 *
 * | 欄 | 根拠 |
 * | --- | --- |
 * | サービスの内容 |`functions/src/tip.ts` の `PRODUCT_NAME`（品名）・`onPaid`（アラートとチャット）。配信していなければ書かない（`functions/src/liveChat.ts` の `not-live`・決定の記録 0019 の3）。あとから出さない（`app/alertbox/connectors/IslandTipConnector.ts` の守り1） |
 * | 価格 | `functions/src/tip.ts` の `TIP_YEN_MIN`・`TIP_YEN_MAX`。額は `unit_amount: yen` の1行だけで、税や手数料の行を足していない。1ちゅ～る＝1円（`content/tip.ts`） |
 * | 支払い方法 | Stripe のダッシュボードの支払い方法の設定（`functions/src/tip.ts` の `tipPaymentConfig`。コードでは絞らない。決定の記録 0025）。**設定で出しているものだけを書く**（カード・Apple Pay・Google Pay。Link は出さない（決定の記録 0050）。コンビニ払いは出さない）。**PayPay は使わないので書かない**（決定の記録 0077） |
 * | 申し込みの条件 | `functions/src/tip.ts` の `handleTip`（ログインしていなければ 401、チャンネルが無ければ 403） |
 * | 返品・キャンセル | 払う前の最終確認の1枚（`components/tip/TipCheck.tsx`「払ったあとは、取り消せない」）と同じ決め。返金のときの扱いは同じ `onChargeTrouble` |
 *
 * 宛先と名前は `content/site.ts` の `OPERATOR` から引く（`/privacy` と同じ1か所）。
 *
 * ## 呼び名の断り
 *
 * 「ちゅ～る」は投げ銭の呼び名（#1469・#1477）。**呼び名が面に出るので、断りの1行を置く**（#1469 の決め）。
 * 面の名前と呼び名は `content/tip.ts` から引く（替えるのは1行）。
 */

/** 開示を請求されたら出す欄の字（消費者庁の Q&A で認められている書きかた）。2つの欄で同じ字にする */
const ON_REQUEST = "請求があった場合には、遅滞なく開示します。";

const ROWS: { label: string; body: ReactNode }[] = [
  { label: "販売事業者", body: OPERATOR.name },
  { label: "運営統括責任者", body: OPERATOR.name },
  { label: "所在地", body: ON_REQUEST },
  { label: "電話番号", body: ON_REQUEST },
  {
    label: "メールアドレス",
    body: <a href={`mailto:${OPERATOR.mail}`}>{OPERATOR.mail}</a>,
  },
  {
    label: "サービスの内容",
    body:
      `${TIP_PLACE}で選んだ${TIP_NAME}（投げ銭）の数とメッセージを、あやとの YouTube の配信の画面のアラートと、配信のチャットに表示します。` +
      "配信していないときに支払われたものは、表示しません。物品の発送はありません。",
  },
  {
    label: "販売価格",
    body: `1${TIP_NAME}は1円です。1回 100${TIP_NAME}（100円）から 99,999,999${TIP_NAME}（99,999,999円）まで。${TIP_PLACE}で選んだ数の額です。`,
  },
  { label: "商品代金以外の必要料金", body: "ありません。インターネットの通信料は、お客様のご負担です。" },
  { label: "支払い方法", body: "クレジットカード・Apple Pay・Google Pay" },
  { label: "支払いの時期", body: "ご注文の確定時（Stripe の画面で支払ったとき）" },
  { label: "提供の時期", body: "支払いを確かめたあと、すぐ。" },
  { label: "申し込みの条件", body: "YouTube のチャンネルで、島にログインした方" },
  {
    label: "返品・キャンセル",
    /* 文を JSX の中で折り返さない。改行が空白1つになって「。 ただし」と字の間があく */
    body:
      "サービスの性質上、支払い後の取り消し・返金はお受けしていません。" +
      "ただし、二重の支払いや、システムの不具合があったときは、上のメールアドレスにご連絡ください。確かめたうえで返金します。",
  },
];

export default function TokushohoPage() {
  return (
    <PageShell crumbs={[{ label: TITLE }]}>
      <div className="tks">
        <PageHead title={TITLE} lead={`${TIP_PLACE}（${TIP_NAME}）について。`} />
        <Panel>
          <dl className="tks-rows">
            {ROWS.map((r) => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd>{r.body}</dd>
              </div>
            ))}
          </dl>
          <p className="tks-note">「{TIP_NAME}」は応援の呼び名です。いなば食品の商品・会社とは関係ありません。</p>
        </Panel>
      </div>
    </PageShell>
  );
}
