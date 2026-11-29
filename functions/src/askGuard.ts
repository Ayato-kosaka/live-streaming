/**
 * 付箋に入れてはいけない字と、非公開の付箋に添えてよいものの関所（#1480。決定の記録 0027）。
 *
 * ## 何を守るか
 *
 * 付箋は、公開の板に出るもの（ふつうの付箋）と、あやとの机にしか出ないもの
 * （`private: true`。応援所の問い合わせ）の2つになった。守るものは向きが違う。
 *
 * | 字 | 公開の付箋 | 非公開の付箋 |
 * | --- | --- | --- |
 * | パスワード・カードの番号・鍵（トークン）・確認コード | 断る | **断る**（集めない） |
 * | メールアドレス・電話番号 | 断る（公開の板に出さない） | 通す（返事の届け先として要る） |
 *
 * **パスワードとカードは、非公開でも集めない。** 島はそれを使う用事を1つも持って
 * いないので、預かったぶんだけ漏れる先が増える（`docs/island-standards.md` §29.5）。
 *
 * ## 見分けかた
 *
 * どれも「そう書いてあったら断る」の網で、**中身が本物かは見ない**（見られない）。
 * 外したくないのは「パスワードを忘れました」のような**使いかたの質問**なので、
 * 語だけでは断らず、**語のあとに値が続いたときだけ**断る（下の `secretIn`）。
 *
 * 全角で書かれた字（`ｐａｓｓ １２３４`・`０９０`・`＠`）を素通りさせないよう、
 * 見る前に NFKC で半角に寄せる。**入れ物には寄せる前の字が入る**（寄せるのは見るためだけ）。
 */

/**
 * 断った理由。**画面がこの字で言い分ける**
 * （`site/components/live/Notes.tsx` と `AskPrivate.tsx`）。
 */
export type SecretKind = "card" | "password" | "token" | "code";
export type ContactKind = "email" | "phone";

/**
 * 見る前に寄せる。全角の英数字・記号を半角に、合字をほどく。
 * @param {string} s 送られた字
 * @return {string} 寄せた字
 */
const narrow = (s: string): string => s.normalize("NFKC");

/**
 * カードの番号らしいか。13〜19桁（間の空白とハイフンは1つずつまで）で、
 * **Luhn の検査が通るものだけ。** 桁数だけで断ると、注文番号や長い数字で外れる。
 * @param {string} t 寄せたあとの字
 * @return {boolean} カードの番号らしい並びが在るか
 */
