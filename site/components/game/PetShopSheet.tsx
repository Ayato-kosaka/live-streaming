"use client";

/**
 * **ペット屋。** 投げ銭のアラートの季節の猫を、コインで迎える（決定の記録 0061）。値段は `PETS`（口も同じ表から引く）。
 * 1匹ずつ1度だけ。**手放せない**（売る口が無い）。迎えた子は、きせかえ小屋で連れて歩ける。
 * 値段は高い（いちばん安い子でも、毎日遊んで1か月ほど貯める）。足りない子も隠さず、あといくらかを出す
 */

import { PETS } from "@/content/game";
import { Panel } from "./Help";
import { gameSize } from "./art";
import { figureOf } from "./look";
import { Coin, Go, type Play } from "./ui";
import { NAMES } from "./words";

/** ペットの絵（目録の鍵 → 道） */
export const petSrc = (key: string) => gameSize(key)?.src ?? "";

export default function PetShopSheet({ p }: { p: Play }) {
  const mine = new Set(p.me.pets ?? []);
  /* 連れて歩けるのは、描いたキャラクターを持つ人だけ（G-28・G-29。口も no-character で断る）。
     迎えても歩けない子にコインを払わせないよう、ボタンを閉じて理由を1行出す */
  const canWalk = figureOf(p.look).kind === "char";
  return (
    <Panel
      title="ペット屋"
      help={`島の猫たちを、コインで家族に迎えられます。迎えた子は、${NAMES.wear}で選ぶと、いっしょに島を歩きます。一度迎えた子は、ずっといっしょです。`}
      onClose={p.close}
    >
      <div className="gp-shop-head">
        <p className="gp-lead">迎えた子は、{NAMES.wear}でいっしょに歩けます。</p>
        <span className="g-purse gp-purse">
          <Coin n={p.me.coins} size={18} />
        </span>
      </div>
      {!canWalk && <p className="g-note">この姿では、いっしょに歩けないよ</p>}
      <ul className="g-pets">
        {PETS.map((pet) => {
          const have = mine.has(pet.id);
          const short = pet.price - p.me.coins;
          return (
            <li key={pet.id} className={have ? "g-pet is-have" : "g-pet"}>
              <span className="g-pet-pic">
                <img src={petSrc(pet.art)} alt="" draggable={false} />
              </span>
              <b className="g-name">{pet.name}</b>
              <span className="g-pet-from">{pet.from}</span>
              {have ? (
                <span className="g-tag">いっしょにいるよ</span>
              ) : (
                <>
                  <Go
                    disabled={p.busy || short > 0 || !canWalk}
                    onClick={async () => {
                      const r = await p.act({ type: "pet.buy", pet: pet.id });
                      if (r.ok) p.say(`${pet.name}が家族になったよ。${NAMES.wear}で、いっしょに歩けるよ`);
                    }}
                  >
                    <span className="g-go-stack">
                      <span>迎える</span>
                      <Coin n={pet.price.toLocaleString("ja-JP")} size={13} />
                    </span>
                  </Go>
                  {short > 0 && <span className="g-pet-short">あと {short.toLocaleString("ja-JP")} コイン</span>}
                </>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
