/**
 * **「そのチャンネルは、本当にその人のものか」を YouTube に訊いて確かめる。**
 *
 * ## なぜ要るか
 *
 * `POST /me` は長いあいだ、**画面が送ってきた `channelId` をそのまま
 * `islandUsers/{uid}.channelId` に書いていた。** 画面は
 * `youtube/v3/channels?mine=true` を自分で叩いて取っていたが、
 * **サーバーは一度もそれを確かめていなかった。**
 *
 * チャンネルIDは公開の値なので、島にログインできる人なら誰でも
 * 他人のIDを名乗れる。そして `islandUsers.channelId` を鍵にして読む口は
 * 6か所ある:
 *
 * - `cards.ts` の `GET /cards/mine` … その人のカードが全部返る
 *   （どの日に投げたか・絵・名乗り）
 * - `stampLine.ts` の `POST /stampline/mine` …
 *   **`islandStampLine.lines` を上書きできる**（2026-10-14 に口ごと閉じた。#860）。
 *   `island-db.md` 3.1 が「戻らない。人の字」と書いている正本
 * - `islandApi.ts` の `listResidents()` …
 *   島の名札に、その人のキャラクターの絵が出る
 *
 * **3つとも「送られてきた値を信じず `islandUsers` から引き直す」**という
 * 正しい形で書いてあった。引き直した先が、その人が前に自分で名乗った値
 * だったので、関所が1段ぶん空回りしていた。
 *
 * ## どう直したか — `byOwner` と同じ形
 *
 * `islandApi.ts` の `byOwner` は「`/me` の admin ではなく、ここでもう一度
 * 見る」と書いて、実際に `ownerUid()` をもう一度通している。ここも同じ:
 * **画面には合言葉（Google の OAuth アクセストークン）だけ送らせて、
 * `channels?mine=true` は、この箱が自分で引く。**
 *
 * `mine=true` は**トークンの持ち主のチャンネルしか返さない。**
 * だからチャンネルIDを body で受け取る必要がそもそも無くなる。
 * 入口から「名乗る」という言葉が消えるのがこの直しの要点で、
 * 「名乗った値を検算する」ではない（検算だと、検算を1か所忘れた日に戻る）。
 *
 * ## 合言葉の発行先も見る（#1469）
 *
 * `mine=true` が言えるのは「この合言葉の持ち主のチャンネル」まで。
 * **合言葉が島のために出たものか**は言わない。よそのアプリに渡した合言葉を
 * 島の `/me` に持ってくれば、そのアプリの持ち主として結べてしまう。
 * だから先に `tokeninfo` で発行先（`aud`/`azp`）を見て、
 * 島のクライアント（`ISLAND_CLIENT`）でなければ YouTube を叩かずに断る。
 *
 * ## 取れなかったときは、書かない。**理由は捨てない**
 *
 * トークンが腐っていても、YouTube が落ちていても、呼ぶ側は
 * `channelId` に1バイトも書かない——**消しもしない。**
 * すでに結んである人は、そのまま結んだままになる（`merge` で書くので）。
 *
 * 前は理由を区別せず `null` ひとつで返していた。「区別しても呼ぶ側の
 * することが変わらない」と書いてあったが、**変わるのは画面のほうだった。**
 * 同意画面で YouTube のチェックを外した人も、YouTube が混んでいただけの人も
 * 同じ「チャンネルが見つからなかった」1枚になり、ボタンは同じ要求を
 * 出し直すだけで、抜け出す道が無かった（#1469。30日で1回、403）。
 * いまは理由を5つに分けて返す（`LinkWhy`）。**書く条件は今までのまま**
 * ——`ok` のときだけ、確かめの取れた値だけ（`linkWrites`）。
 */

import {logger} from "firebase-functions";
import {clean} from "./streamEvents";

/** Google の OAuth アクセストークンの長さ。これを超える字は受け取らない。 */
export const MAX_YT_TOKEN = 4096;

/** YouTube を待つ時間。ログインの途中なので、長く待たない。 */
export const TIMEOUT_MS = 6000;

