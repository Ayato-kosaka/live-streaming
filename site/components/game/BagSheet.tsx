"use client";

/**
 * **持ち物と料理図鑑。** どちらも見出しの右に「？」（`HELP.bag`・`HELP.book`）。
 *
 * 持ち物は数を見るだけの紙（押せるものを置かない）。材料は9種とも並べ、持っていないものは薄く。
 * 料理図鑑は「まだ見つけていない／まだ作っていない／作った」と、作った数の★（熟練度。`masteryStars`）。
 * 料理ごとに、配信で作った回のレシピの面（`/kitchen/<slug>`）へ出られる。
 * 料理図鑑はログインしていない人にも開く（中は全部「まだ見つけていない」。決定の記録 0051 決定3）。
 */

import { useEffect } from "react";
import { GAME_RECIPES, MATERIALS, dishKey, masteryStars, materialKey } from "@/content/game";
import type { Me } from "@/content/game";
import { Panel } from "./Help";
import { Coin, Jewel, Pic, Stars, type Play } from "./ui";
import { HELP, NAMES, dishImg, dishName, itemOf } from "./words";

/** 料理図鑑が受け取るもの。ログインしていない人は `me` が null（全部「まだ見つけていない」で並ぶ） */
type Book = { me: Me | null; close: () => void; leave: (href: string) => void; seen?: Play["seen"] };

export function BagSheet({ p }: { p: Play }) {
  const dishes = Object.entries(p.me.bag).filter(([k, n]) => k.startsWith("d:") && n > 0);
  return (
    <Panel title={NAMES.bag} help={HELP.bag} onClose={p.close}>
      <p className="g-purse">
        <Coin n={p.me.coins} size={20} />
        <Jewel n={p.me.jewels.n} size={20} />
      </p>
      <h3 className="g-h3">材料</h3>
      <ul className="g-grid">
        {MATERIALS.map((m) => {
          const k = materialKey(m.id);
          const n = p.me.bag[k] ?? 0;
          const it = itemOf(k);
          return (
            <li key={m.id} className={n ? "g-cell" : "g-cell is-none"}>
              <Pic src={it.img} size={40} dim={!n} />
              <span className="g-cell-name">{it.name}</span>
              <b className="g-count">×{n}</b>
            </li>
          );
        })}
      </ul>
      <h3 className="g-h3">料理</h3>
      {!dishes.length && <p className="g-note">かまどで作った料理が、ここに入ります</p>}
      <ul className="g-grid">
        {dishes.map(([k, n]) => {
          const it = itemOf(k);
          return (
            <li key={k} className="g-cell">
              <Pic src={it.img} size={40} />
              <span className="g-cell-name">{it.name}</span>
              <b className="g-count">×{n}</b>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export function BookSheet({ p }: { p: Book }) {
  const { seen } = p;
  useEffect(() => seen?.("book"), [seen]);
  const me = p.me;
  const made = me ? GAME_RECIPES.filter((r) => (me.cooked[r.slug] ?? 0) > 0).length : 0;
  return (
    <Panel title={NAMES.book} help={HELP.book} onClose={p.close} wide>
      <p className="g-sub g-book-count">
        作った料理 {made} / {GAME_RECIPES.length}
      </p>
      <ul className="g-book gp-book">
        {GAME_RECIPES.map((r) => {
          const cooked = me?.cooked[r.slug] ?? 0;
          const have = !!me && (me.seen.includes(r.slug) || me.recipes.includes(r.slug) || (me.bag[dishKey(r.slug)] ?? 0) > 0);
          const state = cooked > 0 ? "作った" : have ? "まだ作っていない" : "まだ見つけていない";
          const href = `/kitchen/${r.slug}`;
          return (
            <li key={r.slug} className={cooked > 0 ? "g-page is-made" : have ? "g-page is-have" : "g-page is-yet"}>
              <Pic src={dishImg(r.slug)} size={56} dim={!have && !cooked} />
              <b className="g-name">{dishName(r.slug)}</b>
              <span className="g-state">{state}</span>
              {cooked > 0 && <Stars n={masteryStars(cooked)} />}
              <a
                className="g-link"
                href={href}
                onClick={(e) => {
                  e.preventDefault();
                  p.leave(href);
                }}
              >
                配信で作った回
              </a>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
