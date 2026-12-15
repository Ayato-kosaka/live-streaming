"use client";

/**
 * **ペットの家の画面。**（VU-60・VU-61。仕組みは `docs/island-game-v4.md` 15章 V-C08）
 *
 * 全画面。上にペットの家のイラスト。札は「うちの子」「迎える」の2つ（迎えた子がいなければ「迎える」だけ）。
 *
 * - **うちの子**: 迎えた子の絵（大きく）と様子（なかよし度・おなか・元気）、世話の5つ（なでる・お風呂・遊ぶ・芸・
 *   散歩。単色の図）、**ご飯は料理の絵の格子から選ぶ**（持ち物と同じマス `ItemCell4`。`<select>` を使わない）。
 *   主役のボタンは「◯◯をあげる」の1つ（VU-7）
 * - **迎える**: 配信で出会った子の絵の格子から選び、主役のボタン「迎える」→ 手放せないことを一言添えて確かめる
 * - 画面が送るのは「どの子に、何をするか」だけ（`pet.care`・`pet.feed`・`pet.adopt`）。数は口が返した値を出すだけ
 * - 見出しに習熟度・経験値の数を出さない（VU-61）。ペットの経験値は島の画面の知らせで返す。なかよし度の増えた分と
 *   覚えた芸は、子の絵の上の一言で返す
 */

import { useState, type ReactNode } from "react";
import { recipeBySlug } from "@/content/recipes";
import { UI_ART, gameSize } from "../../../art";
import { Help4 } from "../../Help4";
import { placeOf } from "../../district";
import { dishPic4 } from "../../pics";
import type { Api4, Body4, Res4, View4 } from "../../api4";
import { ItemCell4 } from "../../ui/ItemCell4";
import { FullScreen4, Tabs4 } from "../../ui/panel";
import { Done4, Meter4 } from "../../ui/state";
import { placeArt4 } from "../table4";
import { why4 } from "../reply4";
import { Act4, Front4, useNow4 } from "./Front4";
import { Mark4, type Mark4Key } from "./Marks4";
import { clock4, petHouseOf, type Care4, type PetHouse4View, type PetOne4 } from "./fields4";
import "../../ui/ui4.css";
import "./front4.css";
import "./pethouse4.css";

/** 世話の名前と図（V-C08-1。ご飯はご飯の段） */
const CARE: Record<Care4, { label: string; mark: Mark4Key }> = {
  pet: { label: "なでる", mark: "pet" },
  bath: { label: "お風呂", mark: "bath" },
  play: { label: "遊ぶ", mark: "play" },
  trick: { label: "芸", mark: "trick" },
  walk: { label: "散歩", mark: "walk" },
};

const WHY: Record<string, string> = {
  "not-now": "まだできません。少ししてから、もう一度ね。",
  energy: "元気が足りません。少し休ませてあげてね。",
  full: "おなかがいっぱいです。",
  "not-food": "その料理は、ご飯にできません。",
  "not-dex": "作ったことのある料理だけ、ご飯にできます。",
  "no-pet": "その子はいません。",
  already: "もう迎えています。",
  cap: "いまは、これ以上迎えられません。",
};
const whyOf = (why: string) => WHY[why] ?? why4(why);

const petArt = (art: string | null) => (art ? (gameSize(art)?.src ?? null) : null);
const dishName = (id: string) => recipeBySlug(id)?.name ?? id;

/** 世話のあとの一言（子の絵の上） */
function cheerOf(r: Res4, p: PetHouse4View): string | null {
  if (!r.ok) return null;
  const got = r.got as Record<string, unknown> | undefined;
  const a = got?.adopted as { pet: string } | undefined;
  if (a) return `${p.shop.find((x) => x.id === a.pet)?.name ?? ""}が家族になった！`;
  const c = (got?.cared ?? got?.fed) as { kind: string; bond: number; trick: string | null } | undefined;
  if (!c) return null;
  if (c.trick) return `「${p.trickNames.find((t) => t.id === c.trick)?.name ?? ""}」を覚えた！`;
  return c.bond > 0 ? `なかよし度 +${c.bond}` : "うれしそう！";
}

type Tab = "home" | "adopt";

