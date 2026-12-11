"use client";

/**
 * **建築観察**（名所の図鑑。G-139・G-141）。あやとが配信の街歩きで見た建物を、料理図鑑と同じ枠・同じ格子・同じ札で並べる。
 *
 * - 1枚ごとに建物の絵・名前・状態。状態は3つ:
 *   - **工事まえ**（まだ島に置かれていない）: 建った絵の影絵（`<id>-before`）。押すと名前と難度と、何が済めば始まるか。
 *     札は「工事まえ」と書かない（何を待っているのか分からない。あやと 2026-12-09）。置かれる順（見た日の順）の先頭は
 *     「次に着工」、そのあとは「順番待ち」。工事中が上限（`QUEST.maxBuilding`）のときの先頭は「工事中の建物が1軒完成すると始まる」（G-151）
 *   - **工事中**（島に置かれ、共同クエストが進んでいる）: 影絵の上に、進んだぶんだけ下から色が付く。工事の札と進みの帯
 *   - **完成**: 色つきの絵
 * - 並びは、建った時刻の新しい順に先頭、まだのものはそのあとに見た日の順（G-141）。分母はいつも出す
 * - 押すと、その建物の**共同クエスト**（難度の★と、中身ごとの進み。G-117〜G-119）か、建ったあとは**思い出**
 *   （見た日・1行・この日の配信・記事）。とどける操作は無い: 島のみんなが作って受け取るだけで進む（決定の記録 0068）
 * - かまど・畑・鶏の島クエストは、それぞれの趣味のメニューが持つ（ここには出さない。オーナーの指摘 #1660）
 * - **建つ前は、配信のリンク・国・日付を出さない**（decisions2 1-2）。人の数・名前・順位は出さない
 *
 * ログインしていない人にも開く（`island`・`close`・`leave` だけ）。島の上の「工事中」の札から開いたときは
 * `focus` にその建物が入り、その建物の共同クエストから開く。
 */

import { useEffect, useRef, useState } from "react";
import { PLOTS, QUEST, buildingPlots, isPlaced, plotOrder, questProgress, type IslandState, type Plot } from "@/content/game";
import { hasGameArt, hasPlotArt, plotArt, plotBeforeSrc, smallSrc } from "./art";
import { EMPTY_ISLAND, NeedKinds, NeedList } from "./quest";
import { Panel } from "./Help";
import { Stars, type Play } from "./ui";
import { HELP, NAMES, dateWord } from "./words";

/** 建築観察が受け取るもの。ログインしていない人は `me` が無い */
type Quest = Pick<Play, "island" | "close" | "leave"> & { me?: Play["me"] | null };

/** 中身ごとの進み（`goal` で止める）と、全体の割合 */
function progressOf2(pl: Plot, island: IslandState | null) {
  const rows = questProgress(pl, island ?? EMPTY_ISLAND).map((r) => ({ now: Math.min(r.now, r.goal), goal: r.goal }));
  const have = rows.reduce((n, r) => n + r.now, 0);
  const need = rows.reduce((n, r) => n + r.goal, 0);
  return { rows, have, need, pct: need ? Math.floor((have / need) * 100) : 100 };
}

/** 建物の状態（図鑑の札） */
type Stage = "yet" | "plan" | "built";
const STAGE_WORD: Record<Stage, string> = { yet: "順番待ち", plan: "工事中", built: "完成" };
/** 工事まえの札。置かれる順（見た日の順）の先頭だけ「次に着工」、そのあとは「順番待ち」（G-151） */
const yetWord = (pos: number) => (pos === 0 ? "次に着工" : STAGE_WORD.yet);
/** 図鑑の札の class（料理図鑑と同じ: 作った＝is-made・まだ作っていない＝is-have・まだ見つけていない＝is-yet） */
const STAGE_CLASS: Record<Stage, string> = { built: "is-made", plan: "is-have", yet: "is-yet" };

/**
 * 図鑑と、建設クエストの頭で同じ絵。工事まえは影絵だけ、工事中は影絵の上に、進んだぶんだけ下から建った絵の色が出る。
 * 影絵（`<id>:before`）がまだ焼けていない建物は、建った絵の形をその場で切り抜いた影（`.gp-sil`）で代える。
 * 建った絵が届いたのに影絵が焼かれていないとき、足場の絵が混ざって絵が欠けて見えないように
 */
