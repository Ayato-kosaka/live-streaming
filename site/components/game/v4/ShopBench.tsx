"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、売店とアプリのバフの欄。**（#1772。`/me/game-v4` だけが使う）
 *
 * 口が返す `shop`（`functions/src/game/v4/shop.ts` の `shopView`）を並べ、本物の操作を送る:
 * 食材とバフの品を買う（`shop.buy`）・バフを使う（`buff.use`）・食材・料理・メディア素材・珍品を売る（`shop.sell`）。
 *
 * - **売店は食材・料理・メディア素材・珍品を買い取る**（V-B07-1）。食材と料理の行は口の `cook.foods`・`cook.dishes`
 *   （クッキングの板と同じ値・同じ `shop.sell`）から、メディア素材と珍品の行は `shop.media`・`shop.rares` から組む（`sell4.ts`）。
 *   物語の第4話の「売店で売る」（K-77 の `sellShop`）は、素材をまだ持っていない時期に来るため（#1810）
 *
 * - **アプリの名前・紹介・アイコンは `content/apps.ts` から引く**（V-D04-1。ここに字を書き写さない）。
 *   アプリの紹介のページ（`/apps/<slug>`）への入口を置く（V-D04-6。インストールは求めない）
 * - 効いているバフは、残りの回数（旅のバフは付いた旅枠）を出す。効く趣味が開いていなければ、買う・使うを押せない
 *
 * 遊ぶ島の画面ではない。運営とテスターが、決まりどおりに買えて効くかを本物の口で見るための台。
 */

import { appBySlug } from "@/content/apps";
import { nameOfKey4 } from "./name4";
import { dishName4 } from "./screens/place/look4";
import type { Hobby4, Res4, View4 } from "./api4";
import { foodName } from "./GatherBench";
import { sellBody4, sellRows4, soldOf4, type SellIn4, type SellRow4 } from "./sell4";
import { Stars } from "./ui";
import { Head4 } from "./Help4";
import { useOpened } from "./useOpened";
import "./shop4.css";

/** バフ1つ（`shop.ts` の `BuffView4`） */
type Buff4 = {
  app: string;
  hobby: Hobby4;
  on: "trip" | "eat" | "shot";
  price: number;
  uses: number;
  open: boolean;
  have: number;
  active: { at: number; left: number; trip: string | null } | null;
};

/** 売店の欄（`shop.ts` の `ShopView4`） */
export type Shop4 = {
  foods: { key: string; food: string; price: number; have: number }[];
  bought: { n: number; cap: number };
  sold: { coins: number; cap: number };
  buffs: Buff4[];
  media: { key: string; kind: "video" | "photo"; dish: string; name: string; star: number; n: number; value: number }[];
};

const HOBBY: Record<string, string> = { travel: "旅歩き", gourmet: "美食家", photo: "名所写真家" };

/** 効き目を1行に（数は口が返した回数） */
function effect(b: Buff4): string {
  if (b.on === "trip") return "次に出す旅1回、珍品を持ち帰りやすくなる";
  if (b.on === "shot") return `撮影の機会が ${b.uses} 回ぶん減らない`;
  return `${b.uses} 回ぶん、静かな通りの次の店が、すぐに火を入れる`;
}

/** 効いている様子を1行に */
function state(b: Buff4): string | null {
  if (!b.active) return null;
  if (b.on === "trip") {
    return b.active.trip ? `旅枠 ${b.active.trip.replace(/^\D+/, "")} の旅に付いています` : "次に出す旅に付きます";
  }
  return `効いています（あと ${b.active.left} 回）`;
}

const appName = (slug: string) => nameOfKey4(`b:${slug}`, slug);

/** 売る行の名前（食材・料理・メディア素材・珍品） */
function rowName(r: SellRow4, foods?: Record<string, string>): string {
  if (r.kind === "food") return foodName(r.food, foods);
  if (r.kind === "dish") return dishName4(r.dish);
  if (r.kind === "rare") return r.name;
  return `${r.name}の${r.media === "photo" ? "写真素材" : "動画素材"}`;
}

/**
 * 売店の操作で起きたことを1行に（確かめ台の上の知らせ）。
 * @param got 口の答えの `got`
 * @param foods 地域の素材の名前（口の `travel.names.foods`。無ければ食材の表の名前だけ）
 */
export function shopLine(got: Record<string, unknown> | undefined, foods?: Record<string, string>): string | null {
  const b = got?.bought as { key: string; n: number; coins: number } | undefined;
  if (b) {
    const what = b.key.startsWith("b:") ? appName(b.key.slice(2)) : foodName(b.key.replace(/^m:/, ""));
    return `${what}を ${b.n} つ買いました（コイン −${b.coins}）`;
  }
  const u = got?.used as { app: string } | undefined;
  if (u) return `${appName(u.app)}を使いました`;
  const sold = got?.sold as { key: string; n: number; coins: number } | undefined;
  const what = sold ? soldOf4(sold.key) : null;
  if (!sold || !what) return null;
  const name =
    what.kind === "food" ? foodName(what.id, foods) : what.kind === "dish" ? dishName4(what.id) : what.kind === "rare" ? nameOfKey4(sold.key, what.id) : what.kind === "photo" ? "写真素材" : "動画素材";
  return `${name}を売りました（コイン +${sold.coins}）`;
}

