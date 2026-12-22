/**
 * **更新のまたぎ。開きっぱなしの古い画面を、失うものが無いところで新しい版に替える。**（決定の記録 0113）
 *
 * 本番は1日に何度も配り直す。配ると、前の版の束（`/_next/static/…`）は配り先から消える。開きっぱなしの画面は、
 *
 * - 「島を歩く」で束を取りにいって 404 になる（受け止めの1枚が出て、待たされる）
 * - サーバーだけ新しくなり、知らない品・知らない種類を受け取って画面が落ちる（端末の記録 2026-12-22「趣味」）
 *
 * を踏む。ここは「自分の版（束に焼いた `NEXT_PUBLIC_BUILT_AT`）」と「いま配っている版（`/built.json`）」を比べ、
 * 違えば読み直す。
 *
 * ## いつ替えるか（遊びの操作の途中では替えない）
 *
 * | とき | 替えるか |
 * | --- | --- |
 * | 表紙・島の面で、裏から戻ってきた | 替える（字を打っている・板を開いているときは替えない） |
 * | 歩いていて、裏から戻ってきた | `AWAY_MS` より長く離れていて、板も会話も開いていないときだけ。歩く画面に戻す |
 * | 「島を歩く」を押して、まだ降りていない | 替える。新しい版でそのまま島に降りる（`?walk=1`） |
 * | 束を取りにいって落ちた・受け止めに落ちた | 替える（もう遊べていない） |
 * | それ以外（歩いている最中・ほかの面を読んでいる） | 替えない |
 *
 * ## 読み直し続けない
 *
 * ひとりでに読み直すのは、**配っている版1つにつき1回**。読み直しても古い版のまま（途中の控えが返った）なら、2回目はしない。
 * 控え（`sessionStorage`）が書けない端末では、ひとりでに読み直さない（人が押す道だけ）。
 *
 * 画面には何も出さない（`docs/island-standards.md` §6）。見張りは `site/selftest/fresh_selftest.mjs`、
 * 画面での確かめは `tools/sprites/deploygap.mjs`。
 */

/** いま配っている版の印の置き場（`app/built.json/route.ts`） */
export const BUILT_URL = "/built.json";
/** 聞き直すまでの間（裏と表を行き来するたびには聞かない） */
export const GAP_MS = 60_000;
/** 返事を待つ長さ。過ぎたら「分からない」（古いとは言わない） */
export const WAIT_MS = 5_000;
/** 歩いている途中で離れて戻った人を、新しい版に替えてよい長さ */
export const AWAY_MS = 30 * 60_000;
/** ひとりでに読み直した先の版の控え */
const TO_KEY = "ayato-fresh:to";
/** 最初の束が届かずに読み直した時刻の控え（`BOOT_SCRIPT`） */
const BOOT_KEY = "ayato-fresh:boot";

/** この画面の版 */
export const MINE = process.env.NEXT_PUBLIC_BUILT_AT ?? "";

let served: string | null = null;
let askedAt = 0;
let asking: Promise<boolean> | null = null;

/** もう古いと分かっているか（聞きにいかない） */
export const knownStale = (): boolean => !!MINE && served !== null && served !== MINE;

async function ask(): Promise<boolean> {
  const stop = typeof AbortController === "function" ? new AbortController() : null;
  const t = setTimeout(() => stop?.abort(), WAIT_MS);
  try {
    const r = await fetch(BUILT_URL, { cache: "no-store", credentials: "omit", signal: stop?.signal });
    if (r.ok) {
      const b = ((await r.json()) as { built?: unknown }).built;
      if (typeof b === "string" && b) served = b;
    }
  } catch {
    /* 届かない・形が違う（回線・途中の控え）。分からないものを古いとは言わない */
  } finally {
    clearTimeout(t);
  }
  return knownStale();
}

/**
 * 配り直されているかを確かめる。
 * @param gap 前に聞いてからこの長さは聞き直さない（ミリ秒。0 ならいま聞く）
 * @return 古ければ true。分からなければ false
 */
export function checkStale(gap = GAP_MS): Promise<boolean> {
  if (!MINE || typeof window === "undefined") return Promise.resolve(false);
  if (knownStale()) return Promise.resolve(true);
  if (asking) return asking;
  if (gap > 0 && askedAt && Date.now() - askedAt < gap) return Promise.resolve(false);
  askedAt = Date.now();
  asking = ask().finally(() => {
    asking = null;
  });
  return asking;
}

/** 読み直した先でも、歩く画面から始める道（`GameLive.tsx` が読む `?walk=1`） */
export function walkUrl(href: string): string {
  const u = new URL(href);
  u.searchParams.set("walk", "1");
  u.hash = "";
  return u.toString();
}

/** 読み直す（人が押した。歯止めは見ない） */
export function reopen(walk = false): void {
  if (walk) window.location.replace(walkUrl(window.location.href));
  else window.location.reload();
}

/**
 * ひとりでに新しい版へ替える。**配っている版1つにつき1回だけ。**
 * @param walk 歩く画面に戻すか
 * @return 読み直しを始めたら true。もうした・古いと分かっていない・控えられないなら false
 */
export function renew(walk = false): boolean {
  if (!knownStale() || !served) return false;
  try {
    if (window.sessionStorage.getItem(TO_KEY) === served) return false;
    window.sessionStorage.setItem(TO_KEY, served);
    if (window.sessionStorage.getItem(TO_KEY) !== served) return false;
  } catch {
    return false;
  }
  reopen(walk);
  return true;
}

/** 島のある面か（表紙・旅の島・島のくらし）。ひとりでに替えるのはここだけ（応援所の支払い・机の途中では替えない） */
export const isleFace = (path: string): boolean => /^\/(?:$|index\.html$|(?:island|play)(?:[/.]|$))/.test(path);

