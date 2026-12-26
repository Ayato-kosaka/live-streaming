/**
 * 検索・AI の回答から着いた人が YouTube へ出たかを、**数だけ**数えてもらう
 * （#1262・#1200。決定の記録 0125・`docs/island-api.md` 17章）。
 *
 * サイトで1回だけ `components/flow/Flow.tsx` が組む。送るのは次の2つ（`POST /island-api/flow`）。
 *
 * | 出来事 | いつ | 付けるもの |
 * | --- | --- | --- |
 * | `land` | 外から着いた読み込みの、最初の面 | 来かたの種類・着いた面の道・着いた日・端末ID |
 * | `out` | YouTube への外リンクを押した | **同じ4つ**（押した面ではなく、着いた面） |
 *
 * ## 送らないもの
 *
 * **参照元の URL・検索語・ホストの字は、この端末の外に出さない。** `document.referrer` はここで
 * 5つの種類のどれかに落として捨てる（`sourceOf`）。URL の問い合わせの字も送らない。
 *
 * ## 「1回の訪問」の数えかた
 *
 * 人の単位は「その日・その来かた」。同じ日に同じ来かたで2回着いても、着いた面は最初の1つのまま
 * （端末の中の覚え書き `ayato-island-flow`）。だから面ごとの率も、来かたごとの率も、人で割った率になる。
 * タブを分けて島の中を歩いてもつながるように、端末に覚える。ただし**自分で着いたタブは、自分の来かたを先に使う**
 * （検索で開いたタブと直に開いたタブが並んでいるとき、押したタブのほうに付ける）。
 *
 * **読み直し・「戻る」は、着いたことにしない。** そのときの参照元は、前に着いたときのまま残っている。
 *
 * ## 数に入れないもの
 *
 * 本番のドメイン以外・機械が動かすブラウザ（`navigator.webdriver`）・クローラ・配信の画面の OBS・あやとの端末。
 * 道具の試しの端末（頭が `tiptest-`）は口が落とす（決定の記録 0037 と同じ1か所）。
 *
 * **落ちても何もしない。** 数えられなかった1回のために、読む人の画面を止めない。
 */

import { API_BASE, clientId } from "./api";
import { LIVE_HOST } from "@/components/clientlog/send";
import { rememberedAsOwner } from "./auth";

/** 口（`functions/src/flow.ts`）と**同じ字の並び**（`functions/selftest/flow_selftest.mjs` が突き合わせる） */
export const FLOW_EVENTS = ["land", "out"] as const;
export const FLOW_SOURCES = ["search", "ai", "youtube", "other", "none"] as const;
export type FlowEvent = (typeof FLOW_EVENTS)[number];
export type FlowSource = (typeof FLOW_SOURCES)[number];

/**
 * **ホスト → 来かた。種類の表はここ1か所**（口はホストを受け取らない）。上から順に当てる。
 *
 * - 当てるのはホストの**まるごと**か、`.` で始まる行なら**その下のホスト**。`google.com` を含むだけの字
 *   （`accounts.google.com`・`google.com.example`）を検索に数えない
 * - Google の「AI による概要」は、検索の結果と同じ参照元で届くので `search` に入る（見分ける手が無い）
 */
const SOURCE_OF: ReadonlyArray<readonly [Exclude<FlowSource, "other" | "none">, RegExp]> = [
  ["ai", /^(?:.+\.)?(?:chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|copilot\.com|grok\.com|felo\.ai|genspark\.ai|you\.com|chat\.deepseek\.com)$/],
  ["ai", /^com\.openai\.chatgpt$/],
  ["youtube", /^(?:.+\.)?(?:youtube\.com|youtu\.be)$/],
  ["youtube", /^com\.google\.android\.(?:youtube|apps\.youtube\..+)$/],
  ["search", /^(?:(?:www|m|images)\.)?google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/],
  /* Android の Google アプリ（検索と Discover。見分けられない） */
  ["search", /^com\.google\.android\.googlequicksearchbox$/],
  ["search", /^(?:(?:www|cn|m)\.)?bing\.com$/],
  ["search", /^(?:.+\.)?search\.(?:yahoo\.co\.jp|yahoo\.com|brave\.com|naver\.com|auone\.jp)$/],
  ["search", /^(?:sp-search\.auone\.jp|websearch\.rakuten\.co\.jp|service\.smt\.docomo\.ne\.jp)$/],
  ["search", /^(?:(?:www|html|lite)\.)?duckduckgo\.com$/],
  ["search", /^(?:www\.)?(?:ecosia\.org|startpage\.com|baidu\.com|yandex\.(?:com|ru))$/],
];

/** 島の古いドメイン（`lib/handoff.ts` の `LEGACY`。`site/selftest/flow_selftest.mjs` が同じ字かを見る。
    あちらを読み込むと、頭に焼く長い字ごと束に入る） */
