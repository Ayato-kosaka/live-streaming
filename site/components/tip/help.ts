import type { LinkWhy } from "@/lib/auth";
import type { BackView } from "./back";
import type { TipAt } from "./route";

/**
 * 「困ったときはこちら」が読むもの。**困りごとの件の中身はここに書かない**（`docs/spec/tip-help.md` TH-1。
 * 件は `site/content/tip-help.ts` の `TIP_HELP` 1か所。#1484）。
 *
 * ここが持つのは、件の**形**（`TipHelp` と同じ欄のうち、面が読むぶん）と、いまの段に関係する件を先に並べる決めだけ。
 * 形は構造で合わせてあるので、`TIP_HELP` をそのまま渡せる。
 *
 * 件は約130件で字が多いので、**開いたときに取りに行く**（面を開いただけの人に運ばない。`import()` で別の束になる）。
 * 取れなければ `null`（件の欄は出さず、聞く先と安心の案内だけを出す）。
 */
export const loadHelpBook = (): Promise<HelpBook | null> =>
  import("@/content/tip-help").then((m) => ({ cats: m.TIP_HELP_CATS, items: m.TIP_HELP, ask: m.TIP_HELP_ASK }));

export type HelpCat = { readonly key: string; readonly title: string };

/** 手順。端末で分けなければ `all` だけ（TH-3） */
export type HelpSteps = {
  readonly all?: readonly string[];
  readonly iphone?: readonly string[];
  readonly android?: readonly string[];
  readonly pc?: readonly string[];
};

export type HelpPage = "tokushoho" | "privacy" | "me";

export type HelpItem = {
  readonly id: string;
  readonly cat: string;
  readonly q: string;
  readonly say: string;
  readonly steps: HelpSteps;
  readonly ask: "public" | "private";
  /** 先に出す段。1つ目がいちばん先 */
  readonly at: readonly TipAt[];
  /** 戻ってきた紙のどの字のときか */
  readonly views?: readonly BackView[];
  /** チャンネルを結べなかったどの理由のときか */
  readonly fixes?: readonly (LinkWhy | "none")[];
  readonly links?: readonly { readonly label: string; readonly href: string }[];
  readonly pages?: readonly HelpPage[];
};

export type HelpBook = {
  readonly cats: readonly HelpCat[];
  readonly items: readonly HelpItem[];
  /** 聞く先ごとの一言（`TIP_HELP_ASK`）。入口の札の下に出す */
  readonly ask?: Readonly<Record<"public" | "private", { readonly say: string }>>;
};

/** 島の面の道と名前（`lib/pages.ts` の名前と同じ字） */
export const HELP_PAGES: Record<HelpPage, { href: string; label: string }> = {
  tokushoho: { href: "/tokushoho", label: "特定商取引法に基づく表記" },
  privacy: { href: "/privacy", label: "プライバシーポリシー" },
  me: { href: "/me", label: "じぶんのこと" },
};

/** 端末ごとの手順の札 */
export const DEVICE_NAME: Record<Exclude<keyof HelpSteps, "all">, string> = {
  iphone: "iPhone",
  android: "Android",
  pc: "パソコン",
};

/**
 * 端末別の動画（「動画で見る」。#1480）。**応援所を開いてから「届きました」まで**を、端末の真似ごとに1本ずつ。
 * 撮るのは `tools/tip/tip_devices.mjs`（Actions の `tip_e2e.yml` を `what=devices`）。面に出すのは `public/tip/howto/` に置いた写し。
 * 大きさは撮ったときの書き出しの大きさ（`width`・`height` に入れて、読む前から場所を空けておく）
 */
export const HOWTO = {
  iphone: { name: "iPhone", w: 540, h: 1080 },
  android: { name: "Android", w: 540, h: 1260 },
  line: { name: "LINE", w: 540, h: 1018 },
  pc: { name: "パソコン", w: 1280, h: 930 },
} as const;
export type HowtoDevice = keyof typeof HOWTO;
/** 並びの決まった順（見出しの字と同じ） */
export const HOWTO_DEVICES = Object.keys(HOWTO) as HowtoDevice[];

/** 動画とポスターの道（`site/public/tip/howto/`） */
export const howtoFile = (d: HowtoDevice, kind: "mp4" | "webp"): string => `/tip/howto/device-${d}.${kind}`;

/**
 * 開いた人の端末に近い1本。LINE の中なら LINE、iPhone・iPad なら iPhone、Android なら Android、ほかはパソコン。
 * X・Instagram の中は、その端末の1本（LINE の動画は LINE の中の画面の背で撮ってある）。
 * `touchMac` は、字が Mac と名乗る iPad（`lib/ask.ts` の `envOfThisDevice` と同じ見分けかた）
 */
