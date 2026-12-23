"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、旅歩きの欄。**（#1765。`/me/game-v4` だけが使う）
 *
 * 口が返す `travel`（`functions/src/game/v4/travel.ts` の `travelView`）を並べる。行き先の都市と乗り物を選んで
 * `{type: "trip.go", city, ride}` を送り、届いた荷物は `{type: "trip.take", slot}` で受け取る。旅のあいだも、ほかの欄は
 * そのまま押せる（V-C01-1）。選ぶところには都市・乗り物・かかる時間だけを出し、持ち帰る数と確率は出さない（V-C01-5）。
 * 受け取ったときは、珍品を食材より先に大きく出す（V-E04-3）。届いていない荷物には、時間短縮のボタン（`Boost`。ジュエル・広告）を
 * 出す（V-C01-6）。
 *
 * 見た目の作り込みはあとの段（島の上の乗り場と旅の演出）。ここは、決まりどおりに進むかを運営とテスターが見るための台。
 */

import { useEffect, useState } from "react";
import { findRare } from "@/content/game";
import { gameSize } from "../art";
import type { Received4, Res4, Ride4, Travel4 } from "./api4";
import Boost, { type Boost4 } from "./Boost";
import { Head4 } from "./Help4";
import { clock, foodName } from "./GatherBench";
import "./travel4.css";

/** かかる時間を「10分」「8時間」に */
function span(min: number): string {
  return min % 60 === 0 ? `${min / 60}時間` : min > 60 ? `${Math.floor(min / 60)}時間${min % 60}分` : `${min}分`;
}

/** 届くまでの残りを「あと 9:41」「あと 2:05:00」に */
function left(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `あと ${h}:${String(m).padStart(2, "0")}:${ss}` : `あと ${m}:${ss}`;
}

/** 珍品の名前と絵の場所（絵が無ければ src は null） */
function rareOf(id: string, t: Travel4): { name: string; src: string | null } {
  const now = findRare(id);
  if (now) return { name: now.name, src: gameSize(now.art)?.src ?? null };
  const add = t.names?.rares[id];
  return { name: add?.name ?? id, src: add?.art ? gameSize(add.art)?.src ?? null : null };
}

/** 旅の操作で起きたことを1行に（確かめ台の上の知らせ。中身は欄の中に出す） */
export function travelLine(got: Record<string, unknown> | undefined): string | null {
  const sent = got?.sent as { endsAt: number } | undefined;
  if (sent) return `旅に出ました（荷物は ${clock(sent.endsAt)} に届く）`;
  return got?.trip ? "旅の荷物を受け取りました" : null;
}

type Props = {
  t: Travel4;
  /** 時間短縮（口が返す `boost`。無ければボタンを出さない） */
  boost?: Boost4;
  busy: boolean;
  /** 送って、口の答えを返す（受け取ったものを出すため） */
  onSend: (body: { type: string } & Record<string, unknown>) => Promise<Res4>;
};