/** 訊きに行く先。**`mine=true` 以外を付けない**（他人を引ける形にしない）。 */
export const MINE_URL =
  "https://www.googleapis.com/youtube/v3/channels" +
  "?part=snippet&mine=true&maxResults=1";

/**
 * 合言葉の発行先を訊く先。**合言葉は body で送る**（URL に載せると、
 * 途中の記録に残る）。
 */
export const TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo";

/**
 * 島のログインの OAuth クライアント。Firebase の Google ログインが
 * 同意画面に渡しているもの（`createAuthUri` の `client_id` と同じ値）。
 * **秘密ではない**——同意画面の URL に毎回載っている。
 */
export const ISLAND_CLIENT =
  "291182823114-la329bcr0mnrbfnrs9era7rg586rkgj7.apps.googleusercontent.com";

/** チャンネルを読める許可。島が求めるのは1つ目だけ。 */
const YT_SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/youtube.force-ssl",
];

/** ハンドルの長さ。`@` を足して31（`islandApi.ts` の `MAX_HANDLE_LEN`）。 */
const MAX_HANDLE = 31;

/** 島に出す名前の長さ（`islandApi.ts` の `MAX_NAME_LEN`）。 */
const MAX_NAME = 20;

/** 確かめの取れたチャンネル1つぶん。 */
export type OwnedChannel = {
  /** YouTube のチャンネルID。**YouTube がトークンから返したもの** */
  channelId: string;
  /** `@…`。無ければ空 */
  handle: string;
  /** チャンネル名。無ければ空 */
  title: string;
  /** アイコンの URL。無ければ空 */
  thumbnail: string;
};

/**
 * 結べなかった理由。**画面がこれを見て、次に押すものを決める。**
 *
 * | why | いつ | 画面ですること |
 * | --- | --- | --- |
 * | `scope` | 同意画面で YouTube のチェックが入っていない | 同意をやり直す |
 * | `quota` | YouTube の割り当て・混み | 少し待って送り直す |
 * | `no-channel` | そのアカウントにチャンネルが無い | アカウントを選び直す |
 * | `bad-token` | 合言葉が腐っている・島のために出たものでない | 入りなおす |
 * | `down` | それ以外（落ちた・時間切れ・読めない答え） | 少し待って送り直す |
 */
export type LinkWhy = "scope" | "quota" | "no-channel" | "bad-token" | "down";

/** 訊いた結果。**理由を捨てない。** */
export type Owned =
  | {ok: true; channel: OwnedChannel}
  | {ok: false; why: LinkWhy};

/**
 * `customUrl` を `@…` の形にそろえる。
 * @param {unknown} v YouTube が返した `customUrl`
 * @return {string} `@…`。無ければ空
 */
const handleOf = (v: unknown): string => {
  const s = clean(v, MAX_HANDLE).replace(/^[/@]+/, "");
  return s ? `@${s}`.slice(0, MAX_HANDLE) : "";
};

/** 差し替えられるようにしてある（確かめのときだけ渡す）。 */
export type Fetcher = (
  url: string,
  init: {
    method?: string;
    headers: Record<string, string>;
    body?: string;
    signal: AbortSignal;
  },
) => Promise<{ok: boolean; status: number; json: () => Promise<unknown>}>;

/** 同意の画面で YouTube のチェックが外れていたときの理由。 */
const SCOPE_REASONS = new Set([
  "insufficientPermissions",
  "ACCESS_TOKEN_SCOPE_INSUFFICIENT",
]);

/** 割り当て・混みの理由。 */
const QUOTA_REASONS = new Set([
  "quotaExceeded",
  "rateLimitExceeded",
  "userRateLimitExceeded",
  "dailyLimitExceeded",
  "RATE_LIMIT_EXCEEDED",
]);

/**
 * Google の失敗の答えから、理由の英字を全部拾う。
 * `error.errors[].reason`（YouTube の古い形）と
 * `error.details[].reason`（`ErrorInfo`）の両方を見る。
 * @param {unknown} body 失敗の答えの本文
 * @return {string[]} 理由。**英字の形のものだけ**（ほかの字はログに出さない）
 */
