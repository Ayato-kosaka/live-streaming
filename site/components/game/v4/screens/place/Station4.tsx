"use client";

/**
 * **乗り場の画面（旅歩き）。**（VU-60・VU-61・V-C01・V-C02・V-E04-3。全画面）
 *
 * - 上に乗り場のイラスト。行き先の都市（絵）と乗り物（絵）を選んで、画面の下の1つのボタンで出発する
 * - **旅に行くのは自分。** 出発を押すと、乗り物で発つ短い場面のあと、すぐ島に帰ってくる（`../../depart/`。VU-93・決定の記録 0122）。
 *   時間がかかるのは、旅で買ったものが荷物で届くまで
 * - 待っている荷物は、行き先と乗り物の絵と、届くまでの時間の帯。届いたら、画面の下のボタンが「荷物を受け取る」に替わる
 *   （一番の操作は1つ。VU-7）
 * - 受け取ったら、荷物の中身の絵を出す。珍品は食材より先に大きく、どの配信の都市かを添える（V-E04-3）。その街の配信の写真も
 *   1枚入っている（`story/momentPack.ts` の `cityPages`）。閉じたあとに思い出の場面が開くときは、写真を続けて見せない
 * - 選ぶところには都市・乗り物・かかる時間だけを出し、持ち帰る数と確率を出さない（V-C01-5）。まだ行けない都市・
 *   乗れない乗り物は影絵にし、押すと「レベルが上がると行けます」を知らせで返す（数を出さない。VU-61）
 * - 時間短縮（ジュエル・広告）は待っている荷物にだけ置く（`Hurry4.tsx`）
 *
 * - レシピ屋で買って、まだ受け取っていない行き先は、行き先の下に「準備中」の行で出し、次にすることを1行添える。その都市の
 *   影絵を押したときも、その1行を返す（VU-61 の注。`story/bought.ts`。前は買ったあとも「レシピ屋で行き先を買うと行けます」を
 *   返していた。利用者の付箋 2026-12-20）
 *
 * 口は確かめ台と同じ: 出す `{type: "trip.go", city, ride}`・受け取る `{type: "trip.take", slot}`。
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Coin } from "../../../ui";
import type { BagItem4, Body4, Received4, Res4, Ride4 } from "../../api4";
import { artOf } from "../../arrive/legs";
import { boostLine, boostOf } from "../../Boost";
import { now4 } from "../../clock4";
import { takeClaim4 } from "../../due4";
import type { StartTrip4 } from "../../depart/useDepart";
import { homeLine } from "../../depart/scene";
import { leftAt, waitLeft } from "../../story/left";
import { movedOf } from "../../story/moments";
import { askedFirst4, pickOf4 } from "../../quest4";
import { closeAfter } from "../../story/now";
import { offline4 } from "../../ui/net4";
import { GotCard4 } from "../../ui/gotcard4";
import { brName4 } from "../../ui/ItemCell4";
import { PickMark4 } from "../../ui/Target4";
import { itemLook4 } from "../table4";
import Hurry4 from "./Hurry4";
import TripPhoto4, { warmTripPhoto } from "./TripPhoto4";
import { Lock4, PlaceScreen4, useAct4, type PlaceNow4 } from "./facility4";
import { BoughtList4, boughtRows4 } from "./bought4";
import { cityArt4, rideArt4 } from "./look4";
import { TERMS4 } from "../../terms4";
import { GuideTo4 } from "../../ui/guide4";
import { GotList4 } from "../../ui/item4";

/** かかる時間を「10分」「8時間」「1時間30分」に */
const span = (min: number) => (min % 60 === 0 ? `${min / 60}時間` : min > 60 ? `${Math.floor(min / 60)}時間${min % 60}分` : `${min}分`);

/** 配信の日付（`2025-10-03` → 2025年10月3日の配信） */
const streamDay = (date: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return m ? `${m[1]}年${Number(m[2])}月${Number(m[3])}日の配信` : null;
};

/** 受け取った荷物（中身は、受け取ったあとの持ち物から絵を引く）。`photo` は旅先の写真を入れるか */
/** `bonus` は、荷物のほかに増えたコイン（物語や依頼のごほうび。島に戻って出る数と、板の数をそろえる） */
type Got = { r: Received4; bonus: number; photo: boolean; rare: BagItem4 | null; items: { it: BagItem4; n: number; art: string; name: string }[] };

/** 電波が切れているあいだに「出発」を押したとき */
const OFFLINE_GO = "いまは電波が届いていません。つながったら、出発できます。";

