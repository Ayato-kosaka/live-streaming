/**
 * 島で受ける投げ銭（#1405。決定の記録 0017）。
 *
 * 口は3本。`islandApi.ts` からは振り分けだけで、中身はここに置く
 * （`fundDesk.ts` `cards.ts` と同じ形。あのファイルはもう長い）。
 *
 * - `POST /tip/checkout` … ログイン済みで、YouTube のチャンネルを結んだ人だけ。
 *   Stripe の支払い画面を作って URL を返す
 * - `POST /stripe/webhook` … Stripe だけ（署名で見分ける）。払い終わった知らせを
 *   `islandSiteTips` と `islandAlertFeed` に書く。本番の支払いで、**そのとき配信して
 *   いれば**、配信のチャットにチャンネル「あやと島案内鳥」として1行書く
 *   （決定の記録 0019）
 * - `GET /tip/status?session=…` … 払った本人だけ。届いたかを答える。Stripe で
 *   払い済みなのに記録が無ければ、**知らせと同じ1本（`recordPaid`）で書いてから**
 *   `recorded` を返す（決定の記録 0023）
 *
 * ## 書く道は1本（決定の記録 0023）
 *
 * 払われた1件を `islandSiteTips` に書くのは `recordPaid` だけ。呼ぶのは3か所
 * （知らせ・画面の確かめ・1時間ごとの照合 `tipReconcile.ts`）で、**3つとも同じ
 * 取引に入る**ので、どの順に何回来ても1件・豚は1回。照合だけは「知らせない」の
 * 札を渡す（アラートもチャットも鳴らさない）。
 *
 * **書けなかったら 5xx を返す。** Stripe は 2xx を受け取るまで送り直してくる
 * （3日）。200 を返して飲むと、払われたお金の記録がそこで消える。
 * ## 信じるもの・信じないもの
 *
 * - **名前もチャンネルも送らせない。** チャンネルは `islandUsers/{uid}.channelId`、
 *   名前はそこに並んでいるハンドル（無ければチャンネル名）を、口が引く
 *   （`docs/island-api.md` 7章「チャンネルを名乗らせない」）。読むのは `whoIs` で、
 *   `islandChannels`（配信で喋った人だけの名簿）は見ない——喋ったことのない人が
 *   名無しになるから。`islandUsers.name` は `POST /me` が YouTube の
 *   `channels?mine=true` から書いたもの（ハンドル > チャンネル名）
 * - **額は Stripe が知らせてきた額だけ。** 支払い画面を作るときに来た `yen` は
 *   Stripe に渡すだけで、どこにも控えない。払った額は Stripe が決める
 * - **知らせは生の本文で確かめる。** JSON にしてから確かめると、空白1つの違いで
 *   署名が合わなくなる（＝確かめを外したくなる）。だから `req.rawBody` を渡す
 *
 * ## テストの支払い（`livemode` が偽）
 *
 * **台帳にも豚にも、配信に出ている本番のアラートにも入れない**（`docs/island-money.md` 1章）。
 * 書くのは `islandSiteTips`（`livemode: false` の印つき）と、テスト用の合言葉の
 * `islandAlertFeed` だけ。テスト用の合言葉は `islandFundConfig/tip.testAlertboxId`。
 *
 * ## 鍵は本番とテストの2本まで（決定の記録 0029）
 *
 * 本番の鍵に替えたあとも、通しの確かめ（`tools/tip/tip_e2e.mjs`）がテストの支払いで回るように、
 * 鍵を2本まで持つ。**本番かテストかは、変数の名前ではなく鍵の字の頭で決める**（`tipKeys`）。
 * **テストの支払いになるのは、ID トークンに `tipTest: true` がある試しの人だけ**（`isTipTester`。
 * 付けられるのは Admin SDK だけ）。知らせはどちらの署名の秘密でも照らし、照らせた秘密の対の鍵の
 * 種類と知らせの `livemode` が違えば断る。
 *
 * ## ログに素性を出さない
 *
 * 名前・額・メッセージ・uid・チャンネルID・Stripe の ID を1文字も出さない。
 * 出すのは「何の知らせを、どう扱ったか」だけ（`fundDesk.ts` と同じ決め）。
 * 配信のチャットに書いた1行も出さない（名前・額・メッセージがそのまま入っている）。
 */

import {logger} from "firebase-functions";
import * as admin from "firebase-admin";
import Stripe from "stripe";
import {GuideSaid, liveChatId, sayOnLiveAsGuide} from "./liveChat";
import {verifiedClaims} from "./idToken";
/* 島のくらしのジュエル（決定の記録 0056）。**決まりの写しと台帳だけ**を読む
   （どちらも実行時に何も読み込まない1枚。遊びの中身はお金の道に引き込まない）。 */
import {SKIP, jewelsForTip} from "./game/rules.gen";
/* ジュエルの台帳は章の島でなく台帳の接頭辞で引く（V-G04-6・VM-2。章が変わっても同じ台帳） */
import {LEDGER_PREFIX} from "./game/v4/shape";
import {
  addTipGrant,
  cutTipGrant,
  readBook,
  revokeTipGrant,
} from "./game/ledger";

if (admin.apps.length === 0) admin.initializeApp();
const db = admin.firestore();

/* ---------------------------------------------------------------- 名前 */

/**
 * 投げ銭の呼び名（1円＝1ちゅ～る）・面の名前・掛け声。**視聴者さんに見える字は、ここから引く**
 * （配信のチャットの1行と、支払いの画面の品名）。あやとの決め（2026-11-28。#1469・#1477）。
 *
 * **画面の側にも同じ字が1か所ある**（`site/content/tip.ts`）。サイトと Functions は別々に配るので、
 * 片方から読めない。2か所が同じ字かは `functions/selftest/tip_selftest.mjs` が毎回突き合わせる。
 */
export const TIP_NAME = "ちゅ～る";
export const TIP_PLACE = "あやと配信の応援所";
export const TIP_CHEER = `ない${TIP_NAME}👏👏👏`;

/* ---------------------------------------------------------------- 配信エフェクト */

/**
 * 島の応援の配信エフェクト（決定の記録 0036・0038・0039。#1481）。**持ち主は
 * `site/content/tip.ts` の `TIP_EFFECTS`。ここは写し**（サイトと Functions は
 * 別々に配るので、片方から読めない）。2か所が同じかは
 * `functions/selftest/tip_selftest.mjs` の 3c が毎回突き合わせる（表と、
 * 額ごとの選べるもの・選ばなかったときの演出。ずれたら赤）。
 *
 * ここで使うのは、**支払いを作る口**（選べないものは 400）と**台帳を書く1本**
 * （Stripe が知らせてきた額で、もう一度確かめる）の2つ。
 */
export const TIP_EFFECTS = [
  {id: "heart", name: "ふわふわハート", from: 200},
  {id: "twinkle", name: "ふちのきらめき", from: 500},
  {id: "snow", name: "粉雪", from: 1000},
  {id: "starfall", name: "星のシャワー", from: 1000},
  {id: "meteor", name: "流れ星", from: 1000},
  {id: "blizzard", name: "雪のうず", from: 2000},
  {id: "fireworks", name: "大輪の花火", from: 5000},
  {id: "rainbow", name: "虹と紙吹雪", from: 5000},
  {id: "aurora", name: "オーロラと光の精", from: 10000},
  {id: "radiance", name: "後光と金の花びら", from: 10000},
] as const;

type TipEffect = (typeof TIP_EFFECTS)[number];

/**
 * その額の段の下の端（円）。200 円より下・読めない額は 0（演出の無い段）。
 * @param {number} yen 円
 * @return {number} 段の下の端
 */
const stepOf = (yen: number): number => {
  const y = Number.isFinite(yen) ? yen : 0;
  return TIP_EFFECTS.reduce<number>(
    (s, e) => (e.from <= y && e.from > s ? e.from : s), 0);
};

/**
 * その額で選べる演出（サイトの `choosableEffects` の写し。「その額までの
 * 段の演出から全部」。決定の記録 0039。替えるときは、サイトとここの2か所を
 * 同じに直す）。
 * @param {number} yen 円
 * @return {TipEffect[]} 選べる演出
 */
export const choosableEffects = (yen: number): TipEffect[] =>
  TIP_EFFECTS.filter((e) => e.from <= stepOf(yen));

/**
 * 選ばずに払った・知らない id のときの演出（サイトの `defaultEffect` の写し）。
 * @param {number} yen 円
 * @return {string | null} その額の段の、先に書いた演出の id。200 円より下は null
 */
export const defaultEffect = (yen: number): string | null =>
  TIP_EFFECTS.find((e) => e.from === stepOf(yen))?.id ?? null;

/**
 * 知っている演出の id か（台帳から読んだ字を確かめる。机の「もう一度出す」）。
 * @param {unknown} v 調べる字
 * @return {boolean} 知っている id なら true
 */
export const isTipEffect = (v: unknown): v is string =>
  typeof v === "string" && TIP_EFFECTS.some((e) => e.id === v);

/**
 * その額で選べる演出の id か。
 * @param {unknown} v 調べる字
 * @param {number} yen 円
 * @return {boolean} 選べるなら true
 */
export const canChooseEffect = (v: unknown, yen: number): v is string =>
  typeof v === "string" && choosableEffects(yen).some((e) => e.id === v);

/**
 * 「演出なし」の印（決定の記録 0050）。**演出の表（`TIP_EFFECTS`）には入れない**
 * （表は段ごとの演出の並びで、「なし」は段を持たない。表は 3c が突き合わせる）。
 * これを選んだ支払いでは、名前・額・メッセージのアラートだけが出る。
 * サイトの `TIP_FX_NONE` の写し（3c が同じ字かを見る）。
 */
