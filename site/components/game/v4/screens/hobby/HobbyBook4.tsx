"use client";

/**
 * **趣味の画面の図鑑の札。**（VU-22）
 *
 * - その趣味の部だけ（料理=クッキング・外食=美食家・名所=名所写真家・旅の記録=旅歩き・ペット=ペット）。
 *   中身は口の `book` の部（`bookview.ts`。並びは載った新しい順・まだのものは後ろ。影絵は鍵も名前も来ない）
 * - 上に「n / m」。格子は載ったもの → まだのもの
 * - まだのもののうち、**ほかの画面でもう名前を見せているもの**（習熟度の梯子の料理・乗り場の都市・ペットの家の子）は、淡い絵と
 *   名前と手に入れ方で1つずつ出す（`known4`）。名前をまだ見せていないものは、手に入れ方ごとに「あと23か所」の1枚にまとめる
 *   （`Rest`。同じ線の絵が23個並び、次に何をすればよいか分からなかった）。口は影絵の鍵を返さない（V-C06-2・V-E03-4）
 * - 手に入れ方は「レシピ屋で買える」「レベルが上がると並ぶ」「お話でもらう」など（口の `how`。`bookview.ts`）。「買える」は、
 *   いまレシピ屋に並んでいるものだけ
 * - 料理の部は、開いたレシピ（持っているレシピ。まだ作っていなくても絵と名前）が、まだのものより前（#384 ⑭。口の `own`）
 * - 受け取って、まだ食べていない料理も同じ形で、通りの名前を添える。詳しい板に、次に使う所の1行（VU-94。
 *   `story/whereNext.ts`。行き方のボタンは置かない。VU-20）
 * - 詳しい板から戻ると、押す前に見ていた所に戻る（`useKeepScroll4`）
 * - 美食家の図鑑は4つの段で埋まる（V-E03-1）: どの通りにいるかだけ（通りごとの数）→ 見かけた（影絵と名前）→ レシピがある（色つき）→
 *   食べた。いま開いているか・次はいつかは、どの段でも出さない
 * - 押すと大きいイラスト・名前・いちばん良い星・数・元の配信の日付とサムネイル・配信への1押し
 * - 旅の記録は都市ごと、ペットは迎えた子ごとにまとめる（子の中に素材・珍品／覚えた芸）
 */

import { cutAfter } from "@/lib/cut";
import { useEffect, useState, type ComponentProps } from "react";
import { findPet, findRare } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { nameOfKey4 } from "../../name4";
import { gameSize } from "../../../art";
import type { Hobby4 } from "../../api4";
import { now4 } from "../../clock4";
import { INK4, dishUrl4 } from "../../dishArt4";
import { dishPic4, foodPic4, mediaPic4, rarePic4 } from "../../pics";
import { InnerBack4 } from "../../ui/inner4";
import { ItemCell4, brName4 } from "../../ui/ItemCell4";
import { useKeepScroll4 } from "../../ui/panel";
import { Stars4 } from "../../ui/state";
import { iconSrc4 } from "../table4";
import { BOOK_LABEL4, PART_OF4, type BookItem4, type HobbyView4, type Where4 } from "./hobby4";
import { placeArt4 } from "../table4";
import { nextOf4 } from "../../story/whereNext";
import { openOf4 } from "../../places4";
import type { PlaceId4 } from "../../district";
import { Lights4 } from "../../world/photo/Lights4";
import { BOUGHT_OF4, BoughtList4, boughtRows4 } from "../place/bought4";
import { cityArt4 } from "../place/look4";
import { backTo4 } from "../../terms4";
import { GoBtn4, GuideTo4 } from "../../ui/guide4";

/** 案内の道に要るもの（`ui/guide4.tsx`） */
type Road4 = Omit<ComponentProps<typeof GoBtn4>, "go" | "sub">;
/** 口が足す3つ: 持っているがまだ使っていないレシピ・料理 `own`（料理・外食の部）・まだのものの手に入れ方 `how`（どの部も）・要る旅歩きのレベル `travel` */
type Item4 = BookItem4 & { own?: true; how?: How4; travel?: number };

/**
 * まだのものの手に入れ方の1行（数・確率を書かない。どこで手に入るかだけ。口の `bookview.ts` の `BookHow4`。レシピ屋の言葉は
 * 習熟度の画面の `gainShort4` と同じ）。前は料理の部だけが持ち、ほかの4つの図鑑は「？？？」が並ぶだけで、次に何をすればよいか
 * 分からなかった
 */
