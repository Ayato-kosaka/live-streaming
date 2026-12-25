"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、市場の欄。**（#1773。`/me/game-v4` だけが使う）
 *
 * 口が返す `market`（`functions/src/game/v4/parts/market.ts` の `marketView4`）を並べ、本物の操作を送る:
 * 売り台から買う（`market.buy`）・持ち物を売りに出す（`market.list`）・取り下げる（`market.cancel`）・
 * 売り上げと売れ残りを受け取る（`market.claim`）。
 *
 * - **相手は選べず、名前も出ない**（G-41・G-42）。売り台は品と値段の段ごとの残りだけで、出した人と出品の id は口が返さない
 * - 値段は段から選ぶだけ（口が返す `prices`）。買うときは「何個・いくらまで」を送り、安いものから口が集める
 * - ボタンの約束と結果をそろえる: 「N つ買う」の額は安い段から足し上げた額で、手持ちを超えるなら押せない
 *   （いまの市場の第5周レビュー bugs 5 と同じ）
 * - 売りに出す欄は「ぜんぶ売れたら受け取れる額」を出す（手数料の割合そのものは書かない。`words.ts` の決まり）
 *
 * 遊ぶ島の画面ではない。運営とテスターが、決まりどおりに売り買いできるかを本物の口で見るための台。
 */

import { useState } from "react";
import { nameOfKey4 } from "./name4";
import type { Res4, View4 } from "./api4";
import { foodName } from "./GatherBench";
import { Stars } from "./ui";
import { Head4 } from "./Help4";
import "./market4.css";

/** 売り台の品1つ */
type Board4 = { key: string; prices: number[]; steps: { step: number; price: number; qty: number }[] };
/** 自分の出品1つ（`market.ts` の `MyListing4`） */
type Mine4 = {
  id: string;
  key: string;
  price: number;
  step: number;
  qty: number;
  left: number;
  sold: number;
  proceeds: number;
  createdAt: number;
  expiresAt: number;
  status: "open" | "done" | "cancelled";
  expired: boolean;
};

/** 市場の欄（`parts/market.ts` の `MarketView4`） */
export type Market4 = {
  board: Board4[];
  mine: Mine4[];
  sell: { key: string; n: number; prices: number[] }[];
  lots: number[];
  slots: { used: number; cap: number };
  unclaimed: { n: number; cap: number };
  buyMax: number;
  fee: number;
  names: Record<string, string>;
};

/** 鍵（`m:<食材>`・`d:<料理>:<星>`・`v:<料理>:<星>`・`f:<名所>:<星>`）を名前と星に */
function nameOf(key: string, names: Record<string, string>, foods?: Record<string, string>): { name: string; star: number | null } {
  const [head, id = "", s] = key.split(":");
  const star = s ? Number(s) : null;
  if (head === "m") return { name: foodName(id, foods), star };
  if (head === "d") return { name: nameOfKey4(key, names[key] ?? id), star };
  if (head === "v") return { name: `${names[key] ?? id}の動画素材`, star };
  if (head === "f") return { name: `${names[key] ?? id}の写真素材`, star };
  if (head === "r") return { name: nameOfKey4(key, names[key] ?? id), star: null };
  return { name: names[key] ?? key, star };
}

/** 手数料（`market.ts` の `marketFee4` と同じ式: 切り捨て、最低1） */
const feeOf = (total: number, rate: number) => Math.max(1, Math.floor(total * rate));

/** 月日と時刻（島の時計は日本時間） */
const when = (at: number) =>
  new Date(at).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo" });

/**
 * N 個を安い段から集めたときの額と、送る「いくらまで」の段。
 * @param steps 売り台の段（安い順）
 * @param n 個数
 * @return 集まる個数・額・いちばん高い段
 */
function plan(steps: Board4["steps"], n: number): { n: number; coins: number; maxStep: number } {
  let left = n;
  let coins = 0;
  let maxStep = 0;
  for (const s of [...steps].sort((a, b) => a.price - b.price)) {
    if (left <= 0) break;
    const k = Math.min(left, s.qty);
    coins += k * s.price;
    left -= k;
    maxStep = Math.max(maxStep, s.step);
  }
  return { n: n - left, coins, maxStep };
}

