"use client";

/**
 * **趣味の画面の図鑑の札。**（VU-22）
 *
 * - その趣味の部だけ（料理=クッキング・外食=美食家・名所=名所写真家・旅の記録=旅歩き・ペット=ペット）。
 *   中身は口の `book` の部（`bookview.ts`。並びは載った新しい順・まだのものは後ろ。影絵は鍵も名前も来ない）
 * - 上に「n / m」。格子は絵が主役で、名前は押したあとの詳しい板で見せる。まだのものは影絵と「？？？」
 * - まだのものは、部ごとの線の絵と、手に入れ方の1行（「料理通りで食べる」「展望台で撮る」ほか。口の `how`。`bookview.ts`）
 * - 料理の部は、開いたレシピ（持っているレシピ。まだ作っていなくても絵と名前）と、開いていないレシピ（線の絵と、
 *   開き方の1行「レシピ屋で買える」「物語で開く」）を一目で分ける（#384 ⑭。口の `own`）
 * - 詳しい板から戻ると、押す前に見ていた所に戻る（`useKeepScroll4`）
 * - 押すと大きいイラスト・名前・いちばん良い星・数・元の配信の日付とサムネイル・配信への1押し
 * - 旅の記録は都市ごと、ペットは迎えた子ごとにまとめる（子の中に素材・珍品／覚えた芸）
 */

import { useState } from "react";
import { findPet, findRare } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { gameSize } from "../../../art";
import type { Hobby4 } from "../../api4";
import { dishPic4, foodPic4, mediaPic4, rarePic4 } from "../../pics";
import { ItemCell4, brName4 } from "../../ui/ItemCell4";
import { useKeepScroll4 } from "../../ui/panel";
import { Stars4 } from "../../ui/state";
import { iconSrc4 } from "../table4";
import { BOOK_LABEL4, PART_OF4, type BookItem4, type HobbyView4 } from "./hobby4";
import { boughtOf } from "../../story/bought";
import { storyLabel } from "../../story/items";
import { CHAPTERS } from "../../story/script";
import { Bought4 } from "../place/facility4";
import { cityArt4, foodName4 } from "../place/look4";

/** 口が足す2つ: 持っているがまだ作っていないレシピ `own`（料理の部）・まだのものの手に入れ方 `how`（どの部も） */
type Item4 = BookItem4 & { own?: true; how?: How4 };

/**
 * まだのものの手に入れ方の1行（数・確率を書かない。どこで手に入るかだけ。口の `bookview.ts` の `BookHow4`）。
 * 前は料理の部だけが持ち、ほかの4つの図鑑は「？？？」が並ぶだけで、次に何をすればよいか分からなかった
 */
export const HOW_LINE4 = {
  shop: "レシピ屋で買える",
  story: "物語で開く",
  eat: "料理通りで食べる",
  shot: "展望台で撮る",
  trip: "旅で見つける",
  rare: "旅の珍品",
  adopt: "ペットの家で迎える",
} as const;
export type How4 = keyof typeof HOW_LINE4;

/**
 * まだのものの絵（部ごとの線の絵。料理＝ふたをした皿・名所＝写真の枠・食材＝かご・珍品＝包み・ペット＝足あと）。前は趣味の
 * アイコンを黒く塗った同じ絵が全部のマスに並び、何の図鑑か分からなかった。中身の正体は見せない（V-C06-2・V-E03-4）
 */
const UNKNOWN: Record<How4, string> = {
  shop: "M10 44h44M14 44a18 18 0 0 1 36 0M32 26v-5M28 20h8M8 50h48",
  story: "M10 44h44M14 44a18 18 0 0 1 36 0M32 26v-5M28 20h8M8 50h48",
  eat: "M32 18a16 16 0 1 0 0 32a16 16 0 0 0 0-32M32 26a8 8 0 1 0 0 16a8 8 0 0 0 0-16M8 16v10a4 4 0 0 0 8 0V16M12 30v20M54 16c-5 3-5 14 0 16v18",
  shot: "M10 14h44v38H10zM16 20h32v22H16zM18 42l9-11 7 8 5-5 9 8M40 26a2.500 2.500 0 1 0 .1 0",
  trip: "M10 30h44l-5 22H15zM18 30a14 14 0 0 1 28 0M22 36v10M32 36v10M42 36v10",
  rare: "M12 28h40v24H12zM9 20h46v8H9zM32 20v32M32 20c-6-10-16-6-12 0M32 20c6-10 16-6 12 0",
  adopt: "M32 34c-7 0-13 7-12 12 1 6 8 4 12 4s11 2 12-4c1-5-5-12-12-12M17 26a4 5 0 1 0 .1 0M27 16a4 5 0 1 0 .1 0M37 16a4 5 0 1 0 .1 0M47 26a4 5 0 1 0 .1 0",
};
/** 口が手に入れ方を返さないとき（版の違う間）の、部ごとの線の絵 */
const HOW_OF: Record<Hobby4, How4> = { cook: "shop", gourmet: "eat", photo: "shot", travel: "trip", pet: "adopt" };

