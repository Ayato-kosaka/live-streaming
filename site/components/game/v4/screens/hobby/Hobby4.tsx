"use client";

/**
 * **趣味の画面（5つとも同じ型）。**（VU-20〜VU-24。`slot4.ts` の `HobbyScreen4` に差し込む）
 *
 * - 全画面。見出しは趣味のアイコン・名前・習熟度の札・「？」（1つだけ）
 * - 札は 習熟度・図鑑・島クエスト（ペットは 習熟度・図鑑・お世話）。メニューから開くといつも習熟度から。
 *   板の名前に札が付いていれば（物語の「図鑑を開く」は `hobby:cook:book`）、その札から
 * - 遊ぶ操作（旅に出る・料理する・撮る・世話する）と行き方は置かない
 * - 中身は口の値だけで描く（`hobbies[]` の進みと梯子・`book` の部・`coop` の行・`pet`）。式を組み直さない（VU-27）
 * - まだ開いていない趣味の画面も開ける（VU-24・決定の記録 0105）。習熟度は Lv0 と見せ、習熟度の札に始め方の1行
 *   （`lockLine4`）を出す。図鑑と島クエストの板は開いた人と同じ（島クエストは島の全員で進めるので、始める前から見られる）。
 *   この画面には遊ぶ操作を置かないので、始めていない人ができない操作は出ない
 */

import { useMemo, useState, type ComponentProps } from "react";
import { gameSize, picSrc } from "../../../art";
import type { Hobby4, Plot4 } from "../../api4";
import { Help4 } from "../../Help4";
import { shownPlots4 } from "../../quest4";
import { MenuIcon4, lockLine4 } from "../../Menu4";
import type { HobbyScreenProps4, HobbyTab4 } from "../../slot4";
import { useOpened } from "../../useOpened";
import { FullScreen4, Tabs4 } from "../../ui/panel";
import { wrapName4 } from "../../ui/ItemCell4";
import { Ph4 } from "../../ui/phrase4";
import { Done4, Meter4, Stars4 } from "../../ui/state";
import { Target4 } from "../../ui/Target4";
import { Mark4 } from "../place/Marks4";
import { veiledOf4 } from "../../built4";
import HobbyBook4 from "./HobbyBook4";
import { QUEST4, ROW_OF4, gainLook4, gainShort4, hobbyName4, ladderRows4, packGains4, plotNeeds4, rowNeeds4, skillShort4, veilNames4, type GainLook4, type HobbyRow4, type HobbyShow4, type HobbyView4, type Need4 } from "./hobby4";
import { tidyHobby4 } from "./tidy4";
import { TERMS4, backTo4, routeTo4 } from "../../terms4";
import { GoBtn4, GuideTo4 } from "../../ui/guide4";
import type { PlaceId4 } from "../../district";
import "../../ui/ui4.css";
import "../screens4.css";
import "./hobby4.css";

/** 札の並び（VU-20 の順で固定） */
const TABS: Record<"main" | "pet", readonly { id: HobbyTab4; label: string }[]> = {
  main: [
    { id: "mastery", label: "習熟度" },
    { id: "book", label: "図鑑" },
    { id: "quest", label: "島クエスト" },
  ],
  pet: [
    { id: "mastery", label: "習熟度" },
    { id: "book", label: "図鑑" },
    { id: "care", label: "お世話" },
  ],
};

/**
 * 札を、その趣味の並びにある札に直す（ペットに島クエストは無く、ほかにお世話は無い）。
 * @param h 趣味
 * @param t 頼まれた札
 * @return 札
 */
const tabFor = (h: Hobby4, t: HobbyTab4): HobbyTab4 => (TABS[h === "pet" ? "pet" : "main"].some((x) => x.id === t) ? t : "mastery");

export default function Hobby4(props: HobbyScreenProps4) {
  /* 板が替わったら（ほかの趣味・札つきで開き直した）、札を頼まれた札から始め直す */
  return <HobbyScreen key={`${props.id}:${props.tab}`} {...props} />;
}

/** その趣味をする所 */
const AT: Record<Hobby4, PlaceId4> = { travel: "busstop", cook: "kitchen", gourmet: "diner", photo: "tower", pet: "petshop" };
/** 島クエストの札だけ、進める所が違うもの（美食家は編集所の机が増え、進むのはショートを仕上げたとき） */
const QUEST_AT: Partial<Record<Hobby4, PlaceId4>> = { gourmet: "edit" };
/** 読めなかったときの1行 */
const LOST = "いま読み込めませんでした。少し待ってから開き直してください。";
/** 案内の道に要るもの（`ui/guide4.tsx`） */
type Road = Pick<ComponentProps<typeof GuideTo4>, "view" | "onRoute" | "onHome">;