export const TIP_FX_NONE = "none";

/**
 * 支払いに残してよい演出の字か（その額で選べる演出か「なし」）。
 * **口と台帳を書く1本が同じものを通す。**
 * @param {unknown} v 調べる字
 * @param {number} yen 円
 * @return {boolean} 残してよいなら true
 */
export const canPickEffect = (v: unknown, yen: number): v is string =>
  v === TIP_FX_NONE || canChooseEffect(v, yen);

/**
 * 台帳から読んだ演出の字が、知っているものか（表の id か「なし」）。
 * 机の履歴・もう一度出すが使う（`functions/src/fundDesk.ts`）。
 * @param {unknown} v 調べる字
 * @return {boolean} 知っているなら true
 */
export const isTipFx = (v: unknown): v is string =>
  v === TIP_FX_NONE || isTipEffect(v);

/**
 * 選べなかった演出の字を、**ログに出してよい形**に縮める（id の形と長さだけ。
 * 中身は出さない。支払いの metadata は払った人の字が混ざりうる）。
 * @param {unknown} v 選べなかった字
 * @return {string} `id/6` のような札
 */
const effectShape = (v: unknown): string => {
  if (typeof v !== "string") return typeof v;
  return `${/^[a-z]{1,16}$/.test(v) ? "id" : "other"}/${v.length}`;
};

/* ---------------------------------------------------------------- 決まった数 */

/**
 * 1回の最小額（円）。あやとの決め（2026-11-23。決定の記録 0017 の4）。
 * 入力欄の初期値も同じ数（画面は `GET /state` の `limits.tipYenMin` から受ける）。
 * 刻みは置かない（整数ならよい）。
 */
export const TIP_YEN_MIN = 100;
/**
 * 1回の上限（円）。**あやとの決めた上限ではなく、Stripe の上限**（JPY の1回の支払いは
 * ¥99,999,999 まで）。あやとは「上限はなくていい」（Doneru も上限なし。#1405）。
 * ここで断るのは、Stripe に断られる額を支払い画面の手前で 400 にするためだけ。
 */
export const TIP_YEN_MAX = 99_999_999;
/**
 * メッセージの字数。**Doneru のあやとの設定（`msg_max_length=70`）に合わせた**（#1405）。
 * 数え方は画面の `maxLength` と同じ UTF-16 の長さ（`String.length`）。
 * 別の数え方にすると、画面で打てた字がここで 400 になる。
 */
export const TIP_MESSAGE_MAX = 70;
/**
 * キャラクターの希望の字数（決定の記録 0050）。**配信には出さない**（台帳と
 * Stripe の metadata にだけ残す。metadata の値は 500 字まで）。数え方は
 * メッセージと同じ `String.length`（画面の `maxLength` と同じ）。
 */
export const TIP_WISH_MAX = 100;
/**
 * 禁止ワードの数と1語の長さの線。**置き場に際限のない字を入れない**ための線で、
 * 語を選ぶ線ではない（Doneru のあやとの設定は 191語）。
 */
const NG_WORDS_MAX = 2000;
const NG_WORD_LEN = 100;
/**
 * 1人1日に作れる支払い画面の数。**投げ銭の額の上限ではない**（1人1日の上限は
 * 置かない、とあやとが決めた）。口を叩きすぎないための栓。
 */
const CHECKOUT_PER_DAY = 100;
/** アラートの1枚に残す件数。アラート画面が要るのは、出していない数件だけ。 */
const FEED_MAX = 20;
/**
 * 支払い画面の品名（`500ちゅ～る（あやと配信の応援所）`）と、その下の1行（何に払うか）。
 * **「寄付」「ドネーション」と書かない**（決定の記録 0017「寄付と呼ばない」）。
 * 額は Stripe が品名の横に円で出す（`unit_amount`）ので、品名はちゅ～るの数で言う。
 * @param {number} yen 円（＝ちゅ～るの数）
 * @return {string} 品名
 */
const productName = (yen: number): string =>
  `${yenText(yen)}${TIP_NAME}（${TIP_PLACE}）`;
const PRODUCT_WHAT = "メッセージを、あやとの配信のアラートに出します";

/**
 * 支払い画面に出す支払い方法の設定（Stripe の Payment Method Configuration の ID。`pmc_…`）。
 *
 * **どの支払い方法を出すかは、コードで絞らない。** Stripe のダッシュボードの設定が決める
 * （カード・Apple Pay・Google Pay。Link とコンビニ払いは出さない。PayPay は使わない。
 * 決定の記録 0025・0050・0077）。
 * 本番とテストで設定の ID が違うので、ID は鍵と対の環境変数で受ける
 * （`STRIPE_TIP_PMC` ↔ `STRIPE_SECRET_KEY`、
 * `STRIPE_TIP_PMC_TEST` ↔ `STRIPE_SECRET_KEY_TEST`。
 * `tipKeys` が呼ばれたときに読む。決定の記録 0029）。
 * **空・形が違うときは渡さない**（`undefined` の欄は Stripe へ送られない）＝そのアカウントの既定の設定
 * （ダッシュボードの「既定」）が出る。形の違う字を Stripe に渡すと、支払い画面そのものが作れなくなる（400）から。
 * @param {TipKey} k 支払い画面を作る鍵
 * @return {string | undefined} 設定の ID。無ければ undefined（既定の設定）
 */
export function tipPaymentConfig(k: TipKey): string | undefined {
  const v = k.pmc;
  return PMC_ID.test(v) ? v : undefined;
}
const PMC_ID = /^pmc_[A-Za-z0-9]{8,64}$/;
/**
 * 支払い画面の `metadata.src`。**この口が作った支払いだけを数える**ための印。
 * 同じ Stripe のアカウントで別の支払い（ダッシュボードの支払いリンクなど）が
 * 作られても、印が無ければ台帳に入れない。
 */
export const TIP_SRC = "island-tip";
/** アラートの合言葉の形。`islandApi.ts` の `ALERTBOX_ID` と同じ。 */
const ALERTBOX_ID = /^[0-9a-f]{32}$/;
/** Checkout Session の ID の形。書類IDに使うので、`/` を含むものを通さない。 */
const SESSION_ID = /^cs_[A-Za-z0-9_]{1,250}$/;
/**
 * 支払い画面を作る1回ぶんの合言葉（`body.attempt`）の形。画面が1回押すごとに
 * 作って、**連打や送り直しでは同じ字を送る。** Stripe の idempotency key に
 * 使うので、Stripe が受ける字（255字まで）に収める。
 */
const ATTEMPT = /^[A-Za-z0-9_-]{16,64}$/;
/**
 * 1人1日に `GET /tip/status` で Stripe を引ける回数。**記録が在れば数えない**
 * （置き場を1回読むだけ）。払ったあとの画面が数秒おきに聞いても1日で
 * 使い切らない数で、Stripe の口を叩きすぎないための栓。
 */
const STATUS_PER_DAY = 300;
/**
 * 支払いのあとに戻る先として受けるホスト。**来たホストをそのまま信じない。**
 * 関数を直に叩けば `Host` は好きに書けるので、払った人をよその場所へ
 * 送る支払い画面が作れてしまう。プレビューのチャンネル（`--` つき）も通す。
 */
const RETURN_HOST = new RegExp(
  "^(?:(?:www\\.)?ayato-arigato\\.com|" +
    "live-streaming-d3cac(?:--[a-z0-9-]+)?\\.(?:web\\.app|firebaseapp\\.com))$",
);
/** 手元で `firebase serve` を使うとき。http で戻す。 */
const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/;
/** 当てはまらないときの戻り先。**正の URL**（`site/content/site.ts` の `SITE.url`）。 */
const HOME = "https://ayato-arigato.com";
/**
 * 配信のチャットに書くのを待つ上限（ms）。**知らせへの返事を、これより長く遅らせない。**
 *
 * 書くのは取引が済んだあと（台帳・豚・アラートはもう入っている）。チャットは
 * 添え物なので、YouTube が遅い晩に Stripe への返事を道連れにしない。
 * ふだんは配信を探す1回と書く1回で1〜2秒。上限で返ったあとに YouTube が
 * 書き終えても、それは1回目の書き込みで、2回目は起きない（再送は `already`）。
 */
export const TIP_CHAT_WAIT_MS = 4000;

/* ---------------------------------------------------------------- 入れ物 */

/** 島で受けた投げ銭。書類IDは Checkout Session の ID（**同じ知らせが2回来ても1件**）。 */
const SITE_TIPS = db.collection("islandSiteTips");
/** アラート画面がリアルタイムで購読する1枚。書類IDはアラートの合言葉。 */
const ALERT_FEED = db.collection("islandAlertFeed");
/** ログインした人。あやと（`admin`）の合言葉もここ。 */
const USERS = db.collection("islandUsers");
/** テスト用の合言葉の置き場。Doneru の鍵（`islandFundConfig/doneru`）の隣。 */
const TIP_CONFIG = db.collection("islandFundConfig").doc("tip");
/** 豚の焼き直し（`island/state.fund.box`）。 */
const STATE = db.collection("island").doc("state");
/**
 * 島のキャラクター（持ち主は `functions/src/islandCharacter.ts` の `CHARACTERS`）。
 * ここは「その人のキャラクターがもう居るか」を見るだけ（読むだけ・書かない）。
 */
const CHARACTERS = db.collection("islandCharacter");

type Json = Record<string, unknown>;

/**
 * そのチャンネルのキャラクターが、もう島に居るか（決定の記録 0050）。
 * 着せ替えの棚（`GET /me/wardrobe`）と同じ引き方（`channelId` で引く）。
 * **読めなかったら「居ない」として扱う**（希望を残すほうに倒す。作る人が
 * 名簿と見比べれば済む。黙って捨てると、書いた人の言葉が消える）。
 * ログには理由の札だけ（チャンネルは出さない）。
 * @param {string} channelId 口が引いたチャンネル
 * @return {Promise<boolean>} 居れば true
 */
