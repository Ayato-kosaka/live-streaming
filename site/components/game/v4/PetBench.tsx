"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、ペットの欄。**（#1770。`/me/game-v4` だけが使う）
 *
 * 口が返す `pet`（`functions/src/game/v4/pet.ts` の `petView`）を並べ、本物の操作を送る:
 * 迎える（`pet.adopt`）・世話（`pet.care`。なでる・お風呂・遊ぶ・芸・散歩）・ご飯（`pet.feed`）。
 *
 * - **画面が送るのは「どの子に、何をするか」だけ。** 満腹度・なかよし度・元気・時刻は、口が返した数を出すだけ
 * - 満腹度は口が読んだ時刻の値。機嫌の線の下にいるときは「おなかがすいています」と出す（線の数は出さない）
 * - 迎える前に、手放せないことを一言添えて確かめる（いまのペット屋の言葉 `PET_ASK` を使う）
 * - 押せないときは、押せる時刻（世話）か、足りないもの（元気・コイン・料理）を出す
 *
 * 遊ぶ島の画面ではない。運営とテスターが、決まりどおりに世話ができて育つかを本物の口で見るための台。
 */

import { useState } from "react";
import { recipeBySlug } from "@/content/recipes";
import { gameSize } from "../art";
import { PET_ASK } from "../words";
import type { Api4, Body4, Res4, View4 } from "./api4";
import { clock } from "./GatherBench";
import { Head4 } from "./Help4";
import "./pet4.css";

/** ご飯のほかの世話 */
type Care = "pet" | "bath" | "play" | "trick" | "walk";

/** 1匹（`pet.ts` の `PetOne4`） */
type PetOne = {
  id: string;
  name: string;
  art: string | null;
  bond: number;
  energy: { v: number; max: number; nextAt: number | null };
  full: { v: number; max: number; low: boolean; lowAt: number | null; room: boolean };
  cares: { kind: Care; at: number | null; cost: number }[];
  tricks: { learned: string[]; next: { id: string; n: number; need: number } | null };
};

/** ペットの欄（`pet.ts` の `PetView4`） */
export type Pet4 = {
  open: boolean;
  level: number;
  cap: number;
  have: number;
  capAt: number | null;
  price: number | null;
  trickNeed: number;
  line: { max: number; mood: number; perDish: number };
  shop: { id: string; name: string; from: string; art: string; adopted: boolean }[];
  pets: PetOne[];
  dishes: { key: string; dish: string; star: number; n: number }[];
  trickNames: { id: string; name: string }[];
};

/** 世話の札 */
const CARE: Record<Care, string> = { pet: "なでる", bath: "お風呂", play: "遊ぶ", trick: "芸", walk: "散歩" };

/** 断られたときの一言（ペットの操作の理由だけ。ほかは確かめ台の共通の言葉） */
const WHY: Record<string, string> = {
  "not-now": "まだできません。時刻になったら、もう一度押してください。",
  energy: "元気が足りません。少し休ませてください。",
  full: "おなかがいっぱいです。",
  "not-food": "その料理は、ご飯にできません。",
  "not-dex": "作ったことのある料理だけ、ご飯にできます。",
  "no-item": "その料理を持っていません。",
  "no-pet": "その子はいません。",
  already: "もう迎えています。",
  cap: "いまは、これ以上迎えられません。",
  coins: "コインが足りません。",
  locked: "ペットはまだ開いていません。",
  "bad-request": "その操作は受け付けられませんでした。",
  down: "島に届きませんでした。電波の良いところで、もう一度押してください。",
};

const dishName = (id: string) => recipeBySlug(id)?.name ?? id;
const petSrc = (art: string | null) => (art ? (gameSize(art)?.src ?? "") : "");

