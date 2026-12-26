import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { share } from "@/lib/share";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import { Panel } from "@/components/ui/Bits";
import { LINKS, OPERATOR, SITE } from "@/content/site";
import { TIP_NAME, TIP_PLACE } from "@/content/tip";
import "./privacy.css";

export const metadata: Metadata = share({
  key: "home",
  /* 2026-12-08: 題 25字・一文 80字の線（`lib/seoText.ts`）に届くよう、面に在る事実を足した */
  title: "プライバシーポリシー — 受け取るもの・使いかた・消しかた",
  description: `あやと島が YouTube のログインと${TIP_PLACE}の${TIP_NAME}（投げ銭）で何を受け取り、何に使い、何を保存するか。Stripe と Google に渡るもの、いつまで置いておくか、やめたいとき・消したいときと、お問い合わせ。`,
  path: "/privacy",
});

/**
 * プライバシーポリシー。
 *
 * YouTube ログイン（`youtube.readonly` スコープ）の Google 審査に、
 * 公開URLとして提出している面。**道（`/privacy`）を変えない。** 審査に出した URL が死ぬ。
 * 島の他の面と違って読み物ではないので、島の顔（`PageHead` の案内役や絵）は付けず、
 * 見出しと本文だけの面にしている。
 *
 * ## 書いてあることは、コードの書く所と1対1で合わせる
 *
 * 審査の人は「書いてあることと、実際に取って保存しているものが同じか」を見る。
 * 前の版は「ハンドルを保存している」が抜けていて、「何も選ばなければ他の人には
 * 表示されません」も、ログインしたまま貼った付箋・企画には当たっていなかった
 * （書き手の名前が付いて誰でも読める）。**書く所を変えたら、ここも変える。**
 *
 * - 本人の書類 … `functions/src/islandApi.ts` の `POST /me`（`islandUsers/{uid}`）。
 *   視聴者さんの書類に書くのは、島じゅうでここ1か所だけ（下の `STORED`）
 * - Google アカウントの字 … ログインの合言葉を開くのは `functions/src/idToken.ts` の1か所だけで、
 *   uid のほか（メール・表示名・写真）はその場で捨てる。名前は `youtubeOwner.ts` の `islandName` /
 *   `nameWrite`（ハンドル > チャンネル名。決定の記録 0030）。読む所の台帳は `python/google_account_selftest.py`
 * - 読みに行く先 … `functions/src/youtubeOwner.ts` の1か所だけ。受け取ったトークンの発行先を Google の
 *   `tokeninfo` で確かめてから、`channels?mine=true` を1回（#1472 から。ブラウザは YouTube を引かない）
 * - 書き手の名前 … 同じ `islandApi.ts` の `POST /stickies`・`POST /nextplans` の `by`
 * - 島のくらし … `functions/src/game/v4/shape.ts` の `Life4`（下の `LIFE_STORED`）と、市場・ジュエルの台帳（`docs/island-db.md`）
 * - 島を歩く姿の印 … `site/components/game/walkers.ts`・`v4/walk4.ts`（`gameWalk/{島}/walkers/{uid}`。描いたキャラクターを持つ人の全員。
 *   名前・アイコンを出すかの選択を見ない）
 * - いま島にいる人 … `site/components/live/Here.tsx`（`islandHere/{uid}`。出すと決めた人だけ）
 * - 毎晩の退避 … `python/backup/sink.py` の `KEEP_DAYS`（90日）
 * - 島の投げ銭 … `functions/src/tip.ts`。`onPaid` が `islandSiteTips/{checkoutSessionId}` に書く欄（下の `TIP_STORED`）と、
 *   アラートの1枚（`islandAlertFeed`。名前・額・メッセージ・時刻だけ）。支払いの画面を作るときに Stripe へ渡す
 *   `metadata`（uid・チャンネルID・名前・メッセージ・選んだ演出・キャラクターの希望。決定の記録 0050）。配信のチャットの1行は案内鳥のチャンネルが書く（`functions/src/liveChat.ts`）
 * - 投げ銭の台帳 … `python/island_tips.py` が毎晩 `islandSiteTips` から `islandTips` へ写す欄
 * - 島に着いた数と YouTube へ出た数 … `functions/src/flow.ts`（人数と印）・印を消すのは `python/island_daily_stats.py` の
 *   `sweep_flow_marks`・端末の覚え書きは `site/lib/flow.ts` の `Memo`・古い住所からの控えは `site/lib/handoff.ts`（決定の記録 0125）
 * - 投げ銭の打ちかけ … `site/components/tip/api.ts` の `DRAFT`（sessionStorage）
 *
 * 「Google のユーザーデータ」の節は、Google の審査の点検表（Data Access・Use・Transfer・Protection・
 * Retention & Deletion）に1項目ずつ当てた、上の節のまとめ（#147。2026-11-17 の申請のあと、Google から
 * 「点検表に照らして返事を」と届いた）。**新しい事実を書く場所ではない。** 守りかたの字の出どころは、
 * 通信が HTTPS だけ（本番の `http://` は 301 で `https://` へ、HSTS あり）・アクセストークンはメモリだけ
 * （`lib/auth.tsx` の `held`）・本人の記録はブラウザから読めない（`firestore.rules` の `islandUsers`）・
 * uid のほかは捨てる（`functions/src/idToken.ts`）・バックアップの置き場（`python/backup/sink.py`）。
 *
 * `islandUsers` には運営者（あやと）の書類にだけ入る欄もある
 * （`admin`・`rouletteId`・`alertboxId`・`doneruKey`。どれも `ownerUid()` を通った口だけが書く）。
 * 視聴者さんの書類には入らないので、ここには並べない。
 *
 * ## 英語の版を同じ面に置く
 *
 * 審査の人は英語で読む。別の面にすると、出した URL と読まれる中身が分かれる。
 * 日本語の下に `lang="en"` の節として置き、中身は日本語と同じ順に並べる。
 * 「保存するもの」は両方を同じ表（`STORED`）から出すので、片方だけ増えることはない。
 *
 * ## 畳まない
 *
 * 長い文は畳むのが島の決まり（`docs/island-design.md` 4章）だが、ここは法的な文書で、
 * 審査の人が開かずに読める必要がある。正確さと見えることを、島の決まりより先に置く。
 */

/** 最終更新の日。中身を変えたら、ここを変える（日本語と英語の両方に出る）。 */
const UPDATED = "2026-12-26";