function HobbyScreen({ view, id, tab: asked, close, api, onRoute }: HobbyScreenProps4) {
  /* 口の答えは、描く前に1か所でそろえる（知らない種類・欠けた欄で落ちない。`tidy4.ts`） */
  const v = useMemo<HobbyView4>(() => tidyHobby4(view, Object.keys(QUEST4)), [view]);
  const row = v.hobbies.find((h) => h.id === id);
  const [tab, setTab] = useState<HobbyTab4>(() => tabFor(id, asked));
  /* 図鑑の詳しい板を開いているあいだの、左上の「＜」の行き先（島まで戻らず、図鑑の一覧へ） */
  const [inner, setInner] = useState<{ back: () => void } | null>(null);
  /* 図鑑の札を開いたとき、物語のいまの手順が「図鑑を開く」なら1回送る（`open4.ts`。送れなくても札は動く） */
  useOpened("book", v.story, api.act, tab === "book");
  const road = { view, onRoute, onHome: close };
  if (!row) {
    return (
      <FullScreen4 title={hobbyName4(id)} onBack={close} id={`hobby-${id}`} lead={<MenuIcon4 k={id} size={44} />} wide>
        <GuideTo4 g={{ why: "empty", line: LOST, go: { home: true } }} {...road} />
      </FullScreen4>
    );
  }
  /* まだ始めていない趣味は Lv0（口のレベルは経験値0で1を返すので、画面で0に読む。VU-24）。公開の戻しで閉じ直した趣味は
     習熟度が残っているので（V-A05-6 の改め）、経験値があればそのレベルを見せる */
  const lv = row.open || (row.xp ?? 0) > 0 ? row.level : 0;
  const start = row.open ? null : lockLine4(view, id);

  return (
    <FullScreen4
      title={hobbyName4(id)}
      onBack={inner ? inner.back : close}
      backLabel={inner ? backTo4("図鑑") : undefined}
      id={`hobby-${id}`}
      lead={<MenuIcon4 k={id} size={44} />}
      tail={
        <span className="hb5-badge" aria-label={`習熟度 レベル${lv}`}>
          Lv<b>{lv}</b>
        </span>
      }
      help={<Help4 id={id} />}
      wide
    >
      <Tabs4 tabs={TABS[id === "pet" ? "pet" : "main"]} value={tab} onChange={setTab} label={`${hobbyName4(id)}の札`} />
      <div role="tabpanel" data-tab={tab}>
        {tab === "mastery" ? <Mastery h={id} row={row} lv={lv} start={start} /> : null}
        {tab === "book" ? (
          <HobbyBook4
            h={id}
            v={v}
            onInner={setInner}
            onIsland={close}
            road={road}
          />
        ) : null}
        {tab === "quest" ? <Quest h={id} v={v} veiled={veiledOf4(view)} road={road} /> : null}
        {tab === "care" ? <Care v={v} road={road} /> : null}
      </div>
      {/* どの札も見る所なので、その趣味をする所への道を足元に置く（図鑑の「旅で見つける」の先が無かった）。図鑑の詳しい板と、
          迎えた子のいないお世話（その場の案内が道を出す）では出さない */}
      {inner || (tab === "care" && !v.pet?.pets.length) ? null : (
        <div className="hb5-go" data-go={id}>
          {row.open ? <GoBtn4 go={{ to: (tab === "quest" ? QUEST_AT[id] : null) ?? AT[id] }} {...road} /> : tab === "mastery" ? <GoBtn4 go={{ home: true }} {...road} /> : <GuideTo4 g={{ why: "locked", hobby: id }} {...road} />}
        </div>
      )}
    </FullScreen4>
  );
}

/* ================================================================ 習熟度（VU-21） */

/** 増えるものの絵（星・伸びる能力の図・品の絵） */
function GainArt({ look, big = false }: { look: GainLook4; big?: boolean }) {
  if (look.stars) return <Stars4 n={look.stars} size={big ? 22 : 13} inline />;
  if (look.mark)
    return (
      <span className="hb5-mark">
        <Mark4 k={look.mark} size={big ? 46 : 22} />
      </span>
    );
  return <img src={look.art ?? ""} alt="" className={look.shade ? "is-shade" : look.photo ? "is-photo" : undefined} draggable={false} />;
}

