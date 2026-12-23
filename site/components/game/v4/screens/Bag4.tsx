"use client";

/**
 * **持ち物の画面。**（VU-31〜VU-33。世界を残す板）
 *
 * - 上に通貨（コイン・ジュエル。増やす「＋」は置かない）、その下に種類の札（すべて・食材・料理・素材・珍品・道具）
 * - 品は格子（縦持ち4列・広い画面5〜6列）。マスは平らで、星は左下・数は右下（`ui/ItemCell4.tsx`）。並びは新しく
 *   手に入れた順（口の `view.bag.items` の順のまま）。品質の違う同じ品は別のマス。広い画面では、マスの下に名前も出す
 * - マスを押すと詳しい板: 大きいイラスト・名前・星・数・どこで手に入れたか（都市・配信の日付）。操作は持ち物で行うものだけ:
 *   料理は「食べる」（`dish.eat`）、食材と素材は使い所の1行と「行き方」、手に持てる品は「手に持つ」（着せ替えの画面を、その品を選んだ状態で開く）
 * - 空のときは、次にすることを1行だけ
 */

import { useMemo, useState } from "react";
import { Coin, Jewel } from "../../ui";
import type { BagItem4, BagTab4, Body4, Res4, View4 } from "../api4";
import type { Goal4 } from "../goal4";
import { tryLine4 } from "../name4";
import { Help4 } from "../Help4";
import { InnerBack4 } from "../ui/inner4";
import { WorldPanel4, Tabs4, useKeepScroll4 } from "../ui/panel";
import { ItemCell4, brName4 } from "../ui/ItemCell4";
import { notify4 } from "../ui/layer4";
import { Stars4 } from "../ui/state";
import { bagStart, eatFull } from "../story/now";
import { PLACES4 } from "../district";
import { why4 } from "./reply4";
import { dishInBag4, itemLook4 } from "./table4";
import "../ui/ui4.css";
import "./screens4.css";

type Tab = "all" | BagTab4;
const TABS: readonly { id: Tab; label: string }[] = [
  { id: "all", label: "すべて" },
  { id: "food", label: "食材" },
  { id: "dish", label: "料理" },
  { id: "media", label: "素材" },
  { id: "rare", label: "珍品" },
  { id: "tool", label: "道具" },
];
/** 空のときの1行（次にすること） */
/** 空の札から行ける所（行き先の表の id。「道を出す」で道を引く） */
const TO: Partial<Record<Tab, string>> = { all: "gather", food: "gather", dish: "kitchen", media: "diner", rare: "busstop", tool: "store" };
const TO_WORD = "道を出す";
const emptyLine = (tab: Tab, view: View4): string => {
  switch (tab) {
    case "dish":
      return tryLine4(view, "cook", "宿の台所で、", "宿の台所をのぞいてみよう");
    case "media":
      return tryLine4(view, "dine", "料理通りで、", "料理通りをのぞいてみよう");
    case "rare":
      return tryLine4(view, "trip", "めずらしい物をさがしに、", "乗り場をのぞいてみよう");
    case "tool":
      return "売店をのぞいてみよう";
    default:
      return tryLine4(view, "pick", "島で、", "島を歩いてみよう");
  }
};

/** 配信の日付（`2025-10-03` → 2025年10月3日の配信） */
const streamDay = (date: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return m ? `${m[1]}年${Number(m[2])}月${Number(m[3])}日の配信` : null;
};