/** 世話のあとの1行（入ったなかよし度・経験値と、覚えた芸） */
function doneLine(r: Res4, p: Pet4): string | null {
  if (!r.ok) return null;
  const got = r.got as Record<string, unknown> | undefined;
  const a = got?.adopted as { pet: string; price: number; bonus?: number } | undefined;
  if (a) {
    const xp = a.bonus ? `・ペットの経験値 +${a.bonus}` : "";
    return `${p.shop.find((x) => x.id === a.pet)?.name ?? a.pet}を迎えました（コイン −${a.price}${xp}）`;
  }
  const c = (got?.cared ?? got?.fed) as { pet: string; kind: string; bond: number; xp: number; trick: string | null } | undefined;
  if (!c) return null;
  const name = p.pets.find((x) => x.id === c.pet)?.name ?? c.pet;
  const what = c.kind === "feed" ? "ご飯をあげました" : `${CARE[c.kind as Care]}をしました`;
  const trick = c.trick ? `・「${p.trickNames.find((t) => t.id === c.trick)?.name ?? c.trick}」を覚えました` : "";
  return `${name}に${what}（なかよし度 +${c.bond}・ペットの経験値 +${c.xp}）${trick}`;
}

type Props = {
  v: View4;
  busy: boolean;
  setBusy: (b: boolean) => void;
  api: Api4;
  setView: (v: View4) => void;
};

