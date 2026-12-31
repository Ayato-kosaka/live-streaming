import type { CSSProperties, ReactNode } from "react";

import Fold from "@/components/ui/Fold";
import Icon, { type IconName } from "@/components/ui/Icon";
import { Gull } from "@/components/island/Guide";
import Sheet from "@/components/guidebook/Sheet";
import { Credit, FlagMarks, LocalName, MapsLink, Marks, Picture, Sec, jpDate, sheetId, shortName, tsu } from "@/components/guidebook/parts";
import type { BookDrawn } from "@/content/legends/drawn";
import { bookState, type BookDish, type BookSection, type BookWord, type Eaten, type LegendBook } from "@/content/legends/types";
import type { Src } from "@/content/guidebook/types";
import { YOUTUBE } from "@/lib/todayNews";

/**
 * **企画の面（`/legends/<企画>`）の部品。** 中身は焼いたもの（`content/legends/<企画>.ts`）で、**ここに字は書かない**——
 * 節の名前・★の言葉・欄の名前まで焼いた中身から読む（企画書 #1404 の字）。ここで持つ字は、街のガイドの部品と同じ
 * 押しどころの名前（目次へ・閉じる・すべて・出どころ・くわしく）と、数の単位だけ。
 *
 * 形は街のガイド（`components/guidebook/`）のまま: 節（`Sec`）・札の格子と窓（`gb-tiles`・`Sheet`）。色は地域ごとに1つ（`legends.css` の `--lb-<地域>`）。
 *
 * **このサイトから出ずに読み終えられるように**（あやと 2026-11-29。#1404・`docs/guide-copy.md` 9章）:
 * - 本文（品の窓・地域・食べ比べ）に基本用語が出たら、**その場で押すと1行開く**（`Gloss`。基本用語の節へ飛ばさない。札ごとに最初の1回だけ）
 * - 出どころは**面のいちばん下に1か所、畳んで**（`BookSources`）。途中の節と窓には出どころの行も外へのリンク（Wikipedia など）も出さない
 * - 地名には地域の札（地図と同じ色）を添える（`RegionTag`）
 */

/** 節の絵。目次の札と節の見出しで同じ（街のガイドの `tocOf` と同じ決まり） */
const ICON: Record<BookSection, IconName> = {
  about: "talk",
  rules: "checklist",
  stamps: "stampbook",
  words: "book",
  regions: "map",
  compare: "spice",
  dishes: "eat",
  route: "road",
  sights: "camera",
  tips: "firstaid",
  faq: "question",
};

/** 節の並び（企画書5章）。見ておきたい5か所は回りかたの中なので、目次には出さない */
const ORDER: BookSection[] = ["about", "rules", "stamps", "words", "regions", "compare", "dishes", "route", "tips", "faq"];

/** 節の番号（01〜）。並びは `ORDER` から */
export const secNo = (s: BookSection) => ORDER.indexOf(s) + 1;

/** 目次の札（`components/guidebook/Toc.tsx` に渡す）。数の後ろの字は単位だけ */
export function bookToc(b: LegendBook, eaten: Eaten[]): { id: string; label: string; icon: IconName; note: string }[] {
  const note: Record<BookSection, string> = {
    about: b.labels.nightTitle,
    rules: tsu(b.rules.length),
    stamps: `${eaten.length}/${b.goal.n}${b.goal.unit}`,
    words: `${b.words.length}語`,
    regions: `${b.regions.length}地域`,
    compare: `${b.compare.length}組`,
    dishes: `${b.dishes.length}品`,
    route: `${b.route.length}街・${b.sights.length}か所`,
    sights: `${b.sights.length}か所`,
    tips: tsu(b.tips.length),
    faq: `${b.faq.length}問`,
  };
  return ORDER.map((s) => ({ id: s, label: b.sections[s], icon: ICON[s], note: note[s] }));
}

/** 節ひとつ（街のガイドの `Sec` に、焼いた名前と絵を渡すだけ） */
function BookSec({ b, s, children }: { b: LegendBook; s: BookSection; children: ReactNode }) {
  return (
    <Sec id={s} n={secNo(s)} icon={ICON[s]} title={b.sections[s]}>
      {children}
    </Sec>
  );
}