/** 市場の操作で起きたことを1行に（確かめ台の上の知らせ） */
export function marketLine(got: Record<string, unknown> | undefined): string | null {
  const m = got?.market as { did: string; n: number; coins: number; price?: number } | undefined;
  if (!m) return null;
  if (m.did === "list") return `${m.n} つを 1つ ${m.price} コインで売りに出しました`;
  if (m.did === "buy") return `${m.n} つ買いました（コイン −${m.coins}）`;
  if (m.did === "cancel") return `取り下げて、${m.n} つが持ち物に戻りました`;
  if (m.did === "claim") {
    return [m.coins > 0 ? `コイン +${m.coins}` : null, m.n > 0 ? `売れ残り ${m.n} つ` : null]
      .filter(Boolean).join("・") + "を受け取りました";
  }
  return null;
}

/** 自分の出品1つのいま */
function stateOf(l: Mine4): string {
  if (l.status === "cancelled") return "取り下げました";
  if (l.status === "done" && l.left === 0) return "売り切れました";
  if (l.expired) return "期限が過ぎました。売れ残りを受け取れます";
  return `${when(l.expiresAt)} まで売っています`;
}

type Props = {
  v: View4;
  busy: boolean;
  /** 送って、口の答えを返す */
  onSend: (body: { type: string } & Record<string, unknown>) => Promise<Res4>;
};