export function reasonsOf(body: unknown): string[] {
  const e = (body as {error?: unknown})?.error;
  if (!e || typeof e !== "object") return [];
  const out: string[] = [];
  const take = (v: unknown) => {
    if (typeof v === "string" && /^[A-Za-z_]{1,64}$/.test(v)) out.push(v);
  };
  const lists = [
    (e as {errors?: unknown}).errors,
    (e as {details?: unknown}).details,
  ];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const it of list) take((it as {reason?: unknown})?.reason);
  }
  return out;
}

/**
 * YouTube の失敗の答えを、理由1つに決める。
 * @param {number} status 状態番号
 * @param {string[]} reasons `reasonsOf` が拾った理由
 * @return {LinkWhy} 理由
 */
export function whyOf(status: number, reasons: string[]): LinkWhy {
  if (status === 401) return "bad-token";
  if (reasons.some((r) => SCOPE_REASONS.has(r))) return "scope";
  if (reasons.some((r) => QUOTA_REASONS.has(r))) return "quota";
  if (status === 429) return "quota";
  return "down";
}

/**
 * 理由と一緒に断る。**ログに出すのは状態番号と理由の英字だけ**
 * （合言葉・チャンネルID・Google の文面は1文字も出さない。
 * このリポジトリは公開で、Actions のログも誰でも読める）。
 * @param {LinkWhy} why 理由
 * @param {string} step どこで（`tokeninfo` / `youtube`）
 * @param {number | string} status 状態番号。叩けなかったら `-`
 * @param {string} reason 理由の英字
 * @return {Owned} 断りの答え
 */
const no = (
  why: LinkWhy,
  step: string,
  status: number | string,
  reason: string,
): Owned => {
  logger.warn("youtube mine failed", why, step, String(status), reason);
  return {ok: false, why};
};

/**
 * 答えの本文を読む。読めなければ `null`。
 * @param {object} res 答え（`json()` を持つもの）
 * @return {Promise<unknown>} 本文
 */
const bodyOf = async (res: {json: () => Promise<unknown>}) => {
  try {
    return await res.json();
  } catch {
    return null;
  }
};

/**
 * アクセストークンの持ち主のチャンネルを、YouTube に訊く。
 *
 * **ここが、この島で `islandUsers.channelId` に値が入る唯一の道。**
 * ほかに道を作らない——1本なら、ここを直せば全部直る。
 * @param {unknown} accessToken 画面から来た Google の OAuth アクセストークン
 * @param {Fetcher} [doFetch] 差し替え用。既定は global の `fetch`
 * @param {number} [waitMs] 待つ上限。既定は `TIMEOUT_MS`
 * @return {Promise<Owned>} 確かめの取れたチャンネル。取れなければ理由
 */
