"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、図鑑と着せ替えの欄。**（#1771。`/me/game-v4` だけが使う）
 *
 * 口が返す `book`（`functions/src/game/v4/bookview.ts` の `bookView4`）を並べ、着せ替えの操作 `wear.set` を送る。
 *
 * - 図鑑は5つの部（料理・外食・名所・旅の記録・ペット）を切り替えて見る。部ごとに集めた数と分母を出し、
 *   まだのものは「？」の札にする（口は、まだのものの中身を返さない）
 * - 載ったものは、最高品質の星と、元になった配信への入口を出す。料理の配信は料理の記録（`@/content/recipes`）から引く。
 *   外食と名所の写真には、動画の素材はビデオの印、写真の素材はカメラの印を付ける
 * - 着せ替えは品1枠とペット1枠。選べるのは、図鑑に自分で載せたか、買って手元に在る、手に持てる品と、いっしょに暮らしている子だけ
 *   （口が `wear`・`walk` で返す）。付け替えはスタミナを使わない
 *
 * 遊ぶ島の画面ではない。運営とテスターが、決まりどおりに載って、付け替えられるかを本物の口で見るための台。
 */

import { useState } from "react";
import { findPet, findRare } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { nameOfKey4 } from "./name4";
import { gameSize } from "../art";
import { dishPic4, foodPic4, rarePic4 } from "./pics";
import type { Api4, Body4, View4 } from "./api4";
import { Head4 } from "./Help4";
import { useOpened } from "./useOpened";
import "./book4.css";

/** 素材の絵の参照（`bookview.ts` の `MediaRef4`） */
type Media = { photo: string; card: boolean; v: string; date: string; mark: "video" | "camera" };

/** 手に持つ絵（`bookview.ts` の `Hold4`） */
export type Hold = { kind: "dish"; recipe: string } | ({ kind: "media" } & Media) | { kind: "rare"; art: string };

/** 図鑑の項目（`bookview.ts` の `BookItem4`。まだのものは `key` も null） */
type Item = {
  key: string | null;
  at: number | null;
  name?: string;
  best?: number;
  failed?: true;
  src?: { date: string; v: string; t?: number };
  art?: Media;
  wear?: true;
  walk?: true;
  items?: Item[];
};

type PartId = "cook" | "dine" | "sight" | "trip" | "pet";

/** 図鑑の欄（`bookview.ts` の `BookView4`） */
export type Book4 = {
  parts: { id: PartId; got: number; of: number; items: Item[] }[];
  total: { got: number; of: number };
  wear: { item: string | null; pet: string | null; x: number; y: number; s: number; hold: Hold | null };
};

const PART_NAME: Record<PartId, string> = { cook: "料理", dine: "外食", sight: "名所", trip: "旅の記録", pet: "ペット" };

/** 断られたときの一言（着せ替えの理由だけ） */
const WHY: Record<string, string> = {
  "not-dex": "図鑑に載せたものか、いま持っているものだけ、手に持てます。",
  "no-art": "その品は、まだ手に持てません。",
  "no-pet": "いっしょに暮らしている子だけ、連れて歩けます。",
  "bad-request": "その操作は受け付けられませんでした。",
  down: "島に届きませんでした。電波の良いところで、もう一度押してください。",
};

const idOf = (key: string) => key.slice(key.indexOf(":") + 1);
const watch = (v: string, t?: number) => `https://www.youtube.com/watch?v=${v}${t ? `&t=${t}s` : ""}`;
const day = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");

/** 料理の配信（料理の記録。作った回があればその回） */
function dishStream(slug: string): { date: string; v: string } | null {
  const ss = recipeBySlug(slug)?.streams ?? [];
  const s = ss.find((x) => x.label === "調理") ?? ss[0];
  return s ? { date: s.date, v: s.videoId } : null;
}

/** 項目の名前（口が返す名前。料理は料理の記録から引く） */
function nameOf(it: Item): string {
  if (!it.key) return "？";
  if (it.key.startsWith("d:")) return nameOfKey4(it.key, idOf(it.key));
  return it.name ?? idOf(it.key);
}

