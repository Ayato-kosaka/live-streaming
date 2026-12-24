/**
 * **島を歩く画面が、いまの版の島と Ver.4 の島のどちらを描くか。**（#1713・#1810 の A-2）
 *
 * 決めるのは切り替えの目印（`gameConfig/switch`）1つで、画面はその答えを口から受け取るだけ（V-X07-5）。
 * デプロイ無しで、目印を Ver.4 にすると全員の島が Ver.4 に替わり、戻すと戻る。
 *
 * | 人 | 何で知るか | 目印が無い・`v3` | `v4` |
 * | --- | --- | --- | --- |
 * | ログインしている | Ver.4 の口（`GET /game/v4/me`）の答え | 運営とテスターは答える（Ver.4）・ほかの人は `closed`（いまの版） | 答える（Ver.4） |
 * | ログインしていない | 誰でも読む島の開き（`GET /game/island`）の `v4` | 付かない（いまの版） | `v4: true`（Ver.4） |
 *
 * - **答えが分からないあいだ**（ログインの途中・口に届かない・保守中・合言葉が切れた）は、**表紙の止まった1枚に焼いてある島**
 *   （`COVER_LAYER`。Ver.4）。いまの版を描くのは、口が「まだ替わっていない」（`closed`・`v4` の無い島の開き）と言い切ったときだけ。
 *   2026-12-19 に全員が Ver.4 に替わったあとも、分からないときの既定がいまの版のままで、電波の谷で降りた人・口に届かない初めての
 *   人に前の島が出た（遊んでいる途中で入れ替わることもあった）
 * - 前に決めたことが無い端末（`HINT_KEY` が無い）で答えを待つあいだは、ログインしている人もしていない人も、どちらも描かずに
 *   表紙のまま待つ（`waitOf`。2つの島を続けて作らない。記録 #410）。印は、待つかどうかだけに使う
 * - 見本の口（`?gamemock=`。手元の配りだけ）は、いつもいまの版
 * - **目印を長く `v3` に戻すときは、表紙も戻す**: `COVER_LAYER` と `../islands/cover.ts` をいまの版にして、最初の1枚を焼き直す
 *   （`node tools/sprites/gameposter.mjs`）。目印だけ戻すと、表紙の1枚が Ver.4・描いた島がいまの版になり、島がまるごと入れ替わる
 *
 * 画面とサーバーを知らない純粋な関数（`layerOf`）と、端末に残す印の読み書きだけを置く。確かめは
 * `site/selftest/gamev4_island_selftest.mjs`。
 */

import { syncClock4 } from "./clock4";

/** どちらの島を描くか */
export type Layer = "v3" | "v4";

/** 表紙の止まった1枚（`../islands/cover.ts`）に焼いてある島。答えが分からないときに描くのも、この島 */
export const COVER_LAYER: Layer = "v4";

/** 決めるのに使うもの */
export type GateIn = {
  /** 見本の口（`?gamemock=`）で開いた（いまの版の確かめ） */
  mock?: boolean;
  /** ログインしているか（まだ分からなければ undefined） */
  signedIn: boolean | undefined;
  /** Ver.4 の口の答え（`"ok"` か断られた理由。まだ聞いていなければ null。ログインしている人だけ） */
  probe: string | null;
  /** 誰でも読む島の開きの `v4`（まだ読んでいなければ null。ログインしていない人だけ） */
  open: boolean | null;
  /** 島の開きを読みにいって、届かなかった（ログインしていない人だけ。待ちを終わらせる） */
  openMiss?: boolean;
  /** この端末で前に決めた方（無ければ null） */
  hint: Layer | null;
};

/**
 * Ver.4 の口の答えのうち、目印を言い当てているもの。`ok` は Ver.4 で遊べる、`closed` は目印が立つ前で
 * テスターではない。保守中（`maintenance`）・届かない（`down`）・1日の枠（`limit`）・合言葉が取れない（`signin`。ログイン
 * している人にしか聞かないので、電波の谷で起きる）は目印を言い当てないので、いま出している島のまま
 */
const DECIDES: Record<string, Layer> = { ok: "v4", closed: "v3" };

/**
 * どちらの島を描くか（上の表）。
 * @param i 決めるのに使うもの
 * @return 描く島
 */
export function layerOf(i: GateIn): Layer {
  if (i.mock) return "v3";
  const known = knownOf(i);
  if (known) return known;
  return guessOf();
}