function PlotArt({ id, stage, pct, big }: { id: string; stage: Stage; pct: number; big?: boolean }) {
  const art = hasPlotArt(id);
  /* 枠は幅 112px まで。建物の絵は小さい写しで足りる（元の絵は1枚 400〜900KB。一覧の 25 枚で 10MB を超える） */
  const before = smallSrc(plotBeforeSrc(id));
  const baked = hasGameArt(`${id}:before`);
  const built = art ? smallSrc(plotArt(id, true).src) : "";
  /* 建った絵も影絵も無い建物の「工事まえ」は、足場の絵を出さない（工事が始まったように見える）。影だけと「？」 */
  const ghost = !art && !baked;
  return (
    <span className={`gp-bp-art is-${stage}${big ? " is-big" : ""}`} aria-hidden>
      {stage === "built" && art ? (
        <img className="gp-bp-built" src={built} alt="" draggable={false} loading="lazy" />
      ) : ghost && stage === "yet" ? (
        <>
          <img className="gp-scaffold is-ghost" src={before} alt="" draggable={false} loading="lazy" />
          <i className="gp-bp-q">？</i>
        </>
      ) : (
        <>
          {art && !baked ? (
            <span className="gp-before gp-sil">
              <i style={{ WebkitMaskImage: `url("${built}")`, maskImage: `url("${built}")` }} />
            </span>
          ) : (
            <img className={art ? "gp-before" : "gp-scaffold"} src={before} alt="" draggable={false} loading="lazy" />
          )}
          {stage === "plan" && art && pct > 0 && (
            <img
              className="gp-bp-rise"
              src={built}
              alt=""
              draggable={false}
              loading="lazy"
              style={{ clipPath: `inset(${100 - Math.min(100, pct)}% 0 0 0)` }}
            />
          )}
        </>
      )}
    </span>
  );
}

