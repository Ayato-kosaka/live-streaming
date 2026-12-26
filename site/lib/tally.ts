/**
 * **どの入口が見えて、押されたか**と、来た人・ゲーム・ログインの段を、人数だけで数えてもらう
 * （経営 E2・B1・D3。決定の記録 0143・`docs/island-api.md` 18章）。
 *
 * 面の部品は、印を1つ付けるだけ。**リンク1本ずつに呼び出しを書かない**（足した人が付け忘れる）。
 *
 * | 印 | 付ける所 | 何になるか |
 * | --- | --- | --- |
 * | 何も付けない `<a href>` | — | 行き先は道とホストから、場所はいちばん近い `data-spot` から決まる。無ければ「そのページの本文」 |
 * | `data-spot="…"` | 入口をまとめる箱 | 場所の名前（`TALLY_SPOTS`） |
 * | `data-to="…"` | リンクでないボタン | 行き先の名前（`TALLY_TOS`）。`data-fold` も付けると、押しても「ログインを押した」に数えない（開くだけのボタン） |
 * | `data-see="…"` | 見たことを数える箱 | 1秒見えたら、その段（`TALLY_DIDS`） |
 * | `data-tap="…"` | 押したことを数えるボタン | 押したら、その段 |
 *
 * **見えた** ＝ 半分以上（大きいものは画面の4割以上）が1秒続けて画面に在り、ほかのものに隠れていない。
 *
 * ## この端末の外に出ないもの
 *
 * 1日1回にするための覚え書き（`ayato-island-tally`）は、**端末の中だけに在り、日が替わると中身を捨てる。**
 * 口には「きょう、どの項目に1人足すか」だけを、まとめて渡す。どの順に・何時に押したかは送らない。
 * 残るのは、はじめて来た日と来かたの種類・最後にゲームを開いた日（区分を決めるため）。
 *
 * ## 数に入れないもの
 *
 * `lib/flow.ts` の `live()` と同じ（本番以外・機械・クローラ・OBS・オーナーの端末）。落ちても何もしない。
 *
 * 見張りは `site/selftest/tally_selftest.mjs`（画面）と `functions/selftest/tally_selftest.mjs`（口・表の突き合わせ）。
 */

import { API_BASE, clientId } from "./api";
import { jstDay, landedFrom, live, toYouTube, type FlowSource } from "./flow";

/* ---- 表。口（`functions/src/tally.ts`）と同じ字の並び。名前は変えない（前の週の数と並ばなくなる） ---- */

export const TALLY_PAGES = [
  "home", "about", "all", "apps", "board", "cards", "friends", "goods",
  "guide", "island", "kitchen", "legends", "me", "months", "play", "privacy",
  "roulette", "streams", "tip", "tokushoho", "travel", "updates",
] as const;
export const TALLY_SPOTS = [
  "home-isle", "home-next", "home-now", "home-past", "home-watch", "home-foot",
  "tonight",
  "nav", "foot",
  "game",
  ...TALLY_PAGES,
] as const;
export const TALLY_TOS = [
  ...TALLY_PAGES,
  "yt", "doneru", "nanitabeyo", "suzuri", "sns", "ext",
  "walk", "signin",
] as const;
export const TALLY_DIDS = [
  "visit", "signed", "yt",
  "home", "home_yt",
  "game_open", "game_signed", "game_back", "game_memory", "game_play", "game_yt",
  "signin_see", "signin_go", "signin_ok",
] as const;

type Page = (typeof TALLY_PAGES)[number];
export type Spot = (typeof TALLY_SPOTS)[number];
export type To = (typeof TALLY_TOS)[number];
export type Did = (typeof TALLY_DIDS)[number];
type Who = "search" | "recent" | "usual";

const has = <T extends string>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v);

/* ---- 名前を決める ---- */

/** 外のサイト → 行き先。無いものは `ext` */
const HOST_OF: ReadonlyArray<readonly [To, RegExp]> = [
  ["doneru", /(?:^|\.)doneru\.jp$/],
  ["suzuri", /(?:^|\.)suzuri\.jp$/],
  ["sns", /(?:^|\.)(?:x\.com|twitter\.com|instagram\.com|tiktok\.com|line\.me)$/],
];
/** 「なに食べよ」の店の札（App Store・Google Play） */
const NANITABEYO = /id6751139648|com\.nanitabeyo/;

