"use client";

/**
 * **レシピ屋。** 配信で作った料理のレシピを、コインで買う。値段は `recipePrice`（口も同じ式で決める。素材の価値で決まる）。
 *
 * 並びは**レシピ屋の並び**（`recipeOrder`。安い順）。次のレシピは、並びで1つ前の料理を
 * ★`RECIPE_STARS_TO_UNLOCK`（熟練度）まで作ると並ぶ（decisions2 1-4・3-6）。一度並んだレシピは閉じない
 * （`Me.shelf`。口が控える）。まだ並ばないレシピも隠さない（次に何を目指すかが見える）:
 * 鍵の絵と「{前の料理}を★N まで作ると並びます」の1行。
 */

import { useEffect } from "react";
import { GAME_RECIPES, MASTERY_STEPS, RECIPE_STARS_TO_UNLOCK, buildingPlots, masteryStars, recipeGate, recipeOrder, recipePrice, recipeUnlocked } from "@/content/game";
import { Panel } from "./Help";
import { Needs } from "./KitchenSheet";
import { Coin, Go, Pic, type Play } from "./ui";
import { HELP, NAMES, dishImg, dishLocal, dishName } from "./words";
import Phrase from "@/components/ui/Phrase";
import { dishParts } from "./dishBreaks";

/** 前の料理の★が、並ぶのに要る★（`RECIPE_STARS_TO_UNLOCK`）のうちいくつまで来たか */
function StarGoal({ n }: { n: number }) {
  return (
    <span className="g-stars gp-star-goal" aria-label={`★${Math.min(n, RECIPE_STARS_TO_UNLOCK)}/${RECIPE_STARS_TO_UNLOCK}`}>
      {Array.from({ length: RECIPE_STARS_TO_UNLOCK }, (_, i) => (
        <i key={i} className={i < n ? "is-on" : undefined} />
      ))}
    </span>
  );
}

/** 鍵の絵（まだ並ばないレシピ）。押せないので厚みを付けない */
function Lock() {
  return (
    <span className="gp-lock" aria-hidden>
      <svg viewBox="0 0 24 24" width="20" height="20">
        <path d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" fill="none" stroke="#ce8327" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="4.5" y="10" width="15" height="11" rx="3.5" fill="#f7c15a" />
        <rect x="4.5" y="10" width="15" height="4.5" rx="2.2" fill="#ffe08a" opacity="0.7" />
        <circle cx="12" cy="15.6" r="1.8" fill="#a86115" />
      </svg>
    </span>
  );
}

export default function ShopSheet({ p }: { p: Play }) {
  const { seen } = p;
  useEffect(() => seen("shop"), [seen]);
  const starters = new Set(GAME_RECIPES.filter((r) => r.starter).map((r) => r.slug));
  const shelf = p.me.shelf ?? [];
  /* 口と同じ見方: 置かれていて建っていない予定地の条件の料理は、関所なしで並ぶ（渡さないと、口では買えるのに鍵がかかって見える） */
  const building = p.island ? buildingPlots(p.island) : [];
  const list = recipeOrder()
    .filter((slug) => !starters.has(slug))
    .map((slug) => ({ slug, price: recipePrice(slug), open: recipeUnlocked(slug, p.me.cooked, shelf, building), gate: recipeGate(slug) }));
  /* 開いた最初の画面を鍵の壁にしない（r3）。いま買える・おぼえたレシピと、次に並ぶ1つだけを出し、
     残りの鍵の行は「あと◯品」の1行に畳む（あつ森のタヌキ商店は、いま買えるものだけを並べる） */
  const nextLocked = list.findIndex((x) => !x.open && !p.me.recipes.includes(x.slug));
  const shown = list.filter((x, i) => x.open || p.me.recipes.includes(x.slug) || i === nextLocked);
  const later = list.length - shown.length;
  /* 並んでいるのに、手元のコインで買えるものが1つも無い（はじめの約50コインでは最安にも届かない）。ため方を1行で言う */
  const forSale = shown.filter((x) => x.open && !p.me.recipes.includes(x.slug));
  const broke = forSale.length > 0 && forSale.every((x) => x.price > p.me.coins);
  return (
    <Panel title={NAMES.recipe} help={HELP.recipe} onClose={p.close}>
      <div className="gp-shop-head">
        {/* 「前の料理」が何を指すか分からず、すぐ下の並びとも食い違った。関所は鍵の行だけが言う（レビュー r5 words） */}
        <p className="gp-lead">コインでレシピを買うと、その料理を作れるようになります。</p>
        <span className="g-purse gp-purse">
          <Coin n={p.me.coins} size={18} />
        </span>
      </div>
      {broke && <p className="g-note">住人の注文に料理をとどけると、コインがたまります。</p>}
      <ul className="g-list">
        {shown.map(({ slug, price, open, gate }) => {
          const have = p.me.recipes.includes(slug);
          if (!have && !open) {
            const made = gate ? (p.me.cooked[gate] ?? 0) : 0;
            /* ★は1回で1つ増えるのではない。次にすること（あと何回作る）で書く（決定 6-7） */
            const left = Math.max(0, (MASTERY_STEPS[RECIPE_STARS_TO_UNLOCK - 1] ?? 0) - made);
            return (
              <li key={slug} className="g-row gp-locked">
                <span className="gp-locked-pic">
                  <Pic src={dishImg(slug)} size={44} />
                  <Lock />
                </span>
                <div className="g-row-main">
                  <b className="g-name"><Phrase parts={dishParts(slug, dishName(slug))} /></b>
                  {dishLocal(slug) && <span className="g-local">{dishLocal(slug)}</span>}
                  {gate && (
                    <span className="gp-gate">
                      <Pic src={dishImg(gate)} size={22} />
                      <span>
                        {dishName(gate)}を★{RECIPE_STARS_TO_UNLOCK}まで作ると並びます{left > 0 && `（あと${left}回）`}
                      </span>
                    </span>
                  )}
                  {gate && <StarGoal n={masteryStars(made)} />}
                </div>
              </li>
            );
          }
          return (
            <li key={slug} className={have ? "g-row is-have" : "g-row"}>
              <Pic src={dishImg(slug)} size={44} />
              <div className="g-row-main">
                <b className="g-name"><Phrase parts={dishParts(slug, dishName(slug))} /></b>
                {dishLocal(slug) && <span className="g-local">{dishLocal(slug)}</span>}
                <Needs p={p} slug={slug} plain />
              </div>
              {have ? (
                <span className="g-tag">おぼえた</span>
              ) : (
                /* 足りないときは、あといくらかをボタンの下に（ペット屋と同じ形。薄いボタンだけが並ぶと、押せる物の無い棚に見えた。レビュー r6 design） */
                <span className="gp-buy">
                  <Go
                    disabled={p.busy || p.me.coins < price}
                    onClick={async () => {
                      const r = await p.act({ type: "recipe.buy", slug });
                      if (r.ok) p.say(`${dishName(slug)}のレシピをおぼえたよ`);
                    }}
                  >
                    <span className="g-go-stack">
                      <span>買う</span>
                      <Coin n={price} size={13} />
                    </span>
                  </Go>
                  {p.me.coins < price && <span className="g-pet-short">あと {(price - p.me.coins).toLocaleString("ja-JP")} コイン</span>}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {later > 0 && <p className="g-note gp-later">ほかに{later}品、あとで並びます</p>}
    </Panel>
  );
}
