"use client";

/**
 * **ペットの家の画面。**（VU-60・VU-61。仕組みは `docs/island-game-v4.md` 15章 V-C08）
 *
 * 施設の画面の型（`facility4.tsx` の `PlaceScreen4`。乗り場・台所と同じ）。「迎える」は上にペットの家のイラスト、「うちの子」は
 * 子の絵のうしろにペットの家のイラスト。札は「うちの子」「迎える」の2つ（迎えた子がいなければ「迎える」だけ）。断りは知らせで1行返す（`ui/notice.tsx`）。
 *
 * - 子の絵は大きい絵（`/game/pet/lg/<名>.webp`。背480）。背160の元の絵は島の歩きとアラートのまま
 *
 * - **うちの子**: 迎えた子の絵（大きく）となかよし度、すぐ下に世話の5つ（なでる・お風呂・遊ぶ・芸・散歩。単色の図。
 *   送らずに押せる所に置く。#410）、様子（おなか・元気）、**ご飯は料理の絵の格子から選ぶ**（持ち物と同じマス `ItemCell4`。`<select>` を使わない）。
 *   主役のボタンは「◯◯をあげる」の1つ（VU-7）
 * - **迎える**: 配信で出会った子の絵の格子から選び、主役のボタン「迎える」→ 手放せないことを一言添えて確かめる
 * - **迎えた子は、すぐには家にいない**（その子の物語を終えると来る。V-C09-1）。迎えた直後は「会いに行こう」の札を出し、来るまでは
 *   印を「これから会う子」にして、次にすること（会いに行く）をここから追えるようにする。前は 600 コイン払ったあと一覧のままで、
 *   印は「家族」、その子はどこにもいなかった
 * - 画面が送るのは「どの子に、何をするか」だけ（`pet.care`・`pet.feed`・`pet.adopt`）。数は口が返した値を出すだけ
 * - 見出しに習熟度・経験値の数を出さない（VU-61）。ペットの経験値は島の画面の知らせで返す。なかよし度の増えた分と
 *   覚えた芸は、子の絵の上の一言で返す
 */

import { useEffect, useState, type ReactNode } from "react";
import { recipeBySlug } from "@/content/recipes";
import { gameSize } from "../../../art";
import { placeOf } from "../../district";
import { dishPic4 } from "../../pics";
import type { Body4, Res4 } from "../../api4";
import { InnerBack4 } from "../../ui/inner4";
import { ItemCell4 } from "../../ui/ItemCell4";
import { Reading4 } from "../../ui/layer4";
import { Modal4 } from "../../ui/modal4";
import { Tabs4 } from "../../ui/panel";
import { Done4, Meter4 } from "../../ui/state";
import { Bought4, CellName4, PickBar4, PlaceScreen4, Price4, whyPlace4, type PlaceProps4 } from "./facility4";
import { placeArt4 } from "../table4";
import { Mark4, type Mark4Key } from "./Marks4";
import { useNow4 } from "./Time4";
import { now4 } from "../../clock4";
import { boughtOf } from "../../story/bought";
import { writeFollow } from "../../story/follow";
import { clock4, petHouseOf, type Care4, type PetHouse4View, type PetOne4 } from "./fields4";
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
const whyOf = (why: string) => WHY[why] ?? whyPlace4(why);

/** 子の大きい絵（`pet-kuro` → `/game/pet/lg/kuro.webp`。背480）。`pet-` で始まらない絵は、絵の表の元の絵 */
const petArt = (art: string | null) => (!art ? null : art.startsWith("pet-") ? `/game/pet/lg/${art.slice(4)}.webp` : (gameSize(art)?.src ?? null));
const dishName = (id: string) => recipeBySlug(id)?.name ?? id;

/** 世話のあとの一言（子の絵の上） */
function cheerOf(r: Res4, p: PetHouse4View): string | null {
  if (!r.ok) return null;
  const got = r.got as Record<string, unknown> | undefined;
  const c = (got?.cared ?? got?.fed) as { kind: string; bond: number; trick: string | null } | undefined;
  if (!c) return null;
  if (c.trick) return `「${p.trickNames.find((t) => t.id === c.trick)?.name ?? ""}」を覚えた！`;
  return c.bond > 0 ? `なかよし度 +${c.bond}` : "うれしそう！";
}

type Tab = "home" | "adopt";

/** 世話の一言を出しておく長さ（`pethouse4.css` の `pt5-cheer` と同じ） */
const CHEER_MS = 2200;

