"use client";

/**
 * **持ち物**（G-140）。いま1つ以上持っているもの（素材・料理・めずらしい品）だけを出す。0個のもの・まだ持ったことの
 * 無いものの枠は出さない。並びは種類ごと（素材 → 料理 → めずらしい品）に、増えた時刻（`Me.bagAt`）の新しい順。
 * 素材のマスを押すと、その素材が何をまかなうか（`Material.holds`）を1行で出す（「あまいもの」でチョコ・くるみも、と分かるように）。
 * 見出しの右に「？」（`HELP.bag`）。図鑑（まだのものの影絵）は趣味のメニューが持つ（G-139）
 */

import { useState } from "react";
import { MATERIALS, RARE_ITEMS, dexKey, materialKey, type MaterialId } from "@/content/game";
import { Panel } from "./Help";
import { gameSize } from "./art";
import { Coin, Jewel, Pic, type Play } from "./ui";
import { HELP, NAMES, itemOf } from "./words";

/** 新しい順（時刻の無いものは、もとの並びのまま後ろ） */
function newest<T>(list: readonly T[], at: (x: T) => number | undefined): T[] {
  return list
    .map((x, i) => ({ x, i, t: at(x) ?? -1 }))
    .sort((a, b) => b.t - a.t || a.i - b.i)
    .map((v) => v.x);
}

export function BagSheet({ p }: { p: Play }) {
  const { me } = p;
  const at: Record<string, number> = me.bagAt ?? {};
  const [pick, setPick] = useState<MaterialId | null>(null);
  const picked = pick ? MATERIALS.find((m) => m.id === pick) : null;
  const mats = newest(
    MATERIALS.filter((m) => (me.bag[materialKey(m.id)] ?? 0) > 0),
    (m) => at[materialKey(m.id)],
  );
  const dishes = newest(
    Object.entries(me.bag).filter(([k, n]) => k.startsWith("d:") && n > 0),
    ([k]) => at[k],
  );
  const rares = newest(
    RARE_ITEMS.filter((x) => (me.rares?.[x.id] ?? 0) > 0),
    (x) => me.dex?.[dexKey.rare(x.id)],
  );
  const none = !mats.length && !dishes.length && !rares.length;
  return (
    <Panel title={NAMES.bag} help={HELP.bag} onClose={p.close}>
      <p className="g-purse">
        {/* 並びはジュエル、コイン（G-152。あやと 2026-12-09）。ジュエルは持っているときだけ（決定 6-10。0 を出し続けない） */}
        {me.jewels.n > 0 && <Jewel n={me.jewels.n} size={20} />}
        <Coin n={me.coins} size={20} />
      </p>
      {none && <p className="g-note">冒険や畑、かまどで手に入れたものが、ここに入ります</p>}
      {mats.length > 0 && (
        <>
          <h3 className="g-h3">素材</h3>
          <ul className="g-grid">
            {mats.map((m) => {
              const k = materialKey(m.id);
              const it = itemOf(k);
              return (
                <li key={m.id}>
                  <button
                    className={pick === m.id ? "g-cell is-press is-on" : "g-cell is-press"}
                    aria-pressed={pick === m.id}
                    onClick={() => setPick((v) => (v === m.id ? null : m.id))}
                  >
                    <Pic src={it.img} size={40} />
                    <span className="g-cell-name">{it.name}</span>
                    <b className="g-count">×{me.bag[k]}</b>
                  </button>
                </li>
              );
            })}
          </ul>
          {picked && (
            <p className="g-holds" role="status">
              <b>{picked.name}</b>は、{picked.holds}のこと
            </p>
          )}
        </>
      )}
      {dishes.length > 0 && (
        <>
          <h3 className="g-h3">料理</h3>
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
        </>
      )}
      {rares.length > 0 && (
        <>
          <h3 className="g-h3">めずらしい品</h3>
          <ul className="g-grid">
            {rares.map((x) => (
              <li key={x.id} className="g-cell">
                <Pic src={gameSize(x.art)?.src ?? ""} size={40} />
                <span className="g-cell-name">{x.name}</span>
                <b className="g-count">×{me.rares[x.id]}</b>
              </li>
            ))}
          </ul>
          <p className="g-note">{NAMES.wear}で、手に持ったり、頭にのせたりできます</p>
        </>
      )}
    </Panel>
  );
}
