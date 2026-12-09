"use client";

/**
 * **持ち物と料理図鑑。** どちらも見出しの右に「？」（`HELP.bag`・`HELP.book`）。
 *
 * 持ち物は数を見る紙。材料は9種とも並べ、持っていないものは薄く。材料のマスを押すと、その材料が何をまかなうか
 * （`Material.holds`）を1行で出す（「あまいもの」でチョコ・くるみも、と分かるように）。
 * 料理図鑑は「まだ見つけていない／まだ作っていない」の灰の札と、作った料理の金の★（熟練度。`masteryStars`）。
 * 作った料理のカードを押すと、大きい絵と、作った日・国・配信で本当にあった一言（`Recipe.line`）が開き、
 * 配信で作った回のレシピの面（`/kitchen/<slug>`）へ出られる。まだの料理には一言もリンクも出さない
 * （建設クエストの「建つ前は出さない」と同じ考え）。
 * 料理図鑑はログインしていない人にも開く（中は全部「まだ見つけていない」。決定の記録 0051 決定3）。
 */

import { useEffect, useState } from "react";
import { countryNameBySlug } from "@/content/countries";
import { GAME_RECIPES, MASTERY_STEPS, MATERIALS, PETS, RARE_ITEMS, dishKey, masteryStars, materialKey } from "@/content/game";
import type { MaterialId, Me } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { Panel } from "./Help";
import { gameSize } from "./art";
import { Coin, Jewel, Pic, Stars, type Play } from "./ui";
import { HELP, NAMES, dateWord, dishImg, dishName, itemOf } from "./words";
import Phrase from "@/components/ui/Phrase";
import { dishParts } from "./dishBreaks";

/** 料理図鑑が受け取るもの。ログインしていない人は `me` が null（全部「まだ見つけていない」で並ぶ） */
/** ★は1回で1つ増えるのではない。次の★まであと何回作るかを出す（決定 6-7。★5 のあとは出さない） */
function NextStar({ cooked }: { cooked: number }) {
  const next = MASTERY_STEPS.find((step) => step > cooked);
  if (next === undefined) return null;
  return <span className="g-sub g-next-star">次の★まで あと{next - cooked}回</span>;
}

type Book = { me: Me | null; close: () => void; leave: (href: string) => void; seen?: Play["seen"] };