export default function Station4({ view, busy, send, notice, onBack, onRoute, depart }: PlaceNow4 & { depart: StartTrip4 }) {
  const t = view.travel;
  /** 旅歩きのレベル（習熟度は届いていて、まだ持っていない行き先は、レシピ屋で買うと行ける。決定の記録 0092） */
  const tlv = view.hobbies.find((h) => h.id === "travel")?.level ?? 0;
  const boost = boostOf(view);
  const act = useAct4(send, notice);
  const openCities = t.cities.filter((c) => c.open);
  const openRides = t.rides.filter((r) => r.open);
  const [city, setCity] = useState<string>((askedFirst4(view, "trip", openCities, (c) => `t:${c.id}`) ?? openCities[openCities.length - 1])?.id ?? "");
  const [ride, setRide] = useState<Ride4>(openRides[0]?.id ?? "walk");
  const [got, setGot] = useState<Got | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [now, setNow] = useState(() => now4());

  /* 届いていない荷物があるあいだだけ、1秒ごとに残りを進める（受け取れるかは口が決める） */
  const waiting = t.trips.some((x) => x.endsAt > now);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(now4()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const cityOf = (id: string | null) => t.cities.find((c) => c.id === id);
  /* レシピ屋で買って、まだ受け取っていない行き先（準備中の行。もう行ける都市は入れない） */
  const bought = boughtRows4(view, "trip", now, onBack).filter((b) => !cityOf(b.id)?.open);
  /** レベルは届いていて、まだ買っていない行き先があるか（錠の都市を押したときだけ言っていて、道が無かった） */
  const shelf = t.cities.some((c) => !c.open && c.owned === false && c.lv <= tlv && !bought.some((b) => b.id === c.id));
  const boughtOfCity = (id: string) => bought.find((b) => b.id === id);
  const rideOf = (id: string | null) => t.rides.find((r) => r.id === id);
  const pick = t.cities.find((c) => c.id === city && c.open);
  const by = t.rides.find((r) => r.id === ride && r.open);
  const full = t.trips.length >= t.slots;
  const ready = useMemo(() => t.trips.filter((x) => x.ready || x.endsAt <= now), [t.trips, now]);

  /* 発つ場面の街の絵を、選んだときに読んでおく */
  useEffect(() => {
    if (city) new Image().src = artOf(city);
  }, [city]);
  /* 荷物に入れる写真の束も、先に読んでおく（開いた板があとから伸びない） */
  useEffect(warmTripPhoto, []);

  /* 島の「荷物を受け取る」で入ったら、同じボタンをもう一度押させず、そのまま受け取る */
  const takeNow = useRef(() => {});
  takeNow.current = () => {
    if (ready[0] && !busy) void take(ready[0].slot);
  };
  useEffect(() => {
    if (takeClaim4("trip")) takeNow.current();
  }, []);

  const go = async () => {
    if (!pick || !by) return;
    /* 電波が切れていると分かっているときは、場面を始めない（最後まで見せてから「届きませんでした」になった） */
    if (offline4()) return notice({ text: OFFLINE_GO });
    /* 場面は押した瞬間に始め、口の答えはそのあいだに受け取る。答えを映す（板が閉じる・物語が進む）のは、場面を見終えてから（まだ画面を覆っている場面の下） */
    const trip = depart({ city: pick.id, name: pick.name, ride: by.id, rideName: by.name });
    const r = await act({ type: "trip.go", city: pick.id, ride: by.id }, (a) => trip.answer(a.ok));
    if (!r.ok) return void trip.answer(false);
    const sent = r.got?.sent as { slot?: string; endsAt?: number } | undefined;
    setFresh(sent?.slot ?? null);
    setNow(now4());
    /* このあと思い出の場面が開くときは、帯が残りの時間を言う */
    const full = (r.me.travel?.trips.length ?? 0) >= (r.me.travel?.slots ?? 0);
    trip.land(full || closeAfter(view.story, r.me.story));
    if (closeAfter(view.story, r.me.story)) return;
    notice({ text: homeLine(pick.name, waitLeft(sent?.endsAt ?? null, now4())), art: cityArt4(pick.id) });
    /* 旅枠が全部ふさがった: ここでできることはもう無いので、島に戻る */
    if (full) onBack();
  };

  /* 時間短縮の結果は知らせで返す（ジュエルで届いた・広告で早めた） */
  const hurry = async (body: Body4) => {
    const r = await act(body);
    if (r.ok && r.got?.boost) notice({ text: boostLine(r.got) ?? "", tone: "done" });
    return r;
  };

  /** 開いた荷物の板を閉じるまで、答えを映すのを待たせている（物語が進むと乗り場ごと閉じて、中身を見ないまま消えていた） */
  const opened = useRef<(() => void) | null>(null);
  const shut = () => {
    setGot(null);
    opened.current?.();
    opened.current = null;
  };
  useEffect(() => () => opened.current?.(), []);

  const take = async (slot: string) => {
    await act({ type: "trip.take", slot }, (r) => (show(r) ? new Promise<void>((done) => void (opened.current = done)) : undefined));
    setNow(now4());
  };
  /** 荷物の中身を板に出す（出すものが無ければ偽） */
  const show = (r: Res4): boolean => {
    const rec = r.ok ? ((r.got?.trip as Received4 | undefined) ?? null) : null;
    if (!r.ok || !rec) return false;
    const bag = r.me.bag?.items ?? [];
    const rare = rec.rare ? (bag.find((x) => x.tab === "rare" && x.id === rec.rare) ?? null) : null;
    const items: Got["items"] = [];
    for (const [key, n] of Object.entries(rec.items)) {
      if (!(n > 0)) continue;
      const it = bag.find((x) => x.key === key);
      const look = it ? itemLook4(it) : null;
      if (it && look?.art) items.push({ it, n, art: look.art, name: look.name });
    }
    /* 物語が進んだ受け取り: 閉じたあとに思い出（写真つき）が開くので、写真を続けて2枚見せない */
    setGot({ r: rec, bonus: Math.max(0, r.me.coins - view.coins - rec.coins), photo: !movedOf(view.story ?? null, r.me.story ?? null).length, rare, items });
    return true;
  };

  /* 一番の操作（1つ）: 届いた荷物があれば受け取る、なければ出発する */
  const first = ready[0];
  const main = first ? (
    <button type="button" className="u4-btn" disabled={busy} onClick={() => void take(first.slot)}>
      荷物を受け取る
    </button>
  ) : full ? (
    /* 旅枠が全部ふさがっている（ここでできることが無い）: 押せない「出発」を置いたままにせず、島に戻る（届いたら島で知らせる。`Isle4.tsx`） */
    <>
      <p className="pl4-foot-line">荷物が届いたら、次の旅に出られます。届いたら島で知らせるね</p>
      <button type="button" className="u4-btn" onClick={onBack}>
        {TERMS4.home}
      </button>
    </>
  ) : (
    <>
      <button type="button" className="u4-btn" data-spend4="" disabled={busy || !pick || !by} onClick={() => void go()}>
        {pick && by ? `${pick.name}へ ${by.name}で出発` : "行き先を選んでね"}
      </button>
    </>
  );

  const rare = got?.rare ? itemLook4(got.rare) : null;
  const rareFrom = got?.rare?.from;

  return (
    <PlaceScreen4 place="busstop" top={fresh} title="乗り場" help="travel" onBack={onBack} main={main}>
      <h3 className="pl4-h">旅の荷物</h3>
      <ul className="st4-trips">
        {Array.from({ length: Math.max(t.slots, t.trips.length) }, (_, i) => {
          const x = t.trips[i];
          if (!x) {
            return (
              <li key={`free-${i}`} className="st4-trip is-free">
                旅に出られます
              </li>
            );
          }
          const c = cityOf(x.city);
          const r = rideOf(x.ride);
          const home = x.ready || x.endsAt <= now;
          const total = Math.max(1, x.endsAt - x.startedAt);
          const pct = home ? 100 : Math.round(Math.min(1, Math.max(0, (now - x.startedAt) / total)) * 100);
          const cost = boost?.trips[x.slot];
          const cls = ["st4-trip", home ? "is-ready" : "", fresh === x.slot ? "is-new" : ""].filter(Boolean).join(" ");
          return (
            <li key={x.slot} className={cls} data-slot={x.slot}>
              <span className="st4-city">{cityArt4(x.city) ? <img src={cityArt4(x.city)!} alt="" width={56} height={56} /> : null}</span>
              <span className="st4-where">
                {c?.name ?? "旅"}
                {rideArt4(x.ride) ? <img src={rideArt4(x.ride)!} alt={r?.name ?? ""} width={44} height={26} /> : null}
              </span>
              {home ? (
                <span className="st4-home">
                  <span className="u4-done">届きました</span>
                </span>
              ) : (
                <span className="st4-time">
                  <small>荷物が届くまで</small>
                  <span className="st4-road" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="荷物が届くまで">
                    <span className="u4-meter-bar" aria-hidden="true">
                      <i style={{ width: `${pct}%` }} />
                    </span>
                    <b className="st4-left">{leftAt(Math.min(x.endsAt, now + total), now)}</b>
                  </span>
                </span>
              )}
              {!home && boost && cost ? <Hurry4 b={boost} aim={{ target: "trip", slot: x.slot }} cost={cost} label="いますぐ届く" busy={busy} send={hurry} /> : null}
            </li>
          );
        })}
      </ul>

      <h3 className="pl4-h">行き先</h3>
      <ul className="st4-pick is-city" aria-label="行き先">
        {t.cities.map((c) => {
          const art = cityArt4(c.id);
          return (
            <li key={c.id}>
              <button
                type="button"
                className={c.open ? "st4-card" : "st4-card is-locked"}
                aria-pressed={c.open && c.id === city}
                aria-label={c.open ? c.name : `${c.name}（${boughtOfCity(c.id)?.soon ?? "まだ行けません"}）`}
                onClick={() => {
                  if (c.open) return setCity(c.id);
                  const b = boughtOfCity(c.id);
                  notice({
                    text: b
                      ? b.line
                        ? `${c.name}は、${b.soon}\nつぎは「${b.line}」`
                        : `${c.name}は、${b.soon}`
                      : c.owned === false && c.lv <= tlv
                        ? "レシピ屋で行き先を買うと行けます"
                        : "旅歩きのレベルが上がると行けます",
                  });
                }}
              >
                <span className="st4-card-art">{art ? <img src={art} alt="" width={96} height={76} draggable={false} /> : null}</span>
                <b>{brName4(c.name)}</b>
                {c.open ? <PickMark4 p={pickOf4(view, "trip", `t:${c.id}`)} /> : <Lock4 />}
              </button>
            </li>
          );
        })}
      </ul>
      <BoughtList4 rows={bought} label="行き先（準備中）" />
      {shelf ? <GuideTo4 g={{ why: "empty", line: "レシピ屋で行き先を買うと、行ける街が増えるよ", go: { to: "recipe" } }} soft view={view} onRoute={onRoute} onHome={onBack} /> : null}

      <h3 className="pl4-h">乗り物</h3>
      <ul className="st4-pick is-ride" aria-label="乗り物">
        {t.rides.map((r) => {
          const art = rideArt4(r.id);
          return (
            <li key={r.id}>
              <button
                type="button"
                className={r.open ? "st4-card" : "st4-card is-locked"}
                aria-pressed={r.open && r.id === ride}
                aria-label={r.open ? `${r.name} ${span(r.min)}` : `${r.name}（まだ乗れません）`}
                onClick={() => (r.open ? setRide(r.id) : notice({ text: "旅歩きのレベルが上がると乗れます" }))}
              >
                <span className="st4-card-art">{art ? <img src={art} alt="" width={80} height={46} draggable={false} /> : null}</span>
                <b>{r.name}</b>
                {r.open ? <small>{span(r.min)}</small> : <Lock4 />}
              </button>
            </li>
          );
        })}
      </ul>

      {got ? (
        <GotCard4 label="届いた旅の荷物" got="trip" rare={!!rare?.art} onClose={shut}>
          <h3>
            {cityOf(got.r.city)?.name ?? "旅"}の荷物が届いた
            {got.r.firstCity ? <span className="st4-first">はじめての街</span> : null}
          </h3>
          {got.photo && !rare?.art ? <TripPhoto4 story={view.story ?? null} city={got.r.city} name={cityOf(got.r.city)?.name} /> : null}
          {rare?.art ? (
            <div className="st4-rare">
              <img src={rare.art} alt="" width={132} height={132} draggable={false} />
              <b>{rare.name}</b>
              {rareFrom?.line ? <span>{rareFrom.line}</span> : null}
              {rareFrom?.src ? <span>{[rareFrom.city, streamDay(rareFrom.src.date)].filter(Boolean).join("・")}</span> : null}
            </div>
          ) : null}
          <GotList4 items={got.items.map((x) => ({ key: x.it.key, art: x.art, name: x.name, n: x.n, star: x.it.star || null }))} max={12} label="荷物の中身" />
          {got.photo && rare?.art ? <TripPhoto4 story={view.story ?? null} city={got.r.city} name={cityOf(got.r.city)?.name} /> : null}
          {got.r.coins > 0 || got.bonus > 0 ? (
            <div className="st4-coinrow">
              {got.r.coins > 0 ? (
                <span className="st4-coins">
                  <Coin n={`+${got.r.coins.toLocaleString("ja-JP")}`} size={24} />
                </span>
              ) : null}
              {got.bonus > 0 ? (
                <span className="st4-coins is-bonus">
                  ごほうび <Coin n={`+${got.bonus.toLocaleString("ja-JP")}`} size={20} />
                </span>
              ) : null}
            </div>
          ) : null}
          <button type="button" className="u4-btn" onClick={shut} autoFocus>
            持ち物に入れた
          </button>
        </GotCard4>
      ) : null}
    </PlaceScreen4>
  );
}
