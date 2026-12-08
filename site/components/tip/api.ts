"use client";

import { useCallback, useEffect, useState } from "react";
import { API_BASE } from "@/lib/api";
import { withRead } from "@/lib/auth";
import { loadState, reloadState } from "@/lib/liveStats";
import { isTipFx, type TipFx } from "@/content/tip";
import { tipLimitsOf, type TipLimits } from "./yen";

/**
 * 投げ銭の幅を `GET /state` から受ける。**往復は増えない**（島じゅうで1回だけ引く `/state` を借りる）。
 *
 * - `wait` … まだ届いていない（形だけの板を出す）
 * - `down` … 読めなかった（「もう一度よみこむ」を出す。**0円や既定の幅に倒さない**。`docs/island-standards.md` §10）
 * - `off`  … 読めたが、投げ銭の幅が入っていない（投げ銭の口がまだ無い。お休みの1枚を出す）
 * - `ok`   … 幅がそろった
 */
export type LimitsRead = { st: "wait" } | { st: "down" } | { st: "off" } | { st: "ok"; lim: TipLimits };

export function useTipLimits(): [LimitsRead, () => void] {
  const [got, setGot] = useState<LimitsRead>({ st: "wait" });
  const [again, setAgain] = useState(0);
  useEffect(() => {
    let alive = true;
    (again ? reloadState() : loadState()).then((s) => {
      if (!alive) return;
      if (!s) return setGot({ st: "down" });
      const lim = tipLimitsOf(s.limits);
      setGot(lim ? { st: "ok", lim } : { st: "off" });
    });
    return () => {
      alive = false;
    };
  }, [again]);
  const retry = useCallback(() => {
    setGot({ st: "wait" });
    setAgain((n) => n + 1);
  }, []);
  return [got, retry];
}

/**
 * 支払いの画面を作ってもらった結果。**断られた理由は、画面が次に何を出すかで分ける**
 * （`docs/island-standards.md` 26.5。人が直せる話と、こちらが直す話を同じ字にしない）。
 *
 * | 返事 | 中身 | 画面 |
 * | --- | --- | --- |
 * | 401 | 入っていない・合言葉が切れた | 入りなおす |
 * | 403 `channel required` | チャンネルを結んでいない | チャンネルで入りなおす |
 * | 400 `ng word` | メッセージに使えない言葉が入っている（どの語かは言わない） | 入力にもどって、メッセージを直す |
 * | 400 | 額か字数が幅の外 | 入力にもどる |
 * | 429 | 今日はもう作れない（1人1日の栓） | また明日 |
 * | 409 `attempt reused` | 同じ合言葉で、別の中身を頼んだ | 合言葉を作り直して、もう一度 |
 * | 503 `tip not configured` | 受け取る準備が無い | お休み |
 * | それ以外・返事が無い | つながらなかった | もう一度 |
 */
export type CheckoutResult =
  | { ok: true; url: string }
  | { ok: false; why: "signin" | "channel" | "ngword" | "range" | "today" | "closed" | "again" | "down" };

/** 移る先は https だけ。口の返事でも、確かめずに `location` へ渡さない（`docs/island-standards.md` 29.3） */
function httpsUrl(v: unknown): string | null {
  if (typeof v !== "string") return null;
  try {
    return new URL(v).protocol === "https:" ? v : null;
  } catch {
    return null;
  }
}

