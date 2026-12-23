/**
 * **返事が電波で消えた操作の控え。**（V-X08-2。同じ操作を二重に送らない）
 *
 * 操作はサーバーに届いて済んだのに、返事だけが電波で消えることがある。前は「島に届きませんでした。もう一度押して」と言い切り、
 * 押し直しを新しい操作として送っていたので、買い物が2回になった（3周目の点検 2026-12-23）。
 *
 * - 届いたか分からない操作は、番号を中身ごと控える。同じ中身の押し直しは、同じ番号で送る（サーバーは1回しか数えない。G-92）
 * - くらしを読むたびに、控えた番号が済んだかを聞く（`GET /me?ops=…` → `landed`）。済んでいれば、ふつうに成功したときの返事を
 *   出す。済んでいなければ「届いていませんでした」を1度だけ言う。遅れて届くことがあるので、番号は少しのあいだ控え続ける
 * - 済んでいたと分かった直後の押し直しは、まだ知らせを読んでいない人の「もう一度」なので、同じ番号のまま送る
 * - 受け取り（旅の荷物・できた料理・食事と撮影の結果・市場の代金）は、返事が消えても中身を見せる。押した人が待っているうちに
 *   つながりを確かめ、済んでいれば控えの結果を、届いていなければ同じ番号の1回で受け取る（`seeks4`。送るのは `api4.ts`）
 * - 自分で送り直す操作（コンロの始めと合図・休む・物語）は控えない。コンロの返事は時刻つきで、あとから古い答えを映すと
 *   鍋の時計がずれる。できた料理の受け取り（`cook.end`）だけは時計を持たないので控える
 * - 控えは人ごと。同じページで別の人がログインし直しても、前の人の番号を送らない
 *
 * 画面とサーバーを知らない純粋な部品（自己テスト `gamev4_net_selftest.mjs` の lost）
 */

/** 自分で送り直す操作の頭（`useStoves4.ts`・`rest4.ts`・`story/again4.ts`） */
const OWN = /^(?:cook\.(?!end$)|rest\.|story\.)/;
/** 押した人が、返事を待たずに次へ進む操作（問いの答え・シャッター・着せ替え）。待たせると、次の1回が押せない */
const QUICK = /^(?:wear\.|trial\.|gourmet\.answer$|photo\.shoot$)/;
/**
 * 返事が消えたとき、その場で済んだかを確かめるか。
 * @param type 操作の名前
 * @return 確かめるなら真
 */
export const seeks4 = (type: string): boolean => !OWN.test(type) && !QUICK.test(type);
/** 済んでいないと分かったあとも、番号を控えておく長さ（ミリ秒。途中で止まっていた要求が、あとから届くことがある） */
export const LOST_KEEP_MS = 120_000;
/** 済んでいたと分かったあとも、押し直しを同じ操作とみなす長さ（ミリ秒。知らせを読み終わるまで） */
export const LANDED_HOLD_MS = 2_500;
/** 1回に聞く番号の数（`functions/src/game/v4/http4.ts` の `ASK_MAX4`） */
const ASK_MAX = 8;

type Sent = { type: string } & Record<string, unknown>;
type Lost = { op: string; body: Sent; at: number; told: boolean; /** 済んでいたと分かった時刻 */ done?: number };
/** 控えた操作の、分かったこと。`got` があれば済んでいた */
export type Settled4<B extends Sent = Sent> = { body: B; got: Record<string, unknown> | null };

export type Lost4 = {
  /** 送る番号（控えがあれば同じ番号） */
  op: (who: string, body: Sent, fresh: () => string, now: number) => string;
  /** 送った結果。`down` なら控える。答えが来たら控えを消す */
  sent: (who: string, body: Sent, op: string, down: boolean, now: number) => void;
  /** くらしを読むときに聞く番号 */
  ask: (who: string) => string[];
  /** 聞いた答え。`landed` の無い口（前の版）には、何も言わない */
  heard: (who: string, asked: readonly string[], landed: Record<string, Record<string, unknown>> | undefined, now: number) => Settled4[];
};

export function makeLost4(): Lost4 {
  const all = new Map<string, Lost>();
  const keyOf = (who: string, body: Sent) => `${who} ${JSON.stringify(body)}`;
  const mine = (who: string) => [...all].filter(([k]) => k.startsWith(`${who} `));
  return {
    op: (who, body, fresh, now) => {
      const x = all.get(keyOf(who, body));
      return x && (x.done === undefined || now - x.done < LANDED_HOLD_MS) ? x.op : fresh();
    },
    sent: (who, body, op, down, now) => {
      if (OWN.test(body.type)) return;
      if (down) all.set(keyOf(who, body), { op, body, at: now, told: false });
      else all.delete(keyOf(who, body));
    },
    ask: (who) => mine(who).filter(([, x]) => x.done === undefined).slice(-ASK_MAX).map(([, x]) => x.op),
    heard: (who, asked, landed, now) => {
      const out: Settled4[] = [];
      for (const [k, x] of mine(who)) {
        if (!asked.includes(x.op) || x.done !== undefined) continue;
        const got = landed?.[x.op];
        if (got) {
          x.done = now;
          out.push({ body: x.body, got });
        } else if (landed && !x.told) {
          x.told = true;
          out.push({ body: x.body, got: null });
        }
        if (!got && now - x.at > LOST_KEEP_MS) all.delete(k);
      }
      return out;
    },
  };
}