async function hasCharacter(channelId: string): Promise<boolean> {
  try {
    const got = await CHARACTERS.where("channelId", "==", channelId)
      .limit(1).get();
    return got.size > 0;
  } catch (e) {
    logger.warn(`tip: character lookup failed (${(e as Error)?.name ?? "?"})`);
    return false;
  }
}

/** 応援所の上に出す「いまの目標」（名前と、書いてあれば使いみち） */
export type TipGoal = {label: string; use?: string};

/**
 * 応援所の上に出す「いまの目標」と、その使いみち（決定の記録 0050）。
 * **目標の名前は貯金箱の焼き直し（`island/state.fund.box.goal`）から読む**
 * （応援所の側に写さない。目標が替わればここも替わる）。使いみちは目標の
 * 行の `use`（机で書く。無ければ欄ごと無い）。読めなければ null。
 * @param {Json} state `island/state` の中身
 * @return {TipGoal | null} いまの目標
 */
export function tipGoalOf(state: Json): TipGoal | null {
  const fund = state.fund as Json | undefined;
  const box = fund?.box as Json | undefined;
  const g = box?.goal as Json | undefined;
  const label = typeof g?.label === "string" ? g.label.trim() : "";
  if (!label) return null;
  const use = typeof g?.use === "string" ? g.use.trim() : "";
  return {label, ...(use ? {use} : {})};
}

/* ---------------------------------------------------------- 呼ぶ側から借りる */

/** 呼ぶ側から借りる。「誰か」と「1日の枠」を見るところを2か所に増やさないため。 */
export type TipDeps = {
  /** ログインしている人（`islandApi.ts` の `whoIs`） */
  whoIs: (
    header?: string,
  ) => Promise<{uid: string; name: string; channelId?: string} | null>;
  /** 1日の枠を1つ使う（`islandApi.ts` の `takeQuota`） */
  takeQuota: (cid: string, kind: string, limit: number) => Promise<boolean>;
  /** 制御文字を落として前後の空白を切る（`islandApi.ts` の `clean`） */
  clean: (v: unknown, max: number) => string;
};

/** 受け取るもの。Express の req から要るものだけ。 */
export type TipReq = {
  method: string;
  path: string;
  auth?: string;
  body: Json;
  /** 道の後ろの `?…`（`GET /tip/status` の `session` だけ読む） */
  query?: Json;
  /** **生の本文。** 署名はこれで確かめる */
  rawBody?: unknown;
  /** `Stripe-Signature` */
  signature?: string;
  /** 来たホスト（`X-Forwarded-Host` か `Host`） */
  host?: string;
};

/** 返す側。Express の res のうち、ここで使うものだけ。 */
export type TipRes = {
  set(k: string, v: string): unknown;
  status(n: number): TipRes;
  json(b: unknown): unknown;
};

/* ---------------------------------------------------------------- Stripe */

/** 鍵の種類。Stripe の本番（live）とテスト（test）。 */
export type TipMode = "live" | "test";

/** 使える鍵1本と、その対（署名の秘密・支払い方法の設定）。 */
export type TipKey = {
  mode: TipMode;
  key: string;
  /** 対の署名の秘密（`whsec_…`）。無ければ空文字 */
  secret: string;
  /** 対の支払い方法の設定（`pmc_…`）。無ければ空文字 */
  pmc: string;
};

/**
 * 鍵・署名の秘密・支払い方法の設定の**対**（決定の記録 0029）。秘密と設定は、**同じ行の鍵の種類**のものとして読む。
 * 鍵がどちらの行に入っていても、本番かテストかは字の頭で決める（`keyMode`）。
 * いまの「`STRIPE_SECRET_KEY` にテストの鍵」は、上の行がテストの鍵になるだけで、今までどおり動く。
 */
const SLOTS = [
  {key: "STRIPE_SECRET_KEY", secret: "STRIPE_WEBHOOK_SECRET",
    pmc: "STRIPE_TIP_PMC"},
  {key: "STRIPE_SECRET_KEY_TEST", secret: "STRIPE_WEBHOOK_SECRET_TEST",
    pmc: "STRIPE_TIP_PMC_TEST"},
] as const;

/**
 * 鍵の種類を、字の頭で決める。`sk_`（秘密の鍵）と `rk_`（制限つきの鍵）だけ。
 * **頭が分からない鍵は使わない**（本番かテストか分からない鍵で支払い画面を作らない）。
 * @param {string} key 鍵
 * @return {TipMode | null} 種類。分からなければ null
 */
export const keyMode = (key: string): TipMode | null =>
  /^(?:sk|rk)_live_/.test(key) ? "live" :
    /^(?:sk|rk)_test_/.test(key) ? "test" : null;

/**
 * 1行ぶんの対を読む。鍵の頭が分からなければ null。
 * @param {object} s 行（`SLOTS` の1つ）
 * @return {TipKey | null} 対
 */
const slotOf = (s: typeof SLOTS[number]): TipKey | null => {
  const key = (process.env[s.key] ?? "").trim();
  const mode = keyMode(key);
  if (!mode) return null;
  return {
    mode,
    key,
    secret: (process.env[s.secret] ?? "").trim(),
    pmc: (process.env[s.pmc] ?? "").trim(),
  };
};

/**
 * いま使える鍵。種類ごとに1本まで。**呼ばれたときに読む**（入れ替えたあとの1回目から効く）。
 * 同じ種類の鍵が2つの行にあれば、**名前どおりの行が勝つ**（本番は `STRIPE_SECRET_KEY`、
 * テストは `STRIPE_SECRET_KEY_TEST`）。
 * @return {object} `{live?, test?}`
 */
export function tipKeys(): Partial<Record<TipMode, TipKey>> {
  const [main, test] = SLOTS.map(slotOf);
  const out: Partial<Record<TipMode, TipKey>> = {};
  for (const k of [main, test]) {
    if (k?.mode === "live" && !out.live) out.live = k;
  }
  for (const k of [test, main]) {
    if (k?.mode === "test" && !out.test) out.test = k;
  }
  return out;
}

/**
 * 知らせを照らす署名の秘密と、その種類。**対の鍵の頭が分からない秘密は使わない**
 * （照らせても、本番の知らせかテストの知らせか決められない）。
 * @return {Array<{mode: TipMode, secret: string}>} 照らす順（上の行から）
 */
const webhookSecrets = (): Array<{mode: TipMode; secret: string}> =>
  SLOTS.map(slotOf)
    .filter((k): k is TipKey => !!k && !!k.secret)
    .map((k) => ({mode: k.mode, secret: k.secret}));

/** 鍵ごとに1つ。温かいインスタンスで毎回作り直さない（本番とテストの2本まで）。 */
const clients = new Map<string, Stripe>();

/**
 * 鍵1本の Stripe の窓口。
 * @param {string} key 鍵
 * @return {Stripe} 窓口
 */
export function stripeOf(key: string): Stripe {
  let s = clients.get(key);
  if (!s) {
    /* 鍵を入れ替えた古い窓口は捨てる（増え続けない）。 */
    if (clients.size >= 4) clients.clear();
    /* 待ちは10秒まで。支払い画面を作る人を、Stripe の遅れで1分待たせない。 */
    s = new Stripe(key, {timeout: 10000, maxNetworkRetries: 1});
    clients.set(key, s);
  }
  return s;
}

/**
 * その種類の鍵の Stripe の窓口。**書類の `livemode` に合った鍵で聞く**ためのもの。
 * @param {TipMode} mode 種類
 * @return {Stripe | null} 窓口。その種類の鍵が無ければ null
 */
export function stripeFor(mode: TipMode): Stripe | null {
  const k = tipKeys()[mode];
  return k ? stripeOf(k.key) : null;
}

/**
 * 試しの人か。**ID トークンの custom claim `tipTest` が真そのもののときだけ。**
 *
 * claim を付けられるのは Admin SDK だけ（`tools/tip/tip_e2e.mjs` が作った試しの人に付けて、片づけで消す）。
 * **リクエストの体・ヘッダ・クエリは1つも見ない。** 確かめられないとき（合言葉が無い・古い・
 * 別の人のもの）は、試しの人にしない。
 * @param {string | undefined} header Authorization ヘッダ
 * @param {string} uid `whoIs` が確かめた人
 * @return {Promise<boolean>} 試しの人なら true
 */
async function isTipTester(
  header: string | undefined,
  uid: string,
): Promise<boolean> {
  const m = /^Bearer (.+)$/.exec(header ?? "");
  if (!m) return false;
  try {
    /* 合言葉は `idToken.ts` で開く。**メール・表示名・写真はそこで捨ててある**（決定の記録 0030） */
    const t = await verifiedClaims(m[1]);
    return t.uid === uid && t.tipTest === true;
  } catch (e) {
    logger.warn("tip checkout: claim not read");
    return false;
  }
}

/**
 * 支払い画面を作る鍵（決定の記録 0029）。
 *
 * - 本番の鍵が無い → **今までどおり**、テストの鍵（無ければ null）
 * - 試しの人 → テストの鍵だけ。**無ければ null**（試しの人に本番の支払い画面を作らない）
 * - ほかの人 → 本番の鍵
 * @param {object} keys `tipKeys()`
 * @param {boolean} tester 試しの人か
 * @return {TipKey | null} 鍵。作れなければ null
 */
const checkoutKey = (
  keys: Partial<Record<TipMode, TipKey>>,
  tester: boolean,
): TipKey | null => {
  if (!keys.live) return keys.test ?? null;
  return tester ? keys.test ?? null : keys.live;
};