export async function postTipCheckout(
  yen: number,
  message: string,
  attempt: string,
  token: string,
  /** 配信に出る演出（`TipFxPick` の `fxFor`）。その額で選べるものが無ければ `null`。「なし」は `TIP_FX_NONE` */
  effect: TipFx | null = null,
  /** キャラクターの希望（キャラクターがまだ無い人だけ。空なら送らない。決定の記録 0049） */
  wish = "",
): Promise<CheckoutResult> {
  let res: Response;
  try {
    res = await withRead(
      fetch(`${API_BASE}/tip/checkout`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        /* **送るのは額とメッセージと演出とキャラクターの希望と合言葉の5つだけ。** 名前もチャンネルも送らない——口が本人の書類から引く
           （`docs/island-api.md` 13章「名前は送らせない」）。合言葉が同じなら、口は同じ支払いの画面を返す。
           演出は**その額で選べるものがあるときだけ**入れる（いちばん下の段は選べるものが無いので、欄ごと送らない。
           選べない id は口が 400 `bad effect` で断る。決定の記録 0039）。「なし」を選んだら `none` を送る。
           キャラクターの希望は書いたときだけ入れる（配信には出ない。口が台帳と Stripe にだけ残す） */
        body: JSON.stringify({ yen, message, ...(effect ? { effect } : {}), ...(wish.trim() ? { wish } : {}), attempt }),
      }),
    );
  } catch {
    return { ok: false, why: "down" };
  }
  if (res.status === 401) return { ok: false, why: "signin" };
  if (res.status === 403) return { ok: false, why: "channel" };
  if (res.status === 400) {
    const e: unknown = await res.json().catch(() => null);
    return { ok: false, why: (e as { error?: unknown } | null)?.error === "ng word" ? "ngword" : "range" };
  }
  if (res.status === 409) return { ok: false, why: "again" };
  if (res.status === 429) return { ok: false, why: "today" };
  if (res.status === 503) return { ok: false, why: "closed" };
  if (!res.ok) return { ok: false, why: "down" };
  const body: unknown = await res.json().catch(() => null);
  const url = httpsUrl((body as { url?: unknown } | null)?.url);
  return url ? { ok: true, url } : { ok: false, why: "down" };
}

/**
 * 1回の「払う」の合言葉（口の `body.attempt`。16〜64字の英数字と `-` `_`）。
 * **最終確認の紙を開くたびに1つ作り**、その紙で何回押しても同じ字を送る。口はこれを Stripe の
 * 二重防止の鍵にするので、連打しても・返事が遅れて押し直しても、支払いの画面は1枚（決定の記録 0023 の5）。
 */
export function newAttempt(): string {
  try {
    if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  } catch {
    /* crypto の無い端末。重なりにくければよい（口が形を確かめる） */
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`.padEnd(16, "0");
  }
}

/**
 * 押しどころを1本にする。**走っているあいだに押されたら、何もしない**（2本目の要求を出さない）。
 *
 * 「押せない」はボタンの `disabled` でも言うが、それは描き直したあとにしか効かない。
 * 同じ瞬間の2回目の押下は描き直しより先に来るので、ここで止める。
 * `run` に渡した仕事が `true` を返したら（支払いの画面へ移った）、閉じたままにする。開け直すのは `open`
 * （ブラウザの戻るで、この面が控えから戻ってきたとき）。
 */
export type Gate = { run: (job: () => Promise<boolean>) => Promise<void>; open: () => void };

export function makeGate(): Gate {
  let busy = false;
  return {
    async run(job) {
      if (busy) return;
      busy = true;
      let away = false;
      try {
        away = await job();
      } finally {
        if (!away) busy = false;
      }
    },
    open() {
      busy = false;
    },
  };
}

/**
 * 打ちかけの額とメッセージと、自分で選んだ演出。**読み直し・ログインの行き来・支払いの画面への行き来**で、打ち直させないため。
 * 打つたびに置き、**届いたと口が答えたときだけ**捨てる（`TipBack`）。
 * この端末のこのタブだけの控え（sessionStorage）。**メッセージは端末の外に出さない**（ログにも口にも、払うときのほかは送らない）。
 * 置けない端末では、打ち直すだけ。
 */
const DRAFT = "ayato-island-tip-draft";

/**
 * `effect` は**自分で選んだ**演出だけ（選んでいなければ無い。額の既定は控えない。額が変われば既定も変わるので）。
 * `wish` はキャラクターの希望（決定の記録 0049。メッセージと同じで、払うときのほかは端末の外に出さない）
 */
export type Draft = { yen: string; message: string; effect?: TipFx | null; wish?: string };

export function readDraft(): Draft | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(DRAFT) || "null");
    if (!(v && typeof v.yen === "string" && typeof v.message === "string")) return null;
    return {
      yen: v.yen,
      message: v.message,
      effect: isTipFx(v.effect) ? v.effect : null,
      wish: typeof v.wish === "string" ? v.wish : "",
    };
  } catch {
    return null;
  }
}

export function keepDraft(d: Draft | null) {
  try {
    if (d) sessionStorage.setItem(DRAFT, JSON.stringify(d));
    else sessionStorage.removeItem(DRAFT);
  } catch {
    /* 置けない端末では、戻ってきたときに打ち直すだけ */
  }
}
