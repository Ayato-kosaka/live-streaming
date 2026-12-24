import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import Here from "@/components/live/Here";
import ClientLog from "@/components/clientlog/ClientLog";
import { SITE } from "@/content/site";
import { CARDS } from "@/lib/share";
import { HANDOFF_SCRIPT } from "@/lib/handoff";
import { BOOT_SCRIPT } from "@/lib/fresh";
import Fresh from "@/components/fresh/Fresh";
import Flow from "@/components/flow/Flow";

/* 島の書体は `app/css/fonts.css`（自動生成。`tools/fonts/subset.py`）が持っている。
 * 丸ゴシックは、あつ森の字の「角が無い・字面が大きい・線が均一」に近い。
 *
 * **Google Fonts を <link> で直に読むのに戻さない。** 描き始める前に外のサーバへ
 * 取りにいくので、電波の悪いところで最初の1秒が真っ白になる。焼いたものを
 * 自分のドメインから配る、といういまの形はそのため。
 *
 * 太さは 400 / 700 / 900 の3つ。**これ以上は減らせない。**
 * CSS の指定は 900 が237か所・700 が59・800 が46・600 が8で、800 は 900 の実ファイル、
 * 600 は 700 の実ファイルに落ちる（狙いが 500 より上なら上側を近い順に見る規則）。
 * 900 を落とすと見出しの黒さが消え、700 を落とすと添え書きまで真っ黒になる。
 *
 * ## next/font の Zen Maru Gothic を外した
 *
 * 焼いた束から漏れた字の受け皿として、ここに next/font を置いていた。
 * **受け皿のほうが島の入口を遅くしていた。**
 *
 * next/font は日本語を Google の切り分けのまま渡してくる。太さ3つで
 * `@font-face` が **367 本**、CSS だけで 266KB。字を並べるたびに
 * 「その字はどの1本に入っているか」を 367 本に当てにいくので、
 * 最初の Layout がそのぶん伸びる。390×844 で交互に4往復して測った中央値:
 *
 *   置いたまま  最初のLayout 1,543ms  FCP 1,912ms  CSS 550KB
 *   外す        最初のLayout   203ms  FCP   632ms  CSS 284KB
 *
 * 漏れる字は site 全体で 83 字（竹・停・，など。多くは料理の引用文）と、
 * 掲示板や付箋に視聴者さんがその場で書く字。どちらも端末の丸ゴシック
 * （iPhone・Mac は Hiragino Maru Gothic ProN）で出る。Android には丸ゴシックが
 * 無いので、そこだけ普通のゴシックになる。順番は `app/css/tokens.css`。
 */