/**
 * Session の ID の頭から、どちらの鍵で引くか（`cs_live_…` / `cs_test_…`）。
 * @param {string} id Session の ID
 * @return {TipMode | null} 種類。分からなければ null
 */
const sessionMode = (id: string): TipMode | null =>
  id.startsWith("cs_live_") ? "live" :
    id.startsWith("cs_test_") ? "test" : null;

/**
 * 知らせの署名を確かめて、中身を返す。**合わなければ投げる。**
 *
 * **生の本文で確かめる。** 確かめる前に JSON にしない。
 * 鍵そのものは要らない——署名の鍵（`whsec_…`）だけで足りる（鍵は、照らせた秘密が本番かテストかを決めるのに使う）。
 * @param {Buffer} raw 生の本文
 * @param {string} sig `Stripe-Signature`
 * @param {string} secret 署名の鍵
 * @return {Stripe.Event} 確かめた知らせ
 */
function verifiedEvent(raw: Buffer, sig: string, secret: string): Stripe.Event {
  return Stripe.webhooks.constructEvent(raw, sig, secret);
}

/* ---------------------------------------------------------------- 小さな道具 */

/**
 * 支払いのあとに戻る先。**知っているホストだけ。** 知らなければ正の URL。
 * @param {string | undefined} host 来たホスト
 * @return {string} `https://ayato-arigato.com` の形（末尾の `/` なし）
 */
const originOf = (host?: string): string => {
  const h = String(host ?? "").split(",")[0].trim().toLowerCase();
  if (RETURN_HOST.test(h)) return `https://${h}`;
  if (LOCAL_HOST.test(h)) return `http://${h}`;
  return HOME;
};

/**
 * Stripe のしくじりの種類だけ（`StripeCardError` など）。**中身は出さない**
 * （Stripe の返事には、こちらが送った字が混ざることがある）。
 * @param {unknown} e 投げられたもの
 * @return {string} 種類。分からなければ空文字
 */
const errType = (e: unknown): string =>
  String((e as {type?: unknown} | null)?.type ?? "");

/**
 * Stripe の ID を字にする。展開されて物で来ても、ID だけ取る。
 * @param {unknown} v `"pi_…"` か `{id: "pi_…"}`
 * @return {string} ID。取れなければ空文字
 */
const idOf = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && typeof (v as Json).id === "string") {
    return (v as Json).id as string;
  }
  return "";
};

/**
 * あやとのアラートの合言葉。**ちょうど1人に当たったときだけ返す。**
 *
 * `admin` が立っている人の `alertboxId`。0人なら出す先が無い（OBS を1度も
 * 開いていない）。2人以上なら、どちらが配信しているか分からないので出さない
 * （`docs/island-money.md` 3章と同じ「当てずっぽうで1人選ばない」）。
 * @return {Promise<string>} 32桁の合言葉。決まらなければ空文字
 */
async function ownerAlertbox(): Promise<string> {
  const q = await USERS.where("admin", "==", true).limit(5).get();
  const keys = q.docs
    .map((d) => String(d.data()?.alertboxId ?? ""))
    .filter((k) => ALERTBOX_ID.test(k));
  return keys.length === 1 ? keys[0] : "";
}

/** `islandFundConfig/tip` の中身。 */
type TipConfig = {
  /** テスト用の合言葉。形が違えば空文字 */
  testAlertboxId: string;
  /** 禁止ワード。**揃えたあと**（`fold`）の字で持つ */
  ngWords: string[];
};

/**
 * 比べる前に揃える。全角と半角・大文字と小文字を同じ字にする。
 * **語の側とメッセージの側に、同じ1本を当てる**（片方だけ揃えると当たらない）。
 * @param {string} s 字
 * @return {string} 揃えた字
 */
const fold = (s: string): string => s.normalize("NFKC").toLowerCase();

/**
 * `islandFundConfig/tip` を読む。**読めなくても止めない。**
 *
 * 禁止ワードの一覧は**リポジトリに置かない**（公開なので、語の一覧そのものが
 * 載ってしまう）。Doneru の配信者側の設定から写したものが、ここに入る。
 * 読めなかったときは「語が無い」として通す——ここで投げ銭ごと止めると、
 * 置き場の1回のしくじりで払う人が払えなくなる。warn には残す。
 * @return {Promise<TipConfig>} 中身。読めなければ空
 */
async function tipConfig(): Promise<TipConfig> {
  try {
    const v = (await TIP_CONFIG.get()).data() ?? {};
    const key = String(v.testAlertboxId ?? "");
    const raw = Array.isArray(v.ngWords) ? v.ngWords : [];
    const ngWords = raw
      .slice(0, NG_WORDS_MAX)
      .filter((w): w is string => typeof w === "string")
      .map((w) => fold(w).trim().slice(0, NG_WORD_LEN))
      .filter((w) => w.length > 0);
    return {testAlertboxId: ALERTBOX_ID.test(key) ? key : "", ngWords};
  } catch (e) {
    logger.warn("tip config: not read", String(e));
    return {testAlertboxId: "", ngWords: []};
  }
}

/**
 * メッセージに禁止ワードが1語でも入っているか。
 * @param {string} message メッセージ
 * @param {string[]} words 揃えたあとの語
 * @return {boolean} 入っていれば true
 */
const hasNgWord = (message: string, words: string[]): boolean => {
  if (!message || !words.length) return false;
  const m = fold(message);
  return words.some((w) => m.includes(w));
};

/**
 * 額を3桁で区切る（`1000` → `1,000`）。**`toLocaleString` を使わない**
 * （区切りが実行する場所の言語の設定で変わる）。
 * @param {number} yen 円（整数）
 * @return {string} 区切った字
 */
const yenText = (yen: number): string =>
  String(yen).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/**
 * 配信のチャットに書く1行。**形はあやとの決め**（2026-11-28。決定の記録 0024）。
 *
 *     〇〇さん、500ちゅ～る、「今日も配信ありがとう！」ないちゅ～る👏👏👏
 *     〇〇さん、500ちゅ～る、ないちゅ～る👏👏👏          （メッセージなし）
 *
 * 数は Stripe が知らせてきた額（1円＝1ちゅ～る）で、3桁で区切る（`1,000ちゅ～る`）。
 * メッセージが無い・禁止ワードに当たった（`text` が空）ときは「」ごと出さない。
 * 名前が無いときは「名無しさん」。**「さん」を重ねない**（`callName`）。
 *
 * 長さは最長でも 166字（UTF-16。名前 64・99,999,999・メッセージ 70・掛け声の絵文字3つは2つずつ）で、
 * YouTube のチャットの1行の上限（200字）に収まる。だから切らない。
 * @param {string} name アラートに出す名前。無ければ空文字
 * @param {number} yen Stripe が知らせてきた額
 * @param {string} text アラートに出すメッセージ（禁止ワードで空にしたあと）
 * @return {string} 1行
 */
export const tipChatLine = (
  name: string,
  yen: number,
  text: string,
): string =>
  `${callName(name)}、${yenText(yen)}${TIP_NAME}、` +
  `${text ? `「${text}」` : ""}${TIP_CHEER}`;

/**
 * 呼ぶときの名前。無ければ「名無しさん」。**名前がもう「さん」で終わっていれば足さない**
 * （「〇〇さんさん」と読ませない）。
 * @param {string} name アラートに出す名前。無ければ空文字
 * @return {string} 「さん」つきの名前
 */
const callName = (name: string): string =>
  !name ? "名無しさん" : name.endsWith("さん") ? name : `${name}さん`;

/**
 * テスト用の合言葉（`islandFundConfig/tip.testAlertboxId`）。
 *
 * **本番の合言葉と同じなら返さない。** 同じものが入っていると、テストの支払いが
 * 配信に出ている本番のアラートに出る（決定の記録 0017 の7）。
 * @param {TipConfig} conf 読んだ設定
 * @return {Promise<string>} 32桁の合言葉。無い・形が違う・本番と同じなら空文字
 */
async function testAlertbox(conf: TipConfig): Promise<string> {
  const key = conf.testAlertboxId;
  if (!key) return "";
  if (key === (await ownerAlertbox())) return "";
  return key;
}

/** 支払い（charge）から読むもの。**どちらも引けなければ null。** */
type ChargeFacts = {
  /** 手数料を引いた額（`balance_transaction.net`） */
  net: number | null;
  /** 払い終わった時刻（ms。charge の `created`） */
  at: number | null;
};

/**
 * 展開された PaymentIntent から、charge の2つを読む。展開されていなければ null。
 * @param {unknown} pi `{latest_charge: {created, balance_transaction}}` の形
 * @return {ChargeFacts | null} 読めたもの。展開されていなければ null
 */
const chargeFrom = (pi: unknown): ChargeFacts | null => {
  const charge = pi && typeof pi === "object" ?
    (pi as Json).latest_charge : null;
  if (!charge || typeof charge !== "object") return null;
  const c = charge as Json;
  const bt = c.balance_transaction;
  const net = bt && typeof bt === "object" ? Number((bt as Json).net) : NaN;
  const at = Number(c.created) * 1000;
  return {
    net: Number.isInteger(net) ? net : null,
    at: Number.isInteger(at) && at > 0 ? at : null,
  };
};

/**
 * 手数料を引いた額と、払い終わった時刻。**引けなければ null。**
 *
 * 引けなくても投げ銭は受ける（台帳の書き手が欠けた欄を null で持つ。
 * `docs/island-db.md` の `islandSiteTips`）。その種類の鍵が無い・Stripe が遅い、のどれでも null。
 * **引くのは支払いの `livemode` に合った鍵**（本番の支払いをテストの鍵で引いても、無いと言われるだけ）。
 *
 * **もう展開されて来ていれば、Stripe を叩かない**（照合と画面の確かめは、
 * Session を引くときに支払いまで展開してある）。
 * @param {unknown} pi 支払いの ID か、展開された支払い
 * @param {boolean} livemode 本番の支払いか
 * @return {Promise<ChargeFacts>} 読めたもの
 */