export function BagSheet({ p }: { p: Play }) {
  const dishes = Object.entries(p.me.bag).filter(([k, n]) => k.startsWith("d:") && n > 0);
  const [pick, setPick] = useState<MaterialId | null>(null);
  const picked = pick ? MATERIALS.find((m) => m.id === pick) : null;
  const rares = RARE_ITEMS.filter((x) => (p.me.rares?.[x.id] ?? 0) > 0);
  const pets = PETS.filter((x) => (p.me.pets ?? []).includes(x.id));
  /* 持っている材料だけを並べ、0 の材料は1行に畳む（はじめての人が「×0 の壁」を見ないように。r4） */
  const owned = MATERIALS.filter((m) => (p.me.bag[materialKey(m.id)] ?? 0) > 0);
  const lacking = MATERIALS.filter((m) => !((p.me.bag[materialKey(m.id)] ?? 0) > 0));
  const [more, setMore] = useState(false);
  const cell = (m: (typeof MATERIALS)[number]) => {
    const k = materialKey(m.id);
    const n = p.me.bag[k] ?? 0;
    const it = itemOf(k);
    const cls = ["g-cell", "is-press", n ? "" : "is-none", pick === m.id ? "is-on" : ""].filter(Boolean).join(" ");
    return (
      <li key={m.id}>
        <button className={cls} aria-pressed={pick === m.id} onClick={() => setPick((v) => (v === m.id ? null : m.id))}>
          <Pic src={it.img} size={40} dim={!n} />
          <span className="g-cell-name">{it.name}</span>
          {n > 0 && <b className="g-count">×{n}</b>}
        </button>
      </li>
    );
  };
  return (
    <Panel title={NAMES.bag} help={HELP.bag} onClose={p.close}>
      <p className="g-purse">
        <Coin n={p.me.coins} size={20} />
        {/* ジュエルは持っているときだけ（決定 6-10。0 を出し続けない） */}
        {p.me.jewels.n > 0 && <Jewel n={p.me.jewels.n} size={20} />}
      </p>
      <h3 className="g-h3">材料</h3>
      {!owned.length && <p className="g-note">冒険や市場で手に入れた材料が、ここに入ります</p>}
      {owned.length > 0 && <ul className="g-grid">{owned.map(cell)}</ul>}
      {lacking.length > 0 && (
        <>
          <button type="button" className="gp-more" aria-expanded={more} onClick={() => setMore((v) => !v)}>
            まだ持っていない材料 {lacking.length}
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {more && <ul className="g-grid gp-lacking">{lacking.map(cell)}</ul>}
        </>
      )}
      {picked && (
        <p className="g-holds" role="status">
          <b>{picked.name}</b>は、{picked.holds}のこと
        </p>
      )}
      <h3 className="g-h3">料理</h3>
      {!dishes.length && <p className="g-note">かまどで作った料理が、ここに入ります</p>}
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
      {/* 手に入れたものは全部ここで見える（レビュー r3 requests）。めずらしい品と家族の子は、持っているときだけ段を出す */}
      {rares.length > 0 && (
        <>
          <h3 className="g-h3">めずらしい品</h3>
          <ul className="g-grid">
            {rares.map((x) => (
              <li key={x.id} className="g-cell">
                <Pic src={gameSize(x.art)?.src ?? ""} size={40} />
                <span className="g-cell-name">{x.name}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {pets.length > 0 && (
        <>
          <h3 className="g-h3">家族の子</h3>
          <ul className="g-grid">
            {pets.map((x) => (
              <li key={x.id} className="g-cell">
                <Pic src={gameSize(`${x.art}-sit`)?.src ?? gameSize(x.art)?.src ?? ""} size={40} />
                <span className="g-cell-name">{x.name}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {(rares.length > 0 || pets.length > 0) && <p className="g-note">{NAMES.wear}で、手に持ったり、いっしょに歩いたりできます</p>}
    </Panel>
  );
}

/** 作った日と国（「2026年10月30日・北マケドニア」） */
function madeWhere(slug: string): string {
  const r = recipeBySlug(slug);
  if (!r) return "";
  const c = countryNameBySlug(r.country)?.name;
  return [dateWord(r.date), c].filter(Boolean).join("・");
}

/** 再生の印（配信で作った回へ） */
function PlayMark() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
      <circle cx="12" cy="12" r="11" fill="currentColor" />
      <path d="M10 8.2v7.6L16.2 12z" fill="#fff" />
    </svg>
  );
}

export function BookSheet({ p }: { p: Book }) {
  const { seen } = p;
  useEffect(() => seen?.("book"), [seen]);
  const me = p.me;
  const made = me ? GAME_RECIPES.filter((r) => (me.cooked[r.slug] ?? 0) > 0).length : 0;
  const [open, setOpen] = useState<string | null>(null);
  const openR = open ? recipeBySlug(open) : null;
  const href = open ? `/kitchen/${open}` : "";
  /* まだ見つけていない料理は、絵の代わりに「？」の空の枠。案内は板の上に1行だけ（12枚に同じ字を並べない。r4） */
  const yet = GAME_RECIPES.filter((r) => !(me && ((me.cooked[r.slug] ?? 0) > 0 || me.seen.includes(r.slug) || me.recipes.includes(r.slug) || (me.bag[dishKey(r.slug)] ?? 0) > 0))).length;
  return (
    <Panel title={NAMES.book} help={HELP.book} onClose={p.close} wide>
      <p className="g-sub g-book-count">
        作った料理 {made} / {GAME_RECIPES.length}
      </p>
      {yet > 0 && <p className="g-note gp-book-hint">「？」の料理は、レシピ屋でおぼえると絵が出ます</p>}
      {open && openR && me && (
        <div className="g-book-open" role="region" aria-label={dishName(open)}>
          <Pic src={dishImg(open)} size={150} />
          <div className="g-book-open-main">
            <b className="g-book-open-name"><Phrase parts={dishParts(open, dishName(open))} /></b>
            {openR.local && <span className="g-local">{openR.local}</span>}
            <Stars n={masteryStars(me.cooked[open] ?? 0)} />
            <NextStar cooked={me.cooked[open] ?? 0} />
            <time className="g-book-when" dateTime={openR.date}>
              {madeWhere(open)}
            </time>
            {openR.line && <p className="g-book-line">{openR.line}</p>}
            <a
              className="g-play"
              href={href}
              onClick={(e) => {
                e.preventDefault();
                p.leave(href);
              }}
            >
              <PlayMark />
              配信で作った回
            </a>
          </div>
        </div>
      )}
      <ul className="g-book gp-book">
        {GAME_RECIPES.map((r) => {
          const cooked = me?.cooked[r.slug] ?? 0;
          const have = !!me && (me.seen.includes(r.slug) || me.recipes.includes(r.slug) || (me.bag[dishKey(r.slug)] ?? 0) > 0);
          const cls = cooked > 0 ? "g-page is-made" : have ? "g-page is-have" : "g-page is-yet";
          const body = (
            <>
              {have || cooked > 0 ? (
                <Pic src={dishImg(r.slug)} size={80} />
              ) : (
                <span className="gp-q-pic" aria-hidden="true">
                  ？
                </span>
              )}
              <b className="g-name"><Phrase parts={dishParts(r.slug, dishName(r.slug))} /></b>
              {cooked > 0 ? <Stars n={masteryStars(cooked)} /> : have ? <span className="g-state">まだ作っていない</span> : <span className="g-sr">まだ見つけていない</span>}
            </>
          );
          return (
            <li key={r.slug} className={open === r.slug ? `${cls} is-on` : cls}>
              {cooked > 0 ? (
                <button className="g-page-press" aria-expanded={open === r.slug} onClick={() => setOpen((v) => (v === r.slug ? null : r.slug))}>
                  {body}
                </button>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