export default function Bag4({
  view,
  jewels,
  busy,
  onClose,
  send,
  onHold,
  onRoute,
  tab: tab0 = null,
}: {
  view: View4;
  jewels: number | null;
  busy: boolean;
  onClose: () => void;
  send: (body: Body4) => Promise<Res4>;
  /** 手に持つ（着せ替えの画面を開く。開けないあいだは null でボタンを出さない） */
  onHold: ((hold: string) => void) | null;
  /** 品の使い所への道を出す（板を閉じて、足あとを引く） */
  onRoute?: (to: Goal4) => void;
  /**
   * 最初に開く札（島のスタミナから開いたときは料理の札。`eat` は、いちばん上の料理を選んだ形〈スタミナが足りない店・塔から。
   * ボタンが料理の名前を言っている〉）。物語の手順の札があればそちらが先
   */
  tab?: "dish" | "eat" | null;
}) {
  /* 絵の引けない品は格子に出さない（VU-10） */
  const items = useMemo(
    () => (view.bag?.items ?? []).map((it) => ({ it, look: itemLook4(it) })).filter((x): x is { it: BagItem4; look: { name: string; art: string } } => !!x.look.art),
    [view.bag],
  );
  /*
   * 物語の「食べる」の手順なら、料理の札で、いちばん上の料理を選んだ形で開く（詳しい板の「食べる」が一番の操作。VU-43。
   * `story/now.ts` の `bagStart`）。ほかは「すべて」で何も選ばない
   */
  const [start] = useState(() =>
    bagStart(
      view.story ?? null,
      items.filter((x) => x.it.tab === "dish").map((x) => x.it.key),
    ),
  );
  const [tab, setTab] = useState<Tab>(start.tab === "all" && tab0 ? "dish" : start.tab);
  const [pick, setPick] = useState<string | null>(start.pick ?? (tab0 === "eat" ? (dishInBag4(view)?.key ?? null) : null));
  const shown = tab === "all" ? items : items.filter((x) => x.it.tab === tab);
  const sel = pick ? items.find((x) => x.it.key === pick) ?? null : null;
  const st = view.stamina;
  const { ref, keep } = useKeepScroll4(!!sel);
  /* 使い所の1行と、そこへの道（食材・素材は持ち物の板では使えない。どこで使う物かが分からないまま溜まっていた） */
  const use = (() => {
    if (sel?.it.tab === "food" && view.hobbies.some((h) => h.id === "cook" && h.open)) return { to: "kitchen", line: `${PLACES4.kitchen.name}で料理に使えるよ` };
    if (sel?.it.tab === "media" && view.levels?.some((r) => r.level <= view.resident.level && r.features.includes("edit"))) return { to: "edit", line: `${PLACES4.edit.name}で動画にできるよ` };
    return null;
  })();

  /* 食べる。断られたら知らせで1行返す（前は何も起きず、押せていないのか分からなかった） */
  const eat = async (key: string) => {
    const r = await send({ type: "dish.eat", key });
    if (!r.ok) notify4({ text: why4(r.why, "dish.eat") });
  };

  const head = (
    <span className="bg5-purse">
      <Coin n={view.coins} size={20} />
      {jewels ? <Jewel n={jewels} size={18} /> : null}
    </span>
  );

  return (
    <WorldPanel4 title="持ち物" onClose={onClose} head={head} help={<Help4 id="bag" />} id="bag" tall>
      {sel ? (
        <div className="bg5-detail" data-item={sel.it.key} ref={ref}>
          <button type="button" className="bg5-back" onClick={() => setPick(null)}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            持ち物にもどる
          </button>
          <InnerBack4 onClose={() => setPick(null)} />
          <div className="bg5-big">
            <img src={sel.look.art} alt="" width={168} height={168} draggable={false} />
          </div>
          <h3 className="bg5-name">{sel.look.name}</h3>
          <p className="bg5-meta">
            <Stars4 n={sel.it.star} size={20} inline />
            <span>{sel.it.n}こ</span>
          </p>
          {sel.it.from?.line ? <p className="bg5-from">{sel.it.from.line}</p> : null}
          {sel.it.from?.city || sel.it.from?.src ? (
            <p className="bg5-from">
              {[sel.it.from.city, sel.it.from.src ? streamDay(sel.it.from.src.date) : null].filter(Boolean).join("・")}
            </p>
          ) : null}
          <div className="bg5-verbs">
            {sel.it.tab === "dish" ? (
              <button type="button" className="u4-btn" data-spend4="" disabled={busy || st.v >= st.max} onClick={() => void eat(sel.it.key)}>
                食べる
              </button>
            ) : null}
            {/* 満タンで食べられないわけを、いつも1行出す（前は物語の「自分の分も食べる」のあいだだけで、ほかのときは押せないボタンだけが出ていた）。食べる操作は断る（V-D03-6）。島で揺する・掘ると、おなかがすいて食べられる（`now.ts` の `eatFull`） */}
            {sel.it.tab === "dish" && (st.v >= st.max || eatFull(view.story ?? null, st)) ? <p className="bg5-from">おなかがいっぱい。島で揺するか掘ると、おなかがすくよ</p> : null}
            {use ? <p className="bg5-from">{use.line}</p> : null}
            {use && onRoute ? (
              <button type="button" className="u4-btn" data-route={use.to} onClick={() => onRoute({ place: use.to })}>
                行き方
              </button>
            ) : null}
            {sel.it.hold && onHold ? (
              <button type="button" className={sel.it.tab === "dish" || use ? "u4-btn is-sub" : "u4-btn"} onClick={() => onHold(sel.it.hold!)}>
                手に持つ
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div ref={ref}>
          <Tabs4 tabs={TABS} value={tab} onChange={setTab} label="持ち物の種類" />
          {shown.length ? (
            <ul className="u4-grid">
              {shown.map(({ it, look }) => (
                <li key={it.key}>
                  <ItemCell4 art={look.art} name={look.name} n={it.n} star={it.star} onClick={() => (keep(), setPick(it.key))} />
                  <span className="bg5-cell-name" aria-hidden="true">
                    {brName4(look.name)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="u5-empty">
              <img src="/tip/satchel.webp" alt="" width={96} height={96} draggable={false} />
              <p>{emptyLine(tab, view)}</p>
              {TO[tab] && onRoute ? (
                <button type="button" className="u4-btn" data-route={TO[tab]} onClick={() => onRoute({ place: TO[tab]! })}>
                  {TO_WORD}
                </button>
              ) : null}
            </div>
          )}
        </div>
      )}
    </WorldPanel4>
  );
}
