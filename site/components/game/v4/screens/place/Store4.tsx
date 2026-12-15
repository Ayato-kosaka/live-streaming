"use client";

/**
 * **売店の画面。**（VU-60・VU-61・V-B07・V-D04。全画面。食材・料理・素材を売るのは、売店と市場の画面だけ）
 *
 * - 上に売店のイラスト。札は「買う」「売る」の2つ（ラベルはいつも付ける）
 * - 買う: 食材と、アプリの棚の品（アプリのバフ。名前・アイコン・紹介は `content/apps.ts`）を品のマスの格子で
 * - 売る: 持っている食材・料理・素材（動画と写真）を品のマスの格子で（行は `sell4.ts` の `sellRows4`。クッキングの欄の
 *   食材と料理を含む。物語の第4話の「売店で売る」がここで進む）
 * - マスを押して選ぶと、画面の下に選んだ品の帯が出て、そこの1つのボタンが一番の操作（VU-7）
 * - 1日の上限は、届いたときだけ「今日はおしまい」で伝える（数と仕組みを書かない。§6）
 * - アプリの棚を開いたら、物語の「アプリの棚を開く」の手順を1回送る（`useOpened`）
 *
 * 口は確かめ台と同じ: `shop.buy {key, n: 1}`・`buff.use {app}`・`shop.sell {key, n: 1}`。
 */

import { useState } from "react";
import { appBySlug } from "@/content/apps";
import type { Body4, Hobby4, View4 } from "../../api4";
import { useOpened } from "../../useOpened";
import { canSell4, sellBody4, sellRows4, type SellIn4 } from "../../sell4";
import { SHORT_PICK, dishShort, storeStart } from "../../story/now";
import { recipeBySlug } from "@/content/recipes";
import { cookOf4 } from "./useStoves4";
import { Tabs4 } from "../../ui/panel";
import { ItemCell4 } from "../../ui/ItemCell4";
import { Stars4 } from "../../ui/state";
import { dishPic4, foodPic4 } from "../../pics";
import { HOBBY_NAME4 } from "../table4";
import { PickBar4, PlaceScreen4, Price4, useAct4, type PlaceProps4 } from "./facility4";
import { foodName4, lookOf4 } from "./look4";

