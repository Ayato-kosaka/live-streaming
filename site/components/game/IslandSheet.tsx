"use client";

/**
 * **建物図鑑**（もとの「建設クエスト」の一覧。オーナーの指摘 2026-12-09「建設は図鑑（料理図鑑と同じ並び）にして、
 * クエスト状況見れると良い」）。あやとが配信の街歩きで見た建物を、**料理図鑑と同じ枠・同じ格子・同じ札**で並べる。
 *
 * - 1枚ごとに建物の絵・名前・状態。状態は3つ:
 *   - **工事まえ**（まだ島に置かれていない）: 建った絵の影絵（`<id>-before`）。押すと「工事はまだ」の1行だけ
 *   - **工事中**（島に置かれ、建設クエストが進んでいる）: 影絵の上に、進んだぶんだけ下から色が付く。工事の札と進みの帯
 *   - **完成**: 色つきの絵
 * - 押すと、その建物の**島クエスト**（中身ごとの進み）か、建ったあとは**思い出**（見た日・1行・この日の配信・記事）
 * - 中身は、料理の皿数・おつかいの長さごとの回数・作物の個数（`Plot.needs`。G-117〜G-119）。進みは口が建てるのと同じ数え
 *   （`questProgress`。置かれてからの数）。**とどける操作は無い**: 島のみんなが作って受け取るだけで進む（第2版。決定の記録 0068）
 * - **建つ前は、配信のリンク・国・日付を出さない**（decisions2 1-2）。思い出は完成した建物だけ
 * - 図鑑の上に、かまどの次の口までの帯を1行（島クエストの進み。G-120）
 * - 人の数・名前・順位は出さない
 *
 * 遊ぶ層からは `island`・`close`・`leave` だけでも開ける。ログインしている人には `Play` をまるごと渡すと、
 * 持っていない料理の手に入れ方へ「つれていって」が出る。ログインしていない人には `me: null`。
 * 島の上の「工事中」の札から開いたときは `focus` にその建物が入り、その建物の建設クエストから開く。
 */

import { useEffect, useRef, useState } from "react";
import { PLOTS, STOVES, dishKey, nextFacility, plotOrder, questProgress, questTotal, type IslandState, type Plot, type QuestNeed } from "@/content/game";
import { cropArt, hasGameArt, hasPlotArt, plotArt, plotBeforeSrc, stoveArt } from "./art";
import RideArt from "./Ride";
import { Panel } from "./Help";
import { Bar, Go, Pic, type Play } from "./ui";
import { HELP, NAMES, TIER_MARK, dateWord, dishImg, dishName, haveWord, materialName, tierName } from "./words";

/**
 * 島クエストが受け取るもの。ログインしている人には `Play` をまるごと（手に入れ方へ「つれていって」が出る）。
 * ログインしていない人は `me: null`
 */
type Quest = Pick<Play, "island" | "close" | "leave"> & { me?: Play["me"] | null } & Partial<Pick<Play, "act" | "busy" | "say" | "step" | "board" | "guideTo">>;

/**
 * 持っていない料理の手に入れ方を、いまの状態から1つ決める（第5周レビュー bugs 6）。
 * レシピを覚えている → かまどで作る。覚えていない → レシピ屋でおぼえる（字は本筋の道）。
 * 前は覚えていなければ必ず「市場で買えます」と出たが、市場に料理が並ぶのはほかの人が出品したときだけだった
 */
function sourceOf(p: Quest, slug: string, learned: boolean): { word: string; spot: string } {
  /* 本筋の道（レシピ屋でおぼえて、かまどで作る）を先に言う（レビュー r5 words・決定 4-3・5-3）。市場は、覚えていない料理が
     いま市場に出ているときだけ連れていく先にする（字は本筋のまま。1行に収める） */
  if (learned) return { word: "かまどで作れます", spot: "kitchen" };
  const listed = (p.board?.board[dishKey(slug)] ?? []).some((r) => r.qty > 0);
  return { word: "レシピ屋でおぼえると作れます", spot: listed ? "market" : "recipe" };
}

/** 島の答えが無いときの数え（島クエストの進みは 0） */
const EMPTY: IslandState = { island: "", cooks: {}, errands: {}, harvests: {}, open: {}, base: {}, people: {}, first: null, at: 0 };

/** 中身ごとの進み（`goal` で止める）と、全体の割合 */
function progressOf2(pl: Plot, island: IslandState | null) {
  const rows = questProgress(pl, island ?? EMPTY).map((r) => ({ now: Math.min(r.now, r.goal), goal: r.goal }));
  const have = rows.reduce((n, r) => n + r.now, 0);
  const need = rows.reduce((n, r) => n + r.goal, 0);
  return { rows, have, need, pct: need ? Math.floor((have / need) * 100) : 100 };
}