/**
 * 答えが分からないときの島: 表紙の1枚に焼いてある島（端末の印は見ない）。先読み（`../warm.ts`）も同じものを温める
 * @return 描く島
 */
export function guessOf(): Layer {
  return COVER_LAYER;
}

/**
 * 答えが目印を言い当てていれば、その島（端末に残す印にもする）。分からなければ null。
 * @param i 決めるのに使うもの
 * @return 描く島か null
 */
export function knownOf(i: GateIn): Layer | null {
  if (i.mock) return null;
  if (i.signedIn === true) return i.probe !== null ? (DECIDES[i.probe] ?? null) : null;
  if (i.signedIn === false) return i.open === null ? null : i.open ? "v4" : "v3";
  return null;
}

/**
 * **どちらの島も描かずに、表紙のまま待つか。** この端末で前に決めたことが無く、答えをまだ聞いていないあいだは待つ。
 *
 * - ログインしている（かログインの途中の）人: Ver.4 の口の答え。答えを見ずに描くと、違ったときに2つの島を続けて作る。
 *   答え（`probe4`）は12秒で必ず返るので、待ちは終わる
 * - ログインしていない人: 島の開きの答え。前は待たずにいまの版を描いていたので、全員 Ver.4 に替わった日（2026-12-19）から、
 *   初めて来た人の端末は**いまの版の島を丸ごと作って捨て、Ver.4 の島を作り直していた**（押してから近景まで 11秒 → 28秒・
 *   開いた絵の合計 126MB → 281MB。`gamemem`。記録 #410）。届かなかったら（`openMiss`）待ちは終わる
 *
 * 返った答えが目印を言い当てないとき（届かない・保守中）は待たずに、表紙の1枚と同じ島を描いて聞き直す（`ASK_AGAIN_MS`）
 * @param i 決めるのに使うもの
 * @return 待つなら true
 */
export function waitOf(i: GateIn): boolean {
  if (i.mock || i.hint !== null) return false;
  if (i.signedIn === false) return i.open === null && !i.openMiss;
  return i.probe === null;
}

/** 答えが目印を言い当てなかったときに、聞き直すまでの間（ミリ秒。使い切ったら、画面を開き直すまで聞かない） */
export const ASK_AGAIN_MS: readonly number[] = [2000, 5000, 15_000];

/** 端末に残す印の鍵（決めた方。目印が言い当てられたときだけ書く） */
export const HINT_KEY = "island-game:layer";

/**
 * 端末に残した印を読む。
 * @return 前に決めた方（無ければ null）
 */
export function readHint(): Layer | null {
  try {
    const v = localStorage.getItem(HINT_KEY);
    return v === "v4" || v === "v3" ? v : null;
  } catch {
    return null;
  }
}

/**
 * 決めた方を端末に残す（いまの版に戻ったら消す。テスターではない人の端末には、何も残さない）。
 * @param l 決めた方
 */
export function writeHint(l: Layer): void {
  try {
    if (l === "v4") localStorage.setItem(HINT_KEY, "v4");
    else localStorage.removeItem(HINT_KEY);
  } catch {
    /* 覚えられない端末では、毎回、答えを待ってから描くだけ */
  }
}

/**
 * Ver.4 の口に1回聞く（届かなければ `down`。聞き直すのは呼ぶ側）。答えはそのまま島の最初のくらしになるので、島の時計も
 * ここで合わせる（`clock4.ts`。合わせないと、端末の時計がずれた人は、何か押すまで残り時間がずれて見えた）。
 * テスターではない人は、目印が立つまで `closed`（口は1日の枠を使わず、何も書かない）。
 * @param base 口の頭（`/island-api`）
 * @param token 合言葉
 * @return 答え（`ok` なら Ver.4 のくらし `me` も）
 */
export async function probe4(base: string, token: string | null): Promise<{ why: string; me: unknown }> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  const sent = Date.now();
  try {
    const res = await fetch(`${base}/game/v4/me`, {
      method: "GET",
      signal: ctl.signal,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
    const body = (await res.json().catch(() => null)) as { ok?: boolean; why?: string; me?: { now?: unknown } } | null;
    syncClock4(body?.me?.now, sent, Date.now());
    if (body?.ok === true) return { why: "ok", me: body.me ?? null };
    return { why: typeof body?.why === "string" ? body.why : "down", me: null };
  } catch {
    return { why: "down", me: null };
  } finally {
    clearTimeout(timer);
  }
}