type Props = {
  v: View4;
  busy: boolean;
  /** 送って、口の答えを返す */
  onSend: (body: { type: string } & Record<string, unknown>) => Promise<Res4>;
};

export default function ShopBench({ v, busy, onSend }: Props) {
  const shop = (v as View4 & { shop?: Shop4 }).shop;
  /* 売店（アプリの棚）を開いたとき、物語のいまの手順が「アプリの棚を開く」なら1回送る（`open4.ts`） */
  useOpened("buffs", v.story, onSend, !!shop);
  if (!shop) return null;
  const rows = sellRows4(v as View4 & SellIn4);
  const names = v.travel?.names?.foods;
  const group = (kind: SellRow4["kind"], label: string) => {
    const list = rows.filter((r) => r.kind === kind);
    if (!list.length) return null;
    return (
      <>
        <h4 className="sh4-sub">{label}</h4>
        <ul className="sh4-foods">
          {list.map((r) => (
            <li key={r.key}>
              <span className="sh4-grow">
                <b>{rowName(r, names)}</b> ×{r.n}
                {r.kind === "food" || r.kind === "rare" ? null : <Stars n={r.star} size={12} />}
              </span>
              <button type="button" className="lv4-btn" disabled={busy} onClick={() => void onSend(sellBody4(r))}>
                売る {r.value}
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  };

  return (
    <section className="lv4-card sh4" aria-labelledby="sh4-h">
      <Head4 id="sh4-h" help="shop">売店</Head4>

      <h3 className="sh4-h">アプリの棚</h3>
      <ul className="sh4-buffs">
        {shop.buffs.map((b) => {
          const a = appBySlug(b.app);
          const on = state(b);
          return (
            <li key={b.app} className={`sh4-buff${b.active ? " is-on" : ""}${b.open ? "" : " is-locked"}`}>
              <div className="sh4-app">
                {a?.logo ? <img src={a.logo} alt="" width={48} height={48} loading="lazy" /> : null}
                <div className="sh4-app-t">
                  <b>{a?.name ?? b.app}</b>
                  <span className="sh4-tag">{HOBBY[b.hobby] ?? b.hobby}</span>
                </div>
              </div>
              <p className="sh4-eff">{effect(b)}</p>
              {a?.tagline ? <p className="lv4-sub sh4-tagline">{a.tagline}</p> : null}
              {on ? <p className="sh4-state" role="status">{on}</p> : null}
              {!b.open ? <p className="lv4-sub">{HOBBY[b.hobby] ?? b.hobby}が開くと買えます</p> : null}
              <div className="sh4-row">
                <span className="sh4-have">持っている {b.have}</span>
                <button type="button" className="lv4-btn" disabled={busy || !b.open || v.coins < b.price}
                  onClick={() => void onSend({ type: "shop.buy", key: `b:${b.app}`, n: 1 })}>
                  買う {b.price}
                </button>
                <button type="button" className="lv4-btn is-gold" disabled={busy || !b.open || b.have < 1 || !!b.active}
                  onClick={() => void onSend({ type: "buff.use", app: b.app })}>
                  使う
                </button>
              </div>
              <a className="sh4-link" href={`/apps/${b.app}`}>アプリの紹介</a>
            </li>
          );
        })}
      </ul>

      <h3 className="sh4-h">食材を買う</h3>
      <p className="lv4-sub">今日買った食材 {shop.bought.n}</p>
      <ul className="sh4-foods">
        {shop.foods.map((f) => (
          <li key={f.key}>
            <span className="sh4-grow">
              <b>{foodName(f.food)}</b>
              <span className="lv4-sub">持っている {f.have}</span>
            </span>
            <button type="button" className="lv4-btn" disabled={busy || v.coins < f.price}
              onClick={() => void onSend({ type: "shop.buy", key: f.key, n: 1 })}>
              買う {f.price}
            </button>
          </li>
        ))}
      </ul>

      <h3 className="sh4-h">売る</h3>
      <p className="lv4-sub">今日の買い取り {shop.sold.coins} コイン</p>
      {rows.length ? (
        <>
          {group("food", "食材")}
          {group("dish", "料理")}
          {group("media", "素材")}
          {group("rare", "珍品")}
        </>
      ) : (
        <p className="lv4-sub">売れるものはまだありません。</p>
      )}
    </section>
  );
}
