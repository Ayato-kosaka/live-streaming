/**
 * **ゲームの中から付箋を1枚送る。**（ショート編集所の「ショートの案」。V-A06-4）
 *
 * 付箋だけが `api4.ts` を通らず、島の付箋の口（`POST /stickies`）を画面から直に呼んでいた。そのため、
 *
 * - 合言葉を取れなかったときも送っていた。口はログインしていない人の付箋として受けるので、名前の無い付箋が貼られ、
 *   その日の特典（編集がぜんぶ終わる）も付かないのに、画面は「付箋を貼ったよ」と言った
 * - 電波・ログイン切れ・口の不調が、全部「少し待って、もう一度」の1つの字になった
 * - ほかの操作と同じ「送っています…」「電波が弱いようです」が出なかった（2026-12-23 の総点検）
 *
 * いまは**合言葉が無ければ1通も送らない**。口が返す断りは `SAID4` に全部書く。口に断りを1つ足して、ここに字を足し忘れると
 * `site/selftest/gamev4_sticky_selftest.mjs` が赤くなる（口の側の字は、口のソースから拾う）。
 */

import { postSticky } from "@/lib/api";
import { askRefusal } from "@/lib/ask";
import { beginSend4 } from "./ui/sending4";

/** 送る中身（宛先のテーマ・書いたこと・アーカイブのリンク） */
export type StickyBody4 = { theme: string; text: string; link?: string };
/** 貼れた（特典が付いたか）・貼れなかった（遊ぶ人に出す1行） */
export type Sticky4 = { ok: true; perk: boolean } | { ok: false; say: string };

/** 合言葉を取れなかった（1通も送っていない） */
const SIGNIN = "ログインが切れました。ログインしなおすと、貼れるよ。";
/** 届かなかった。返事だけが消えたこともあるので「貼れなかった」と言い切らない */
const DOWN = "電波が弱いようです。つながったら、もう一度貼ってね。";
/** 合言葉と答えを待つ上限（ほかの操作と同じ。`api4.ts`） */
const WAIT_MS = 12_000;

/** 画面の側の作りの誤りでしか起きないもの（宛先の綴り・端末の番号・この板には無い欄）。直せるのは開き直すことだけ */
const REOPEN = "うまく貼れなかった。編集所を開き直して、もう一度。";

/**
 * 口（`functions/src/islandApi.ts` の `POST /stickies`）の断り → 遊ぶ人に出す1行。
 * `ask` は、何に当たったかで言い分けるもの（`lib/ask.ts` の `askRefusal`。島の付箋と同じ字）
 */
export const SAID4 = {
  "theme shut": "この話の付箋は、もう締め切りました。",
  "text too short": "もう少しだけ書いてほしいな",
  "bad link": "リンクは http から始まるものだけ貼れるよ",
  secret: "ask",
  contact: "ask",
  "bad theme": REOPEN,
  "bad cid": REOPEN,
  "no token": SIGNIN,
  "not allowed": REOPEN,
  "bad form": REOPEN,
  "bad contact": REOPEN,
  "bad env": REOPEN,
  "private takes text only": REOPEN,
  "private by owner": REOPEN,
  "too many asks today": "今日はたくさん貼ってくれた。また明日おねがい。",
  "too many pictures today": "今日はたくさん貼ってくれた。また明日おねがい。",
  "no picture here": REOPEN,
  "one picture only": REOPEN,
  "bad image": REOPEN,
  "bad size": REOPEN,
  "not an image": REOPEN,
  internal: "いま貼れなかった。少し待って、もう一度。",
} as const satisfies Record<string, string>;

/**
 * 投げられたもの → 遊ぶ人に出す1行。
 * @param e `lib/api.ts` が投げたもの（断りは「400 {"error":"bad link"}」の形。届かなければ形が違う）
 * @return 1行
 */
export function stickySay4(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);
  const m = /^(\d{3}) ([\s\S]*)$/.exec(raw);
  if (!m) return DOWN;
  let code = "";
  try {
    code = String((JSON.parse(m[2]) as { error?: unknown }).error ?? "").replace(/^thumb /, "");
  } catch {
    /* 中身の読めない答え（途中の機械が返した 5xx など） */
  }
  const said = Object.hasOwn(SAID4, code) ? SAID4[code as keyof typeof SAID4] : null;
  return (said === "ask" ? askRefusal(raw) : said) ?? (m[1] === "401" ? SIGNIN : SAID4.internal);
}

/** 待つ上限を付ける（合言葉の取り直しも、電波の谷では返ってこない） */
function within<T>(p: Promise<T>): Promise<T> {
  return new Promise((ok, no) => {
    const timer = setTimeout(() => no(new Error("timeout")), WAIT_MS);
    p.then(ok, no).finally(() => clearTimeout(timer));
  });
}

/**
 * 付箋を1枚送る。**送り直しはしない**（返事だけが消えていると、同じ付箋が2枚並ぶ）。
 * @param token 合言葉の取り方（`useAuth` の `token`）
 * @param body 送る中身
 * @return 貼れたか
 */
export async function sendSticky4(token: () => Promise<string | null>, body: StickyBody4): Promise<Sticky4> {
  const end = beginSend4();
  try {
    const t = await within(token());
    if (!t) return { ok: false, say: SIGNIN };
    const r = await within(postSticky(body, t));
    return { ok: true, perk: r.perk === true };
  } catch (e) {
    return { ok: false, say: stickySay4(e) };
  } finally {
    end();
  }
}