function Unknown({ how }: { how: How4 }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d={UNKNOWN[how]} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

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
  if (it.art) return mediaPic4(it.art.photo) ?? icon;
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
function Cell({ h, it, onPick }: { h: Hobby4; it: Item4; onPick: (it: BookItem4) => void }) {
  if (!it.key) {
    const how = it.how && HOW_LINE4[it.how] ? it.how : null;
    return (
      <li className={how ? "hb5-cell is-locked" : "hb5-cell"} data-how={it.how}>
        <span className="u4-cell is-unknown" role="img" aria-label={how ? `まだ載っていない。${HOW_LINE4[how]}` : "まだ載っていない"}>
          <Unknown how={how ?? HOW_OF[h]} />
        </span>
        <span className={how ? "hb5-cell-name is-how" : "hb5-cell-name is-shadow"} aria-hidden="true">
          {how ? HOW_LINE4[how] : "？？？"}
        </span>
      </li>
    );
  }
  const name = nameOf(it);
  return (
    <li className={it.art ? "hb5-cell is-photo" : it.own ? "hb5-cell is-own" : "hb5-cell"} data-own={it.own ? "" : undefined}>
      <ItemCell4 art={picOf(h, it)} name={name} n={it.n ?? 0} star={it.best ?? 0} onClick={() => onPick(it)} />
      <span className="hb5-cell-name">{brName4(name)}</span>
    </li>
  );
}

/** 押したあとの詳しい板 */
function Detail({ h, it, group, back }: { h: Hobby4; it: BookItem4; group: BookItem4 | null; back: () => void }) {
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
      {it.items && key.startsWith("p:") ? (
        <ul className="hb5-tricks is-big" aria-label="覚えた芸">
          {it.items
            .filter((t) => t.key)
            .map((t) => (
              <li key={t.key}>{t.name}</li>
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

export default function HobbyBook4({ h, v, onStory }: { h: Hobby4; v: HobbyView4; onStory?: (story: string) => void }) {
  const [pick, setPick] = useState<{ it: BookItem4; group: BookItem4 | null } | null>(null);
  const part = v.book?.parts.find((p) => p.id === PART_OF4[h]);
  const { ref, keep } = useKeepScroll4(!!pick);
  if (!part) return <p className="u5-empty">図鑑を読み込めませんでした。少し待ってから開き直してください。</p>;
  if (pick) {
    return (
      <div ref={ref}>
        <Detail h={h} it={pick.it} group={pick.group} back={() => setPick(null)} />
      </div>
    );
  }
  const show = (it: BookItem4, group: BookItem4 | null) => {
    keep();
    setPick({ it, group });
  };
  const bought = bookBought4(h, v, Date.now());

  const grouped = part.id === "trip" || part.id === "pet";
  return (
    <div className="hb5-book" ref={ref}>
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
                {part.id === "pet" ? (
                  <div className="hb5-petrow">
                    <ul className="u4-grid hb5-grid is-one">
                      <Cell h={h} it={{ ...g, items: g.items }} onPick={(it) => show(it, null)} />
                    </ul>
                    {/* まだの芸は「？？？」を並べず、数の1行にする（迎える前の子の横に「？？？」の札が6つ並んでいた） */}
                    {got ? (
                      <ul className="hb5-tricks" aria-label="覚えた芸">
                        {kids
                          .filter((t) => t.key)
                          .map((t) => (
                            <li key={t.key}>{t.name}</li>
                          ))}
                      </ul>
                    ) : (
                      <p className="hb5-tricks-n">
                        芸 {got} / {kids.length}
                      </p>
                    )}
                  </div>
                ) : (
                  <ul className="u4-grid hb5-grid">
                    {kids.map((x, j) => (
                      <Cell key={x.key ?? `s${j}`} h={h} it={x} onPick={(it) => show(it, g)} />
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="u4-grid hb5-grid">
          {part.items.map((x, i) => (
            <Cell key={x.key ?? `s${i}`} h={h} it={x} onPick={(it) => show(it, null)} />
          ))}
        </ul>
      )}
    </div>
  );
}
