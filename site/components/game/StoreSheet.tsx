"use client";

/**
 * **売店。** 島の運営（主はネクストレベルニキ）が、素材だけを**めやすの値段**で売る棚（運営の決定 6-2）。
 * 市場（ほかの人の出品・売りに出す・注文の板）とは別の板で、ここにあるのは素材の棚だけ。料理は売らない・買い取りもしない。
 * 1人1日 `STALL.perDay` 個まで（あと何個は口が `me.stall.left` で返す）。値段は口と同じ `stallPrice`。
 * 式や倍率は出さない（G-46）。足りない材料をそろえて、かまどで作って注文に納める、の手前の店
 */

import { useState } from "react";
import { MATERIALS, materialKey, stallPrice, type ItemKey } from "@/content/game";
import { Panel } from "./Help";
import { Coin, Go, Pic, type Play } from "./ui";
import { itemOf } from "./words";
import { STORE_LABEL, keeperOf } from "./keepers";

/** 1回に選べる個数（残りより多いものは出さない） */
const LOTS = [1, 3, 5, 10] as const;

/** 主の挨拶（`keepers.ts` の台詞から、棚に合うもの。会話の板と同じ字を使う） */
const GREET = keeperOf("npc-nextlevel")?.lines.find((s) => s.includes("棚")) ?? "";

export default function StoreSheet({ p }: { p: Play }) {
  const [key, setKey] = useState<ItemKey | null>(null);
  const left = p.me.stall?.left ?? 0;
  const perDay = p.me.stall?.perDay ?? 0;
  if (key) return <StoreOne p={p} k={key} left={left} back={() => setKey(null)} />;
  return (
    <Panel
      title={STORE_LABEL}
      help="島で使う材料を、いつもの値段で買えるお店です。料理の材料が足りないときに、ここでそろえられます。買えるのは、1日に決まった数までです。"
      onClose={p.close}
      holdHeight
    >
      <div className="gp-shop-head">
        <p className="gp-lead">{GREET ? `ネクストレベルニキ「${GREET}」` : "材料を、いつもの値段で買えます。"}</p>
        <span className="g-purse gp-purse">
          <Coin n={p.me.coins} size={18} />
        </span>
      </div>
      <p className="g-note">{left > 0 ? `きょう買えるのは、あと ${left} 個（1日 ${perDay} 個まで）` : "きょうの分は売り切れ。あしたの朝、また棚にそろうよ"}</p>
      <ul className="g-list">
        {MATERIALS.map((m) => {
          const k = materialKey(m.id);
          const it = itemOf(k);
          const price = stallPrice(k);
          return (
            <li key={k}>
              <button className="g-row" disabled={left <= 0} onClick={() => setKey(k)}>
                <Pic src={it.img} size={40} />
                <span className="g-row-main">
                  <b className="g-name">{it.name}</b>
                  <span className="g-sub">持っている {p.me.bag[k] ?? 0}</span>
                </span>
                <Coin n={price} size={14} />
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/** 1つの素材の個数を選んで買う */
function StoreOne({ p, k, left, back }: { p: Play; k: ItemKey; left: number; back: () => void }) {
  const it = itemOf(k);
  const price = stallPrice(k);
  const lots = LOTS.filter((n) => n <= left);
  return (
    <Panel title={it.name} onClose={back}>
      <div className="gp-shop-head">
        <Pic src={it.img} size={56} />
        <span className="g-purse gp-purse">
          <Coin n={p.me.coins} size={18} />
        </span>
      </div>
      <p className="g-note">{left > 0 ? `持っている ${p.me.bag[k] ?? 0}。きょう買えるのは、あと ${left} 個` : "きょうの分は売り切れ。あしたの朝、また棚にそろうよ"}</p>
      <ul className="g-list">
        {lots.map((n) => {
          const cost = price * n;
          return (
            <li key={n}>
              <div className="g-row">
                <span className="g-row-main">
                  <b className="g-name">
                    {it.name} × {n}
                  </b>
                </span>
                <Go
                  disabled={p.busy || cost > p.me.coins}
                  onClick={async () => {
                    const r = await p.act({ type: "stall.buy", key: k, n });
                    if (r.ok) p.say(`${it.name}を ${n} 個買った。ネクストレベル！`);
                  }}
                >
                  <span className="g-go-stack">
                    <span>買う</span>
                    <Coin n={cost} size={13} />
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
