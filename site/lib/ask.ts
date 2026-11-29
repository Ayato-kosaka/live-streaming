/**
 * 非公開の付箋（応援所の問い合わせ）に添える手がかりと、断られたときの言葉（#1480。決定の記録 0024）。
 *
 * 手がかりは**本人が「添える」を選んだときだけ**送る。送るのは下の決まった字だけで、
 * ブラウザの UA の字そのもの・画面の URL・打った字は送らない（口も受け取らない。
 * `functions/src/askGuard.ts` の `cleanEnv`）。字の並びは口と同じ
 * （`functions/selftest/sticky_ask_selftest.mjs` が突き合わせる）。
 */

export const ENV_DEVICES = ["phone", "tablet", "pc", "other"] as const;
export const ENV_BROWSERS = [
  "safari", "chrome", "edge", "firefox", "samsung",
  "line", "instagram", "x", "youtube", "other",
] as const;
export const ENV_SCREENS = [
  "top", "login", "channel", "amount", "confirm", "pay", "done", "other",
] as const;

export type AskScreen = (typeof ENV_SCREENS)[number];
export type AskEnv = {
  device: (typeof ENV_DEVICES)[number];
  browser: (typeof ENV_BROWSERS)[number];
  screen?: AskScreen;
  /** エラーの種類。小文字の英数字と `_`（応援所の画面が名付ける。口は形だけ見る） */
  error?: string;
};

/** 添える前に本人に見せる、手がかりの読みかた。**送る字そのものは英字のまま** */
const DEVICE_SAY: Record<AskEnv["device"], string> = {
  phone: "スマホ",
  tablet: "タブレット",
  pc: "パソコン",
  other: "そのほかの端末",
};
const BROWSER_SAY: Record<AskEnv["browser"], string> = {
  safari: "Safari",
  chrome: "Chrome",
  edge: "Edge",
  firefox: "Firefox",
  samsung: "Samsung Internet",
  line: "LINE の中のブラウザ",
  instagram: "Instagram の中のブラウザ",
  x: "X の中のブラウザ",
  youtube: "YouTube の中のブラウザ",
  other: "そのほかのブラウザ",
};
const SCREEN_SAY: Record<AskScreen, string> = {
  top: "応援所のはじめ",
  login: "ログイン",
  channel: "チャンネルを結ぶところ",
  amount: "金額をえらぶところ",
  confirm: "たしかめるところ",
  pay: "支払いの画面",
  done: "支払いのあと",
  other: "そのほか",
};

const ERROR_FORM = /^[a-z][a-z0-9_]{1,39}$/;

/**
 * この端末の手がかり。**UA から決まった字を選ぶだけ**（UA の字は送らない）。
 * アプリの中のブラウザ（LINE・Instagram・X・YouTube）を先に見る——
 * ログインで詰まるのはたいていそこなので、Safari や Chrome に丸めると手がかりが消える。
 * @param screen 困っていた画面（呼ぶ側が知っていれば）
 * @param error エラーの種類（呼ぶ側が知っていれば。形が違えば落とす）
 */
export function envOfThisDevice(screen?: AskScreen, error?: string): AskEnv {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const device: AskEnv["device"] =
    /iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && typeof document !== "undefined" && "ontouchend" in document) ?
      "tablet" :
    /iPhone|Android.+Mobile|Mobile/i.test(ua) ? "phone" :
    /Android/i.test(ua) ? "tablet" :
    /Windows|Macintosh|Linux|CrOS/i.test(ua) ? "pc" :
    "other";
  const browser: AskEnv["browser"] =
    /\bLine\//i.test(ua) ? "line" :
    /Instagram/i.test(ua) ? "instagram" :
    /Twitter|\bX\//.test(ua) ? "x" :
    /com\.google\.ios\.youtube|YouTube/i.test(ua) ? "youtube" :
    /SamsungBrowser/i.test(ua) ? "samsung" :
    /Edg\//.test(ua) ? "edge" :
    /Firefox|FxiOS/.test(ua) ? "firefox" :
    /Chrome|CriOS/.test(ua) ? "chrome" :
    /Safari/.test(ua) ? "safari" :
    "other";
  const out: AskEnv = { device, browser };
  if (screen && (ENV_SCREENS as readonly string[]).includes(screen)) out.screen = screen;
  if (error && ERROR_FORM.test(error)) out.error = error;
  return out;
}

/** 手がかりを、本人が読める1行にする（添える前に見せる・机で読む） */
export function envLine(env: Partial<AskEnv> | undefined): string {
  if (!env) return "";
  const parts = [
    env.device && DEVICE_SAY[env.device],
    env.browser && BROWSER_SAY[env.browser],
    env.screen && SCREEN_SAY[env.screen],
    env.error && `エラー ${env.error}`,
  ].filter(Boolean);
  return parts.join("・");
}

/**
 * 口が断ったときの言葉。**何に当たったかで言い分ける**（口は `{error, kind}` を返す）。
 * 当たらなければ null（呼ぶ側が自分の言葉を出す）。
 * @param err `req` が投げた字（`400 {"error":"secret","kind":"card"}` の形）
 */
export function askRefusal(err: string): string | null {
  if (err.includes('"secret"')) {
    if (err.includes('"card"')) return "カードの番号は書かないでね。番号が無くても、あやとが調べるよ。";
    if (err.includes('"code"')) return "確認コードは書かないでね。だれにも教えなくて大丈夫。";
    return "パスワードや鍵の字は書かないでね。だれにも教えなくて大丈夫。";
  }
  if (err.includes('"contact"')) {
    return "メールアドレスや電話番号は、ここには貼れないよ。下の「あやとにだけ送る」からどうぞ。";
  }
  if (err.includes('"bad contact"')) return "メールアドレスの形を、もう一度たしかめてね。";
  if (err.includes('"no picture here"')) return "ここには絵を貼れないよ。字だけで書いてね。";
  if (err.includes('"too many asks today"')) return "今日はここまで。また明日おねがい。";
  return null;
}
