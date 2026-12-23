"use client";

/**
 * **売店の画面。**（VU-60・VU-61・V-B07・V-D04。全画面。食材・料理・素材を売るのは、売店と市場の画面だけ）
 *
 * - 上に売店のイラスト。札は「買う」「売る」の2つ（ラベルはいつも付ける）
 * - 買う: 食材と、アプリの棚の品（アプリのバフ。名前・アイコン・紹介は `content/apps.ts`）を品のマスの格子で
 * - 売る: 持っている食材・料理・素材（動画と写真）を品のマスの格子で（行は `sell4.ts` の `sellRows4`。クッキングの欄の
 *   食材と料理を含む。物語の第4話の「売店で売る」がここで進む）
 * - マスを押して選ぶと、画面の下に選んだ品の帯が出て、そこの1つのボタンが一番の操作（VU-7）
 * - 買うのも売るのも、1日の上限は無い（V-X08-7）
 * - アプリの棚を開いたら、物語の「アプリの棚を開く」の手順を1回送る（`useOpened`）
 *
 * - 売る数は、帯の −・＋・「ぜんぶ」で選ぶ（食べた店と名所の写真は「ぜんぶ」を出さない。`sell4.ts` の `sellAll4`）。ボタンに合計のコイン
 * - 品のマスの下に名前と値段。まだ使えないアプリは錠と「◯◯で使える」を出し、値段を薄くする
 *
 * 口は確かめ台と同じ: `shop.buy {key, n: 1}`・`buff.use {app}`・`shop.sell {key, n}`。
 */

import { useState } from "react";
import { appBySlug } from "@/content/apps";
import type { Body4, Hobby4, View4 } from "../../api4";
import type { PlaceId4 } from "../../district";
import { useOpened } from "../../useOpened";
import { SELL_MAX4, sellAll4, sellBody4, sellCount4, sellRows4, type SellIn4 } from "../../sell4";
import { storeStart } from "../../story/now";
import { Tabs4 } from "../../ui/panel";
import { ItemCell4 } from "../../ui/ItemCell4";
import { Stars4 } from "../../ui/state";
import { foodPic4 } from "../../pics";
import { HOBBY_NAME4 } from "../table4";
import { CellName4, Count4x, Lock4, PickBar4, PlaceScreen4, Price4, useAct4, useKinds4, type PlaceNow4 } from "./facility4";
import { foodName4, lookOf4 } from "./look4";
import { GuideTo4 } from "../../ui/guide4";
import { lockLine4 } from "../../Menu4";

/** アプリのバフ1つ（`functions/src/game/v4/shop.ts` の `BuffView4`） */
type Buff4 = {
  app: string;
  hobby: Hobby4;
  on: "trip" | "seat" | "shot";
  /** 効く施設（`functions/src/game/v4/shop.ts` の `BUFF_PLACES4`。前の口は返さない） */
  places?: readonly PlaceId4[];
  price: number;
  uses: number;
  open: boolean;
  have: number;
  active: { at: number; left: number; trip: string | null } | null;
};
/** 売店の欄（`shop.ts` の `ShopView4`） */
type Shop4 = {
  foods: { key: string; food: string; price: number; have: number }[];
  bought: { n: number };
  sold: { coins: number };
  buffs: Buff4[];
};

/** 効き目の1行（数は口が返した回数） */
function effect(b: Buff4): string {
  if (b.on === "trip") return "次の旅で、めずらしい物が見つかりやすくなる";
  if (b.on === "shot") return `${b.uses}回ぶん、撮る機会が減らない`;
  return `${b.uses}回ぶん、空いた席にすぐ次のお店が入る`;
}

type Tab = "buy" | "sell";
const TABS: readonly { id: Tab; label: string }[] = [
  { id: "buy", label: "買う" },
  { id: "sell", label: "売る" },
];

