"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、売店とアプリのバフの欄。**（#1772。`/me/game-v4` だけが使う）
 *
 * 口が返す `shop`（`functions/src/game/v4/shop.ts` の `shopView`）を並べ、本物の操作を送る:
 * 食材とバフの品を買う（`shop.buy`）・バフを使う（`buff.use`）・動画素材を売る（`shop.sell`）。
 * 食材と料理を売る欄はクッキングの欄（`CookBench`）にある。
 *
 * - **アプリの名前・紹介・アイコンは `content/apps.ts` から引く**（V-D04-1。ここに字を書き写さない）。
 *   アプリの紹介のページ（`/apps/<slug>`）への入口を置く（V-D04-6。インストールは求めない）
 * - 効いているバフは、残りの回数（旅のバフは付いた旅枠）を出す。効く趣味が開いていなければ、買う・使うを押せない
 * - 撮影の機会のバフ（`nanikore`）の効き目を読む名所写真家（段7）が入るまでは、「名所写真家の撮影ができたら効きます」と出す
 *   （口が名所写真家の欄 `photo` を返すようになったら、出さない）
 *
 * 遊ぶ島の画面ではない。運営とテスターが、決まりどおりに買えて効くかを本物の口で見るための台。
 */

import { appBySlug } from "@/content/apps";
import type { Hobby4, Res4, View4 } from "./api4";
import { foodName } from "./GatherBench";
import { Stars } from "./ui";
import "./shop4.css";

/** バフ1つ（`shop.ts` の `BuffView4`） */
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
export type Shop4 = {
  foods: { key: string; food: string; price: number; have: number }[];
  bought: { n: number; cap: number };
  sold: { coins: number; cap: number };
  buffs: Buff4[];
  media: { key: string; dish: string; name: string; star: number; n: number; value: number }[];
};

const HOBBY: Record<string, string> = { travel: "旅歩き", gourmet: "美食家", photo: "名所写真家" };

/** 効き目を1行に（数は口が返した回数） */
function effect(b: Buff4): string {
  if (b.on === "trip") return "次に出す旅1回、珍品を持ち帰りやすくなる";
  if (b.on === "shot") return `撮影の機会が ${b.uses} 回ぶん減らない`;
  return `${b.uses} 回ぶん、入った席にすぐ次の店が入る`;
}

/** 効いている様子を1行に */
function state(b: Buff4): string | null {
  if (!b.active) return null;
  if (b.on === "trip") {
    return b.active.trip ? `旅枠 ${b.active.trip.replace(/^\D+/, "")} の旅に付いています` : "次に出す旅に付きます";
  }
  return `効いています（あと ${b.active.left} 回）`;
}

const appName = (slug: string) => appBySlug(slug)?.name ?? slug;

/** 売店の操作で起きたことを1行に（確かめ台の上の知らせ） */
export function shopLine(got: Record<string, unknown> | undefined): string | null {
  const b = got?.bought as { key: string; n: number; coins: number } | undefined;
  if (b) {
    const what = b.key.startsWith("b:") ? appName(b.key.slice(2)) : foodName(b.key.replace(/^m:/, ""));
    return `${what}を ${b.n} つ買いました（コイン −${b.coins}）`;
  }
  const u = got?.used as { app: string } | undefined;
  if (u) return `${appName(u.app)}を使いました`;
  const sold = got?.sold as { key: string; n: number; coins: number } | undefined;
  if (sold?.key.startsWith("v:")) return `動画素材を売りました（コイン +${sold.coins}）`;
  return null;
}

type Props = {
  v: View4;
  busy: boolean;
  /** 送って、口の答えを返す */
  onSend: (body: { type: string } & Record<string, unknown>) => Promise<Res4>;
};

export default function ShopBench({ v, busy, onSend }: Props) {
  const shop = (v as View4 & { shop?: Shop4 }).shop;
  if (!shop) return null;
  /* 名所写真家の欄（段7）が口から返るまでは、撮影の機会のバフの効き目を読む遊びが無い */
  const photoLive = "photo" in (v as Record<string, unknown>);
  const capLeft = shop.bought.cap - shop.bought.n;

  return (
    <section className="lv4-card sh4" aria-labelledby="sh4-h">
      <h2 id="sh4-h" className="lv4-h">売店</h2>

      <h3 className="sh4-h">アプリのバフ</h3>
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
              {b.on === "shot" && !photoLive ? <p className="lv4-sub sh4-later">名所写真家の撮影ができたら効きます</p> : null}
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
      <p className="lv4-sub">今日買った食材 {shop.bought.n} / {shop.bought.cap}</p>
      <ul className="sh4-foods">
        {shop.foods.map((f) => (
          <li key={f.key}>
            <span className="sh4-grow">
              <b>{foodName(f.food)}</b>
              <span className="lv4-sub">持っている {f.have}</span>
            </span>
            <button type="button" className="lv4-btn" disabled={busy || capLeft < 1 || v.coins < f.price}
              onClick={() => void onSend({ type: "shop.buy", key: f.key, n: 1 })}>
              買う {f.price}
            </button>
          </li>
        ))}
      </ul>

      <h3 className="sh4-h">素材を売る</h3>
      <p className="lv4-sub">今日の買い取り {shop.sold.coins} / {shop.sold.cap} コイン</p>
      {shop.media.length ? (
        <ul className="sh4-foods">
          {shop.media.map((m) => (
            <li key={m.key}>
              <span className="sh4-grow">
                <b>{m.name}の動画素材</b> ×{m.n}
                <Stars n={m.star} size={12} />
              </span>
              <button type="button" className="lv4-btn" disabled={busy || shop.sold.coins + m.value > shop.sold.cap}
                onClick={() => void onSend({ type: "shop.sell", key: m.key, n: 1 })}>
                売る {m.value}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="lv4-sub">売れる素材はまだありません。</p>
      )}
    </section>
  );
}
