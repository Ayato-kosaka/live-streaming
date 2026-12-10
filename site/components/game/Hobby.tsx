"use client";

/**
 * **趣味のメニュー**（野鳥冒険・園芸手帳・クッキング・ペット。G-139）。時計のメニューのタイルから開く板。
 *
 * 札は3つ:
 * - **習熟度** … レベル・次のレベルまでの経験値の帯（上限なら「上限」とだけ）・次で増えるもの・レベルごとに増えるものの梯子。
 *   レベルは口と同じ関数（`levelOf`・`levelGains`）で、累計の経験値（`Me.xp`）から読むたびに決める（G-108）
 * - **図鑑** … 手に入れた時刻（`Me.dex`）の新しい順に先頭、まだのものはそのあとに、もとの並びで影絵（G-141）。分母はいつも出す
 * - **島クエスト**（野鳥冒険・園芸・クッキング）… 施設の数／最大・いま使っている数・次の1つの中身と進み・「行き方」（`quest.tsx`）
 * - ペットは島クエストの代わりに **ご飯**（連れている子の満腹度と、自分で作った料理をあげる。G-126）
 *
 * 字は、その人がこれからすることと、増えるものだけ（仕組みは説明しない。§6・G-85）。
 * ログインしていない人にも開く（料理図鑑はログインなしで見られる。0051 決定3）。習熟度とご飯の札は1行だけ
 */

import { useEffect, useState, type ReactNode } from "react";
import Icon from "@/components/ui/IconCore";
import Phrase from "@/components/ui/Phrase";
import { countryNameBySlug } from "@/content/countries";
import { recipeBySlug } from "@/content/recipes";
import {
  CROPS,
  GAME_RECIPES,
  MATERIALS,
  PET,
  PETS,
  RARE_ITEMS,
  cropOrder,
  dexKey,
  dishKey,
  findErrand,
  findHobby,
  levelGains,
  levelOf,
  recipeOrder,
  speedupAt,
  type HobbyId,
  type IslandState,
  type Me,
} from "@/content/game";
import { cropArt, gameSize, materialArt } from "./art";
import { Panel } from "./Help";
import RideArt from "./Ride";
import { FacilityQuest } from "./quest";
import { Bar, Go, Pic, type Play } from "./ui";
import { dishParts } from "./dishBreaks";
import { HOBBY_HELP, HOBBY_TILE, NAMES, TIER_MARK, dateWord, dishImg, dishName, haveWord, hobbyName, materialName, minutesWord, tierName } from "./words";

/** 板が受け取るもの。ログインしていない人は `me` も `play` も null */
export type HobbyP = {
  me: Me | null;
  island: IslandState | null;
  close: () => void;
  leave: (href: string) => void;
  /** 行き方（G-128）。板を閉じて足あとを出す（ワープしない） */
  guideTo?: (spot: string) => void;
  /** ご飯をあげる口（ログインしている人だけ） */
  play: Play | null;
  /** 案内の「見た」（クッキングを開いた＝料理図鑑を見た） */
  seen?: Play["seen"];
};

type Tab = "level" | "dex" | "quest" | "feed";

/** ペットの絵（座った姿が在れば座った姿） */
export const petPic = (art: string) => gameSize(`${art}-sit`)?.src ?? gameSize(art)?.src ?? "";
const pctWord = (r: number) => `${Math.round(r * 100)}%`;

/* ------------------------------------------------------------ 増えるもの */

/**
 * そのレベルで増えるもの（行ける冒険・種の袋が買える作物・レシピが買える料理・迎えられる子・時短・持ち帰りの上乗せ）。
 * レベルが上がった1枚（`LevelUp`）と、習熟度の札の両方で同じもの（G-108）
 */