/** 裏から戻ってきたとき、いま替えてよいか。返すのは「替えない・その場で替える・歩く画面に戻す」 */
export function calm(doc: Document, away: number): "no" | "here" | "walk" {
  if (doc.visibilityState === "hidden") return "no";
  /* 字を打っている・打ちかけの字がある */
  const on = doc.activeElement;
  if (on && /^(?:INPUT|TEXTAREA|SELECT)$/.test(on.tagName)) return "no";
  for (const t of Array.from(doc.querySelectorAll("textarea"))) if ((t as HTMLTextAreaElement).value) return "no";
  /* 板・会話を開いている（歩く画面の会話は枠の `data-talk`） */
  if (doc.querySelector('[role="dialog"], dialog[open], .gi-frame[data-talk], .st4-talk, .play-sheets')) return "no";
  /* 島を歩くを押して待っているあいだは、押した側が見る */
  if (doc.querySelector(".gi-walk.is-busy")) return "no";
  if (doc.documentElement.classList.contains("gi-lock")) return away >= AWAY_MS ? "walk" : "no";
  return "here";
}

/** 裏へ回って戻ってきたのを見張る（`components/fresh/Fresh.tsx` がサイトで1回だけ組む）。返す関数で外す */
export function watchReturn(): () => void {
  let left = document.visibilityState === "hidden" ? Date.now() : 0;
  const back = () => {
    if (document.visibilityState === "hidden") {
      left = Date.now();
      return;
    }
    const away = left ? Date.now() - left : 0;
    left = 0;
    if (!isleFace(window.location.pathname)) return;
    void checkStale().then((old) => {
      if (!old) return;
      const c = calm(document, away);
      if (c !== "no") renew(c === "walk");
    });
  };
  const show = (e: PageTransitionEvent) => {
    /* 戻る・進むで、しまってあった画面がそのまま出てきた */
    if (e.persisted) back();
  };
  document.addEventListener("visibilitychange", back);
  window.addEventListener("pageshow", show);
  return () => {
    document.removeEventListener("visibilitychange", back);
    window.removeEventListener("pageshow", show);
  };
}

/* ================================================================ 束（チャンク）を取りにいく所 */

/** 取り直すまでの間（ミリ秒）。この数だけ取り直す */
export const AGAIN_MS = [600, 1500, 3500] as const;

type Load = (id: string | number) => Promise<unknown>;

/**
 * 束を取りにいって落ちたら、少し待って取り直す。**配り直されて消えた束なら、待たずに投げる**（何度取りにいっても無い）。
 *
 * 電話の回線や YouTube の中の窓では、束が配り先に在っても取りにいく1回が落ちることがある（2026-12-19 の公開の夜に2件）。
 * webpack は落ちた束の印を消すので、同じ束をもう一度頼めば取り直しにいく。
 */
export function steady(load: Load, waits: readonly number[] = AGAIN_MS, stale: () => Promise<boolean> = () => checkStale(0)): Load {
  const go = (id: string | number, n: number): Promise<unknown> =>
    load(id).catch(async (e: unknown) => {
      if (n >= waits.length || (n === 0 && (await stale()))) throw e;
      await new Promise((ok) => setTimeout(ok, waits[n]));
      return go(id, n + 1);
    });
  return (id) => go(id, 0);
}

declare const __webpack_require__: { e?: Load & { steady?: true } } | undefined;

/**
 * サイトの**全部の**遅れて読む束（`import()`・`next/dynamic`・`React.lazy`）の取りにいきを、`steady` に通す。
 * 1つずつ包むと、足した人が包み忘れた所から真っ白に戻るので、取りにいく口そのもの（webpack の `__webpack_require__.e`）で受ける。
 */
export function steadyAll(): void {
  if (typeof window === "undefined" || typeof __webpack_require__ === "undefined") return;
  const e = __webpack_require__.e;
  if (!e || e.steady) return;
  const wrapped: Load & { steady?: true } = steady((id) => e.call(__webpack_require__, id));
  wrapped.steady = true;
  __webpack_require__.e = wrapped;
}

/* ================================================================ 画面が動き出す前 */

/** 画面が動き出したしるし（`<html>` の属性）。これより後の束の失敗は `steadyAll` が受ける */
export const UP = "data-up";

/**
 * **動き出す前に、最初の束か CSS が届かなかったら1回だけ読み直す。**
 *
 * 端末が控えていた古い HTML（スマホがしまったタブを戻したとき）は、もう無い束と CSS を指している。そのままでは、
 * 飾りの無い字だけの面か、押しても何も起きない面になる。まだ何も始まっていないので、読み直して失うものは無い。
 * 1分のうちに2度は読み直さない。React を待てないので、`<head>` の頭に字で置く（`app/layout.tsx`）。
 *
 * **1本の字で書く。** 雛形の字を `+` でつなぐと、書き出し（SWC の縮め）が継ぎ目の字を落とし、本番でだけ文が壊れた
 * （2026-12-22。`tools/sprites/deploygap.mjs` の `health` で見つけた）
 */
export const BOOT_SCRIPT = `addEventListener('error',function(e){var t=e.target,u=t&&(t.src||t.href)||'';if(!t||!t.tagName||!/^(SCRIPT|LINK)$/.test(t.tagName)||String(u).indexOf('/_next/static/')<0)return;if(document.documentElement.hasAttribute('${UP}'))return;try{var s=sessionStorage,k='${BOOT_KEY}',n=Date.now();if(n-(+s.getItem(k)||0)<60000)return;s.setItem(k,String(n));if(+s.getItem(k)!==n)return}catch(x){return}location.reload()},true);`;