/** 項目の絵 */
function picOf(it: Item): string | null {
  if (!it.key) return null;
  const id = idOf(it.key);
  if (it.key.startsWith("d:")) return dishPic4(id);
  if (it.art) return it.art.photo;
  if (it.key.startsWith("r:")) {
    const r = findRare(id);
    return r ? gameSize(r.art)?.src ?? null : rarePic4(id);
  }
  if (it.key.startsWith("m:")) return foodPic4(id);
  if (it.key.startsWith("p:")) {
    const p = findPet(id);
    return p ? gameSize(p.art)?.src ?? null : null;
  }
  return null;
}

/**
 * 品の名前を、図鑑の欄から引く（載っていなければ鍵の id。島の発展の欄のアラートの札も使う）。
 * @param b 図鑑の欄
 * @param key 品の鍵
 */
export function wearName(b: Book4 | undefined, key: string): string {
  let hit: Item | null = null;
  const walk = (xs: Item[]) => xs.forEach((x) => {
    if (x.key === key) hit = x;
    if (x.items) walk(x.items);
  });
  b?.parts.forEach((p) => walk(p.items));
  return nameOf(hit ?? { key, at: 0 });
}

/** 手に持つ絵（島の発展の欄のアラートの札も使う） */
export function holdSrc(h: Hold | null): string | null {
  if (!h) return null;
  if (h.kind === "dish") return dishPic4(h.recipe);
  if (h.kind === "media") return h.photo;
  return gameSize(h.art)?.src ?? null;
}

/** 星（最高品質） */
function Stars({ n }: { n: number }) {
  return <span className="bk4-star" aria-label={`いちばん良い出来 星${n}`}>{"★".repeat(n)}</span>;
}

/** 1枚の札 */
function Tile({ it, small }: { it: Item; small?: boolean }) {
  if (!it.key) {
    return (
      <li className={`bk4-tile is-shadow${small ? " is-small" : ""}`}>
        <span className="bk4-pic" aria-hidden="true">？</span>
        {it.failed ? <span className="bk4-name">作りかけ</span> : null}
      </li>
    );
  }
  const src = picOf(it);
  const stream = it.key.startsWith("d:") ? dishStream(idOf(it.key)) : it.src ?? null;
  return (
    <li className={`bk4-tile${small ? " is-small" : ""}`}>
      <span className="bk4-pic">
        {src ? <img className={it.art ? "is-photo" : ""} src={src} alt="" loading="lazy" />
          : <span className="bk4-got" aria-hidden="true">✓</span>}
        {it.art ? <span className={`bk4-mark is-${it.art.mark}`} aria-label={it.art.mark === "video" ? "動画" : "写真"} /> : null}
      </span>
      <span className="bk4-name">{nameOf(it)}</span>
      {it.best ? <Stars n={it.best} /> : null}
      {stream ? (
        <a className="bk4-src" href={watch(stream.v, it.src?.t)} target="_blank" rel="noopener noreferrer">
          {day(stream.date)}の配信
        </a>
      ) : null}
    </li>
  );
}

type Props = {
  v: View4;
  busy: boolean;
  setBusy: (b: boolean) => void;
  api: Api4;
  setView: (v: View4) => void;
};

