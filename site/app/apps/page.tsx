import { placeById } from "@/components/island/layout";
import type { Metadata } from "next";
import { share } from "@/lib/share";
import Link from "next/link";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import { crumbsOf } from "@/lib/pages";
import { Panel } from "@/components/ui/Bits";
import { APPS, PAST_APPS } from "@/content/apps";
import Icon from "@/components/ui/Icon";
import { AnvilArt, DishArt, HeadphoneArt } from "@/components/atlas/art";

export const metadata: Metadata = share({
  key: "apps",
  /* 題と一文は、検索結果で「何の面か」が分かるように面の中身から足す（#1199 の第2便。水増しはしない） */
  /* 2026-12-08: 題 25字・一文 80字の線（`lib/seoText.ts`）に届くよう、面に在る事実を足した */
  title: "旅先で作っている自作アプリ — なに食べよ・スペリーブほか",
  description:
    "旅先で作っている自作アプリ「なに食べよ」と「なにこれオーディオガイド」、そして日本を出るきっかけになった「スペリーブ」。目標は食べログ超え。設計も文言も、配信でみんなに相談しながら決めてきた。",
  path: "/apps",
});

/**
 * アプリ。**いま動いている2本を見くらべる作業台と、その前に1本。**
 *
 * ## この面から端末の絵を外した理由
 *
 * `docs/island-world.md` 2章の表は、この面の主役を「アプリ2つ」、
 * `/apps/[アプリ]` の主役を「画面の絵」と分けている。
 * どちらの面も端末の絵（`PhoneShot` 393px）を出していて、
 * この面ではそれが縦の 37%（2,137px 中 786px）を取っていた。
 *
 * そのうえ端末の絵は、2本とも同じ作りの当てもの（本物の画面は手元に無い）。
 * **いちばん大きいものが、2本の違いを何も言っていない。**
 * 端末はアプリ1本の面に譲って、ここはアプリそのもの（アイコン）と、
 * 2本を見くらべられる数だけにする。
 *
 * ## ここにしか無いもの
 *
 * **いちばん新しくやったこと。** 節目は `/apps/[アプリ]` に21件と4件あるが、
 * 畳んであるので「いま動いているのはどっちか」がこの面から見えなかった。
 * 2本を並べて最新の1件ずつを出すと、片方が毎月動いていて、
 * 片方が1年止まっていることがその場で分かる。
 */

const fmt = (d: string) => d.replace(/-/g, "/");