/** 進みの帯（工事中の札と、建設クエストの頭） */
function Meter({ pct, ready }: { pct: number; ready: boolean }) {
  return (
    <span className="gp-meter">
      <span
        className="gp-meter-bar"
        role="progressbar"
        aria-label={`工事の進み ${pct}%`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <i style={{ width: `${pct}%` }} />
      </span>
      <b className="gp-meter-pct">{ready ? `${pct}%` : "…"}</b>
    </span>
  );
}

/** 共同クエスト（工事中の建物を押したところ）。難度の★と、中身ごとの進み（島のみんなの数） */
function PlanQuest({ p, pl }: { p: Quest; pl: Plot }) {
  const { pct } = progressOf2(pl, p.island);
  return (
    <div className="gp-bp-detail" data-plot={pl.id}>
      <div className="gp-quest-top">
        <PlotArt id={pl.id} stage="plan" pct={pct} big />
        <div className="gp-quest-head">
          <span className="gp-badge is-plan">工事中</span>
          <b className="gp-quest-name">{pl.name}</b>
          <Stars n={pl.stars} />
          <Meter pct={pct} ready={!!p.island} />
        </div>
      </div>
      <h3 className="gp-h3">共同クエスト</h3>
      {/* 数が自分の数か島ぜんぶの数かを言う（レビュー r5 words） */}
      <p className="g-note">島のみんなで集めています</p>
      <NeedList x={pl} island={p.island} />
    </div>
  );
}

/**
 * 工事まえの建物を押したところ。**名前と影絵と、何が済めば始まるか**（配信・国・日付は建ってから）。
 * `pos` は置かれる順の何番目か（0 が次）。`full` は工事中が上限まで埋まっているか（G-151）
 */
function YetNote({ pl, pos, full, now, island, open }: { pl: Plot; pos: number; full: boolean; now: Plot[]; island: IslandState | null; open: (id: string) => void }) {
  /* 日付は約束しない（置く速さは島の人数と待ちで変わる。決定 5-4・§33.2）。何が済めば始まるかだけを言う */
  const when =
    pos > 0
      ? `前に${pos}軒が待っています。順番が来ると工事が始まります。`
      : full
        ? "いま工事中の建物が1軒完成すると、次に工事が始まります。"
        : "もうすぐ工事が始まります。";
  return (
    <div className="gp-bp-detail" data-plot={pl.id}>
      <div className="gp-quest-top">
        <PlotArt id={pl.id} stage="yet" pct={0} big />
        <div className="gp-quest-head">
          <span className="gp-badge is-yet">{yetWord(pos)}</span>
          <b className="gp-quest-name">{pl.name}</b>
          <Stars n={pl.stars} />
        </div>
      </div>
      <p className="g-note gp-bp-yet">{when}</p>
      {/* どうすれば建つか（記録 #372・G-154）: 工事が始まったら集めるものと、いま工事中の建物（押すとその共同クエスト） */}
      <h3 className="gp-h3">共同クエスト</h3>
      <p className="g-note">工事が始まったら、島のみんなで集めます</p>
      <NeedKinds x={pl} />
      {now.length > 0 && (
        <>
          <h3 className="gp-h3">いま工事中</h3>
          <ul className="g-book gp-book gp-bp gp-bp-now">
            {now.map((x) => {
              const pct = progressOf2(x, island).pct;
              return (
                <li key={x.id} className={`g-page gp-bp-page ${STAGE_CLASS.plan}`}>
                  <button type="button" className="gp-bp-btn" data-plot={x.id} onClick={() => open(x.id)}>
                    <PlotArt id={x.id} stage="plan" pct={pct} />
                    <b className="g-name">{x.name}</b>
                    <Meter pct={pct} ready={!!island} />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/** 思い出の1行の頭に付ける日付（1行がすでに日付で始まっていれば付けない） */
const hasDate = (s: string) => /^\d{4}年/.test(s);

/** 建った建物の「思い出」（この日の配信を見る・記事を読む）。一覧のカードと、島の上で押したときのパネルで同じもの */
function Memory({ pl, leave, big }: { pl: Plot; leave: (href: string) => void; big?: boolean }) {
  const watch = `https://www.youtube.com/watch?v=${pl.seen.videoId}${pl.seen.t ? `&t=${pl.seen.t}s` : ""}`;
  const article = pl.article ? (
    <a
      className="g-link"
      href={pl.article}
      onClick={(e) => {
        e.preventDefault();
        leave(pl.article);
      }}
    >
      記事を読む
    </a>
  ) : null;
  if (big) {
    /*
     * 島の上で押したときの板。建物の絵を横幅いっぱいに、その下に配信の一コマを白い縁の写真で1枚、
     * 日付と1行は写真の下の札に（正方形の枠に小さな絵・薄緑の楕円・下線のリンク2つで、事務的な結果表示に見えた。
     * オーナーの「建ってから見ると思い出を振り返れる」・レビュー r6 design）。写真を押すと、その日の配信が開く
     */
    return (
      <div className="gp-memory is-big">
        <span className="gp-memory-art" aria-hidden>
          <img src={smallSrc(plotArt(pl.id, true).src)} alt="" draggable={false} loading="lazy" />
        </span>
        <a className="gp-polaroid" href={watch} target="_blank" rel="noopener noreferrer">
          <img src={`https://i.ytimg.com/vi/${pl.seen.videoId}/mqdefault.jpg`} alt="この日の配信" width={320} height={180} loading="lazy" decoding="async" draggable={false} />
          <span className="gp-polaroid-cap">
            {!hasDate(pl.memory) && (
              <time className="gp-date" dateTime={pl.seen.date}>
                {dateWord(pl.seen.date)}
              </time>
            )}
            <span className="gp-memory-line">{pl.memory}</span>
          </span>
        </a>
        <span className="gp-memory-go">
          <a className="g-go is-main" href={watch} target="_blank" rel="noopener noreferrer">
            この日の配信を見る
          </a>
          {article}
        </span>
      </div>
    );
  }
  return (
    <div className="gp-memory">
      <span className="gp-postcard" aria-hidden>
        <img src={smallSrc(plotArt(pl.id, true).src)} alt="" draggable={false} loading="lazy" />
      </span>
      <div className="gp-memory-main">
        <span className="gp-memory-head">
          <span className="gp-badge is-built">完成</span>
          <b className="gp-quest-name">{pl.name}</b>
        </span>
        {!hasDate(pl.memory) && (
          <time className="gp-date" dateTime={pl.seen.date}>
            {dateWord(pl.seen.date)}
          </time>
        )}
        <p className="gp-memory-line">{pl.memory}</p>
        <span className="gp-links">
          <a className="g-link" href={watch} target="_blank" rel="noopener noreferrer">
            この日の配信を見る
          </a>
          {article}
        </span>
      </div>
    </div>
  );
}

export default function QuestSheet({ p, focus }: { p: Quest; focus?: string }) {
  /** いま開いている建物（無ければ図鑑の格子）。島の「工事中」の札から来たときは、その建物から */
  const [sel, setSel] = useState<string | null>(focus && PLOTS.some((x) => x.id === focus) ? focus : null);
  const grid = useRef<HTMLUListElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  /** 格子へ戻ったら、開いていた札に焦点を戻す */
  const from = useRef<string | null>(null);
  useEffect(() => {
    if (sel) {
      /* 格子を下まで送ってから押しても、建物の頭から読めるように */
      back.current?.closest(".g-sheet-body")?.scrollTo({ top: 0 });
      back.current?.focus({ preventScroll: true });
      return;
    }
    const id = from.current;
    from.current = null;
    const el = id ? grid.current?.querySelector<HTMLButtonElement>(`[data-plot="${id}"]`) : null;
    if (el) {
      el.scrollIntoView({ block: "nearest" });
      el.focus({ preventScroll: true });
    }
  }, [sel]);

  const island = p.island;
  const stageOf = (pl: Plot): Stage => {
    if (island?.open[pl.id]) return "built";
    if (!hasPlotArt(pl.id)) return "yet";
    /* 島の上の姿と同じ見かたで分ける（置かれた時を持たない見本と、まだ島の答えが無いときは、見た日の順の頭から上限の軒数だけ
       工事中。描き手と同じ `isPlaced`）。前は全部を工事中と言い、島の上の工事まえの区画を押すと「工事中」が開いた（記録 #372） */
    return isPlaced(island ?? { open: {} }, pl.id) ? "plan" : "yet";
  };
  /* 並びは、建った時刻の新しい順に先頭、まだのものはそのあとに島に置かれる順（見た日の順。`plotOrder`。G-141） */
  const seen = plotOrder();
  const order = [
    ...seen.filter((pl) => stageOf(pl) === "built").sort((a, b) => (island?.open[b.id] ?? 0) - (island?.open[a.id] ?? 0)),
    ...seen.filter((pl) => stageOf(pl) !== "built"),
  ];
  const built = order.filter((pl) => stageOf(pl) === "built").length;
  /* 工事まえの建物の、置かれる順の何番目か（並びは見た日の順のまま。0 が次に着工）と、工事中が上限まで埋まっているか */
  const queue = order.filter((pl) => stageOf(pl) === "yet").map((pl) => pl.id);
  const posOf = (pl: Plot) => Math.max(0, queue.indexOf(pl.id));
  const full = order.filter((pl) => stageOf(pl) === "plan").length >= QUEST.maxBuilding || (!!island?.base && buildingPlots(island).length >= QUEST.maxBuilding);
  const cur = sel ? PLOTS.find((x) => x.id === sel) : undefined;

  if (cur) {
    const st = stageOf(cur);
    return (
      <Panel title={NAMES.quest} help={HELP.quest} onClose={p.close} wide className="gp-quests">
        <button
          type="button"
          ref={back}
          className="gp-bp-back"
          onClick={() => {
            from.current = cur.id;
            setSel(null);
          }}
        >
          <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden>
            <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          図鑑にもどる
        </button>
        {st === "plan" && <PlanQuest p={p} pl={cur} />}
        {st === "yet" && (
          <YetNote
            pl={cur}
            pos={posOf(cur)}
            full={full}
            now={order.filter((pl) => stageOf(pl) === "plan")}
            island={island}
            open={(id) => setSel(id)}
          />
        )}
        {st === "built" && (
          <div className="gp-bp-detail" data-plot={cur.id}>
            <span className="gp-memory-head gp-bp-built-head">
              <span className="gp-badge is-built">完成</span>
              <b className="gp-quest-name">{cur.name}</b>
            </span>
            <Memory pl={cur} leave={p.leave} big />
          </div>
        )}
      </Panel>
    );
  }

  return (
    <Panel title={NAMES.quest} help={HELP.quest} onClose={p.close} wide className="gp-quests">
      <p className="g-sub g-book-count gp-bp-count">
        完成した建物 {built} / {order.length}
      </p>
      <ul className="g-book gp-book gp-bp" ref={grid}>
        {order.map((pl) => {
          const st = stageOf(pl);
          const pct = st === "plan" ? progressOf2(pl, island).pct : 0;
          return (
            <li key={pl.id} className={`g-page gp-bp-page ${STAGE_CLASS[st]}`}>
              <button type="button" className="gp-bp-btn" data-plot={pl.id} onClick={() => setSel(pl.id)}>
                <PlotArt id={pl.id} stage={st} pct={pct} />
                <b className="g-name">{pl.name}</b>
                <span className="g-state">{st === "yet" ? yetWord(posOf(pl)) : STAGE_WORD[st]}</span>
                {st === "plan" && <Meter pct={pct} ready={!!island} />}
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/**
 * **建った建物のパネル。** 島の上の建物を押すと、そこまで歩いて開く（G-37）。
 * 建築観察の「思い出」と同じもの（見た日と1行・この日の配信を見る・記事を読む）
 */
export function LandmarkSheet({ id, close, leave }: { id: string; close: () => void; leave: (href: string) => void }) {
  const pl = PLOTS.find((x) => x.id === id);
  if (!pl) return null;
  return (
    <Panel title={pl.name} onClose={close}>
      <Memory pl={pl} leave={leave} big />
    </Panel>
  );
}
