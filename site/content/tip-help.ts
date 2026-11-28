/**
 * 応援所（`/tip`）の**困りごと（FAQ）の全一覧**。中身はここ1か所だけに置く（`docs/spec/tip-help.md` TH-1）。
 *
 * 読むのは「困ったときはこちら」の面（#1480。まだ無い）。**どの段で先に出すかは `at` の並び**で、
 * 1つ目がいちばん先。戻ってきた紙のどの字のときか（`views`）、チャンネルを結べなかったどの理由のときか（`fixes`）は
 * 画面の分かれ道の鍵をそのまま使う（`components/tip/back.ts` の `BackView`・`lib/auth.tsx` の `LinkWhy`）。
 *
 * 書きかたの決まりは `docs/spec/tip-help.md`。守れているかは `site/selftest/tiphelp_selftest.mjs` が数で止める
 * （パスワードを聞かない・払えたか分からない人に払い直させない・お金とアカウントの話は非公開へ・PayPay を使えると書かない・
 * 呼び名の断りは特商法の表記と同じ字・専門の言葉と絵文字を使わない・名指した画面の字が画面に在る）。
 * 人が読む一覧は `node tools/tip/tip_help_md.mjs` で出す（ここを写した文書を置かない）。
 */
import type { BackView } from "@/components/tip/back";
import type { LinkWhy } from "@/lib/auth";
import { TIP_NAME } from "@/content/tip";

/** 呼び名。替えるのは `content/tip.ts` の1行 */
const T = TIP_NAME;

/** 困りごとの分けかた（#1480 の依頼の6つ）。並びはこの順で出す */
export type TipHelpCat = "open" | "account" | "amount" | "pay" | "deliver" | "contact";

export const TIP_HELP_CATS: readonly { key: TipHelpCat; title: string }[] = [
  { key: "open", title: "応援所を開くまで" },
  { key: "account", title: "Google・YouTube のアカウント" },
  { key: "amount", title: "金額とメッセージ" },
  { key: "pay", title: "支払い" },
  { key: "deliver", title: "お届けと配信" },
  { key: "contact", title: "問い合わせ" },
];

/**
 * 応援所の段（`components/tip/TipDesk.tsx` の表の紙）。**困りごとをどの段で先に出すか**の鍵。
 * 値は運営向けの注（画面には出さない）。
 */
export type TipHelpScreen = "enter" | "signin" | "channel" | "form" | "check" | "stripe" | "back" | "closed" | "after";

export const TIP_HELP_SCREENS: Record<TipHelpScreen, string> = {
  enter: "開いた直後（形だけの板・読めなかった。`TipWaiting`・`ReadAgainPanel`）",
  signin: "① YouTube で入る（`TipSignIn`）",
  channel: "② チャンネルを結べなかった（`TipNoChannel`。理由は `fixes`）",
  form: "③ いくら投げる？（`TipForm`）",
  check: "④ これで投げる？（`TipCheck`）",
  stripe: "Stripe の支払いの画面（島の外。出すのは移る前の④と、戻ってきた⑤）",
  back: "⑤ 支払いの画面から戻ってきた紙（`TipBack`。どの字かは `views`）",
  closed: "⑥ お休み（`TipClosed`）",
  after: "どの段にもいない（日がたってから。明細・領収・返金・消してほしい）",
};

/** 解けないときに聞く先。**お金・アカウント・個人のことは非公開**（`docs/spec/tip-help.md` TH-7） */
export type TipHelpAsk = "public" | "private";

/** 聞く先ごとの字。押しどころの字と、書いてほしいこと・書かないでほしいこと */
export const TIP_HELP_ASK: Record<TipHelpAsk, { go: string; say: string; write: readonly string[]; never: readonly string[] }> = {
  public: {
    go: "みんなに聞く",
    say: "答えは、ほかの人も読める。同じことで困っている人の助けになるよ。",
    write: ["どの画面で困ったか", "画面に出た字（そのまま）", "使った物（iPhone・Android・パソコン）"],
    never: ["パスワードや確認コード", "カードの番号", "メールアドレス", "支払いのこと（いつ・いくら払ったか）", "名前やメールアドレスが写った画面の写真"],
  },
  private: {
    go: "運営にだけ聞く",
    say: "運営だけが読む。お金・アカウント・自分のことは、こちらへ。",
    write: [
      "いつ（日と、だいたいの時刻）",
      "いくら",
      "YouTube の名前（@ ではじまる名前）",
      "使った物（iPhone・Android・パソコン）と、Safari や Chrome などの名前",
      "画面に出た字（そのまま）",
    ],
    never: ["パスワード", "確認コード", "カードの番号", "カードの裏の3けたか4けたの数字"],
  },
};

/** 手順を分ける端末。分けなくてよければ `all` だけ */
export type TipHelpDevice = "iphone" | "android" | "pc";

export type TipHelpSteps =
  | { readonly all: readonly string[]; readonly iphone?: never; readonly android?: never; readonly pc?: never }
  | ({ readonly all?: never } & { readonly [d in TipHelpDevice]?: readonly string[] });

/** 公式のヘルプ。**開いて中身を見た日**（`seen`）を持つ（TH-11） */
export type TipHelpLink = { readonly label: string; readonly href: string; readonly seen: string };

/** 島の中の面。道は面の側で組む（ここに道の字を書かない） */
export type TipHelpPage = "tokushoho" | "privacy" | "me";

export type TipHelp = {
  /** 変えない鍵。数え・並べ替え・計測（どれを開いたか）に使う */
  readonly id: string;
  readonly cat: TipHelpCat;
  /** 見出し。**読む人の頭の中の問い**（`docs/island-design.md` 5章の3） */
  readonly q: string;
  /** よくある原因（その人の言葉で。運営が答えるときにも読む） */
  readonly cause: readonly string[];
  /** 利用者向けの説明。短く、専門の言葉を使わない */
  readonly say: string;
  /** どこを押すか。番号の順。端末で違えば分ける */
  readonly steps: TipHelpSteps;
  /** 解けないときに聞く先 */
  readonly ask: TipHelpAsk;
  /** 先に出す段。**1つ目がいちばん先** */
  readonly at: readonly TipHelpScreen[];
  /** 戻ってきた紙のどの字のときか（`at` に `back` があるとき） */
  readonly views?: readonly BackView[];
  /** チャンネルを結べなかったどの理由のときか（`at` に `channel` があるとき） */
  readonly fixes?: readonly (LinkWhy | "none")[];
  /** この件が名指す**島の画面の字**（そのまま）。画面の字が変わったら赤くなる（TH-12） */
  readonly says?: readonly string[];
  readonly links?: readonly TipHelpLink[];
  readonly pages?: readonly TipHelpPage[];
  /** この件を消す・直す日（期限のある件だけ。TH-13） */
  readonly gone?: string;
};

/* ---------------------------------------------------------------- 公式のヘルプ（2026-11-28 に開いて見た） */

