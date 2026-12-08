"use client";

/**
 * **レシピ屋。** 配信で作った料理のレシピを、コインで買う。値段は `recipePrice`（口も同じ式で決める）。
 * 並びは安い順。買えないものも隠さない（次に何を目指すかが見える）。
 */

import { useEffect } from "react";
import { GAME_RECIPES, recipePrice } from "@/content/game";
import { Needs } from "./KitchenSheet";
import { Coin, Go, Pic, Sheet, type Play } from "./ui";
import { dishImg, dishName } from "./words";

export default function ShopSheet({ p }: { p: Play }) {
  const { seen } = p;
  useEffect(() => seen("shop"), [seen]);
  const list = GAME_RECIPES.filter((r) => !r.starter)
    .map((r) => ({ slug: r.slug, price: recipePrice(r.slug) }))
    .sort((a, b) => a.price - b.price);
  return (
    <Sheet title="レシピ屋" onClose={p.close}>
      <p className="g-purse">
        <Coin n={p.me.coins} size={18} />
      </p>
      <ul className="g-list">
        {list.map(({ slug, price }) => {
          const have = p.me.recipes.includes(slug);
          return (
            <li key={slug} className={have ? "g-row is-have" : "g-row"}>
              <Pic src={dishImg(slug)} size={44} />
              <div className="g-row-main">
                <b className="g-name">{dishName(slug)}</b>
                <Needs p={p} slug={slug} />
              </div>
              {have ? (
                <span className="g-tag">持っている</span>
              ) : (
                <Go
                  disabled={p.busy || p.me.coins < price}
                  onClick={async () => {
                    const r = await p.act({ type: "recipe.buy", slug });
                    if (r.ok) p.say(`${dishName(slug)}のレシピを手に入れた`);
                  }}
                >
                  <span className="g-go-stack">
                    <span>買う</span>
                    <Coin n={price} size={13} />
                  </span>
                </Go>
              )}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