async function chargeOf(pi: unknown, livemode: boolean): Promise<ChargeFacts> {
  const had = chargeFrom(pi);
  if (had && had.net !== null) return had;
  const stripe = stripeFor(livemode ? "live" : "test");
  const id = idOf(pi);
  if (!stripe || !id) return had ?? {net: null, at: null};
  try {
    const p = await stripe.paymentIntents.retrieve(id, {
      expand: ["latest_charge.balance_transaction"],
    });
    const got = chargeFrom(p);
    return {net: got?.net ?? had?.net ?? null, at: got?.at ?? had?.at ?? null};
  } catch (e) {
    logger.warn("stripe settlement: not read", errType(e));
    return had ?? {net: null, at: null};
  }
}

/* ---------------------------------------------------------------- 豚 */

/**
 * 豚に足す「島の投げ銭」の額。**焼き直しに欄が無いときに、0 を作らない。**
 *
 * `island/state.fund.box.island` は、本番の支払いを受けた口（下）が伸ばし、
 * 毎晩 `python/fund_daily.py` が `islandSiteTips` から焼き直す。
 *
 * **欄が無いのは「まだ焼いていない」で、「0円」ではない。** 欠けた欄を 0 で
 * 埋めない、は `boxOf`（`islandApi.ts`）の決めごと。ただし起点（`start`）が
 * 「0 も正しい値」なのと同じで、**本番の支払いが1件も無いと確かめられたら
 * 0 が正しい。** 本番の支払いを受けた口は必ず欄を作る（同じ取引で伸ばす）ので、
 * 欄が無いのに本番の支払いが在るのは、焼き直しが欄を落としたときだけ。
 * そのときは null を返して、豚は 503 にする（`docs/island-standards.md` 10章）。
 *
 * 欄を足した口を配った日から、毎晩の焼き直しが欄を書くまでのあいだ、
 * **豚を 503 にしない**ためにこう決めた（欄が無いだけで落とすと、その晩の配信の豚が止まる）。
 * @param {number | null} baked 焼き直しの `island`。欄が無ければ null
 * @return {Promise<number | null>} 円。決められなければ null
 */
export async function islandYenOf(
  baked: number | null,
): Promise<number | null> {
  if (baked !== null) return baked;
  try {
    const live = await SITE_TIPS.where("livemode", "==", true).limit(1).get();
    return live.empty ? 0 : null;
  } catch (e) {
    logger.warn("island tips: not read", String(e));
    return null;
  }
}

/* ---------------------------------------------------------------- 知らせ */

/** 知らせを扱った結果。**ログにはこの名前だけ出す。** */
export type Outcome =
  | "written"
  | "already"
  | "unpaid"
  | "processing"
  | "failed"
  | "not-ours"
  | "status"
  | "no-tip"
  | "ignored";

/** 払われた1件を書いた結果と、**書けたときに**配信のチャットへ書く1行。 */
export type Paid = {
  outcome: Outcome;
  /** 書く1行。本番の支払いで、知らせるときだけ。ほかは空 */
  chat: string;
};

/** どの道で書いたか。`islandSiteTips.via` に残す（照合が「届かなかった」を数える） */
/** 配信しているかを探すのを待つ上限（ms）。越えたら「していない」（ジュエルを付けない）。 */
export const TIP_LIVE_WAIT_MS = 2000;

/**
 * いま配信しているか（投げ銭にジュエルを付けるかを決める。G-52）。チャットに書くのと
 * 同じ探しかた（探し直す・1単位）。**探せなかった・遅かったら「していない」**にする
 * （YouTube が止まっていても遅くても、払われたお金を書くのは止めない・遅らせない。
 * 待つのは `TIP_LIVE_WAIT_MS` まで）。付け損ねは付け直さない（G-52）。
 * @return {Promise<boolean>} 配信しているか
 */
