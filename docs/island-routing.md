# 島の道が、誰から配られるか

種別: 手順

`firebase.json` の `hosting` を読むときに、先にここを読む。
とくに **「受け皿（`"source": "**"`）を足したくなったとき」** は必ず。

## 配る順番（Firebase Hosting）

上から順に、**最初に当たったところで止まる。**

1. `redirects` — `/nordic/photos` → `/cards`、`/map/:slug` → `/travel/:slug`、`/nordic/day/:n` → `/island/nordic/day/:n`、`/travel/iran-border` → `/travel/armenia`（301）
2. **`public`（＝`dist`）の中の実ファイル** ← ここが本丸
3. `rewrites` — `/island-api/**` は Functions、Expo の4面は `expo-app.html`
4. どれにも当たらなければ **`dist/404.html` を、状態コード 404 で配る**

**2 が 3 より先だ、という証拠は本番に出ている。**
`{"source": "/_next/static/**", "destination": "/__gone__"}` という rewrite が
置いてあるのに、`_next` のチャンクはふつうに配られている。

```
/_next/static/chunks/webpack-67dc99ebfff8a70b.js   200  4099B  text/javascript
/_next/static/chunks/zzz-nope.js                   404  59273B  text/html
```

在るものはファイルとして出て、無いものだけ `__gone__`（実ファイルが無い）に落ちる。
そして落ちた先が **59,273 バイトの 404**——これが `dist/404.html`、
島の「この道の先には、なにも無い」の紙そのもの。**4 の動きが既に見えている。**

## 道を動かすとき（前の道は全部 301 で新しい道へ）

道の作り直し（#1201。第1便 `/map` `/nordic/<国>` `/north-macedonia` → `/travel/…`、
第2便 `/atlas` `/nordic` `/nordic/day/<n>` `/nordic/guide` → `/island/…`）は、
**面を動かすことと、`redirects` に前の道を足すことが1組。** 片方だけだと前の道が 404 になる
——検索に載っている道も、LINE に貼られた道も。島の中のリンクは新しい道に揃えるので、
`crawl.mjs` では気づけない。

```bash
node tools/sprites/routemoves.mjs                                   # 置き場から（毎 PR は routemoves_selftest.mjs）
node tools/sprites/routemoves.mjs --dist site/.next-3130 --dist public   # 書き出しから（正確）
```

元帳は `tools/sprites/sitemap-*.txt`（作り直しの**便ごとに**、その前の本番の sitemap の写しを1枚足す。
いまは第1便の前 `sitemap-2026-11-13.txt`、第2便の前 `sitemap-2026-11-14.txt`、イラン国境を国の道から出す前（#1355）`sitemap-2026-11-23.txt`）。**古い写しは消さない**
——第1便で動かした道も、第2便のあとで行き場を持っていないといけない。写しを全部合わせた道を
1本ずつ「実ファイルとして在る」か「転送の先が実ファイルとして在る」かを見て、
**転送の連鎖（301 → 301）も 0 であること**を見る。足すときは既存の行の順番を変えない
（上から順に最初に当たった1本で止まる）。

**転送の先を、別の転送の元にしない。** `/travel/iran-border` を `/travel/armenia` へ送った日（#1355）、
前からある `/map/:slug` → `/travel/:slug` のせいで `/map/iran-border` が 301 → 301 になるところだった（`routemoves.mjs` の連鎖で数える）。
`/map/iran-border` を名指しで `/travel/armenia` へ送る行を、`/map/:slug` より**上**に置いてある。

**`/nordic/**` のような受け皿の転送を足さない。** `/nordic/review`（`public/nordic/review.html`。
配信で見せた授賞式の面）と `/nordic/city/*.svg`（日ごとの面の街の地図）は動かしていないので、
転送は動かした道だけを1本ずつ名指しする（転送は実ファイルより先に効く。上の 1）。

## 配り直しをまたぐ画面を確かめるとき

配ると前の版の `_next` の束は消える（上の `zzz-nope.js` と同じ 404 になる）。開いたままの画面がそれを踏んだときの決まりは
[`spec/routes.md`](./spec/routes.md) の R-30〜R-34。1つの版しか配らない撮影の道具では見えないので、書き出し1つから2つ目の版を
こしらえて、開いたまま配り先を切り替える道具で見る。

```bash
tools/build.sh 3141
DIST=site/.next-3141 SHOTS=/tmp/x node tools/sprites/deploygap.mjs     # 14 の道。約4分
node site/selftest/fresh_selftest.mjs                                  # 決まりの字（書き出しは要らない。毎 PR）
```

