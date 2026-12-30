import type { Metadata } from "next";

import ShortPlayer from "@/components/guidebook/ShortPlayer";
import StickyNotes from "@/components/live/Notes";
import Icon from "@/components/ui/Icon";
import PageShell from "@/components/ui/PageShell";
import { bookShare } from "@/content/legends/index";
import { LINKS } from "@/content/site";
import { crumbsOf } from "@/lib/pages";

import "@/components/legends/newyear.css";

/**
 * **W年越し配信の告知の1枚**（あやと 2026-12-30・決定の記録 0158）。
 *
 * > 年末配信の告知ページを年末振り返りサイトと同じデザイン感で、これからの欄から飛べるように作ってください。
 * > 配信で話した内容が全てなので、ここであなたが提案した詳細なスケジュールとかは不要
 *
 * 見た目は配信で見せる「2026年、こんな1年でした」（`tools/year_review/`）と同じ——夜の地に写真を1枚ずつ、
 * 大きい明朝と、黄色い章の番号。明朝は使う字だけの1枚（`public/legends/newyear-2026/serif.woff2`）で、
 * 明朝で描く要素に `data-own-font` を付ける（島の書体の重さの見張りが、その字を島の書体の分として数えない）。
 * **見出しの字を変えたら、明朝も焼き直す**（無い字は端末の明朝で出る）。
 * **ふりかえりの2つの画面へはリンクしない**（配信で初めて見せる）。
 */

const SLUG = "newyear-2026";
const DIR = `/legends/${SLUG}`;
const YOUTUBE = LINKS.find((l) => l.id === "youtube")!.href;
/** 去年の大みそか、アテネの広場。現地のメディアが上げた動画 */
const ATHENS = "HhZGnZ9KyQI";
/** 去年のあやとのW年越し配信（ジョージア・バトゥミ） */
const LAST_YEAR = "ri120z7_4Ic";

export const metadata: Metadata = bookShare(SLUG);

export default function Newyear2026Page() {
  const play = <Icon name="play" size={22} />;
  return (
    <PageShell crumbs={crumbsOf(DIR)}>
      <article className="ny">
        <header className="ny-cover">
          <img src={`${DIR}/athens.webp`} alt="花火の上がるアテネの広場で、あやとが拳を突き上げる絵" width={1080} height={1350} fetchPriority="high" />
          <div>
            <p className="ny-when">
              <b>12月31日（木）</b>夜10時から
            </p>
            <h1 data-own-font>
              <small>日本とギリシャの</small>
              W年越し配信
            </h1>
            <p className="ny-say" data-own-font>
              ひと晩で、年を2回越す。
            </p>
          </div>
        </header>

        <section className="ny-pic">
          <img src={`${DIR}/japan.webp`} alt="雪の夜のお寺で、あやとが除夜の鐘を撞く絵" width={1080} height={1080} loading="lazy" />
          <div>
            <p className="ny-no">1</p>
            <h2 data-own-font>日本の年越し</h2>
            <p>夜0時。まずは日本のみなさんと、いっしょに年を越します。</p>
          </div>
        </section>

        <section className="ny-pic">
          <img src={`${DIR}/december.webp`} alt="12月のドゥブロヴニクの、夜の港の帆船" width={1080} height={1080} loading="lazy" />
          <div>
            <p className="ny-no">2</p>
            <h2 data-own-font>12月のふりかえり</h2>
            <p>今月の月末配信は、年越しといっしょにやります。</p>
          </div>
        </section>

        <section className="ny-year">
          <div className="ny-grid" aria-hidden="true">
            {["y1", "y2", "y3", "y4"].map((k) => (
              <img key={k} src={`${DIR}/${k}.webp`} alt="" width={540} height={540} loading="lazy" />
            ))}
          </div>
          <div>
            <p className="ny-no">3</p>
            <h2 data-own-font>1年のふりかえり</h2>
            <blockquote data-own-font>「この1年、めちゃくちゃ濃厚やったから」</blockquote>
            <p>2026年を、いっしょに見返します。あやと島カードの写真で、この1年の1枚を決めるトーナメントも。</p>
          </div>
        </section>

        <section className="ny-greece">
          <p className="ny-no">4</p>
          <h2 data-own-font>ギリシャの年越し</h2>
          <blockquote data-own-font>「そのために、わざわざギリシャ行くんよ」</blockquote>
          <p>日本の朝7時、アテネが0時になります。大きな広場の、音楽と花火の年越しへ。</p>
          <figure>
            <div className="ny-video">
              <ShortPlayer id={ATHENS} title="去年のアテネの年越し" play={play} />
            </div>
            <figcaption>
              去年のアテネの年越し。街の真ん中の、シンタグマ広場
              <a href={`https://www.youtube.com/watch?v=${ATHENS}`} target="_blank" rel="noopener noreferrer">
                動画: Proto Thema（YouTube）
              </a>
            </figcaption>
          </figure>
        </section>

        <section className="ny-last">
          <p>
            去年のW年越しは、ジョージアのバトゥミでした。
            <a href={`https://www.youtube.com/watch?v=${LAST_YEAR}`} target="_blank" rel="noopener noreferrer">
              去年の配信を見る
              <Icon name="right" size={14} />
            </a>
          </p>
        </section>

        <footer className="ny-end">
          <p className="ny-say" data-own-font>
            今年の最後も、
            <br />
            来年の最初も、<br />
            いっしょに。
          </p>
          <a className="ny-go" href={YOUTUBE} target="_blank" rel="noopener noreferrer">
            <Icon name="play" size={18} />
            YouTubeで待つ
          </a>
        </footer>
      </article>
      {/* 付箋。**宛先の id は Firestore に入るので変えない**（`content/themes.ts`） */}
      <StickyNotes theme="newyear-2026" title="年越しで、やってほしいこと" />
    </PageShell>
  );
}