export async function ownedChannel(
  accessToken: unknown,
  doFetch?: Fetcher,
  waitMs: number = TIMEOUT_MS,
): Promise<Owned> {
  const token = clean(accessToken, MAX_YT_TOKEN);
  /* **空なら、叩きに行かない。** 呼ぶ側（`POST /me`）は合言葉が送られて
     きた回しか呼ばないが、空の字で来たら叩く意味が無い。
     ここが毎回 YouTube へ往復すると、割り当てを削ることになる。 */
  if (!token) return no("bad-token", "input", "-", "empty");
  /* 改行や空白が混ざった字をそのまま `Authorization` に入れると、
     ヘッダが壊れて何が起きるか読めない。**形で落とす。** */
  if (!/^[A-Za-z0-9._~+/=-]+$/.test(token)) {
    return no("bad-token", "input", "-", "shape");
  }

  const go = doFetch ?? (fetch as unknown as Fetcher);
  const ctl = new AbortController();
  const stop = setTimeout(() => ctl.abort(), waitMs);
  let step = "tokeninfo";
  try {
    /* ---- 1. 合言葉は、島のために出たものか ---- */
    const info = await go(TOKENINFO_URL, {
      method: "POST",
      headers: {"content-type": "application/x-www-form-urlencoded"},
      body: `access_token=${encodeURIComponent(token)}`,
      signal: ctl.signal,
    });
    const ib = (await bodyOf(info)) as {
      aud?: unknown;
      azp?: unknown;
      scope?: unknown;
      error?: unknown;
    } | null;
    if (!info.ok) {
      /* 400 `invalid_token` は「腐っている・嘘」。5xx は向こうが落ちた。
         **落ちたのを「腐っている」と言わない**（入りなおしても直らない）。 */
      const bad = info.status === 400 || info.status === 401;
      const why: LinkWhy = bad ? "bad-token" :
        info.status === 429 ? "quota" : "down";
      const e = typeof ib?.error === "string" &&
        /^[A-Za-z_]{1,64}$/.test(ib.error) ? ib.error : "none";
      return no(why, step, info.status, e);
    }
    if (!ib || typeof ib !== "object") {
      return no("down", step, info.status, "body");
    }
    if (ib?.aud !== ISLAND_CLIENT && ib?.azp !== ISLAND_CLIENT) {
      return no("bad-token", step, info.status, "audience");
    }
    /* 許可の一覧が読めたときだけ、ここで分かる。**読めなければ YouTube に
       任せる**（あちらも同じことを 403 で言う）。 */
    if (typeof ib?.scope === "string") {
      const have = ib.scope.split(/\s+/);
      if (!YT_SCOPES.some((s) => have.includes(s))) {
        return no("scope", step, info.status, "scope");
      }
    }

    /* ---- 2. その合言葉の持ち主のチャンネル ---- */
    step = "youtube";
    const res = await go(MINE_URL, {
      headers: {authorization: `Bearer ${token}`},
      signal: ctl.signal,
    });
    if (!res.ok) {
      const rs = reasonsOf(await bodyOf(res));
      return no(whyOf(res.status, rs), step, res.status, rs[0] ?? "none");
    }
    const j = (await bodyOf(res)) as {
      items?: {
        id?: unknown;
        snippet?: {
          customUrl?: unknown;
          title?: unknown;
          thumbnails?: {default?: {url?: unknown}; medium?: {url?: unknown}};
        };
      }[];
    } | null;
    if (!j || typeof j !== "object") {
      return no("down", step, res.status, "body");
    }
    /* **チャンネルの無いアカウントは、`items` が空か、欄ごと無い。**
       これだけが「本当に無い」。 */
    if (!Array.isArray(j.items) || j.items.length === 0) {
      return no("no-channel", step, res.status, "noItems");
    }
    const it = j.items[0];
    const channelId = clean(it?.id, 64);
    /* YouTube のチャンネルは必ず `UC` で始まる24文字。**形で確かめる。**
       ここを緩めると、形の崩れた答えが「確かめの取れたチャンネル」として
       通る。崩れた答えは「無い」ではないので `down`。 */
    if (!/^UC[A-Za-z0-9_-]{22}$/.test(channelId)) {
      return no("down", step, res.status, "badId");
    }
    const sn = it?.snippet ?? {};
    /* **うまくいった回も数える。** 失敗だけ数えると、失敗が1回のとき
       それが100回中の1回か、1回中の1回かが分からない。 */
    logger.info("youtube mine ok");
    return {
      ok: true,
      channel: {
        channelId,
        handle: handleOf(sn.customUrl),
        title: clean(sn.title, 64),
        thumbnail: clean(
          sn.thumbnails?.medium?.url ?? sn.thumbnails?.default?.url,
          300,
        ),
      },
    };
  } catch (e) {
    /* 落ちてもログインは通す。**結んでいない状態になるだけで、
       いま結んである値は消えない**（呼ぶ側が `ok` のときしか書かない）。
       出すのは「時間切れか、通信か」だけ（`String(e)` は出さない）。 */
    const late = ctl.signal.aborted ||
      (e as {name?: unknown})?.name === "AbortError";
    return no("down", step, "-", late ? "timeout" : "network");
  } finally {
    clearTimeout(stop);
  }
}

