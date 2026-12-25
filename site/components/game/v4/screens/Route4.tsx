"use client";

/**
 * **行き方の画面。**（VU-38。世界を残す板）
 *
 * - 場所を地区ごとにまとめ（`district.ts` の `DISTRICTS4` の順）、場所ごとにイラストと、そこで遊ぶ趣味のアイコンを添える
 * - まだ使えない場所（口の `view.places`。`places4.ts`）は色を落とす。くらしを読み終える前は落とさない。押せば行き方は出す（歩いて見に行ける）
 * - 押すと板を閉じて、目的地を示す（物語の案内と同じ足あと。`Isle4.tsx` の `routeTo`。道案内の仕組みを2つ持たない）
 * - 飲食店街は地区ごとに1つずつ（通りの名前と、いま空いている店の数）。前は「料理通り」1つがティラナの通りだけを指し、ほかの2つの
 *   通りへの行き方が無かった（買った料理がスコピエの料理でも、案内はティラナの通りへ連れて行った。利用者の付箋 2026-12-22）
 * - 行き先の名前は、島で見える施設の名前（決めるボタンの字・施設の画面の見出し）と同じ字。行き先は `signs4.ts` の `ROUTE_IDS4`
 *   （物語の手順だけが使う「宿」の戸口は出さない。#384）
 */

import type { View4 } from "../api4";
import type { Goal4 } from "../goal4";
import { DISTRICTS4, EATS4, PLACES4 } from "../district";
import { placeHobby4 } from "../places4";
import { dueMark4, NO_DUE4, type DueCount4 } from "../due4";
import { eateryOf, seatsOpen4 } from "./place/fields4";
import { ROUTE_IDS4 } from "../signs4";
import { Help4 } from "../Help4";
import { WorldPanel4 } from "../ui/panel";
import { MenuIcon4 } from "../Menu4";
import { HOBBY_NAME4, eateryArt4, placeArt4 } from "./table4";
import "../ui/ui4.css";
import "./screens4.css";

export default function Route4({ view, due = NO_DUE4, onClose, onGo }: { view: View4 | null; due?: DueCount4; onClose: () => void; onGo: (to: Goal4) => void }) {
  /** 通りのいまの様子（美食家が開いていないときと、くらしが読めていないときは無し） */
  const eats = view ? eateryOf(view) : undefined;
  const seatsOf = (street: string): string | null => {
    const st = eats?.open ? eats.streets.find((x) => x.id === street) : null;
    if (!st) return null;
    const n = seatsOpen4(eats, street);
    if (n) return `空き ${n}`;
    return st.seats.some((x) => x.backAt) ? "準備中" : null;
  };
  return (
    <WorldPanel4 title="行き方" onClose={onClose} help={<Help4 id="route" />} id="route">
      {DISTRICTS4.map((d) => {
        const places = ROUTE_IDS4.map((id) => PLACES4[id]).filter((p) => p.district === d.id && p.id !== "diner");
        const eat = EATS4.filter((e) => e.district === d.id);
        if (!places.length && !eat.length) return null;
        return (
          <section key={d.id} className="rt5-area" aria-label={d.name}>
            <h3 className="rt5-h">{d.name}</h3>
            <ul className="rt5-list">
              {places.map((p) => {
                const art = placeArt4(p.id);
                const h = placeHobby4(view, p.id);
                const on = !h?.locked;
                const mark = dueMark4(p.id, due);
                return (
                  <li key={p.id}>
                    <button type="button" className={on ? "rt5-place" : "rt5-place is-dim"} data-place={p.id} onClick={() => onGo({ place: p.id })}>
                      <span className="rt5-art">{art ? <img src={art} alt="" width={64} height={56} draggable={false} /> : null}</span>
                      <b>{p.name}</b>
                      {mark ? <span className="rt5-n is-open">{mark}</span> : null}
                      {h ? (
                        <span className="rt5-hobby" aria-label={HOBBY_NAME4[h.hobby]}>
                          <MenuIcon4 k={h.hobby} size={30} locked={!on} />
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
              {eat.map((e) => {
                const art = eateryArt4(e.district);
                const on = !placeHobby4(view, "diner")?.locked;
                const n = seatsOf(e.street);
                return (
                  <li key={e.street}>
                    <button type="button" className={on ? "rt5-place" : "rt5-place is-dim"} data-place={e.doors[0].id} onClick={() => onGo({ place: e.doors[0].id })}>
                      <span className="rt5-art">{art ? <img src={art} alt="" width={64} height={56} draggable={false} /> : null}</span>
                      <b>{PLACES4.diner.name}</b>
                      <small className="rt5-sub">{e.name}</small>
                      {n ? <span className={n === "準備中" ? "rt5-n" : "rt5-n is-open"}>{n}</span> : null}
                      <span className="rt5-hobby" aria-label={HOBBY_NAME4.gourmet}>
                        <MenuIcon4 k="gourmet" size={30} locked={!on} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </WorldPanel4>
  );
}