const LEGACY_HOST = "live-streaming-d3cac.web.app";
/** 島から出て戻ってきただけのところ（ログイン・支払い・古いドメイン）。**新しく着いたことにしない** */
const ROUND_TRIP = new Set(["accounts.google.com", "checkout.stripe.com", "live-streaming-d3cac.firebaseapp.com", LEGACY_HOST]);

/**
 * AI の回答が、リンクに付けてくる名乗り（`utm_source`）。参照元より先に見る——Yahoo! 検索の AI の回答は
 * 参照元が検索のまま `openai` を付け、ChatGPT のアプリは参照元を送らずに `chatgpt.com` だけを付ける
 * （`docs/seo-2026-11/C_research.md`）。**値は比べるだけで、送らない**
 */
const AI_UTM = new Set(["chatgpt.com", "openai"]);

/** 参照元のホスト。空か、読めない字なら空（参照元なしとして扱う） */
function hostOf(referrer: string): string {
  try {
    return new URL(referrer).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * どこから来たか。**島の中から・行って戻っただけなら null**（着いたことにしない）。
 * @param referrer `document.referrer`
 * @param href いまの URL
 */
export function sourceOf(referrer: string, href: string): FlowSource | null {
  const host = hostOf(referrer);
  const here = new URL(href);
  if (host === here.hostname || ROUND_TRIP.has(host)) return null;
  if (AI_UTM.has((here.searchParams.get("utm_source") ?? "").toLowerCase())) return "ai";
  if (!host) return "none";
  return SOURCE_OF.find(([, re]) => re.test(host))?.[0] ?? "other";
}

/** 配信・動画・チャンネルへ出るリンクか。規約の面（`/t/…`）は、配信へ出たことにならないので数えない */
export function toYouTube(href: string): boolean {
  try {
    const u = new URL(href);
    return /^(?:(?:www|m)\.)?youtube\.com$|^youtu\.be$/.test(u.hostname) && !u.pathname.startsWith("/t/");
  } catch {
    return false;
  }
}

/* ---- 端末の中の覚え書き ---- */

const KEY = "ayato-island-flow";
/** 着いてからこれより長く経ったら、押しても「その訪問で」とは言わない */
const VISIT_MS = 24 * 60 * 60 * 1000;
/** 1回の訪問。`day` 着いた日（日本時間）・`from` 来かた・`page` その日その来かたで最初に着いた面・`at` 着いた時刻 */
type Visit = { day: string; from: FlowSource; page: string; at: number };
/**
 * `lands` 来かた → その日に最初に着いた面 ／ `outs` その日にもう出た来かた ／ `owed` 着いた知らせが口に届かなかった来かた ／
 * `from`・`at` 最後に着いた来かたと時刻
 */
type Memo = {
  day: string; from: FlowSource; at: number;
  lands: Partial<Record<FlowSource, string>>; outs: FlowSource[]; owed: FlowSource[];
};

/** 日本時間の暦日。口の1日と同じ切りかた */
export const jstDay = (now: number) => new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10);

function recall(): Memo | null {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) || "null") as Memo | null;
    return m && m.lands && Array.isArray(m.outs) && Array.isArray(m.owed) ? m : null;
  } catch {
    return null;
  }
}

function keep(m: Memo): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* 覚えられない端末。口が端末IDで重ねて数えるのを止める */
  }
}

/** その日の覚え書きだけを直す（日が替わっていたら、もう要らない） */
function amend(day: string, fix: (m: Memo) => Memo): void {
  const m = recall();
  if (m?.day === day) keep(fix(m));
}
const without = (list: FlowSource[], s: FlowSource) => list.filter((x) => x !== s);

/** クローラ。`lib/handoff.ts` の往復を断る字と同じもの */
const CRAWLER = /bot|crawl|spider|slurp|lighthouse|inspectiontool|headless/i;
/** 配信の画面に面を映している OBS のブラウザ。見ているのは人ではない（1回の配信で何時間も開いたままになる） */
const OBS = /\bOBS\//;

/** 数に入れてよい画面か（本番を、あやとでない人が開いている） */
export function live(): boolean {
  return window.location.hostname === LIVE_HOST && navigator.webdriver !== true &&
    !CRAWLER.test(navigator.userAgent) && !OBS.test(navigator.userAgent) && !rememberedAsOwner();
}

/** 1つ送る。画面は返事を待たない。`done` には口の番号を渡す（届かなければ 0） */
function send(event: FlowEvent, { from, page, day }: Visit, done: (status: number) => void): void {
  const cid = clientId();
  /* 端末IDを置けない端末は、1日1回に絞れないので数えない */
  if (cid === "anon") return;
  try {
    fetch(`${API_BASE}/flow`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event, from, page, day, cid }),
      keepalive: true,
      credentials: "omit",
    }).then((r) => done(r.status), () => done(0));
  } catch {
    /* fetch が無い古い端末でも、画面は動かす */
  }
}

