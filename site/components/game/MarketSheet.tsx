"use client";

/**
 * **市場。** ほかの人が売りに出した材料や料理を、コインで買えるお店。自分のものを売りに出すこともできる
 * （decisions2 0-5。「つながる」とは書かない）。見出しの右に「？」（`HELP.market`）。
 * タブ（買う・売る・買い取り台・売りに出したもの）ごとに、そこで何ができるかを1文で出す。
 * 料理は「買い取り台」（島の住人の注文）で、いつでも売れる
 * （1日に売れる皿数だけ。値段は料理のめやすから決まる。`BUYBACK`・`buybackPrice`。決定の記録 0054・4-1）。
 *
 * 選べるのは**決まった個数（`MARKET.lots`）と、値段の段（`MARKET.steps`）だけ。**
 * 名前も字も出さない・打たせない（自由な数や字は、言葉の代わりに使えてしまう）。
 * 買うときは「いくらまでなら買う？」を選び、安いほうから口が集めてくる。
 */

import { useEffect, useState } from "react";
import { GAME_RECIPES, MARKET, MATERIALS, buybackPrice, dishKey, marketFee, materialKey, priceSteps, type ItemKey, type Listing } from "@/content/game";
import { Panel } from "./Help";
import { Coin, Go, Pic, type Play } from "./ui";
import { HELP, NAMES, listingWord, itemOf } from "./words";
import { STORE_LABEL } from "./keepers";

type Tab = "buy" | "sell" | "back" | "mine";

const ORDER: ItemKey[] = [...MATERIALS.map((m) => materialKey(m.id)), ...GAME_RECIPES.map((r) => dishKey(r.slug))];
const rank = (k: ItemKey) => {
  const i = ORDER.indexOf(k);
  return i < 0 ? ORDER.length : i;
};
/** 値段の段の呼びかた（`MARKET.steps` と同じ並び） */
const STEP_WORD = ["安め", "少し安め", "ふつう", "少し高め", "高め"];

/** タブごとの1文（そこで何ができるか） */
const TAB_LEAD: Record<Tab, string> = {
  buy: "ほかの人が売りに出した材料や料理を、コインで買えます。",
  sell: "自分の材料や料理を、売りに出せます。",
  back: "作った料理を、島の住人がいつでも買い取ります。",
  mine: "売れたコインと売れ残りは、ここで受け取ります。",
};

/** まだ売り台にあるか（期限の前の、出しているもの） */
const onSale = (l: Listing, now: number) => l.status === "open" && l.expiresAt > now;
/**
 * 受け取ると持ち物に戻る数。**口の受け取り（`functions/src/game/store.ts` の claim）と同じ見方**:
 * 売り台から下りたもの（ほかの人の買いで片づいた・期限が過ぎた）の残り
 */
const backOf = (l: Listing, now: number) => (onSale(l, now) ? 0 : l.left);

/** `tab` … はじめに開くタブ（売店から入ったときは「買い取り台」。`keepers.ts`） */
export default function MarketSheet({ p, tab: first }: { p: Play; tab?: Tab }) {
  const [tab, setTab] = useState<Tab>(first ?? "buy");
  const [key, setKey] = useState<ItemKey | null>(null);
  const { loadBoard } = p;
  useEffect(() => loadBoard(), [loadBoard]);

  if (key && tab === "buy") return <BuyOne p={p} k={key} back={() => setKey(null)} />;
  if (key && tab === "sell") return <SellOne p={p} k={key} back={() => setKey(null)} />;

  const t = p.now();
  /* 数えかたは口と同じ（期限の過ぎたものは、売り台に無い） */
  const open = p.me.listings.filter((l) => onSale(l, t)).length;
  const proceeds = p.me.listings.reduce((n, l) => n + l.proceeds, 0);
  /* 受け取れるもの（売り上げか、戻ってくる売れ残り）が1つでもあれば、受け取りを出す */
  const claim = p.me.listings.some((l) => l.proceeds > 0 || backOf(l, t) > 0);
  return (
    <Panel title={first === "back" ? STORE_LABEL : NAMES.market} help={HELP.market} helpName={first === "back" ? NAMES.market : undefined} onClose={p.close}>
      <div className="g-tabs gp-tabs" role="tablist">
        {(
          [
            ["buy", "買う"],
            ["sell", "売る"],
            ["back", "買い取り台"],
            ["mine", "売りに出したもの"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "g-tab is-on" : "g-tab"} onClick={() => setTab(id)}>
            {label}
            {id === "mine" && claim && <i className="g-dot" aria-hidden />}
          </button>
        ))}
      </div>
      <p className="gp-lead gp-tab-lead">{TAB_LEAD[tab]}</p>
      {tab === "buy" && <BuyList p={p} pick={setKey} />}
      {tab === "sell" && <SellList p={p} pick={setKey} open={open} />}
      {tab === "back" && <BuyBack p={p} />}
      {tab === "mine" && <Mine p={p} proceeds={proceeds} claim={claim} now={t} />}
    </Panel>
  );
}

