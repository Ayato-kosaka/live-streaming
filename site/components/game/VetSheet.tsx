"use client";

/**
 * **動物病院**（ペットの地区。G-127・G-136）。満腹度が 0 になって病気になった子を、病院代（`healPrice`。口と同じ式）を
 * 払って治す。治った子は満腹度が半分ほどで戻り、また連れて歩ける。病院代のほかに失うものは無い（ペットは消えない）。
 * 病気の子がいなければ、迎えた子の満腹度と、病気になったときの病院代（子ごとに違う）を並べる
 */

import { PETS, healPrice } from "@/content/game";
import { Panel } from "./Help";
import { Full, petPic } from "./Hobby";
import { Coin, Go, type Play } from "./ui";
import { HELP, NAMES } from "./words";

export default function VetSheet({ p }: { p: Play }) {
  const mine = PETS.filter((x) => (p.me.pets ?? []).includes(x.id));
  const sick = mine.filter((x) => p.me.petState?.[x.id]?.sick);
  return (
    <Panel title={NAMES.vet} help={HELP.vet} onClose={p.close}>
      <div className="gp-shop-head">
        <p className="gp-lead">
          {sick.length ? "病気の子を、治してあげよう。" : mine.length ? "みんな元気だよ。" : "迎えた子が病気になったら、ここで治せます。"}
          <br />
          病院代は、その子の値段の8割です。
        </p>
        <span className="g-purse gp-purse">
          <Coin n={p.me.coins} size={18} />
        </span>
      </div>
      <ul className="g-list">
        {mine.map((pet) => {
          const st = p.me.petState?.[pet.id];
          if (!st) return null;
          const price = healPrice(pet.id);
          return (
            <li key={pet.id} className={st.sick ? "g-row" : "g-row is-have"}>
              <img className="gh-feed-pic" src={petPic(pet.art)} alt="" draggable={false} />
              <div className="g-row-main">
                <b className="g-name">{pet.name}</b>
                <Full full={st.full} sick={st.sick} />
                {/* 病院代は子ごとに違う（その子の値段の8割。G-127）。元気な子も、病気になったらいくらかを先に見せる */}
                {!st.sick && (
                  <span className="gp-vet-fee">
                    病院代 <Coin n={price} size={12} />
                  </span>
                )}
              </div>
              {st.sick && (
                <span className="gp-buy">
                  <Go
                    disabled={p.busy || p.me.coins < price}
                    onClick={async () => {
                      const r = await p.act({ type: "pet.heal", pet: pet.id });
                      if (r.ok) p.say(`${pet.name}が元気になったよ`);
                    }}
                  >
                    <span className="g-go-stack">
                      <span>治す</span>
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