const SEEN = "2026-11-28";
const L = {
  recovery: { label: "Google アカウントの復元", href: "https://accounts.google.com/signin/recovery", seen: SEEN },
  recoverHelp: {
    label: "Google アカウントや Gmail を復元する方法（Google のヘルプ）",
    href: "https://support.google.com/accounts/answer/7682439?hl=ja",
    seen: SEEN,
  },
  ytSignin: {
    label: "YouTube のログインに関するヘルプ",
    href: "https://support.google.com/youtube/troubleshooter/3219097?hl=ja",
    seen: SEEN,
  },
  ytAccount: {
    label: "YouTube でアカウントを作成する（YouTube のヘルプ）",
    href: "https://support.google.com/youtube/answer/161805?hl=ja",
    seen: SEEN,
  },
  ytChannel: { label: "YouTube チャンネルの作成（YouTube のヘルプ）", href: "https://support.google.com/youtube/answer/1646861?hl=ja", seen: SEEN },
  ytProfile: {
    label: "YouTube チャンネルのプロフィールを管理する（名前とハンドル）",
    href: "https://support.google.com/youtube/answer/2657964?hl=ja",
    seen: SEEN,
  },
  twoStep: { label: "2 段階認証プロセス（Google のヘルプ）", href: "https://support.google.com/accounts/answer/185839?hl=ja", seen: SEEN },
  multi: {
    label: "複数のアカウントに同時にログインする（Google のヘルプ）",
    href: "https://support.google.com/accounts/answer/1721977?hl=ja",
    seen: SEEN,
  },
  browser: {
    label: "サポートされているブラウザでログインする（Google のヘルプ）",
    href: "https://support.google.com/accounts/answer/7675428?hl=ja",
    seen: SEEN,
  },
  linkedApps: {
    label: "Google アカウントと他のデベロッパーのアプリとのリンクを管理する",
    href: "https://support.google.com/accounts/answer/13533235?hl=ja",
    seen: SEEN,
  },
  safariPopup: {
    label: "Safari でポップアップをブロックする（Apple サポート）",
    href: "https://support.apple.com/ja-jp/102524",
    seen: SEEN,
  },
  chromePopup: {
    label: "Chrome でポップアップをブロックまたは許可する（Google のヘルプ）",
    href: "https://support.google.com/chrome/answer/95472?hl=ja",
    seen: SEEN,
  },
  applePay: { label: "Apple Pay を設定する（Apple サポート）", href: "https://support.apple.com/ja-jp/108398", seen: SEEN },
  googleWallet: {
    label: "Google ウォレットにカードを追加する（Google のヘルプ）",
    href: "https://support.google.com/wallet/answer/12058983?hl=ja",
    seen: SEEN,
  },
  stripeUnknown: {
    label: "Stripe から心当たりがない請求があった場合（Stripe のサポート）",
    href: "https://support.stripe.com/questions/charge-you-dont-recognize-from-stripe?locale=ja-JP",
    seen: SEEN,
  },
} as const satisfies Record<string, TipHelpLink>;

/* ---------------------------------------------------------------- 手順のかけら（同じ字を何件にも書かない） */

/** 払えたか分からないときの、確かめる3つの道（TH-6） */
const CHECK_PATHS = [
  "支払いのあとに戻ってきた応援所の画面がまだ開いていれば、「確認する」を押す",
  "Stripe（支払いの会社）からメールが届いていれば、それを見る",
  "カードの明細か、カード会社のアプリの「ご利用」を見る",
] as const;

/** 読みなおす（端末ごと） */
const RELOAD = {
  iphone: "いちばん上のアドレスの横の「↻」を押す",
  android: "画面をいちばん上まで戻して、上から下へ指で引っぱる",
  pc: "いちばん上のアドレスの横の「↻」を押す（キーボードなら F5）",
} as const;

/* ---------------------------------------------------------------- 一覧 */