async function onAirNow(): Promise<boolean> {
  /* 投げたものは、ここで飲む（上限で先に返ったあとの reject を拾い手なしにしない） */
  const found: Promise<boolean> = liveChatId(true).then(
    (id) => id !== null,
    (e: unknown) => {
      const why = e instanceof Error ? e.name : "?";
      logger.warn(`tip: live check failed (${why})`);
      return false;
    },
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<boolean>((done) => {
    timer = setTimeout(() => {
      logger.warn("tip: live check timeout");
      done(false);
    }, TIP_LIVE_WAIT_MS);
  });
  try {
    return await Promise.race([found, late]);
  } finally {
    clearTimeout(timer);
  }
}

export type PaidVia = "webhook" | "status" | "reconcile";

/** `recordPaid` に渡すもの。 */
export type PaidHow = {
  /**
   * 本番の支払いか。**知らせなら署名を確かめた知らせの印、画面の確かめと
   * 照合なら Stripe から鍵で引いた Session の印**（どちらも言い値ではない）
   */
  livemode: boolean;
  /** 払い終わった時刻（ms）。null なら支払い（charge）の時刻、無ければ Session の時刻 */
  paidAt: number | null;
  via: PaidVia;
  /**
   * アラートとチャットを鳴らすか。**照合だけ false**（あとから見つけた1件を、
   * 何十分も遅れて配信に出さない）。豚には鳴らすかどうかに関係なく1回足す
   */
  notify: boolean;
  /** 字を整える道具（`islandApi.ts` の `clean`） */
  clean: TipDeps["clean"];
};

/**
 * Session が、この口が作った・額の読める支払いか。**払われたかは見ない。**
 * @param {Stripe.Checkout.Session} s Session
 * @return {boolean} この口のものなら true
 */
const isOurs = (s: Stripe.Checkout.Session): boolean => {
  const md = (s.metadata ?? {}) as Record<string, string>;
  const yen = Number(s.amount_total);
  return md.src === TIP_SRC && !!md.uid && !!md.channelId &&
    SESSION_ID.test(String(s.id)) &&
    s.currency === "jpy" && Number.isInteger(yen) && yen > 0;
};

/**
 * 払われた1件を書く。**書く道はここ1本**（知らせ・画面の確かめ・照合）。
 *
 * **1つの取引で3つ書く。** 台帳の元（`islandSiteTips`）・アラートの1枚・豚。
 * どれか1つだけ入ると、豚とアラートと台帳が別のことを言う。
 *
 * **同じ1件が何度来ても1件。** 書類IDが Session の ID で、取引の中で
 * 「もう在るか」を見る。在れば何も書かない（`seq` も豚も動かない）。
 * Stripe は 2xx を受け取るまで何度でも送り直してくるし、画面の確かめと
 * 照合も同じ1件に来るので、ここが要る。
 *
 * **書けなければ投げる。** 飲まない（呼ぶ側が 5xx にして、送り直させる）。
 *
 * **配信のチャットには、ここでは書かない。** 書く1行を返すだけで、書くのは
 * 呼ぶ側が取引のあとに、`written` のときだけ（同じ1件で2回書かない）。
 * @param {Stripe.Checkout.Session} s 払われた Session
 * @param {PaidHow} o どう書くか
 * @return {Promise<Paid>} どう扱ったかと、チャットに書く1行
 */
export async function recordPaid(
  s: Stripe.Checkout.Session,
  o: PaidHow,
): Promise<Paid> {
  /* **お金が動いていなければ書かない。** 後から確定する支払い（PayPay・
     コンビニなど）は、完了の知らせのときは `unpaid` で、確定の知らせ
     （`async_payment_succeeded`）で `paid` になって来る。 */
  if (s.payment_status !== "paid") return {outcome: "unpaid", chat: ""};
  if (!isOurs(s)) return {outcome: "not-ours", chat: ""};
  const md = (s.metadata ?? {}) as Record<string, string>;
  const yen = Number(s.amount_total);
  const livemode = o.livemode === true;
  const tipRef = SITE_TIPS.doc(String(s.id));

  /* 2回目なら、Stripe を叩かずに返す（手数料を引きに行かない）。
     **守りは下の取引の中にもある。** ここは安く返すためだけ。 */
  const before = await tipRef.get();
  if (before.exists) return {outcome: "already", chat: ""};

  const conf = o.notify ? await tipConfig() : null;
  const [key, charge] = await Promise.all([
    conf ? (livemode ? ownerAlertbox() : testAlertbox(conf)) : "",
    chargeOf(s.payment_intent, livemode),
  ]);
  if (conf && !key) {
    /* 台帳の元には書く（払われたお金は残す）。アラートに出す先が無いだけ。 */
    logger.warn(`stripe webhook: no alertbox (${livemode ? "live" : "test"})`);
  }

  /* **時刻は Stripe の値。** 知らせなら知らせが作られた時刻、それ以外は
     支払い（charge）の時刻。どちらも引けなければ Session を作った時刻 */
  const paidAt = o.paidAt ?? charge.at ?? Number(s.created) * 1000;
  const name = o.clean(md.name, 64);
  const who = name || "名無しさん";
  const text = o.clean(md.message, TIP_MESSAGE_MAX);
  /* **支払い画面を作ったあとで禁止ワードが足されたとき**のための2つめの門。
     払われたお金は受ける（台帳の元にはメッセージも残す）が、配信には
     名前と額だけを出す。**チャットの1行も同じ字から作る**（アラートと
     チャットで出す字を変えない）。 */
  const shown = conf && hasNgWord(text, conf.ngWords) ? "" : text;
  /* **テストの支払いはチャットに書かない**（あやとの決め。決定の記録 0019）。
     **照合で見つけた1件も書かない**（決定の記録 0023）。 */
  const chat = livemode && conf ? tipChatLine(name, yen, shown) : "";
  /* **選んだ演出は、Stripe が知らせてきた額でもう一度確かめる**（決定の記録
     0038）。口は作るときに確かめたが、`metadata` は額と別に運ばれてくる。
     通らなければ書かない（アラートは額の段の演出を出す）。払われたお金と
     名前・メッセージは、演出が通らなくてもそのまま受ける。 */
  const fx = md.effect;
  const effect = canPickEffect(fx, yen) ? fx : null;
  if (fx !== undefined && !effect) {
    logger.warn(`tip: effect dropped (${effectShape(fx)})`);
  }
  /* **キャラクターの希望は台帳にだけ残す**（決定の記録 0050）。配信・チャット・
     アラートの1件には運ばない。口が字数と「キャラクターがまだ無い人か」を
     見てから metadata に入れたもの。ここでは長さだけもう一度切る。 */
  const wish = o.clean(md.wish, TIP_WISH_MAX);
  const iso = new Date().toISOString();
  const feedRef = key ? ALERT_FEED.doc(key) : null;
  /* **島のくらしのジュエルは、止めを外すまで付けない**（G-55・決定の記録 0051
     決定4）。外すのは環境の変数 `GAME_JEWEL_TIPS` を "1" にしたときだけで、
     既定は止める。本番の支払いだけ（テストの支払いには付かない。G-52）。
     **付けるのはこの取引の中だけ**なので、島の投げ銭の導線をつないで止めを外せば、
     付与は投げ銭と一緒に動く（別の道・別の起動を持たない）。
     **付けるのは、メッセージが配信に出る1件だけ**（G-52）: 鳴らす道（知らせ・払った
     直後の画面）で、いま配信している。配信していないときと、照合で見つけた1件は、
     メッセージがどこにも出ないので、付けるとジュエルだけを売ることになる */
  const allowed = livemode && process.env.GAME_JEWEL_TIPS === "1";
  const jewels = allowed && o.notify && await onAirNow();
  if (allowed && !jewels) logger.info("tip jewels: not on air");

  const outcome = await db.runTransaction(async (tx) => {
    const cur = await tx.get(tipRef);
    const feed = feedRef ? await tx.get(feedRef) : null;
    /* 取引は読みが先。付けるなら、その人の台帳もここで読む */
    const book = jewels ?
      await readBook(tx, db, LEDGER_PREFIX, String(md.uid), Date.now()) :
      null;
    if (cur.exists) return "already" as Outcome;
    tx.set(tipRef, {
      livemode,
      uid: String(md.uid),
      channelId: String(md.channelId),
      displayNameSnapshot: who,
      amount: yen,
      currency: "JPY",
      message: text,
      ...(effect ? {effect} : {}),
      ...(wish ? {wish} : {}),
      paidAt,
      paymentIntentId: idOf(s.payment_intent),
      settlementAmount: charge.net,
      status: "paid",
      via: o.via,
      createdAt: iso,
      updatedAt: iso,
    });
    if (feedRef && feed) {
      const was = feed.exists ? feed.data() ?? {} : {};
      const seq = (Number(was.seq) || 0) + 1;
      const items = Array.isArray(was.items) ? (was.items as Json[]) : [];
      /* **1件に入れるのは、配信のアラートに出すものだけ。**
         `channelId`・`uid`・Stripe の ID は入れない（合言葉を知っていれば読める1枚）。
         選んだ演出は、選んだときだけ（無ければアラートが額の段の演出を出す。
         「なし」（`none`）ならアラートは演出を出さない）。キャラクターの希望は
         入れない（配信に出さない）。 */
      const next = [...items, {
        seq, who, yen, text: shown, at: paidAt, ...(effect ? {effect} : {}),
      }].slice(-FEED_MAX);
      tx.set(feedRef, {seq, items: next, updatedAt: iso});
    }
    /* **豚を伸ばすのは本番の支払いだけ。** スパチャが台帳に1件入るのと同じ
       「受けた口が伸ばす」形。毎晩の焼き直し（`python/fund_daily.py`）が
       `islandSiteTips` から同じ欄を数え直すので、ずれても翌朝そろう。
       **知らせない（照合）ときも足す**（払われたお金は豚に入っている）。 */
    if (livemode) {
      tx.set(
        STATE,
        {fund: {box: {island: admin.firestore.FieldValue.increment(yen)}}},
        {merge: true},
      );
    }
    /* **同じ取引で付ける**（1件が何度来ても、上の「もう在るか」で1回だけ）。
       数は ¥100 ごとに1つ・上限なし（`jewelsForTip`。0051 決定4） */
    if (book) {
      addTipGrant(tx, book, String(s.id), yen, Date.now(),
        {jewelsForTip, jewelDays: SKIP.jewelDays});
    }
    return "written" as Outcome;
  });
  return {outcome, chat};
}

/** 配信のチャットに書いた結果。**ログにはこの名前と、断られた理由の札だけ。** */
type Chat = {said: GuideSaid | "failed" | "timeout"; why: string};

/**
 * YouTube が断った理由の札（`403 liveChatEnded` など）。**本文は出さない**
 * （断りの返事に、送った1行が混ざることがある）。英数字の札だけを残す。
 * @param {unknown} e 投げられたもの
 * @return {string} 札。分からなければ空文字
 */
const whyOf = (e: unknown): string => {
  const g = (e ?? {}) as {
    status?: unknown;
    code?: unknown;
    errors?: Array<{reason?: unknown}>;
  };
  const tag = (v: unknown): string =>
    String(v ?? "").replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 40);
  return [tag(g.status ?? g.code), tag(g.errors?.[0]?.reason)]
    .filter(Boolean).join(" ");
};

/**
 * 配信のチャットに、案内鳥として1行書く。**投げない・上限より待たない。**
 *
 * 呼ぶのは取引が済んだあとで、知らせには 200 を返す（チャットは添え物）。
 * だから YouTube がしくじっても投げずに `failed`、遅ければ `TIP_CHAT_WAIT_MS` で
 * `timeout` を返す。**書き直しに行かない**（2回書くより、1回欠けるほうがよい）。
 * @param {string} line 書く1行
 * @return {Promise<Chat>} どうなったか
 */