export function Gains({ id, level, small }: { id: HobbyId; level: number; small?: boolean }) {
  const g = levelGains(id, level);
  const size = small ? 32 : 44;
  const out: ReactNode[] = [];
  for (const t of g.tiers) {
    const tier = findErrand(t);
    out.push(
      <li key={`t-${t}`} className="gh-gain">
        <span className="gh-gain-pic gp-need-pic">
          <RideArt tier={t} w={small ? 36 : 48} />
          <i className="gp-tier">{TIER_MARK[t]}</i>
        </span>
        <span className="gh-gain-name">
          {tierName(t)}
          {tier && <small>{minutesWord(tier.minutes)}</small>}
        </span>
      </li>,
    );
  }
  for (const c of g.crops)
    out.push(
      <li key={`c-${c}`} className="gh-gain">
        <Pic src={cropArt(c)} size={size} />
        <span className="gh-gain-name">
          {materialName(c)}
          <small>種の袋</small>
        </span>
      </li>,
    );
  for (const s of g.recipes)
    out.push(
      <li key={`r-${s}`} className="gh-gain">
        <Pic src={dishImg(s)} size={size} />
        <span className="gh-gain-name">
          <Phrase parts={dishParts(s, dishName(s))} />
          <small>レシピ</small>
        </span>
      </li>,
    );
  for (const id2 of g.pets) {
    const pet = PETS.find((x) => x.id === id2);
    if (!pet) continue;
    out.push(
      <li key={`p-${id2}`} className="gh-gain">
        <img className="gh-gain-pet" src={petPic(pet.art)} alt="" draggable={false} style={{ height: size }} />
        <span className="gh-gain-name">
          {pet.name}
          <small>迎えられる</small>
        </span>
      </li>,
    );
  }
  if (g.bonus)
    out.push(
      <li key="bonus" className="gh-gain is-word">
        <span className="gh-gain-mark" aria-hidden>
          +{g.bonus}
        </span>
        <span className="gh-gain-name">
          中冒険・大冒険の持ち帰り
          <small>+{g.bonus}こ</small>
        </span>
      </li>,
    );
  if (g.speedup)
    out.push(
      <li key="speed" className="gh-gain is-word">
        <span className="gh-gain-mark" aria-hidden>
          <Icon name="clock" size={small ? 18 : 22} />
        </span>
        <span className="gh-gain-name">
          待ち時間
          <small>{pctWord(g.speedup)} 短く</small>
        </span>
      </li>,
    );
  if (!out.length)
    out.push(
      <li key="none" className="gh-gain is-none">
        これから足されます
      </li>,
    );
  return <ul className={small ? "gh-gains is-small" : "gh-gains"}>{out}</ul>;
}

/* ------------------------------------------------------------ 習熟度 */