export function howtoFirst(ua: string, touchMac = false): HowtoDevice {
  if (/\bLine\//i.test(ua)) return "line";
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchMac)) return "iphone";
  if (/Android/i.test(ua)) return "android";
  return "pc";
}

/** 端末の並び。**開いた人の端末を先に**、残りは決まった順 */
export function howtoOrder(ua: string, touchMac = false): HowtoDevice[] {
  const first = howtoFirst(ua, touchMac);
  return [first, ...HOWTO_DEVICES.filter((d) => d !== first)];
}

/** いまどこで困っているか。段と、その段の中の分かれ道 */
export type HelpWhere = { at: TipAt; view?: BackView; fix?: LinkWhy | "none" };

/**
 * アプリの中の画面（LINE・Instagram・X）で開いた人に、**その件が段に合うなら、いちばん先に出す**件の鍵。
 * アプリの中では Google がログインを断ることがあり、入口とログインの段で詰まる理由のほとんどがそれになる。
 * 端末別の動画（#1480）で LINE の真似から開いたとき、「この画面で多いこと」の5件にこの件が入っていなかった。
 * 鍵は `content/tip-help.ts` に在るか、`site/selftest/tipback_selftest.mjs` が突き合わせる
 */
export const IN_APP_FIRST = ["o-inapp"] as const;

/** アプリの中の画面か（`lib/ask.ts` の手がかりの字）。件の問いが名指す3つ（LINE・X・Instagram）だけにする */
export const IN_APP_BROWSERS = ["line", "instagram", "x"] as const;

/**
 * いまの段で先に出す件。**`at` に今の段がある件を、今の段が前に書いてあるものから**並べる（1つ目がいちばん先）。
 * `inApp` のときは、段に合う `IN_APP_FIRST` の件を、ほかより先に置く。
 * 戻ってきた紙は字（`views`）、結べなかった紙は理由（`fixes`）が合う件だけ。
 * 最終確認の紙では、支払いの画面（`stripe`）の件も後ろに足す（押した先で困ることなので）。
 */
export function firstFor(book: HelpBook, w: HelpWhere, n = 5, { inApp = false }: { inApp?: boolean } = {}): HelpItem[] {
  const ats: TipAt[] = w.at === "check" ? ["check", "stripe"] : [w.at];
  const fits = (h: HelpItem) => {
    if (w.at === "back" && h.views && w.view && !h.views.includes(w.view)) return false;
    if (w.at === "channel" && h.fixes && !h.fixes.includes(w.fix ?? "none")) return false;
    return true;
  };
  const rank = (h: HelpItem) => {
    for (let k = 0; k < ats.length; k++) {
      const i = h.at.indexOf(ats[k]);
      if (i >= 0) return k * 100 + i;
    }
    return -1;
  };
  return book.items
    .map((h, i) => ({ h, i, r: rank(h) }))
    .filter((x) => x.r >= 0 && fits(x.h))
    .map((x) => (inApp && (IN_APP_FIRST as readonly string[]).includes(x.h.id) ? { ...x, r: -1 } : x))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, n)
    .map((x) => x.h);
}

/**
 * 聞く先の入口（`docs/spec/tip-help.md` TH-7）。押すと「困ったときはこちら」を閉じて、面のいちばん下の
 * 聞く欄（`components/live/TipHelp.tsx`。`#help`）の、みんなの質問か運営にだけ送る欄へ送る。
 * 字は `content/tip-help.ts` の `TIP_HELP_ASK` の `go` と同じ（表まるごとを面の束に入れないため、ここに2語だけ置く。
 * 同じ字かは `site/selftest/tipback_selftest.mjs` が突き合わせる）。
 */
export const ASK_DOORS = [
  { key: "public", go: "みんなに聞く", to: "#help" },
  { key: "private", go: "運営にだけ聞く", to: "#help .ap" },
] as const;

/**
 * #1488 の部品へ渡す「困っていた画面」（`site/lib/ask.ts` の `AskScreen` と同じ字）。
 * 段の鍵を写すだけで、本人が「添える」を選んだときだけ口へ渡る（向こうの決め）。
 */
export function askScreenOf(at: TipAt): "top" | "login" | "channel" | "amount" | "confirm" | "pay" | "done" | "other" {
  switch (at) {
    case "enter":
    case "closed":
      return "top";
    case "signin":
      return "login";
    case "channel":
      return "channel";
    case "form":
      return "amount";
    case "check":
      return "confirm";
    case "stripe":
      return "pay";
    case "back":
      return "done";
    default:
      return "other";
  }
}
