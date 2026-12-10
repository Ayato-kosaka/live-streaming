import { API_BASE } from "@/lib/api";

/**
 * 支払いの画面から戻ってきたあと、**記録に入ったかをサーバーに聞いて**、出す紙を決める（#1469・決定の記録 0023）。
 *
 * あやとの言葉（#1469）:「単なるアニメーションの終了をもって、決済完了やお届け完了と判定しないでください」。
 * 戻り先の `?done=1` は Stripe が付けた字で、払ったことも記録に入ったことも言っていない。
 * 「届きました」を出してよいのは、`GET /tip/status` が `recorded` と答えたときだけ。
 *
 * React を持たない（`site/selftest/tipback_selftest.mjs` が、偽の口と止まらない時計で回す）。
 */

/** 口の1回の答えを、画面の分かれ道に読んだもの */
export type BackAnswer =
  /** 記録に入った（届いた） */
  | "recorded"
  /** 払い終わっていて、記録の途中（後から確定する支払いの「まだ」） */
  | "processing"
  /** 払われていない（`unpaid`・`failed`・`expired`）。お金は動いていない */
  | "notpaid"
  /** この人の支払いとしては無い（404。でたらめ・よその人の・形違い） */
  | "missing"
  /** 答えが無い・読めない（通信の失敗・時間切れ・503・429・知らない状態）。間をあけて聞き直す */
  | "retry";

/** 出す紙 */
export type BackView = "checking" | "processing" | "recorded" | "notpaid" | "unknown";

/**
 * 聞き直すまでの間（ms）。1回目は戻ってすぐ聞き、決まらなければ 1・2・4・8・15・30秒あけて聞き直す。
 * **足すと約1分**（あやとへの約束「最大1分」）。それでも決まらなければ「確かめられない」の紙に替える。
 */
export const WAITS: readonly number[] = [1000, 2000, 4000, 8000, 15000, 30000];

/** 1回に待つ上限（ms）。細い電波で返事が来ないまま止まるのも「読めなかった」 */
export const ASK_MS = 8000;

/**
 * 口の `state`（`functions/src/tip.ts` の `TipState`）→ 画面の分かれ道。
 * `session` の形は画面で確かめない（外れていても口に聞く。断るのは口で、断られたら 404 → 確かめられない）
 */
const STATE_OF: Record<string, BackAnswer> = {
  recorded: "recorded",
  processing: "processing",
  unpaid: "notpaid",
  failed: "notpaid",
  expired: "notpaid",
};

/**
 * `GET /tip/status` に1回聞く。**送るのは Session の ID とログインの合言葉だけ**（額もメッセージも送らない）。
 * 口が返す `state` のうち知らないものは `retry`（届いたことにも、払われていないことにもしない）。
 */
export async function askTipStatus(
  session: string,
  token: string | null,
  get: typeof fetch = fetch,
  ms: number = ASK_MS,
): Promise<BackAnswer> {
  if (!token) return "retry";
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), ms);
  try {
    const res = await get(`${API_BASE}/tip/status?session=${encodeURIComponent(session)}`, {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: stop.signal,
    });
    if (res.status === 404) return "missing";
    if (!res.ok) return "retry";
    const body: unknown = await res.json().catch(() => null);
    const st = (body as { state?: unknown } | null)?.state;
    return (typeof st === "string" && STATE_OF[st]) || "retry";
  } catch {
    return "retry";
  } finally {
    clearTimeout(t);
  }
}

/** 1回の答えで決まる紙。決まらない（聞き直す）ときは `null` */
export function settled(a: BackAnswer): BackView | null {
  if (a === "recorded") return "recorded";
  if (a === "notpaid") return "notpaid";
  /* 404 は聞き直しても変わらない（よその人の・でたらめの ID）。待たせずに確認ボタンを出す */
  if (a === "missing") return "unknown";
  return null;
}

/**
 * 決まるまで聞き直す。紙が替わるたびに `show` を呼び、最後の紙を返す。
 *
 * - `processing` が来たら「お届けしています」に替えて、聞き直しを続ける
 * - `retry` のあいだは、いまの紙のまま（「確認しています」か「お届けしています」）
 * - `WAITS` を使い切っても決まらなければ「確かめられない」
 * - `alive()` が偽になったら（面を離れた）、それ以上聞かない・紙を替えない
 */
export async function followTip(
  ask: () => Promise<BackAnswer>,
  show: (v: BackView) => void,
  wait: (ms: number) => Promise<void>,
  alive: () => boolean = () => true,
  waits: readonly number[] = WAITS,
): Promise<BackView | null> {
  let now: BackView = "checking";
  for (let i = 0; ; i++) {
    const a = await ask();
    if (!alive()) return null;
    const end = settled(a);
    if (end) {
      show(end);
      return end;
    }
    if (a === "processing" && now !== "processing") {
      now = "processing";
      show(now);
    }
    if (i >= waits.length) {
      show("unknown");
      return "unknown";
    }
    await wait(waits[i]);
    if (!alive()) return null;
  }
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
