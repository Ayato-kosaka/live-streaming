"use client";

/**
 * **趣味の画面の図鑑の札。**（VU-22）
 *
 * - その趣味の部だけ（料理=クッキング・外食=美食家・名所=名所写真家・旅の記録=旅歩き・ペット=ペット）。
 *   中身は口の `book` の部（`bookview.ts`。並びは載った新しい順・まだのものは後ろ。影絵は鍵も名前も来ない）
 * - 上に「n / m」。格子は絵が主役で、名前は押したあとの詳しい板で見せる。まだのものは影絵と「？？？」
 * - 料理の部は、開いたレシピ（持っているレシピ。まだ作っていなくても絵と名前）と、開いていないレシピ（影絵と、
 *   開き方の1行「レシピ屋で買える」「物語で開く」）を一目で分ける（#384 ⑭。口の `own`・`how`。`bookview.ts`）
 * - 手に入れて、まだ使っていないもの（食べていない料理・行っていない都市。口の `own`）も影絵にせず、
 *   絵と名前と、どこで使えるかを出す（VU-71。`story/whereNext.ts`）
 * - 押すと大きいイラスト・名前・いちばん良い星・数・どこで使えるかと「行き方」・元の配信の日付とサムネイル・配信への1押し
 * - 旅の記録は都市ごと、ペットは迎えた子ごとにまとめる（子の中に素材・珍品／覚えた芸）
 */

import { useState } from "react";
import { findPet, findRare } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { gameSize } from "../../../art";
import type { Hobby4 } from "../../api4";
import { dishPic4, foodPic4, rarePic4 } from "../../pics";
import { ItemCell4 } from "../../ui/ItemCell4";
import { Stars4 } from "../../ui/state";
import { iconSrc4 } from "../table4";
import { BOOK_LABEL4, PART_OF4, type BookItem4, type HobbyView4 } from "./hobby4";
import { boughtOf } from "../../story/bought";
import { storyLabel } from "../../story/items";
import { nextOf4 } from "../../story/whereNext";
import { CHAPTERS } from "../../story/script";
import { Bought4 } from "../place/facility4";
import { cityArt4, foodName4 } from "../place/look4";
import "./recipebook4.css";

/** 料理の部の項目（口が足す、開いていないレシピの開き方 `how`） */
type Item4 = BookItem4 & { how?: "shop" | "story" };

/** 開いていないレシピの1行（数・確率を書かない。開き方だけ） */
export const HOW_LINE4 = { shop: "レシピ屋で買える", story: "物語で開く" } as const;

const idOf = (key: string) => key.slice(key.indexOf(":") + 1);
const watch = (v: string, t?: number) => `https://www.youtube.com/watch?v=${v}${t ? `&t=${t}s` : ""}`;
const thumb = (v: string) => `https://i.ytimg.com/vi/${v}/mqdefault.jpg`;
const day = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");

/** 料理の配信（料理の記録。作った回があればその回） */
function dishStream(slug: string): { date: string; v: string; t?: number } | null {
  const ss = recipeBySlug(slug)?.streams ?? [];
  const s = ss.find((x) => x.label === "調理") ?? ss[0];
  return s ? { date: s.date, v: s.videoId } : null;
}

/** 項目の名前（口が返す名前。料理は料理の記録から引く） */
function nameOf(it: BookItem4): string {
  if (!it.key) return "？？？";
  if (it.key.startsWith("d:")) return recipeBySlug(idOf(it.key))?.name ?? it.name ?? "新しい料理";
  return it.name ?? "新しいもの";
}

/** 項目の絵（品の表から引く。引けなければ趣味のアイコン） */
function picOf(h: Hobby4, it: BookItem4): string {
  const icon = iconSrc4(h);
  if (!it.key) return icon;
  const id = idOf(it.key);
  if (it.key.startsWith("d:")) return dishPic4(id) ?? icon;
  if (it.art) return it.art.photo;
  if (it.key.startsWith("r:")) {
    const r = findRare(id);
    return (r ? gameSize(r.art)?.src : rarePic4(id)) ?? icon;
  }
  if (it.key.startsWith("m:")) return foodPic4(id) ?? icon;
  if (it.key.startsWith("p:")) {
    const p = findPet(id);
    return (p ? gameSize(p.art)?.src : null) ?? icon;
  }
  return icon;
}

/** 数の言葉（口が数を返す料理と珍品だけ） */
function countLine(it: BookItem4): string | null {
  if (!it.key || !it.n) return null;
  if (it.key.startsWith("d:")) return `作った数 ${it.n}皿`;
  if (it.key.startsWith("r:")) return `見つけた数 ${it.n}こ`;
  return null;
}