/** 道 → ページ。表に無い道（机の面など）は null */
export function pageOf(path: string): Page | null {
  const seg = path.split("/").filter(Boolean);
  if (!seg.length) return "home";
  if (seg[0] === "travel" && seg.length === 3) return "guide";
  return has(TALLY_PAGES, seg[0]) && seg[0] !== "home" && seg[0] !== "guide" ? seg[0] : null;
}

/** リンク → 行き先。**同じページの中・メール・表に無い道は null**（数えない） */
export function toOf(href: string, here: string): To | null {
  try {
    const u = new URL(href, here);
    const now = new URL(here);
    if (!/^https?:$/.test(u.protocol)) return null;
    if (u.origin === now.origin) return u.pathname === now.pathname ? null : pageOf(u.pathname);
    if (toYouTube(u.href)) return "yt";
    if (NANITABEYO.test(u.href)) return "nanitabeyo";
    return HOST_OF.find(([, re]) => re.test(u.hostname))?.[0] ?? "ext";
  } catch {
    return null;
  }
}

/** 歩く画面が開いている印（`components/game/GameLive.tsx`）。画面いっぱいに出るので、見えるもの・押せるものは全部ゲームの中 */
const WALKING = '.gi-frame[data-view="near"]';
const walking = () => !!document.querySelector(WALKING);

function spotOf(el: Element): Spot | null {
  if (walking()) return "game";
  const mark = el.closest("[data-spot]")?.getAttribute("data-spot");
  if (mark === "foot" && window.location.pathname === "/") return "home-foot";
  return has(TALLY_SPOTS, mark) ? mark : pageOf(window.location.pathname);
}

const toFor = (el: Element): To | null => {
  const mark = el.getAttribute("data-to");
  if (mark) return has(TALLY_TOS, mark) ? mark : null;
  return el instanceof HTMLAnchorElement ? toOf(el.href, window.location.href) : null;
};

/* ---- 端末の中の覚え書き ---- */

const KEY = "ayato-island-tally";
/** はじめて来てからこの日数までを「最近来た人」とみなす */
const RECENT_DAYS = 28;
/** `first` はじめて来た日（空は、数え始める前から来ていた）・`via` そのときの来かた・`game` 最後にゲームを開いた日・`sent` その日にもう数えた項目 */
type Memo = { first: string; via: FlowSource | ""; game?: string; day: string; sent: string[] };

/** この端末が、前に島に来たことがあるか。**ほかの部品が端末IDを作る前に見る**（読み込まれた瞬間） */
const CAME_BEFORE = (() => {
  try {
    return typeof window !== "undefined" && localStorage.getItem("ayato-island-cid") !== null;
  } catch {
    return true;
  }
})();

function memoOf(day: string): Memo {
  let m: Memo | null = null;
  try {
    m = JSON.parse(localStorage.getItem(KEY) || "null") as Memo | null;
  } catch {
    /* 読めない覚え書きは、作り直す */
  }
  if (!m || typeof m.first !== "string" || !Array.isArray(m.sent)) {
    return { first: CAME_BEFORE ? "" : day, via: CAME_BEFORE ? "" : (landedFrom() ?? "none"), day, sent: [] };
  }
  return m.day === day ? m : { ...m, day, sent: [] };
}

function keep(m: Memo): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* 覚えられない端末は、端末IDも置けない。`flush` が送らない */
  }
}

/** ターゲットの区分（`docs/spec/concept.md`）: T3 検索から来た初めての人・T2 最近来た人・T1 前から来ている人 */
function whoOf(m: Memo): Who {
  if (!m.first || (Date.parse(m.day) - Date.parse(m.first)) / 86400000 >= RECENT_DAYS) return "usual";
  return m.via === "search" || m.via === "ai" ? "search" : "recent";
}

/* ---- まとめて送る ---- */