export default function PetHouse4({ view, api, onBack }: { view: View4; api: Api4; onBack: () => void }) {
  const p = petHouseOf(view);
  const now = useNow4(30_000);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [cheer, setCheer] = useState<{ pet: string; text: string; n: number } | null>(null);
  const [tab, setTab] = useState<Tab | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [dish, setDish] = useState<string | null>(null);
  const [cand, setCand] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const title = placeOf("petshop")?.name ?? "ペットの家";
  const art = placeArt4("petshop");
  const head = (body: ReactNode) => (
    <FullScreen4 title={title} onBack={onBack} help={<Help4 id="pet" />} id="pet">
      {body}
    </FullScreen4>
  );
  if (!p) return null;
  if (!p.open) {
    return head(
      <>
        <Front4 art={art} tone="garden" />
        <p className="fr4-empty">ペットを始めると、ここで子を迎えられるよ。</p>
      </>,
    );
  }

  const send = async (body: Body4, pet: string | null) => {
    setBusy(true);
    try {
      const r = await api.act(body);
      const next = (r.me ? petHouseOf(r.me) : null) ?? p;
      setMsg(r.ok ? null : whyOf(r.why));
      const line = cheerOf(r, next);
      if (line && pet) setCheer((c) => ({ pet, text: line, n: (c?.n ?? 0) + 1 }));
      return r;
    } finally {
      setBusy(false);
      setAsking(false);
    }
  };

  const shown: Tab = p.pets.length ? (tab ?? "home") : "adopt";
  const one: PetOne4 | null = p.pets.find((x) => x.id === who) ?? p.pets[0] ?? null;
  const tabs = p.pets.length ? (
    <Tabs4
      label="ペットの家"
      tabs={[
        { id: "home", label: "うちの子" },
        { id: "adopt", label: "迎える" },
      ]}
      value={shown}
      onChange={(t) => {
        setTab(t);
        setMsg(null);
      }}
    />
  ) : null;

  /* ---------------------------------------------------------------- 迎える */
  if (shown === "adopt" || !one) {
    const open = p.shop.filter((s) => petArt(s.art));
    const pickNow = open.find((s) => s.id === cand && !s.adopted) ?? open.find((s) => !s.adopted) ?? null;
    const price = p.price;
    const why = msg ?? (price === null ? "いまは、これ以上迎えられません。ペットの習熟度が上がると、もう1匹迎えられるよ。" : view.coins < price ? "コインが足りません。" : null);
    return head(
      <>
        <Front4 art={art} tone="garden" />
        {tabs}
        <ul className="pt5-shop">
          {open.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className={s.adopted ? "pt5-cand is-home" : "pt5-cand"}
                aria-pressed={!s.adopted && pickNow?.id === s.id}
                aria-label={`${s.name}（${s.from}で出会った子）${s.adopted ? "・いっしょに暮らしています" : ""}`}
                onClick={() => !s.adopted && setCand(s.id)}
              >
                <span className="pt5-cand-art">
                  <img src={petArt(s.art)!} alt="" draggable={false} />
                </span>
                <b>{s.name}</b>
                <small>{s.from}で出会った子</small>
                {s.adopted ? <Done4 label="家族" /> : null}
              </button>
            </li>
          ))}
        </ul>
        <Act4 why={why}>
          {pickNow && price !== null ? (
            <button type="button" className="u4-btn" disabled={busy || view.coins < price} onClick={() => setAsking(true)}>
              迎える
              <span className="pt5-price">
                <img src={UI_ART.coin} alt="" width={22} height={22} />
                {price.toLocaleString("ja-JP")}
              </span>
            </button>
          ) : null}
        </Act4>
        {asking && pickNow && price !== null ? (
          <>
            <div className="fr4-ask-scrim" onClick={() => setAsking(false)} aria-hidden="true" />
            <div className="fr4-ask" role="dialog" aria-label={`${pickNow.name}を、家族に迎える？`}>
              <img src={petArt(pickNow.art)!} alt="" draggable={false} />
              <h3>{pickNow.name}を、家族に迎える？</h3>
              <p>一度迎えた子とは、ずっといっしょだよ。</p>
              <div className="fr4-btns">
                <button type="button" className="u4-btn is-sub" disabled={busy} onClick={() => setAsking(false)}>
                  やめておく
                </button>
                <button type="button" className="u4-btn" disabled={busy} onClick={() => void send({ type: "pet.adopt", pet: pickNow.id }, pickNow.id).then((r) => r.ok && setTab("home"))}>
                  迎える
                </button>
              </div>
            </div>
          </>
        ) : null}
      </>,
    );
  }

  /* ---------------------------------------------------------------- うちの子 */
  const src = petArt(one.art);
  const dishes = p.dishes.filter((d) => dishPic4(d.dish));
  const chosen = dishes.find((d) => d.key === dish) ?? dishes[0] ?? null;
  const trickName = (id: string) => p.trickNames.find((t) => t.id === id)?.name ?? "";
  const feedWhy = !dishes.length ? "あげられる料理がありません。宿の台所で作ってきてね。" : !one.full.room ? `${one.name}は、おなかがいっぱい。` : null;
  const c = cheer && cheer.pet === one.id ? cheer : null;

  return head(
    <>
      <Front4 art={art} tone="garden" />
      {tabs}
      {p.pets.length > 1 ? (
        <ul className="pt5-who" aria-label="うちの子">
          {p.pets.map((x) => (
            <li key={x.id}>
              <button type="button" className="pt5-who-b" aria-pressed={x.id === one.id} aria-label={x.name} onClick={() => setWho(x.id)}>
                {petArt(x.art) ? <img src={petArt(x.art)!} alt="" draggable={false} /> : null}
                {x.full.low ? <span className="u4-dot" aria-hidden="true" /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <section className="pt5-pet" aria-label={one.name}>
        <div className="pt5-stage">
          <span className="pt5-rug" aria-hidden="true" />
          {src ? <img key={c?.n ?? 0} className={c ? "pt5-art is-happy" : "pt5-art"} src={src} alt="" draggable={false} /> : <span className="pt5-art is-wait" />}
          {c ? (
            <span key={`c${c.n}`} className="pt5-cheer" role="status">
              {c.text}
            </span>
          ) : null}
        </div>
        <div className="pt5-name">
          <h3>{one.name}</h3>
          <span className={one.full.low ? "pt5-mood is-low" : "pt5-mood"}>{one.full.low ? "おなかがすいた…" : "ごきげん"}</span>
          <span className="pt5-bond" aria-label={`なかよし度 ${one.bond}`}>
            <Mark4 k="heart" size={18} />
            {one.bond}
          </span>
        </div>
        <dl className="pt5-meters">
          <div>
            <dt>おなか</dt>
            <dd>
              <Meter4 n={one.full.v} need={one.full.max} label="おなか" />
            </dd>
          </div>
          <div>
            <dt>元気</dt>
            <dd>
              <Meter4 n={one.energy.v} need={one.energy.max} label="元気" />
            </dd>
          </div>
        </dl>
      </section>

      <h3 className="fr4-h">お世話</h3>
      <ul className="pt5-cares">
        {one.cares.map((x) => {
          const wait = x.at !== null && x.at > now;
          const tired = one.energy.v < x.cost;
          const look = CARE[x.kind];
          if (!look) return null;
          return (
            <li key={x.kind}>
              <button type="button" className="pt5-care" disabled={busy || wait || tired} onClick={() => void send({ type: "pet.care", pet: one.id, kind: x.kind }, one.id)}>
                <span className="pt5-care-ico">
                  <Mark4 k={look.mark} size={26} />
                </span>
                <b>{look.label}</b>
                <small>{wait ? `${clock4(x.at as number)}から` : tired ? "元気がない" : " "}</small>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="pt5-tricks">
        <span className="pt5-tricks-k">
          <Mark4 k="trick" size={18} />
          芸
        </span>
        {one.tricks.learned.length ? (
          <ul>
            {one.tricks.learned.map((t) => (
              <li key={t}>{trickName(t)}</li>
            ))}
          </ul>
        ) : (
          <span className="pt5-tricks-none">まだ覚えていない</span>
        )}
      </div>
      {one.tricks.next ? (
        <div className="pt5-next">
          <span>つぎは「{trickName(one.tricks.next.id)}」</span>
          <Meter4 n={one.tricks.next.n} need={one.tricks.next.need} label={`つぎの芸「${trickName(one.tricks.next.id)}」の練習`} />
        </div>
      ) : null}

      <h3 className="fr4-h">ご飯</h3>
      {dishes.length ? (
        <ul className="u4-grid pt5-dishes">
          {dishes.map((d) => (
            <li key={d.key}>
              <ItemCell4 art={dishPic4(d.dish)!} name={dishName(d.dish)} n={d.n} star={d.star} selected={chosen?.key === d.key} onClick={() => setDish(d.key)} />
            </li>
          ))}
        </ul>
      ) : null}
      <Act4 why={msg ?? feedWhy}>
        {chosen ? (
          <button type="button" className="u4-btn" disabled={busy || !one.full.room} onClick={() => void send({ type: "pet.feed", pet: one.id, key: chosen.key }, one.id)}>
            <Mark4 k="feed" size={22} />
            {dishName(chosen.dish)}をあげる
          </button>
        ) : null}
      </Act4>
    </>,
  );
}