export const HOW_LINE4 = {
  shop: "レシピ屋で買える",
  story: "お話でもらう",
  bought: "お話のとちゅう",
  later: "レベルが上がると並ぶ",
  wait: "お話が進むと並ぶ",
  eat: "料理通りで食べる",
  shot: "展望の塔で撮る",
  trip: "旅で見つける",
  rare: "旅でまれに見つかる",
  adopt: "ペットの家で迎える",
  goal: "行き先をレシピ屋で買う",
  far: "レベルが上がると行ける",
  veil: "布を外すと撮れる",
  build: "島に建つと撮れる",
  grow: "レベルが上がると撮れる",
} as const;
export type How4 = keyof typeof HOW_LINE4;
/** 手に入れ方と、要る旅歩きのレベル */
type Way4 = { how: How4; travel?: number };

/**
 * 手に入れ方の1行（材料の街に旅歩きのレベルが届いていなければ、要るレベル）。
 * @param w 手に入れ方
 * @return 字
 */
export const howLine4 = (w: Way4): string => (w.how === "wait" && w.travel ? `旅歩きのレベル${w.travel}で並ぶ` : HOW_LINE4[w.how]);

/** 名前の下の1行（手に入れ方・通りの名前）。2行になるときは「レシピ屋で／買える」と句の切れ目で折る（語の途中で折らない） */
function Under({ t }: { t: string }) {
  return cutAfter(t, /[のと](?!ち)|[でが](?!る)/g)
    .map((p) => (
      <span key={p} className="hb5-how-part">
        {p}
      </span>
    ));
}
const How = ({ w }: { w: Way4 }) => <Under t={howLine4(w)} />;

const SHOT_LINE = "M10 14h44v38H10zM16 20h32v22H16zM18 42l9-11 7 8 5-5 9 8M40 26a2.500 2.500 0 1 0 .1 0";
const TRIP_LINE = "M10 30h44l-5 22H15zM18 30a14 14 0 0 1 28 0M22 36v10M32 36v10M42 36v10";
const DISH_LINE = "M10 44h44M14 44a18 18 0 0 1 36 0M32 26v-5M28 20h8M8 50h48";
/**
 * 手に入れ方ごとの線の絵（料理＝ふたをした皿・名所＝写真の枠・食材＝かご・珍品＝包み・ペット＝足あと）。中身の正体は見せない
 * （V-C06-2・V-E03-4）
 */