export default function PetBench({ v, busy, setBusy, api, setView }: Props) {
  const p = (v as View4 & { pet?: Pet4 }).pet;
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [dish, setDish] = useState<Record<string, string>>({});
  if (!p) return null;

  const send = async (body: Body4) => {
    setBusy(true);
    try {
      const r = await api.act(body);
      if (r.me) setView(r.me);
      const next = (r.me as (View4 & { pet?: Pet4 }) | undefined)?.pet ?? p;
      setMsg(r.ok ? { text: doneLine(r, next) ?? "できました", bad: false }
        : { text: WHY[r.why] ?? `断られました（${r.why}）`, bad: true });
    } finally {
      setBusy(false);
      setAsking(null);
    }
  };

  const now = Date.now();
  const trickName = (id: string) => p.trickNames.find((t) => t.id === id)?.name ?? id;
  const ask = asking ? p.shop.find((x) => x.id === asking) : null;

  return (
    <section className="lv4-card pt4" aria-labelledby="pt4-h">
      <Head4 id="pt4-h" help="pet">ペット</Head4>
      {!p.open ? <p className="lv4-sub">ペットが開くと、迎えられます。</p> : (
        <p className="lv4-sub">
          ペットのレベル {p.level}・いっしょに暮らせる {p.have} / {p.cap} 匹
        </p>
      )}
      {msg ? <p className={`pt4-msg${msg.bad ? " is-bad" : ""}`} role="status">{msg.text}</p> : null}

      {p.pets.length ? (
        <ul className="pt4-pets">
          {p.pets.map((one) => {
            const pick = dish[one.id] ?? p.dishes[0]?.key ?? "";
            return (
              <li key={one.id} className={`pt4-pet${one.full.low ? " is-low" : ""}`}>
                <div className="pt4-who">
                  {petSrc(one.art) ? <img src={petSrc(one.art)} alt="" width={72} height={72} /> : <span className="pt4-noart" />}
                  <div className="pt4-who-t">
                    <b>{one.name}</b>
                    <span className="lv4-sub">なかよし度 {one.bond}</span>
                    <span className={`pt4-mood${one.full.low ? " is-low" : ""}`}>
                      {one.full.low ? "おなかがすいています" : "ごきげん"}
                    </span>
                  </div>
                </div>

                <div className="pt4-meter">
                  <span className="pt4-k">おなか</span>
                  <span className="pt4-bar" role="progressbar" aria-label="おなか" aria-valuemin={0} aria-valuemax={one.full.max} aria-valuenow={one.full.v}>
                    <span className={one.full.low ? "is-low" : ""} style={{ width: `${(one.full.v / one.full.max) * 100}%` }} />
                  </span>
                  <span className="pt4-n">{one.full.v}/{one.full.max}</span>
                </div>
                <div className="pt4-meter">
                  <span className="pt4-k">元気</span>
                  <span className="pt4-bar is-energy" role="progressbar" aria-label="元気" aria-valuemin={0} aria-valuemax={one.energy.max} aria-valuenow={one.energy.v}>
                    <span style={{ width: `${(one.energy.v / one.energy.max) * 100}%` }} />
                  </span>
                  <span className="pt4-n">{one.energy.v}/{one.energy.max}</span>
                </div>

                <div className="pt4-cares">
                  {one.cares.map((c) => {
                    const wait = c.at !== null && c.at > now;
                    const tired = one.energy.v < c.cost;
                    return (
                      <button key={c.kind} type="button" className="lv4-btn is-sub pt4-care" disabled={busy || wait || tired}
                        onClick={() => void send({ type: "pet.care", pet: one.id, kind: c.kind })}>
                        <span>{CARE[c.kind]}</span>
                        {wait ? <small>{clock(c.at as number)} から</small>
                          : c.cost ? <small>元気 {c.cost}</small> : null}
                      </button>
                    );
                  })}
                </div>

                <div className="pt4-feed">
                  {p.dishes.length ? (
                    <>
                      <select className="pt4-select" aria-label={`${one.name}にあげる料理`} value={pick}
                        onChange={(e) => setDish({ ...dish, [one.id]: e.target.value })}>
                        {p.dishes.map((d) => (
                          <option key={d.key} value={d.key}>
                            {dishName(d.dish)} {"★".repeat(d.star)} ×{d.n}
                          </option>
                        ))}
                      </select>
                      <button type="button" className="lv4-btn is-gold" disabled={busy || !one.full.room || !pick}
                        onClick={() => void send({ type: "pet.feed", pet: one.id, key: pick })}>
                        ご飯をあげる
                      </button>
                    </>
                  ) : (
                    <p className="lv4-sub">あげられる料理を持っていません。</p>
                  )}
                  {!one.full.room ? <p className="lv4-sub">おなかがいっぱいです。</p> : null}
                </div>

                <p className="pt4-tricks">
                  <span className="pt4-k">芸</span>
                  {one.tricks.learned.length ? one.tricks.learned.map(trickName).join("・") : "まだ覚えていません"}
                </p>
                {one.tricks.next ? (
                  <p className="lv4-sub">
                    次は「{trickName(one.tricks.next.id)}」（練習 {one.tricks.next.n} / {one.tricks.next.need}）
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : p.open ? <p className="lv4-sub">まだペットがいません。</p> : null}

      <h3 className="pt4-h">迎える</h3>
      <ul className="pt4-shop">
        {p.shop.map((s) => (
          <li key={s.id} className={s.adopted ? "is-home" : ""}>
            {petSrc(s.art) ? <img src={petSrc(s.art)} alt="" width={56} height={56} loading="lazy" /> : <span className="pt4-noart" />}
            <span className="pt4-grow">
              <b>{s.name}</b>
              <span className="lv4-sub">{s.from}で出会った子</span>
              {s.adopted ? <span className="pt4-home">いっしょに暮らしています</span> : null}
            </span>
            {s.adopted ? null : (
              <button type="button" className="lv4-btn" disabled={busy || !p.open || p.price === null || v.coins < p.price}
                onClick={() => setAsking(s.id)}>
                迎える{p.price !== null ? ` ${p.price}` : ""}
              </button>
            )}
            {ask?.id === s.id && p.price !== null ? (
              <div className="pt4-ask" role="dialog" aria-label={PET_ASK.q(s.name)}>
                <p><b>{PET_ASK.q(s.name)}</b>（コイン {p.price}）</p>
                <p className="lv4-sub">{PET_ASK.note}</p>
                <div className="pt4-row">
                  <button type="button" className="lv4-btn is-gold" disabled={busy}
                    onClick={() => void send({ type: "pet.adopt", pet: s.id })}>
                    {PET_ASK.yes}
                  </button>
                  <button type="button" className="lv4-btn is-sub" disabled={busy} onClick={() => setAsking(null)}>
                    {PET_ASK.no}
                  </button>
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {p.open && p.price === null && p.capAt ? (
        <p className="lv4-sub">ペットのレベル {p.capAt} になると、もう1匹迎えられます。</p>
      ) : null}
    </section>
  );
}
