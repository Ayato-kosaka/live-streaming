import type { Metadata } from "next";
import { share } from "@/lib/share";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import RulesGate from "@/components/me/GameRulesGate";
import { PLAY_NAME } from "@/content/play";
import { hrefOf } from "@/content/kinds";
import "../me.css";

export const metadata: Metadata = share({
  key: "home",
  title: "島のくらしの決まり",
  description: "島のくらしの確率・値段・時間・一覧を、遊ぶ人が出会う順の章に分けた表で見る面。",
  /* 管理者しか中身の出ない面。索引に載せない（`app/sitemap.ts` にも入れていない。`lib/pages.ts` で listed: false） */
  robots: { index: false, follow: false },
  path: "/me/game-rules",
});

/**
 * **島のくらしの決まり（管理者だけ）。** いま公開しているゲームの確率・値段・時間・一覧を、早見表と章ごとの表で見る
 * （V-X04-1。決定の記録 0062・0132）。数は写しから組むので、ゲームの数が変われば表も変わる。
 *
 * 入口は遊び方の面（`/play`）の下のタイルだけで、そこもオーナーでログインしているときにしか出ない。戻り道も `/play` へ返す。
 * 焼いた HTML には器と見出しだけが在り、表は**オーナーと分かってから**降ろす（ほかの人には表の束を配らない）。
 */
export default function GameRulesPage() {
  return (
    <PageShell crumbs={[{ label: PLAY_NAME, href: hrefOf("/play") }, { label: "島のくらしの決まり" }]}>
      <PageHead icon="hut-home" title="島のくらしの決まり" />
      <RulesGate />
    </PageShell>
  );
}
