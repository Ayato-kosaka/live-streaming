"use client";

/**
 * **売店**（G-123）。島の運営（主はネクストレベルニキ）の店で、**買う**と**売る**の両方ができる。
 * - 買う: 素材だけを、めやすの値段（`stallPrice`）で。1人1日 `STALL.perDay` 個まで（あと何個は口が `me.stall.left` で返す）
 * - 売る: 素材・作物・料理を、買い取りの値（`stallSellPrice`）で。めずらしい品は出さない（売れない）。
 *   1人1日 `STALL.sellPerDay` 個まで、受け取るコインは `STALL.sellCoins` まで（あとは `me.stall.sellLeft`・`sellCoinsLeft`）
 * - 個数の残りは、この板にだけ出す（G-123）。式や倍率は出さない（G-46・§6）
 * 市場（ほかの人の出品・売りに出す）とは別の板。主の言葉は会話の板（`keepers.ts`）にだけ出し、板の字は短い言い切り（copy.md P7）
 */

import { useState } from "react";
import { MATERIALS, materialKey, stallPrice, stallSellPrice, type ItemKey } from "@/content/game";
import { Panel } from "./Help";
import { Coin, Go, Pic, type Play } from "./ui";
import { countWord, haveWord, itemOf } from "./words";
import { STORE_LABEL } from "./keepers";
import { storeShelfArt } from "./art";

/** 板の頭の棚の帯（素材の行だけだと市場と同じ画面に見えた。r3 requests 高）。届いていなければ出さない */
const SHELF = storeShelfArt();

/** 1回に選べる個数（残りより多いものは出さない） */
const LOTS = [1, 3, 5, 10] as const;

type Tab = "buy" | "sell";