export default function AppsPage() {
  return (
    <PageShell crumbs={crumbsOf("/apps")}>
      <PageHead
        mark={<AnvilArt size={74} />}
        title={placeById("apps").label}
        lead="旅をしながらアプリを作っています。目標は食べログ超え。設計も文言も、配信でみんなに相談しながら決めてきました。"
      />

      {/* 広い画面では2本を横に並べる。この面の用事は見くらべることなので、
          縦に積むと、2本目を見るころには1本目が画面から出ている。 */}
      <div className="aworks">
        {APPS.map((a) => {
          // 増えた順。作った順に読むから「増えていった」ことが分かる。
          const grown = [...a.milestones].sort((x, y) => x.date.localeCompare(y.date));
          const latest = grown.filter((m) => m.videoId).pop();
          const videos = a.milestones.filter((m) => m.videoId).length;
          return (
            <Panel key={a.slug} className="awork">
              <h2>{a.name}</h2>

              <div className="awork-id">
                {a.logo ? (
                  <img className="aapp-logo" src={a.logo} alt="" width={72} height={72} />
                ) : (
                  <span className="aapp-logo aapp-logo-art">
                    {a.slug === "nanikore" ? <HeadphoneArt size={52} /> : <DishArt size={52} />}
                  </span>
                )}
                <div>
                  <p className="aapp-line">{a.tagline}</p>
                  {/* 状態は、できることの札と同じ形にしない。
                      前は「運営中」と「気分から絞る」が同じオリーブの札で並んでいて、
                      印が付いているかどうかでしか区別が付かなかった。 */}
                  <span className="awork-state">{a.status}</span>
                </div>
              </div>

              {/* できることは平らな札で。押せないものに厚みは付けない
                  （`docs/ac-reference.md` 7章 5）。1つずつの説明は中のページにある。 */}
              <div className="chips">
                {a.features.map((f) => (
                  <span className="chip" key={f.title}>
                    <Icon name="check" size={13} />
                    {f.title}
                  </span>
                ))}
              </div>

              {/* 2本を見くらべる数。ぜんぶ `content/apps.ts` に書いてある日付と件数で、
                  画面が出てから数え直すものは無い（`docs/island-world.md` 4.3 ④）。 */}
              <dl className="awork-num">
                <div>
                  <dt>はじめた日</dt>
                  <dd>{fmt(grown[0].date)}</dd>
                </div>
                <div>
                  <dt>節目</dt>
                  <dd>
                    {a.milestones.length}
                    <i>件</i>
                  </dd>
                </div>
                <div>
                  <dt>残っている配信</dt>
                  <dd>
                    {videos}
                    <i>本</i>
                  </dd>
                </div>
              </dl>

              {/* 作業台の上に、いま何が載っているか。
                  節目は中のページで年ごとに畳んであるので、この1件だけ外に出す。 */}
              {latest && (
                <a
                  className="awork-now"
                  href={`https://www.youtube.com/watch?v=${latest.videoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="awork-now-t">いちばん新しくやったこと</span>
                  <b>{latest.title}</b>
                  <span className="awork-now-go">
                    {fmt(latest.date)} の配信
                    <Icon name="external" size={13} />
                  </span>
                </a>
              )}

              <div className="aapp-badges">
                {a.links.map((l) => (
                  /* ここはアプリが縦に並ぶので、同じ「App Store」が2つ出る。
                     読み上げがリンクだけを並べて読むと、どちらの店か分からない。
                     **見える字は変えずに**、読み上げる名前にアプリの名を足す */
                  <a
                    key={l.href}
                    className="abadge"
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${a.name} を ${l.label} で見る`}
                  >
                    <Icon
                      name={l.label.includes("Google") ? "googleplay" : "appstore"}
                      size={18}
                      tone="color"
                    />
                    {l.label}
                  </a>
                ))}
              </div>

              {/* 中のページへは、何が読めるのかを言って渡す。
                  「作ってきた記録」だけだと、節目と配信が付いていることが分からない。 */}
              <Link prefetch={false} className="tile" href={`/apps/${a.slug}`}>
                <span className="tile-mark">
                  <Icon name="log" size={24} />
                </span>
                <span className="tile-text">
                  <b>作ってきた記録</b>
                  <i>
                    {a.milestones.length}の節目と、その日の配信。アプリの画面も
                  </i>
                </span>
                <Icon name="right" size={16} className="tile-go" />
              </Link>
            </Panel>
          );
        })}
      </div>

      {/* **3本目を、上の2本と同じ形で並べない。**
          上の並びの用事は「いま動いている2本を見くらべる」ことで、
          そこにサポートの終わった1本を混ぜると、比べる列が比べられなくなる
          （最終更新も、節目の数も、桁が違う）。
          かわりに、この1本にしか無いもの＝**旅に出た理由**として下に置く。
          島の話がここから始まっているので、外すわけにもいかない。 */}
      {PAST_APPS.map((a) => (
        <Panel key={a.slug} className="apast">
          <h2>その前に、もう1本あった</h2>
          <div className="apast-in">
            <img className="apast-logo" src={a.logo} alt="" width={64} height={64} />
            <div>
              <b className="apast-name">
                {a.name}
                <span className="chip dark">{a.status}</span>
              </b>
              <p>{a.summary}</p>
              <Link prefetch={false} className="tile" href={`/apps/${a.slug}`}>
                <span className="tile-mark">
                  <Icon name="log" size={24} />
                </span>
                <span className="tile-text">
                  <b>{a.name}のこと</b>
                  <i>{a.milestones.length}の節目。日本にいたころの話</i>
                </span>
                <Icon name="right" size={16} className="tile-go" />
              </Link>
            </div>
          </div>
        </Panel>
      ))}
    </PageShell>
  );
}