/** この読み込みで着いた訪問。島の中のリンクで開いたタブと、読み直したタブでは空のまま */
let here: Visit | null = null;
/** この読み込みの来かた。**島の中から開いた・読み直した回は null**（`lib/tally.ts` が、来かたごとの初めて／2回目以降に使う） */
export const landedFrom = (): FlowSource | null => here?.from ?? null;

/** 読み直し・「戻る」で開いたか。答えない端末は、ふつうに開いたことにする */
function again(): boolean {
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    return nav?.type === "reload" || nav?.type === "back_forward";
  } catch {
    return false;
  }
}

/** 参照元。古いドメインとの往復（`lib/handoff.ts`）から戻った回は、出る前に控えた頭を1回だけ使う */
function cameFrom(): string {
  if (hostOf(document.referrer) !== LEGACY_HOST) return document.referrer;
  try {
    const kept = sessionStorage.getItem("ayato-handoff-ref");
    sessionStorage.removeItem("ayato-handoff-ref");
    return kept ?? document.referrer;
  } catch {
    return document.referrer;
  }
}

/** 外から着いたら数える。**1回の読み込みで1回**（島の中を移っても、参照元は最初のまま変わらない） */
function land(): void {
  if (!live() || again()) return;
  const from = sourceOf(cameFrom(), window.location.href);
  if (!from) return;
  const now = Date.now();
  const day = jstDay(now);
  const had = recall();
  const memo: Memo = had?.day === day ? { ...had, from, at: now } : { day, from, at: now, lands: {}, outs: [], owed: [] };
  const first = memo.lands[from];
  const page = first ?? window.location.pathname;
  memo.lands[from] = page;
  keep(memo);
  here = { day, from, page, at: now };
  if (first && !memo.owed.includes(from)) return;
  send("land", here, (status) => {
    /* 索引に無い面。着いた面としては忘れる（次に着いた面を数える） */
    const unknown = status === 400;
    if (unknown) here = null;
    amend(day, (m) => {
      const lands = { ...m.lands };
      if (unknown) delete lands[from];
      const owed = without(m.owed, from);
      /* 口が混んでいる・電波が切れた。面は覚えたまま、次に着いたときに送り直す。
         先に YouTube を押したら、口が「着いた」も一緒に数える */
      if (!unknown && status !== 200) owed.push(from);
      return { ...m, lands, owed };
    });
  });
}

/** いまの訪問。自分で着いたタブなら、その回。そうでなければ、この端末が最後に着いた回 */
function visit(): Visit | null {
  if (here) return here;
  const m = recall();
  const page = m?.lands[m.from];
  return m && page ? { day: m.day, from: m.from, page, at: m.at } : null;
}

/** YouTube へ出た。着いた覚えが無ければ（島の中からだけ来ている）数えない */
function out(): void {
  if (!live()) return;
  const v = visit();
  if (!v || Date.now() - v.at > VISIT_MS) return;
  const m = recall();
  if (m?.day === v.day && m.outs.includes(v.from)) return;
  amend(v.day, (x) => ({ ...x, outs: [...x.outs, v.from] }));
  send("out", v, (status) => {
    if (status !== 200) amend(v.day, (x) => ({ ...x, outs: without(x.outs, v.from) }));
  });
}

/** リンクを押した。**リンク1本ずつに付けず、窓で1つだけ聞く**（面が増えても付け忘れない） */
function onClick(e: MouseEvent): void {
  /* 真ん中のボタンは別のタブで開く。右ボタンの `auxclick` は開いていない */
  if (e.type === "auxclick" && e.button !== 1) return;
  const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
  if (!a || !toYouTube((a as HTMLAnchorElement).href)) return;
  /* 面の部品がその場で開くために止めたのなら、出ていない。止めるのはこの聞き手より後なので、終わってから見る */
  setTimeout(() => {
    if (!e.defaultPrevented) out();
  }, 0);
}

let started = false;

/** サイトで1回だけ組む（`components/flow/Flow.tsx`）。返す関数で、聞くのをやめる */
export function watchFlow(): () => void {
  if (!started) {
    started = true;
    /* ブラウザが先回りして裏で開いただけの回は、見せるまで着いたことにしない */
    if ((document as Document & { prerendering?: boolean }).prerendering) {
      document.addEventListener("prerenderingchange", land, { once: true });
    } else land();
  }
  /* 途中の部品が伝わりを止めても聞けるよう、先に受ける */
  const opt = { capture: true, passive: true } as const;
  window.addEventListener("click", onClick, opt);
  window.addEventListener("auxclick", onClick, opt);
  return () => {
    window.removeEventListener("click", onClick, opt);
    window.removeEventListener("auxclick", onClick, opt);
  };
}