/** 格子の1マス（まだのものは押せない影絵） */
function Cell({ h, it, at, onPick }: { h: Hobby4; it: Item4; at?: string | null; onPick: (it: BookItem4) => void }) {
  if (!it.key) {
    const how = it.how ? HOW_LINE4[it.how] : null;
    return (
      <li className={how ? "hb5-cell is-locked" : "hb5-cell"} data-how={it.how}>
        <span className="u4-cell is-shadow" aria-label={how ? `まだ開いていないレシピ。${how}` : "まだ載っていない"}>
          <img src={iconSrc4(h)} alt="" width={64} height={64} draggable={false} />
          {how ? (
            <svg className="rb4-lock" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <rect x="5" y="10.5" width="14" height="10" rx="2.4" fill="#fff8e6" stroke="#7a5a26" strokeWidth="1.8" />
              <path d="M8.4 10.5V8a3.6 3.6 0 0 1 7.2 0v2.5" fill="none" stroke="#7a5a26" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="12" cy="15.4" r="1.5" fill="#7a5a26" />
            </svg>
          ) : null}
        </span>
        <span className={how ? "hb5-cell-name rb4-how" : "hb5-cell-name is-shadow"}>
          {/* 2行になるときは「レシピ屋で／買える」と句の切れ目で折る（語の途中で折らない） */}
          {how ? how.split(/(?<=で)/).map((p) => <span key={p} className="rb4-how-part">{p}</span>) : "？？？"}
        </span>
      </li>
    );
  }
  const name = nameOf(it);
  return (
    <li className={it.art ? (it.own ? "hb5-cell is-photo is-own" : "hb5-cell is-photo") : it.own ? "hb5-cell is-own" : "hb5-cell"} data-own={it.own ? "" : undefined}>
      <ItemCell4 art={picOf(h, it)} name={name} n={it.n ?? 0} star={it.best ?? 0} onClick={() => onPick(it)} />
      <span className="hb5-cell-name">{name}</span>
      {at ? <small className="hb5-cell-at">{at}</small> : null}
    </li>
  );
}

/** 押したあとの詳しい板 */
function Detail({ h, it, v, group, back, onGo }: { h: Hobby4; it: BookItem4; v: HobbyView4; group: BookItem4 | null; back: () => void; onGo?: (place: string) => void }) {
  const key = it.key ?? "";
  const stream = key.startsWith("d:") ? dishStream(idOf(key)) : (it.src ?? group?.src ?? null);
  const recipe = key.startsWith("d:") ? recipeBySlug(idOf(key)) : null;
  const pet = key.startsWith("p:") ? findPet(idOf(key)) : null;
  const count = countLine(it);
  const photo = !!it.art;
  return (
    <div className="hb5-detail" data-item={key}>
      <button type="button" className="bg5-back" onClick={back}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        図鑑にもどる
      </button>
      <div className={photo ? "bg5-big is-photo" : "bg5-big"}>
        <img src={picOf(h, it)} alt="" width={168} height={168} draggable={false} />
      </div>
      <h3 className="bg5-name">{nameOf(it)}</h3>
      {recipe?.local ? <p className="hb5-local">{recipe.local}</p> : null}
      {group?.key ? <p className="bg5-from">{group.name}で見つけたもの</p> : null}
      {pet?.from ? <p className="bg5-from">{pet.from}で出会った子</p> : null}
      {it.best || count ? (
        <p className="bg5-meta">
          {it.best ? <Stars4 n={it.best} size={22} inline /> : null}
          {count ? <span>{count}</span> : null}
        </p>
      ) : null}
      <NextRow4 k={key} v={v} onGo={onGo} />
      {it.items && key.startsWith("p:") ? (
        <ul className="hb5-tricks is-big" aria-label="覚えた芸">
          {it.items.map((t, i) => (
            <li key={t.key ?? `t${i}`} className={t.key ? undefined : "is-shadow"}>
              {t.key ? t.name : "？？？"}
            </li>
          ))}
        </ul>
      ) : null}
      {stream ? (
        <a className="hb5-stream" href={watch(stream.v, stream.t)} target="_blank" rel="noopener noreferrer">
          <img src={thumb(stream.v)} alt="" width={160} height={90} loading="lazy" />
          <span className="hb5-stream-txt">
            <span>{day(stream.date)}の配信</span>
            <b>配信を見る</b>
          </span>
        </a>
      ) : null}
    </div>
  );
}