export default function Store4({ view, busy, send, api, notice, onBack, onRoute }: PlaceNow4) {
  const shop = (view as View4 & { shop?: Shop4 }).shop;
  const act0 = useAct4(send, notice);
  /** この画面を開いてから売ったか（売り切った人に「まだ持っていないよ」と言わない） */
  const [sold, setSold] = useState(false);
  /* 売った・使ったは知らせで返す（買った品は島の画面の返事が「品 +1」で返す） */
  const act = async (body: Body4) => {
    const r = await act0(body);
    if (!r.ok) return r;
    const paid = r.got?.sold as { coins: number } | undefined;
    const used = r.got?.used as { app: string } | undefined;
    if (paid) setSold(true);
    if (paid) notice({ text: `コイン +${paid.coins.toLocaleString("ja-JP")}`, art: "/game/ui/coin.webp" });
    if (used) notice({ text: `${appBySlug(used.app)?.name ?? "アプリ"}を使った`, art: appBySlug(used.app)?.logo ?? null, tone: "done" });
    return r;
  };
  /* アプリの棚を開いたとき、物語のいまの手順が「アプリの棚を開く」なら1回送る（`open4.ts`） */
  useOpened("buffs", view.story, api.act, !!shop);
  /*
   * 物語の売る手順（第4話「売店で、あまったものを売る」・第6話の素材を売る）なら「売る」の札で、売る品を選んだ形で開く
   * （画面の下の1つのボタンが「売る」。VU-43）。前は「買う」の札で開き、帯の手順と板の中身が食い違って進めなかった
   * （通しのプレイ 2026-12-15。`story/now.ts` の `storeStart`）
   */
  /* 物語の手順で売店の品を買わせない（足りない材料の案内は採集の場所へ。`now.ts` の `dishShort`・`gatherLead`） */
  /* 売れる行（絵の引けない品は出さない。VU-10） */
  const rows = sellRows4(view as View4 & SellIn4)
    .map((r) => ({ r, look: lookOf4(r.key, view) }))
    .filter((x) => !!x.look.art);
  const kinds = useKinds4(rows, (x) => x.r.key);
  const [start] = useState(() =>
    storeStart(
      view.story ?? null,
      rows.map((x) => x.r),
    ),
  );
  const [tab, setTab] = useState<Tab>(start.tab);
  const [pick, setPick] = useState<string | null>(start.pick);
  /** 買う数・売る数（品を選び直したら1つに戻す） */
  const [count, setCount] = useState(1);
  const choose = (key: string | null) => {
    setPick(key);
    setCount(1);
  };
  const turn = (t: Tab) => {
    setTab(t);
    choose(null);
  };

  if (!shop) {
    return (
      <PlaceScreen4 place="store" title="売店" help="shop" onBack={onBack}>
        <GuideTo4 g={{ why: "empty", line: "いまは開いていません。少し待ってから来てね", go: { home: true } }} view={view} onRoute={onRoute} onHome={onBack} />
      </PlaceScreen4>
    );
  }

  const names = view.travel?.names?.foods;
  const foods = shop.foods.filter((f) => !!foodPic4(f.food));
  const buffs = shop.buffs.filter((b) => !!appBySlug(b.app)?.logo);

  let main = null;
  if (tab === "buy" && pick) {
    const f = foods.find((x) => x.key === pick);
    const b = buffs.find((x) => `b:${x.app}` === pick);
    if (f) {
      /* いまのコインで買える数まで選べる（買ったら1つに戻す。続けて押して、同じ数をもう一度買わない） */
      const most = Math.min(Math.floor(view.coins / f.price), SELL_MAX4);
      const n = sellCount4(count, Math.max(1, most));
      main = (
        <PickBar4
          art={foodPic4(f.food)}
          name={foodName4(f.food, names)}
          sub={
            <>
              <Price4 n={f.price} />
              <span>持っている {f.have}</span>
            </>
          }
          count={most > 1 ? <Count4x n={n} max={most} all={false} onChange={setCount} /> : null}
          action={
            <button type="button" className="u4-btn" data-spend4="" aria-label={most < 1 ? undefined : `${n}つ買う ${n * f.price}コイン`} disabled={busy || most < 1} onClick={() => void act({ type: "shop.buy", key: f.key, n }).then((r) => r.ok && setCount(1))}>
              {most < 1 ? (
                "コイン不足"
              ) : (
                <>
                  買う <Price4 n={n * f.price} />
                </>
              )}
            </button>
          }
        />
      );
    } else if (b) {
      const app = appBySlug(b.app);
      const canUse = b.open && b.have > 0 && !b.active;
      const buyBtn = (
        <button
          type="button"
          className={canUse ? "u4-btn is-sub" : "u4-btn"}
          data-spend4=""
          disabled={busy || !b.open || view.coins < b.price}
          onClick={() => void act({ type: "shop.buy", key: `b:${b.app}`, n: 1 })}
        >
          {b.open && view.coins < b.price ? "コイン不足" : "買う"}
        </button>
      );
      main = (
        <PickBar4
          app
          art={app?.logo ?? null}
          name={app?.name ?? b.app}
          sub={
            <>
              <Price4 n={b.price} />
              <span>{!b.open ? `${HOBBY_NAME4[b.hobby]}は、${lockLine4(view, b.hobby)}` : b.active ? "いま効いています" : effect(b)}</span>
              {/* 別の画面で開く（同じ画面で開くと、遊んでいた島が閉じて読み込みからになる） */}
              <a href={`/apps/${b.app}`} target="_blank" rel="noopener">
                アプリの紹介
              </a>
            </>
          }
          extra={canUse ? buyBtn : null}
          action={
            canUse ? (
              <button type="button" className="u4-btn" data-spend4="" disabled={busy} onClick={() => void act({ type: "buff.use", app: b.app })}>
                使う
              </button>
            ) : (
              buyBtn
            )
          }
        />
      );
    }
  } else if (tab === "sell" && pick) {
    const x = rows.find((y) => y.r.key === pick);
    if (x) {
      const n = sellCount4(count, x.r.n);
      const sell = async () => {
        const r = await act(sellBody4(x.r, n));
        if (r.ok) setCount(1);
      };
      main = (
        <PickBar4
          art={x.look.art}
          name={x.look.name}
          sub={
            <>
              <Price4 n={x.r.value} />
              {x.r.kind === "food" ? null : <Stars4 n={x.r.star} size={14} inline />}
              <span>持っている {x.r.n}</span>
            </>
          }
          count={x.r.n > 1 ? <Count4x n={n} max={Math.min(x.r.n, SELL_MAX4)} all={sellAll4(x.r)} onChange={setCount} /> : null}
          action={
            <button type="button" className="u4-btn" data-spend4="" aria-label={`${n}つ売る ${n * x.r.value}コイン`} disabled={busy} onClick={() => void sell()}>
              売る <Price4 n={n * x.r.value} />
            </button>
          }
        />
      );
    }
  }

  return (
    <PlaceScreen4 place="store" title="売店" help="shop" coins={view.coins} onBack={onBack} main={main} but={{ moment: true }}>
      <Tabs4 tabs={TABS} value={tab} onChange={turn} label="売店" />
      {tab === "buy" ? (
        <>
          <h3 className="pl4-h">食材</h3>
          <ul className="u4-grid" aria-label="食材">
            {foods.map((f) => (
              <li key={f.key} className="pl4-cell">
                <ItemCell4 art={foodPic4(f.food)!} name={`${foodName4(f.food, names)} ${f.price}コイン`} selected={pick === f.key} onClick={() => choose(f.key)} />
                <CellName4 name={foodName4(f.food, names)} />
                <Price4 n={f.price} />
              </li>
            ))}
          </ul>
          <h3 className="pl4-h">アプリの棚</h3>
          <ul className="u4-grid" aria-label="アプリの棚" data-shelf="apps">
            {buffs.map((b) => (
              <li key={b.app} className={b.open ? "pl4-cell" : "pl4-cell is-locked"}>
                <ItemCell4
                  art={appBySlug(b.app)!.logo!}
                  name={`${appBySlug(b.app)?.name ?? b.app} ${b.price}コイン`}
                  n={b.have}
                  dim={!b.open}
                  selected={pick === `b:${b.app}`}
                  onClick={() => choose(`b:${b.app}`)}
                />
                {b.open ? null : <Lock4 />}
                <span className="pl4-names">
                  <CellName4 name={appBySlug(b.app)?.name ?? b.app} />
                  {b.open ? null : <span className="pl4-need">{HOBBY_NAME4[b.hobby]}で使える</span>}
                </span>
                <Price4 n={b.price} />
              </li>
            ))}
          </ul>
        </>
      ) : rows.length ? (
        <>
          {kinds.tabs}
          <ul className="u4-grid" aria-label="売る">
            {kinds.shown.map(({ r, look }) => (
              <li key={r.key} className="pl4-cell">
                <ItemCell4 art={look.art!} name={`${look.name} ${r.value}コイン`} n={r.n} star={r.kind === "food" ? 0 : r.star} selected={pick === r.key} onClick={() => choose(r.key)} />
                <CellName4 name={look.name} />
                <Price4 n={r.value} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <GuideTo4 g={{ why: "empty", line: sold ? "ぜんぶ売れたよ。また拾ったら持ってきてね" : "売れる物は、まだ持っていないよ。島で食材を拾ってみよう", go: { to: "gather" } }} view={view} onRoute={onRoute} onHome={onBack} />
      )}
    </PlaceScreen4>
  );
}
