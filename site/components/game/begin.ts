/**
 * **歩く画面の描き手を起こし、端末に合わせて作り直す係。**（決定の記録 0108。`docs/island-game.md` G-158・G-159）
 *
 * 2つの島の層（`PlayLayer.tsx`・`v4/Isle4.tsx`）は、描き手の作りかただけを渡す。ここが持つこと:
 *
 * 1. **はじめの段**を決める（`startTier`。端末の手がかり `tier.ts` と、前に落ちた印 `guard.ts` の、軽いほう）
 * 2. 描き手を作れなかった・描く置き場（WebGL）を失って戻らない・描くたびに投げるときに、**ページを読み直さず、その場で
 *    軽い段の描き手に作り直す**。立っている所・近景か全景かは引き継ぐ（開いている板は React の側にそのまま在る）
 * 3. ページごと落ちた・読み直されたときのために、**立っている所を控える**。次に開いたとき `resumeWalk` が真なら、
 *    島の枠が歩く画面をひとりでに起こし、同じ所から続ける（表紙に戻さない）
 */

import { crashed, liteLevel, markRunning, noteTier, watchLost } from "./guard";
import { onLocal } from "./local";
import { TIERS, TIER_MAX, deviceTier, readSignals, type Tier } from "./tier";

/** 立っている所の控え（`{ page, k, x, y, t }`。近景のあいだだけ置く） */
const AT = "gi-walk-at";
/** 続きから始めた回数（`{ n, t }`。続けて落ちる端末で、開くたびに落ちるのをくり返さない） */
const AGAIN = "gi-walk-again";
/** 控えがこれより古ければ、続きから始めない */
const RESUME_MS = 10 * 60 * 1000;
/** この長さのうちに `AGAIN_MAX` 回続きから始めたら、次はひとりでに始めない（ボタンからは歩ける） */
const AGAIN_MS = 3 * 60 * 1000;
const AGAIN_MAX = 3;
/** ログインの画面へ、面ごと移った印（`lib/auth.tsx` の `AWAY` と同じ鍵。戻ってきた面で、あちらが消す） */
const SIGNIN = "ayato-island-signin-away";
/** 控えを書く間 */
const KEEP_MS = 1000;

type At = { page: string; k: string; x: number; y: number; t: number };

function get<T>(k: string): T | null {
  try {
    return JSON.parse(window.localStorage.getItem(k) || "null") as T | null;
  } catch {
    return null;
  }
}
function put(k: string, v: unknown | null) {
  try {
    if (v === null) window.localStorage.removeItem(k);
    else window.localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* 書けない端末では、読み直したら表紙から */
  }
}
/** 面の道（`/index.html` と `/` を同じに見る） */
const pageNow = () => window.location.pathname.replace(/(index)?\.html$/, "").replace(/\/+$/, "") || "/";

let first: Tier | null = null;
/** 確かめる道具が段を決め打ちしているか（手元の配りの `?tier=`） */
let pinned = false;

/** はじめの段。ページを開いてから最初に呼んだときに1回だけ決める */
export function startTier(): Tier {
  if (first !== null) return first;
  if (typeof window === "undefined") return 0;
  const fell = liteLevel();
  const said = onLocal() ? new URLSearchParams(window.location.search).get("tier") : null;
  pinned = said !== null && /^[0-3]$/.test(said);
  first = pinned ? (Math.max(Number(said), fell) as Tier) : (Math.max(deviceTier(readSignals()), fell) as Tier);
  noteTier(first);
  return first;
}

/** 表紙を見ているあいだに、歩く画面を先に作ってよい端末か */
export const mayPrebuild = (): boolean => TIERS[startTier()].prebuild;

/** ログインの画面から戻ってきたか（ポップアップの開けない端末は、面ごと Google へ移って戻る） */
function backFromSignin(): boolean {
  try {
    return window.sessionStorage.getItem(SIGNIN) === "1";
  } catch {
    return false;
  }
}

let resume: At | null | undefined;
/**
 * 歩いている途中で落ちた・読み直された・ログインの画面へ移って戻ってきたページか。真なら、島の枠が歩く画面をひとりでに起こす。
 * 1ページに1回だけ決める（2回目からは偽）
 */
export function resumeWalk(): boolean {
  if (resume !== undefined) return false;
  resume = null;
  startTier();
  const p = get<At>(AT);
  const now = Date.now();
  put(AT, null);
  if (!p || p.page !== pageNow() || !(now - p.t < RESUME_MS)) return false;
  const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (!crashed() && nav?.type !== "reload" && !backFromSignin()) return false;
  const g = get<{ n: number; t: number }>(AGAIN);
  const n = g && now - g.t < AGAIN_MS ? g.n : 0;
  if (n >= AGAIN_MAX) return false;
  put(AGAIN, { n: n + 1, t: n ? g!.t : now });
  resume = p;
  return true;
}

/** 描き手のうち、ここが使う口（`scene.ts` の `Scene`） */
export type Run = {
  where: () => { x: number; y: number; mode: "far" | "near"; ready?: boolean };
  destroy: () => void;
};

/** 描き手に渡す始めかた */
export type Begin = {
  tier: Tier;
  /** 段を決め打ちしている（遊びながら上げ下げしない） */
  pinned: boolean;
  /** 立つ所（引き継ぎ・続きから）。`near` は近景のまま始める */
  start: { x: number; y: number; near: boolean } | null;
  /** 描き手が段を替えた */
  onTier: (t: Tier) => void;
  /** 描くたびに投げる（描き手がもう描けない） */
  onStuck: () => void;
};

