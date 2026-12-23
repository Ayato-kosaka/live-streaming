"use client";

/**
 * **行き方の画面。**（VU-38。世界を残す板）
 *
 * - 場所を地区ごとにまとめ（`district.ts` の `DISTRICTS4` の順）、場所ごとにイラストと、そこで遊ぶ趣味のアイコンを添える
 * - まだ開いていない場所（遊ぶ趣味がまだ開いていない）は色を落とす。押せば行き方は出す（歩いて見に行ける）
 * - 押すと板を閉じて、目的地を示す（物語の案内と同じ足あと。`Isle4.tsx` の `routeTo`。道案内の仕組みを2つ持たない）
 * - 行き先の名前は、島で見える施設の名前（決めるボタンの字・施設の画面の見出し）と同じ字。行き先は `signs4.ts` の `ROUTE_IDS4`
 *   （物語の手順だけが使う「宿」の戸口は出さない。#384）
 */

import type { View4 } from "../api4";
import { DISTRICTS4, EATS4, PLACES4 } from "../district";
import { ROUTE_IDS4 } from "../signs4";
import { Help4 } from "../Help4";
import { WorldPanel4 } from "../ui/panel";
import { MenuIcon4 } from "../Menu4";
import { eateryOf } from "./place/fields4";
import { HOBBY_NAME4, PLACE_HOBBY4, placeArt4 } from "./table4";
import "../ui/ui4.css";
import "./screens4.css";

export default function Route4({ view, onClose, onGo }: { view: View4 | null; onClose: () => void; onGo: (place: string) => void }) {
  const open = (id: string) => {
    const h = PLACE_HOBBY4[id];
    return !h || !!view?.hobbies?.find((x) => x.id === h)?.open;
  };
  return (
    <WorldPanel4 title="行き方" onClose={onClose} help={<Help4 id="route" />} id="route">
      {DISTRICTS4.map((d) => {
        const base = ROUTE_IDS4.map((id) => PLACES4[id]).filter((p) => p.district === d.id);
        /* 飲食店街は地区ごとに1つ（V-D05-2）。料理通り（物語が歩かせる1か所）のほかの2つも、通りの名前で出す（VU-68） */
        const eat = EATS4.find((e) => e.district === d.id);
        const street = eat && view ? eateryOf(view)?.streets.find((s) => s.id === eat.street) : undefined;
        const main = base.some((p) => p.id === "diner");
        const places: { id: string; pic: string; name: string }[] = [
          ...base.map((p) => ({ id: p.id, pic: p.id, name: p.name })),
          ...(eat && street && !main ? [{ id: `eat:${eat.district}`, pic: "diner", name: street.name }] : []),
        ];
        const left = street?.seats.filter((s) => s.free).length ?? 0;
        if (!places.length) return null;
        return (
          <section key={d.id} className="rt5-area" aria-label={d.name}>
            <h3 className="rt5-h">{d.name}</h3>
            <ul className="rt5-list">
              {places.map((p) => {
                const art = placeArt4(p.pic);
                const h = PLACE_HOBBY4[p.pic];
                const on = open(p.pic);
                return (
                  <li key={p.id}>
                    <button type="button" className={on ? "rt5-place" : "rt5-place is-dim"} data-place={p.id} onClick={() => onGo(p.id)}>
                      <span className="rt5-art">{art ? <img src={art} alt="" width={64} height={56} draggable={false} /> : null}</span>
                      {/* 長い通りの名前は「ソフィアと／ブカレストの通り」と句の切れ目で折る */}
                      <b>{p.name.split(/(?<=と)/).map((x, i) => (i ? [<wbr key="w" />, x] : x))}</b>
                      {p.pic === "diner" && street ? <small className="rt5-sub">{left ? `空き ${left}` : "準備中"}</small> : null}
                      {h ? (
                        <span className="rt5-hobby" aria-label={HOBBY_NAME4[h]}>
                          <MenuIcon4 k={h} size={30} locked={!on} />
                        </span>
                      ) : null}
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
