"use client";

/**
 * **種の小屋**（園芸の地区。G-112・G-136）。畑に植える作物の**種の袋**を、作物ごとに一度だけコインで買う。
 * 一度買えばずっと植えられる（植えるのは手持ちの作物。G-38）。値段は口と同じ `seedPrice`。
 *
 * 並びは種の小屋の並び（`cropOrder`。その作物を使ういちばん安い料理の順）。**レベルの届かない作物も棚に並べ、
 * 「園芸 Lv.N で買えます」と出す（値段は出す）**。はじめの作物は、はじめから持っている
 */

import { cropLevel, cropOrder, hobbyLevel, seedPrice } from "@/content/game";
import { cropArt } from "./art";
import { Panel } from "./Help";
import { Lock } from "./ShopSheet";
import { Coin, Go, Pic, type Play } from "./ui";
import { HELP, NAMES, materialName } from "./words";

export default function SeedSheet({ p }: { p: Play }) {
  const farm = hobbyLevel("farm", p.me.xp?.farm ?? 0);
  const seeds = p.me.seeds ?? [];
  return (
    <Panel title={NAMES.seed} help={HELP.seed} onClose={p.close}>
      <div className="gp-shop-head">
        <p className="gp-lead">買った種の袋の作物を、畑に植えられます。</p>
        <span className="g-purse gp-purse">
          <Coin n={p.me.coins} size={18} />
        </span>
      </div>
      <ul className="g-list">
        {cropOrder().map((c) => {
          const have = seeds.includes(c);
          const level = cropLevel(c);
          const price = seedPrice(c);
          const name = materialName(c);
          if (!have && farm < level) {
            return (
              <li key={c} className="g-row gp-locked">
                <span className="gp-locked-pic">
                  <Pic src={cropArt(c)} size={44} />
                  <Lock />
                </span>
                <div className="g-row-main">
                  <b className="g-name">{name}の種の袋</b>
                  <span className="gp-gate">
                    <span>園芸 Lv.{level} で買えます</span>
                  </span>
                </div>
                <span className="gp-price">
                  <Coin n={price} size={14} />
                </span>
              </li>
            );
          }
          return (
            <li key={c} className={have ? "g-row is-have" : "g-row"}>
              <Pic src={cropArt(c)} size={44} />
              <div className="g-row-main">
                <b className="g-name">{name}の種の袋</b>
              </div>
              {have ? (
                <span className="g-tag">持っている</span>
              ) : (
                <span className="gp-buy">
                  <Go
                    disabled={p.busy || p.me.coins < price}
                    onClick={async () => {
                      const r = await p.act({ type: "seed.buy", crop: c });
                      if (r.ok) p.say(`${materialName(c)}の種の袋を買ったよ`);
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
    </Panel>
  );
}
