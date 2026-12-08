/**
 * 島の投げ銭の**名前**。面・案内・チャットの文・アラートの字は、全部ここから引く。
 *
 * あやとが決めた（2026-11-28。#1469・#1477）:
 *
 * | 何の名前 | 字 |
 * | --- | --- |
 * | 面（`/tip`） | あやと配信の応援所 |
 * | 投げ銭の呼び名（1円＝1ちゅ～る） | ちゅ～る |
 * | 掛け声（配信のチャットの1行の締め） | ないちゅ～る👏👏👏 |
 *
 * 「ちゅ～る」は、いなば食品の商品名と重なるので、変える日が来ても**替えるのはこの1行**で済むように、字を面に直に書かない。
 * 表記は「ちゅ～る」（波ダッシュではなく全角チルダ。#1469 の依頼どおり）。
 *
 * **Functions にも同じ字が1か所ある**（`functions/src/tip.ts` の `TIP_NAME`・`TIP_PLACE`・`TIP_CHEER`。
 * 配信のチャットの1行と、支払いの画面の品名）。サイトと Functions は別々に配るので、片方から読めない。
 * 2か所が同じ字かは `functions/selftest/tip_selftest.mjs` が毎回突き合わせる（ずれたら赤）。
 */
export const TIP_NAME = "ちゅ～る";

/** 面の名前（題・頭の札・道しるべ・特商法とプライバシーポリシーの呼び方） */
export const TIP_PLACE = "あやと配信の応援所";

/** 掛け声。「ナイス」と呼び名を掛けたもの。呼び名を替えたら、ここも一緒に替わる */
export const TIP_CHEER = `ない${TIP_NAME}👏👏👏`;

/**
 * `1000` → `1,000ちゅ～る`。**1円＝1ちゅ～る**なので、数は払う額（円）そのもの。
 * 口も台帳も円で持つ（`yen`）。ちゅ～るは見せる字の上だけの呼び方で、数を換えない
 */
export const tipCount = (n: number): string => `${n.toLocaleString("ja-JP")}${TIP_NAME}`;

/** `1000` → `1,000円`（払う額を言うところで、ちゅ～るの数に添える） */
export const tipYen = (n: number): string => `${n.toLocaleString("ja-JP")}円`;

/**
 * 支払いの画面（Stripe）で出している払いかた。応援所の面（あらましと最終確認）が言う。
 * **出しているものだけを書く**（PayPay は使えるようになるまで書かない。#1479）。
 * Link（Stripe のかんたん支払い）は出さない（決定の記録 0049。ダッシュボードで切る）。
 * 特商法の表記（`app/tokushoho/page.tsx` の「支払い方法」）にも同じ並びがある。替えるときは両方を直す。
 */
export const TIP_PAY_WAYS = ["クレジットカード", "Apple Pay", "Google Pay"] as const;

/* ---------------------------------------------------------------- 応援所の札（決定の記録 0049） */

/**
 * 使いみちの札の1行目（折ってよい塊ごと）。2行目からは**いまの目標の名前と使いみち**で、ここには書かない
 * （目標の行の `use`。机で書く。`GET /state` の `fundGoal`）。
 */
export const TIP_USE_LEAD: readonly string[] = ["届いた応援は、", "ぜんぶ配信で使います。"];

/**
 * 「ここから届けると」の並び。**額の数字の正は `docs/island-money.md` 1章**
 * （1,000円で届く額。手数料の率が変わったら、あちらを直してからここを直す）。
 * 他の投げ銭の場所の名前は書かない。「手数料が一切かからない」とは書かない（決済の手数料はかかる）。
 */
export const TIP_GAINS: readonly { head: string; body?: string }[] = [
  {
    head: "届ける人の手数料は0円",
    body: "あやとに届くのは、決済の手数料（約3.6%）を引いた残り全部。1,000円なら約960円（YouTube のスーパーチャットは約636円）",
  },
  { head: "配信の画面に、演出つきで出せる", body: "なしも選べる" },
  { head: "100円から、あなたのキャラクターを島で作る" },
  { head: "キャラクターの服を選んで、アラートに出せる" },
  { head: "島のゲームなどにも、少しずつ広げていく" },
];

/* ---------------------------------------------------------------- 配信エフェクト */

