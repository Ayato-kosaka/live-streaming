/**
 * **島のくらしの口（`/island-api/game/*`）と話す。**
 *
 * 形は `content/game.ts` の `Me`・`Act`・`ActResult`・`IslandState`・`MarketBoard`・`MarketAct`。
 * **画面は「何をしたいか」と操作の番号だけを送る。** 持ち帰り・できた皿・値段は口が決める（G-90）。
 *
 * ## 操作の番号（`op`）
 *
 * 押した1回ごとに新しい番号を付け、**届かなかったときのやり直しは同じ番号で送る**。
 * 口は同じ番号の2度目に前の答えを返す（G-92）ので、電波が切れて答えだけ失った回を
 * やり直しても、料理が2回始まったり、コインが2回減ったりしない。
 *
 * ## 合言葉
 *
 * ほかのログインの要る口と同じ `authorization: Bearer <Firebase の ID トークン>`（`lib/api.ts`）。
 * トークンは `useAuth().token()` から、押すたびに取り直す（古いものを抱えない）。
 */

import { API_BASE, getMyWardrobe } from "@/lib/api";
import type { Act, ActResult, IslandState, MarketAct, MarketBoard, Me, Why } from "@/content/game";

/** 送る中身（`op` は口の呼び手が付ける） */
export type ActBody = Act extends infer A ? (A extends { op: string } ? Omit<A, "op"> : never) : never;
export type MarketBody = MarketAct extends infer A ? (A extends { op: string } ? Omit<A, "op"> : never) : never;

export type MeResult = { ok: true; me: Me } | { ok: false; why: Why };

/** 画面が使う口。本物（`realApi`）と見本（`mock.ts`）が同じ形を持つ */
export type GameApi = {
  me(): Promise<MeResult>;
  island(): Promise<IslandState | null>;
  market(): Promise<MarketBoard | null>;
  act(body: ActBody): Promise<ActResult>;
  trade(body: MarketBody): Promise<ActResult>;
  /**
   * 本人のキャラクターの絵の id（`charImg` の鍵）。持っていないときは null、届かなかったときは undefined。
   * 引くのは `/me` と同じ口（`getMyWardrobe`。引き当てはサーバー）
   */
  character(): Promise<string | null | undefined>;
};

/** 1回の操作の番号。押すたびに新しく作る */
export function newOp(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

/** 答えを待つ上限。細い電波では、断られるより止まるほうが多い（`lib/auth.tsx` の `READ_MS`） */
const WAIT_MS = 12000;
/** やり直しの間（ミリ秒）。同じ番号で送る */
const RETRY_MS = [700, 2000];

type Token = () => Promise<string | null>;

async function call<T>(path: string, init: RequestInit, token: Token | null): Promise<{ status: number; body: T | null }> {
  const t = token ? await token() : null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), WAIT_MS);
  try {
    const res = await fetch(`${API_BASE}/game${path}`, {
      ...init,
      signal: ctl.signal,
      headers: {
        "content-type": "application/json",
        ...(t ? { authorization: `Bearer ${t}` } : {}),
        ...(init.headers ?? {}),
      },
    });
    let body: T | null = null;
    try {
      body = (await res.json()) as T;
    } catch {
      body = null;
    }
    return { status: res.status, body };
  } finally {
    clearTimeout(timer);
  }
}

/** 届かなかった・口が落ちていた（5xx）ときだけ、同じ番号でやり直す。断られた答え（4xx）はやり直さない */
async function send(path: string, payload: Record<string, unknown>, token: Token): Promise<ActResult> {
  const op = newOp();
  const body = JSON.stringify({ ...payload, op });
  for (let i = 0; ; i++) {
    try {
      const r = await call<ActResult>(path, { method: "POST", body }, token);
      if (r.status === 401) return { ok: false, why: "signin" };
      if (r.body && typeof r.body === "object" && "ok" in r.body) return r.body;
      if (r.status < 500) return { ok: false, why: "bad-request" };
    } catch {
      /* 届かなかった。下でやり直す */
    }
    if (i >= RETRY_MS.length) return { ok: false, why: "closed" };
    await new Promise((ok) => setTimeout(ok, RETRY_MS[i]));
  }
}

/** 本物の口 */
export function realApi(token: Token): GameApi {
  return {
    async me() {
      try {
        const r = await call<Me | { why: Why }>("/me", { method: "GET" }, token);
        if (r.status === 401) return { ok: false, why: "signin" };
        if (r.status === 200 && r.body && "coins" in r.body) return { ok: true, me: r.body };
        if (r.body && "why" in r.body) return { ok: false, why: r.body.why };
        return { ok: false, why: "closed" };
      } catch {
        return { ok: false, why: "closed" };
      }
    },
    async island() {
      try {
        const r = await call<IslandState>("/island", { method: "GET" }, null);
        return r.status === 200 && r.body ? r.body : null;
      } catch {
        return null;
      }
    },
    async market() {
      try {
        const r = await call<MarketBoard>("/market", { method: "GET" }, token);
        return r.status === 200 && r.body ? r.body : null;
      } catch {
        return null;
      }
    },
    act: (body) => send("/act", body, token),
    trade: (body) => send("/market", body, token),
    async character() {
      try {
        const t = await token();
        if (!t) return undefined;
        const r = await getMyWardrobe(t);
        return r.character?.id ?? null;
      } catch {
        return undefined;
      }
    },
  };
}