`next` の版を上げて `site/build/flightUrl.cjs` の書き出しが落ちたら、字を合わせ直してからこの道具の `abort` を見る。
本番で `.txt` の札が効いているかは `curl -sI https://ayato-arigato.com/index.txt | grep -i refresh`。

## 受け皿（`"source": "**"` → `/index.html`）を置かない

2026-09-18 に外した。**足し直さないこと。** あれは Expo（SPA）の名残で、
島は Next の静的書き出し（`output: "export"`）なので、面はぜんぶ実ファイルで出る。
受け皿は「在る道を救う」ために要るのではなく、**無い道まで拾ってしまう。**

外すまで、本番はこうなっていた。

```
/kitchen/dummy-not-a-recipe  200  h1=（なし）  314816 bytes
/map/atlantis                200  h1=（なし）  314816 bytes
/nordic/day/999              200  h1=（なし）  314816 bytes
/legends/nope                200  h1=（なし）  314816 bytes
/totally-made-up             200  h1=（なし）  314816 bytes
/island/nowhere              200  h1=（なし）  314816 bytes
```

314,816 バイトはどれも**島の表紙**。困るのは3つあって、1つではない。

1. **道を間違えた人が、間違えたことに気づけない。** 表紙に飛ばされるので、
   自分がどこで外したのか分からない。島には
   `site/app/not-found.tsx`（「この道の先には、なにも無い」）が作ってあるのに、
   **誰ひとり辿り着けなかった**
2. **本番では、死んだ内部リンクが鳴らない。** 手元の静的配信は 404 を返すので
   `crawl.mjs` のリンク切れ判定は効く。けれど**本番は何を叩いても 200** なので、
   本番に出たリンク切れは**どの見張りにも見つけられない。**
   「鳴らない見張り」（`island-misses.md` #125 #127）と同じ穴
3. 検索の側から見ると、**無限の URL が表紙の写しとして 200 で並ぶ**（soft-404）

**`/404.html` へ rewrite で飛ばす形にしても直らない。** 中身は正しくなるが
**状態コードは 200 のまま**で、2 と 3 は何も変わらない。
**受け皿を置かないこと自体が直しかた**で、そうすれば Firebase が
`dist/404.html` を本物の 404 で配る（上の 4）。

### 外して大丈夫だと確かめたこと

- `site/app` の route は全部、静的書き出しの**実ファイル**
  （`output: "export"`、動く段は `generateStaticParams`）。
  sitemap に無い `/me` `/me/desk` `/me/remote` `/me/roulette` `/roulette`
  `/design` `/404` も、本番でそれぞれ別のバイト数で出ている（表紙の写しではない）
- 視聴者さんが作る企画のページは `/next/new?id=<id>` という**クエリ**なので、
  道は増えない（`components/live/Board.tsx`・`components/me/MyStuff.tsx`）
- Expo の4面（`/alertbox` `/daily_user_stats` `/ve-comment` `/ve-postit`）は、
  受け皿より前に自分の rewrite を持っている
- 配る前に、書き出した `dist/` の中を数えた（下の `--dist`）

## 数えかた

**配る前**（手元の `dist/` に、在る道が実ファイルで在るか）:

```bash
npm run build:web
node tools/sprites/notfound.mjs --dist
```

**配ったあと**（本番で、在る道が 200・無い道が 404）:

```bash
node tools/sprites/notfound.mjs
```

どちらも 0＝通った / 1＝見つかった / 2＝数えるものが無い。
`| tail` を挟まない——終了コードが消える。

見張りは**両側**を見る。「無い道が 404」だけを数えていると、
**本番に届かない日も「違反0」**になる（`island-standards.md` §15）。
対照は6本あって、1本でも外れたら本物の面の数字を1つも出さずに 2 で止まる。
足を1本ずつ抜くのは `BREAK=status|phrase|h1|live|gone`。

**配ったあと**（本番で、**在る面が面として配られているか**）:

```bash
node tools/sprites/prodsweep.mjs
```

`notfound.mjs` が見るのは**無い道**で、こちらが見るのは**在る面。**
配ったあとに本番を一周する見張りは、2026-09-19 まで1本も無かった
（`crawl.mjs` は手元の書き出ししか見ない。`prod.mjs` を直に起こすと `/me` の2面だけ）。
**Hosting のリダイレクト・配信ヘッダ・実際に配られたバイト列の層は、
手元のビルドでは絶対に出ない。**