export type RunOpts<S extends Run> = {
  host: HTMLElement;
  /** 島の鍵（控えの所を、ほかの島に使わない） */
  island: string;
  make: (b: Begin) => Promise<S>;
  /** 描き手ができた・作り直すので無くなった（null） */
  put: (s: S | null) => void;
};

/** 描き手を起こす。返す関数で片づける */
export function runScene<S extends Run>(o: RunOpts<S>): () => void {
  let dead = false;
  let cur: S | null = null;
  let turn = 0;
  let tier: Tier = startTier();
  let start: Begin["start"] = resume && resume.k === o.island ? { x: resume.x, y: resume.y, near: false } : null;

  /** 作り直しているあいだの幕（描く画布が無い） */
  let veil: HTMLElement | null = null;
  const cover = (on: boolean) => {
    /* 引き（表紙）では輪を見せず、止まった1枚を出し直す（`gameisle.css` の `.gi-world[data-lost]`） */
    if (on) o.host.dataset.lost = "1";
    else delete o.host.dataset.lost;
    if (!on) {
      veil?.remove();
      veil = null;
    } else if (!veil) {
      veil = document.createElement("div");
      veil.className = "gi-again";
      veil.setAttribute("aria-hidden", "true");
      veil.appendChild(document.createElement("span"));
      o.host.appendChild(veil);
    }
  };

  const begin = () => {
    const my = ++turn;
    const live = () => !dead && my === turn;
    const say = () => {
      noteTier(tier);
      /* いまの段（確かめる道具が読む） */
      o.host.dataset.tier = String(tier);
    };
    say();
    o.make({
      tier,
      pinned,
      start,
      onTier: (t) => {
        if (!live()) return;
        tier = t;
        say();
      },
      onStuck: () => live() && again(Math.min(TIER_MAX, tier + 1) as Tier),
    }).then(
      (s) => {
        if (!live()) return s.destroy();
        cur = s;
        o.put(s);
        /* 幕を上げるのは、新しい画布に最初の1枚が描けてから（描く前の画布は真っ黒） */
        if (veil) {
          let n = 3;
          const since = performance.now();
          const up = () => {
            if (!live()) return;
            /* 引きでは止まった1枚を出してあるので、島がそろうまで替えない（上限つき） */
            const w = s.where();
            const wait = w.mode === "far" && w.ready === false && performance.now() - since < 8000;
            if (--n > 0 || wait) window.requestAnimationFrame(up);
            else cover(false);
          };
          window.requestAnimationFrame(up);
        }
      },
      () => {
        if (!live()) return;
        /* 描き手を作れなかった。いちばん軽い段（ふつうのキャンバス）で1回だけ作り直す。それも駄目なら表紙の絵と入口の札のまま */
        cover(false);
        if (tier >= TIER_MAX) return;
        tier = TIER_MAX;
        begin();
      },
    );
  };
  /** その場で作り直す */
  const again = (t: Tier) => {
    const s = cur;
    if (s) {
      const w = s.where();
      start = { x: w.x, y: w.y, near: w.mode === "near" };
      cur = null;
      cover(true);
      o.put(null);
      try {
        s.destroy();
      } catch {
        /* 描く置き場が無いので、片づけで投げることがある。画布は外れている */
      }
    }
    tier = Math.max(tier, t) as Tier;
    begin();
  };

  const unmark = markRunning();
  const unlost = watchLost(o.host, again);
  /* 失っているあいだの画布は真っ黒（真っ白）になる。戻るか作り直すまで、幕を掛けておく */
  let lift = 0;
  const onLost = () => {
    window.clearTimeout(lift);
    if (cur) cover(true);
  };
  const onBack = () => {
    window.clearTimeout(lift);
    /* 地面を読み直すあいだも掛けておく */
    lift = window.setTimeout(() => cur && cover(false), 500);
  };
  o.host.addEventListener("webglcontextlost", onLost, true);
  o.host.addEventListener("webglcontextrestored", onBack, true);
  let last = "";
  const keep = () => {
    if (!cur) return;
    const w = cur.where();
    if (w.mode !== "near") {
      if (last) put(AT, null);
      last = "";
      return;
    }
    const x = Math.round(w.x);
    const y = Math.round(w.y);
    /* 立ち止まっていても、時刻は新しくする（板を開いて長く見ていて落ちることもある） */
    const key = `${x}:${y}:${Math.floor(Date.now() / 30_000)}`;
    if (key === last) return;
    last = key;
    put(AT, { page: pageNow(), k: o.island, x, y, t: Date.now() } satisfies At);
  };
  const beat = window.setInterval(keep, KEEP_MS);
  window.addEventListener("pagehide", keep);
  begin();
  return () => {
    dead = true;
    window.clearInterval(beat);
    window.clearTimeout(lift);
    o.host.removeEventListener("webglcontextlost", onLost, true);
    o.host.removeEventListener("webglcontextrestored", onBack, true);
    window.removeEventListener("pagehide", keep);
    /* 島から別の面へ移った（ページは生きている）。続きからは始めない */
    if (last) put(AT, null);
    const s = cur;
    cur = null;
    o.put(null);
    cover(false);
    try {
      s?.destroy();
    } catch {
      /* 失った置き場の片づけ */
    }
    unlost();
    unmark();
  };
}