/** アプリのバフ1つ（`functions/src/game/v4/shop.ts` の `BuffView4`） */
type Buff4 = {
  app: string;
  hobby: Hobby4;
  on: "trip" | "seat" | "shot";
  price: number;
  uses: number;
  open: boolean;
  have: number;
  active: { at: number; left: number; trip: string | null } | null;
};
/** 売店の欄（`shop.ts` の `ShopView4`） */
type Shop4 = {
  foods: { key: string; food: string; price: number; have: number }[];
  bought: { n: number; cap: number };
  sold: { coins: number; cap: number };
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

export default function Store4({ view, busy, send, api, notice, onBack }: PlaceProps4) {
  const shop = (view as View4 & { shop?: Shop4 }).shop;
  const act0 = useAct4(send, notice);
  /* 売った・使ったは知らせで返す（買った品は島の画面の返事が「品 +1」で返す） */
  const act = async (body: Body4) => {
    const r = await act0(body);
    if (!r.ok) return r;
    const sold = r.got?.sold as { coins: number } | undefined;
    const used = r.got?.used as { app: string } | undefined;
    if (sold) notice({ text: `コイン +${sold.coins.toLocaleString("ja-JP")}`, art: "/game/ui/coin.webp" });
    if (used) notice({ text: `${appBySlug(used.app)?.name ?? "アプリ"}を使った`, art: appBySlug(used.app)?.logo ?? null, tone: "done" });
    return r;
  };
  /* アプリの棚を開いたとき、物語のいまの手順が「アプリの棚を開く」なら1回送る（`open4.ts`） */
  useOpened("buffs", view.story, api.act, !!shop);
  /*
   * 物語の売る手順（第4話「売店で、あまったものを売る」・第6話の素材を売る）なら「売る」の札で、売る品を選んだ形で開く
   * （画面の下の1つのボタンが「1つ売る」。VU-43）。前は「買う」の札で開き、帯の手順と板の中身が食い違って進めなかった
   * （通しのプレイ 2026-12-15。`story/now.ts` の `storeStart`）
   */
  /* 料理を作る手順の料理の材料が足りないときは、「買う」の札で足りない分をまとめて買う形で開く（`now.ts` の `dishShort`） */
  const have = (food: string) => view.bag?.items.find((x) => x.key === `m:${food}`)?.n ?? 0;
  const cookNow = cookOf4(view);
  const short = dishShort(view.story ?? null, cookNow?.recipes, have, (cookNow?.row ?? []).flatMap((r) => (r.play ? [r.play.recipe] : [])));
  /* 売れる行（絵の引けない品は出さない。VU-10） */
  const rows = sellRows4(view as View4 & SellIn4)
    .map((r) => ({ r, look: lookOf4(r.key, view) }))
    .filter((x) => !!x.look.art);
  const [start] = useState(() =>
    storeStart(
      view.story ?? null,
      rows.map((x) => x.r),
      short,
    ),
  );
  const [tab, setTab] = useState<Tab>(start.tab);
  const [pick, setPick] = useState<string | null>(start.pick);
  const turn = (t: Tab) => {
    setTab(t);
    setPick(null);
  };

  if (!shop) {
    return (
      <PlaceScreen4 place="store" title="売店" help="shop" onBack={onBack}>
        <p className="pl4-empty">いまは開いていません。少し待ってから来てね</p>
      </PlaceScreen4>
    );
  }

  const names = view.travel?.names?.foods;
  const foods = shop.foods.filter((f) => !!foodPic4(f.food));
  const buffs = shop.buffs.filter((b) => !!appBySlug(b.app)?.logo);
  const buyLeft = shop.bought.cap - shop.bought.n;

  let main = null;
  /* 手順の料理の足りない材料（売っている食材だけ）。まとめて1回で買う（一番の操作は1つ。VU-7） */
  const set = short
    ? short.short
        .map(([food, n]) => ({ f: foods.find((x) => x.food === food), n }))
        .filter((x): x is { f: (typeof foods)[number]; n: number } => !!x.f)
    : [];
  if (tab === "buy" && pick === SHORT_PICK && short && set.length) {
    const total = set.reduce((a, x) => a + x.f.price * x.n, 0);
    const count = set.reduce((a, x) => a + x.n, 0);
    const out = buyLeft < count;
    const buySet = async () => {
      for (const x of set) {
        const r = await act({ type: "shop.buy", key: x.f.key, n: x.n });
        if (!r.ok) return;
      }
      setPick(null);
    };
    main = (
      <PickBar4
        art={dishPic4(short.dish)}
        name="足りない材料"
        sub={
          <>
            <Price4 n={total} />
            <span>
              {recipeBySlug(short.dish)?.name ?? "料理"}の分: {set.map((x) => `${foodName4(x.f.food, names)}×${x.n}`).join("・")}
            </span>
          </>
        }
        action={
          <button type="button" className="u4-btn" disabled={busy || out || view.coins < total} onClick={() => void buySet()}>
            {out ? "今日はおしまい" : view.coins < total ? "コイン不足" : "買う"}
          </button>
        }
      />
    );
  } else if (tab === "buy" && pick) {
    const f = foods.find((x) => x.key === pick);
    const b = buffs.find((x) => `b:${x.app}` === pick);
    if (f) {
      const out = buyLeft < 1;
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
          action={
            <button type="button" className="u4-btn" disabled={busy || out || view.coins < f.price} onClick={() => void act({ type: "shop.buy", key: f.key, n: 1 })}>
              {out ? "今日はおしまい" : view.coins < f.price ? "コイン不足" : "買う"}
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
          disabled={busy || !b.open || view.coins < b.price}
          onClick={() => void act({ type: "shop.buy", key: `b:${b.app}`, n: 1 })}
        >
          買う
        </button>
      );
      main = (
        <PickBar4
          art={app?.logo ?? null}
          name={app?.name ?? b.app}
          sub={
            <>
              <Price4 n={b.price} />
              <span>{!b.open ? `${HOBBY_NAME4[b.hobby]}を始めると使えます` : b.active ? "いま効いています" : effect(b)}</span>
              <a href={`/apps/${b.app}`}>アプリの紹介</a>
            </>
          }
          extra={canUse ? buyBtn : null}
          action={
            canUse ? (
              <button type="button" className="u4-btn" disabled={busy} onClick={() => void act({ type: "buff.use", app: b.app })}>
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
      const ok = canSell4(x.r, shop.sold);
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
          action={
            <button type="button" className="u4-btn" disabled={busy || !ok} onClick={() => void act(sellBody4(x.r))}>
              {ok ? "1つ売る" : "今日はおしまい"}
            </button>
          }
        />
      );
    }
  }

  return (
    <PlaceScreen4 place="store" title="売店" help="shop" coins={view.coins} onBack={onBack} main={main}>
      <Tabs4 tabs={TABS} value={tab} onChange={turn} label="売店" />
      {tab === "buy" ? (
        <>
          <h3 className="pl4-h">食材</h3>
          <ul className="u4-grid" aria-label="食材">
            {foods.map((f) => (
              <li key={f.key} className="pl4-cell">
                <ItemCell4 art={foodPic4(f.food)!} name={`${foodName4(f.food, names)} ${f.price}コイン`} selected={pick === f.key} onClick={() => setPick(f.key)} />
                <Price4 n={f.price} />
              </li>
            ))}
          </ul>
          <h3 className="pl4-h">アプリの棚</h3>
          <ul className="u4-grid" aria-label="アプリの棚" data-shelf="apps">
            {buffs.map((b) => (
              <li key={b.app} className="pl4-cell">
                <ItemCell4
                  art={appBySlug(b.app)!.logo!}
                  name={`${appBySlug(b.app)?.name ?? b.app} ${b.price}コイン`}
                  n={b.have}
                  dim={!b.open}
                  selected={pick === `b:${b.app}`}
                  onClick={() => setPick(`b:${b.app}`)}
                />
                <Price4 n={b.price} />
              </li>
            ))}
          </ul>
        </>
      ) : rows.length ? (
        <ul className="u4-grid" aria-label="売る">
          {rows.map(({ r, look }) => (
            <li key={r.key} className="pl4-cell">
              <ItemCell4 art={look.art!} name={`${look.name} ${r.value}コイン`} n={r.n} star={r.kind === "food" ? 0 : r.star} selected={pick === r.key} onClick={() => setPick(r.key)} />
              <Price4 n={r.value} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="pl4-empty">売れる物は、まだ持っていないよ。島で食材を拾ってみよう</p>
      )}
    </PlaceScreen4>
  );
}
