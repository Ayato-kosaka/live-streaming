"use client";

/**
 * **ペット屋。** 投げ銭のアラートの季節の猫を、コインで迎える（決定の記録 0061）。値段は `PETS`（口も同じ表から引く）。
 * 1匹ずつ1度だけ。**手放せない**（売る口が無い）。迎えた子は、きせかえ小屋で連れて歩ける。
 * 値段は高い（いちばん安い子でも、毎日遊んで1か月ほど貯める）。足りない子も隠さず、あといくらかを出す。
 * **「迎える」の1回目の押しでは買わない。** その子の絵・名前・値段と「手放せない」を載せた確かめの板を出し、
 * 「はい」で初めて口へ送る（`petAsk.ts`。レビュー r6 requests 高: 2回の押しで2匹が続けて買われた）
 * ペットのレベルが足りない子は「ペット Lv.N で迎えられます」と値段だけ（G-114）。病気の子には札と、動物病院への案内
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { PETS, hobbyLevel, petLevel } from "@/content/game";
import { Panel } from "./Help";
import { gameSize } from "./art";
import { figureOf } from "./look";
import { PET_IDLE, adoptLocked, cancelAdopt, confirmAdopt, pressAdopt, settleAdopt, type PetAsk } from "./petAsk";
import { Coin, Go, type Play } from "./ui";
import { HOBBY_TILE, NAMES, PET_ASK } from "./words";

/** ペットの絵（目録の鍵 → 道） */
export const petSrc = (key: string) => gameSize(key)?.src ?? "";

export default function PetShopSheet({ p }: { p: Play }) {
  const mine = new Set(p.me.pets ?? []);
  const lv = hobbyLevel("pet", p.me.xp?.pet ?? 0);
  const sick = (p.me.pets ?? []).filter((id) => p.me.petState?.[id]?.sick);
  /* 連れて歩けるのは、描いたキャラクターを持つ人だけ（G-28・G-29。口も no-character で断る）。
     迎えても歩けない子にコインを払わせないよう、ボタンを閉じて理由を1行出す */
  const canWalk = figureOf(p.look).kind === "char";
  /* 確かめの板。React の state は次の描き直しまで古いので、連打の2度目を止めるために手元の控え（ref）を正にする */
  const askRef = useRef<PetAsk>(PET_IDLE);
  const [ask, setAsk] = useState<PetAsk>(PET_IDLE);
  const put = useCallback((s: PetAsk) => {
    askRef.current = s;
    setAsk(s);
  }, []);
  const asking = ask.asking ? PETS.find((x) => x.id === ask.asking) ?? null : null;
  const yes = async () => {
    const { next, body } = confirmAdopt(askRef.current);
    if (!body) return;
    put(next);
    /* 帯の字の長さの確かめ（tutorial_words_selftest）が名前を読めるよう、変数は `pet` の名で */
    const pet = PETS.find((x) => x.id === body.pet)?.name ?? "";
    try {
      const r = await p.act(body);
      if (r.ok) p.say(`${pet}が家族になったよ`);
    } finally {
      put(settleAdopt());
    }
  };
  const no = useCallback(() => put(cancelAdopt(askRef.current)), [put]);
  /* Esc は確かめの板だけを閉じる（パネルまで閉じない。`Help.tsx` の吹き出しと同じ止めかた） */
  const askBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ask.asking) return;
    askBox.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.stopPropagation();
      e.preventDefault();
      no();
    };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, [ask.asking, no]);
  const locked = adoptLocked(ask);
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
      {sick.length > 0 && (
        <div className="gp-sick-note">
          <p className="g-note">元気をなくした子は、{NAMES.vet}でみてもらえます</p>
          {/* 動物病院が島に在れば案内だけ（ワープしない。G-128）。まだ島に無いあいだは、ここから病院の板を開く */}
          {p.has?.("vet") ? (
            <Go tone="sub" small onClick={() => p.guideTo?.("vet")}>
              {NAMES.route}
            </Go>
          ) : (
            <Go tone="sub" small onClick={() => p.open("vet")}>
              {NAMES.vet}
            </Go>
          )}
        </div>
      )}
      <ul className="g-pets">
        {PETS.map((pet) => {
          const have = mine.has(pet.id);
          const short = pet.price - p.me.coins;
          const need = petLevel(pet.id);
          const ill = have && !!p.me.petState?.[pet.id]?.sick;
          return (
            <li key={pet.id} className={have ? "g-pet is-have" : "g-pet"}>
              <span className="g-pet-pic">
                <img src={petSrc(pet.art)} alt="" draggable={false} />
              </span>
              <b className="g-name">{pet.name}</b>
              <span className="g-pet-from">{pet.from}</span>
              {have ? (
                <span className={ill ? "g-tag is-sick" : "g-tag"}>{ill ? "元気がない" : "いっしょにいるよ"}</span>
              ) : need > lv ? (
                <>
                  <span className="g-tag is-lock">
                    {HOBBY_TILE.pet} Lv.{need} で迎えられます
                  </span>
                  <span className="gp-price">
                    <Coin n={pet.price.toLocaleString("ja-JP")} size={13} />
                  </span>
                </>
              ) : (
                <>
                  <Go disabled={p.busy || locked || short > 0 || !canWalk} onClick={() => put(pressAdopt(askRef.current, pet.id))}>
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
      {asking && (
        <>
          <div className="g-ask-scrim" onClick={no} aria-hidden />
          <div className="g-ask" role="alertdialog" aria-modal="true" aria-labelledby="g-ask-q" aria-describedby="g-ask-note" tabIndex={-1} ref={askBox}>
            <span className="g-ask-pic">
              <img src={petSrc(asking.art)} alt="" draggable={false} />
            </span>
            <p className="g-ask-q" id="g-ask-q">
              {PET_ASK.q(asking.name)}
            </p>
            <Coin n={asking.price} size={18} />
            <p className="g-ask-note" id="g-ask-note">
              {PET_ASK.note}
            </p>
            <div className="g-ask-row">
              <Go tone="sub" disabled={ask.sending} onClick={no}>
                {PET_ASK.no}
              </Go>
              <Go disabled={ask.sending || p.busy} onClick={yes}>
                {PET_ASK.yes}
              </Go>
            </div>
          </div>
        </>
      )}
    </Panel>
  );
}