async function chatTip(line: string): Promise<Chat> {
  /* **投げたものは、ここで飲む。** 上限で先に返ったあとで YouTube が
     断ってきても、拾い手のいない reject（インスタンスごと落ちる）にしない。 */
  const said: Promise<Chat> = sayOnLiveAsGuide(line).then(
    (s): Chat => ({said: s, why: ""}),
    (e): Chat => ({said: "failed", why: whyOf(e)}),
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Chat>((done) => {
    timer = setTimeout(
      () => done({said: "timeout", why: ""}),
      TIP_CHAT_WAIT_MS,
    );
  });
  try {
    return await Promise.race([said, late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 返金・払い戻し請求の知らせ。**`status` を直すだけ。** アラートには出さない。
 *
 * 豚と台帳から抜くかは、毎晩の焼き直しが `status` を見て決める
 * （ここで豚を減らすと、焼き直しと2か所で同じ引き算をすることになる）。
 * @param {Stripe.Event} event 確かめた知らせ
 * @return {Promise<Outcome>} どう扱ったか
 */
async function onChargeTrouble(event: Stripe.Event): Promise<Outcome> {
  let pi = "";
  let status = "";
  if (event.type === "charge.refunded") {
    const c = event.data.object as Stripe.Charge;
    /* **全額を返したときだけ `status` を直す。** 一部の返金は、払った額が残っている。
       ただし島のくらしのジュエルは、残った額で付く数まで減らす（#1633 の見直し 4。
       ¥5,000 のうち ¥4,900 を返して 50 個が残る、をなくす） */
    if (!(c.amount_refunded >= c.amount)) {
      await cutTipJewels(idOf(c.payment_intent), c.amount - c.amount_refunded);
      return "ignored";
    }
    pi = idOf(c.payment_intent);
    status = "refunded";
  } else {
    const d = event.data.object as Stripe.Dispute;
    pi = idOf(d.payment_intent);
    status = "disputed";
  }
  if (!pi) return "no-tip";
  /* 単一フィールドの `where` だけ（複合索引は作れない。#168）。 */
  const q = await SITE_TIPS.where("paymentIntentId", "==", pi).limit(2).get();
  if (q.empty) return "no-tip";
  const iso = new Date().toISOString();
  await Promise.all(
    q.docs.map((d) => d.ref.set({status, updatedAt: iso}, {merge: true})),
  );
  /* 島のくらしのジュエルを取り消す（G-54）。**付けていなければ何もしない**
     （止めていた・0 だった）ので、止めていても見る。使ったぶんは負い目になる。
     落ちたら投げて 5xx（Stripe が送り直し、2度目は取り消し済みで何もしない） */
  for (const d of q.docs) {
    const uid = String(d.data()?.uid ?? "");
    if (uid) await revokeTipGrant(db, LEDGER_PREFIX, uid, d.id, Date.now());
  }
  return "status";
}

/**
 * 一部の返金で、その投げ銭のジュエルを**返したあとの額で付く数まで**減らす（G-54）。
 *
 * 数は `jewelsForTip(残った額)` と、いま付いている数の小さいほう（増やさない）。
 * 使ってしまったぶんは負い目になる。
 * 知らせは何度来ても同じ額を言うので、2度目は減らすものが無く何もしない。
 * 付けていなければ（止めていた・0 だった）何もしない。落ちたら投げて 5xx。
 * @param {string} pi 支払いの ID
 * @param {number} kept 返したあとに残った額（円）
 * @return {Promise<void>} 終わり
 */
async function cutTipJewels(pi: string, kept: number): Promise<void> {
  if (!pi) return;
  const q = await SITE_TIPS.where("paymentIntentId", "==", pi).limit(2).get();
  for (const d of q.docs) {
    const uid = String(d.data()?.uid ?? "");
    if (!uid) continue;
    await cutTipGrant(db, LEDGER_PREFIX, uid, d.id, jewelsForTip(kept),
      Date.now());
  }
}

/**
 * 書けた1件を、配信のチャットに書いてログを1行残す。**投げない。**
 * 書く1行が空（テスト・照合）なら何もしない。
 * @param {string} line 書く1行
 * @return {Promise<void>} 書き終えたら（か上限で）返る
 */
async function sayTip(line: string): Promise<void> {
  if (!line) return;
  const {said, why} = await chatTip(line);
  /* 出すのは結果の名前と札だけ。1行そのものは出さない。 */
  const note = `tip chat: ${said}${why ? ` (${why})` : ""}`;
  if (said === "said" || said === "not-live") logger.info(note);
  else logger.warn(note);
}

/**
 * 置き場のしくじりの札（`ABORTED` `UNAVAILABLE` など）。**本文は出さない**
 * （書類の道＝Session の ID が混ざることがある）。
 * @param {unknown} e 投げられたもの
 * @return {string} 札。分からなければ空文字
 */
const codeOf = (e: unknown): string =>
  String((e as {code?: unknown} | null)?.code ?? "")
    .replace(/[^A-Za-z0-9_-]/g, "").slice(0, 30);

/** `GET /tip/status` が返す状態。**これと額のほかは返さない。** */
export type TipState =
  | "recorded"
  | "processing"
  | "unpaid"
  | "failed"
  | "expired";

/**
 * Stripe の Session から、払い終わったか・まだか・しくじったかを読む。
 *
 * - `complete` かつ `paid` → `paid`（呼ぶ側が書いて `recorded`）
 * - `complete` かつ `unpaid` で、支払いが `requires_payment_method`・`canceled`
 *   → `failed`（後から確定する支払いが落ちた）
 * - `complete` かつ `unpaid` で、それ以外（`processing`・`requires_action`）
 *   → `processing`
 * - `expired` → `expired`／`open` ほか → `unpaid`
 * @param {Stripe.Checkout.Session} s Session（支払いを展開してあるもの）
 * @return {string} 状態
 */
export const sessionState = (
  s: Stripe.Checkout.Session,
): Exclude<TipState, "recorded"> | "paid" => {
  if (s.status === "expired") return "expired";
  if (s.status !== "complete") return "unpaid";
  if (s.payment_status === "paid") return "paid";
  const pi = s.payment_intent;
  const st = pi && typeof pi === "object" ? String(pi.status ?? "") : "";
  if (st === "requires_payment_method" || st === "canceled") return "failed";
  return "processing";
};

/**
 * Stripe が「その ID は無い」と言ったか（でたらめの ID・テストと本番の鍵違い）。
 * @param {unknown} e 投げられたもの
 * @return {boolean} 無いと言われたなら true
 */
const isMissing = (e: unknown): boolean => {
  const x = (e ?? {}) as {code?: unknown; statusCode?: unknown};
  return x.code === "resource_missing" || x.statusCode === 404;
};

/* ---------------------------------------------------------------- 口 */

/**
 * `/tip/checkout` と `/stripe/webhook`。扱ったら true。
 * @param {TipReq} q 受け取ったもの
 * @param {TipRes} res 返す先
 * @param {TipDeps} deps 呼ぶ側から借りるもの
 * @return {Promise<boolean>} ここで扱ったかどうか
 */
export async function handleTip(
  q: TipReq,
  res: TipRes,
  deps: TipDeps,
): Promise<boolean> {
  /* ---- 支払い画面を作る ---- */
  if (q.method === "POST" && q.path === "/tip/checkout") {
    res.set("Cache-Control", "no-store");
    /* **鍵が無いあいだは、誰が叩いても 503。** Stripe のアカウントを作る前に
       口だけ配っても、画面は「いまは投げられません」を出せる。 */
    const keys = tipKeys();
    if (!keys.live && !keys.test) {
      res.status(503).json({error: "tip not configured"});
      return true;
    }
    const who = await deps.whoIs(q.auth);
    if (!who) {
      res.status(401).json({error: "login required"});
      return true;
    }
    /* **チャンネルは口が引いたもの**（`whoIs` が `islandUsers/{uid}` から読む）。
       `body.channelId` は1度も読まない。 */
    const channelId = who.channelId ?? "";
    if (!channelId) {
      res.status(403).json({error: "channel required"});
      return true;
    }
    /* `body` から読むのは `yen` と `message` と `effect` と `wish` と `attempt` の5つだけ。 */
    const yen = q.body.yen;
    if (
      typeof yen !== "number" || !Number.isInteger(yen) ||
      yen < TIP_YEN_MIN || yen > TIP_YEN_MAX
    ) {
      res.status(400).json({error: "bad yen"});
      return true;
    }
    const rawMessage = q.body.message ?? "";
    if (typeof rawMessage !== "string") {
      res.status(400).json({error: "bad message"});
      return true;
    }
    /* **長すぎたら切らずに断る。** 黙って切ると、打った人の言葉の終わりが
       配信で消える。1字多く受けて、超えたかどうかだけを見る。 */
    const message = deps.clean(rawMessage, TIP_MESSAGE_MAX + 1);
    if (message.length > TIP_MESSAGE_MAX) {
      res.status(400).json({error: "message too long"});
      return true;
    }
    /* **払う前に断る。** 払ったあとで消すと、払った人は自分の言葉が
       なぜ出なかったか分からない。ここで 400 なら、打ち直してから払える。 */
    if (hasNgWord(message, (await tipConfig()).ngWords)) {
      res.status(400).json({error: "ng word"});
      return true;
    }
    /* **配信エフェクト**（決定の記録 0038）。送られてこなければ今までどおり
       （古い画面。アラートは額の段の演出を出す）。送られてきたら、**その額で
       選べるものだけ**を通す。知らない id・その額で選べないものは、払う前に
       断る（払ったあとで黙って替えると、選んだ人に分からない）。
       「なし」（`none`）はどの額でも通す（決定の記録 0050）。 */
    const effect = q.body.effect;
    if (
      effect !== undefined && effect !== null &&
      !canPickEffect(effect, yen)
    ) {
      res.status(400).json({error: "bad effect"});
      return true;
    }
    /* **キャラクターの希望**（決定の記録 0050）。無くてよい。長すぎたら切らずに
       断る（メッセージと同じ）。**キャラクターがもう居る人の希望は黙って捨てる**
       （画面はその人に欄を出さない。古い画面・書き換えた要求でも残さない）。 */
    const rawWish = q.body.wish ?? "";
    if (typeof rawWish !== "string") {
      res.status(400).json({error: "bad wish"});
      return true;
    }
    const wished = deps.clean(rawWish, TIP_WISH_MAX + 1);
    if (wished.length > TIP_WISH_MAX) {
      res.status(400).json({error: "wish too long"});
      return true;
    }
    const wish = wished && !(await hasCharacter(channelId)) ? wished : "";
    /* **1回ぶんの合言葉。** 画面が「送る」を1回押すごとに作り、連打や
       送り直しでは同じ字を送る。Stripe はこの字（idempotency key）で
       2回目以降に同じ支払い画面を返すので、**連打しても画面は1枚。**
       人の名前で区切って、よその人の字と重ならないようにする。
       無ければ鍵なしで作る（古い画面）。形が違えば断る。 */
    const attempt = q.body.attempt;
    if (
      attempt !== undefined &&
      (typeof attempt !== "string" || !ATTEMPT.test(attempt))
    ) {
      res.status(400).json({error: "bad attempt"});
      return true;
    }
    /* **どちらの鍵で作るかは、ID トークンの claim だけで決める**（決定の記録 0029）。
       本番の鍵が無いあいだは、誰でもテストの鍵（claim を見るまでもない）。
       試しの人なのにテストの鍵が無ければ、本番の支払い画面は作らずに 503。
       枠を使う前に決める（作れない回で1日の枠を減らさない）。 */
    const tester = keys.live ? await isTipTester(q.auth, who.uid) : false;
    const key = checkoutKey(keys, tester);
    if (!key) {
      logger.warn("tip checkout: no test key for a tester");
      res.status(503).json({error: "tip not configured"});
      return true;
    }
    const stripe = stripeOf(key.key);
    if (!(await deps.takeQuota(who.uid, "tip", CHECKOUT_PER_DAY))) {
      res.status(429).json({error: "too many"});
      return true;
    }
    const origin = originOf(q.host);
    /* 知らせを受けた口が読むもの。**作るのはこの口だけ**なので、知らせの署名が
       合えば、ここに入れた字はこの口が入れたものだと言える。 */
    const metadata = {
      src: TIP_SRC,
      uid: who.uid,
      channelId,
      name: who.name,
      message,
      /* キャラクターの希望。書いた人（キャラクターがまだ無い人）だけ */
      ...(wish ? {wish} : {}),
      /* 通ったものだけ写す。選ばなかった支払いには欄ごと無い */
      ...(typeof effect === "string" ? {effect} : {}),
    };
    try {
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        /* **支払い方法はコードで絞らない**（決定の記録 0025）。出すものは
           ダッシュボードの設定が決める（`tipPaymentConfig`。無ければ既定の設定）。
           後から確定する支払い（コンビニ・PayPay など）が設定に入っても、
           知らせは `payment_status` を見て、払われていないものは書かない
           （確定の知らせ `async_payment_succeeded` で書く。決定の記録 0023）。 */
        payment_method_configuration: tipPaymentConfig(key),
        line_items: [{
          quantity: 1,
          price_data: {
            currency: "jpy",
            unit_amount: yen,
            product_data: {name: productName(yen), description: PRODUCT_WHAT},
          },
        }],
        metadata,
        /* 返金・払い戻し請求の知らせは支払いの側に付いてくるので、同じ字を写す
           （メッセージが Stripe にも残る。`docs/island-db.md` の責務の表）。 */
        payment_intent_data: {metadata},
        locale: "ja",
        /* **戻り先に Session の ID を付ける**（Stripe が `{CHECKOUT_SESSION_ID}` を
           置き換える）。画面はこれで `GET /tip/status` に聞いて、記録に入った
           ことを確かめてから「届いた」を出す（決定の記録 0023）。
           前に付けていた `done=1` は外した（画面はもう読まない。#1476）。 */
        success_url: `${origin}/tip?session={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/tip`,
      }, typeof attempt === "string" ?
        {idempotencyKey: `tip-checkout-${who.uid}-${attempt}`} : undefined);
      if (!session.url) throw new Error("no url");
      res.json({url: session.url});
    } catch (e) {
      /* 同じ合言葉で、**別の中身**（額・メッセージ）を頼んだ。Stripe は断る。
         画面は合言葉を作り直してから送り直せばよい。 */
      if (errType(e) === "StripeIdempotencyError") {
        logger.warn("tip checkout: attempt reused");
        res.status(409).json({error: "attempt reused"});
        return true;
      }
      /* **Stripe の返事をそのまま出さない**（送った字が混ざることがある）。 */
      logger.warn("tip checkout: stripe failed", errType(e));
      res.status(502).json({error: "stripe unavailable"});
    }
    return true;
  }

  /* ---- 届いたかを、払った本人が確かめる ---- */
  if (q.method === "GET" && q.path === "/tip/status") {
    res.set("Cache-Control", "no-store");
    const keys = tipKeys();
    if (!keys.live && !keys.test) {
      res.status(503).json({error: "tip not configured"});
      return true;
    }
    const who = await deps.whoIs(q.auth);
    if (!who) {
      res.status(401).json({error: "login required"});
      return true;
    }
    /* **本人のものでなければ、形が違っても・無くても・よその人のでも、
       同じ 404 を返す。** 記録が在るかどうかを、よその人に1ビットも渡さない。 */
    const nope = () => res.status(404).json({error: "not found"});
    const id = String(q.query?.session ?? "");
    if (!SESSION_ID.test(id)) {
      nope();
      return true;
    }
    const rec = await SITE_TIPS.doc(id).get();
    if (rec.exists) {
      const v = rec.data() ?? {};
      if (v.uid !== who.uid) {
        nope();
        return true;
      }
      res.json({state: "recorded" as TipState, yen: Number(v.amount)});
      return true;
    }
    /* **引くのは、その Session の種類の鍵**（ID の頭。決定の記録 0029）。
       本番の Session をテストの鍵で引いても「無い」と言われ、払った人に
       届いたことを返せなくなる。頭の分からない ID は、ほかの「無い」と同じ 404。 */
    const mode = sessionMode(id);
    if (!mode) {
      nope();
      return true;
    }
    const stripe = stripeFor(mode);
    if (!stripe) {
      res.status(503).json({error: "tip not configured"});
      return true;
    }
    if (!(await deps.takeQuota(who.uid, "tipstatus", STATUS_PER_DAY))) {
      res.status(429).json({error: "too many"});
      return true;
    }
    let s: Stripe.Checkout.Session;
    try {
      /* 支払いまで展開する（後から確定する支払いの「まだ」と「落ちた」を
         見分ける・書くときに手数料と時刻を引き直さない）。 */
      s = await stripe.checkout.sessions.retrieve(id, {
        expand: ["payment_intent.latest_charge.balance_transaction"],
      });
    } catch (e) {
      if (isMissing(e)) {
        nope();
      } else {
        logger.warn("tip status: stripe failed", errType(e));
        res.status(503).json({error: "stripe unavailable"});
      }
      return true;
    }
    /* **誰のものかは、この口が支払い画面に入れた印で決める**（鍵で引いた
       Session なので言い値ではない）。 */
    const md = (s.metadata ?? {}) as Record<string, string>;
    if (md.src !== TIP_SRC || md.uid !== who.uid) {
      nope();
      return true;
    }
    const yen = Number(s.amount_total);
    const state = sessionState(s);
    if (state !== "paid") {
      res.json({state, yen});
      return true;
    }
    /* **Stripe では払い終わっているのに、記録が無い。** 知らせが遅れているか、
       届いていない。**知らせと同じ1本**で書く（あとから知らせが来ても1件）。
       払った直後の画面なので、アラートとチャットも鳴らす。 */
    let paid: Paid;
    try {
      paid = await recordPaid(s, {
        livemode: s.livemode === true,
        paidAt: null,
        via: "status",
        notify: true,
        clean: deps.clean,
      });
    } catch (e) {
      logger.warn("tip status: not written", codeOf(e));
      res.status(503).json({error: "try again"});
      return true;
    }
    if (paid.outcome !== "written" && paid.outcome !== "already") {
      logger.warn(`tip status: ${paid.outcome}`);
      nope();
      return true;
    }
    logger.info(`tip status: ${paid.outcome}`);
    const outcome = paid.outcome;
    const chat = paid.chat;
    if (outcome === "written" && chat) await sayTip(chat);
    res.json({state: "recorded" as TipState, yen});
    return true;
  }

  /* ---- Stripe からの知らせ ---- */
  if (q.method === "POST" && q.path === "/stripe/webhook") {
    res.set("Cache-Control", "no-store");
    const secrets = webhookSecrets();
    if (!secrets.length) {
      /* 503 を返すと、Stripe は時間をおいて送り直してくる（3日）。
         鍵を入れ忘れた晩の知らせも、入れたあとに受け取れる。 */
      res.status(503).json({error: "tip not configured"});
      return true;
    }
    /* **署名が合わなければ、1バイトも書かない。** 確かめる前に何も読まない。
       本番とテストの秘密を順に当てる（決定の記録 0029）。**どちらで照らせたか**が、
       この知らせが本番かテストかの、こちらの側の答え。 */
    let event: Stripe.Event | null = null;
    let mode: TipMode | null = null;
    const raw = Buffer.isBuffer(q.rawBody) ? q.rawBody : null;
    for (const w of secrets) {
      if (!raw) break;
      try {
        event = verifiedEvent(raw, String(q.signature ?? ""), w.secret);
        mode = w.mode;
        break;
      } catch (e) {
        /* 次の秘密を当てる */
      }
    }
    if (!event || !mode) {
      logger.warn("stripe webhook: bad signature");
      res.status(400).json({error: "bad signature"});
      return true;
    }
    /* **照らせた秘密の種類と、知らせの印が違えば断る。** 本番の宛先の秘密で
       テストの知らせが照らせる（またはその逆）のは、秘密の入れ違いだけ。
       そのまま受けると、テストの支払いが豚に入る・本番の支払いが抜ける。 */
    if ((event.livemode === true) !== (mode === "live")) {
      logger.warn(`stripe webhook: mode mismatch (${mode})`);
      res.status(400).json({error: "mode mismatch"});
      return true;
    }
    let outcome: Outcome = "ignored";
    let chat = "";
    try {
      if (
        event.type === "checkout.session.completed" ||
        event.type === "checkout.session.async_payment_succeeded"
      ) {
        /* **後から確定する支払いも、払い終わったら同じ道。** 完了の知らせは
           `unpaid` で来て（書かない）、確定の知らせが `paid` で来る。 */
        const s = event.data.object as Stripe.Checkout.Session;
        const paid = await recordPaid(s, {
          /* **本番かどうかは、署名を確かめた知らせの印で決める。** */
          livemode: event.livemode === true,
          /* **時刻は Stripe の値**（払い終わった知らせが作られた時刻）。 */
          paidAt: Number(event.created) * 1000,
          via: "webhook",
          notify: true,
          clean: deps.clean,
        });
        outcome = paid.outcome === "unpaid" ? "processing" : paid.outcome;
        chat = paid.chat;
      } else if (event.type === "checkout.session.async_payment_failed") {
        /* **後から確定する支払いが落ちた。** お金は動いていないので書かない
           （記録に「失敗」の行も作らない。Stripe に残っている）。 */
        outcome = "failed";
      } else if (
        event.type === "charge.refunded" ||
        event.type === "charge.dispute.created"
      ) {
        outcome = await onChargeTrouble(event);
      }
    } catch (e) {
      /* **書けなかったら 5xx。** Stripe が時間をおいて送り直してくる（3日）。
         200 を返すと、Stripe はもう送ってこない＝払われたお金の記録が消える。
         取引の途中で落ちたなら何も入っていないし、入ったあとで落ちたなら
         送り直しは `already` になる（二重にならない）。 */
      logger.warn(`stripe webhook: ${event.type} not written`, codeOf(e));
      res.status(503).json({error: "try again"});
      return true;
    }
    /* 出すのは知らせの種類と扱いだけ。名前も額も ID も出さない。 */
    if (outcome === "not-ours" || outcome === "no-tip") {
      logger.warn(`stripe webhook: ${event.type} ${outcome}`);
    } else {
      logger.info(`stripe webhook: ${event.type} ${outcome}`);
    }
    /* **配信のチャットは、書けたときだけ。** Stripe の再送（`already`）では
       書かない。同じ知らせが同時に2通来て、両方が手前の安い門をすり抜けても、
       取引の中で `written` になるのは1通だけ。 */
    if (outcome === "written" && chat) await sayTip(chat);
    res.json({received: true, outcome});
    return true;
  }

  return false;
}