/** かまどの次の口までの帯（一覧の上の1行） */
function StoveStrip({ island }: { island: IslandState | null }) {
  if (!island) return null;
  const next = nextFacility("stove", island.open);
  if (!next) {
    return (
      <div className="gp-strip is-all">
        <Pic src={stoveArt(STOVES[STOVES.length - 1].id, true).src} size={40} />
        <div className="gp-strip-main">
          <span className="gp-strip-tag">{NAMES.kitchen}</span>
          <p>かまどは、ぜんぶ使えるようになりました</p>
        </div>
      </div>
    );
  }
  /* 島クエスト（G-120）の進みを1本の帯に。中身の見せかたは画面の組み直しで決める */
  const { have, need } = questTotal(next, island);
  const left = Math.max(0, need - have);
  return (
    <div className="gp-strip">
      <Pic src={stoveArt(next.id, false).src} size={40} />
      <div className="gp-strip-main">
        {/* 建物図鑑の頭で読むと「建物を建てるには○皿作る」に読める。どの施設の話かを札で言う（§33.5。レビュー r5 words） */}
        <span className="gp-strip-tag">{NAMES.kitchen}</span>
        <p>
          みんなで あと<b>{left.toLocaleString("ja-JP")}</b> 集めると、かまど「{next.name}」が使えるようになります
        </p>
        <Bar have={have} need={need} />
      </div>
    </div>
  );
}

/** 中身1つの行（料理・おつかい・作物。進みだけ。持っていない料理は手に入れる場所へ連れていく） */
function NeedRow({ p, n, now, goal }: { p: Quest; n: QuestNeed; now: number; goal: number }) {
  const done = now >= goal;
  const count = (unit: string) => (
    <span className="gp-need-count">
      <b>{now.toLocaleString("ja-JP")}</b>/{goal.toLocaleString("ja-JP")}
      {unit}
    </span>
  );

  if (n.kind === "errand") {
    const name = n.tier ? tierName(n.tier) : NAMES.errand;
    return (
      <li className={done ? "gp-need is-done" : "gp-need"}>
        <span className="gp-need-pic">
          {/* おつかいの板と同じ乗り物の絵（同じ冒険を板ごとに違う絵で出さない）。小・中・大の丸は残す */}
          <RideArt tier={n.tier ?? "s"} w={44} />
          {n.tier && <i className="gp-tier">{TIER_MARK[n.tier]}</i>}
        </span>
        <div className="gp-need-main">
          <b className="gp-need-name">{name}</b>
          {count("回")}
          <Bar have={now} need={goal} />
        </div>
        {done && <Done />}
      </li>
    );
  }

  if (n.kind === "crop") {
    return (
      <li className={done ? "gp-need is-done" : "gp-need"}>
        {n.crop ? <Pic src={cropArt(n.crop)} size={40} /> : <span className="gp-need-pic" />}
        <div className="gp-need-main">
          <b className="gp-need-name">{n.crop ? materialName(n.crop) : "畑の作物"}</b>
          {count("こ")}
          <Bar have={now} need={goal} />
        </div>
        {done && <Done />}
      </li>
    );
  }

  /* 料理（どの料理でもよい中身は、名前を「料理」に） */
  const slug = n.slug;
  const have = slug ? (p.me?.bag[dishKey(slug)] ?? 0) : 0;
  const learned = !!slug && !!p.me?.recipes.includes(slug);
  const src = slug ? sourceOf(p, slug, learned) : { word: "かまどで作れます", spot: "kitchen" };
  /* 持っていなければ、手に入れる場所へ連れていく */
  const lead = !!p.me && !done && have <= 0 && !!p.guideTo;
  return (
    <li className={done ? "gp-need is-done" : "gp-need"}>
      {slug ? <Pic src={dishImg(slug)} size={40} /> : <span className="gp-need-pic" />}
      <div className="gp-need-main">
        <b className="gp-need-name">{slug ? dishName(slug) : "料理"}</b>
        {count("皿")}
        <Bar have={now} need={goal} />
        {!!p.me && !done && <span className="gp-need-sub">{have > 0 ? haveWord(have, true) : src.word}</span>}
      </div>
      {done ? (
        <Done />
      ) : (
        lead && (
          <Go tone="sub" small onClick={() => p.guideTo!(src.spot)}>
            つれていって
          </Go>
        )
      )}
    </li>
  );
}