export default function BookBench({ v, busy, setBusy, api, setView }: Props) {
  const b = (v as View4 & { book?: Book4 }).book;
  const [part, setPart] = useState<PartId>("cook");
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  /* 図鑑を開いたとき、物語のいまの手順が「図鑑を開く」なら1回送る（`open4.ts`。送れなくても板は動く） */
  useOpened("book", v.story, (body) => api.act(body).then((r) => {
    if (r.me) setView(r.me);
    return r;
  }), !!b);
  if (!b) return null;

  const wearable: Item[] = [];
  const walkers: Item[] = [];
  const walk = (xs: Item[]) => xs.forEach((x) => {
    if (x.wear) wearable.push(x);
    if (x.walk) walkers.push(x);
    if (x.items) walk(x.items);
  });
  b.parts.forEach((p) => walk(p.items));

  const send = async (body: Body4) => {
    setBusy(true);
    try {
      const r = await api.act(body);
      if (r.me) setView(r.me);
      setMsg(r.ok ? { text: "着せ替えました", bad: false } : { text: WHY[r.why] ?? `断られました（${r.why}）`, bad: true });
    } finally {
      setBusy(false);
    }
  };
  const put = (item: string | null, pet: string | null) => void send({ type: "wear.set", item, pet });

  const sec = b.parts.find((p) => p.id === part) ?? b.parts[0];
  const holding = holdSrc(b.wear.hold);
  const petNow = b.wear.pet ? findPet(b.wear.pet) : null;
  const petPic = petNow ? gameSize(petNow.art)?.src ?? null : null;
  const itemName = b.wear.item ? nameOf(wearable.find((x) => x.key === b.wear.item) ?? { key: b.wear.item, at: 0 }) : null;

  return (
    <section className="lv4-card bk4" aria-labelledby="bk4-h">
      <Head4 id="bk4-h" help="book">
        図鑑 <span className="bk4-total">{b.total.got} / {b.total.of}</span>
      </Head4>
      {msg ? <p className={`bk4-msg${msg.bad ? " is-bad" : ""}`} role="status">{msg.text}</p> : null}

      <div className="bk4-wear">
        <Head4 as="h3" className="bk4-h" help="wear">着せ替え</Head4>
        <div className="bk4-slots">
          <div className="bk4-slot">
            <span className="bk4-k">手に持つ品</span>
            <span className="bk4-now">
              {holding ? <img src={holding} alt="" /> : <span className="bk4-noart" aria-hidden="true" />}
              <b>{itemName ?? "なし"}</b>
            </span>
            <select className="lv4-sel bk4-sel" aria-label="手に持つ品" disabled={busy}
              value={b.wear.item ?? ""} onChange={(e) => put(e.target.value || null, b.wear.pet)}>
              <option value="">なし</option>
              {wearable.map((x) => <option key={x.key ?? ""} value={x.key ?? ""}>{nameOf(x)}</option>)}
            </select>
          </div>
          <div className="bk4-slot">
            <span className="bk4-k">連れて歩く子</span>
            <span className="bk4-now">
              {petPic ? <img src={petPic} alt="" /> : <span className="bk4-noart" aria-hidden="true" />}
              <b>{petNow?.name ?? "なし"}</b>
            </span>
            <select className="lv4-sel bk4-sel" aria-label="連れて歩く子" disabled={busy}
              value={b.wear.pet ?? ""} onChange={(e) => put(b.wear.item, e.target.value || null)}>
              <option value="">なし</option>
              {walkers.map((x) => <option key={x.key ?? ""} value={idOf(x.key ?? "")}>{nameOf(x)}</option>)}
            </select>
          </div>
        </div>
        {!wearable.length ? <p className="lv4-sub">作った料理・食べた料理・撮った名所・見つけた珍品と、市場で買って持っている品を、手に持てます。</p> : null}
      </div>

      <div className="bk4-tabs" role="tablist" aria-label="図鑑の部">
        {b.parts.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={p.id === sec.id}
            className={`bk4-tab${p.id === sec.id ? " is-on" : ""}`} onClick={() => setPart(p.id)}>
            <span>{PART_NAME[p.id]}</span>
            <span className="bk4-n">{p.got}/{p.of}</span>
          </button>
        ))}
      </div>

      {sec.id === "trip" || sec.id === "pet" ? (
        <ul className="bk4-groups" role="tabpanel">
          {sec.items.map((g, i) => (
            <li key={g.key ?? `g${i}`} className={`bk4-group${g.key ? "" : " is-shadow"}`}>
              <p className="bk4-group-h">
                <b>{nameOf(g)}</b>
                {g.src ? (
                  <a className="bk4-src" href={watch(g.src.v, g.src.t)} target="_blank" rel="noopener noreferrer">
                    {day(g.src.date)}の配信
                  </a>
                ) : null}
                {g.key && sec.id === "pet" ? <span className="lv4-sub">{findPet(idOf(g.key))?.from}で出会った子</span> : null}
              </p>
              <ul className="bk4-grid">
                {sec.id === "pet" && g.key ? <Tile it={{ ...g, items: undefined }} small /> : null}
                {(g.items ?? []).map((x, j) => <Tile key={x.key ?? `s${j}`} it={x} small />)}
              </ul>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="bk4-grid" role="tabpanel">
          {sec.items.map((x, i) => <Tile key={x.key ?? `s${i}`} it={x} />)}
        </ul>
      )}
    </section>
  );
}
