import type { Metadata } from "next";
import { share } from "@/lib/share";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import LevelBench from "@/components/game/v4/LevelBench";
import PausedGate from "@/components/game/PausedGate";

export const metadata: Metadata = share({
  key: "home",
  title: "島のくらし Ver.4 の確かめ台",
  description: "島のくらし Ver.4 の島民レベル・趣味の解放・導入クエスト・デイリー・基本採集とスタミナを、運営とテスターが確かめる面。",
  /* 確かめの面。索引に載せず、どこからもリンクしない（`app/sitemap.ts` にも入れていない。`lib/pages.ts` で listed: false） */
  robots: { index: false, follow: false },
  path: "/me/game-v4",
});

/**
 * **島のくらし Ver.4 の確かめ台。**（#1763・#1764）本物の口（`/island-api/game/v4/*`）から島民レベル・解放・
 * 導入クエスト・デイリー・基本採集とスタミナを読み、切り替えの前は試しの書類（`gameTrial`）で動かす。運営とテスターだけが使える
 * （ほかの人には口が断る）。部品は `components/game/v4/LevelBench.tsx`。
 */
export default function GameV4Page() {
  return (
    <PageShell crumbs={[{ label: "島のくらし Ver.4 の確かめ台" }]}>
      <PageHead icon="hut-home" title="島のくらし Ver.4 の確かめ台" lead="島民レベル・趣味の解放・導入クエスト・デイリー・基本採集とスタミナが、決まりどおりに進むかを見る台です。" />
      {/* 島のくらしを止めているあいだは、本番では告知だけ（`GAME_PAUSED`。手元の配りだけ開く） */}
      <PausedGate>
        <LevelBench />
      </PausedGate>
    </PageShell>
  );
}