/**
 * 島の応援の**配信エフェクト**（決定の記録 0036・0038・0039。#1481）。演出は島の応援にだけ出し、スパチャと Doneru には出さない。
 *
 * - `id` … 支払いの `metadata.effect`・台帳（`islandSiteTips.effect`）・アラートの1枚が運ぶ字。**一度出したら変えない**
 *   （台帳に残った字で、机の「もう一度出す」も同じ演出を出す）
 * - `name` … 応援所で見せる名前
 * - `from` … その演出が選べるようになる段の下の端（円）。段の切れ目はスパチャの7色（11月の城の動画の段と同じ）。
 *   **いちばん下の段（100〜199 円）には演出が無い**（決定の記録 0039。アラートは出る）
 *
 * 置き場は決定の記録 0039 の表（選べる数 0・1・2・5・6・8・10 はあやと、どれをどの段に置くかは運営。
 * どの演出も試作より安い段には下ろさない）。
 * **同じ段の中では、先に書いたものが「選ばなかったときの演出」**（`defaultEffect`。試作でいちばん上の段にあったもの）。
 * 描きかたは `app/alertbox/tipfx/effects.ts` の `MAKERS`（ここに無い id・描きかたの無い id は型で落ちる）。
 *
 * **Functions にも写しがある**（`functions/src/tip.ts`。支払いを作る口と台帳を書く1本が、選べるものかを確かめる）。
 * 2か所が同じかは `functions/selftest/tip_selftest.mjs` の 3c が毎回突き合わせる（ずれたら赤）。
 */
export const TIP_EFFECTS = [
  { id: "heart", name: "ふわふわハート", from: 200 },
  { id: "twinkle", name: "ふちのきらめき", from: 500 },
  { id: "snow", name: "粉雪", from: 1000 },
  { id: "starfall", name: "星のシャワー", from: 1000 },
  { id: "meteor", name: "流れ星", from: 1000 },
  { id: "blizzard", name: "雪のうず", from: 2000 },
  { id: "fireworks", name: "大輪の花火", from: 5000 },
  { id: "rainbow", name: "虹と紙吹雪", from: 5000 },
  { id: "aurora", name: "オーロラと光の精", from: 10000 },
  { id: "radiance", name: "後光と金の花びら", from: 10000 },
] as const;

export type TipEffect = (typeof TIP_EFFECTS)[number];
export type TipEffectId = TipEffect["id"];

/** 知っている演出の id か（台帳・アラートの1枚から読んだ字を確かめる） */
export const isTipEffect = (v: unknown): v is TipEffectId =>
  typeof v === "string" && TIP_EFFECTS.some((e) => e.id === v);

/**
 * 「演出なし」の印（決定の記録 0049）。**演出の表には入れない**（表は段ごとの演出の並び）。
 * これで払うと、名前・額・メッセージのアラートだけが出る（`app/alertbox/tipfx/pick.ts`）。
 * **Functions にも写しがある**（`functions/src/tip.ts`。3c が同じ字かを見る）。
 */
export const TIP_FX_NONE = "none";
export type TipFx = TipEffectId | typeof TIP_FX_NONE;

/** 演出の表の id か「なし」か（下書き・台帳から読んだ字を確かめる） */
export const isTipFx = (v: unknown): v is TipFx => v === TIP_FX_NONE || isTipEffect(v);

/** その額の段の下の端（円）。200 円より下・読めない額は 0（演出の無い段） */
const stepOf = (yen: number): number => {
  const y = Number.isFinite(yen) ? yen : 0;
  return TIP_EFFECTS.reduce<number>((s, e) => (e.from <= y && e.from > s ? e.from : s), 0);
};

/**
 * **その額で選べる演出。選べるものを決めるのは、この1本だけ**（口の確かめ・台帳の確かめ・応援所の並びが、全部ここを通る）。
 *
 * 「その額までの段の演出から全部」（決定の記録 0039。100〜/200〜/500〜/1,000〜/2,000〜/5,000〜/10,000〜 で 0/1/2/5/6/8/10 個）。
 * 変えるときは `functions/src/tip.ts` の写しと、数え上げの見張り（`app/alertbox/__tests__/tipfx.test.tsx`）も同じに直す
 */
export const choosableEffects = (yen: number): TipEffect[] =>
  TIP_EFFECTS.filter((e) => e.from <= stepOf(yen));

/** 選ばずに払った・知らない id のときの演出。**その額の段の、先に書いたもの**。200 円より下は演出なし（null） */
export const defaultEffect = (yen: number): TipEffectId | null =>
  TIP_EFFECTS.find((e) => e.from === stepOf(yen))?.id ?? null;