export const TIP_HELP: readonly TipHelp[] = [
  /* ======================== 応援所を開くまで ======================== */
  {
    id: "o-what",
    cat: "open",
    q: `${T}って何？`,
    cause: ["応援所での投げ銭の呼び名が、はじめて見る言葉"],
    say: `${T}は、あやとへの投げ銭の呼び名。1円が1${T}。前もってお金を入れておくこと（チャージ）や残高は無くて、投げるたびにその場で払う。`,
    steps: { all: ["金額を選ぶか入れる", "メッセージを書く（なくてもいい）", "「たしかめる」を押して、額を見てから払う"] },
    ask: "public",
    at: ["form", "enter"],
    says: ["たしかめる"],
  },
  {
    id: "o-inaba",
    cat: "open",
    q: `いなば食品の「${T}」と関係ある？`,
    cause: ["同じ名前のおやつがある"],
    /* 字は特商法の表記（`app/tokushoho/page.tsx` の `tks-note`）と同じ。食い違ったら見張りが止める */
    say: `「${T}」は応援の呼び名です。いなば食品の商品・会社とは関係ありません。`,
    steps: { all: ["そのまま応援所で、金額を選ぶ"] },
    ask: "public",
    at: ["enter", "form"],
    pages: ["tokushoho"],
  },
  {
    id: "o-device",
    cat: "open",
    q: "スマホでもパソコンでも投げられる？",
    cause: ["どの物で開けばいいか分からない"],
    say: "iPhone・Android・パソコンのどれでも投げられる。インターネットを見るアプリ（Safari や Chrome）で開いてね。",
    steps: {
      iphone: ["応援所を Safari か Chrome で開く"],
      android: ["応援所を Chrome で開く"],
      pc: ["応援所を Chrome・Edge・Safari などで開く"],
    },
    ask: "public",
    at: ["enter"],
  },
  {
    id: "o-safe",
    cat: "open",
    q: "カードの番号を島に入れるの？ 安全？",
    cause: ["知らないサイトにカードの番号を入れるのがこわい"],
    say: "カードの番号は、島ではなく Stripe（支払いの会社）の画面に入れる。島にはカードの番号は届かない。島が残すものは、プライバシーポリシーに書いてある。",
    steps: { all: ["「これで投げる？」で額を見る", "「を払う」を押すと、Stripe の画面に移る", "カードの番号は、その Stripe の画面に入れる"] },
    ask: "public",
    at: ["check", "enter"],
    says: ["これで投げる？", "を払う"],
    pages: ["privacy"],
  },
  {
    id: "o-blank",
    cat: "open",
    q: "応援所が開かない・真っ白のまま",
    cause: ["電波が弱い", "スマホやアプリが古い", "LINE などのアプリの中で開いている"],
    say: "読みこみが途中で止まっていることが多い。読みなおすか、電波のいい所で開きなおしてね。",
    steps: {
      iphone: [RELOAD.iphone, "それでも白いままなら、Safari で開きなおす", "iPhone の「設定」→「一般」→「ソフトウェアアップデート」で新しくする"],
      android: [RELOAD.android, "それでも白いままなら、Chrome で開きなおす", "Play ストアで Chrome を新しくする"],
      pc: [RELOAD.pc, "それでも白いままなら、別のアプリ（Chrome・Edge など）で開く"],
    },
    ask: "public",
    at: ["enter"],
  },
  {
    id: "o-wait",
    cat: "open",
    q: "薄い板のまま進まない・「読みに行けなかった」と出た",
    cause: ["電波が弱い", "島のほうが混んでいる"],
    say: "少し待ってから読みなおすと、たいてい出る。",
    steps: { all: ["「もう一度よみこむ」があれば押す", "無ければ、少し待ってから画面を読みなおす", "Wi-Fi とモバイルの電波を切り替えてみる"] },
    ask: "public",
    at: ["enter", "form"],
    says: ["読みに行けなかった", "もう一度よみこむ"],
  },
  {
    id: "o-inapp",
    cat: "open",
    q: "LINE や X、Instagram から開いたら、ログインできない",
    cause: ["アプリの中で開いた画面では、Google がログインを止めることがある（「このブラウザまたはアプリは安全でない可能性があります」）"],
    say: "LINE・X・Instagram などのアプリの中で開くと、Google のログインが通らないことがある。Safari や Chrome で開きなおしてね。",
    steps: {
      iphone: ["画面の右上か右下の「…」か、共有のマーク（四角に上向きの矢印）を押す", "「Safari で開く」か「ブラウザで開く」を押す", "開いた Safari で「YouTubeでログイン」を押す"],
      android: ["画面の右上の「︙」を押す", "「ブラウザで開く」か「Chrome で開く」を押す", "開いた Chrome で「YouTubeでログイン」を押す"],
    },
    ask: "public",
    at: ["enter", "signin"],
    says: ["YouTubeでログイン"],
    links: [L.browser],
  },
  {
    id: "o-closed",
    cat: "open",
    q: "「いまは、投げ銭をお休みしています」と出た",
    cause: ["島のほうで、投げ銭を止めている"],
    say: "島のほうで止めているあいだは投げられない。少しあとで、もう一度開いてね。",
    steps: { all: ["少し待つ", "画面を読みなおす"] },
    ask: "public",
    at: ["closed"],
    says: ["いまは、投げ銭をお休みしています"],
  },

  /* ======================== Google・YouTube のアカウント ======================== */
  {
    id: "a-need",
    cat: "account",
    q: "YouTube のチャンネルがなくても投げられる？",
    cause: ["YouTube を見るだけで、自分のチャンネルを作っていない"],
    say: "投げるには、YouTube のチャンネルで島に入る。アラートには、そのチャンネルの名前が出る。チャンネルは、YouTube の設定から無料で作れる。",
    steps: {
      all: [
        "YouTube を開いて、右上か右下の自分のアイコンを押す",
        "「設定」→「アカウント」→「チャンネルを作成」を押す",
        "名前とハンドル（@ ではじまる名前）を決めて、「チャンネルを作成」を押す",
        "応援所にもどって、「YouTubeでログイン」を押す",
      ],
    },
    ask: "public",
    at: ["signin", "enter"],
    says: ["YouTubeでログイン"],
    links: [L.ytChannel, L.ytAccount],
  },
  {
    id: "a-how",
    cat: "account",
    q: "ログインのしかたが分からない",
    cause: ["Google の画面に移ってから、何を押せばいいか分からない"],
    say: "YouTube には Google アカウントで入る。パスワードは Google の画面にだけ入れる。島や案内鳥がパスワードを聞くことはない。",
    steps: {
      all: [
        "「YouTubeでログイン」を押す",
        "Google の画面で、配信にコメントしているアカウントを選ぶ（はじめてなら、メールアドレスとパスワードを Google の画面に入れる）",
        "「このアプリは確認されていません」と出たら、左下の「詳細」→「あやと島（安全ではないページ）に移動」を押す",
        "「YouTube」と書いてある行にチェックが入っているのを見て、「続行」を押す",
        "応援所にもどって「いくら投げる？」が出たら、入れた",
      ],
    },
    ask: "public",
    at: ["signin"],
    says: ["YouTubeでログイン", "いくら投げる？"],
    links: [L.ytAccount],
  },
  {
    id: "a-warn",
    cat: "account",
    q: "「このアプリは確認されていません」と出た",
    cause: ["Google による島の確認が、まだ終わっていない（終われば出なくなる）"],
    say: "島へのログインで、いまは必ず出る画面。押して進んで大丈夫。",
    steps: {
      all: ["画面の左下の、小さな字の「詳細」を押す", "いちばん下の「あやと島（安全ではないページ）に移動」を押す", "そのままログインを続ける"],
    },
    ask: "public",
    at: ["signin", "channel"],
    says: ["このアプリは確認されていません", "あやと島（安全ではないページ）に移動"],
    gone: "Google の確認が終わって、この画面が出なくなった日（#147）",
  },
  {
    id: "a-nothing",
    cat: "account",
    q: "「YouTubeでログイン」を押しても、何も起きない",
    cause: ["画面が出きる前に押した", "Safari や Chrome が、新しい画面を開くのを止めた"],
    say: "少し待ってからもう一度押すと、たいてい Google の画面が開く。それでも開かないときは、新しい画面を開くのを許してね。",
    steps: {
      iphone: ["少し待って、もう一度「YouTubeでログイン」を押す", "開かなければ、iPhone の「設定」→「Safari」（無ければ「アプリ」→「Safari」）→「ポップアップをブロック」を切る", "応援所を読みなおして、もう一度押す"],
      android: ["少し待って、もう一度「YouTubeでログイン」を押す", "開かなければ、Chrome の右上の「︙」→「設定」→「サイトの設定」→「ポップアップとリダイレクト」で許す", "応援所を読みなおして、もう一度押す"],
      pc: ["少し待って、もう一度「YouTubeでログイン」を押す", "いちばん上のアドレスの右に、止めた印が出ていたら押して「常に許可」を選ぶ", "応援所を読みなおして、もう一度押す"],
    },
    ask: "public",
    at: ["signin", "channel"],
    says: ["YouTubeでログイン"],
    links: [L.safariPopup, L.chromePopup],
  },
  {
    id: "a-tab",
    cat: "account",
    q: "Google の画面から、応援所に戻ってこない",
    cause: ["Google の画面が、別の画面（タブ）で開いたまま"],
    say: "Google の画面を最後まで進めると、ふつうは自分で閉じて応援所に戻る。残っていたら閉じて、応援所の画面にもどってね。",
    steps: {
      iphone: ["Google の画面を最後（「続行」）まで進める", "残っていたら、右下の四角いマークを押して、応援所の画面を選ぶ"],
      android: ["Google の画面を最後（「続行」）まで進める", "残っていたら、右上の数字の四角を押して、応援所の画面を選ぶ"],
      pc: ["Google の画面を最後（「続行」）まで進める", "残っていたら、その画面を閉じて、応援所の画面にもどる"],
    },
    ask: "public",
    at: ["signin", "channel"],
  },
  {
    id: "a-failed",
    cat: "account",
    q: "「ログインできませんでした」と出た",
    cause: ["途中で電波が切れた", "Google の画面の途中で戻った"],
    say: "もう一度押せば、たいてい入れる。何度も出るときは、Safari か Chrome で開きなおしてね。",
    steps: { all: ["「YouTubeでログイン」をもう一度押す", "何度も出るなら、Safari か Chrome で応援所を開きなおす", "「準備している最中です」と出たときは、時間をおいてから"] },
    ask: "public",
    at: ["signin"],
    says: ["ログインできませんでした", "いまログインを準備している最中です", "YouTubeでログイン"],
  },
  {
    id: "a-loop",
    cat: "account",
    q: "入ったのに、また「YouTube で入ろう」に戻る",
    cause: ["プライベートブラウズ（シークレット）で開いている", "ログインのあと、別のアプリや別の画面に移った"],
    say: "ログインしたことを残さない開きかただと、入っても戻されることがある。ふつうの開きかたで、同じ画面のまま入ってね。",
    steps: {
      iphone: ["Safari の右下の四角いマークを押して、「プライベート」になっていたら、ふつうの画面に切り替える", "応援所を開きなおして、「YouTubeでログイン」を押す"],
      android: ["Chrome の「シークレット タブ」で開いていたら、ふつうのタブで開きなおす", "「YouTubeでログイン」を押す"],
      pc: ["シークレット（プライベート）の画面で開いていたら、ふつうの画面で開きなおす", "「YouTubeでログイン」を押す"],
    },
    ask: "public",
    at: ["signin"],
    says: ["YouTube で入ろう", "YouTubeでログイン"],
  },
  {
    id: "a-password",
    cat: "account",
    q: "YouTube のパスワードを忘れた",
    cause: ["YouTube のパスワードは、Google アカウントのパスワードと同じもの"],
    say: "YouTube には Google アカウントのパスワードで入る。忘れたら、Google の「アカウントの復元」で戻してね。島ではパスワードも確認コードも聞かない。ほかの人に代わりに入れてもらわないでね。",
    steps: {
      all: [
        "下の「Google アカウントの復元」を開く",
        "YouTube で使っているメールアドレスか電話番号を入れる",
        "Google の質問に、分かるところまで答える",
        "新しいパスワードを決める（前に使っていないもの）",
        "応援所にもどって、「YouTubeでログイン」を押す",
      ],
    },
    ask: "private",
    at: ["signin"],
    says: ["YouTubeでログイン"],
    links: [L.recovery, L.recoverHelp, L.ytSignin],
  },
  {
    id: "a-email",
    cat: "account",
    q: "どのメールアドレスで入っていたか分からない",
    cause: ["Google アカウントを2つ以上持っている", "前の機種で作ったアカウント"],
    say: "Google の「アカウントの復元」から探せる。島ではメールアドレスを聞かない。",
    steps: {
      all: [
        "下の「Google アカウントの復元」を開く",
        "「メールアドレスを忘れた場合」を押す",
        "Google の画面にそって、電話番号や名前を入れる",
        "見つかったアカウントで、応援所の「YouTubeでログイン」を押す",
      ],
    },
    ask: "private",
    at: ["signin"],
    says: ["YouTubeでログイン"],
    links: [L.recovery, L.recoverHelp],
  },
  {
    id: "a-code",
    cat: "account",
    q: "確認コードやスマホの確認が届かない",
    cause: ["Google の2段階の確かめ（2段階認証）が入っている", "確かめに使うスマホや電話番号が手元に無い"],
    say: "確認コードは Google から届くもので、島からは送らない。コードは誰にも教えないでね（Google も電話でコードを聞かない）。",
    steps: {
      all: [
        "スマホに「ログインしようとしていますか？」が来たら「はい」を押す",
        "届かなければ、Google の画面の「別の方法を試す」を押して、別の確かめかたを選ぶ",
        "どれも使えないときは、下の Google のヘルプにそって戻す",
      ],
    },
    ask: "private",
    at: ["signin"],
    links: [L.twoStep, L.ytSignin],
  },
  {
    id: "a-scope",
    cat: "account",
    q: "「YouTube のチェックを入れよう」と出た",
    cause: ["Google の画面で、「YouTube」と書いてある行のチェックが外れていた"],
    say: "島が YouTube のチャンネルの名前を読むには、そのチェックが要る。もう一度チェックを入れて進めてね。",
    steps: {
      all: ["「チェックを入れて、もう一度」を押す", "開いた Google の画面で、「YouTube」と書いてある行にチェックを入れる", "「続行」を押す"],
    },
    ask: "public",
    at: ["channel"],
    fixes: ["scope"],
    says: ["YouTube のチェックを入れよう", "チェックを入れて、もう一度"],
  },
  {
    id: "a-nochannel",
    cat: "account",
    q: "「チャンネルのあるアカウントを選ぼう」と出た",
    cause: ["選んだ Google アカウントに、YouTube のチャンネルが無い", "配信にコメントしているのは別のアカウント"],
    say: "配信にコメントしているアカウントを選びなおしてね。どれか分からないときは、YouTube で自分の名前を見てから選ぶ。",
    steps: {
      all: [
        "YouTube を開いて、自分のアイコンを押し、@ ではじまる名前を見ておく",
        "応援所で「アカウントを選びなおす」を押す",
        "その名前のアカウントを選ぶ",
        "チャンネルがまだ無ければ、「YouTube のチャンネルがなくても投げられる？」の手順で作る",
      ],
    },
    ask: "private",
    at: ["channel"],
    fixes: ["no-channel"],
    says: ["チャンネルのあるアカウントを選ぼう", "アカウントを選びなおす"],
    links: [L.ytChannel, L.multi],
  },
  {
    id: "a-many",
    cat: "account",
    q: "アカウントやチャンネルが2つ以上ある",
    cause: ["Google アカウントを2つ以上持っている", "1つのアカウントに、チャンネルが2つ以上ある"],
    say: "アラートに出るのは、島に入ったときに選んだチャンネル。配信にコメントしているほうを選んでね。",
    steps: {
      all: [
        "応援所で「アカウントを選びなおす」か「アカウントを選んで入りなおす」を押す",
        "配信にコメントしているアカウントを選ぶ",
        "途中でチャンネルを選ぶ画面が出たら、配信にコメントしているチャンネルを選ぶ",
        "「いくら投げる？」の「◯◯ として投げる」の名前を見る",
      ],
    },
    ask: "private",
    at: ["channel", "form"],
    fixes: ["no-channel", "none"],
    says: ["アカウントを選びなおす", "アカウントを選んで入りなおす", "として投げる"],
    links: [L.multi],
  },
  {
    id: "a-retry",
    cat: "account",
    q: "「いま確かめられなかった」と出た",
    cause: ["YouTube が混んでいた", "電波が弱かった"],
    say: "少し待ってから、もう一度たしかめれば通ることが多い。入りなおさなくていい。",
    steps: { all: ["少し待つ", "「もう一度たしかめる」を押す"] },
    ask: "public",
    at: ["channel"],
    fixes: ["quota", "down"],
    says: ["いま確かめられなかった", "もう一度たしかめる"],
  },
  {
    id: "a-again",
    cat: "account",
    q: "「入りなおそう」と出た",
    cause: ["ログインが途中で切れた"],
    say: "もう一度入りなおせば通る。",
    steps: { all: ["「YouTubeで入りなおす」を押す", "Google の画面で、さっきと同じアカウントを選ぶ"] },
    ask: "public",
    at: ["channel"],
    fixes: ["bad-token"],
    says: ["入りなおそう", "YouTubeで入りなおす"],
  },
  {
    id: "a-connect",
    cat: "account",
    q: "「YouTube とつなごう」と出た",
    cause: ["前にログインしたまま、YouTube のチャンネルとまだつながっていない"],
    say: "アカウントを選びなおして、「YouTube」の行にチェックを入れれば、つながる。",
    steps: {
      all: ["「アカウントを選んで入りなおす」を押す", "配信にコメントしているアカウントを選ぶ", "「YouTube」と書いてある行にチェックを入れて、「続行」を押す"],
    },
    ask: "public",
    at: ["channel"],
    fixes: ["none"],
    says: ["YouTube とつなごう", "アカウントを選んで入りなおす"],
  },
  {
    id: "a-wrong",
    cat: "account",
    q: "「◯◯ として投げる」の名前が、自分のチャンネルと違う",
    cause: ["別の Google アカウントで入っている"],
    say: "払う前なら、入りなおせば直る。一度ログアウトしてから、配信にコメントしているアカウントで入ってね。",
    steps: {
      all: [
        "島の上の自分のアイコンを押して、「じぶんのこと」を開く",
        "「ログアウト」を押す",
        "応援所にもどって「YouTubeでログイン」を押し、配信にコメントしているアカウントを選ぶ",
      ],
    },
    ask: "public",
    at: ["form", "check"],
    says: ["として投げる", "ログアウト", "YouTubeでログイン"],
    pages: ["me"],
  },
  {
    id: "a-revoke",
    cat: "account",
    q: "島への許可をやめたい",
    cause: ["もう島にログインしない"],
    say: "Google アカウントの「リンク済みアプリ」から、島への許可をいつでも取り消せる。島に残っているものを消したいときは、運営にだけ知らせてね。",
    steps: {
      all: ["下の Google のヘルプにそって、Google アカウントの「リンク済みアプリ」を開く", "「あやと島」を選ぶ", "許可を取り消す"],
    },
    ask: "private",
    at: ["after"],
    links: [L.linkedApps],
    pages: ["privacy"],
  },

  /* ======================== 金額とメッセージ ======================== */
  {
    id: "m-type",
    cat: "amount",
    q: "金額はどう入れる？",
    cause: ["入れる場所と、ボタンの使いかたが分からない"],
    say: "下のボタンを押すか、「¥」の欄に数字を入れる。全角の数字や「,」が入っても大丈夫。",
    steps: {
      all: ["「¥200」「¥500」などのボタンを押す。ほかの額なら、「¥」の欄を押す", "いま入っている数字を消して、数字を入れる", "「たしかめる」を押す"],
    },
    ask: "public",
    at: ["form"],
    says: ["たしかめる"],
  },
  {
    id: "m-range",
    cat: "amount",
    q: "いくらから、いくらまで投げられる？",
    cause: ["少ない額や大きい額を投げたい"],
    say: "1回 ¥100 から ¥99,999,999 まで。",
    steps: { all: ["「¥」の欄に額を入れる", "欄の下の字が赤くならなければ、「たしかめる」を押せる"] },
    ask: "public",
    at: ["form"],
    says: ["たしかめる"],
    pages: ["tokushoho"],
  },
  {
    id: "m-append",
    cat: "amount",
    q: "打った数字が、前の数字のうしろにつく（「100500」になる）",
    cause: ["はじめから入っている数字を消さずに打った"],
    say: "欄の数字を全部消してから打ってね。ボタンを押すと、その額に入れ替わる。",
    steps: {
      iphone: ["「¥」の欄を長押しして、「すべてを選択」を押す", "そのまま数字を打つ（前の数字と入れ替わる）"],
      android: ["「¥」の欄を長押しして、「すべて選択」を押す", "そのまま数字を打つ（前の数字と入れ替わる）"],
      pc: ["「¥」の欄を押して、Ctrl キーを押しながら A（Mac は command キーを押しながら A）", "そのまま数字を打つ（前の数字と入れ替わる）"],
    },
    ask: "public",
    at: ["form"],
  },
  {
    id: "m-revert",
    cat: "amount",
    q: "入れた額が戻る・前に入れた額が出てくる",
    cause: [
      "支払いの画面から戻ったときは、前に入れた額とメッセージを残している（打ちなおさなくていいように）",
      `${T}が届いたあとと、画面を閉じて開きなおしたときは、はじめの額にもどる`,
    ],
    say: "支払いの画面から戻ると、さっき入れた額とメッセージがそのまま出る。変えたいときは、欄を消して入れなおしてね。",
    steps: { all: ["「¥」の欄の数字を全部消す", "入れたい額を打つか、ボタンを押す", "「たしかめる」の前に、欄の額を見る"] },
    ask: "public",
    at: ["form"],
    says: ["たしかめる"],
  },
  {
    id: "m-error",
    cat: "amount",
    q: "「数字だけで入れてね」「¥100 から投げられるよ」と出て、進めない",
    cause: ["数字ではない字（「.」「-」「千」など）が入っている", "¥100 より少ない", "欄が空っぽ"],
    say: "欄の下の字が、どこを直せばいいかを言っている。数字だけで、¥100 から入れてね。",
    steps: { all: ["「¥」の欄を全部消す", "100 以上の数字だけを打つ（例: 500）", "「たしかめる」を押す"] },
    ask: "public",
    at: ["form"],
    says: ["数字だけで入れてね", "から投げられるよ", "たしかめる"],
  },
  {
    id: "m-keyboard",
    cat: "amount",
    q: "スマホのキーボードが閉じない・「たしかめる」が隠れる",
    cause: ["数字のキーボードには、閉じるボタンが無いことがある"],
    say: "キーボードの外の、字もボタンも無い所を押すと閉じる。閉じなくても、画面を下へ動かせば「たしかめる」が出る。",
    steps: {
      iphone: ["キーボードの上に「完了」があれば押す", "無ければ、画面の上のほうの、字もボタンも無い所を押す", "それでも閉じなければ、画面を指で上へ動かして「たしかめる」を出す"],
      android: ["画面のいちばん下の「◁」か「∨」を押す（線だけの画面なら、画面の左か右の端から内側へ指をすべらせる）", "キーボードの「完了」や「次へ」を押してもいい", "それでも隠れていれば、画面を指で上へ動かして「たしかめる」を出す"],
    },
    ask: "public",
    at: ["form"],
    says: ["たしかめる"],
  },
  {
    id: "m-optional",
    cat: "amount",
    q: "メッセージは書かないとだめ？",
    cause: ["何を書けばいいか分からない"],
    say: "書かなくても投げられる。そのときは、名前と額だけが出る。",
    steps: { all: ["メッセージの欄を空のまま、「たしかめる」を押す", "「これで投げる？」の「メッセージ」が「なし」になっているのを見る"] },
    ask: "public",
    at: ["form", "check"],
    says: ["たしかめる", "これで投げる？", "名前と額だけ出る"],
  },
  {
    id: "m-length",
    cat: "amount",
    q: "メッセージは何字まで書ける？",
    cause: ["長いメッセージを送りたい"],
    say: "欄の下の「あと ◯字」が 0 になるところまで。絵文字は、1つで2字ぶん以上になることがある。",
    steps: { all: ["メッセージを書く", "欄の下の「あと ◯字」を見る", "0 になったら、それ以上は打てない"] },
    ask: "public",
    at: ["form"],
  },
  {
    id: "m-ngword",
    cat: "amount",
    q: "「使えない言葉が入っています」と出た",
    cause: ["配信に出せない言葉が、メッセージに入っている"],
    say: "払う前に止めているので、お金は動いていない。言い方を変えて書きなおしてね。",
    steps: { all: ["メッセージの言い方を変える", "「たしかめる」をもう一度押す"] },
    ask: "public",
    at: ["form"],
    says: ["使えない言葉が入っています", "たしかめる"],
  },
  {
    id: "m-fix",
    cat: "amount",
    q: "「これで投げる？」で、額やメッセージを直したい",
    cause: ["額を見てから、変えたくなった"],
    say: "払う前なら、何度でも直せる。",
    steps: { all: ["いちばん下の「なおす」を押す", "額とメッセージを直す", "もう一度「たしかめる」を押す"] },
    ask: "public",
    at: ["check"],
    says: ["これで投げる？", "なおす", "たしかめる"],
  },
  {
    id: "m-range-fail",
    cat: "amount",
    q: "「額かメッセージを、なおしてもう一度。」と出た",
    cause: ["額かメッセージが、投げられる幅から外れていた"],
    say: "払う前に止めているので、お金は動いていない。額とメッセージを見なおしてね。",
    steps: { all: ["額が ¥100 からになっているかを見る", "メッセージの「あと ◯字」が 0 より下になっていないかを見る", "「たしかめる」をもう一度押す"] },
    ask: "public",
    at: ["form"],
    says: ["額かメッセージを、なおしてもう一度。", "たしかめる"],
  },
  {
    id: "m-today",
    cat: "amount",
    q: "「今日はここまで。また明日、投げてね。」と出た",
    cause: ["1日のうちに、支払いの画面をとてもたくさん開いた"],
    say: "今日はこれ以上、支払いの画面を開けない。お金は動いていない。明日になったら、また投げられる。",
    steps: { all: ["今日は「島へもどる」", "明日、応援所を開きなおす"] },
    ask: "public",
    at: ["check", "form"],
    says: ["今日はここまで。また明日、投げてね。"],
  },
  {
    id: "m-bonus",
    cat: "amount",
    q: "特典はある？",
    cause: ["投げた額で何かもらえるのか知りたい"],
    say: "特典は無い。投げた額は、あやとへの応援の記録（月ごとのふりかえりの応援の順位など）に入る。",
    steps: { all: ["そのまま、投げたい額を選ぶ"] },
    ask: "public",
    at: ["form"],
    pages: ["privacy"],
  },

  /* ======================== 支払い ======================== */
  {
    id: "p-how",
    cat: "pay",
    q: "支払いの画面で、何をすればいい？",
    cause: ["Stripe の画面に移ってから、何を入れるか分からない"],
    say: "Stripe（支払いの会社）の画面で、メールアドレスとカードを入れて払う。払い終わると、自分で応援所に戻る。",
    steps: {
      all: [
        "「これで投げる？」で額を見て、「を払う」を押す",
        "Stripe の画面で、メールアドレスを入れる",
        "カードの番号・有効期限・カードの裏の数字・名前を入れる（Apple Pay や Google Pay のボタンがあれば、それを押してもいい）",
        "いちばん下の「支払う」を押す",
        "応援所に戻るまで、画面を閉じずに待つ",
      ],
    },
    ask: "public",
    at: ["check", "stripe"],
    says: ["これで投げる？", "を払う"],
  },
  {
    id: "p-stripe",
    cat: "pay",
    q: "「Stripe」って何？ 知らない画面に移ったけど大丈夫？",
    cause: ["島とは違う見た目の画面に移った"],
    say: "Stripe は、たくさんのお店が使っている支払いの会社。カードの番号はこの画面に入れて、島には届かない。",
    steps: { all: ["そのまま Stripe の画面で払う", "やめたいときは、左上の「←」を押す（応援所の入力にもどる）"] },
    ask: "public",
    at: ["check", "stripe"],
    pages: ["privacy", "tokushoho"],
  },
  {
    id: "p-methods",
    cat: "pay",
    q: "どんな払いかたが使える？ PayPay やコンビニは？",
    cause: ["カードを持っていない・ほかの払いかたにしたい"],
    say: "いまはカード（Apple Pay・Google Pay を含む）だけ。PayPay はまだ使えない。コンビニ払いや銀行振込は無い。",
    steps: { all: ["クレジットカードかデビットカードを用意する", "デビットやプリペイドのカードは、カード会社によって使えないことがある"] },
    ask: "public",
    at: ["check", "stripe", "enter"],
    pages: ["tokushoho"],
    gone: "PayPay が使えるようになった日（#1479）に、この件を直す",
  },
  {
    id: "p-wallet",
    cat: "pay",
    q: "Apple Pay や Google Pay のボタンが出ない",
    cause: ["スマホにカードが入っていない", "Apple Pay なら Safari、Google Pay なら Chrome で開いていない"],
    say: "ボタンが出なくても、カードの番号を入れれば払える。使いたいときは、スマホにカードを入れてから開きなおしてね。",
    steps: {
      iphone: ["「ウォレット」アプリを開いて、「＋」からカードを入れる", "応援所を Safari で開きなおす", "支払いの画面で「Apple Pay」を押す"],
      android: ["「Google ウォレット」アプリを開いて、「ウォレットに追加」からカードを入れる", "応援所を Chrome で開きなおす", "支払いの画面で「Google Pay」を押す"],
      pc: ["カードの番号を入れて払う（Mac の Safari に Apple Pay を入れていれば、Apple Pay も出る）"],
    },
    ask: "public",
    at: ["stripe", "check"],
    links: [L.applePay, L.googleWallet],
  },
  {
    id: "p-declined",
    cat: "pay",
    q: "カードが使えない・断られた",
    cause: ["番号・有効期限・裏の数字の打ちまちがい", "カードの使える額をこえた", "カード会社が、インターネットでの支払いを止めている"],
    say: "断られたときは、お金は動いていない。打ちなおすか、別のカードにしてね。何度も続くときは、カード会社に聞いてね。",
    steps: { all: ["カードの番号・有効期限・裏の数字を打ちなおす", "別のカードで払う", "それでも断られたら、カードの裏の電話番号から、カード会社に聞く"] },
    ask: "private",
    at: ["stripe"],
  },
  {
    id: "p-auth",
    cat: "pay",
    q: "カード会社の確認（ワンタイムパスワード）が出た・届かない",
    cause: ["カード会社が、払う人が本人かを確かめている（本人認証）", "カード会社に届けている電話番号やメールアドレスが古い"],
    say: "カード会社が出している確認の画面。届いた数字は、その画面にだけ入れる。島ではその数字を聞かない。",
    steps: {
      all: [
        "カード会社から届いた SMS かメールの数字を、確認の画面に入れる",
        "届かないときや、パスワードが分からないときは、カード会社のアプリか会員のページを見る",
        "それでも分からなければ、カードの裏の電話番号から、カード会社に聞く",
      ],
    },
    ask: "private",
    at: ["stripe"],
  },
  {
    id: "p-email",
    cat: "pay",
    q: "支払いの画面で、メールアドレスを聞かれた",
    cause: ["Stripe の支払いの画面では、メールアドレスを入れる"],
    say: "支払いの画面で入れたものは、Stripe（支払いの会社）が預かる。島がどう扱うかは、プライバシーポリシーに書いてある。",
    steps: { all: ["ふだん読んでいるメールアドレスを入れる", "続けて、カードを入れる"] },
    ask: "private",
    at: ["stripe"],
    pages: ["privacy"],
  },
  {
    id: "p-cancel",
    cat: "pay",
    q: "支払いの画面で、やめたい・戻りたい",
    cause: ["額を見なおしたくなった", "やっぱりやめたい"],
    say: "「支払う」を押す前なら、お金は動いていない。戻ると、入れた額とメッセージは残っている。",
    steps: { all: ["Stripe の画面の左上の「←」を押す", "応援所の入力にもどる", "やめるなら、そのまま「島へもどる」か、画面を閉じる"] },
    ask: "public",
    at: ["stripe", "form"],
  },
  {
    id: "p-connect",
    cat: "pay",
    q: "「いま、つなげなかった。」と出て、支払いの画面に移らない",
    cause: ["電波が弱い", "島のほうが混んでいた"],
    say: "支払いの画面に移る前なので、お金は動いていない。少し待ってから、同じボタンを押してね。",
    steps: { all: ["少し待つ", "「を払う」のボタンを、もう一度押す", "何度も出るなら、電波のいい所で"] },
    ask: "public",
    at: ["check"],
    says: ["いま、つなげなかった。", "を払う"],
  },
  {
    id: "p-signin",
    cat: "pay",
    q: "「入りなおしてから、もう一度。」と出た",
    cause: ["応援所を開いたまま時間がたって、ログインが切れた"],
    say: "お金は動いていない。入りなおしてから、同じボタンを押してね。",
    steps: { all: ["「YouTubeで入りなおす」を押す", "さっきと同じアカウントを選ぶ", "「を払う」をもう一度押す"] },
    ask: "public",
    at: ["check"],
    says: ["入りなおしてから、もう一度。", "YouTubeで入りなおす", "を払う"],
  },
  {
    id: "p-error",
    cat: "pay",
    q: "支払いの画面で、字が赤くなる・「支払う」が押せない",
    cause: ["入れていない欄や、打ちまちがいがある", "支払いの画面を開いたまま、長く時間がたった"],
    say: "赤い字の欄を直すと押せる。時間がたっていたら、応援所からやりなおしてね。",
    steps: {
      all: ["赤い字の欄を見て、打ちなおす", "直らなければ、左上の「←」で応援所にもどる", "「たしかめる」を押して、新しい支払いの画面で進める（押せなかった画面では、払われていない）"],
    },
    ask: "private",
    at: ["stripe"],
    says: ["たしかめる"],
  },
  {
    id: "p-unsure",
    cat: "pay",
    q: "払えたか分からない（画面を閉じた・電波が切れた）",
    cause: ["「支払う」を押したあとに、画面を閉じた", "電波が切れた・電池が切れた"],
    say: "もう一度払わないでね。先に、払えているかを確かめる。払えていれば、島の記録にはちゃんと入る。",
    steps: { all: [...CHECK_PATHS, "どれでも分からなければ、運営にだけ聞く（いつ・いくら・YouTube の名前）"] },
    ask: "private",
    at: ["back", "after", "stripe"],
    views: ["unknown"],
    says: ["確認する"],
  },
  {
    id: "p-double",
    cat: "pay",
    q: "二重に払ったかもしれない",
    cause: ["支払いの画面を2つ開いて、両方で払った", "カード会社のアプリに、確かめのための一時的な「ご利用」が出ている（あとで消える）"],
    say: "もう一度払わないでね。まず明細で、確定した支払いがいくつあるかを見る。二重に払っていたら、確かめたうえで返金する。",
    steps: {
      all: [
        "カードの明細かカード会社のアプリで、同じ日の同じ額が「確定」で2つあるかを見る",
        "Stripe（支払いの会社）からメールが届いていれば、何通あるかを見る",
        "2つあったら、運営にだけ知らせる（いつ・いくら・YouTube の名前）",
      ],
    },
    ask: "private",
    at: ["after", "back"],
    views: ["recorded", "unknown"],
    pages: ["tokushoho"],
  },
  {
    id: "p-unknown",
    cat: "pay",
    q: "身に覚えのない請求がある",
    cause: ["家族が同じカードで投げた", "明細の名前（「AYATOJIMA」「アヤトジマ」）が、応援所の名前と違って見える"],
    say: "応援所の支払いは、明細に「AYATOJIMA」「アヤトジマ」などと出る。心当たりがなければ、運営にだけ知らせてね。だれかが勝手に使ったと思ったら、カード会社にも知らせてね。",
    steps: {
      all: [
        "家族など、同じカードを使う人に聞く",
        "運営にだけ知らせる（明細に出た日・額・名前）",
        "勝手に使われたと思ったら、カードの裏の電話番号から、カード会社に知らせる",
      ],
    },
    ask: "private",
    at: ["after"],
    links: [L.stripeUnknown],
  },
  {
    id: "p-wrong",
    cat: "pay",
    q: "額をまちがえて払った",
    cause: ["0 の数をまちがえた", "ボタンを押しまちがえた"],
    say: "払ったあとの取り消しは受けていない。二重に払った・島の不具合のときは、確かめたうえで返金する。どちらか分からないときも、運営にだけ知らせてね。",
    steps: { all: ["明細で、払った額を見る", "運営にだけ知らせる（いつ・いくら・YouTube の名前）", "次からは「これで投げる？」の「払う額」を見てから払う"] },
    ask: "private",
    at: ["after", "check"],
    says: ["これで投げる？", "払う額"],
    pages: ["tokushoho"],
  },
  {
    id: "p-refund",
    cat: "pay",
    q: "取り消したい・返金してほしい",
    cause: ["気が変わった", "二重に払った", "届かなかった"],
    say: "払ったあとの取り消し・返金は受けていない。ただし、二重に払った・島の不具合があったときは、確かめたうえで返金する。",
    steps: { all: ["特定商取引法に基づく表記の「返品・キャンセル」を読む", "二重の支払いか不具合なら、運営にだけ知らせる（いつ・いくら・YouTube の名前）"] },
    ask: "private",
    at: ["after", "check"],
    pages: ["tokushoho"],
  },
  {
    id: "p-receipt",
    cat: "pay",
    q: "領収書がほしい",
    cause: ["支払いの控えを残したい"],
    say: "Stripe（支払いの会社）からメールが届いていれば、それが支払いの控え。届いていなければ、運営にだけ頼んでね。Stripe から控えのメールを送りなおす。",
    steps: { all: ["Stripe からのメールを探す（迷惑メールのところも）", "見つからなければ、運営にだけ頼む（いつ・いくら・控えを送ってほしいメールアドレス）"] },
    ask: "private",
    at: ["after", "back"],
    views: ["recorded"],
  },
  {
    id: "p-fee",
    cat: "pay",
    q: "払った額は、全部あやとに届く？ 手数料はかかる？",
    cause: ["払う額のほかに、何か取られるのか知りたい"],
    say: "払うのは、選んだ額だけ（インターネットの通信料のほか）。あやとには、支払いの会社の手数料を引いた額が届く。",
    steps: { all: ["「これで投げる？」の「払う額」を見る", "その額だけが払われる"] },
    ask: "public",
    at: ["check", "form"],
    says: ["これで投げる？", "払う額"],
    pages: ["tokushoho", "privacy"],
  },

  /* ======================== お届けと配信 ======================== */
  {
    id: "d-checking",
    cat: "deliver",
    q: "「お支払いを確認しています。」のまま進まない",
    cause: ["支払いの会社からの答えが、まだ来ていない", "電波が弱い"],
    say: "そのまま待ってね。もう一度払わないでね。1分ほど決まらないと、「確認する」ボタンが出る。払えていれば、画面を閉じても島の記録にはちゃんと入る。",
    steps: { all: ["そのまま1分ほど待つ", "「確認する」が出たら押す", "それでも決まらなければ、運営にだけ聞く"] },
    ask: "private",
    at: ["back"],
    views: ["checking"],
    says: ["お支払いを確認しています。", "確認する"],
  },
  {
    id: "d-processing",
    cat: "deliver",
    q: `「${T}をお届けしています！」のまま進まない`,
    cause: ["払い終わっていて、島の記録に入れている途中"],
    say: `払えている。もう一度払わないでね。少し待つと「${T}が届きました！」になる。`,
    steps: { all: ["そのまま待つ", "「確認する」が出たら押す", "それでも決まらなければ、運営にだけ聞く"] },
    ask: "private",
    at: ["back"],
    views: ["processing"],
    says: [`${T}をお届けしています！`, `${T}が届きました！`, "確認する"],
  },
  {
    id: "d-unknown",
    cat: "deliver",
    q: "「お届け状況を確認できていません。」と出た",
    cause: ["電波が弱くて、答えを受け取れなかった", "支払いの会社からの答えが遅れている"],
    say: "払えたかどうかを、まだ確かめられていない。もう一度払わないでね。「確認する」を押して確かめる。",
    steps: { all: ["「確認する」を押して待つ", "決まらなければ、少しあとでもう一度押す", CHECK_PATHS[1], CHECK_PATHS[2], "どれでも分からなければ、運営にだけ聞く（いつ・いくら・YouTube の名前）"] },
    ask: "private",
    at: ["back"],
    views: ["unknown"],
    says: ["お届け状況を確認できていません。", "もう一度お支払いせず、確認ボタンを押してください。", "確認する"],
  },
  {
    id: "d-notpaid",
    cat: "deliver",
    q: "「お支払いは、完了していません。」と出た",
    cause: ["支払いの画面で、「支払う」を押す前に戻った", "カードが断られた"],
    say: "お金は動いていない。入れた額とメッセージは残っているので、そのまま進めなおせる。",
    steps: { all: ["「入力にもどる」を押す", "額とメッセージを見て、「たしかめる」を押す", "支払いの画面で、最後の「支払う」まで進める"] },
    ask: "public",
    at: ["back"],
    views: ["notpaid"],
    says: ["お支払いは、完了していません。", "入力にもどる", "たしかめる"],
  },
  {
    id: "d-done",
    cat: "deliver",
    q: `「${T}が届きました！」のあとは？`,
    cause: ["届いたあと、どこで見られるか知りたい"],
    say: "島の記録に入った。配信中なら、配信の画面のアラートと、配信のチャットに出る。",
    steps: { all: ["配信を見て、アラートとチャットを待つ", "もう1回投げるなら「もう一回なげる」", "島にもどるなら「島へもどる」"] },
    ask: "public",
    at: ["back"],
    views: ["recorded"],
    says: [`${T}が届きました！`, "もう一回なげる", "島へもどる"],
  },
  {
    id: "d-where",
    cat: "deliver",
    q: "名前とメッセージは、どこに出る？ 誰に見える？",
    cause: ["メッセージが誰に見えるか気になる"],
    say: "配信中なら、YouTube の名前・額・メッセージが、配信の画面のアラートと配信のチャットに出る。配信を見ている人みんなに見える。チャットの1行は、案内鳥（@あやと島案内鳥）が書いて、YouTube に残る。",
    steps: { all: ["見られたくないことは、メッセージに書かない", "書く前に、「これで投げる？」でメッセージを見る"] },
    ask: "public",
    at: ["form", "check"],
    says: ["これで投げる？"],
    pages: ["privacy"],
  },
  {
    id: "d-offair",
    cat: "deliver",
    q: "配信していないときに投げたら、どうなる？",
    cause: ["配信の時間外に応援したい"],
    say: "届いて、応援の記録に入る。配信の画面のアラートとチャットには出ない（あとで配信が始まっても出ない）。",
    steps: { all: ["アラートに出したいときは、配信中に投げる", "記録に入れたいだけなら、いつ投げてもいい"] },
    ask: "public",
    at: ["form", "check", "back"],
    views: ["recorded"],
    pages: ["tokushoho"],
  },
  {
    id: "d-noalert",
    cat: "deliver",
    q: "届いたのに、配信のアラートに出ない",
    cause: ["投げたとき、配信していなかった", "ほかの人のアラートのあとに、順番に出る", "YouTube の配信は、少し遅れて届く"],
    say: `「${T}が届きました！」が出ていれば、届いている。配信中なら、少し待つと順番に出る。`,
    steps: {
      all: [
        `応援所に「${T}が届きました！」が出たかを思い出す`,
        "投げたとき、配信していたかを見る",
        "少し待つ",
        "出なければ、運営にだけ知らせる（いつ・いくら・YouTube の名前）",
      ],
    },
    ask: "private",
    at: ["back", "after"],
    views: ["recorded"],
    says: [`${T}が届きました！`],
  },
  {
    id: "d-nochat",
    cat: "deliver",
    q: "届いたのに、配信のチャットに出ない",
    cause: ["投げたとき、配信していなかった", "チャットの表示が「上位のチャット」になっている"],
    say: "配信中なら、案内鳥（@あやと島案内鳥）がチャットに書く。チャットの表示を切り替えると見えることがある。",
    steps: {
      all: [
        "チャットのいちばん上の「上位のチャット」を押して、「チャット」に切り替える",
        "少し待つ",
        "出なければ、運営にだけ知らせる（いつ・いくら・YouTube の名前）",
      ],
    },
    ask: "private",
    at: ["back", "after"],
    views: ["recorded"],
  },
  {
    id: "d-anon",
    cat: "deliver",
    q: "名前を出さずに投げられる？",
    cause: ["名前を知られたくない"],
    say: "投げると、YouTube の名前（ハンドル。無ければチャンネルの名前）がアラートとチャットに出る。島に名前を出すかどうかの選びかたにかかわらず出る。",
    steps: { all: ["「いくら投げる？」の「◯◯ として投げる」で、出る名前を見る", "出したくなければ、投げずに「島へもどる」"] },
    ask: "public",
    at: ["form", "check"],
    says: ["として投げる"],
    pages: ["privacy"],
  },
  {
    id: "d-name",
    cat: "deliver",
    q: "アラートに出る名前を変えたい",
    cause: ["YouTube の名前やハンドルを変えたい"],
    say: "出るのは YouTube の名前。YouTube で変えてから、島に入りなおしてね。YouTube の全体に新しい名前が出るまで、数日かかることがある。",
    steps: {
      all: [
        "YouTube Studio の「カスタマイズ」→「プロフィール」で、名前かハンドルを変えて「公開」を押す",
        "島の「じぶんのこと」で「ログアウト」を押す",
        "応援所で「YouTubeでログイン」を押して、入りなおす",
        "「いくら投げる？」の「◯◯ として投げる」で、名前を見る",
      ],
    },
    ask: "public",
    at: ["form"],
    says: ["ログアウト", "YouTubeでログイン", "として投げる"],
    links: [L.ytProfile],
    pages: ["me"],
  },
  {
    id: "d-erase",
    cat: "deliver",
    q: "送ったメッセージを消したい",
    cause: ["書いたことを消したくなった"],
    say: "島の記録のメッセージは、頼めば消す。配信のチャットの1行も、運営にだけ相談してね。",
    steps: { all: ["運営にだけ知らせる（いつ・いくら・YouTube の名前・消したいこと）"] },
    ask: "private",
    at: ["after", "back"],
    views: ["recorded"],
    pages: ["privacy"],
  },
  {
    id: "d-history",
    cat: "deliver",
    q: "自分が投げた記録は、どこで見られる？",
    cause: ["いつ、いくら投げたかを見なおしたい"],
    say: "島の中に、自分の投げた一覧を見るところは無い。Stripe からのメールか、カードの明細で見てね。",
    steps: { all: ["Stripe（支払いの会社）からのメールを探す", "カードの明細か、カード会社のアプリの「ご利用」を見る"] },
    ask: "private",
    at: ["after"],
  },

  /* ======================== 問い合わせ ======================== */
  {
    id: "c-where",
    cat: "contact",
    q: "困ったとき、どこに聞けばいい？",
    cause: ["この一覧で解けなかった"],
    say: "使いかたのことは「みんなに聞く」。お金・アカウント・自分のことは「運営にだけ聞く」。",
    steps: { all: ["使いかた（どこを押すか）なら、「みんなに聞く」", "払ったこと・返金・アカウント・メールアドレスのことなら、「運営にだけ聞く」"] },
    ask: "public",
    at: ["enter", "signin", "channel", "form", "check", "stripe", "back", "closed", "after"],
  },
  {
    id: "c-public",
    cat: "contact",
    q: "「みんなに聞く」に書いてはいけないことは？",
    cause: ["誰でも読めるところに、自分のことを書いてしまう"],
    say: "みんなに聞くの答えは、誰でも読める。パスワード・確認コード・カードの番号・メールアドレス・払ったこと・名前やメールアドレスが写った画面の写真は、書かないでね。",
    steps: { all: ["どの画面で、何と出たかだけを書く", "お金やアカウントのことなら、「運営にだけ聞く」にする"] },
    ask: "public",
    at: ["enter", "after"],
  },
  {
    id: "c-private",
    cat: "contact",
    q: "「運営にだけ聞く」には、何を書けばいい？",
    cause: ["何を伝えれば調べてもらえるか分からない"],
    say: "いつ・いくら・YouTube の名前・使った物・画面に出た字があれば、運営が調べられる。パスワード・確認コード・カードの番号は書かないでね。",
    steps: {
      all: [
        "いつ（日と、だいたいの時刻）を書く",
        "いくらかを書く",
        "YouTube の名前（@ ではじまる名前）を書く",
        "使った物（iPhone・Android・パソコン）と、Safari や Chrome などの名前を書く",
        "画面に出た字を、そのまま書く",
      ],
    },
    ask: "private",
    at: ["after", "back"],
  },
  {
    id: "c-fake",
    cat: "contact",
    q: "運営や案内鳥を名乗る人に、パスワードやカードを聞かれた",
    cause: ["島や運営になりすました人がいる"],
    say: "島・運営・案内鳥から、パスワード・確認コード・カードの番号を聞くことはない。答えずに、運営にだけ知らせてね。",
    steps: { all: ["何も答えない・何も入れない", "運営にだけ知らせる（いつ・どこで聞かれたか）", "パスワードを入れてしまったら、すぐ Google の画面でパスワードを変える"] },
    ask: "private",
    at: ["after", "signin"],
    links: [L.recoverHelp],
  },
  {
    id: "c-privacy",
    cat: "contact",
    q: "島は、何を受け取って、何を残す？",
    cause: ["自分の情報がどう扱われるか気になる"],
    say: "島が残すのは、ログインの記録（Google のアカウントの ID・メールアドレスなど）、YouTube のチャンネルの ID・名前・アイコンの置き場所、投げたときの名前・額・メッセージ・時刻など。カードの番号と Google のパスワードは、島には届かない。チャンネルの ID とメールアドレスは、ほかの人に見せない。",
    steps: { all: ["プライバシーポリシーで、受け取るもの・残すもの・渡す先を読む"] },
    ask: "public",
    at: ["signin", "check", "after"],
    pages: ["privacy"],
  },
  {
    id: "c-delete",
    cat: "contact",
    q: "自分の記録を消してほしい",
    cause: ["島をもう使わない", "投げたときの名前やメッセージを消したい"],
    say: "頼めば、確かめたうえで消す。投げた記録の額・時刻・支払いの番号は、返金と払い戻しの求めに答えるために残す。",
    steps: { all: ["プライバシーポリシーの「やめたいとき・消したいとき」を読む", "運営にだけ頼む（ログインに使ったチャンネルの名前かハンドル・「あやと島のデータを消して」）"] },
    ask: "private",
    at: ["after"],
    pages: ["privacy"],
  },
  {
    id: "c-rules",
    cat: "contact",
    q: "売っている人の名前や、払ったあとの決まりは、どこに書いてある？",
    cause: ["お金を払う前に、決まりを読んでおきたい"],
    say: "特定商取引法に基づく表記に、売っている人・値段・払いかた・返金の決まりが書いてある。",
    steps: { all: ["島の画面のいちばん下の「特定商取引法に基づく表記」を押す"] },
    says: ["特定商取引法に基づく表記"],
    ask: "public",
    at: ["check", "after"],
    pages: ["tokushoho"],
  },
];