/** そろった印（押せないので厚みを付けない） */
function Done() {
  return (
    <span className="gp-done" aria-label="そろった">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
        <path d="M5 12.5 10 17.5 19.5 7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** 建物の状態（図鑑の札） */
type Stage = "yet" | "plan" | "built";
const STAGE_WORD: Record<Stage, string> = { yet: "工事まえ", plan: "工事中", built: "完成" };
/** 図鑑の札の class（料理図鑑と同じ: 作った＝is-made・まだ作っていない＝is-have・まだ見つけていない＝is-yet） */
const STAGE_CLASS: Record<Stage, string> = { built: "is-made", plan: "is-have", yet: "is-yet" };

/**
 * 図鑑と、建設クエストの頭で同じ絵。工事まえは影絵だけ、工事中は影絵の上に、進んだぶんだけ下から建った絵の色が出る。
 * 影絵（`<id>:before`）がまだ焼けていない建物は、建った絵の形をその場で切り抜いた影（`.gp-sil`）で代える。
 * 建った絵が届いたのに影絵が焼かれていないとき、足場の絵が混ざって絵が欠けて見えないように
 */
function PlotArt({ id, stage, pct, big }: { id: string; stage: Stage; pct: number; big?: boolean }) {
  const art = hasPlotArt(id);
  const before = plotBeforeSrc(id);
  const baked = hasGameArt(`${id}:before`);
  const built = art ? plotArt(id, true).src : "";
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
              src={plotArt(id, true).src}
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

/** 建設クエスト（工事中の建物を押したところ）。条件ごとの進みと、料理の「とどける」 */
function PlanQuest({ p, pl }: { p: Quest; pl: Plot }) {
  const base = progressOf2(pl, p.island);
  const rows = base.rows;
  const have = rows.reduce((a, r) => a + r.now, 0);
  const pct = base.need ? Math.floor((have / base.need) * 100) : 100;
  return (
    <div className="gp-bp-detail" data-plot={pl.id}>
      <div className="gp-quest-top">
        <PlotArt id={pl.id} stage="plan" pct={pct} big />
        <div className="gp-quest-head">
          <span className="gp-badge is-plan">工事中</span>
          <b className="gp-quest-name">{pl.name}</b>
          <Meter pct={pct} ready={!!p.island} />
        </div>
      </div>
      <h3 className="gp-h3">建設クエスト</h3>
      {/* 数が自分の数か島ぜんぶの数かを言う（レビュー r5 words） */}
      <p className="g-note">島のみんなで集めています</p>
      <ul className="gp-needs">
        {pl.needs.map((n, i) => (
          <NeedRow
            key={`${n.kind}-${i}`}
            p={p}
            n={n}
            now={rows[i]?.now ?? 0}
            goal={rows[i]?.goal ?? n.count}
          />
        ))}
      </ul>
    </div>
  );
}

/** 工事まえの建物を押したところ。**名前と影絵だけ**（配信・国・日付は建ってから） */
function YetNote({ pl }: { pl: Plot }) {
  return (
    <div className="gp-bp-detail" data-plot={pl.id}>
      <div className="gp-quest-top">
        <PlotArt id={pl.id} stage="yet" pct={0} big />
        <div className="gp-quest-head">
          <span className="gp-badge is-yet">工事まえ</span>
          <b className="gp-quest-name">{pl.name}</b>
        </div>
      </div>
      {/* いつ始まるかは約束しない（置く速さは島の人数と待ちで変わる。決定 5-4・§33.2。レビュー r5 words） */}
      <p className="g-note gp-bp-yet">工事が始まるのを待っています。</p>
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
          <img src={plotArt(pl.id, true).src} alt="" draggable={false} loading="lazy" />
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
        <img src={plotArt(pl.id, true).src} alt="" draggable={false} loading="lazy" />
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
    /* 置かれた時を持たない見本と、まだ島の答えが無いときは、絵の在る建物を工事中として見せる */
    if (!island || !island.base) return "plan";
    return island.base[pl.id] ? "plan" : "yet";
  };
  /* 並びは島に置かれる順（見た日の順。`plotOrder`）。図鑑の番号の順と同じ */
  const order = plotOrder();
  const built = order.filter((pl) => stageOf(pl) === "built").length;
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
        {st === "yet" && <YetNote pl={cur} />}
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
      <StoveStrip island={island} />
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
                <span className="g-state">{STAGE_WORD[st]}</span>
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
 * 建設クエストの「思い出」と同じもの（見た日と1行・この日の配信を見る・記事を読む）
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