export default function TravelBench({ t, boost, busy, onSend }: Props) {
  const openCities = t.cities.filter((c) => c.open);
  const openRides = t.rides.filter((r) => r.open);
  const [city, setCity] = useState<string>(openCities[0]?.id ?? "");
  const [ride, setRide] = useState<Ride4>(openRides[0]?.id ?? "walk");
  const [got, setGot] = useState<Received4 | null>(null);
  const [now, setNow] = useState(() => Date.now());

  /* 届いていない荷物があるあいだだけ、1秒ごとに残りを進める（受け取れるかは口が決める） */
  const waiting = t.trips.some((x) => x.endsAt > now);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const name = (id: string | null) => t.cities.find((c) => c.id === id)?.name ?? "前の冒険";
  const rideName = (id: string | null) => t.rides.find((r) => r.id === id)?.name ?? "";
  const full = t.trips.length >= t.slots;
  const pick = t.cities.find((c) => c.id === city && c.open);
  const by = t.rides.find((r) => r.id === ride && r.open);

  const send = async (body: { type: string } & Record<string, unknown>) => {
    const r = await onSend(body);
    if (r.ok && body.type === "trip.take") setGot((r.got?.trip as Received4 | undefined) ?? null);
    setNow(Date.now());
    return r;
  };

  /* 珍品の名前と絵: 決まりの表に在ればそれ、無ければ口が返す名前の表（絵がまだ無い品は、絵なしで出す） */
  const rare = got?.rare ? rareOf(got.rare, t) : undefined;
  const items = got ? Object.entries(got.items).filter(([, n]) => n > 0) : [];

  return (
    <section className="lv4-card tr4" aria-labelledby="tr4-h">
      <Head4 id="tr4-h" help="travel">
        旅歩き <span className="tr4-lv">Lv{t.level}</span>
      </Head4>

      {got ? (
        <div className="tr4-got" role="status">
          {rare ? (
            <div className={`tr4-rare${rare.src ? "" : " is-noart"}`}>
              <span className="tr4-rare-tag">珍品</span>
              {rare.src ? <img src={rare.src} alt="" width={72} height={72} /> : null}
              <b className="tr4-rare-name">{rare.name}</b>
            </div>
          ) : null}
          <p className="tr4-got-h">
            {name(got.city)}の荷物が届きました{got.firstCity ? "（はじめての都市）" : ""}
          </p>
          <p className="lv4-sub">
            {items.map(([k, n]) => `${foodName(k.replace(/^m:/, ""), t.names?.foods)} ${n}`).join("・") || "食材なし"}
            ・コイン +{got.coins}・旅歩きの経験値 +{got.xp}
          </p>
          {got.level.to > got.level.from ? (
            <p className="tr4-up">
              旅歩き Lv{got.level.to} に上がった
              {got.opened.cities.length ? `・${got.opened.cities.map(name).join("・")}へ行ける` : ""}
              {got.opened.rides.length ? `・${got.opened.rides.map(rideName).join("・")}に乗れる` : ""}
            </p>
          ) : null}
        </div>
      ) : null}

      <ul className="tr4-trips" aria-label={`旅枠 ${t.trips.length}/${t.slots}`}>
        {Array.from({ length: t.slots }, (_, i) => {
          const slot = `trip-${i + 1}`;
          const x = t.trips.find((y) => y.slot === slot);
          if (!x) {
            return (
              <li key={slot} className="tr4-trip is-empty">
                <span className="tr4-slot">旅枠 {i + 1}</span>
                <span className="lv4-sub">空いています</span>
              </li>
            );
          }
          const ready = x.ready || x.endsAt <= now;
          return (
            <li key={slot} className={`tr4-trip${ready ? " is-ready" : ""}`}>
              <span className="tr4-slot">旅枠 {i + 1}</span>
              <span className="tr4-where">
                <b>{name(x.city)}</b>
                {x.ride ? <span className="lv4-sub">{rideName(x.ride)}</span> : null}
              </span>
              {ready ? (
                <button type="button" className="lv4-btn is-gold" disabled={busy}
                  onClick={() => void send({ type: "trip.take", slot })}>
                  受け取る
                </button>
              ) : (
                <span className="tr4-when">
                  <b>{left(x.endsAt - now)}</b>
                  <span className="lv4-sub">{clock(x.endsAt)} に届く</span>
                </span>
              )}
              {!ready && boost && boost.trips[slot] ? (
                <Boost b={boost} aim={{ target: "trip", slot }} cost={boost.trips[slot]} label="いますぐ届く"
                  busy={busy} onSend={send} />
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="tr4-pick">
        <p className="tr4-k">行き先</p>
        <div className="tr4-chips" role="group" aria-label="行き先">
          {t.cities.map((c) => (
            <button key={c.id} type="button" className={`tr4-chip${c.id === city ? " is-on" : ""}`}
              aria-pressed={c.id === city} disabled={!c.open} onClick={() => setCity(c.id)}>
              <b>{c.name}</b>
              <span className="tr4-chip-sub">
                {c.open ? (c.rares.of ? `珍品 ${c.rares.have}/${c.rares.of}` : "\u00a0") : `Lv${c.lv} で行ける`}
              </span>
            </button>
          ))}
        </div>
        <p className="tr4-k">乗り物</p>
        <div className="tr4-chips is-ride" role="group" aria-label="乗り物">
          {t.rides.map((r) => (
            <button key={r.id} type="button" className={`tr4-chip${r.id === ride ? " is-on" : ""}`}
              aria-pressed={r.id === ride} disabled={!r.open} onClick={() => setRide(r.id)}>
              <b>{r.name}</b>
              <span className="tr4-chip-sub">{r.open ? span(r.min) : `Lv${r.lv} で乗れる`}</span>
            </button>
          ))}
        </div>
        <div className="lv4-row">
          <button type="button" className="lv4-btn is-gold" disabled={busy || full || !pick || !by}
            onClick={() => void send({ type: "trip.go", city, ride })}>
            {pick && by ? `${pick.name}へ${by.name}で出発` : "出発"}
          </button>
          {full ? <span className="lv4-sub tr4-full">旅枠が空くと、次の旅に出られます</span> : null}
        </div>
      </div>
    </section>
  );
}