export const metadata: Metadata = {
  /* 正の URL は `content/site.ts` の1か所。ここに字で書くと、片方だけ古くなる */
  metadataBase: new URL(SITE.url),
  title: {
    default: "あやと島 — あやとと愉快な仲間達",
    template: "%s｜あやと島",
  },
  /* **ここに時刻を書かない。** `<meta>` は焼かれたまま出るので、旅に出た日から
     次のビルドまで直せない。いつ読んでも本当のことだけにする（`content/site.ts`）。 */
  description: SITE.description,
  /* **検索と Discover に、絵を大きく出してよいと言う**（#1262・#332）。言わないと Google は「既定の大きさ」の
     小さな絵しか出さない。Discover は横 1200px 以上の絵と、この札（`max-image-preview:large`）を求めている。
     検索の上位の旅の面は 67% がこれを持っていて、島は 0面だった（`python/seo_compete.py`）。
     抜き書きと動画の下見も切らない（-1 = 上限なし）。**`noindex` の面は自分の `robots` で丸ごと置き換わる**
     （Next は `robots` を親と混ぜない）ので、検索に出さない面にこの札は付かない */
  robots: { "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  /* **ここは表紙（`/`）と、面を持たない 404 のぶん。**
     ほかの面は `lib/share.ts` が面ごとに出す。Next は `openGraph` を親と
     混ぜないので、面が1つでも書けばここは丸ごと置き換わる。
     `url` を置いてあるのは、2026-10-14 まで **137面すべてに `og:url` が
     無かった**ため（`lib/share.ts` の頭に経緯）。

     **題と一文はここに書かない。** 書くと、`share()` を通していない面が
     ここの字を**黙って受け継いで**、島ぜんぶの説明を自分のことのように名乗る
     （実際に `/months` の10面がそうなった。`tools/sprites/ogmeta.mjs` の dup）。
     書かなければ Next が面ごとの `title` / `description` から埋める。 */
  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: "ja_JP",
    url: "/",
    images: [{ url: CARDS.home.file, width: 1200, height: 630, alt: CARDS.home.alt }],
  },
  twitter: { card: "summary_large_image", images: [CARDS.home.file] },
  // Google Search Console でのドメイン所有権確認。YouTubeログインのOAuth審査に、
  // ホームページURLの所有証明として要る（`docs/`には置かない。すぐ終わる1回きりの確認）。
  verification: { google: "6p-lWEfzAS0TNvI5F0bf-huSu1JuO_6eLE7UraOscYI" },
  /* AdSense のサイトの審査で、このサイトの持ち主を確かめるための札（決定の記録 0051 決定6。
     審査は先に始める）。**広告のタグではない。** これだけでは何も読み込まず、何も送らない。
     同じ番号を `public/ads.txt` にも書く（片方だけ変えない） */
  other: { "google-adsense-account": "ca-pub-8992436220024710" },
};

export const viewport: Viewport = {
  themeColor: "#3aa8c8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // 下のスクリプトが data-time を足すぶんサーバの出力と食い違うが、
    // それは承知のうえなので suppressHydrationWarning で黙らせる
    <html lang="ja" suppressHydrationWarning>
      <head>
        {/* 古いドメインから 301 で来た人だけ、手元の記録を取りに1往復する（`lib/handoff.ts`）。
            島を描き始める前に移りたいので、いちばん上に置く。目印の無い人には何も起きない */}
        <script dangerouslySetInnerHTML={{ __html: HANDOFF_SCRIPT }} />
        {/* 端末が控えていた古い HTML が、もう無い束や CSS を指していたら1回だけ読み直す（`lib/fresh.ts`。字だけの面・押しても
            動かない面を残さない）。束を読む札より前に無いと、落ちたのを聞き逃す */}
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
        {/* 島の空の色を見ている人の時計に合わせる。描き始める前に決めたいので、React を待たずにここで入れておく。

            **島の景色（`data-theme`）はここで入れない**（#1278）。前は Firestore の `current.theme` を
            読んで `<html>` に付けていた（`components/island/Theme.tsx`）が、本番の値は 2026-09-28 の
            `georgia` のままで、`app/css/tokens.css` に georgia の色は無く、どの面にも何も効いていなかった。
            土地の色はいまは章が持っていて、島（`components/isle/spec.ts` の `theme`）が自分の器に付ける。
            `<html>` に付ければ全部の面の紙までその土地の色に替わるので、章から引き直すこともしない。 */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var d=document.documentElement,h=new Date().getHours();" +
              "d.dataset.time=h<5?'night':h<10?'morning':h<16?'day':h<19?'evening':'night';})()",
          }}
        />
      </head>
      <body>
        <AuthProvider>
          {/* 「いま、このページを見ている」を置いてくる（`docs/island-here.md`）。
              どのページからも動かないと、`/board` を読んでいる人が島に出ない。
              ログインしていない人には何も起きない（取りにいくものも無い）。 */}
          <Here />
          {/* 画面で起きた出来事を運営の記録へ送る（決定の記録 0086）。何も描かない。
              ページより前に置く（歩く画面の段上げの知らせ先を、ページが動く前につなぐ） */}
          <ClientLog />
          {/* 検索・AI から着いた人が YouTube へ出たかを、数だけ数える（決定の記録 0125）。何も描かない */}
          <Flow />
          {/* 開きっぱなしの画面を、失うものが無いところで新しい版へ替える（決定の記録 0113）。何も描かない */}
          <Fresh />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
