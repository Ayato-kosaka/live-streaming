import { Suspense } from "react";
import type { Metadata } from "next";
import { share } from "@/lib/share";
import { TIP_NAME, TIP_PLACE } from "@/content/tip";
import PageShell from "@/components/ui/PageShell";
import Phrase from "@/components/ui/Phrase";
import TipDesk from "@/components/tip/TipDesk";
import { TipLoading } from "@/components/tip/TipPanels";
import TipUse from "@/components/tip/TipUse";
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
 * 頭は**応援所の主の絵**（案内鳥とピポの配送所。`public/tip/station.webp`。#1478）と題。世界観は字で説明せず、
 * 絵と、道のりに立つピポ・案内鳥の吹き出し・支払いのあとの配送の絵で見せる（`components/tip/TipFrame.tsx`）。
 *
 * 中身はぜんぶ画面が出てから決まる（入っているか・チャンネル・額の幅）ので、
 * 静的に出るのは器と題と、道のりと紙の形だけの板（`TipLoading`）。
 *
 * `?session=…` は支払いの画面から戻ってきた印（届いたかは、その ID で口に聞く。`components/tip/TipBack.tsx`）。
 * `useSearchParams` は書き出した面では画面が出てから読むので、Suspense で包む
 * （包まないと書き出しで落ちる。`app/roulette/page.tsx` と同じ）。
 */
export default function TipPage() {
  return (
    <PageShell crumbs={[{ label: TIP_PLACE }]}>
      <div className="tip-page">
      <div className="tip-hero">
        <img
          className="tip-hero-art"
          src="/tip/station.webp"
          alt=""
          width={803}
          height={464}
          fetchPriority="high"
          decoding="async"
        />
        <div className="tip-hero-say">
          <div className="phead">
            <h1>{TIP_PLACE}</h1>
            <p className="phead-lead">
              <Phrase parts={[`${TIP_NAME}とメッセージを、`, "あやとの配信に届ける。", `1${TIP_NAME}は1円。`]} />
            </p>
          </div>
          {/* 使いみちの札（決定の記録 0050）。目標の名前と使いみちは `/state` から */}
          <TipUse />
        </div>
      </div>
      <Suspense fallback={<TipLoading />}>
        <TipDesk />
      </Suspense>
      </div>
    </PageShell>
  );
}