export default function MarketBench({ v, busy, onSend }: Props) {
  const m = (v as View4 & { market?: Market4 }).market;
  if (!m) return null;
  const foods = v.travel?.names?.foods;
  const full = m.slots.used >= m.slots.cap || m.unclaimed.n >= m.unclaimed.cap;
  const claimable = m.mine.filter((l) => l.proceeds > 0 || (l.left > 0 && (l.expired || l.status !== "open")));
  const toClaim = claimable.reduce((a, l) => a + l.proceeds, 0);

  return (
    <section className="lv4-card mk4" aria-labelledby="mk4-h">
      <Head4 id="mk4-h" help="market">市場</Head4>
      <p className="lv4-sub">
        売りに出している {m.slots.used} / {m.slots.cap}・受け取っていない出品 {m.unclaimed.n} / {m.unclaimed.cap}
      </p>

      <h3 className="mk4-h">買う</h3>
      {m.board.length ? (
        <ul className="mk4-list">
          {m.board.map((b) => {
            const nm = nameOf(b.key, m.names, foods);
            const total = b.steps.reduce((a, s) => a + s.qty, 0);
            const counts = [...new Set([1, Math.min(5, total, m.buyMax)])].filter((n) => n >= 1 && n <= total);
            return (
              <li key={b.key} className="mk4-item">
                <div className="mk4-name">
                  <b>{nm.name}</b>
                  {nm.star ? <Stars n={nm.star} size={12} /> : null}
                </div>
                <p className="mk4-steps">
                  {b.steps.map((s) => (
                    <span key={s.step}>{s.price} コイン ×{s.qty}</span>
                  ))}
                </p>
                <div className="mk4-btns">
                  {counts.map((n) => {
                    const p = plan(b.steps, n);
                    return (
                      <button key={n} type="button" className="lv4-btn" disabled={busy || v.coins < p.coins}
                        onClick={() => void onSend({ type: "market.buy", key: b.key, qty: p.n, maxStep: p.maxStep })}>
                        {p.n} つ買う {p.coins}
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="lv4-sub">いまは、売りに出ているものがありません。</p>
      )}

      <h3 className="mk4-h">売りに出す</h3>
      {full ? (
        <p className="lv4-sub mk4-full">
          {m.unclaimed.n >= m.unclaimed.cap ? "先に、売り上げと売れ残りを受け取ってください。" : "売りに出せる数がいっぱいです。売れるか、取り下げると空きます。"}
        </p>
      ) : null}
      {m.sell.length ? (
        <ul className="mk4-list">
          {m.sell.map((s) => (
            <SellRow key={s.key} s={s} m={m} foods={foods} busy={busy || full} onSend={onSend} />
          ))}
        </ul>
      ) : (
        <p className="lv4-sub">売りに出せるものを、まだ持っていません。</p>
      )}

      <h3 className="mk4-h">売りに出したもの</h3>
      {claimable.length ? (
        <button type="button" className="lv4-btn is-gold mk4-claim" disabled={busy}
          onClick={() => void onSend({ type: "market.claim" })}>
          {toClaim > 0 ? `売り上げ ${toClaim} コインを受け取る` : "売れ残りを受け取る"}
        </button>
      ) : null}
      {m.mine.length ? (
        <ul className="mk4-list">
          {m.mine.map((l) => {
            const nm = nameOf(l.key, m.names, foods);
            const open = l.status === "open" && !l.expired && l.left > 0;
            return (
              <li key={l.id} className={`mk4-item${open ? "" : " is-closed"}`}>
                <div className="mk4-name">
                  <b>{nm.name}</b>
                  {nm.star ? <Stars n={nm.star} size={12} /> : null}
                </div>
                <p className="mk4-steps">
                  <span>1つ {l.price} コイン</span>
                  <span>売れた {l.sold} / {l.qty}</span>
                  {l.proceeds > 0 ? <span>売り上げ {l.proceeds}</span> : null}
                </p>
                <p className="mk4-state">{stateOf(l)}</p>
                {open ? (
                  <div className="mk4-btns">
                    <button type="button" className="lv4-btn is-sub" disabled={busy}
                      onClick={() => void onSend({ type: "market.cancel", id: l.id })}>
                      取り下げる
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="lv4-sub">まだ何も売りに出していません。</p>
      )}
    </section>
  );
}

type RowProps = {
  s: Market4["sell"][number];
  m: Market4;
  foods?: Record<string, string>;
  busy: boolean;
  onSend: Props["onSend"];
};

/** 売りに出す品1つ（個数と値段の段を選ぶ） */
function SellRow({ s, m, foods, busy, onSend }: RowProps) {
  const lots = m.lots.filter((n) => n <= s.n);
  const [lot, setLot] = useState(lots[0] ?? 1);
  const [step, setStep] = useState(0);
  const nm = nameOf(s.key, m.names, foods);
  const n = lots.includes(lot) ? lot : (lots[0] ?? 1);
  const total = n * (s.prices[step] ?? 0);
  return (
    <li className="mk4-item">
      <div className="mk4-name">
        <b>{nm.name}</b>
        {nm.star ? <Stars n={nm.star} size={12} /> : null}
        <span className="lv4-sub">持っている {s.n}</span>
      </div>
      <p className="mk4-k">いくつ売る？</p>
      <div className="mk4-chips">
        {m.lots.map((l) => (
          <button key={l} type="button" className={`mk4-chip${l === n ? " is-on" : ""}`} aria-pressed={l === n}
            disabled={l > s.n} onClick={() => setLot(l)}>
            {l} つ
          </button>
        ))}
      </div>
      <p className="mk4-k">1つの値段</p>
      <div className="mk4-chips">
        {s.prices.map((p, i) => (
          <button key={i} type="button" className={`mk4-chip${i === step ? " is-on" : ""}`} aria-pressed={i === step}
            onClick={() => setStep(i)}>
            {p} コイン
          </button>
        ))}
      </div>
      <p className="lv4-sub">ぜんぶ売れたら、受け取れるのは {total ? total - feeOf(total, m.fee) : 0} コイン</p>
      <div className="mk4-btns">
        <button type="button" className="lv4-btn is-gold" disabled={busy || lots.length === 0}
          onClick={() => void onSend({ type: "market.list", key: s.key, lot: n, step })}>
          売りに出す
        </button>
      </div>
    </li>
  );
}