/** 増えるもの1つのカード（イラストつき） */
function GainCard({ h, g }: { h: Hobby4; g: HobbyShow4 }) {
  const look = gainLook4(h, g);
  return (
    <li className="hb5-gain">
      <span className="hb5-gain-art">
        <GainArt look={look} big />
      </span>
      <span className="hb5-gain-txt">
        <span className="hb5-gain-what">{look.what}</span>
        <b className="hb5-gain-label">{g.kind === "skill" ? look.label : wrapName4(look.label)}</b>
      </span>
    </li>
  );
}

/** 梯子の1段の中の、小さい絵と字 */
function Chip({ h, g, got }: { h: Hobby4; g: HobbyShow4; got: boolean }) {
  const look = gainLook4(h, g);
  const where = gainShort4(g);
  return (
    <li className="hb5-chip" title={`${look.what} ${look.label}`}>
      <GainArt look={look} />
      <span>
        {look.stars
          ? look.what.replace(/^(作れる|撮れる)/, "$1\u200b")
          : g.kind === "skill"
            ? skillShort4(g.id)
            : g.kind === "marks"
              ? where
                ? look.label
                : <><span className="u4-ph">{`撮れる${look.label}`}</span><span className="u4-ph">{got ? "増えた" : "増える"}</span></>
              : wrapName4(look.label)}
        {/* どこで手に入るか・いま使えるかを添える（2026-12-21 の指摘: ？？？ だけでは、レシピ屋で買えることが分からなかった。
            2026-12-22 に行き先・レシピ・名所にも足した） */}
        {where ? <small className="hb5-chip-where">{where}</small> : null}
      </span>
    </li>
  );
}

