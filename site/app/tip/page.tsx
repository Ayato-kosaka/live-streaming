import { Suspense } from "react";
import type { Metadata } from "next";
import { share } from "@/lib/share";
import { TIP_NAME, TIP_PLACE } from "@/content/tip";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import TipDesk from "@/components/tip/TipDesk";
import { TipWaiting } from "@/components/tip/TipPanels";
import "./tip.css";

export const metadata: Metadata = share({
  key: "home",
  title: TIP_PLACE,
  description: `${TIP_NAME}とメッセージを、あやとの配信のアラートに出す。1${TIP_NAME}は1円。`,
  /* 道具（建物の外）。索引に載せない（R-25。`lib/pages.ts` でも `listed: false`）。
     **公開するまで、島のどこからも繋がない**（#1405 の段1） */
  robots: { index: false, follow: false },
  path: "/tip",
});

/**
 * あやと配信の応援所（島の投げ銭。決定の記録 0017・#1405）。**YouTube のチャンネルを結んだ人が、ちゅ～るをメッセージつきで届ける。**
 *
 * 名前と呼び名は `content/tip.ts` から引く（替えるのは1行）。
 *
 * 中身はぜんぶ画面が出てから決まる（入っているか・チャンネル・額の幅）ので、
 * 静的に出るのは器と見出しと、入力の紙と同じ背の板だけ。
 *
 * `?session=…` は支払いの画面から戻ってきた印（届いたかは、その ID で口に聞く。`components/tip/TipBack.tsx`）。
 * `useSearchParams` は書き出した面では画面が出てから読むので、Suspense で包む
 * （包まないと書き出しで落ちる。`app/roulette/page.tsx` と同じ）。
 */
export default function TipPage() {
  return (
    <PageShell crumbs={[{ label: TIP_PLACE }]}>
      <PageHead icon="mailbox" title={TIP_PLACE} lead={`${TIP_NAME}とメッセージが、配信のアラートに出る。1${TIP_NAME}は1円。`} />
      <Suspense fallback={<TipWaiting />}>
        <TipDesk />
      </Suspense>
    </PageShell>
  );
}