function hasCard(t: string): boolean {
  for (const m of t.matchAll(/(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/g)) {
    const d = m[0].replace(/\D/g, "");
    if (d.length < 13 || d.length > 19) continue;
    let sum = 0;
    for (let i = 0; i < d.length; i++) {
      let n = Number(d[d.length - 1 - i]);
      if (i % 2 === 1) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
    }
    if (sum % 10 === 0) return true;
  }
  return false;
}

/* 語のあとに続く「値」。区切り（`:` `=` `は` `is`）は無くてもよい。
   値は空白を含まない英数字・記号の並びで、**数字か記号を1つは含むもの**
   （「パスワード reset」「password is required」を断らないため）。 */
const VALUE = String.raw`\s*(?:[:=]|は|is\b)?\s*[「『"'“]?([\x21-\x7e]{4,})`;
const PASSWORD_WORD = new RegExp(
  String.raw`(?:パスワード|ぱすわーど|パスコード|暗証番号|` +
    String.raw`password|passwd|passcode|\bpw\b)` + VALUE,
  "giu",
);
const TOKEN_WORD = new RegExp(
  String.raw`(?:トークン|アクセスキー|シークレット|token|api ?key|secret)` + VALUE,
  "giu",
);
/** 確認コード・認証番号・カードの裏の3桁のあとに、数字が続く */
const CODE_WORD = new RegExp(
  String.raw`(?:(?:確認|認証|ワンタイム|セキュリティ|検証)` +
    String.raw`(?:コード|番号|パスワード)|\botp\b|verification code|` +
    String.raw`security code|\bcvc\b|\bcvv\b)` +
    String.raw`\s*(?:[:=]|は|is\b)?\s*[「『"'“]?\d{3,8}(?!\d)`,
  "iu",
);
/** 形で分かる鍵（JWT・Bearer・Stripe の秘密鍵・Google と GitHub の鍵） */
const TOKEN_SHAPE = [
  /\beyJ[\w-]{10,}\.[\w-]{10,}/,
  /\bBearer\s+[\w.~+/-]{20,}/i,
  /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{10,}/,
  /\bAIza[0-9A-Za-z_-]{30,}/,
  /\bgh[pousr]_[0-9A-Za-z]{30,}/,
];

/**
 * 値が「数字か記号を1つは含む」か（語のあとの値を、ただの英単語と分ける）。
 * @param {string} v 語のあとに続いた値
 * @return {boolean} 値らしいか
 */
const looksLikeValue = (v: string): boolean => /[0-9!-/:-@[-`{-~]/.test(v);

/**
 * パスワード・カード・鍵・確認コードが書いてあるか。**公開でも非公開でも断る。**
 * @param {string} raw 送られた字（本文・名乗り）
 * @return {SecretKind | null} 見つけたものの種類。無ければ null
 */
export function secretIn(raw: string): SecretKind | null {
  const t = narrow(raw);
  if (hasCard(t)) return "card";
  if (CODE_WORD.test(t)) return "code";
  for (const m of t.matchAll(PASSWORD_WORD)) {
    if (looksLikeValue(m[1])) return "password";
  }
  if (TOKEN_SHAPE.some((rx) => rx.test(t))) return "token";
  for (const m of t.matchAll(TOKEN_WORD)) {
    if (m[1].length >= 8 && looksLikeValue(m[1])) return "token";
  }
  return null;
}

const EMAIL_IN = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
/* 日本の電話番号。0 で始まって10〜11桁、または +81 のあとに9〜10桁。
   前後が数字のときは当てない（日付「2026-11-29」・金額の並びの途中に当てない）。 */
const PHONE_IN = new RegExp(
  String.raw`(?<![\d+])(?:\+81[- ]?|0)\d{1,4}[- ]?\d{1,4}[- ]?\d{3,4}(?!\d)`,
  "g",
);

/**
 * メールアドレス・電話番号が書いてあるか。**公開の付箋だけで断る**（非公開は返事の届け先として通す）。
 * @param {string} raw 送られた字
 * @return {ContactKind | null} 見つけたものの種類。無ければ null
 */
export function contactIn(raw: string): ContactKind | null {
  const t = narrow(raw);
  if (EMAIL_IN.test(t)) return "email";
  for (const m of t.matchAll(PHONE_IN)) {
    const intl = m[0].startsWith("+81");
    const d = m[0].replace(/\D/g, "");
    const n = intl ? d.length - 2 : d.length;
    if (intl ? n >= 9 && n <= 10 : n >= 10 && n <= 11) return "phone";
  }
  return null;
}

/** 返事の届け先（メール）の長さの上限。RFC 5321 の 254 */
export const MAX_CONTACT_LEN = 254;

/**
 * 返事の届け先。**書かなくてよい欄**なので、空は null（断らない）。
 * 字が入っていてメールの形でなければ false（呼ぶ側が 400 で断る。黙って捨てると、
 * 書いた人は返事を待ち続ける）。
 * @param {unknown} v 送られた値
 * @return {string | null | false} 届け先・無し・形が違う
 */
export function cleanContact(v: unknown): string | null | false {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string") return false;
  const s = narrow(v).trim();
  if (!s) return null;
  if (s.length > MAX_CONTACT_LEN) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : false;
}

/**
 * 非公開の付箋に、**本人が添えると決めたときだけ**付く手がかり。
 *
 * **どれも決まった字の中から選ぶだけ。** 端末の名前・ブラウザの UA の字・画面の URL は
 * 受け取らない——自由な字を通す欄は、そのまま素性や入力の写しの置き場になる。
 * 画面（`site/lib/ask.ts` の `envOfThisDevice`）が UA から選んで送る。
 * **字の並びは `site/lib/ask.ts` と同じ**
 * （`functions/selftest/sticky_ask_selftest.mjs` が突き合わせる）。
 */
export const ENV_DEVICES = ["phone", "tablet", "pc", "other"] as const;
export const ENV_BROWSERS = [
  "safari", "chrome", "edge", "firefox", "samsung",
  "line", "instagram", "x", "youtube", "other",
] as const;
/** 困っていた画面。応援所の道のり（`steps.ts` の段）と同じ切りかた */
export const ENV_SCREENS = [
  "top", "login", "channel", "amount", "confirm", "pay", "done", "other",
] as const;
/** エラーの種類。**字の形だけ決める**（応援所の画面が名付ける）。小文字の英数字と `_` だけ */
const ENV_ERROR = /^[a-z][a-z0-9_]{1,39}$/;

export type AskEnv = {
  device?: (typeof ENV_DEVICES)[number];
  browser?: (typeof ENV_BROWSERS)[number];
  screen?: (typeof ENV_SCREENS)[number];
  error?: string;
};

/**
 * 決まった字の中にあるか。
 * @param {string[]} list 決まった字
 * @param {string} x 送られた字
 * @return {boolean} 中にあるか
 */
const oneOf = (list: readonly string[], x: string): boolean =>
  list.includes(x);

/**
 * 添えられた手がかりを確かめる。**知らない欄・知らない値は断る**
 * （受け取らないと決めたものは、受け取ったときに断る。`docs/island-standards.md` §29.3）。
 * @param {unknown} v 送られた値
 * @return {AskEnv | null | false} 手がかり・添えなかった・形が違う
 */
export function cleanEnv(v: unknown): AskEnv | null | false {
  if (v === undefined || v === null) return null;
  if (typeof v !== "object" || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  const out: AskEnv = {};
  for (const [k, x] of Object.entries(o)) {
    if (x === undefined || x === null || x === "") continue;
    if (typeof x !== "string") return false;
    if (k === "device" && oneOf(ENV_DEVICES, x)) {
      out.device = x as AskEnv["device"];
    } else if (k === "browser" && oneOf(ENV_BROWSERS, x)) {
      out.browser = x as AskEnv["browser"];
    } else if (k === "screen" && oneOf(ENV_SCREENS, x)) {
      out.screen = x as AskEnv["screen"];
    } else if (k === "error" && ENV_ERROR.test(x)) {
      out.error = x;
    } else {
      return false;
    }
  }
  return Object.keys(out).length ? out : null;
}

/**
 * **絵を受けないお題。** 応援所の質問（`tip`）に画面写しを貼ると、メールアドレス・
 * 決済の番号・アカウントの名前が写ったまま公開の板に出る。絵が要る困りごとは
 * 非公開で受ける（非公開の付箋は、そもそも絵を受けない）。
 * **島の表（`site/content/themes.ts` の `noPic: true`）と同じ字**（selftest が突き合わせる）。
 */
export const NO_PIC_THEME_IDS = ["tip"] as const;
export const NO_PIC_THEMES: ReadonlySet<string> = new Set(NO_PIC_THEME_IDS);

/** 非公開の付箋を、1人（ログインしていれば uid、していなければ端末ID）が1日に送れる数 */
export const ASKS_PER_DAY = 5;
/**
 * 非公開の付箋を、**島ぜんぶで**1日に受ける数。端末IDは送る側が作り直せるので、
 * 1人の枠だけでは、作り直しながら送り続ける相手を止められない。
 * あやとが1日に読み切れる数より十分大きく、荒らしの1晩よりは小さく置く。
 */
export const ASKS_ALL_PER_DAY = 100;
/**
 * 書く欄を開いてから送るまでの、いちばん短い時間（ミリ秒）。
 * 人は2秒で問い合わせを書けない。**送る側が言う値なので、守りの1枚目ではない**
 * （罠の欄と、上の2つの枠のほうが本命）。
 */
export const ASK_MIN_MS = 2000;