/**
 * `POST /me` が `islandUsers/{uid}` に足す、チャンネルの欄。
 *
 * **確かめが取れた回だけ、取れた値だけ。** 取れなかった回は空の
 * `{}` を返す——`channelId` も顔も、**消しもしないし、空でも上書きしない**
 * （呼ぶ側は `merge` で書くので、前に結んだ値がそのまま残る）。
 * @param {?Owned} got `ownedChannel` の答え。訊かなかった回は null
 * @return {object} 足す欄（`channelId`・`photo`）
 */
export function linkWrites(
  got: Owned | null,
): {channelId?: string; photo?: string} {
  if (!got || !got.ok) return {};
  const w: {channelId: string; photo?: string} = {
    channelId: got.channel.channelId,
  };
  /* 顔も、確かめの取れたチャンネルのもの。**`body.thumbnail` は見ない。**
     ここだけ言い値のままにすると、他人の顔で島に立てる。 */
  if (got.channel.thumbnail) w.photo = got.channel.thumbnail;
  return w;
}

/** 島に出す名前を読むのに要る、`islandUsers/{uid}` の欄。 */
export type NamedDoc = {handle?: unknown; name?: unknown; channelId?: unknown};

/**
 * 保存してある `islandUsers/{uid}` から、**島に出す名前**を読む。
 * **ハンドル > チャンネル名。** 無ければ空（呼ぶ側が「名無しさん」などに落とす）。
 *
 * **Google アカウントの表示名は、候補に無い**（決定の記録 0030）。
 * 表示名は本名のことが多いのに、本人は「島の名前」のつもりでそこに書いていない。
 *
 * **チャンネルを結んでいない書類の `name` は読まない。** `name` に YouTube の
 * 名前が入るのはチャンネルが結べた回だけ（`nameWrite`）なので、チャンネルの
 * 無い書類に `name` が在れば、それは 2026-11-29 より前に Google の表示名を
 * 焼いた残り。消すのは運営が見てから（`python/admin/users_google_name.py`）で、
 * それまでのあいだも、ここで読まなければ島のどこにも出ない。
 * @param {NamedDoc} saved 保存してある書類
 * @return {string} 島に出す名前。無ければ空
 */
export function islandName(saved: NamedDoc): string {
  const handle = clean(saved.handle, MAX_HANDLE);
  if (handle) return handle;
  if (!clean(saved.channelId, 64)) return "";
  return clean(saved.name, MAX_NAME);
}

/**
 * `POST /me` が `islandUsers/{uid}.name` に書く名前。
 * **ハンドル > チャンネル名 > 前に書いた島の名前。** 無ければ空（空なら書かない）。
 *
 * 候補は全部 YouTube から来たもの。Google の表示名はここに渡す道ごと無い
 * （合言葉は `idToken.ts` で uid だけにして捨てている）。
 * **送られてこなかったものでは上書きしない。** ここは空の body でも
 * 叩かれる口（`loadMe`）なので、空の回は前の島の名前をそのまま返す。
 * @param {string} handle いま分かったハンドル（無ければ空）
 * @param {?OwnedChannel} owned 確かめの取れたチャンネル。訊かなかった回は null
 * @param {NamedDoc} was 前の書類
 * @return {string} 書く名前。無ければ空
 */
export function nameWrite(
  handle: string,
  owned: OwnedChannel | null,
  was: NamedDoc,
): string {
  return clean(handle, MAX_HANDLE) ||
    clean(owned?.title, MAX_NAME) ||
    islandName(was);
}

/**
 * 画面に返す、結んだ結果。**理由の英字だけ**（中の状態番号は返さない）。
 * @param {?Owned} got `ownedChannel` の答え。訊かなかった回は null
 * @return {object|undefined} `{ok}` か `{ok, why}`。訊かなかった回は返さない
 */
export function linkAnswer(
  got: Owned | null,
): {ok: true} | {ok: false; why: LinkWhy} | undefined {
  if (!got) return undefined;
  return got.ok ? {ok: true} : {ok: false, why: got.why};
}
