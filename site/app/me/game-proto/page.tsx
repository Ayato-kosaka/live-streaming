import type { Metadata } from "next";
import { share } from "@/lib/share";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import ProtoBench from "@/components/game/v4/ProtoBench";
import PausedGate from "@/components/game/PausedGate";

export const metadata: Metadata = share({
  key: "home",
  title: "島のくらし Ver.4 の試作",
  description: "島のくらし Ver.4 のミニゲーム（クッキング・名所写真家・美食家）を触って、手ざわりの数を決める面。",
  /* 試作の面。索引に載せず、どこからもリンクしない（`app/sitemap.ts` にも入れていない。`lib/pages.ts` で listed: false） */
  robots: { index: false, follow: false },
  path: "/me/game-proto",
});

/**
 * **島のくらし Ver.4 の試作（ミニゲーム3つ）。** 数値の仕様（`docs/island-game-v4-balance.md`）の「試作で確定」の値を、
 * 触って決めるための面。部品は `components/game/v4/`（本実装でそのまま使う）で、この面は操作盤と記録を足した台。
 * 遊んでいる島（表紙）とは別で、島の持ち物・サーバーには触らない（記録はこの端末のブラウザにだけ残る）。
 */
export default function GameProtoPage() {
  return (
    <PageShell crumbs={[{ label: "島のくらし Ver.4 の試作" }]}>
      <PageHead icon="hut-home" title="島のくらし Ver.4 の試作" lead="ミニゲームを遊んで、ちょうどいい手ざわりの値を探す台です。" />
      {/* 島のくらしを止めているあいだは、本番では告知だけ（`GAME_PAUSED`。手元の配りだけ開く） */}
      <PausedGate>
        <ProtoBench />
      </PausedGate>
    </PageShell>
  );
}
