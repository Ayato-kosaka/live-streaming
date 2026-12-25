"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、島の発展の欄。**（#1774。`/me/game-v4` だけが使う）
 *
 * 口が返す `coop`（`functions/src/game/v4/coop.ts` の `coopView4` と、`alert4.ts` の `alertCard4`）を並べる。
 * 操作は無い（共同クエストは、ほかの欄で遊んだ数だけで進む。届ける操作を置かない。V-F01-2）。
 *
 * - 名所・旅・コンロ・編集の4行に、いまの数と次の数、次までの進みを出す。進める遊びを添える
 * - 島のみんなで遊んだ回数を、遊びごとに出す（人の名前と人数は出さない。V-G07-1）
 * - 投げ銭のアラートに出る着せ替え（手に持つ品と連れている子）を出す（V-A06-1）
 *
 * 遊ぶ島の画面ではない。運営とテスターが、遊んだ数で島が育つかを本物の口で見るための台。
 */

import { findPet } from "@/content/game";
import { gameSize } from "../art";
import type { Coop4, CoopRow4, Count4, View4 } from "./api4";
import { holdSrc, wearName, type Book4, type Hold } from "./BookBench";
import { Head4 } from "./Help4";
import { nameOfKey4 } from "./name4";
import "./coop4.css";

/** 口が返す欄の全部（人の画面は `rows`・`plots` だけを読む） */
type CoopAll4 = Coop4 & {
  counts: Record<Count4, number> | null;
  card: { item: string | null; hold: Hold | null; pet: string | null };
};

const ROW: Record<CoopRow4["kind"], { name: string; unit: string }> = {
  landmark: { name: "建った名所", unit: "軒" },
  tripSlot: { name: "いちどに待てる旅の荷物", unit: "つ" },
  stove: { name: "コンロ", unit: "台" },
  editSlot: { name: "同時に編集できるショート", unit: "本" },
};

const KIND: Record<Count4, string> = {
  cook: "料理",
  trip: "旅",
  dine: "外食",
  shot: "撮影",
  gather: "採集",
  edit: "ショート",
};
const ORDER: Count4[] = ["cook", "trip", "dine", "shot", "gather", "edit"];

type Props = { v: View4 };

export default function CoopBench({ v }: Props) {
  const c = v.coop as CoopAll4 | undefined;
  if (!c) return null;
  const book = (v as View4 & { book?: Book4 }).book;
  const holding = holdSrc(c.card.hold);
  const pet = c.card.pet ? findPet(c.card.pet) : null;
  const petPic = pet ? gameSize(pet.art)?.src ?? null : null;

  return (
    <section className="lv4-card co4" aria-labelledby="co4-h">
      <Head4 id="co4-h" help="coop">島の発展</Head4>
      {c.rows.length ? (
        <ul className="co4-rows">
          {c.rows.map((r) => {
            const pct = Math.round(r.ratio * 100);
            return (
              <li key={r.kind} className="co4-row">
                <p className="co4-top">
                  <b className="co4-name">{ROW[r.kind].name}</b>
                  <span className="co4-num">
                    {r.now}{ROW[r.kind].unit}
                    {r.next !== null ? <span className="co4-next"> → {r.next}{ROW[r.kind].unit}</span> : <span className="co4-next"> 全部ひらいた</span>}
                  </span>
                </p>
                <div className="co4-bar" role="progressbar" aria-label={`${ROW[r.kind].name}の次まで`}
                  aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.next !== null ? pct : 100}>
                  <span style={{ width: `${r.next !== null ? pct : 100}%` }} />
                </div>
                {r.next !== null ? (
                  <p className="co4-by">
                    {ORDER.filter((k) => r.by.includes(k)).map((k) => <span key={k} className="co4-chip">{KIND[k]}</span>)}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {c.plots?.length ? (
        <div className="co4-counts">
          <h3 className="co4-h">建設中の名所</h3>
          <dl className="co4-grid">
            {c.plots.map((p) => (
              <div key={p.id}>
                <dt>{nameOfKey4(`l:${p.id}`, p.name)}</dt>
                <dd>
                  {p.have.toLocaleString("ja-JP")} / {p.need.toLocaleString("ja-JP")}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {c.counts ? (
        <div className="co4-counts">
          <h3 className="co4-h">島のみんなで遊んだ回数</h3>
          <dl className="co4-grid">
            {ORDER.map((k) => (
              <div key={k}>
                <dt>{KIND[k]}</dt>
                <dd>{Math.floor(c.counts?.[k] ?? 0).toLocaleString("ja-JP")}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      <div className="co4-card">
        <h3 className="co4-h">投げ銭のアラートに出る姿</h3>
        <div className="co4-slots">
          <p className="co4-slot">
            {holding ? <img src={holding} alt="" /> : <span className="co4-noart" aria-hidden="true" />}
            <span>
              <span className="co4-k">手に持つ品</span>
              <b>{c.card.item ? wearName(book, c.card.item) : "なし"}</b>
            </span>
          </p>
          <p className="co4-slot">
            {petPic ? <img src={petPic} alt="" /> : <span className="co4-noart" aria-hidden="true" />}
            <span>
              <span className="co4-k">連れている子</span>
              <b>{pet?.name ?? "なし"}</b>
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