/**
 * **買い取り台。** 持っている料理を、島の住人に1皿ずつ売る（買い手を待たない）。きょうの残りを1行で出し、
 * 倍率や式は出さない。売れた分のコインは、その場で手もとに入る
 */
function BuyBack({ p }: { p: Play }) {
  const left = p.me.buyback?.left ?? 0;
  const dishes = GAME_RECIPES.map((r) => r.slug).filter((slug) => (p.me.bag[dishKey(slug)] ?? 0) > 0);
  return (
    <>
      <p className="g-note">{left > 0 ? `きょうは、あと${left}皿 買い取ってもらえます` : "きょうの買い取りは、おしまい。あしたまた来てね"}</p>
      {!dishes.length && <p className="g-note">料理を持っていません。かまどで作ると、ここで売れます</p>}
      <ul className="g-list">
        {dishes.map((slug) => {
          const k = dishKey(slug);
          const it = itemOf(k);
          return (
            <li key={k}>
              <div className="g-row">
                <Pic src={it.img} size={40} />
                <span className="g-row-main">
                  <b className="g-name">{it.name}</b>
                  <span className="g-sub">持っている {p.me.bag[k]}</span>
                </span>
                <Go
                  disabled={p.busy || left <= 0}
                  onClick={async () => {
                    const r = await p.act({ type: "sell", slug, n: 1 });
                    if (r.ok) p.say(`${it.name}を売った`);
                  }}
                >
                  <span className="g-go-stack">
                    <span>売る</span>
                    <Coin n={buybackPrice(slug)} size={13} />
                  </span>
                </Go>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function BuyList({ p, pick }: { p: Play; pick: (k: ItemKey) => void }) {
  if (!p.board) return <p className="g-note">品ぞろえを見ています…</p>;
  const keys = Object.entries(p.board.board)
    .filter(([, rows]) => rows.some((r) => r.qty > 0))
    .map(([k]) => k)
    .sort((a, b) => rank(a) - rank(b));
  if (!keys.length) return <p className="g-note">いまは、売りに出ているものがありません。だれかが売りに出すと、ここに並びます</p>;
  return (
    <ul className="g-list">
      {keys.map((k) => {
        const rows = p.board!.board[k].filter((r) => r.qty > 0);
        const it = itemOf(k);
        const low = Math.min(...rows.map((r) => r.price));
        const qty = rows.reduce((n, r) => n + r.qty, 0);
        return (
          <li key={k}>
            <button className="g-row is-press" onClick={() => pick(k)}>
              <Pic src={it.img} size={40} />
              <span className="g-row-main">
                <b className="g-name">{it.name}</b>
                <span className="g-sub">のこり {qty}</span>
              </span>
              <span className="g-price">
                <Coin n={low} size={14} />
                <span className="g-from">から</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function BuyOne({ p, k, back }: { p: Play; k: ItemKey; back: () => void }) {
  const it = itemOf(k);
  const rows = (p.board?.board[k] ?? []).filter((r) => r.qty > 0).sort((a, b) => a.step - b.step);
  const [cap, setCap] = useState(rows[0]?.step ?? 0);
  const [qty, setQty] = useState(1);
  let n = 0;
  let cost = 0;
  for (const r of rows) {
    if (r.step > cap || n >= qty) continue;
    const take = Math.min(qty - n, r.qty);
    n += take;
    cost += take * r.price;
  }
  return (
    <Panel title={it.name} help={HELP.market} helpName={NAMES.market} onClose={back}>
      <div className="g-pick-head">
        <Pic src={it.img} size={56} />
        <Coin n={p.me.coins} size={18} />
      </div>
      <h3 className="g-h3">いくらまでなら買う？</h3>
      <div className="g-chips">
        {rows.map((r) => (
          <button key={r.step} className={cap === r.step ? "g-chip is-on" : "g-chip"} onClick={() => setCap(r.step)} aria-pressed={cap === r.step}>
            <Coin n={r.price} size={13} />
            <span className="g-chip-sub">のこり{r.qty}</span>
          </button>
        ))}
      </div>
      <h3 className="g-h3">いくつ買う？</h3>
      <div className="g-chips">
        {MARKET.lots
          .filter((l) => l <= MARKET.maxBuy)
          .map((l) => (
            <button key={l} className={qty === l ? "g-chip is-on" : "g-chip"} onClick={() => setQty(l)} aria-pressed={qty === l}>
              {l}つ
            </button>
          ))}
      </div>
      <div className="g-confirm">
        <Go
          disabled={p.busy || !n || p.me.coins < (rows[0]?.price ?? Infinity)}
          onClick={async () => {
            const r = await p.trade({ type: "buy", key: k, qty, maxStep: cap });
            if (r.ok) {
              p.say(`${it.name}を${r.got?.bought ?? n}つ買ったよ`);
              p.loadBoard();
              back();
            }
          }}
        >
          <span className="g-go-stack">
            <span>{n}つ買う</span>
            <Coin n={cost} size={13} />
          </span>
        </Go>
      </div>
    </Panel>
  );
}

function SellList({ p, pick, open }: { p: Play; pick: (k: ItemKey) => void; open: number }) {
  /* 口と同じ2つの上限。どちらかに当たっていたら、選ぶ前に止める */
  const full = open >= MARKET.maxListings || p.me.listings.length >= MARKET.maxUnclaimed;
  const keys = Object.entries(p.me.bag)
    .filter(([, n]) => n > 0)
    .map(([k]) => k)
    .sort((a, b) => rank(a) - rank(b));
  return (
    <>
      {full && <p className="g-note">{listingWord(p.me)}</p>}
      {!keys.length && <p className="g-note">売りに出せるものを、まだ持っていません</p>}
      <ul className="g-list">
        {keys.map((k) => {
          const it = itemOf(k);
          return (
            <li key={k}>
              <button className="g-row is-press" onClick={() => pick(k)} disabled={full}>
                <Pic src={it.img} size={40} />
                <span className="g-row-main">
                  <b className="g-name">{it.name}</b>
                  <span className="g-sub">持っている数 {p.me.bag[k]}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function SellOne({ p, k, back }: { p: Play; k: ItemKey; back: () => void }) {
  const it = itemOf(k);
  const have = p.me.bag[k] ?? 0;
  const lots = MARKET.lots.filter((l) => l <= have);
  const steps = priceSteps(k);
  const [lot, setLot] = useState(lots[0] ?? 0);
  const [step, setStep] = useState(2);
  const total = lot * steps[step];
  const low = (p.board?.board[k] ?? []).filter((r) => r.qty > 0).map((r) => r.price);
  return (
    <Panel title={it.name} help={HELP.market} helpName={NAMES.market} onClose={back}>
      <div className="g-pick-head">
        <Pic src={it.img} size={56} />
        <span className="g-sub">持っている数 {have}</span>
        {low.length > 0 && (
          <span className="g-sub">
            いま市場でいちばん安いのは <Coin n={Math.min(...low)} size={12} />
          </span>
        )}
      </div>
      <h3 className="g-h3">いくつ売る？</h3>
      <div className="g-chips">
        {MARKET.lots.map((l) => (
          <button key={l} className={lot === l ? "g-chip is-on" : "g-chip"} onClick={() => setLot(l)} disabled={l > have} aria-pressed={lot === l}>
            {l}つ
          </button>
        ))}
      </div>
      <h3 className="g-h3">1つあたりの値段</h3>
      <div className="g-chips">
        {steps.map((price, i) => (
          <button key={i} className={step === i ? "g-chip is-on" : "g-chip"} onClick={() => setStep(i)} aria-pressed={step === i}>
            <Coin n={price} size={13} />
            <span className="g-chip-sub">{STEP_WORD[i]}</span>
          </button>
        ))}
      </div>
      <div className="g-confirm">
        <p className="g-sub">
          ぜんぶ売れたら、受け取れるのは <Coin n={total ? total - marketFee(total) : 0} size={14} />
        </p>
        <Go
          disabled={p.busy || !lot}
          onClick={async () => {
            const r = await p.trade({ type: "list", key: k, lot, step });
            if (r.ok) {
              p.say(`${it.name}を${lot}つ売りに出したよ`);
              back();
            }
          }}
        >
          売りに出す
        </Go>
      </div>
    </Panel>
  );
}

/** 売りに出したもの1つのいま。「持ち物にもどりました」は戻ったあとだけ（戻るのを待っているあいだは、受け取れると言う） */
function statusWord(l: Listing, now: number): string {
  if (onSale(l, now)) return l.sold ? `${l.sold}つ売れた` : "売りに出しています";
  if (l.status === "cancelled") return "取り下げました";
  if (l.left > 0) return "売れ残りました。受け取れます";
  return l.sold === l.qty ? "売り切れ" : "持ち物にもどりました";
}

function Mine({ p, proceeds, claim, now }: { p: Play; proceeds: number; claim: boolean; now: number }) {
  const list = [...p.me.listings].sort((a, b) => (onSale(a, now) ? 0 : 1) - (onSale(b, now) ? 0 : 1) || b.createdAt - a.createdAt);
  const back = list.some((l) => backOf(l, now) > 0);
  return (
    <>
      {claim && (
        <div className="g-confirm">
          <Go
            tone="gold"
            disabled={p.busy}
            onClick={async () => {
              const r = await p.trade({ type: "claim" });
              if (!r.ok) return;
              const coins = r.got?.coins ?? proceeds;
              p.say(coins > 0 ? `売り上げの${coins}コインを受け取ったよ${back ? "。売れ残りは持ち物にもどしたよ" : ""}` : "売れ残りを持ち物にもどしたよ");
            }}
          >
            <span className="g-go-stack">
              <span>{proceeds > 0 ? "売り上げを受け取る" : "売れ残りを受け取る"}</span>
              {proceeds > 0 && <Coin n={proceeds} size={13} />}
            </span>
          </Go>
        </div>
      )}
      {!list.length && <p className="g-note">まだ何も売りに出していません</p>}
      <ul className="g-list">
        {list.map((l) => {
          const it = itemOf(l.key);
          return (
            <li key={l.id} className={onSale(l, now) ? "g-row" : "g-row is-closed"}>
              <Pic src={it.img} size={40} />
              <div className="g-row-main">
                <b className="g-name">
                  {it.name} ×{l.qty}
                </b>
                <span className="g-sub">
                  1つ <Coin n={l.price} size={12} />・{statusWord(l, now)}
                </span>
              </div>
              {onSale(l, now) && (
                <Go
                  tone="sub"
                  small
                  disabled={p.busy}
                  onClick={async () => {
                    const r = await p.trade({ type: "cancel", id: l.id });
                    if (r.ok) p.say(`${it.name}を取り下げたよ`);
                  }}
                >
                  取り下げる
                </Go>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