/** 1回に送る項目の数。口の `TALLY_BATCH` と同じ */
export const TALLY_BATCH = 100;
/** 最初の1つを覚えてから送るまで。見て回っているあいだの分を1回にまとめる */
const WAIT_MS = 10_000;
/** 届かなかったときに送り直す回数 */
const TRIES = 3;

type Batch = { day: string; who: Who; items: string[]; left: number };
let waiting: Batch | null = null;
let timer = 0;

function send(b: Batch): void {
  const cid = clientId();
  if (cid === "anon" || !live()) return;
  const again = () => {
    if (b.left <= 1) return;
    window.setTimeout(() => send({ ...b, left: b.left - 1 }), WAIT_MS * 3);
  };
  try {
    fetch(`${API_BASE}/tally`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ day: b.day, cid, who: b.who, items: b.items }),
      keepalive: true,
      credentials: "omit",
    }).then((r) => { if (r.status >= 500) again(); }, again);
  } catch {
    /* fetch が無い古い端末でも、画面は動かす */
  }
}

function flush(): void {
  window.clearTimeout(timer);
  timer = 0;
  const b = waiting;
  waiting = null;
  if (!b) return;
  for (let i = 0; i < b.items.length; i += TALLY_BATCH) send({ ...b, items: b.items.slice(i, i + TALLY_BATCH) });
}

/** 項目を1つ覚える。その日にもう数えていれば何もしない */
function note(item: string): void {
  if (!live()) return;
  const m = memoOf(jstDay(Date.now()));
  if (m.sent.includes(item)) return;
  m.sent.push(item);
  keep(m);
  if (waiting && waiting.day !== m.day) flush();
  waiting ??= { day: m.day, who: whoOf(m), items: [], left: TRIES };
  waiting.items.push(item);
  if (!timer) timer = window.setTimeout(flush, WAIT_MS);
}

const did = (d: Did): void => note(`did ${d}`);
/** きょう、もうその段に着いているか */
const done = (d: Did): boolean => memoOf(jstDay(Date.now())).sent.includes(`did ${d}`);

/* ---- 見えた ---- */

const SEE_MS = 1000;
const SCAN_MS = 3000;
/** もう見張っている（見えたと数え終わった）もの */
let known = new WeakSet<Element>();
const waits = new WeakMap<Element, number>();
let io: IntersectionObserver | null = null;

/** ほかのもの（ゲームの画面・開いた板）に隠れていないか。画面に出ているぶんの、まん中の点で見る */
function uncovered(el: Element): boolean {
  const r = el.getBoundingClientRect();
  const x = (Math.max(r.left, 0) + Math.min(r.right, window.innerWidth)) / 2;
  const y = (Math.max(r.top, 0) + Math.min(r.bottom, window.innerHeight)) / 2;
  const hit = document.elementFromPoint(x, y);
  return !!hit && (el.contains(hit) || hit.contains(el));
}

function seen(el: Element): void {
  io?.unobserve(el);
  if (!el.isConnected || document.visibilityState !== "visible" || !uncovered(el)) {
    known.delete(el); // 次の見回りで、もう一度見張る
    return;
  }
  const mark = el.getAttribute("data-see");
  if (has(TALLY_DIDS, mark)) return did(mark);
  const to = toFor(el);
  const spot = spotOf(el);
  if (!to || !spot) return;
  note(`see ${spot} ${to}`);
  if (to === "signin") did("signin_see");
}

function onSight(list: IntersectionObserverEntry[]): void {
  for (const e of list) {
    const enough = e.isIntersecting && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= window.innerHeight * 0.4);
    const had = waits.get(e.target);
    if (enough && !had) {
      waits.set(e.target, window.setTimeout(() => {
        waits.delete(e.target);
        seen(e.target);
      }, SEE_MS));
    } else if (!enough && had) {
      window.clearTimeout(had);
      waits.delete(e.target);
    }
  }
}

let signed = false;