/** 地域の色（`legends.css`）。地域の id から */
const tone = (region: string) => ({ "--lb-tone": `var(--lb-${region})` }) as CSSProperties;

const dishOf = (b: LegendBook, id: string) => b.dishes.find((d) => d.id === id) as BookDish;

/** 地域の名前（id から） */
const regionName = (b: LegendBook, id: string) => b.regions.find((r) => r.id === id)?.name ?? id;

/** 地域の札（地図と同じ色）。「ムンバイってどこだっけ」とならないよう、街の名前の前に置く */
function RegionTag({ b, region }: { b: LegendBook; region: string }) {
  return (
    <span className="lb-tag" style={tone(region)}>
      {regionName(b, region)}
    </span>
  );
}

/** カタカナ（言葉の途中かどうかを見る。「ナン」を「ナンヨウ」の中で拾わない） */
const KATA = /[ァ-ヶー]/;

/**
 * 本文の字に基本用語（`BookWord.match`）が出たら、**その場で押すと1行（`lead`）開く**ようにして返す。
 * `seen` は札ごとに1つ（札ごとに最初の1回だけ開けるようにする）。`at` は錨の頭（面じゅうで重ならない字）
 */
export function gloss(b: LegendBook, text: string, seen: Set<string>, at: string): ReactNode {
  const terms = b.words.flatMap((w) => w.match.map((t) => ({ t, w }))).sort((x, y) => y.t.length - x.t.length);
  const out: ReactNode[] = [];
  let last = 0;
  for (let i = 0; i < text.length; ) {
    const hit = KATA.test(text[i - 1] ?? "")
      ? undefined
      : terms.find(({ t, w }) => !seen.has(w.id) && text.startsWith(t, i) && !KATA.test(text[i + t.length] ?? ""));
    if (!hit) {
      i++;
      continue;
    }
    if (i > last) out.push(text.slice(last, i));
    out.push(<Gloss key={`${at}-${hit.w.id}`} id={`${at}-${hit.w.id}`} term={hit.t} w={hit.w} />);
    seen.add(hit.w.id);
    i += hit.t.length;
    last = i;
  }
  if (!out.length) return text;
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** 押すとその場に1行開く言葉。JS を使わない（押しどころは checkbox と label、開くのは `:checked`。`legends.css`） */
function Gloss({ id, term, w }: { id: string; term: string; w: BookWord }) {
  return (
    <span className="lb-w">
      <input type="checkbox" id={id} className="lb-w-in" />
      <label htmlFor={id}>{term}</label>
      <span className="lb-w-def">
        <b>{w.name}</b>
        {w.lead}
      </span>
    </span>
  );
}

/** 100品の窓へ送る小さな札（地域・食べ比べから） */
function DishChip({ d, note }: { d: BookDish; note?: string }) {
  return (
    <a className="lb-chip" href={`#${sheetId("dish", d.id)}`} style={tone(d.region)}>
      <b>{shortName(d.name)}</b>
      <i>{note ?? d.city}</i>
    </a>
  );
}

/** 配信中なら配信へ、配信していない時間なら次の枠かチャンネルへ送る口（YouTube が振り分ける） */
const LIVE = `${YOUTUBE}/live`;

/** 配信へ行く札と、食べてほしいものを書く札。書く先は既に在る付箋（面の下の「インドでこれやって」） */
function CoverGo({ b, ask }: { b: LegendBook; ask: boolean }) {
  return (
    <div className="lb-go">
      <a className="bbtn" href={LIVE} target="_blank" rel="noreferrer">
        <Icon name="play" size={18} />
        {b.labels.watch}
      </a>
      {ask && (
        <a className="gb-maps" href="#notes">
          <Icon name="note" size={18} />
          {b.labels.ask}
        </a>
      )}
    </div>
  );
}

/**
 * 0 表紙。**初めて来た人が、最初の1画面で「何の企画か・いつ見られるか・自分にできること」を分かる**ところ
 * （決定の記録 0163）。題・副の目標・説明までは同じで、その下が状態（`bookState`。記録の行数で決まる）で変わる:
 * 始まる前＝1回目の配信の日時／食べているあいだ＝何食目か・いちばん新しい1食・いまの1位／食べ終えた＝いちばん好きだった飯
 */
export function BookCover({ b, eaten, rank, drawn }: { b: LegendBook; eaten: Eaten[]; rank: number[]; drawn: BookDrawn }) {
  const state = bookState(b, eaten);
  const latest = eaten.at(-1);
  const best = eaten.find((e) => e.n === rank[0]);
  return (
    <header className="lb-cover" data-gb="cover" data-state={state}>
      {drawn.cover && (
        <div className="lb-cover-art">
          <Picture pic={drawn.cover} sizes="(min-width: 960px) 900px, 100vw" ratio={null} eager />
        </div>
      )}
      <h1 className="lb-h1">{b.meta.h1}</h1>
      <p className="lb-sub">{b.meta.sub}</p>
      <p className="lb-intro">{state === "done" ? b.labels.introDone : b.intro}</p>
      {state === "before" && (
        <p className="lb-start">
          <time dateTime={`${b.meta.start}T${b.meta.at}+09:00`}>{b.start}</time>
        </p>
      )}
      {state === "during" && (
        <p className="lb-count">
          <b>{eaten.length}</b>
          <span>
            / {b.goal.n}
            {b.goal.unit}
          </span>
        </p>
      )}
      {state === "done" && <p className="lb-start">{b.labels.done}</p>}
      {/* 食べているあいだは、配信への口を先に（今夜の配信へ行くのがこの面の役目）。食べ終えたあとは、いちばん好きだった飯を先に */}
      {state === "done" && best && (
        <div className="lb-now">
          <NowOne label={b.labels.bestDone} e={best} b={b} />
        </div>
      )}
      <CoverGo b={b} ask={state !== "done"} />
      {state === "done" ? (
        <p className="lb-note">
          <a href="#stamps">{b.labels.review}</a>
        </p>
      ) : (
        <p className="lb-note">{state === "before" ? b.labels.beforeNote : b.labels.duringNote}</p>
      )}
      {state === "during" && latest && (
        <div className="lb-now">
          <NowOne label={b.labels.latest} e={latest} b={b} />
          {best && best !== latest && <NowOne label={b.labels.best} e={best} b={b} />}
        </div>
      )}
      <p className="lb-updated">
        最終更新 <time dateTime={updatedOn(b, eaten)}>{jpDate(updatedOn(b, eaten))}</time>
      </p>
    </header>
  );
}

/** 中身が変わった日。食べた記録のほうが新しければ、その日 */
const updatedOn = (b: LegendBook, eaten: Eaten[]) => [b.updated, eaten.at(-1)?.date ?? ""].sort().at(-1) as string;

/** 表紙に出す1食（いちばん新しい1食・いまの1位）。行は台紙の節と同じもの */
function NowOne({ label, e, b }: { label: string; e: Eaten; b: LegendBook }) {
  return (
    <div>
      <h2>{label}</h2>
      <Stamp e={e} b={b} />
    </div>
  );
}

/** 1 なぜやるのか（初めて来た人への背景と、毎晩の配信の流れ）。食べ終えたあとは流れを出さない */
export function About({ b, eaten }: { b: LegendBook; eaten: Eaten[] }) {
  return (
    <BookSec b={b} s="about">
      {b.why.map((t) => (
        <p key={t} className="lb-why">
          {t}
        </p>
      ))}
      {bookState(b, eaten) !== "done" && (
        <>
          <h3 className="gb-sub">
            <Icon name="live" size={20} />
            {b.labels.nightTitle}
          </h3>
          <ol className="lb-night">
            {b.night.map((x) => (
              <li key={x.title}>
                <b>{x.title}</b>
                <i>{x.note}</i>
              </li>
            ))}
          </ol>
        </>
      )}
    </BookSec>
  );
}

/** 2 決まり（面に関係の無い引用は置かない。あやと 2026-11-29「これいらない」） */
export function Rules({ b }: { b: LegendBook }) {
  return (
    <BookSec b={b} s="rules">
      <ol className="lb-rules">
        {b.rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ol>
    </BookSec>
  );
}

/**
 * 3 食べた記録（スタンプラリーの台紙）。**丸がゴールの数だけ**並び、食べた順に埋まる（企画書5章の2）。
 * 旅の前は台紙だけ。順位は、本人が配信で言ったところまで（`rank`。無ければ出さない）。払った額の合計は、食べた分だけ出す（0食のときは出さない）
 */
export function Stamps({ b, eaten, rank }: { b: LegendBook; eaten: Eaten[]; rank: number[] }) {
  const ranked = rank.map((n) => eaten.find((e) => e.n === n) as Eaten);
  const done = bookState(b, eaten) === "done";
  const newest = [...eaten].reverse();
  const yen = eaten.reduce((n, e) => n + (e.yen ?? 0), 0);
  const slots = Array.from({ length: b.goal.n }, (_, i) => eaten[i]);
  return (
    <BookSec b={b} s="stamps">
      <p className="lb-count is-sec">
        <b>{eaten.length}</b>
        <span>
          / {b.goal.n}
          {b.goal.unit}
        </span>
        {yen > 0 && <i>{yen.toLocaleString("ja-JP")}円</i>}
      </p>
      {/* 0食のあいだ、何が起きる台紙かを案内鳥が言う（あやと 2026-11-29「みんな困るよ」）。島の案内役の吹き出しと同じ形（`PageHead`） */}
      {eaten.length === 0 && (
        <div className="gsay lb-say">
          <span className="gsay-bird">
            <Gull size={52} />
          </span>
          <p className="gsay-bubble">{b.empty}</p>
        </div>
      )}
      {/* 台紙の丸は見るだけ（390幅で1つ 30px ほどなので、押しどころにしない） */}
      <ol className="lb-card" aria-label={`${b.sections.stamps} ${eaten.length}/${b.goal.n}`}>
        {slots.map((e, i) => {
          const d = e?.dish ? dishOf(b, e.dish) : undefined;
          return (
            <li key={i} className={e ? "is-done" : undefined} style={d ? tone(d.region) : undefined} aria-hidden="true">
              {e?.pic ? <Picture pic={e.pic} sizes="40px" ratio="1 / 1" /> : i + 1}
            </li>
          );
        })}
      </ol>
      {ranked.length > 0 && (
        <>
          <h3 className="gb-sub">
            <Icon name="crown" size={20} />
            {done ? b.labels.rankingDone : b.labels.ranking}
          </h3>
          <ol className="lb-eaten is-rank">
            {ranked.map((e, i) => (
              <li key={e.n}>
                <em>{i + 1}位</em>
                <Stamp e={e} b={b} />
              </li>
            ))}
          </ol>
          <h3 className="gb-sub">
            <Icon name="eat" size={20} />
            {b.labels.all}
          </h3>
        </>
      )}
      {/* 食べた1食ずつ（新しい順）。行が配信の場面へのリンク。0食のときは出さない */}
      {eaten.length > 0 && <EatenRows b={b} rows={newest.slice(0, SHOWN)} />}
      {newest.length > SHOWN && (
        <Fold title={b.labels.older} note={`${newest.length - SHOWN}${b.goal.unit}`}>
          <EatenRows b={b} rows={newest.slice(SHOWN)} />
        </Fold>
      )}
    </BookSec>
  );
}

/** 台紙の下に開いたまま並べる数。残りは畳む（50行を縦に並べると、下のガイドへ届かない） */
const SHOWN = 10;

function EatenRows({ b, rows }: { b: LegendBook; rows: Eaten[] }) {
  return (
    <ol className="lb-eaten" reversed>
      {rows.map((e) => (
        <li key={e.n}>
          <Stamp e={e} b={b} />
        </li>
      ))}
    </ol>
  );
}

/** 食べた1食の行。写真・何食目・料理・日・街・払った額・食べたあとの一言。行が配信の場面へのリンク */
function Stamp({ e, b }: { e: Eaten; b: LegendBook }) {
  const d = e.dish ? dishOf(b, e.dish) : undefined;
  const body = (
    <>
      {e.pic ? <Picture pic={e.pic} sizes="48px" ratio="1 / 1" /> : <span className="lb-eaten-n">{e.n}</span>}
      <span>
        <b>
          {e.n}
          {b.goal.unit}目 {e.name}
        </b>
        <i>
          <time dateTime={e.date}>{jpDate(e.date).slice(5)}</time>・{e.city}
          {e.yen !== undefined && `・${e.yen.toLocaleString("ja-JP")}円`}
        </i>
        {e.say && <q>{e.say}</q>}
      </span>
    </>
  );
  if (e.scene) {
    return (
      <a href={`https://www.youtube.com/watch?v=${e.scene.v}&t=${e.scene.t}s`} target="_blank" rel="noreferrer" style={d ? tone(d.region) : undefined}>
        {body}
      </a>
    );
  }
  return <span style={d ? tone(d.region) : undefined}>{body}</span>;
}

/** 3 インド料理の基本用語。札は絵と名前と一行、押すと窓（100品と同じものは品の絵。`content/legends/drawn.ts`） */
export function Words({ b, drawn }: { b: LegendBook; drawn: BookDrawn }) {
  return (
    <BookSec b={b} s="words">
      <ul className="lb-words is-pic">
        {b.words.map((w) => (
          <li key={w.id}>
            <a href={`#${sheetId("word", w.id)}`}>
              <Picture pic={drawn.words[w.id]} sizes="64px" ratio="1 / 1" label={w.name.slice(0, 1)} />
              <b>{w.name}</b>
              <i>{w.lead}</i>
            </a>
          </li>
        ))}
      </ul>
      {b.words.map((w) => (
        <Sheet
          key={w.id}
          id={sheetId("word", w.id)}
          kicker={b.sections.words}
          title={w.name}
          hero={<Picture pic={drawn.words[w.id]} sizes="(min-width: 720px) 440px, 100vw" ratio="4 / 3" label={w.name.slice(0, 1)} />}
        >
          <p className="lb-lead">{w.lead}</p>
          <p>{gloss(b, w.body, new Set([w.id]), `w-word-${w.id}`)}</p>
        </Sheet>
      ))}
    </BookSec>
  );
}

/** 4 地域ごとの料理の違い。色を塗った地図（絵が来たら）と、地域のカード（主食・油・よく食べるもの） */
export function Regions({ b, drawn }: { b: LegendBook; drawn: BookDrawn }) {
  const L = b.regionLabels;
  return (
    <BookSec b={b} s="regions">
      {drawn.map && (
        <div className="lb-map">
          <Picture pic={drawn.map} sizes="(min-width: 720px) 640px, 100vw" ratio={null} />
        </div>
      )}
      <ul className="lb-regions">
        {b.regions.map((r) => {
          const seen = new Set<string>();
          const at = `w-region-${r.id}`;
          return (
          <li key={r.id} id={`region-${r.id}`} style={tone(r.id)}>
            <h3>{r.name}</h3>
            <div>
              <dl className="gb-facts">
                <div>
                  <dt>{L.staple}</dt>
                  <dd>{gloss(b, r.staple, seen, `${at}-s`)}</dd>
                </div>
                <div>
                  <dt>{L.oil}</dt>
                  <dd>{gloss(b, r.oil, seen, `${at}-o`)}</dd>
                </div>
              </dl>
              <p className="lb-chips">
                <span>{L.dishes}</span>
                {r.dishes.map((id) => (
                  <DishChip key={id} d={dishOf(b, id)} />
                ))}
              </p>
              {/* 説明の文は押すまで畳む（街のガイドの出どころと同じ `Fold`）。主食・油・よく食べるものは出したまま。出どころは面の下 */}
              <Fold title="くわしく" tone={`var(--lb-${r.id})`}>
                <p>{gloss(b, r.body, seen, `${at}-b`)}</p>
              </Fold>
            </div>
          </li>
          );
        })}
      </ul>
    </BookSec>
  );
}

/**
 * 5 街ごとの食べ比べ。**1行目は「それが何か」**（あやと 2026-11-29「ゴルガッパとプチュカとパニプリってなに？ってなる」）、
 * 2行目が違いの一行。品ごとに地域の札（地図と同じ色）と街。品の絵と名前は100品の窓へ、違いの字は札の外（言葉を開けるように）
 */
export function Compare({ b, drawn }: { b: LegendBook; drawn: BookDrawn }) {
  return (
    <BookSec b={b} s="compare">
      <div className="lb-compare">
        {b.compare.map((c) => {
          const seen = new Set<string>();
          const at = `w-compare-${c.id}`;
          return (
            <article key={c.id} id={`compare-${c.id}`}>
              <h3>{c.title}</h3>
              <p className="lb-what">{gloss(b, c.what, seen, `${at}-w`)}</p>
              <p className="lb-lead">{gloss(b, c.lead, seen, `${at}-l`)}</p>
              <ul className="lb-row">
                {c.items.map((it) => {
                  const d = dishOf(b, it.dish);
                  return (
                    <li key={it.dish} style={tone(d.region)}>
                      <a href={`#${sheetId("dish", d.id)}`}>
                        <Picture pic={drawn.dishes[d.id]} sizes="120px" ratio="1 / 1" label={shortName(d.name).slice(0, 1)} />
                        <RegionTag b={b} region={d.region} />
                        <b>{d.city}</b>
                        <span>{shortName(d.name)}</span>
                      </a>
                      <i>{gloss(b, it.note, seen, `${at}-${d.id}`)}</i>
                    </li>
                  );
                })}
              </ul>
            </article>
          );
        })}
      </div>
    </BookSec>
  );
}

/**
 * 6 食べるべき100品。**札の格子は街のガイドの `Tiles` と同じ形**（窓は `DishTiles`）（★と豚・酒・牛は窓の中だけ。`docs/guide-design.md` ★7）。
 * 地域で絞る札は、街のガイドの「食べたいもの」と同じ作り（JS を使わず、`:has()` で格子の札を隠す）
 */
export function Dishes({ b, drawn }: { b: LegendBook; drawn: BookDrawn }) {
  const name = `lb-region-${b.slug}`;
  const items = b.dishes.map((d) => ({ ...d, pic: drawn.dishes[d.id] }));
  return (
    <BookSec b={b} s="dishes">
      <div className="gb-eat lb-dishes">
        <fieldset className="gb-kinds">
          <legend className="sr-only">{b.sections.regions}</legend>
          <input type="radio" name={name} id={`${name}-all`} value="all" defaultChecked />
          <label htmlFor={`${name}-all`}>
            すべて<i>{items.length}</i>
          </label>
          {b.regions.map((r) => (
            <Radio key={r.id} name={name} id={r.id} count={items.filter((it) => it.region === r.id).length}>
              {r.name}
            </Radio>
          ))}
        </fieldset>
        <style>
          {b.regions.map((r) => `.lb-dishes:has(#${name}-${r.id}:checked) .gb-tiles > li:not([data-kinds~="${r.id}"]){display:none}`).join("")}
        </style>
        <DishTiles b={b} items={items} />
      </div>
    </BookSec>
  );
}

/**
 * 100品の札の格子と窓。**札は街のガイドの `Tiles`（`components/guidebook/Items.tsx`）と同じ形と字**で、窓だけ企画の面の決まりにする:
 * 本文と「どこで」の字に基本用語が出たらその場で開く・地域の札と街を名前の横に置く・出どころの行は出さない（面の下に1か所）
 */
function DishTiles({ b, items }: { b: LegendBook; items: (BookDish & { pic?: BookDrawn["dishes"][string] })[] }) {
  const kicker = b.sections.dishes;
  return (
    <>
      <ul className="gb-tiles is-3">
        {items.map((it) => (
          <li key={it.id} data-kinds={it.kinds?.join(" ")}>
            <a className="gb-tile" href={`#${sheetId("dish", it.id)}`} aria-label={[`${shortName(it.name)}（${kicker}）`, it.line, ...(it.marks ?? []).map((m) => m.text)].filter(Boolean).join("・")}>
              <Picture pic={it.pic} sizes="(min-width: 720px) 220px, 31vw" ratio="1 / 1" label={shortName(it.name).slice(0, 1)} />
              <Marks m={it.marks} />
              <span className="gb-tile-b">
                <b>{shortName(it.name)}</b>
                {it.line && <i>{it.line}</i>}
              </span>
            </a>
          </li>
        ))}
      </ul>
      {items.map((it) => {
        const seen = new Set<string>();
        const at = `w-dish-${it.id}`;
        return (
          <Sheet
            key={it.id}
            id={sheetId("dish", it.id)}
            kicker={kicker}
            title={it.name}
            wide
            hero={
              <>
                <Picture pic={it.pic} sizes="(min-width: 720px) 440px, 100vw" ratio="4 / 3" label={shortName(it.name).slice(0, 1)} />
                <Credit pic={it.pic} of={it.name} />
              </>
            }
          >
            <p className="gb-name-row">
              <LocalName l={it.local} full />
              {it.rank && (
                <span className="gb-star">
                  <b aria-hidden="true">{"★".repeat(4 - it.rank)}</b>
                  {b.stars[it.rank]}
                </span>
              )}
            </p>
            <p className="lb-where">
              <RegionTag b={b} region={it.region} />
              {it.city}
            </p>
            <FlagMarks f={it.flags} big />
            {it.body && <p>{gloss(b, it.body, seen, `${at}-b`)}</p>}
            <dl className="gb-facts">
              {it.facts.map((f, i) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{gloss(b, f.text, seen, `${at}-${i}`)}</dd>
                </div>
              ))}
            </dl>
            {it.maps && <MapsLink href={it.maps} of={it.name} label="近くの店を Google マップで探す" />}
          </Sheet>
        );
      })}
    </>
  );
}

function Radio({ name, id, count, children }: { name: string; id: string; count: number; children: ReactNode }) {
  return (
    <>
      <input type="radio" name={name} id={`${name}-${id}`} value={id} />
      <label htmlFor={`${name}-${id}`}>
        {children}
        <i>{count}</i>
      </label>
    </>
  );
}

/** 回りかたが検討中のあいだは、図と街の並びを押すまで畳む（あやと 2026-11-29。#1404） */
function RouteFold({ draft, children }: { draft: boolean; children: ReactNode }) {
  return draft ? <Fold title="検討中の案を見る">{children}</Fold> : <>{children}</>;
}

/**
 * 7 回りかた。**順番だけ**（日付は書かない。企画書8章）。点と線の図は、道の街の緯度・経度から描く（国の形は描かない）。
 * その下に見ておきたい5か所（札を押すと窓）
 */
export function Route({ b, drawn }: { b: LegendBook; drawn: BookDrawn }) {
  const pts = b.route;
  // 地図が在り、道の街が全部地図の上に在れば、地図に番号を重ねる（あやと 2026-11-29「この周り方に地図が出てないの何回も指摘してる」。#351）。
  // 下敷きの無い点と線だけの図は、地図がまだ描けていない企画のためだけに残す
  const onMap = drawn.map && pts.every((p) => drawn.mapSpots[p.city]) ? drawn.map : undefined;
  const W = 300;
  const H = 360;
  const pad = 28;
  const [x0, x1] = [Math.min(...pts.map((p) => p.lon)), Math.max(...pts.map((p) => p.lon))];
  const [y0, y1] = [Math.min(...pts.map((p) => p.lat)), Math.max(...pts.map((p) => p.lat))];
  const k = Math.min((W - pad * 2) / (x1 - x0 || 1), (H - pad * 2) / (y1 - y0 || 1));
  const at = (p: { lat: number; lon: number }) => [pad + (p.lon - x0) * k, H - pad - (p.lat - y0) * k] as const;
  return (
    <BookSec b={b} s="route">
      <RouteFold draft={b.routeDraft}>
      <div className="lb-route">
        {onMap ? (
          <div className="lb-routemap">
            <Picture pic={onMap} sizes="(min-width: 720px) 300px, 100vw" ratio={null} />
            {pts.map((p, i) => {
              const at = drawn.mapSpots[p.city];
              return (
                <b key={`${p.city}-${i}`} style={{ ...tone(p.region), left: `${at.x * 100}%`, top: `${at.y * 100}%` }} aria-hidden="true">
                  {i + 1}
                </b>
              );
            })}
          </div>
        ) : (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={pts.map((p) => p.city).join(" → ")}>
          <polyline points={pts.map((p) => at(p).join(",")).join(" ")} />
          {pts.map((p, i) => {
            const [x, y] = at(p);
            return (
              <g key={`${p.city}-${i}`} style={tone(p.region)}>
                <circle cx={x} cy={y} r={9} />
                <text x={x} y={y + 3.5}>
                  {i + 1}
                </text>
              </g>
            );
          })}
        </svg>
        )}
        <ol className="lb-stops">
          {pts.map((p, i) => (
            <li key={`${p.city}-${i}`} style={tone(p.region)}>
              <b>{i + 1}</b>
              {p.city}
            </li>
          ))}
        </ol>
      </div>
      </RouteFold>
      <h3 className="gb-sub" id="sights">
        <Icon name={ICON.sights} size={20} />
        {b.sections.sights}
      </h3>
      <ul className="lb-words is-sights">
        {b.sights.map((s) => (
          <li key={s.id}>
            <a href={`#${sheetId("sight", s.id)}`}>
              <b>{s.name}</b>
              <i>{s.lead}</i>
            </a>
          </li>
        ))}
      </ul>
      {b.sights.map((s) => (
        <Sheet key={s.id} id={sheetId("sight", s.id)} kicker={b.sections.sights} title={s.name}>
          <p className="lb-lead">{s.lead}</p>
          <p>{s.what}</p>
          <dl className="gb-facts">
            <div>
              <dt>入場</dt>
              <dd>{s.price}</dd>
            </div>
          </dl>
          <MapsLink href={s.maps} of={s.name} />
        </Sheet>
      ))}
    </BookSec>
  );
}

/** 8 屋台でお腹を壊さないコツ。医療の助言はしない（出どころは外務省・検疫所。材料が持つ） */
export function Tips({ b }: { b: LegendBook }) {
  return (
    <BookSec b={b} s="tips">
      <div className="gb-qa">
        {b.tips.map((t) => (
          <div className="gb-qa-one" key={t.id}>
            <h3 className="gb-qa-q">{t.title}</h3>
            <p className="gb-qa-a">{t.body}</p>
          </div>
        ))}
      </div>
    </BookSec>
  );
}

/** よくある質問（検索の問い）。問いも答えも面にそのまま見える字（名札 `FAQPage` と同じ字） */
export function Faq({ b }: { b: LegendBook }) {
  return (
    <BookSec b={b} s="faq">
      <div className="gb-qa">
        {b.faq.map((f) => (
          <div className="gb-qa-one" key={f.q}>
            <h3 className="gb-qa-q">{f.q}</h3>
            <p className="gb-qa-a">{f.a}</p>
          </div>
        ))}
      </div>
    </BookSec>
  );
}

/** 面の終わりの出どころの一覧（畳む）。**出どころはここ1か所だけ**（途中の節と窓には出さない。あやと 2026-11-29「出所は最下部に隠す」） */
export function BookSources({ b, drawn }: { b: LegendBook; drawn: BookDrawn }) {
  const all: Src[] = [
    ...b.words.flatMap((x) => x.src),
    ...b.regions.flatMap((x) => x.src),
    ...b.compare.flatMap((x) => x.src),
    ...b.dishes.flatMap((x) => x.src),
    ...b.sights.flatMap((x) => x.src),
    ...b.tips.flatMap((x) => x.src),
    ...b.faq.flatMap((x) => x.src),
  ];
  const seen = new Set<string>();
  const src = all.filter((s) => !seen.has(s.url) && !!seen.add(s.url));
  const drew = !!(drawn.cover || drawn.map || Object.keys(drawn.dishes).length);
  return (
    <section className="gb-sources" aria-labelledby="sources-h" data-gb="sources">
      <h2 id="sources-h" className="sr-only">
        出どころ
      </h2>
      <Fold title="出どころ" note={`${src.length}件`}>
        <ul className="gb-src-list">
          {src.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer" aria-label={`${s.name}（${s.url.replace(/^https?:\/\//, "").slice(0, 64)}）`} data-quote="src">
                {s.name}
              </a>
              <i>{s.url.replace(/^https?:\/\//, "").slice(0, 64)}</i>
            </li>
          ))}
        </ul>
        {/* 街のガイドと同じ1行（`components/guidebook/Sources.tsx`）。絵の上には「イラスト」の札を乗せない */}
        {drew && <p className="gb-note">写真ではない絵（表紙・地図・料理のイラスト）は、あやと島案内鳥が AI で描いたもの。</p>}
      </Fold>
    </section>
  );
}
