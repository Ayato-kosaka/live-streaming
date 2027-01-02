import type { Metadata } from "next";
import { share } from "@/lib/share";
import { ymd } from "@/lib/seoText";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import { crumbsOf } from "@/lib/pages";
import Notes from "@/components/live/Notes";
import { UPDATES, dayOf } from "@/content/updates";
import "./updates.css";

export const metadata: Metadata = share({
  key: "updates",
  title: "島をなおしたところ — あやと島の更新の記録",
  description:
    `あやと島のどこが、いつ変わったか。新しい面や直したところを、日付つきで並べています。こうしてほしいところも、ここから。いちばん新しい記録は${ymd(UPDATES[0].on)}、ぜんぶで${UPDATES.length}件。`,
  path: "/updates",
});

/**
 * 島をなおしたところ。
 *
 * あやとの言葉（2026-10-13）:
 *
 * > あやと島案内鳥からのアップデートをお知らせするページ欲しい。
 * > （気にしてる人少ないのでさりげなく。）
 *
 * ## さりげなく、とは
 *
 * **島の上には建てない。表紙には、いちばん下の章「見にいく」の終わりに1行だけ**（`app/page.tsx` の `.hupd`）。
 * あやとの言葉（2026-12-11）:
 *
 * > 島をなおしたところにゲームの件書けてない。…トップページの見に行くの下にも導線欲しい。
 *
 * 前は「表紙に帯を立てない」として、入口を「島のなか ぜんぶ」の棚に1行と、掲示板の
 * 「あやと島へ」の札（`content/themes.ts`）だけにしていた。探しに来た人しか着かず、
 * 書き忘れても誰も気づかなかった（`docs/island-misses.md` #373）。
 * 帯・絵・一言は付けない。押せる1行と、いちばん新しい日付だけ。
 *
 * 面の中も、厚みのある板を積まない。**日付と1行が並ぶだけ**にする。
 * 押せるものを1つも混ぜないので、行に厚みも付けない
 * （`docs/island-design.md` 3-3。押せないものは完全に平ら）。
 *
 * ## 読んだ流れで、そのまま書ける
 *
 * 「こんな変化が出た」を読んだすぐ下に、付箋の欄を置く。
 * **宛先は増やしていない**——島への要望を受ける先は「あやと島へ」が
 * もう持っていて、似た宛先が2つあると、どちらに書けばいいか読む人が迷う
 * （`docs/island-standards.md` 8章）。
 *
 * ## 中身は焼き込み
 *
 * `output: "export"` なので、この面に出るのは**焼いた時点の表**
 * （`content/updates.ts`）。足し忘れた PR は `python/updates_gate.py` が出す前に止める。
 */
export default function UpdatesPage() {
  return (
    <PageShell crumbs={crumbsOf("/updates")}>
      <PageHead
        icon="mailbox"
        title="島をなおしたところ"
        lead="すこしずつ、島をなおしています。こうしてほしいところは、下の付箋へ。"
      />

      <section className="panel paper">
        <ol className="upd">
          {UPDATES.map((u, i) => [
            /* 日付と字だけが何十行も続くので、月の変わり目に札を1枚はさむ */
            u.on.slice(0, 7) !== UPDATES[i - 1]?.on.slice(0, 7) && (
              <li className="upd-m" key={u.on.slice(0, 7)}>
                <h2>{`${Number(u.on.slice(0, 4))}年${Number(u.on.slice(5, 7))}月`}</h2>
              </li>
            ),
            /* 同じ日に2つ出る日があるので、日付だけでは鍵にならない。
               並びは `content/updates.ts` の順がそのままなので、
               そこでの位置をいっしょに鍵にする */
            <li key={`${u.on}-${i}`}>
              <time className="upd-on" dateTime={u.on}>
                {dayOf(u.on)}
              </time>
              <p className="upd-t">{u.text}</p>
            </li>,
          ])}
        </ol>
      </section>

      {/* **宛先は「あやと島へ」**（`content/themes.ts` の `island`）。
          この面を指しているのもその札なので、掲示板から来ても、ここから
          書いても、入る棚は同じ1つ。 */}
      <Notes theme="island" title="こうしてほしい" />
    </PageShell>
  );
}