const [UY, UM, UD] = UPDATED.split("-").map(Number);
const UPDATED_JA = `${UY}年${UM}月${UD}日`;
const UPDATED_EN = new Date(Date.UTC(UY, UM - 1, UD)).toLocaleDateString("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

/** 問い合わせ先（配信のチャット）。**名刺の表（`LINKS`）から引く。** ここに宛先を書き写さない。
    メールの宛先は `OPERATOR.mail`（特商法の表記と同じ1か所）。 */
const CONTACT = (() => {
  const yt = LINKS.find((l) => l.id === "youtube");
  // 無ければ書き出しで落とす。宛先の無いプライバシーポリシーを黙って配らない
  if (!yt) throw new Error("privacy: LINKS に youtube が無い");
  return yt.href;
})();

/** 英語の版での呼び名。`SITE.name`（あやと島）を英文の主語にしない。 */
const NAME_EN = "Ayato Island";

const SCOPE = "https://www.googleapis.com/auth/youtube.readonly";
const USER_DATA_POLICY = "https://developers.google.com/terms/api-services-user-data-policy";
/* YouTube API Services の開発者ポリシーが「取り消しかたはここ」と名指ししている場所。
   いまは Google アカウントの「サードパーティ製のアプリとサービス」へ送られる。 */
const REVOKE = "https://security.google.com/settings/security/permissions";
const YT_TERMS = "https://www.youtube.com/t/terms";
const GOOGLE_PRIVACY = "https://policies.google.com/privacy";
const STRIPE_PRIVACY = "https://stripe.com/jp/privacy";

/**
 * 本人の書類（`islandUsers/{uid}`）に保存するもの。**`POST /me` が書く欄と1対1。**
 * 欄を足したり減らしたりしたら、ここも同じだけ動かす。
 */
const STORED: { field: string; ja: string; en: string }[] = [
  { field: "channelId", ja: "チャンネルID", en: "Channel ID" },
  { field: "handle", ja: "ハンドル", en: "Handle" },
  {
    field: "name",
    ja: "名前（ハンドル。無ければチャンネル名。どちらも無いときは保存しません。Google アカウントの表示名は使いません）",
    en: "Name (your handle; if there is none, your channel name; if neither exists, we keep no name. We never use your Google account display name)",
  },
  {
    field: "photo",
    ja: "チャンネルアイコンの画像 URL（画像そのものは保存しません）",
    en: "Channel icon URL (not the image itself)",
  },
  { field: "nickname", ja: "島での呼び名（自分で入れたときだけ）", en: "The nickname you set on the island (only if you set one)" },
  {
    field: "showName / showPhoto",
    ja: "名前を島に出すか・アイコンを島に出すかの選択",
    en: "Your choice of whether to show your name, and whether to show your icon, on the island",
  },
  {
    field: "firstSeenAt / lastSeenAt",
    ja: "はじめてログインした時刻と、最後に島を開いた時刻",
    en: "When you first signed in, and when you last opened the island",
  },
  {
    field: "handleAt",
    ja: "ハンドルが分からなかったときに、公開の情報から探し直した日",
    en: "The date we last looked up your handle from public data, if it was missing",
  },
];

/**
 * 島の投げ銭で、1回ごとに保存するもの（`islandSiteTips/{checkoutSessionId}`）。
 * **`functions/src/tip.ts` の `onPaid` が書く欄と1対1**（`docs/island-db.md` の `islandSiteTips`）。
 * 欄を足したり減らしたりしたら、ここも同じだけ動かす。
 */
const TIP_STORED: { field: string; ja: string; en: string }[] = [
  { field: "uid", ja: "アカウントの ID", en: "Account ID" },
  { field: "channelId", ja: "YouTube のチャンネルID（ログインのときに島に結んだもの）", en: "YouTube channel ID (the one linked to the island when you signed in)" },
  {
    field: "displayNameSnapshot",
    ja: "配信に出した名前（そのときのハンドル。無ければチャンネル名）",
    en: "The name shown on the stream (your handle at the time; if there is none, your channel name)",
  },
  { field: "amount / currency", ja: "払った額（円）", en: "The amount you paid (in yen)" },
  { field: "message", ja: "メッセージ", en: "Your message" },
  {
    field: "effect",
    ja: "選んだ配信の演出（「なし」を選んだときは、その印）",
    en: "The stream effect you chose (or a mark that you chose none)",
  },
  {
    field: "wish",
    ja: "キャラクターの希望（書いたときだけ。配信には出しません）",
    en: "Your wishes for your character (only if you wrote any; never shown on the stream)",
  },
  { field: "paidAt", ja: "支払いが済んだ時刻", en: "When the payment was completed" },
  {
    field: "paymentIntentId",
    ja: "Stripe の支払いの ID（返金と払い戻しの請求を確かめるため）",
    en: "Stripe payment ID (to look up refunds and chargebacks)",
  },
  { field: "settlementAmount", ja: "手数料を引いて、あやとに届く額", en: "The amount Ayato receives after fees" },
  {
    field: "status",
    ja: "状態（支払い済み・返金済み・払い戻しの請求あり）",
    en: "Status (paid, refunded, or disputed)",
  },
  { field: "livemode", ja: "本番の支払いか、試しの支払いかの印", en: "Whether it was a real payment or a test payment" },
  {
    field: "via",
    ja: "記録に入った道（支払いの知らせ・戻ってきた画面・突き合わせ）",
    en: "How the record came in (payment notice, the page you returned to, or our reconciliation)",
  },
  { field: "createdAt / updatedAt", ja: "記録を書いた時刻と、直した時刻", en: "When the record was written and last updated" },
];

/**
 * 島のくらし（遊び）で、アカウントごとに1つ保存するもの（`gamePlayers/{接頭辞}_{uid}`）。
 * **`fields` は `functions/src/game/v4/shape.ts` の `Life4` の欄と1対1**（`site/selftest/privacy_selftest.mjs` が、載せていない欄が
 * あると止める）。前の版の島の記録も、同じ書類の中に残る。
 */
const LIFE_STORED: { fields: string; ja: string; en: string }[] = [
  {
    fields: "uid island away made updatedAt v rev",
    ja: "アカウントの ID、いる島、遊び始めた時刻と、最後に記録した時刻",
    en: "Your account ID, the island you are on, when you started playing, and when the record was last updated",
  },
  {
    fields: "coins bag bagAt starterAt stall",
    ja: "持っているコイン・素材・品と、手に入れた時刻、売店で売った数とコイン",
    en: "Your coins, ingredients and items, when you got them, and how much you have sold at the shop",
  },
  {
    fields: "recipes cooked fails dex best seen lights met",
    ja: "覚えたレシピ、作った料理と作った回数・こがした回数、図鑑に載ったもの（料理・旅の写真・外食・名所の写真など）と、いちばん良い星、名所ごとに撮れた光（朝・雪・夕やけ・夜・昼）、お店をのぞいて見かけた料理と、はじめて見かけた時刻",
    en: "The recipes you know, the dishes you have cooked, burned and how many times, and what is in your book (dishes, trip photos, meals out, landmark photos and so on) with your best star for each, plus the light you caught each landmark in (morning, snow, sunset, night, day), and the dishes you have spotted by peeking into a restaurant, with when you first saw them",
  },
  {
    fields: "residentXp xp hobbies",
    ja: "島民レベルと、趣味（旅歩き・クッキング・美食家・名所写真家・ペット）を始めた時刻とレベル",
    en: "Your resident level, and when you started each hobby (travel, cooking, gourmet, landmark photography, pets) and your level in it",
  },
  { fields: "intro story", ja: "物語と案内を、どこまで進めたか（進めた時刻）", en: "How far you have come in the story and the guide, with the times" },
  {
    fields: "stamina rest daily playDay quizRecent local rares decks",
    ja: "スタミナと休み始めた時刻、その日の依頼と進みぐあい、採集する場所を使った時刻、お店で食べた記録、最近のクイズに出た問題、珍しい品の当たりの記録",
    en: "Your stamina and when you started resting, the requests of the day and your progress, when you used each gathering spot, your record of eating at restaurants, recent quiz questions, and your record of rare finds",
  },
  {
    fields: "trips play edit buffs",
    ja: "始めたこと（旅・料理・飲食店のクイズ・写真の撮影・動画の編集）の、始めた時刻と終わる時刻・途中の入力と結果、食べた料理の効き目",
    en: "What you have started (trips, cooking, restaurant quizzes, photo shoots, video editing): when it started and ends, your input and results so far, and the effects of dishes you have eaten",
  },
  { fields: "pets petState", ja: "迎えたペットと、お世話の記録", en: "The pets you have taken in, and your record of caring for them" },
  {
    fields: "wear",
    ja: "着せ替えで選んだもの（手に持つ料理・品・旅や名所の写真と置き方、連れて歩くペット）。描いたキャラクターを持つ人は、島と配信のアラートで、あなたのキャラクターが持って出ます",
    en: "What you chose in the wardrobe (the dish, item or trip and landmark photo you hold and how it is placed, and the pet that walks with you). If you have a drawn character, your character carries it on the island and in the stream\u2019s alert",
  },
  {
    fields: "ops jewelDebt",
    ja: "操作ごとの番号と結果（同じ操作を2回数えないため）と、1日の操作の回数（使いすぎの歯止め）、返金で戻しきれなかったジュエルの数",
    en: "An ID and the result of each recent action (so the same action is not counted twice), how many actions you made that day (to limit overuse), and jewels still to be taken back after a refund",
  },
  { fields: "legacy pre", ja: "前の版の島で持っていたもの（かまどや冒険の用事など）の控え", en: "A copy of what you had in the earlier version of the island (such as stove and errand jobs)" },
];

/** よその場所への行き先。新しいタブで開く。 */
function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function Japanese() {
  return (
    <>
      <Panel>
        <h2>ログインすると、何を読むか</h2>
        <p>
          「YouTubeでログイン」を押すと、Google の同意画面で、YouTube を読むだけの許可（
          <code>{SCOPE}</code>）をお願いします。許可をもらうと、ログインの直後に、あなた自身のチャンネルについて次の4つを読みます。
        </p>
        <ul>
          <li>チャンネルID</li>
          <li>ハンドル（@ で始まる名前）</li>
          <li>チャンネル名</li>
          <li>チャンネルアイコンの画像 URL</li>
        </ul>
        <p>
          読むのは島のサーバーだけで、ログインのたびに1回です（YouTube が混んでいて「もう一度たしかめる」を押したときは、もう1回）。読む前に、受け取った許可が島のためのものかを Google に確かめます。
        </p>
        <p>
          動画・再生リスト・登録チャンネル・コメント・メンバーシップ・アナリティクスは読みません。YouTube への投稿・編集・削除・設定の変更も、一切しません。
        </p>
        <p>
          ログインの仕組み（Google の Firebase Authentication）は、Google アカウントの基本の情報（アカウントの ID・メールアドレス・表示名・プロフィール写真）を受け取ります。
          島が使うのはアカウントの ID だけです。メールアドレス・表示名・プロフィール写真は使いません。島のデータベースにも記録（ログ）にも書かず、島にも出しません。島に出す名前とアイコンは、YouTube のハンドル（無ければチャンネル名）とチャンネルアイコンだけです。
        </p>
      </Panel>

      <Panel>
        <h2>何に使うか</h2>
        <ul>
          <li>
            配信のライブチャットのコメントやスーパーチャットと、同じ人かどうかをチャンネルIDで結びます。島のキャラクターやカードを、あなたのものとして見せるためです
          </li>
          <li>島に貼った付箋・出した企画・投票を、端末を変えても、あなたのものとして扱います</li>
          <li>「出す」と選んだときだけ、島の上に名前とアイコンを出します</li>
          <li>
            {TIP_PLACE}で{TIP_NAME}を届けたときは、名前・数・メッセージを、配信のアラートと配信のチャットに出します。額（1{TIP_NAME}＝1円）は、応援の記録（投げ銭の台帳・月ごとのふりかえり・貯金箱）に入れます
          </li>
        </ul>
        <p>
          広告には使いません。売りません。汎用の AI や機械学習のモデルを作ったり鍛えたりするためにも使いません。
        </p>
      </Panel>

      <Panel>
        <h2>何を保存するか</h2>
        <p>Google の Firebase（Google Cloud）のデータベースに、ログインしたアカウントごとに1つ、次のものを保存します。</p>
        <ul>
          {STORED.map((s) => (
            <li key={s.field}>{s.ja}</li>
          ))}
        </ul>
        <p>ほかに、次のものも残ります。</p>
        <ul>
          <li>Firebase Authentication のログインの記録（アカウントの ID・メールアドレス・表示名・プロフィール写真・ログインした時刻）。Google の仕組みの中の記録で、島が使うのはアカウントの ID だけです</li>
          <li>
            ログインしたまま貼った付箋・出した企画・投票・ハートには、アカウントの ID が付きます。付箋と企画には、そのときの名前も付きます
          </li>
          <li>
            名前かアイコンを出すと選んだ人は、島のページを開いているあいだ、いま見ているページ・島の上の位置・時刻を置きます。ほかの人の画面にあなたの姿を出すためで、ページを離れると消します
          </li>
          <li>
            保存したチャンネルIDで、公開されているハンドルとアイコンを YouTube から取り直して保存することがあります。このときは運営の側の YouTube の許可を使い、あなたの許可は使いません
          </li>
          <li>
            応援所の道のりの数 … 応援所で、どの段（開いた・ログイン・金額・たしかめる・支払い・困ったとき など）まで進んだ人が1日に何人いたか。残すのは日ごとの人数だけで、誰が進んだかは残しません。同じ端末を1日1回だけ数えるために、端末ごとのランダムな ID をその日の印にだけ使います。入力した中身や画面の録画は集めません
          </li>
          <li>
            島に着いた数と、YouTube へ出た数 … 最初に開いたページと、どこから来たかの種類（検索・AI・YouTube・そのほかのサイト・分からない、の5つ）ごとに、島に着いた人と YouTube へのリンクを押した人が1日に何人いたか。残すのは日ごとの人数だけで、誰が来たかは残しません。検索した言葉や、前に見ていたページの URL は送りません。同じ端末を1日1回だけ数えるために、端末ごとのランダムな ID を別の字に変えた印を置き、数日で消します
          </li>
          <li>
            ページの入口が見えた数と、押した数 … 島のページのどこにあるリンクやボタンが、何人の画面に出て、何人が押したか。トップページの次にどこへ行ったか。島のくらしを開く・思い出の場面を見る・ログインする、のそれぞれまで進んだ人が何人いたか。初めて来た人か、前から来ている人か（検索から来た初めての人・最近来た人・前から来ている人、の3つ）。残すのは日ごとの人数だけで、誰が何を見て何を押したかは残しません。同じ人を1日1回だけ数えるための覚え書きは、あなたのブラウザの中だけに置きます。送りすぎを止めるために、その端末がその日に何回送ったかの回数だけを、ID を別の字に変えた印に置き、数日で消します
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>{TIP_NAME}で保存するもの</h2>
        <p>
          {TIP_NAME}の支払いは、Stripe（決済の会社）の支払いの画面で行います。支払いが済むと、1回ごとに、次のものを Google の Firebase（Google Cloud）のデータベースに保存します。
        </p>
        <ul>
          {TIP_STORED.map((s) => (
            <li key={s.field}>{s.ja}</li>
          ))}
        </ul>
        <p>ほかに、次のものも残ります。</p>
        <ul>
          <li>配信のアラートに出すための1枚に、名前・額・メッセージ・時刻（新しいものから20件まで）。アカウントの ID とチャンネルID は入れません</li>
          <li>毎晩、投げ銭の台帳（スパチャ・Doneru と1つにした記録）に、チャンネルID・名前・額・手数料を引いた額・時刻と、そのとき配信していた回を写します</li>
          <li>
            支払いの画面を作るときに、額・アカウントの ID・チャンネルID・名前・メッセージ・選んだ演出・キャラクターの希望を Stripe に渡します。Stripe の支払いの記録にも残ります
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>島のくらし（遊び）で保存するもの</h2>
        <p>
          ログインして表紙の島で遊ぶと、アカウントごとに1つ、次のものを Google の Firebase（Google Cloud）のデータベースに保存します。
        </p>
        <ul>
          {LIFE_STORED.map((s) => (
            <li key={s.fields}>{s.ja}</li>
          ))}
        </ul>
        <p>ほかに、次のものも残ります。</p>
        <ul>
          <li>
            ジュエルの台帳（付いた数・出どころ・付いた日・消える日・使った数）。{TIP_NAME}で付く分には、その支払いの Stripe の ID を付けます（返金のときに取り消すため）
          </li>
          <li>市場に出した品（品・数・値段・出した時刻）。売った人と買った人の名前は、互いに見えません</li>
          <li>
            島を歩く姿の印（キャラクターの番号・島の上の位置と向き・歩いているか・手に持つもの・連れているペット・時刻）。描いたキャラクターを持つ人が、ログインして島を歩いているあいだだけ、アカウントごとに1つ書きます。歩くのをやめると姿は消え、最後の1つが、次に歩くまで残ります
          </li>
        </ul>
        <p>島のみんなで数える数（料理・旅・外食・撮影・採集・動画。施設や名所を開くため）は、誰がしたかを残さず、数だけを残します。</p>
      </Panel>

      <Panel>
        <h2>あやとにだけ送ったもの</h2>
        <p>
          応援所の「あやとにだけ送る」から送ると、ログインしていなくても、次のものを Google の Firebase（Google Cloud）のデータベースに保存します。支払い・返金・アカウントの困りごとに、あやとが返事をするためにだけ使います。
        </p>
        <ul>
          <li>書いたことと、名前（書いたときだけ。ログインしていれば島に出す名前）</li>
          <li>返事を受け取るメールアドレス（書いたときだけ）</li>
          <li>
            この端末のようす（端末の種類・ブラウザ・困っていた画面・エラーの種類）。「添える」を選んだときだけで、決まった言葉から選んだものだけを送ります。ブラウザの細かい情報や、入力した中身は送りません
          </li>
          <li>
            端末ごとのランダムな ID と、ログインしていればアカウントの ID（1日に送れる数の歯止めと、返事を「じぶんのこと」に出すため）
          </li>
        </ul>
        <p>
          読むのは、あやと（島の運営）だけです。片づけたら、メールアドレスとこの端末のようすを消します。パスワード・カードの番号・確認コードは受け取りません（書いてあると送れません）。
        </p>
      </Panel>

      <Panel>
        <h2>保存しないもの</h2>
        <ul>
          <li>
            Google の OAuth のアクセストークン。ログインの直後に島のサーバーへ HTTPS で送り、島のためのものかを Google に確かめてから、上の4つを読むためにだけ使って、捨てます。データベースにもログにも書きません
          </li>
          <li>リフレッシュトークン。オフラインアクセスを求めていないので、受け取りません</li>
          <li>上の4つ以外の、YouTube の情報</li>
          <li>Google アカウントのパスワード。島には届きません</li>
          <li>カードの番号・有効期限・セキュリティコード。{TIP_NAME}のカードの情報は Stripe の支払いの画面で入力し、島には届きません</li>
        </ul>
      </Panel>

      <Panel>
        <h2>誰に見えるか</h2>
        <ul>
          <li>
            ほかの人に見えるのは、あなたが「出す」と選んだ名前（呼び名を入れていれば呼び名）とアイコンです。はじめは、どちらも出しません
          </li>
          <li>出すと選ぶと、いま島にいることと、どのページを見ているかも、ほかの人の画面に出ます</li>
          <li>
            描いたキャラクターを持つ人が、ログインして島を歩くと、あなたのキャラクターが歩いている姿（位置・手に持つもの・連れているペット）が、同じように自分のキャラクターで島を歩いている人の画面に出ます。名前とアイコンは付けません。「名前を島に出す」「アイコンを島に出す」の選択にかかわらず出ます
          </li>
          <li>
            {TIP_NAME}を届けると、名前（ハンドル。無ければチャンネル名）・数・メッセージが、配信のアラートと配信のチャットに出て、配信を見ている人に見えます。島に名前を出すかどうかの選択にかかわらず出ます。チャットの1行は、島のチャンネル「あやと島案内鳥」が書き、YouTube に残ります
          </li>
          <li>月ごとのふりかえりの応援の順位に、名前と、その月の応援の額（スパチャ・Doneru と合わせたもの）が出ることがあります</li>
          <li>
            ログインしたまま付箋を貼ったり企画を出したりすると、書き手として島の名前（ハンドル。無ければチャンネル名。どちらも無ければ「名無しさん」）が付き、誰でも読めます
          </li>
          <li>チャンネルID と、Google アカウントのメールアドレス・表示名・プロフィール写真は、ほかの人に見せません</li>
          <li>「あやとにだけ送る」で送ったものは、ほかの人の画面に出ません</li>
          <li>本人の記録（「何を保存するか」の最初の一覧）は、ブラウザから直接は読めません。読めるのは島のサーバーと、島の運営だけです</li>
          <li>
            売りません。支払いのために Stripe に渡すもの（下の「Stripe と Google に渡るもの」）のほかは、ほかの会社や人に渡しません。保存しているのは Google（Firebase・Google Cloud）の上です。毎晩の手入れ（バックアップやアイコンの取り直し）は GitHub Actions の上で動かしていて、そのあいだだけそこで読みます
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>Stripe と Google に渡るもの</h2>
        <ul>
          <li>
            Stripe（{TIP_NAME}の支払い） … 支払いの画面で入力したもの（カードの情報など）と、額・アカウントの ID・チャンネルID・名前・メッセージ・選んだ演出・キャラクターの希望。扱いは
            <Out href={STRIPE_PRIVACY}>Stripe のプライバシーポリシー</Out>
            のとおりです
          </li>
          <li>
            Google（ログイン・データの置き場・YouTube） … ログインのときの Google アカウントの基本の情報と、上の「何を保存するか」「{TIP_NAME}で保存するもの」「島のくらし（遊び）で保存するもの」（Firebase・Google Cloud の上に置きます）。{TIP_NAME}の配信のチャットの1行は、YouTube に書きます。扱いは
            <Out href={GOOGLE_PRIVACY}>Google のプライバシーポリシー</Out>
            のとおりです
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>いつまで置いておくか</h2>
        <ul>
          <li>消してほしいと言われるまで置きます。期限で消えることはありません。例外は、島に着いた数・YouTube へ出た数・入口が見えた数と押した数を数えるための印で、数日で消します</li>
          <li>
            毎晩のバックアップ（Google Cloud）にも写しが入り、写しは90日で消えます。消したあとも、最長90日はバックアップに残ります
          </li>
          <li>ログアウトしても、保存したものは消えません。ログアウトは、その端末でのログインを終えるだけです</li>
        </ul>
      </Panel>

      <Panel>
        <h2>やめたいとき・消したいとき</h2>
        <ul>
          <li>
            名前とアイコンを隠す …{" "}
            <Link href="/me" prefetch={false}>
              じぶんのこと
            </Link>
            の「名前とアイコンを、島に出すか」で、出すのをやめます
          </li>
          <li>
            島への許可を取り消す … Google アカウントの
            <Out href={REVOKE}>サードパーティ製のアプリとサービス</Out>
            から、いつでも取り消せます
          </li>
          <li>
            保存したものを消す … 島の中には、まだ自分で消すボタンがありません。下の「お問い合わせ」のメールに、ログインに使ったチャンネルの名前かハンドルを添えて「あやと島のデータを消して」と書いてください。確かめたうえで、上の「何を保存するか」の本人の記録と Firebase のログインの記録を消し、付箋・企画・投票・ハートに付いたアカウントの ID と名前も消します
          </li>
          <li>
            {TIP_NAME}の記録を消す … 同じメールに書いてください。確かめたうえで、島の記録から名前・メッセージ・キャラクターの希望・アカウントの ID・チャンネルID を消します。額・時刻・Stripe の支払いの ID は、返金と払い戻しの請求に答えるために残します。Stripe に残る記録は、Stripe のプライバシーポリシーのとおりに扱われます
          </li>
          <li>「あやとにだけ送る」で送ったものを消す … 同じメールに書いてください。確かめたうえで消します</li>
          <li>
            島のくらしの記録を消す … 同じメールに書いてください。確かめたうえで、上の「島のくらし（遊び）で保存するもの」（ジュエルの台帳と、島を歩く姿の印を含みます）を消します。島のみんなで数えた数は、誰のものかが分からないので残ります
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>ブラウザに置くもの</h2>
        <ul>
          <li>この端末でログインしたことがある印と、アカウントの ID。ログアウトすると消えます</li>
          <li>Google のログインの状態（Firebase Authentication が、ブラウザの保存領域に置きます）</li>
          <li>
            ログインしなくても置くもの … 端末ごとのランダムな ID（1人1票と、書き込みの回数の歯止めと、応援所の道のりと、島に着いた数・YouTube へ出た数を1日1回だけ数えるため）と、押したハート・選んだ票・来た日・その日に最初に開いたページと時刻・どこから来たかの種類・YouTube へのリンクを押したか・初めて来た日・その日に見えた入口と押した入口（日が替わると消えます）などの覚え書き
          </li>
          <li>島の前の住所から移ってきたときだけ、その前にいたサイトの名前（ページの URL は含みません）。どこから来たかの種類を決めたら消します</li>
          <li>{TIP_NAME}の打ちかけの数とメッセージ（支払いの画面から戻ったときに、打ち直さないため）。そのタブを閉じると消えます</li>
          <li>島のくらしの案内をどこまで見たかと、島で見たものの覚え書き</li>
        </ul>
        <p>外の会社のアクセス解析や、広告の仕組みは使っていません。どれも、ブラウザの設定から消せます。</p>
      </Panel>

      <Panel>
        <h2>Google のユーザーデータ</h2>
        <p>Google のログインと、YouTube を読むだけの許可で受け取るものについて、上に書いたことを5つにまとめます。</p>
        <ul>
          <li>
            <b>受け取るもの</b> … Google の同意画面でお願いするのは、ログインの基本の情報（アカウントの ID・メールアドレス・表示名・プロフィール写真。Firebase Authentication が求めます）と、YouTube を読むだけの許可（
            <code>{SCOPE}</code>）です。YouTube からは、あなた自身のチャンネルのチャンネルID・ハンドル・チャンネル名・チャンネルアイコンの画像 URL だけを読みます
          </li>
          <li>
            <b>使いかた</b> … 島のアカウントをあなたのチャンネルに結び、キャラクター・カード・{TIP_NAME}・付箋や企画をあなたのものとして見せ、出すと選んだときだけ名前とアイコンを出すためにだけ使います。広告には使わず、売らず、汎用の AI や機械学習のモデルを作ったり鍛えたりするためにも使いません
          </li>
          <li>
            <b>渡す先</b> … 売りません。ほかの会社に渡すのは、{TIP_NAME}を届けるときに、その支払いのために Stripe へ渡すチャンネルID と名前だけです。置き場は Google（Firebase・Google Cloud）で、毎晩の手入れは GitHub Actions の上で動きます。ほかの人に見えるものは、上の「誰に見えるか」のとおりです
          </li>
          <li>
            <b>守りかた</b> … 島との通信は、すべて HTTPS です。アクセストークンは、島のコードがページのメモリにだけ持ち、ブラウザの保存領域には書きません。島のサーバーは、島のためのものかを Google に確かめてから上の4つを読むのに使い、データベースにもログにも書かずに捨てます。本人の記録は、データベースのルールでブラウザからの読み書きをすべて断っていて、読めるのは島のサーバーと島の運営だけです。島のサーバーは、ログインのたびに届く Google アカウントの情報からアカウントの ID だけを取り出し、メールアドレス・表示名・プロフィール写真はその場で捨てます。バックアップは、公開されない置き場（Google Cloud の BigQuery）に置きます
          </li>
          <li>
            <b>置いておく期間と消しかた</b> … アクセストークンもリフレッシュトークンも置きません。チャンネルの4つと Firebase のログインの記録は、消してほしいと言われるまで置き、バックアップの写しは90日で消えます。消したいときは、下の「お問い合わせ」のメールへ。島への許可は、Google アカウントの
            <Out href={REVOKE}>サードパーティ製のアプリとサービス</Out>
            から、いつでも取り消せます
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>Google のポリシー</h2>
        <p>
          {SITE.name}が Google の API から受け取った情報の使いかたと、ほかのアプリへの受け渡しは、Limited Use の要件を含む{" "}
          <Out href={USER_DATA_POLICY}>Google API Services User Data Policy</Out> に従います。
        </p>
        <p>
          {SITE.name}は YouTube API サービスを使っています。
          <Out href={YT_TERMS}>YouTube 利用規約</Out>と
          <Out href={GOOGLE_PRIVACY}>Google のプライバシーポリシー</Out>
          もご覧ください。
        </p>
      </Panel>

      <Panel>
        <h2>このページを変えるとき</h2>
        <p>中身を変えたときは、いちばん上の「最終更新」の日付を変えます。</p>
      </Panel>

      <Panel>
        <h2>お問い合わせ</h2>
        <p>
          このページのことや、保存している情報を見たい・消してほしいときは、
          <a href={`mailto:${OPERATOR.mail}`}>{OPERATOR.mail}</a>
          にメールしてください。ログインに使ったチャンネルの名前かハンドルを書いてもらえると、どの記録かが分かります。
          <Out href={CONTACT}>あやとの YouTube チャンネル</Out>
          の配信のチャットや動画のコメントでも受けますが、コメントは誰でも読めるので、メールアドレスなどは書かないでください。
        </p>
      </Panel>
    </>
  );
}

function English() {
  return (
    <section lang="en" id="en" aria-labelledby="ppol-en" className="ppol-en">
      <Panel>
        <h2 id="ppol-en">Privacy Policy (English)</h2>
        <p>
          How {NAME_EN} (<span lang="ja">{SITE.name}</span>, {SITE.url}) handles the information it
          receives when you sign in with YouTube and when you send a tip on the island. This is the English version of
          the policy above.
        </p>
        <p>
          Last updated: <time dateTime={UPDATED}>{UPDATED_EN}</time>
        </p>
      </Panel>

      <Panel>
        <h2>What we read when you sign in</h2>
        <p>
          When you press &ldquo;<span lang="ja">YouTubeでログイン</span>&rdquo; (Sign in with YouTube), Google&rsquo;s consent screen asks you for
          read-only access to YouTube (<code>{SCOPE}</code>). Right after you sign in, we read these four things about
          your own channel:
        </p>
        <ul>
          <li>Channel ID</li>
          <li>Handle (the name that starts with @)</li>
          <li>Channel name</li>
          <li>Channel icon URL</li>
        </ul>
        <p>
          Only our server makes this request, once each time you sign in (once more if YouTube was busy and you press
          &ldquo;<span lang="ja">もう一度たしかめる</span>&rdquo;, try again). Before it does, it asks Google to confirm that
          the access you granted was issued to {NAME_EN}.
        </p>
        <p>
          We do not read your videos, playlists, subscriptions, comments, memberships or analytics. We never post, edit,
          delete or change anything on YouTube.
        </p>
        <p>
          Sign-in itself runs on Google&rsquo;s Firebase Authentication, which receives your Google account&rsquo;s basic
          profile: account ID, email address, display name and profile photo. The island uses only the account ID. We do not
          use your email address, display name or profile photo: we never write them to the island&rsquo;s database or
          logs, and never show them on the island. The only name and icon the island shows
          are your YouTube handle (or, if there is none, your channel name) and your channel icon.
        </p>
      </Panel>

      <Panel>
        <h2>How we use it</h2>
        <ul>
          <li>
            To link you, by channel ID, with your live chat messages and Super Chats on Ayato&rsquo;s streams, so that
            your island character and cards show as yours
          </li>
          <li>To keep the sticky notes, plan ideas and votes you post as yours, on any device</li>
          <li>To show your name and icon on the island, only if you choose to</li>
          <li>
            When you send a tip on the island, to show your name, the amount and your message in the stream&rsquo;s
            alert and live chat, and to add the amount to our records of support (the tip ledger, the monthly review
            and the island&rsquo;s piggy bank)
          </li>
        </ul>
        <p>
          We do not use it for advertising and we do not sell it. We do not use it to develop or train generalized AI
          or machine learning models.
        </p>
      </Panel>

      <Panel>
        <h2>What we store</h2>
        <p>In Google&rsquo;s Firebase (Google Cloud) database, one record per signed-in account, containing:</p>
        <ul>
          {STORED.map((s) => (
            <li key={s.field}>{s.en}</li>
          ))}
        </ul>
        <p>We also keep:</p>
        <ul>
          <li>
            Firebase Authentication&rsquo;s sign-in record (account ID, email address, display name, profile photo and
            sign-in times). This record is kept inside Google&rsquo;s system, and the island uses only the account ID
            from it
          </li>
          <li>
            Your account ID on the sticky notes, plan ideas, votes and hearts you post while signed in. Sticky notes and
            plan ideas also keep the name you had at the time
          </li>
          <li>
            If you chose to show your name or icon: while you have the island open, the page you are on, your position
            on the island map and the time, so that other visitors can see you there. We remove it when you leave the
            page
          </li>
          <li>
            Your current public handle and channel icon, which we may look up again on YouTube with your stored channel
            ID and save. This uses our own YouTube credentials, not your permission
          </li>
          <li>
            Counts for the support page: how many people reached each step (opened, signed in, amount, confirm,
            checkout, help and so on) on each day. We keep only the daily number of people, not who they were. To count
            a device once a day, we use its random device ID only as that day&rsquo;s mark. We do not collect what you
            type, and we do not record your screen
          </li>
          <li>
            Counts of arrivals and of visits to YouTube: for each page people first opened and each kind of place they
            came from (search, AI, YouTube, another site, or unknown), how many people arrived and how many followed a
            link to YouTube on each day. We keep only the daily number of people, not who they were. We do not send the
            words you searched for or the address of the page you came from. To count a device once a day, we keep a mark
            made by scrambling its random device ID, and delete it within a few days
          </li>
          <li>
            Counts of links and buttons: how many people had each group of links or buttons on their screen and how many
            pressed it, where people went next from the top page, and how many people opened the game, saw a memory scene
            or signed in on each day. We split these by three groups: first came from search, came recently, or have been
            coming for a while. We keep only the daily number of people, not who saw or pressed what. The notes we use to
            count a person once a day stay in your browser. To stop too many requests, we keep only how many times a
            device sent counts that day, under a mark made by scrambling its random device ID, and delete it within a few
            days
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>What we store for a tip</h2>
        <p>
          Tips (called &ldquo;{TIP_NAME}&rdquo; on the support page {TIP_PLACE}; 1 {TIP_NAME} = 1 yen) are paid on the checkout
          page of Stripe (our payment provider). When a payment is completed, we store
          the following for each tip in Google&rsquo;s Firebase (Google Cloud) database:
        </p>
        <ul>
          {TIP_STORED.map((s) => (
            <li key={s.field}>{s.en}</li>
          ))}
        </ul>
        <p>We also keep:</p>
        <ul>
          <li>
            The name, amount, message and time (up to the latest 20 tips) in the record the stream&rsquo;s alert reads.
            It does not contain your account ID or channel ID
          </li>
          <li>
            Each night, a copy of your channel ID, name, amount, amount after fees, time and the stream that was live
            at the time, in our tip ledger (one record with Super Chats and Doneru)
          </li>
          <li>
            When we create the checkout page, we send the amount, your account ID, channel ID, name, message, the
            effect you chose and your wishes for your character to Stripe. They also remain in Stripe&rsquo;s payment records
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>What we store when you play on the island</h2>
        <p>
          When you sign in and play on the island on the front page, we store one record per account in Google&rsquo;s
          Firebase (Google Cloud) database, with:
        </p>
        <ul>
          {LIFE_STORED.map((s) => (
            <li key={s.fields}>{s.en}</li>
          ))}
        </ul>
        <p>We also keep:</p>
        <ul>
          <li>
            Your jewel ledger (how many, where they came from, when they were given, when they expire, and how many you
            used). Jewels given with a {TIP_NAME} carry that payment&rsquo;s Stripe ID, so that we can take them back on a refund
          </li>
          <li>What you put up at the market (item, quantity, price and time). Sellers and buyers cannot see each other&rsquo;s names</li>
          <li>
            A mark of your walking figure (your character&rsquo;s ID, its position and direction on the island, whether it is
            walking, what it holds, the pet with it, and the time). We write it only while you walk on the island signed in
            and have a drawn character, one mark per account. When you stop, your figure disappears, and the last mark stays
            until you walk again
          </li>
        </ul>
        <p>
          The island&rsquo;s shared counts (dishes, trips, meals out, photo shoots, gathering and videos, which open facilities and
          landmarks) keep only the numbers, not who did it.
        </p>
      </Panel>

      <Panel>
        <h2>Messages to Ayato only</h2>
        <p>
          When you send a message with &ldquo;<span lang="ja">あやとにだけ送る</span>&rdquo; (send to Ayato only) on the
          support page, signed in or not, we store the following in Google&rsquo;s Firebase (Google Cloud) database. We
          use it only so that Ayato can answer questions about payments, refunds and accounts.
        </p>
        <ul>
          <li>What you wrote, and your name (only if you gave one; if you are signed in, your island name)</li>
          <li>The email address for our reply (only if you gave one)</li>
          <li>
            About this device (device type, browser, the screen you were stuck on, the kind of error), only if you
            chose to add it. Only fixed words are sent, never your browser&rsquo;s full details or anything you typed
          </li>
          <li>
            Your random device ID, and your account ID if you are signed in (to limit how many messages can be sent a
            day, and to show our reply on your page)
          </li>
        </ul>
        <p>
          Only Ayato (who runs the island) reads it. When it is dealt with, we delete the email address and the device
          details. We do not accept passwords, card numbers or verification codes (a message containing one cannot be
          sent).
        </p>
      </Panel>

      <Panel>
        <h2>What we do not store</h2>
        <ul>
          <li>
            Your Google OAuth access token. It is sent to our server over HTTPS right after you sign in, checked with
            Google to confirm it was issued to {NAME_EN}, used only to read the four items above, and then discarded.
            It is never written to our database or to logs
          </li>
          <li>A refresh token. We do not ask for offline access, so we never receive one</li>
          <li>Any YouTube data other than the four items above</li>
          <li>Your Google password. It never reaches us</li>
          <li>
            Your card number, expiry date or security code. You enter your card details for a tip on Stripe&rsquo;s
            checkout page, and they never reach us
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>Who can see it</h2>
        <ul>
          <li>
            Other visitors see only the name (or your nickname, if you set one) and the icon you chose to show. Both
            are hidden until you turn them on
          </li>
          <li>If you show them, other visitors can also see that you are on the island and which page you are viewing</li>
          <li>
            If you have a drawn character and walk on the island signed in, your character&rsquo;s walking figure (its position,
            what it holds and the pet with it) appears to others who are walking there with their own characters. It carries no
            name or icon. This happens whether or not you chose to show your name or icon on the island
          </li>
          <li>
            When you send a tip, your name (your handle; if there is none, your channel name), the amount and your
            message appear in the stream&rsquo;s alert and live chat, and everyone watching the stream can see them.
            This happens whether or not you chose to show your name on the island. The chat message is posted by our
            own channel, &ldquo;<span lang="ja">あやと島案内鳥</span>&rdquo;, and stays on YouTube
          </li>
          <li>
            Your name and your support for the month (together with Super Chats and Doneru) may appear in the ranking
            of the monthly review
          </li>
          <li>
            Sticky notes and plan ideas you post while signed in carry your island name (your handle; if there is none,
            your channel name; if neither exists, &ldquo;Nanashi-san&rdquo;, meaning &ldquo;no name&rdquo;) as the
            author, and anyone can read them
          </li>
          <li>
            We never show your channel ID, or your Google account&rsquo;s email address, display name or profile photo, to
            other visitors
          </li>
          <li>What you send with &ldquo;send to Ayato only&rdquo; is never shown to other visitors</li>
          <li>
            Your account record (the first list under &ldquo;What we store&rdquo;) cannot be read directly from
            browsers. Only our server and the people who run {NAME_EN} can
          </li>
          <li>
            We do not sell your data. We do not give it to other companies or people, except what we send to Stripe for
            payments (see &ldquo;Sent to Stripe and Google&rdquo; below). It is stored on Google (Firebase and
            Google Cloud). Our nightly maintenance jobs (backups and refreshing icons) run on GitHub Actions and read it
            there while they run
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>Sent to Stripe and Google</h2>
        <ul>
          <li>
            Stripe (tip payments): what you enter on the checkout page (such as your card details), and the amount,
            your account ID, channel ID, name, message, the effect you chose and your wishes for your character. <Out href={STRIPE_PRIVACY}>Stripe Privacy Policy</Out>
          </li>
          <li>
            Google (sign-in, where we store data, and YouTube): your Google account&rsquo;s basic profile at sign-in,
            and everything listed under &ldquo;What we store&rdquo;, &ldquo;What we store for a tip&rdquo; and &ldquo;What we store when you play on the island&rdquo; (kept on Firebase and Google Cloud). The live chat message for a tip is posted on YouTube.{" "}
            <Out href={GOOGLE_PRIVACY}>Google Privacy Policy</Out>
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>How long we keep it</h2>
        <ul>
          <li>
            Until you ask us to delete it. It does not expire on its own. The one exception is the marks we use to count
            arrivals, visits to YouTube, and links and buttons, which we delete within a few days
          </li>
          <li>
            A copy goes into our nightly backup (Google Cloud), and each copy is deleted after 90 days. After we delete
            your data, it may remain in backups for up to 90 days
          </li>
          <li>Signing out does not delete anything. It only ends your sign-in on that device</li>
        </ul>
      </Panel>

      <Panel>
        <h2>How to stop, and how to delete</h2>
        <ul>
          <li>
            Hide your name and icon: on{" "}
            <Link href="/me" prefetch={false} lang="ja">
              じぶんのこと
            </Link>{" "}
            (My page), under &ldquo;<span lang="ja">名前とアイコンを、島に出すか</span>&rdquo; (whether to show your
            name and icon), turn them off
          </li>
          <li>
            Revoke our access: at any time, in your Google Account under{" "}
            <Out href={REVOKE}>Third-party apps &amp; services</Out>
          </li>
          <li>
            Delete your data: there is no delete button on the island yet. Email us (see &ldquo;Contact&rdquo; below) with the
            name or handle of the channel you signed in with, and say you want your {NAME_EN} data deleted. After checking, we delete your record listed
            under &ldquo;What we store&rdquo; and your Firebase sign-in record, and remove your account ID and name from
            your sticky notes, plan ideas, votes and hearts
          </li>
          <li>
            Delete your tip records: email us at the same address. After checking, we delete your name, message,
            wishes for your character, account ID and channel ID from our tip records. We keep the amount, the time and the Stripe payment ID so
            that we can answer refunds and chargebacks. What remains at Stripe is handled under Stripe&rsquo;s privacy
            policy
          </li>
          <li>Delete a message you sent to Ayato only: email us at the same address. After checking, we delete it</li>
          <li>
            Delete your island play records: email us at the same address. After checking, we delete what is listed under
            &ldquo;What we store when you play on the island&rdquo; (including your jewel ledger and the mark of your walking
            figure). The island&rsquo;s shared counts stay, because they do not say who did what
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>What we keep in your browser</h2>
        <ul>
          <li>A mark that you have signed in on this device, with your account ID. It is removed when you sign out</li>
          <li>Your sign-in session, kept by Firebase Authentication in your browser&rsquo;s storage</li>
          <li>
            Even without signing in: a random ID for this device (for one vote per person, limits on posting, and
            counting the support page&rsquo;s steps, arrivals and visits to YouTube once a day), and
            small notes such as the hearts you pressed, the votes you chose, the days you visited, the first page
            you opened that day and when, the kind of place you came from, whether you followed a link to YouTube, the
            day you first came, and which links you saw and pressed that day (cleared when the day changes)
          </li>
          <li>
            Only when you were moved here from the island&rsquo;s old address: the name of the site you were on before
            that (not the page address). We remove it once we have worked out the kind of place you came from
          </li>
          <li>
            The amount and message of a tip you started (so you do not have to type them again when you come back from
            the checkout page). They are removed when you close that tab
          </li>
          <li>How far you have gone in the island&rsquo;s guide, and notes on what you have seen on the island</li>
        </ul>
        <p>We do not use other companies&rsquo; analytics tools or any advertising tools. You can clear all of this in your browser settings.</p>
      </Panel>

      <Panel>
        <h2>Google user data</h2>
        <p>
          A summary, in five parts, of what we receive through Google sign-in and the read-only YouTube permission.
        </p>
        <ul>
          <li>
            <b>Data accessed:</b> Google&rsquo;s consent screen asks for basic sign-in information (your Google account
            ID, email address, display name and profile photo, requested by Firebase Authentication) and read-only
            access to YouTube (<code>{SCOPE}</code>). From YouTube we read only your own channel&rsquo;s channel ID,
            handle, channel name and channel icon URL
          </li>
          <li>
            <b>Data use:</b> only to link your island account to your own channel, so that your character, cards,
            tips, sticky notes and plan ideas show as yours, and to show your name and icon on the island if you
            choose to. We never use it for advertising, never sell it, and never use it to develop or train
            generalized AI or machine learning models
          </li>
          <li>
            <b>Data sharing:</b> we do not sell it. The only other company we give it to is Stripe, which receives
            your channel ID and name with a tip you send, to process that payment. It is stored on Google (Firebase
            and Google Cloud), and our nightly maintenance runs on GitHub Actions. What other visitors can see is
            listed under &ldquo;Who can see it&rdquo;
          </li>
          <li>
            <b>Data protection:</b> all traffic to the island uses HTTPS. The island&rsquo;s code keeps your access
            token only in the page&rsquo;s memory and never writes it to browser storage. Our server checks with
            Google that it was issued to {NAME_EN}, uses it to read the four items above, and discards it without
            writing it to our database or logs. Our database rules refuse every read and write of your account
            record from browsers, so only our server and the people who run {NAME_EN} can read it. From each sign-in,
            our server keeps only your account ID and discards your email address, display name and profile photo at
            once. Backups are kept in a non-public store (BigQuery on Google Cloud)
          </li>
          <li>
            <b>Data retention and deletion:</b> we keep neither access tokens nor refresh tokens. We keep the four
            channel items and your Firebase sign-in record until you ask us to delete them, and backup copies are
            deleted after 90 days. To delete them, email us (see &ldquo;Contact&rdquo;). You can revoke our access at
            any time in your Google Account under <Out href={REVOKE}>Third-party apps &amp; services</Out>
          </li>
        </ul>
      </Panel>

      <Panel>
        <h2>Google&rsquo;s policies</h2>
        <p>
          {NAME_EN}&rsquo;s use and transfer to any other app of information received from Google APIs will adhere to{" "}
          <Out href={USER_DATA_POLICY}>Google API Services User Data Policy</Out>, including the Limited Use
          requirements.
        </p>
        <p>
          {NAME_EN} uses YouTube API Services. See also the <Out href={YT_TERMS}>YouTube Terms of Service</Out> and
          the <Out href={GOOGLE_PRIVACY}>Google Privacy Policy</Out>.
        </p>
      </Panel>

      <Panel>
        <h2>Changes to this policy</h2>
        <p>When we change this page, we update the &ldquo;Last updated&rdquo; date.</p>
      </Panel>

      <Panel>
        <h2>Contact</h2>
        <p>
          For questions about this page, or to see or delete your data, email{" "}
          <a href={`mailto:${OPERATOR.mail}`}>{OPERATOR.mail}</a>. Tell us the name or handle of the
          channel you signed in with so we can find your record. You can also write in the live chat or a video
          comment on <Out href={CONTACT}>Ayato&rsquo;s YouTube channel</Out>, but comments are public, so please do
          not include your email address or other personal details there.
        </p>
      </Panel>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <PageShell crumbs={[{ label: "プライバシーポリシー" }]}>
      {/* 読む字の柱を1本に決めるための包み（`privacy.css`）。
          1440px でも 1920px でも本文の1行が 79.2ch あって、PC で読む人だけが
          損をしていた。ここは面ごとの決めごとなので、島ぜんぶの `.panel` には触らない。 */}
      <div className="ppol">
        <PageHead
          title="プライバシーポリシー"
          lead={
            <>
              {SITE.name}（{SITE.url}）で YouTube のログインと{TIP_PLACE}の{TIP_NAME}（投げ銭）を使ったときに、何を受け取り、何を保存し、どう扱うか。{" "}
              <a className="phead-go" href="#en" lang="en" hrefLang="en">
                English
              </a>
            </>
          }
          meta={
            <p className="ppol-date">
              最終更新 <time dateTime={UPDATED}>{UPDATED_JA}</time>
            </p>
          }
        />

        <Japanese />
        <English />
      </div>
    </PageShell>
  );
}