/** 数秒に1回、新しく出てきた入口を見張りに足す（位置は測らない。測るのは IntersectionObserver） */
function scan(): void {
  if (document.visibilityState !== "visible" || !live()) return;
  if (walking()) {
    did("game_open");
    if (signed) did("game_signed");
    const day = jstDay(Date.now());
    const m = memoOf(day);
    if (m.game !== day) {
      keep({ ...m, game: day });
      if (m.game) did("game_back");
    }
  }
  for (const el of document.querySelectorAll("a[href],[data-to],[data-see]")) {
    if (known.has(el)) continue;
    known.add(el);
    io?.observe(el);
  }
}

/* ---- 押した ---- */

/** YouTube へ移った。きょうトップを見た人・ゲームを開いた人なら、その段にも */
function wentToYouTube(): void {
  did("yt");
  if (done("home")) did("home_yt");
  if (done("game_open")) did("game_yt");
}

function tapped(el: Element, spot: Spot, to: To): void {
  /* 1秒たつ前に押した人も、見えた人に入れる（率が100%を超えない） */
  note(`see ${spot} ${to}`);
  note(`tap ${spot} ${to}`);
  if (/^home(?:-|$)/.test(spot) && !memoOf(jstDay(Date.now())).sent.some((x) => x.startsWith("next "))) note(`next ${to}`);
  if (to === "yt") wentToYouTube();
  if (to === "signin") {
    did("signin_see");
    if (!el.hasAttribute("data-fold")) did("signin_go");
  }
}

function onClick(e: MouseEvent): void {
  if (e.type === "auxclick" && e.button !== 1) return;
  const at = e.target instanceof Element ? e.target : null;
  const mark = at?.closest("[data-tap]")?.getAttribute("data-tap");
  if (has(TALLY_DIDS, mark)) did(mark);
  const el = at?.closest("a[href],[data-to]");
  if (!el) return;
  /* 押したことで画面が変わる前に、名前を決める */
  const to = toFor(el);
  const spot = spotOf(el);
  if (!to || !spot) return;
  /* 外へのリンクを部品がその場で開くために止めたのなら、移っていない（島の中のリンクは、いつも止めてから移る） */
  setTimeout(() => {
    if (to !== "yt" || !e.defaultPrevented) tapped(el, spot, to);
  }, 0);
}

/* ---- 組む ---- */

/** ページを開いた（島の中を移ったときも呼ぶ） */
export function tallyPage(path: string): void {
  if ((document as Document & { prerendering?: boolean }).prerendering) {
    document.addEventListener("prerenderingchange", () => tallyPage(path), { once: true });
    return;
  }
  did("visit");
  if (pageOf(path) === "home") did("home");
}

/** ログインしているか（`undefined` はまだ分からない）。ログインを押したあとに入っていれば、できた */
export function tallySigned(user: unknown): void {
  signed = !!user;
  if (!signed) return;
  did("signed");
  if (done("signin_go")) did("signin_ok");
}

/** サイトで1回だけ組む（`components/flow/Flow.tsx`。**`watchFlow` のあと**——来かたはあちらが決める）。返す関数で、やめる */
export function watchTally(): () => void {
  if (typeof IntersectionObserver !== "undefined") io = new IntersectionObserver(onSight, { threshold: [0.1, 0.5] });
  const came = () => {
    const from = landedFrom();
    if (!from) return;
    const m = memoOf(jstDay(Date.now()));
    note(`came ${from} ${m.first === m.day ? "first" : "again"}`);
  };
  if ((document as Document & { prerendering?: boolean }).prerendering) document.addEventListener("prerenderingchange", came, { once: true });
  else came();
  const opt = { capture: true, passive: true } as const;
  const onHide = () => {
    if (document.visibilityState === "hidden") flush();
  };
  window.addEventListener("click", onClick, opt);
  window.addEventListener("auxclick", onClick, opt);
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", onHide);
  const beat = window.setInterval(scan, SCAN_MS);
  return () => {
    window.removeEventListener("click", onClick, opt);
    window.removeEventListener("auxclick", onClick, opt);
    window.removeEventListener("pagehide", flush);
    document.removeEventListener("visibilitychange", onHide);
    window.clearInterval(beat);
    io?.disconnect();
    io = null;
    known = new WeakSet();
  };
}