export default function PetHouse4({ view, busy, send: post, notice, onBack }: PlaceProps4) {
  const p = petHouseOf(view);
  /* 札の「◯:◯◯から」の時刻ちょうどに押せるようにする（前は最大30秒、時刻を過ぎても灰色のままだった） */
  const soonest = Math.min(...(p?.pets ?? []).flatMap((x) => x.cares.map((c) => c.at ?? 0)).filter((at) => at > now4()), Infinity);
  const now = useNow4(30_000, Number.isFinite(soonest) ? soonest : null);
  const [cheer, setCheer] = useState<{ pet: string; text: string; n: number } | null>(null);
  const [tab, setTab] = useState<Tab | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [dish, setDish] = useState<string | null>(null);
  const [cand, setCand] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  /** いま迎えた子（「会いに行こう」の札を出す） */
  const [met, setMet] = useState<string | null>(null);
  /* 一言は時間で消す（動きの終わりが透明なのに任せると、動きを減らす設定の人には出たままになる） */
  useEffect(() => {
    if (!cheer) return;
    const id = window.setTimeout(() => setCheer(null), CHEER_MS);
    return () => window.clearTimeout(id);
  }, [cheer]);

  const title = placeOf("petshop")?.name ?? "ペットの家";
  const head = (body: ReactNode, main?: ReactNode, hero = true) => (
    <PlaceScreen4 place="petshop" title={title} help="pet" coins={view.coins} onBack={onBack} main={main} hero={hero}>
      {body}
    </PlaceScreen4>
  );
  if (!p) return null;
  if (!p.open) return head(<p className="pl4-empty">ペットを始めると、ここで子を迎えられるよ。</p>);

  /* 送って、断られたら知らせで1行（施設の型の `useAct4` と同じ。ペットだけの断りを足す）。うまくいけば子の絵の上に一言 */
  const send = async (body: Body4, pet: string | null) => {
    try {
      const r = await post(body);
      if (!r.ok) notice({ text: whyOf(r.why) });
      const next = (r.me ? petHouseOf(r.me) : null) ?? p;
      const line = cheerOf(r, next);
      if (line && pet) setCheer((c) => ({ pet, text: line, n: (c?.n ?? 0) + 1 }));
      return r;
    } finally {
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
      onChange={setTab}
    />
  ) : null;

  /* ---------------------------------------------------------------- 迎える */
  if (shown === "adopt" || !one) {
    const open = p.shop.filter((s) => petArt(s.art));
    const pickNow = open.find((s) => s.id === cand && !s.adopted) ?? open.find((s) => !s.adopted) ?? null;
    const price = p.price;
    /* もう上がらない人に「レベルが上がると」と言わない（段の終わり・みんな迎えた） */
    const nextLv = p.capAt ?? null;
    /* 迎えて、まだ家に来ていない子（その子の物語の途中） */
    const coming = boughtOf(view.story, "pet", now).flatMap((b) => {
      const s = p.shop.find((x) => x.id === b.id);
      return s && !p.pets.some((x) => x.id === b.id) ? [{ ...b, art: petArt(s.art), name: s.name }] : [];
    });
    const meet = (story: string) => {
      writeFollow(story);
      onBack();
    };
    const onWay = (id: string) => coming.some((x) => x.id === id);
    const friend = coming.find((x) => x.id === met) ?? null;
    const why = price === null ? (coming.length ? null : pickNow && nextLv ? `ペットのレベルが${nextLv}になると、もう1匹迎えられるよ。` : "みんな家族になったよ。うちの子と、いっしょに遊ぼう。") : view.coins < price ? "コインが足りません。" : null;
    return head(
      <>
        {tabs}
        <Bought4 rows={coming.map((x) => ({ ...x, go: { word: "会いに行く", run: () => meet(x.story) } }))} label="これから会う子" />
        <ul className="pt5-shop">
          {open.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className={s.adopted ? "pt5-cand is-home" : "pt5-cand"}
                aria-pressed={!s.adopted && pickNow?.id === s.id}
                aria-label={`${s.name}（${s.from}で出会った子）${onWay(s.id) ? "・これから会う子" : s.adopted ? "・いっしょに暮らしています" : ""}`}
                onClick={() => !s.adopted && setCand(s.id)}
              >
                <span className="pt5-cand-art">
                  <img src={petArt(s.art)!} alt="" draggable={false} />
                </span>
                <b>{s.name}</b>
                <small>{s.from}で出会った子</small>
                {onWay(s.id) ? <span className="pt5-soon">これから会う子</span> : s.adopted ? <Done4 label="家族" /> : null}
              </button>
            </li>
          ))}
        </ul>
        {asking && pickNow && price !== null ? (
          <>
            <Reading4 />
            <div className="st4-got-scrim" onClick={() => setAsking(false)} aria-hidden="true" />
            <div className="st4-got pt5-ask" role="dialog" aria-modal="true" aria-label={`${pickNow.name}を、家族に迎える？`}>
              <Modal4 />
              <InnerBack4 onClose={() => !busy && setAsking(false)} />
              <img src={petArt(pickNow.art)!} alt="" draggable={false} />
              <h3>{pickNow.name}を、家族に迎える？</h3>
              <p>一度迎えた子とは、ずっといっしょだよ。</p>
              <button type="button" className="u4-btn" disabled={busy} onClick={() => void send({ type: "pet.adopt", pet: pickNow.id }, pickNow.id).then((r) => r.ok && setMet(pickNow.id))} autoFocus>
                迎える
              </button>
              <button type="button" className="u4-btn is-sub" disabled={busy} onClick={() => setAsking(false)}>
                やめておく
              </button>
            </div>
          </>
        ) : null}
        {friend ? (
          <>
            <Reading4 />
            <div className="st4-got-scrim" onClick={() => setMet(null)} aria-hidden="true" />
            <div className="st4-got pt5-ask" role="dialog" aria-modal="true" aria-label={`${friend.name}に会いに行こう！`} data-got="pet">
              <Modal4 />
              <InnerBack4 onClose={() => setMet(null)} />
              {friend.art ? <img className="pt5-met" src={friend.art} alt="" draggable={false} /> : null}
              <h3>{friend.name}に会いに行こう！</h3>
              <p>{friend.name}が待っているよ。会えたら、いっしょに家へ帰ろう。</p>
              <button type="button" className="u4-btn" onClick={() => meet(friend.story)} autoFocus>
                会いに行く
              </button>
              <button type="button" className="u4-btn is-sub" onClick={() => setMet(null)}>
                あとで
              </button>
            </div>
          </>
        ) : null}
      </>,
      <>
        {why ? <p className="pl4-foot-line">{why}</p> : null}
        {pickNow && price !== null ? (
          <PickBar4
            art={petArt(pickNow.art)}
            name={pickNow.name}
            sub={<Price4 n={price} />}
            action={
              <button type="button" className="u4-btn" disabled={busy || view.coins < price} onClick={() => setAsking(true)}>
                迎える
              </button>
            }
          />
        ) : null}
      </>,
    );
  }

  /* ---------------------------------------------------------------- うちの子 */
  const src = petArt(one.art);
  /* 施設のイラスト（VU-60）は、別の段に出さずに子の絵のうしろに描く。世話のボタンを、開いたときに見える所に置くため */
  const house = placeArt4("petshop");
  const dishes = p.dishes.filter((d) => dishPic4(d.dish));
  const chosen = dishes.find((d) => d.key === dish) ?? dishes[0] ?? null;
  const trickName = (id: string) => p.trickNames.find((t) => t.id === id)?.name ?? "";
  const feedWhy = !dishes.length ? "あげられる料理がありません。宿の台所で作ってきてね。" : !one.full.room ? `${one.name}は、おなかがいっぱい。` : null;
  const c = cheer && cheer.pet === one.id ? cheer : null;

  return head(
    <>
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
          {house ? <img className="pt5-house" src={house} alt="" draggable={false} /> : null}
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
      </section>

      {/* 世話は、子の絵のすぐ下。どの大きさのスマホでも、開いたときに下の帯より上に全部出る（`pethouse_fit.mjs`。#410） */}
      <ul className="pt5-cares" aria-label="お世話">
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
                <small>{wait ? `${clock4(x.at as number)}から` : tired ? "元気が足りない" : " "}</small>
              </button>
            </li>
          );
        })}
      </ul>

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

      <h3 className="pl4-h">ご飯</h3>
      {dishes.length ? (
        <ul className="u4-grid pt5-dishes">
          {dishes.map((d) => (
            <li key={d.key} className="pl4-cell">
              <ItemCell4 art={dishPic4(d.dish)!} name={dishName(d.dish)} n={d.n} star={d.star} selected={chosen?.key === d.key} onClick={() => setDish(d.key)} />
              <CellName4 name={dishName(d.dish)} />
            </li>
          ))}
        </ul>
      ) : null}
    </>,
    <>
      {feedWhy ? <p className="pl4-foot-line">{feedWhy}</p> : null}
      {chosen ? (
        <PickBar4
          art={dishPic4(chosen.dish)}
          name={dishName(chosen.dish)}
          sub={<span>持っている {chosen.n}</span>}
          action={
            <button type="button" className="u4-btn" disabled={busy || !one.full.room} onClick={() => void send({ type: "pet.feed", pet: one.id, key: chosen.key }, one.id)}>
              <Mark4 k="feed" size={20} />
              あげる
            </button>
          }
        />
      ) : null}
    </>,
    false,
  );
}