/** 次に使う所の1行と「行き方」（`story/whereNext.ts`。押すと板を閉じて、島に足あとの道を出す） */
function NextRow4({ k, v, onGo }: { k: string; v: HobbyView4; onGo?: (place: string) => void }) {
  const n = nextOf4(k, v);
  if (!n) return null;
  return (
    <div className="hb5-next" data-next={n.go}>
      <span>{n.line}</span>
      {onGo ? (
        <button type="button" className="u4-btn is-sub hb5-next-go" onClick={() => onGo(n.go)}>
          行き方
        </button>
      ) : null}
    </div>
  );
}

/** 趣味ごとの、レシピ屋で買って受け取る前の中身の種類（`story/bought.ts`） */
const BOUGHT_KIND4: Partial<Record<Hobby4, "recipe" | "trip" | "dish">> = { cook: "recipe", travel: "trip", gourmet: "dish" };

/**
 * **買って受け取る前の中身**（図鑑の上に「準備中」の行で出し、「物語を見る」で左上の札をその物語にする。VU-66）。
 * 影絵のマスは鍵を持たないので、買ったレシピが図鑑で見えなかった（オーナー 2026-12-20「図鑑にクリームシチューが見えない」）。
 * 名前は台本の章の題、絵はレシピなら料理の絵・行き先なら都市の絵
 */
export function bookBought4(h: Hobby4, v: Pick<HobbyView4, "story" | "travel">, now: number) {
  const kind = BOUGHT_KIND4[h];
  if (!kind) return [];
  const names = {
    name: (f: string) => foodName4(f, v.travel?.names?.foods),
    city: (id: string) => v.travel?.cities.find((c) => c.id === id)?.name ?? null,
  };
  return boughtOf(v.story, kind, now, names).map((b) => ({
    ...b,
    name: CHAPTERS[b.story]?.title ?? storyLabel(b.story),
    art: kind === "trip" ? cityArt4(b.id) : dishPic4(b.id),
  }));
}

export default function HobbyBook4({ h, v, onStory, onGo }: { h: Hobby4; v: HobbyView4; onGo?: (place: string) => void; onStory?: (story: string) => void }) {
  const [pick, setPick] = useState<{ it: BookItem4; group: BookItem4 | null } | null>(null);
  const part = v.book?.parts.find((p) => p.id === PART_OF4[h]);
  if (!part) return <p className="u5-empty">図鑑を読み込めませんでした。少し待ってから開き直してください。</p>;
  if (pick) return <Detail h={h} it={pick.it} v={v} group={pick.group} onGo={onGo} back={() => setPick(null)} />;
  const bought = bookBought4(h, v, Date.now());

  const grouped = part.id === "trip" || part.id === "pet";
  return (
    <div className="hb5-book">
      <p className="hb5-count">
        <span>{BOOK_LABEL4[h]}</span>
        <b>{part.got}</b> / {part.of}
      </p>
      <Bought4 rows={bought} label="準備中" onStory={onStory} />
      {grouped ? (
        <ul className="hb5-groups">
          {part.items.map((g, i) => {
            const kids = g.items ?? [];
            const got = kids.filter((x) => x.key).length;
            return (
              <li key={g.key ?? `g${i}`} className={g.key ? "hb5-group" : "hb5-group is-shadow"}>
                <p className="hb5-group-h">
                  <b>{g.key ? g.name : "？？？"}</b>
                  <span>
                    {got} / {kids.length}
                  </span>
                </p>
                {g.own && g.key ? <NextRow4 k={g.key} v={v} onGo={onGo} /> : null}
                {part.id === "pet" ? (
                  <div className="hb5-petrow">
                    <ul className="u4-grid hb5-grid is-one">
                      <Cell h={h} it={{ ...g, items: g.items }} onPick={(it) => setPick({ it, group: null })} />
                    </ul>
                    <ul className="hb5-tricks" aria-label="覚えた芸">
                      {kids.map((t, j) => (
                        <li key={t.key ?? `t${j}`} className={t.key ? undefined : "is-shadow"}>
                          {t.key ? t.name : "？？？"}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <ul className="u4-grid hb5-grid">
                    {kids.map((x, j) => (
                      <Cell key={x.key ?? `s${j}`} h={h} it={x} onPick={(it) => setPick({ it, group: g })} />
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="u4-grid hb5-grid">
          {/* 受け取って、まだ食べていない料理が先頭（いちばん新しく手に入れたもの。VU-71） */}
          {[...part.items.filter((x) => h === "gourmet" && x.own), ...part.items.filter((x) => h !== "gourmet" || !x.own)].map((x, i) => (
            <Cell key={x.key ?? `s${i}`} h={h} it={x} at={h === "gourmet" && x.own ? "新しい料理" : null} onPick={(it) => setPick({ it, group: null })} />
          ))}
        </ul>
      )}
    </div>
  );
}