function Level({ id, me }: { id: HobbyId; me: Me | null }) {
  if (!me) return <p className="g-note">ログインすると、遊ぶほどレベルが上がって、できることがふえていきます。</p>;
  const L = levelOf(id, me.xp?.[id] ?? 0);
  const max = findHobby(id)?.max ?? L.level;
  const speed = id === "pet" ? 0 : speedupAt(id, L.level);
  const ladder = Array.from({ length: Math.max(0, max - 1) }, (_, i) => i + 2);
  return (
    <div className="gh-level">
      <div className="gh-level-card">
        <span className="gh-lv" aria-label={`レベル ${L.level}`}>
          <small>Lv.</small>
          <b>{L.level}</b>
        </span>
        <div className="gh-level-main">
          <b className="g-name">{hobbyName(id)}</b>
          {L.max ? (
            <span className="gh-max">上限</span>
          ) : (
            <>
              <Bar have={L.into} need={L.need ?? 1} />
              <span className="g-sub">
                次のレベルまで あと <b>{Math.max(0, (L.need ?? 0) - L.into).toLocaleString("ja-JP")}</b>
              </span>
            </>
          )}
          {speed > 0 && <span className="g-sub">いまの待ち時間 {pctWord(speed)} 短く</span>}
        </div>
      </div>
      {!L.max && (
        <>
          <h3 className="g-h3">Lv.{L.level + 1} で増えるもの</h3>
          <Gains id={id} level={L.level + 1} />
        </>
      )}
      <h3 className="g-h3">レベルで増えるもの</h3>
      <ol className="gh-ladder">
        {ladder.map((n) => (
          <li key={n} className={n <= L.level ? "gh-step is-on" : n === L.level + 1 ? "gh-step is-next" : "gh-step"}>
            <span className="gh-step-lv">Lv.{n}</span>
            <Gains id={id} level={n} small />
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------ 図鑑 */

/** 図鑑の1枚。`at` は手に入れた時刻（無ければ、まだ） */
type Entry = { key: string; name: string; img: string; at: number | null; sub?: ReactNode; tall?: boolean };

/** 手に入れた時刻の新しい順に先頭、まだのものはそのあとに、もとの並び（G-141） */
export function dexOrder<T extends { at: number | null }>(list: readonly T[]): T[] {
  return list
    .map((e, i) => ({ e, i }))
    .sort((a, b) => {
      const x = a.e.at;
      const y = b.e.at;
      if (x !== null && y !== null) return y - x || a.i - b.i;
      if (x !== null) return -1;
      if (y !== null) return 1;
      return a.i - b.i;
    })
    .map((x) => x.e);
}

function DexGrid({ label, entries }: { label: string; entries: Entry[] }) {
  const got = entries.filter((e) => e.at !== null).length;
  return (
    <>
      <p className="g-sub g-book-count">
        {label} {got} / {entries.length}
      </p>
      <ul className="g-book gp-book gh-dex">
        {dexOrder(entries).map((e) => (
          <li key={e.key} className={e.at !== null ? "g-page is-made" : "g-page is-yet"}>
            {e.at !== null ? (
              <img className={e.tall ? "g-pic gh-dex-pet" : "g-pic"} src={e.img} alt="" width={64} height={64} loading="lazy" draggable={false} />
            ) : (
              <img className="g-pic is-dim" src={e.img} alt="" width={64} height={64} loading="lazy" draggable={false} />
            )}
            <b className="g-name">{e.at !== null ? e.name : "？？？"}</b>
            {e.at !== null ? e.sub : <span className="g-sr">まだ見つけていない</span>}
          </li>
        ))}
      </ul>
    </>
  );
}

const dexAt = (me: Me | null, key: string): number | null => {
  const t = me?.dex?.[key];
  return typeof t === "number" ? t : null;
};

/** 野鳥冒険の図鑑: 冒険で持ち帰った素材と、めずらしい品 */
function ErrandDex({ me }: { me: Me | null }) {
  const entries: Entry[] = [
    ...MATERIALS.map((m) => ({ key: dexKey.found(m.id), name: m.name, img: materialArt(m.id), at: dexAt(me, dexKey.found(m.id)) })),
    ...RARE_ITEMS.map((r) => ({
      key: dexKey.rare(r.id),
      name: r.name,
      img: gameSize(r.art)?.src ?? "",
      at: dexAt(me, dexKey.rare(r.id)),
      sub: <span className="g-state">めずらしい品</span>,
    })),
  ];
  return <DexGrid label="持ち帰った品" entries={entries} />;
}

/** 園芸の図鑑: 畑で収穫した作物（もとの並びは種の小屋の並び） */
function FarmDex({ me }: { me: Me | null }) {
  const order = cropOrder();
  const entries: Entry[] = [...CROPS]
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
    .map((c) => ({ key: dexKey.crop(c.id), name: materialName(c.id), img: cropArt(c.id), at: dexAt(me, dexKey.crop(c.id)) }));
  return <DexGrid label="収穫した作物" entries={entries} />;
}

/** ペットの図鑑: 迎えた子（満腹度と、病気かどうか） */
function PetDex({ me }: { me: Me | null }) {
  const entries: Entry[] = PETS.map((p) => {
    const st = me?.petState?.[p.id];
    return {
      key: dexKey.pet(p.id),
      name: p.name,
      img: petPic(p.art),
      tall: true,
      at: me?.pets?.includes(p.id) ? (dexAt(me, dexKey.pet(p.id)) ?? 0) : null,
      sub: st ? <Full full={st.full} sick={st.sick} /> : undefined,
    };
  });
  return <DexGrid label="迎えた子" entries={entries} />;
}

/** 満腹度（0〜100）。病気の子は札だけ */
export function Full({ full, sick }: { full: number; sick: boolean }) {
  if (sick) return <span className="g-tag gh-sick">病気</span>;
  return (
    <span className="gh-full">
      <span className="g-sub">満腹度 {Math.round(full)}%</span>
      <Bar have={full} need={PET.full} />
    </span>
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

/**
 * 料理図鑑（クッキングの図鑑。G-23 の3つの状態: まだ見つけていない・まだ作っていない・作った）。
 * 作った料理は作った時刻の新しい順に先頭、ほかはレシピの値段の順（G-141）。作った料理を押すと、大きい絵と、
 * 作った日・国・配信で本当にあった一言・配信で作った回へ（まだの料理には一言もリンクも出さない）
 */
function CookDex({ me, leave }: { me: Me | null; leave: (href: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const price = recipeOrder();
  const list = [...GAME_RECIPES]
    .sort((a, b) => price.indexOf(a.slug) - price.indexOf(b.slug))
    .map((r) => {
      const cooked = me?.cooked[r.slug] ?? 0;
      const have = !!me && (me.seen.includes(r.slug) || me.recipes.includes(r.slug) || (me.bag[dishKey(r.slug)] ?? 0) > 0);
      return { slug: r.slug, cooked, have, at: cooked > 0 ? (dexAt(me, dexKey.dish(r.slug)) ?? 0) : null };
    });
  const made = list.filter((x) => x.cooked > 0).length;
  const yet = list.filter((x) => !x.have && !x.cooked).length;
  const openR = open ? recipeBySlug(open) : null;
  const href = open ? `/kitchen/${open}` : "";
  return (
    <>
      <p className="g-sub g-book-count">
        作った料理 {made} / {list.length}
      </p>
      {yet > 0 && <p className="g-note gp-book-hint">「？」の料理は、レシピ屋でおぼえると絵が出ます</p>}
      {open && openR && me && (
        <div className="g-book-open" role="region" aria-label={dishName(open)}>
          <Pic src={dishImg(open)} size={150} />
          <div className="g-book-open-main">
            <b className="g-book-open-name">
              <Phrase parts={dishParts(open, dishName(open))} />
            </b>
            {openR.local && <span className="g-local">{openR.local}</span>}
            <span className="g-sub g-made">{me.cooked[open] ?? 0}回 作った</span>
            <time className="g-book-when" dateTime={openR.date}>
              {madeWhere(open)}
            </time>
            {openR.line && <p className="g-book-line">{openR.line}</p>}
            <a
              className="g-play"
              href={href}
              onClick={(e) => {
                e.preventDefault();
                leave(href);
              }}
            >
              <PlayMark />
              配信で作った回
            </a>
          </div>
        </div>
      )}
      <ul className="g-book gp-book">
        {dexOrder(list).map((x) => {
          const cls = x.cooked > 0 ? "g-page is-made" : x.have ? "g-page is-have" : "g-page is-yet";
          const body = (
            <>
              {x.have || x.cooked > 0 ? (
                <Pic src={dishImg(x.slug)} size={80} />
              ) : (
                <span className="gp-q-pic" aria-hidden="true">
                  ？
                </span>
              )}
              <b className="g-name">
                <Phrase parts={dishParts(x.slug, dishName(x.slug))} />
              </b>
              {x.cooked > 0 ? (
                <span className="g-sub g-made">{x.cooked}回 作った</span>
              ) : x.have ? (
                <span className="g-state">まだ作っていない</span>
              ) : (
                <span className="g-sr">まだ見つけていない</span>
              )}
            </>
          );
          return (
            <li key={x.slug} className={open === x.slug ? `${cls} is-on` : cls}>
              {x.cooked > 0 ? (
                <button className="g-page-press" aria-expanded={open === x.slug} onClick={() => setOpen((v) => (v === x.slug ? null : x.slug))}>
                  {body}
                </button>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* ------------------------------------------------------------ ご飯（ペット） */

/**
 * 連れている子の満腹度と、ご飯（自分で作ったことのある料理の皿。G-126）。満腹度が `PET.feedAt` より上のときは
 * あげられない（口も `full` で断る）。病気の子は動物病院へ（G-127）
 */
function Feed({ p }: { p: HobbyP }) {
  const play = p.play;
  if (!play) return <p className="g-note">ログインすると、迎えた子にご飯をあげられます。</p>;
  const me = play.me;
  const go = (spot: string) =>
    p.guideTo ? (
      <Go tone="sub" small onClick={() => p.guideTo!(spot)}>
        {NAMES.route}
      </Go>
    ) : null;
  if (!me.pets?.length)
    return (
      <div className="gh-empty">
        <p className="g-note">{NAMES.petshop}で迎えた子に、ご飯をあげられます。</p>
        {go("petshop")}
      </div>
    );
  const sick = PETS.filter((x) => me.petState?.[x.id]?.sick);
  const walking = me.wear.pet ? PETS.find((x) => x.id === me.wear.pet) : undefined;
  const st = walking ? me.petState?.[walking.id] : undefined;
  const dishes = recipeOrder().filter((slug) => (me.cooked[slug] ?? 0) > 0 && (me.bag[dishKey(slug)] ?? 0) > 0);
  const full = !!st && st.full > PET.feedAt;
  return (
    <div className="gh-feed">
      {sick.map((x) => (
        <div key={x.id} className="g-row is-closed gh-feed-sick">
          <img className="gh-feed-pic" src={petPic(x.art)} alt="" draggable={false} />
          <div className="g-row-main">
            <b className="g-name">{x.name}</b>
            <span className="g-sub">病気です。{NAMES.vet}で治してあげよう</span>
          </div>
          {go("vet")}
        </div>
      ))}
      {walking && st ? (
        <div className="gh-feed-card">
          <img className="gh-feed-big" src={petPic(walking.art)} alt="" draggable={false} />
          <div className="gh-feed-main">
            <span className="g-sub">いっしょに歩いている子</span>
            <b className="g-name">{walking.name}</b>
            <Full full={st.full} sick={st.sick} />
          </div>
        </div>
      ) : (
        <div className="gh-empty">
          <p className="g-note">{NAMES.wear}で、いっしょに歩く子を選ぼう</p>
          {go("wardrobe")}
        </div>
      )}
      {walking && st && !st.sick && (
        <>
          <h3 className="g-h3">ご飯</h3>
          {full && <p className="g-note">いまはおなかいっぱいみたい。歩いたあとにあげてね</p>}
          {!dishes.length && (
            <div className="gh-empty">
              <p className="g-note">かまどで自分で作った料理を、あげられます</p>
              {go("kitchen")}
            </div>
          )}
          <ul className="g-list">
            {dishes.map((slug) => (
              <li key={slug} className="g-row">
                <Pic src={dishImg(slug)} size={44} />
                <div className="g-row-main">
                  <b className="g-name">
                    <Phrase parts={dishParts(slug, dishName(slug))} />
                  </b>
                  <span className="g-sub">{haveWord(me.bag[dishKey(slug)] ?? 0, true)}</span>
                </div>
                <Go
                  disabled={play.busy || full}
                  onClick={async () => {
                    const r = await play.act({ type: "pet.feed", slug });
                    if (r.ok) play.say("ご飯をあげたよ。よろこんでいるみたい");
                  }}
                >
                  あげる
                </Go>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ 板 */

const TAB_WORD: Record<Tab, string> = { level: "習熟度", dex: "図鑑", quest: "島クエスト", feed: "ご飯" };

export default function HobbySheet({ id, p }: { id: HobbyId; p: HobbyP }) {
  const tabs: Tab[] = id === "pet" ? ["level", "dex", "feed"] : ["level", "dex", "quest"];
  const [tab, setTab] = useState<Tab>("level");
  const { seen } = p;
  /* クッキングを開いた＝料理図鑑を見た（案内の段 `book`） */
  useEffect(() => {
    if (id === "cook") seen?.("book");
  }, [id, seen]);
  return (
    <Panel title={HOBBY_TILE[id]} help={HOBBY_HELP[id]} onClose={p.close} wide holdHeight>
      <div className="g-tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "g-tab is-on" : "g-tab"} onClick={() => setTab(t)}>
            {TAB_WORD[t]}
          </button>
        ))}
      </div>
      {tab === "level" && <Level id={id} me={p.me} />}
      {tab === "dex" && id === "errand" && <ErrandDex me={p.me} />}
      {tab === "dex" && id === "farm" && <FarmDex me={p.me} />}
      {tab === "dex" && id === "cook" && <CookDex me={p.me} leave={p.leave} />}
      {tab === "dex" && id === "pet" && <PetDex me={p.me} />}
      {tab === "quest" && <FacilityQuest kind={id === "errand" ? "hen" : id === "farm" ? "field" : "stove"} me={p.me} island={p.island} guideTo={p.guideTo} />}
      {tab === "feed" && <Feed p={p} />}
    </Panel>
  );
}

/**
 * **レベルが上がった1枚**（G-108）。その場で1回、上がったレベルと増えたものを見せる。仕組みの説明は書かない。
 * 板の上に重ねて出し、「とじる」で次の1枚（2つの趣味が同時に上がったとき）か、元の画面へ
 */
export function LevelUp({ hobby, level, onClose }: { hobby: HobbyId; level: number; onClose: () => void }) {
  return (
    <>
      <div className="g-ask-scrim gh-up-scrim" onClick={onClose} aria-hidden />
      <div className="g-ask gh-up" role="alertdialog" aria-modal="true" aria-labelledby="gh-up-q" tabIndex={-1} ref={(el) => el?.focus({ preventScroll: true })}>
        <span className="gh-up-tag">{hobbyName(hobby)}</span>
        <p className="gh-up-q" id="gh-up-q">
          <small>Lv.</small>
          <b>{level}</b>
          <span>になった！</span>
        </p>
        <Gains id={hobby} level={level} />
        <div className="g-ask-row">
          <Go onClick={onClose}>とじる</Go>
        </div>
      </div>
    </>
  );
}