export default function StoreSheet({ p }: { p: Play }) {
  const [tab, setTab] = useState<Tab>("buy");
  const [key, setKey] = useState<ItemKey | null>(null);
  if (key) return <StoreOne p={p} k={key} tab={tab} back={() => setKey(null)} />;
  return (
    <Panel
      title={STORE_LABEL}
      help="材料を決まった値段で買えて、持っている材料や料理を買い取ってもらえるお店です。買えるのも売れるのも、1日に少しずつです。"
      onClose={p.close}
      holdHeight
    >
      {SHELF && <img className="gp-shop-shelf" src={SHELF.src} alt="" width={SHELF.w} height={SHELF.h} draggable={false} />}
      <div className="g-tabs gp-tabs" role="tablist">
        {(
          [
            ["buy", "買う"],
            ["sell", "売る"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "g-tab is-on" : "g-tab"} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="gp-shop-head">
        <span className="g-purse gp-purse">
          <Coin n={p.me.coins} size={18} />
        </span>
      </div>
      {tab === "buy" ? <BuyList p={p} pick={setKey} /> : <SellList p={p} pick={setKey} />}
    </Panel>
  );
}

/** 買う: 素材の棚。行の右で、そのまま1こ買える（まとめ買いは行を押した先） */
function BuyList({ p, pick }: { p: Play; pick: (k: ItemKey) => void }) {
  const left = p.me.stall?.left ?? 0;
  return (
    <>
      <p className="g-note">{left > 0 ? `きょう買えるのは、あと ${countWord(left)}です。` : "きょうの分は買い終わりました。あしたの朝、また買えます。"}</p>
      <ul className="g-list">
        {MATERIALS.map((m) => {
          const k = materialKey(m.id);
          const it = itemOf(k);
          const price = stallPrice(k);
          return (
            <li key={k}>
              <div className="g-row">
                <button className="g-row-open" disabled={left <= 0} onClick={() => pick(k)}>
                  <Pic src={it.img} size={40} />
                  <span className="g-row-main">
                    <b className="g-name">{it.name}</b>
                    <span className="g-sub">{haveWord(p.me.bag[k] ?? 0)}</span>
                  </span>
                </button>
                <Go
                  disabled={p.busy || left <= 0 || price > p.me.coins}
                  onClick={async () => {
                    const r = await p.act({ type: "stall.buy", key: k, n: 1 });
                    if (r.ok) p.say(`${it.name}を${countWord(1)}買ったよ`);
                  }}
                >
                  <span className="g-go-stack">
                    <span>買う</span>
                    <Coin n={price} size={13} />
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

/** きょう、あと何個・何コインまで売れるか（売る札の頭の1行） */
function sellNote(p: Play): string {
  const left = p.me.stall?.sellLeft ?? 0;
  const coins = p.me.stall?.sellCoinsLeft ?? 0;
  if (left <= 0 || coins <= 0) return "きょうの分は売り終わりました。あしたの朝、また売れます。";
  return `きょう売れるのは、あと ${countWord(left)}・${coins.toLocaleString("ja-JP")}コインぶんです。`;
}

/** その品を、いま何個まで売れるか（持っている数・きょうの残りの個数・受け取れるコインの残り） */
function sellable(p: Play, k: ItemKey): number {
  const left = p.me.stall?.sellLeft ?? 0;
  const coins = p.me.stall?.sellCoinsLeft ?? 0;
  return Math.max(0, Math.min(p.me.bag[k] ?? 0, left, Math.floor(coins / stallSellPrice(k))));
}

/** 売る: 持っている素材・作物・料理（増えた時刻の新しい順）。めずらしい品は売れないので出さない */
function SellList({ p, pick }: { p: Play; pick: (k: ItemKey) => void }) {
  const at: Record<string, number> = p.me.bagAt ?? {};
  const keys = (Object.keys(p.me.bag) as ItemKey[])
    .filter((k) => (k.startsWith("m:") || k.startsWith("d:")) && (p.me.bag[k] ?? 0) > 0)
    .sort((a, b) => (at[b] ?? 0) - (at[a] ?? 0));
  return (
    <>
      <p className="g-note">{sellNote(p)}</p>
      {!keys.length && <p className="g-note">売れるものを持っていません。冒険や畑、かまどで手に入れたものを売れます。</p>}
      <ul className="g-list">
        {keys.map((k) => {
          const it = itemOf(k);
          const price = stallSellPrice(k);
          const can = sellable(p, k);
          return (
            <li key={k}>
              <div className="g-row">
                <button className="g-row-open" disabled={can <= 0} onClick={() => pick(k)}>
                  <Pic src={it.img} size={40} />
                  <span className="g-row-main">
                    <b className="g-name">{it.name}</b>
                    <span className="g-sub">{haveWord(p.me.bag[k] ?? 0, it.dish)}</span>
                  </span>
                </button>
                <Go
                  tone="sub"
                  disabled={p.busy || can <= 0}
                  onClick={async () => {
                    const r = await p.act({ type: "stall.sell", key: k, n: 1 });
                    if (r.ok) p.say(`${it.name}を売ったよ`);
                  }}
                >
                  <span className="g-go-stack">
                    <span>売る</span>
                    <Coin n={price} size={13} />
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

/** 1つの品の個数を選んで買う・売る */
function StoreOne({ p, k, tab, back }: { p: Play; k: ItemKey; tab: Tab; back: () => void }) {
  const it = itemOf(k);
  const buy = tab === "buy";
  const price = buy ? stallPrice(k) : stallSellPrice(k);
  const most = buy ? (p.me.stall?.left ?? 0) : sellable(p, k);
  const lots = LOTS.filter((n) => n <= most);
  const have = haveWord(p.me.bag[k] ?? 0, it.dish);
  return (
    <Panel title={it.name} onClose={back}>
      <div className="gp-shop-head">
        <Pic src={it.img} size={56} />
        <span className="g-purse gp-purse">
          <Coin n={p.me.coins} size={18} />
        </span>
      </div>
      <p className="g-note">
        {buy
          ? most > 0
            ? `${have}。きょう買えるのは、あと ${countWord(most)}です。`
            : "きょうの分は買い終わりました。あしたの朝、また買えます。"
          : `${have}。${sellNote(p)}`}
      </p>
      <ul className="g-list">
        {lots.map((n) => {
          const sum = price * n;
          return (
            <li key={n}>
              <div className="g-row">
                <span className="g-row-main">
                  <b className="g-name">
                    {it.name} × {n}
                  </b>
                </span>
                <Go
                  tone={buy ? "main" : "sub"}
                  disabled={p.busy || (buy && sum > p.me.coins)}
                  onClick={async () => {
                    const r = await p.act({ type: buy ? "stall.buy" : "stall.sell", key: k, n });
                    if (r.ok) p.say(buy ? `${it.name}を${countWord(n)}買ったよ` : `${it.name}を${countWord(n)}売ったよ`);
                  }}
                >
                  <span className="g-go-stack">
                    <span>{buy ? "買う" : "売る"}</span>
                    <Coin n={sum} size={13} />
                  </span>
                </Go>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