見るのは5つで、**どれも分母を出す**。HTTP が 200 か／`h1` がちょうど1つか／
`<title>` が空でないか／本文が痩せていないか（境目は `prod.mjs` の `THIN_BYTES`＝4,096B）／
**リダイレクトを追ったうえで、追ったことを表に出す**（#164）。
JS の例外・横あふれ・リンク切れは**ここでは見ない**（`crawl.mjs` の担当）。

### 面の一覧は3つある。**揃っていることまで見る**

面の一覧は**手で並べない**（§8）。出どころは3つで、足し合わせたものを一周する。

| # | 出どころ | 何面（2026-09-19 の実測） | ここからしか出ない面 |
| --- | --- | --- | --- |
| 1 | 本番の `sitemap.xml` | 123 | — |
| 2 | `site/app/**/page.tsx` の静的な道（`[` を含む道は除く） | 25 | `/me/*` `/roulette` `/design` `/nordic/photos` |
| 3 | 本番の `/all`（島のなか ぜんぶ）に並んでいる行き先 | 121 | **動く段（`[chapter]`）の面** |

**3つめが無かったあいだ、`/island/<章>/streams` の4面が見張りの外に居た**
（`island-misses.md` #174。いちばん大きい `/island/caucasus/streams` は 949,893B）。
1 と 2 はどちらも `[chapter]` の中身を知らないので、**動く段の面は 3 からしか出ない。**

面を集めるためだけに3つ持つのではない。**3つが食い違っていること自体が不具合。**

| 食い違い | 何が起きているか |
| --- | --- |
| sitemap に無い | 在る面が**検索から見つからない** |
| `/all` に無い | `/all` が「ここからどこへでも1回で行ける」と**言い切っているのに行けない** |

揃わなくてよいものは在る（`/me` はログインした本人の面、`/roulette` は配信に映す盤）。
そこは `prodsweep.mjs` の **`ABSENCES` に理由を1行**書く。**12文字以上・日付つき**で
なければ落ちるし、**効かなくなった宣言も落ちる**（掃除しないと、次に本当に
落ちた日に黙る）。2026-09-19 の時点で9行。

もう1つ、**別名で行ける**という形がある。いまいる島は `/island/<章>` ではなく
トップそのものなので（`components/chain/route.ts` の `chapterHref`）、`/all` の
章の行は `/` へ送る。だから `/island/nordic` は sitemap に在って `/all` に無い。
**行けないのではなく別の名前で行ける**ので、`<h1>` の名前が `/all` の `/` の行と
一致することを見て通す——**黙って通さず、別名だと字に出す**（#164 の決めごと3）。

`/all` が名乗る枚数（「島にある紙、◯枚」）と、並んでいる行き先の数が合うかも見る。

対照は2組で、**本番を1本も叩く前に**当てる。

| 組 | 台 | 足を1本ずつ抜く |
| --- | --- | --- |
| 面の判定 | 8本（偽のサーバ） | `BREAK=status\|h1\|title\|thin\|follow\|tell` |
| 3つの一覧の突き合わせ | 14本（偽の一覧を3つ組で11本 ＋ 偽のサーバに sitemap.xml と `/all` を置いて3本） | `BREAK=smiss\|amiss\|alias\|excuse\|unused\|claim` |

判定だけを切り出した見張りが `tools/sprites/prodsweep_selftest.mjs`（毎 PR で走る。107件）。
**Hosting を配ったあとに `firebase-hosting-deploy-prod.yml` から自動で走る。**

実測（2026-09-19。直したあとを手元の書き出しに向けて）:

```
面の一覧: sitemap 123面 ＋ 静的な道から 7面 ＋ /all から 4面 = 130面
  HTTP が 200          130面中 130面 / 違反 0
  h1 がちょうど1つ     130面中 130面 / 違反 0
  <title> が空でない   130面中 130面 / 違反 0
  本文が 4096B 以上    130面中 130面 / 違反 0
  追ったことが表に出る 130面中 130面 / 違反 0
3つの一覧を突き合わせる（面は 130／sitemap 123・/all 121（行は 122）・静的な道 25）
  /all の名乗り: 「島にある紙、121枚」／並んでいる行き先 121
  sitemap.xml に載っている / /all から1回で行ける / 理由 / 宣言 / 名乗り  いずれも違反 0
  揃えないと決めてあるもの: 16件（うち1件は「別名で行ける」＝ /island/nordic ⇢ /）
読めなかった 0面
```

**直す前（同じ日の本番）は、同じ道具が 5件を名指しして 1 で落ちた**
——`/island/{europe,middle-east,caucasus,iran-walk}/streams` が sitemap に無い 4件と、
`/all` が「122枚」と名乗って並んでいたのが 121 だった 1件。