function Mastery({ h, row, lv, start }: { h: Hobby4; row: HobbyRow4; lv: number; start: string | null }) {
  const top = !start && !(Number(row.need) > 0);
  const ladder = row.ladder ?? [];
  /* 次に増えるもの（次のレベルで増えるものが無ければ、その先で最初に増える段） */
  const next = ladder.find((s) => s.level > lv && s.gains.length) ?? null;
  return (
    <div className="hb5-mastery">
      {/* PC では左の列（いまのレベルの大きい札と、次に増えるもの）と右の列（レベルごとに増えるもの）に分ける（hobby4.css） */}
      <div className="hb5-side">
      <section className="hb5-lvcard" aria-label="いまのレベル">
        <MenuIcon4 k={h} size={96} locked={!!start} />
        <div className="hb5-lvmain">
          <p className="hb5-lv">
            レベル <b>{lv}</b>
          </p>
          <div className="hb5-lvstate">
            {start ? (
              <p className="hb5-start" data-start="1">
                <b>まだ始めていません</b>
                <span>{start}</span>
              </p>
            ) : top ? (
              <Done4 label="いちばん上のレベル" />
            ) : (
              <>
                <span className="hb5-state-h">次のレベルまで</span>
                <Meter4 n={row.into ?? 0} need={row.need ?? 0} label="次のレベルまで" />
              </>
            )}
          </div>
        </div>
      </section>

      {next ? (
        <section className="hb5-sec">
          <h3 className="hb5-h">{start && next.level === 1 ? "始めると増えるもの" : next.level === lv + 1 ? "次のレベルで増えるもの" : `レベル${next.level}で増えるもの`}</h3>
          <ul className="hb5-gains">
            {packGains4(next.gains).map((g, i) => (
              <GainCard key={i} h={h} g={g} />
            ))}
          </ul>
        </section>
      ) : null}
      </div>

      <section className="hb5-sec hb5-main">
        <h3 className="hb5-h">レベルごとに増えるもの</h3>
        <ol className="hb5-ladder">
          {/* 増えるものが無い段は出さず、次に増える段を「次」にする。伸びだけの同じ段は1行にまとめる（`ladderRows4`）。
              届いた段の印は、中身が全部手にあるときだけ「済み」。まだ買っていない・建っていないものがあれば「開いた」 */}
          {ladderRows4(ladder, lv).map((st) => (
            <li key={st.from} className={`hb5-step is-${st.state}`} data-state={st.state}>
              <span className={st.to > st.from ? "hb5-step-lv is-span" : "hb5-step-lv"}>
                Lv<b>{st.to > st.from ? `${st.from}〜${st.to}` : st.from}</b>
              </span>
              <ul className="hb5-chips">
                {st.gains.map((g, i) => (
                  <Chip key={i} h={h} g={g} got={st.state === "done"} />
                ))}
              </ul>
              <span className="hb5-step-st">
                {st.state === "done" ? st.got ? <Done4 label="済み" /> : <span className="hb5-opened">開いた</span> : st.state === "next" ? <span className="hb5-next">次</span> : <span className="hb5-later">これから</span>}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/* ================================================================ 島クエスト（VU-23） */

/** 進めるものの絵と、することの文（いまできるものに色を付ける） */
function Needs({ list }: { list: readonly Need4[] }) {
  if (!list.length) return null;
  return (
    <ul className="hb5-needs">
      {list.map((x) => (
        <li key={x.key} className={x.can ? "is-on" : undefined} data-can={x.can ? 1 : 0}>
          <Target4 k={x.key} size={30} />
          <span>
            <Ph4 t={x.say} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * 建設中の名所（同時に4軒）。1軒を1段にして、4軒の進みが1画面で見渡せる: 絵・名前・帯・いちばんのおすすめ。
 * 押すと、効くものを全部、することの文で出す（まだできないものも名前まで）
 */
function Plots({ plots, asks, dishes }: { plots: readonly Plot4[]; asks: HobbyView4["asks"]; dishes?: readonly { id: string }[] }) {
  const [at, setAt] = useState<string | null>(null);
  return (
    <ul className="hb5-plots">
      {plots.map((p) => {
        const list = plotNeeds4(p, asks, dishes);
        const best = list[0];
        const open = at === p.id;
        return (
          <li key={p.id} data-plot={p.id} className={open ? "is-open" : undefined}>
            <button type="button" className="hb5-plot" aria-expanded={open} onClick={() => setAt(open ? null : p.id)}>
              <Target4 k={`l:${p.id}`} size={56} />
              <span className="hb5-plot-main">
                <b>{wrapName4(p.name)}</b>
                <Meter4 n={p.have} need={p.need} label={`${p.name}の進み`} />
                {best && !open ? (
                  <span className={best.can ? "hb5-best is-on" : "hb5-best"} data-can={best.can ? 1 : 0}>
                    <Target4 k={best.key} size={22} />
                    <span>
                      <Ph4 t={best.say} />
                    </span>
                  </span>
                ) : null}
              </span>
              <svg className="hb5-plot-more" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {open ? <Needs list={list} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

function Quest({ h, v, veiled = [], road }: { h: Hobby4; v: HobbyView4; veiled?: readonly string[]; road: Road }) {
  const rows = v.coop?.rows ?? [];
  const row = rows.find((r) => r.hobby === h) ?? rows.find((r) => r.kind === ROW_OF4[h]);
  if (!row) return <GuideTo4 g={{ why: "empty", line: LOST, go: { home: true } }} {...road} />;
  const q = QUEST4[row.kind];
  const art = picSrc(q.art) ?? "";
  const max = row.max ?? row.next ?? row.now;
  const land = row.kind === "landmark";
  const nextArt = (q.nextArt ? gameSize(q.nextArt(row.now))?.src : null) ?? art;
  const need = row.need ?? 0;
  const ways = rowNeeds4(row.by, v.asks);
  const plots = land ? shownPlots4(v.coop?.plots ?? []) : [];
  return (
    <div className="hb5-quest">
      <section className={land ? "hb5-qhead is-low" : "hb5-qhead"}>
        <span className="hb5-qhead-art">
          <img src={art} alt="" draggable={false} />
        </span>
        <div className="hb5-qhead-main">
          <p className="hb5-qtitle">{q.title}</p>
          <p className="hb5-qnum">
            <b>{row.now}</b>
            <span>
              {" "}
              / {max} {q.unit}
            </span>
          </p>
        </div>
      </section>

      {/* 完成したのに、まだ布を外していない名所（新しい順に3つまで）。外すまで頭に残し、行き方を出す（名所写真家を始めていなくても
          外せる。決定の記録 0092・0105） */}
      {land && veiled.length > 0 ? (
        <section className="hb5-sec" data-veil={veiled.length}>
          <h3 className="hb5-h">完成しました</h3>
          <ul className="hb5-veils">
            {veiled
              .slice(-VEIL_ROWS)
              .reverse()
              .map((x) => (
                <li key={x}>
                  <Target4 k={`l:${x}`} size={44} />
                  <span>
                    <b>{veilNames4([x])}</b>
                    <small>布を外しに行く</small>
                  </span>
                  <button type="button" className="u4-btn is-sub" aria-label={routeTo4(veilNames4([x]))} onClick={() => road.onRoute({ place: `plot:${x}` })}>
                    {TERMS4.route}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ) : null}
      {land && row.next !== null ? (
        <section className="hb5-sec">
          <h3 className="hb5-h">島のみんなで建てています</h3>
          {plots.length ? (
            <Plots plots={plots} asks={v.asks} dishes={v.gourmet?.dishes} />
          ) : (
            <p className="hb5-qwait">島のみんなが遊ぶと、つぎの名所の工事が始まります</p>
          )}
        </section>
      ) : row.next !== null ? (
        <section className="hb5-sec">
          <h3 className="hb5-h">次に増えるもの</h3>
          <div className="hb5-qnext">
            {/* 編集の机の絵は無いので、編集所の窓（机とパソコン）を寄せて見せる */}
            <span className="hb5-qnext-art" data-look={row.kind === "editSlot" ? "desk" : undefined}>
              <img src={nextArt} alt="" draggable={false} />
            </span>
            <b className="hb5-qnext-name">{q.next(row.next, row.now)}</b>
          </div>
          <h3 className="hb5-h">島のみんなで集めています</h3>
          <div className="hb5-qmeter">{need > 0 ? <Meter4 n={row.have ?? 0} need={need} label="島の進み" /> : <p className="hb5-qwait">島のみんなが遊ぶと、ここから進みます</p>}</div>
          <Needs list={ways.list} />
          {ways.line ? <p className="hb5-any">{ways.line}</p> : null}
        </section>
      ) : (
        <div className="hb5-qall">
          <img src={art} alt="" draggable={false} />
          <Done4 label="ぜんぶそろいました" />
          <p>{q.unit === "か所" ? "島のどこかで会いに行ってみよう" : "島のみんなで、ここまで大きくしました"}</p>
        </div>
      )}
    </div>
  );
}

/** 布を外していない名所を並べる数（1つ外すと、次が出る） */
const VEIL_ROWS = 3;

/* ================================================================ お世話（ペット。VU-20） */

function Care({ v, road }: { v: HobbyView4; road: Road }) {
  const p = v.pet;
  if (!p || !p.pets.length) return <GuideTo4 g={{ why: "empty", line: "まだ迎えた子はいません。ペットの家で、会ってみよう", go: { to: "petshop" } }} {...road} />;
  const trick = (id: string) => p.trickNames.find((t) => t.id === id)?.name ?? "";
  return (
    <div className="hb5-care">
      <p className="hb5-count">
        <span>いっしょに暮らしている子</span>
        <b>{p.have}</b> / {p.cap}
      </p>
      <ul className="hb5-pets">
        {p.pets.map((x) => {
          const art = x.art ? gameSize(x.art)?.src : null;
          return (
            <li key={x.id} className="hb5-pet">
              <span className="hb5-pet-art">{art ? <img src={art} alt="" draggable={false} /> : null}</span>
              <div className="hb5-pet-main">
                <p className="hb5-pet-name">
                  <b>{x.name}</b>
                  {x.full.low ? <span className="hb5-low">おなかがすいた…</span> : null}
                  <span className="hb5-bond" aria-label={`なかよし ${x.bond}`}>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.8C19.5 15.9 12 20.5 12 20.5z" fill="#f4595f" />
                    </svg>
                    {x.bond}
                  </span>
                </p>
                <div className="hb5-pet-row">
                  <span>おなか</span>
                  <Meter4 n={x.full.v} need={x.full.max} label="おなか" />
                </div>
                <div className="hb5-pet-row">
                  <span>元気</span>
                  <Meter4 n={x.energy.v} need={x.energy.max} label="元気" />
                </div>
                {x.tricks.learned.length ? (
                  <ul className="hb5-tricks" aria-label="覚えた芸">
                    {x.tricks.learned.map((t) => (
                      <li key={t}>{trick(t)}</li>
                    ))}
                  </ul>
                ) : null}
                {x.tricks.next ? (
                  <div className="hb5-pet-row is-wide">
                    <span>{TERMS4.nextTrick}「{trick(x.tricks.next.id)}」</span>
                    <Meter4 n={x.tricks.next.n} need={x.tricks.next.need} label="芸の練習" />
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
