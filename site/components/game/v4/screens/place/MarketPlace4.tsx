"use client";

/**
 * **市場の画面。**（VU-60・VU-61・9章・19章。全画面。ほかの人との売り買い）
 *
 * - 上に市場のイラスト。札は「買う」「売りに出す」「出している物」の3つ（ラベルはいつも付ける）
 * - 売り台が空なら、手もとの品を選んだ形で「売りに出す」へ誘うボタンを出す（のぞいただけで終わる場所にしない。決定の記録 0115）
 * - 買う: 売り台の品を品のマスの格子で（マスの下にいちばん安い値段）。選ぶと画面の下の帯で買う
 * - 売りに出す: 持ち物のうち市場に出せる品の格子。選ぶと、いくつ・1つの値段を絵の札で選び、画面の下の1つのボタンで出す
 * - 出している物: 自分の出品を絵と「売れた数の帯と分数」で。売り上げ・売れ残りは画面の下の1つのボタンで受け取る
 * - **相手は選べず、名前も出ない**（G-41・G-42）。手数料は割合でなく引かれる額で書き、売店で売ったときの額を添える（4コインで出して
 *   「3コイン」とだけ出て、なぜ減るのかも、売店のほうが得なことも分からなかった。2026-12-23）
 * - 品の絵は持ち物の表から、持っていない素材（動画・写真）は口が返す絵（`market.pics`）から。絵の無い品は出さない（VU-10）
 *
 * 口は確かめ台と同じ: `market.buy {key, qty, maxStep}`・`market.list {key, lot, step}`・`market.cancel {id}`・`market.claim`。
 */

import { useEffect, useRef, useState } from "react";
import type { Body4, View4 } from "../../api4";
import { takeClaim4 } from "../../due4";
import { sellRows4, type SellIn4 } from "../../sell4";
import { Tabs4 } from "../../ui/panel";
import { ItemCell4 } from "../../ui/ItemCell4";
import { Done4, Meter4, Stars4 } from "../../ui/state";
import { CellName4, PickBar4, PlaceScreen4, Price4, useAct4, useKinds4, type PlaceProps4 } from "./facility4";
import { lookOf4 } from "./look4";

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
/** 市場の欄（`functions/src/game/v4/parts/market.ts` の `MarketView4`） */
type Market4 = {
  board: Board4[];
  mine: Mine4[];
  sell: { key: string; n: number; prices: number[] }[];
  lots: number[];
  slots: { used: number; cap: number };
  unclaimed: { n: number; cap: number };
  buyMax: number;
  fee: number;
  names: Record<string, string>;
  /** 動画素材と写真素材の絵（持っていない素材も売り台に絵で出すため） */
  pics?: Record<string, string>;
};

/** 手数料（`market.ts` の `marketFee4` と同じ式: 切り捨て、最低1） */
const feeOf = (total: number, rate: number) => Math.max(1, Math.floor(total * rate));

/** 月日と時刻（島の時計は日本時間） */
const when = (at: number) =>
  new Date(at).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo" });

/**
 * N 個を安い段から集めたときの額と、送る「いくらまで」の段（ボタンの約束と結果をそろえる）。
 * @param steps 売り台の段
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

/** 自分の出品1つのいま（売れたかどうかは札と帯が、いくらになったかは売り上げの額が言うので、ここでは繰り返さない） */
function stateOf(l: Mine4): string | null {
  if (l.status === "cancelled") return "取り下げました";
  if (l.status === "done" && l.left === 0) return null;
  if (l.expired) return "期限が過ぎました";
  return `${when(l.expiresAt)}まで`;
}

type Tab = "buy" | "sell" | "mine";
const TABS: readonly { id: Tab; label: string }[] = [
  { id: "buy", label: "買う" },
  { id: "sell", label: "売りに出す" },
  { id: "mine", label: "出している物" },
];