const UNKNOWN: Record<How4, string> = {
  shop: DISH_LINE,
  story: DISH_LINE,
  bought: DISH_LINE,
  later: DISH_LINE,
  wait: DISH_LINE,
  eat: "M32 18a16 16 0 1 0 0 32a16 16 0 0 0 0-32M32 26a8 8 0 1 0 0 16a8 8 0 0 0 0-16M8 16v10a4 4 0 0 0 8 0V16M12 30v20M54 16c-5 3-5 14 0 16v18",
  shot: SHOT_LINE,
  veil: SHOT_LINE,
  build: SHOT_LINE,
  grow: SHOT_LINE,
  trip: TRIP_LINE,
  goal: TRIP_LINE,
  far: TRIP_LINE,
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
  if (it.key.startsWith("d:")) return nameOfKey4(it.key, it.name ?? "新しい料理");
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

/** 名前の分からない残りの1組（手に入れ方と数） */
type Rest4 = Way4 & { n: number };
/** まだ載っていないが、ほかの画面でもう名前を見せているもの */
type Known4 = { key: string; name: string; art: string | null; photo?: boolean; want: Way4 };
/** 梯子の在りか → 図鑑の手に入れ方（口の `bookview.ts` の `HOW_OF4` と同じ。古い口は在りかを返さない） */
const WANT4: Record<Where4, How4> = { done: "eat", story: "bought", chapter: "story", shelf: "shop", wait: "wait", later: "later" };

/**
 * まだのもののうち、名前を出してよいもの（習熟度の梯子に名前つきで並ぶ料理）。
 * @param h 趣味
 * @param v 口の答え
 * @param has もう載っている・持っている鍵
 * @return 並び（梯子の順）
 */
function known4(h: Hobby4, v: HobbyView4, has: ReadonlySet<string>): Known4[] {
  const out: Known4[] = [];
  for (const g of (v.hobbies.find((x) => x.id === h)?.ladder ?? []).flatMap((s) => s.gains)) {
    if (g.kind === "recipe") {
      const name = nameOfKey4(`d:${g.id}`, "");
      if (name) out.push({ key: `d:${g.id}`, name, art: dishPic4(g.id), want: { how: (g.where && WANT4[g.where]) || "shop", travel: g.travel } });
    } else if (g.kind === "dish" && g.id && g.name) out.push({ key: `o:${g.id}`, name: g.name, art: mediaPic4(g.photo), photo: true, want: { how: WANT4[g.where] ?? "shop" } });
  }
  return out.filter((x) => !!x.art && !has.has(x.key));
}

/**
 * まだのものを、名前を出せるもの（手に入れ方つき）と、残り（手に入れ方ごとの数）に分ける。
 * @param dark まだのもの（口の影絵。鍵が無く、手に入れ方だけ）
 * @param known 名前を出せるもの
 * @param h 趣味
 * @return 名前を出せるものと、残りの数
 */
export function splitDark4(dark: readonly Item4[], known: readonly Known4[], h: Hobby4): { known: (Known4 & Way4)[]; rest: Rest4[] } {
  const hows = dark.map((x): Way4 => (x.how && HOW_LINE4[x.how] ? { how: x.how, travel: x.travel } : { how: HOW_OF[h] }));
  const first = known.slice(0, hows.length).map((k) => {
    /* 口の影絵は鍵を持たないので、同じ手に入れ方の1つに当てる（字は口の手に入れ方のまま） */
    const at = Math.max(0, hows.findIndex((w) => howLine4(w) === howLine4(k.want)));
    return { ...k, ...hows.splice(at, 1)[0] };
  });
  const rest: Rest4[] = [];
  for (const w of hows) {
    const r = rest.find((x) => howLine4(x) === howLine4(w));
    if (r) r.n += 1;
    else rest.push({ ...w, n: 1 });
  }
  return { known: first, rest };
}

/** 数え方（残りの数の字） */
const UNIT4: Record<Hobby4, string> = { cook: "品", gourmet: "品", photo: "か所", travel: "つ", pet: "匹" };

/**
 * 名前の分からない残り（手に入れ方ごとに1枚）
 * @param art まだ1つも載っていない図鑑で、手に入る所の絵を大きく出すときだけ（線の絵1枚では、白い紙が残るだけだった）
 */
function Rest({ h, rest, art }: { h: Hobby4; rest: readonly Rest4[]; art?: string | null }) {
  if (!rest.length) return null;
  if (art && rest.length === 1) {
    return (
      <div className="hb5-first">
        <span className="hb5-first-art" aria-hidden="true">
          <img src={art} alt="" draggable={false} />
        </span>
        <p>
          <b>{howLine4(rest[0])}</b>
          <span>
            あと{rest[0].n}
            {UNIT4[h]}
          </span>
        </p>
      </div>
    );
  }
  return (
    <ul className="hb5-rest" aria-label="まだのもの">
      {rest.map((r) => (
        <li key={howLine4(r)} data-how={r.how}>
          <Unknown how={r.how} />
          <span>
            <b>
              あと{r.n}
              {UNIT4[h]}
            </b>
            <small><How w={r} /></small>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** まだのものの1マス（名前と淡い絵。押せない） */
function Dark({ art, name, way, photo }: { art: string; name: string; way: Way4 | null; photo?: boolean }) {
  return (
    <li className={photo ? "hb5-cell is-locked is-photo" : "hb5-cell is-locked"}>
      <span className="u4-cell is-dark" role="img" aria-label={`${name}（まだ載っていない）`}>
        <img src={art} alt="" draggable={false} />
      </span>
      <span className="hb5-cell-name">{brName4(name)}</span>
      {way ? (
        <span className="hb5-cell-name is-how">
          <How w={way} />
        </span>
      ) : null}
    </li>
  );
}

/** 見かけた料理の1マス（影絵と名前。押すと、見かけた日と通り） */
function Seen({ it, onPick }: { it: Item4; onPick: () => void }) {
  const met = it.met!;
  return (
    <li className="hb5-cell is-seen" data-met={met.id}>
      <ItemCell4 art={dishUrl4(met.id, INK4)} name={`${met.name}（見かけた料理）`} onClick={onPick} />
      <span className="hb5-cell-name">{brName4(met.name)}</span>
      {it.street ? <span className="hb5-cell-name is-how"><Under t={it.street} /></span> : null}
    </li>
  );
}

/** まだ見かけていない料理（通りごとに1枚。料理の正体は出さない） */
function Unseen({ items }: { items: readonly Item4[] }) {
  const n = new Map<string, number>();
  for (const x of items) n.set(x.street!, (n.get(x.street!) ?? 0) + 1);
  if (!n.size) return null;
  return (
    <>
      <h3 className="hb5-h is-dark">まだ見かけていない</h3>
      <ul className="hb5-rest is-street" aria-label="まだ見かけていない料理">
        {[...n].map(([street, k]) => (
          <li key={street} data-street={street}>
            <img src={dishUrl4(null, INK4)} alt="" draggable={false} />
            <span>
              <b>{street}</b>
              <small>あと{k}品</small>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** 見かけた料理の詳しい板 */
function SeenDetail({ it, back, road }: { it: Item4; back: () => void; road: Road4 }) {
  const met = it.met!;
  const d = new Date(met.at + 9 * 3600_000);
  return (
    <div className="hb5-detail" data-met={met.id}>
      <Back back={back} />
      <div className="bg5-big is-seen">
        <img src={dishUrl4(met.id, INK4)} alt="" width={168} height={168} draggable={false} />
      </div>
      <h3 className="bg5-name">{met.name}</h3>
      <p className="bg5-from">
        {d.getUTCMonth() + 1}月{d.getUTCDate()}日に、{it.street}で見かけた
      </p>
      <p className="hb5-where">レシピを手に入れると、この料理の店に入れます</p>
      {/* 棚に並んでいるときだけ、買いに行く道を出す。並ぶ前は、いつ手に入るか */}
      {it.how === "shop" ? (
        <GoBtn4 go={{ to: "recipe" }} {...road} />
      ) : it.how && HOW_LINE4[it.how] ? (
        <p className="hb5-seen-how">{it.how === "later" && met.level ? `美食家のレベル${met.level}で、レシピ屋に並ぶ` : howLine4({ how: it.how, travel: it.travel })}</p>
      ) : null}
    </div>
  );
}

/** 格子の1マス（載ったもの・持っているレシピ。押すと詳しい板） */
function Cell({ h, it, onPick, bare = false, at }: { h: Hobby4; it: Item4; onPick: (it: BookItem4) => void; bare?: boolean; at?: string | null }) {
  const name = nameOf(it);
  return (
    <li className={it.art ? "hb5-cell is-photo" : it.own ? "hb5-cell is-own" : "hb5-cell"} data-own={it.own ? "" : undefined}>
      <ItemCell4 art={picOf(h, it)} name={name} n={it.n ?? 0} star={it.best ?? 0} onClick={() => onPick(it)} />
      {/* 見出しに名前がある並び（ペット）では、絵の下で繰り返さない */}
      {bare ? null : <span className="hb5-cell-name">{brName4(name)}</span>}
      {at ? <span className="hb5-cell-name is-how"><Under t={at} /></span> : null}
    </li>
  );
}

/** 図鑑の一覧へ戻る */
function Back({ back }: { back: () => void }) {
  return (
    <>
      <button type="button" className="bg5-back" onClick={back}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {backTo4("図鑑")}
      </button>
      <InnerBack4 onClose={back} />
    </>
  );
}

/** 押したあとの詳しい板 */
function Detail({ h, it, v, group, back }: { h: Hobby4; it: BookItem4; v: HobbyView4; group: BookItem4 | null; back: () => void }) {
  const key = it.key ?? "";
  const stream = key.startsWith("d:") ? dishStream(idOf(key)) : (it.src ?? group?.src ?? null);
  const recipe = key.startsWith("d:") ? recipeBySlug(idOf(key)) : null;
  const pet = key.startsWith("p:") ? findPet(idOf(key)) : null;
  const count = countLine(it);
  const photo = !!it.art;
  /* まだ始めていない施設へは送らない */
  const to = nextOf4(key, v);
  const next = to && openOf4(v, to.go as PlaceId4).open === false ? null : to;
  return (
    <div className="hb5-detail" data-item={key}>
      <Back back={back} />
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
      {it.lights?.length ? (
        <p className="bg5-meta">
          <span>撮った光</span>
          <Lights4 had={it.lights} off="#a98a5e" />
        </p>
      ) : null}
      {next ? <p className="hb5-where">{next.line}</p> : null}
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

/**
 * 都市・子の見出しと、まだのものの名前。鍵の無い組は、ほかの画面で名前を見せているもの（乗り場の都市・ペットの家で会える子）を
 * 並びの順に当てる。数が合わなければ（版の違う間）当てない。
 * @param h 趣味
 * @param v 口の答え
 * @param groups 図鑑の組
 * @return 組ごとの名前と絵（分からなければ null）
 */
function groupFaces4(h: Hobby4, v: HobbyView4, groups: readonly BookItem4[]): ({ id: string; name: string; art: string | null } | null)[] {
  const has = new Set(groups.map((g) => g.key));
  const pets = v.pet?.shop ?? [];
  const cities = v.travel?.cities ?? [];
  const left =
    h === "pet"
      ? pets.filter((p) => !has.has(`p:${p.id}`)).map((p) => ({ id: p.id, name: p.name, art: gameSize(p.art)?.src ?? null }))
      : (cities.length === groups.length ? cities : []).filter((c) => !has.has(`t:${c.id}`)).map((c) => ({ id: c.id, name: c.name, art: cityArt4(c.id) }));
  return groups.map((g) => {
    if (!g.key) return left.shift() ?? null;
    const id = idOf(g.key);
    return { id, name: g.name ?? "", art: g.key.startsWith("t:") ? cityArt4(id) : null };
  });
}

export default function HobbyBook4({
  h,
  v,
  onIsland,
  onInner,
  road,
}: {
  h: Hobby4;
  v: HobbyView4;
  /** 図鑑を閉じて島に戻る（「物語を見る」「会いに行く」のあと） */
  onIsland: () => void;
  /** 詳しい板を開いた・閉じた（左上の「＜」が、島でなく一覧へ戻るように） */
  onInner?: (inner: { back: () => void } | null) => void;
  /** 見かけた料理からレシピ屋への道 */
  road: Road4;
}) {
  const [pick, setPick] = useState<{ it: BookItem4; group: BookItem4 | null } | null>(null);
  const part = v.book?.parts.find((p) => p.id === PART_OF4[h]);
  const { ref, keep } = useKeepScroll4(!!pick);
  const open = !!pick;
  useEffect(() => {
    if (!open || !onInner) return;
    onInner({ back: () => setPick(null) });
    return () => onInner(null);
  }, [open, onInner]);
  if (!part) return <GuideTo4 g={{ why: "empty", line: "図鑑を読み込めませんでした。少し待ってから開き直してください。", go: { home: true } }} view={null} onRoute={onIsland} onHome={onIsland} />;
  if (pick) {
    return (
      <div ref={ref}>
        {pick.it.key ? (
          <Detail h={h} it={pick.it} v={v} group={pick.group} back={() => setPick(null)} />
        ) : (
          <SeenDetail it={pick.it} back={() => setPick(null)} road={road} />
        )}
      </div>
    );
  }
  const show = (it: BookItem4, group: BookItem4 | null) => {
    keep();
    setPick({ it, group });
  };
  /* **買って受け取る前の中身**（図鑑の上に「準備中」の行で出し、押すと左上の札をその物語にする。VU-66）。影絵のマスは鍵を
     持たないので、買ったレシピが図鑑で見えなかった（オーナー 2026-12-20「図鑑にクリームシチューが見えない」） */
  const bought = boughtRows4(v, BOUGHT_OF4[h], now4(), onIsland);
  const head = (
    <>
      <p className="hb5-count">
        <span>{BOOK_LABEL4[h]}</span>
        <b>{part.got}</b> / {part.of}
      </p>
      <BoughtList4 rows={bought} label="準備中" />
    </>
  );

  if (part.id === "trip" || part.id === "pet") {
    const faces = groupFaces4(h, v, part.items);
    return (
      <div className="hb5-book" ref={ref}>
        {head}
        <ul className="hb5-groups">
          {part.items.map((g, i) => {
            const kids = g.items ?? [];
            const got = kids.filter((x) => x.key);
            const face = faces[i];
            return (
              <li key={g.key ?? `g${i}`} className={g.key ? "hb5-group" : "hb5-group is-shadow"}>
                <p className="hb5-group-h">
                  {part.id === "trip" && face?.art ? <img src={face.art} alt="" draggable={false} /> : null}
                  <b>{face?.name || "？？？"}</b>
                  <span>
                    {part.id === "pet" ? "芸 " : ""}
                    {got.length} / {kids.length}
                  </span>
                </p>
                {part.id === "pet" ? (
                  <div className="hb5-petrow">
                    <ul className="u4-grid hb5-grid is-one">
                      {g.key ? (
                        <Cell h={h} it={{ ...g, items: g.items }} onPick={(it) => show(it, null)} bare />
                      ) : (
                        <li className="hb5-cell">
                          <span className={face?.art ? "u4-cell is-dark" : "u4-cell is-unknown"} aria-hidden="true">
                            {face?.art ? <img src={face.art} alt="" draggable={false} /> : <Unknown how="adopt" />}
                          </span>
                        </li>
                      )}
                    </ul>
                    {got.length ? (
                      <ul className="hb5-tricks" aria-label="覚えた芸">
                        {got.map((t) => (
                          <li key={t.key}>{t.name}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="hb5-tricks-n">{g.key ? "まだ芸を覚えていない" : HOW_LINE4[bought.some((b) => b.id === face?.id) ? "bought" : "adopt"]}</p>
                    )}
                  </div>
                ) : (
                  <>
                    {got.length ? (
                      <ul className="u4-grid hb5-grid">
                        {got.map((x) => (
                          <Cell key={x.key} h={h} it={x} onPick={(it) => show(it, g)} />
                        ))}
                      </ul>
                    ) : null}
                    <Rest h={h} rest={splitDark4(kids.filter((x) => !x.key), [], h).rest} />
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const got = part.items.filter((x) => x.key && x.at !== null);
  /* 持っているレシピで、まだ作っていない料理と、受け取って、まだ食べていない料理（「作った料理」の中に、作ったものと同じ姿で並んでいた。レビュー 2026-12-23） */
  const mine = part.items.filter((x) => x.key && x.at === null);
  const none = part.items.filter((x) => !x.key);
  /* 通りを返す外食の図鑑は、見かけた料理と、通りごとの残りに分ける。名前を先に見せない（前の口は通りを返さないので、今までの形） */
  const wild = h === "gourmet" && none.some((x) => x.street);
  const seen = wild ? none.filter((x) => x.met).sort((a, b) => b.met!.at - a.met!.at) : [];
  const dark = splitDark4(wild ? none.filter((x) => !x.met && !x.street) : none, wild ? [] : known4(h, v, new Set([...got, ...mine].map((x) => x.key!))), h);
  const hows = new Set(dark.known.map(howLine4));
  return (
    <div className="hb5-book" ref={ref}>
      {head}
      {got.length ? (
        <ul className="u4-grid hb5-grid">
          {got.map((x) => (
            <Cell key={x.key} h={h} it={x} onPick={(it) => show(it, null)} />
          ))}
        </ul>
      ) : null}
      {mine.length ? (
        <>
          <h3 className="hb5-h is-dark">
            {h === "gourmet" ? "まだ食べていない" : <>まだ作っていない{openOf4(v, "kitchen").open === false ? null : <small>宿の台所で作れる</small>}</>}
          </h3>
          <ul className="u4-grid hb5-grid">
            {mine.map((x) => (
              <Cell key={x.key} h={h} it={x} at={h === "gourmet" ? nextOf4(x.key!, v)?.at : null} onPick={(it) => show(it, null)} />
            ))}
          </ul>
        </>
      ) : null}
      {seen.length ? (
        <>
          <h3 className="hb5-h is-dark">見かけた料理</h3>
          <ul className="u4-grid hb5-grid">
            {seen.map((x) => (
              <Seen key={x.met!.id} it={x} onPick={() => show(x, null)} />
            ))}
          </ul>
        </>
      ) : null}
      {wild ? <Unseen items={none.filter((x) => !x.met && x.street)} /> : null}
      {dark.known.length || dark.rest.length ? (
        <h3 className="hb5-h is-dark">
          まだのもの
          {/* 手に入れ方が1つなら、見出しに1回だけ出す（同じ1行を全部のマスの下に並べない） */}
          {hows.size === 1 ? <small>{howLine4(dark.known[0])}</small> : null}
        </h3>
      ) : null}
      {dark.known.length ? (
        <ul className="u4-grid hb5-grid">
          {dark.known.map((x) => (
            <Dark key={x.key} art={x.art!} name={x.name} photo={x.photo} way={hows.size === 1 ? null : x} />
          ))}
        </ul>
      ) : null}
      <Rest h={h} rest={dark.rest} art={h === "photo" && !got.length ? placeArt4("tower") : null} />
    </div>
  );
}
