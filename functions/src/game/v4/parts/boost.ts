/**
 * **時間短縮の部品**（ジュエル・広告。`docs/island-game-v4.md` V-D06-6・V-C01-6・V-B08-9・
 * V-D03-8・V-X07-2、いまの G-50〜G-57。読み方は移行の文書の表8-6）。中身は `boost.ts`。
 *
 * | 操作 | 本文 | すること |
 * | --- | --- | --- |
 * | `boost.jewel` | `{target: "trip", slot}`・`{target: "edit"}` | |
 * | | | 対象の残りを、ジュエルでいますぐ終える |
 * | `boost.ticket` | `{}` | 広告（見本）の券を出す（1日 K-65 の `adPerDay` 回まで） |
 * | `boost.ad` | 対象と `ticket` | 見終わった券で、対象を K-65 の `adMin` 分進める |
 * | `trial.jewels` | `{}` | 試しの書類だけ: 試しの台帳にジュエルを付ける（本番の台帳に書かない） |
 *
 * - **送るのは対象と券だけ。** 縮める量（K-65）・使うジュエルの数（残りから）・今日の回数（書類）・
 *   ジュエルの残り（台帳）は、サーバーが決める（端末は名乗れない）
 * - 対象は旅1つと編集の1本だけ。クールダウン（採集ポイント・空席・撮影の機会・ペット）とスタミナを
 *   名指す本文は形で断る（1日の枠も使わず何も書かない。G-95）。どの操作も `stamina` を書かないので、
 *   スタミナを動かせば受け口が断る（V-D06-6・V-D03-8）。行動を出さない（経験値・デイリー・導入クエストに
 *   数えない）。始めた1回の中の段の呼び出しでもない（`inPlay` を書かない）
 * - ジュエルの台帳は、人ごとの書類と同じ取引で読み（`reads`）、同じ取引で書く（`puts`）。道は
 *   `serve.ts` の `sidePath`（本番はいまの台帳を引き継ぐ。試しは試しの書類の下）
 *
 * 画面に返す欄 `boost`（`boost.ts` の `boostView`。台帳は取引のあとで読む `look`）。
 */

import {
  AD_WAIT_MS4,
  JEWEL_DAYS4,
  JEWEL_READ,
  TICKET4,
  adMs4,
  adsUsed4,
  aimOf,
  boostView,
  jewelCost4,
  jewelRead,
  lanesAt,
  lotPuts,
  lotsOf,
  newTicket4,
  restOf,
  shorten,
  ticketOf4,
  trialJewels4,
  type BoostAim,
} from "../boost";
import {day4, dayEnd4} from "../day";
import {defineOp, type Part4} from "../engine";
import {K} from "../k.gen";
import {lotDoc, spend} from "../../ledger";

const jewelOp = defineOp<BoostAim>({
  type: "boost.jewel",
  parse: (b) => aimOf(b),
  reads: (_b, c) => [jewelRead(c.now)],
  run(s, aim, c) {
    const rest = restOf(s, aim, c.now);
    if (typeof rest !== "number") return {ok: false, why: rest.why};
    /* **負い目のあるあいだは使えない**（いまの G-54） */
    if ((Number(s.jewelDebt) || 0) > 0) return {ok: false, why: "jewels"};
    const rows = c.side?.[JEWEL_READ] ?? [];
    const cost = jewelCost4(rest);
    const used = spend(lotsOf(rows), cost, c.now);
    if (!used) return {ok: false, why: "jewels"};
    const ms = shorten(s, aim, rest, lanesAt(c), c.now);
    return {ok: true, puts: lotPuts(rows, used),
      got: {boost: {...aim, by: "jewel", jewels: cost, ms}}};
  },
});

const ticketOp = defineOp<Record<string, never>>({
  type: "boost.ticket",
  parse: () => ({}),
  run(s, _b, c) {
    if (!c.ads) return {ok: false, why: "ad-off"};
    if (adsUsed4(s, c.now) >= K["K-65"].adPerDay) {
      return {ok: false, why: "ad-limit"};
    }
    const t = newTicket4(c.seed, c.now);
    s.adTicket = t;
    return {ok: true, got: {ad: {ticket: t.id, waitMs: AD_WAIT_MS4}}};
  },
});

const adOp = defineOp<{aim: BoostAim; ticket: string}>({
  type: "boost.ad",
  parse: (b) => {
    const aim = aimOf(b);
    return aim && typeof b.ticket === "string" && TICKET4.test(b.ticket) ?
      {aim, ticket: b.ticket} : null;
  },
  run(s, b, c) {
    if (!c.ads) return {ok: false, why: "ad-off"};
    const used = adsUsed4(s, c.now);
    if (used >= K["K-65"].adPerDay) return {ok: false, why: "ad-limit"};
    /* **口が出した券を1回だけ**（いまの G-56）。違う券・切れた券は使えない */
    const t = ticketOf4(s);
    if (!t || t.id !== b.ticket || t.exp <= c.now) {
      return {ok: false, why: "ticket"};
    }
    /* **出してすぐの券では進まない**（いまの `SKIP.adMinMs`）。断ると写しを捨てるので、券は
       残る（見終わってから同じ券で送り直せる） */
    if (c.now - t.at < AD_WAIT_MS4) return {ok: false, why: "not-done"};
    const rest = restOf(s, b.aim, c.now);
    if (typeof rest !== "number") return {ok: false, why: rest.why};
    s.adTicket = null;
    s.ads = {day: day4(c.now), used: used + 1};
    const ms = shorten(s, b.aim, adMs4(), lanesAt(c), c.now);
    return {ok: true, got: {boost: {...b.aim, by: "ad", ms},
      ads: {left: K["K-65"].adPerDay - used - 1}}};
  },
});

const trialJewelsOp = defineOp<Record<string, never>>({
  type: "trial.jewels",
  trialOnly: true,
  parse: () => ({}),
  run(s, _b, c) {
    const n = trialJewels4();
    const debt = Number(s.jewelDebt) || 0;
    const lot = lotDoc({id: `test_${c.op}`, n, source: "test", ref: c.op,
      now: c.now, days: JEWEL_DAYS4}, debt);
    if (debt > 0) s.jewelDebt = lot.debt;
    return {ok: true, got: {jewels: n},
      puts: [{col: "jewels", id: `test_${c.op}`, data: lot.doc}]};
  },
});

/** 時間短縮の部品 */
export const boostPart: Part4 = {
  name: "boost",
  ops: [jewelOp, ticketOp, adOp, trialJewelsOp],
  look: (c) => [jewelRead(c.now)],
  view: (s, c) => boostView(s, c),
  /*
   * 広告の残りの回数は、日の切れ目で戻る。短縮に要るジュエルの数は刻々と下がるが、押したときに口が数え直す
   * ので、そのためには読み直さない
   */
  next: (_s, c) => dayEnd4(c.now),
};