export default function MarketPlace4({ view, busy, send, notice, onBack }: PlaceProps4) {
  const m = (view as View4 & { market?: Market4 }).market;
  const act0 = useAct4(send, notice);
  const [tab, setTab] = useState<Tab>("buy");
  const [pick, setPick] = useState<string | null>(null);
  const [lot, setLot] = useState(1);
  const [step, setStep] = useState(0);
  const turn = (t: Tab) => {
    setTab(t);
    setPick(null);
  };
  /* 送って、出した・取り下げた・受け取ったは知らせで返す（買った品は島の画面の返事が「品 +n」で返す） */
  const act = async (body: Body4) => {
    const r = await act0(body);
    if (!r.ok) return r;
    const g = r.got?.market as { did: string; n: number; coins: number } | undefined;
    const text =
      g?.did === "list"
        ? `${g.n}こを売りに出した`
        : g?.did === "cancel"
          ? "取り下げて、持ち物にもどした"
          : g?.did === "claim"
            ? g.coins > 0
              ? `売り上げ コイン +${g.coins.toLocaleString("ja-JP")}`
              : "売れ残りを持ち物にもどした"
            : null;
    if (text) notice({ text, tone: "done" });
    /* 買ったあとは、同じ品が残っていれば選んだまま（続けて買うたびに棚から選び直させない。売り切れれば帯は消える） */
    if (body.type !== "market.buy") setPick(null);
    return r;
  };
  /* 島の「売り上げを受け取る」で入ったら、「出している物」を開いて、そのまま受け取る */
  const takeNow = useRef(() => {});
  takeNow.current = () => {
    setTab("mine");
    if (!busy) void act({ type: "market.claim" });
  };
  useEffect(() => {
    if (takeClaim4("market")) takeNow.current();
  }, []);
  const more = { names: m?.names, pics: m?.pics };
  const look = (key: string) => lookOf4(key, view, more);
  const sell = (m?.sell ?? []).map((s) => ({ s, l: look(s.key) })).filter((x) => !!x.l.art);
  const kinds = useKinds4(sell, (x) => x.s.key);
  if (!m) {
    return (
      <PlaceScreen4 place="market" title="市場" help="market" onBack={onBack}>
        <p className="pl4-empty">いまは開いていません。少し待ってから来てね</p>
      </PlaceScreen4>
    );
  }
  const board = m.board.map((b) => ({ b, l: look(b.key) })).filter((x) => !!x.l.art && x.b.steps.some((s) => s.qty > 0));
  const mine = m.mine.map((x) => ({ x, l: look(x.key) }));
  /* 出せない理由は2つ（枠がいっぱい・受け取り待ちが上限）。次にすることが違うので分けて言う */
  const claimFirst = m.unclaimed.n >= m.unclaimed.cap;
  const full = m.slots.used >= m.slots.cap;
  const claimable = m.mine.filter((l) => l.proceeds > 0 || (l.left > 0 && (l.expired || l.status !== "open")));
  const toClaim = claimable.reduce((a, l) => a + l.proceeds, 0);

  const choose = (key: string) => {
    setPick(key);
    setLot(1);
    setStep(0);
  };

  let main = null;
  let setup = null;
  /* 売り台が空のとき: 見て終わりにせず、手もとの品（料理を先に）を選んだ形で「売りに出す」へ誘う（出すかは自分で決める） */
  const offer = sell.find((x) => x.s.key.startsWith("d:")) ?? sell[0];
  if (tab === "buy" && !board.length && offer && !full) {
    main = (
      <button
        type="button"
        className="u4-btn"
        onClick={() => {
          setTab("sell");
          choose(offer.s.key);
        }}
      >
        {offer.s.key.startsWith("d:") ? "料理を売りに出してみる" : "売りに出してみる"}
      </button>
    );
  }
  /* 売り台も手もとも空: 押せる物の無い画面で終わらせず、島へ返す（並べるものは島で拾える） */
  if (tab === "buy" && !board.length && !sell.length) {
    main = (
      <button type="button" className="u4-btn" onClick={onBack}>
        島で拾ってくる
      </button>
    );
  }
  if (tab === "buy" && pick) {
    const x = board.find((y) => y.b.key === pick);
    if (x) {
      const total = x.b.steps.reduce((a, s) => a + s.qty, 0);
      const one = plan(x.b.steps, 1);
      const many = Math.min(5, total, m.buyMax);
      const lot5 = many > 1 ? plan(x.b.steps, many) : null;
      main = (
        <PickBar4
          art={x.l.art}
          name={x.l.name}
          sub={
            <>
              <Price4 n={one.coins} />
              <Stars4 n={x.l.star} size={14} inline />
              <span>のこり {total}</span>
            </>
          }
          extra={
            lot5 ? (
              <button
                type="button"
                className="u4-btn is-sub"
                data-spend4=""
                disabled={busy || view.coins < lot5.coins}
                onClick={() => void act({ type: "market.buy", key: x.b.key, qty: lot5.n, maxStep: lot5.maxStep })}
              >
                {view.coins < lot5.coins ? "コイン不足" : `${lot5.n}こ買う`}
                {view.coins < lot5.coins ? null : <Price4 n={lot5.coins} />}
              </button>
            ) : null
          }
          action={
            <button
              type="button"
              className="u4-btn"
              data-spend4=""
              disabled={busy || view.coins < one.coins}
              onClick={() => void act({ type: "market.buy", key: x.b.key, qty: one.n, maxStep: one.maxStep })}
            >
              {view.coins < one.coins ? "コイン不足" : "買う"}
            </button>
          }
        />
      );
    }
  } else if (tab === "sell" && pick) {
    const x = sell.find((y) => y.s.key === pick);
    if (x) {
      const lots = m.lots.filter((n) => n <= x.s.n);
      const n = lots.includes(lot) ? lot : (lots[0] ?? 1);
      const each = x.s.prices[step] ?? x.s.prices[0] ?? 0;
      const total = n * each;
      /* 売店で同じ品を売ったときの1つの値（比べられるように添える） */
      const shop = sellRows4(view as SellIn4).find((r) => r.key === x.s.key)?.value ?? 0;
      setup = (
        <div className="mp4-setup" data-setup={x.s.key}>
          <div className="mp4-sel">
            <img src={x.l.art!} alt="" width={64} height={64} draggable={false} />
            <span>
              <b>{x.l.name}</b>
              <br />
              <Stars4 n={x.l.star} size={14} inline /> 持っている {x.s.n}
            </span>
          </div>
          <p className="mp4-k">いくつ売る？</p>
          <ul className="mp4-chips">
            {m.lots.map((l) => (
              <li key={l}>
                <button type="button" className="mp4-chip" aria-pressed={l === n} disabled={l > x.s.n} onClick={() => setLot(l)}>
                  {l}こ
                </button>
              </li>
            ))}
          </ul>
          <p className="mp4-k">1つの値段</p>
          <ul className="mp4-chips">
            {x.s.prices.map((p, i) => (
              <li key={i}>
                <button type="button" className="mp4-chip" aria-pressed={i === step} onClick={() => setStep(i)}>
                  <Price4 n={p} />
                </button>
              </li>
            ))}
          </ul>
          <p className="mp4-get">
            ぜんぶ売れると <b>{total ? (total - feeOf(total, m.fee)).toLocaleString("ja-JP") : 0}</b> コイン
            {total ? <small>市場の手数料 {feeOf(total, m.fee).toLocaleString("ja-JP")}</small> : null}
            {total && shop > 0 ? <small>売店なら {(shop * n).toLocaleString("ja-JP")}</small> : null}
          </p>
        </div>
      );
      main = (
        <>
          {full ? (
            <p className="pl4-foot-line">いちどに出せるのは{m.slots.cap}つまで。売れるか取り下げると、また出せるよ</p>
          ) : claimFirst ? (
            <p className="pl4-foot-line">出した物を受け取ると、また出せるよ</p>
          ) : null}
          {full || claimFirst ? (
            <button type="button" className="u4-btn" onClick={() => turn("mine")}>
              出している物を見る
            </button>
          ) : (
            <button type="button" className="u4-btn" data-spend4="" disabled={busy || lots.length === 0} onClick={() => void act({ type: "market.list", key: x.s.key, lot: n, step })}>
              {n}こを売りに出す
            </button>
          )}
        </>
      );
    }
  } else if (tab === "mine" && claimable.length) {
    main = (
      <button type="button" className="u4-btn" disabled={busy} onClick={() => void act({ type: "market.claim" })}>
        {toClaim > 0 ? `売り上げ ${toClaim.toLocaleString("ja-JP")} コインを受け取る` : "売れ残りを受け取る"}
      </button>
    );
  }

  return (
    <PlaceScreen4 place="market" title="市場" help="market" coins={view.coins} onBack={onBack} main={main}>
      <Tabs4 tabs={TABS} value={tab} onChange={turn} label="市場" />
      {tab === "buy" ? (
        board.length ? (
          <ul className="u4-grid" aria-label="売り台">
            {board.map(({ b, l }) => {
              const low = plan(b.steps, 1).coins;
              return (
                <li key={b.key} className="pl4-cell">
                  <ItemCell4 art={l.art!} name={`${l.name} ${low}コインから`} star={l.star} selected={pick === b.key} onClick={() => setPick(b.key)} />
                  <CellName4 name={l.name} />
                  <Price4 n={low} />
                </li>
              );
            })}
          </ul>
        ) : (
          /* 押せる物の無い画面で終わらせない: 売れる物があれば下の「売りに出してみる」、何も無ければ「島で拾ってくる」（`main`）、
             出せる数がいっぱいなら「出している物」へ */
          <div className="pl4-empty">
            <p>{mine.length ? "ほかの人の品は、まだないよ" : !offer ? "拾った物や料理を並べられるよ" : "いまは、売りに出ている物がないよ。最初の1つを、並べてみない？"}</p>
            {mine.length ? (
              <button type="button" className="u4-btn is-sub" onClick={() => turn("mine")}>
                出している物を見る
              </button>
            ) : null}
          </div>
        )
      ) : null}
      {tab === "sell" ? (
        <>
          {setup}
          {sell.length ? (
            <>
              {setup ? <h3 className="pl4-h">ほかの品</h3> : null}
              {kinds.tabs}
              <ul className="u4-grid" aria-label="売りに出せる物">
                {kinds.shown.map(({ s, l }) => (
                  <li key={s.key} className="pl4-cell">
                    <ItemCell4 art={l.art!} name={l.name} n={s.n} star={l.star} selected={pick === s.key} onClick={() => choose(s.key)} />
                    <CellName4 name={l.name} />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="pl4-empty">売りに出せる物を、まだ持っていないよ</p>
          )}
        </>
      ) : null}
      {tab === "mine" ? (
        mine.length ? (
          <ul className="mp4-mine">
            {mine.map(({ x, l }) => {
              const open = x.status === "open" && !x.expired && x.left > 0;
              return (
                <li key={x.id} className={open ? "mp4-item" : "mp4-item is-closed"}>
                  <span className="mp4-art">{l.art ? <img src={l.art} alt="" width={52} height={52} /> : null}</span>
                  <span className="mp4-line">
                    <b>{l.name}</b>
                    <Stars4 n={l.star} size={13} inline />
                    <Price4 n={x.price} />
                  </span>
                  {x.sold >= x.qty ? <Done4 label="売り切れ" /> : <Meter4 n={x.sold} need={x.qty} label="売れた数" />}
                  <span className="mp4-state">
                    <span className="mp4-now">
                      {x.proceeds > 0 ? (
                        <span className="mp4-sum">
                          売り上げ <Price4 n={x.proceeds} />
                        </span>
                      ) : null}
                      {stateOf(x)}
                    </span>
                    {open ? (
                      <button type="button" className="u4-btn is-sub" disabled={busy} onClick={() => void act({ type: "market.cancel", id: x.id })}>
                        取り下げる
                      </button>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="pl4-empty">まだ何も売りに出していないよ</p>
        )
      ) : null}
    </PlaceScreen4>
  );
}
