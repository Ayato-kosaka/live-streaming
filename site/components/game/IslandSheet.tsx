"use client";

/**
 * **建設クエスト**（もとの「島のみんな」。decisions2 1-2・3章）。あやとが配信の街歩きで見た建物を、
 * 島で遊ぶみんなで建てる。一覧は**たたんだカードの並び**（レビュー第1周。スマホで1画面に3〜4棟）:
 * 左に建物の絵、右に名前と全体の進みの帯、その下に条件を「絵と数」の小さな札で1行。押すと開き、
 * 幅いっぱいの見出し絵と、とどける行が出る。補足の字は、開いた行の中の足りないものだけ（日本語の手引き P5）。
 * 出すのは**島に置かれた建物だけ**（`isPlaced`。見た日の順に3日ごと。決定の記録 0054・4-4）。
 *
 * - 条件は、料理ごとの皿数と、冒険（小鳥のおつかい）の長さごとの回数（`Plot.needs`）。
 *   進みは口が建てるのと同じ数え（`questProgress`）のまま出す。冒険は、長い冒険で短い条件も埋まる（3-2。割り当ては
 *   `questProgress` の中）
 * - **料理は「とどける」**（3-1）。自分の持ち物から、条件ごとの「とどける」で送る。届けた料理は持ち物からなくなる
 *   （それを、とどける前の字で言う）。送る数は決まった刻み（`QUEST.maxDeliver` まで）から選ぶ
 * - **建つ前は、配信のリンク・国・日付を出さない**（1-2）。建ったカードだけが「思い出」になる:
 *   見た日と1行（`Plot.memory`）・この日の配信を見る・記事を読む
 * - 一覧の上に、かまどの次の口までの帯を1行（どの料理でも、島ぜんぶの皿数。G-36）
 * - 人の数・名前・順位は出さない
 *
 * 遊ぶ層からは `island`・`close`・`leave` だけでも開ける（とどけるボタンは出さない）。
 * ログインしている人には `Play` をまるごと渡すと、とどけるボタンが出る。ログインしていない人には `me: null`。
 */

import { useEffect, useRef, useState } from "react";
import { PLOTS, QUEST, STOVES, deliverRoom, dishKey, isPlaced, progressOf, questProgress, type IslandState, type Plot, type QuestNeed } from "@/content/game";
import { hasPlotArt, plotArt, plotBeforeSrc, stoveArt, UI_ART } from "./art";
import { Panel } from "./Help";
import { Bar, Go, Pic, type Play } from "./ui";
import { HELP, NAMES, TIER_MARK, dateWord, dishImg, dishName, tierName } from "./words";

/**
 * 建設クエストが受け取るもの。ログインしている人には `Play` をまるごと（とどけるボタンが出る）。
 * ログインしていない人は `me: null`（「ログインすると、料理をとどけられます」の1行が出る）
 */
type Quest = Pick<Play, "island" | "close" | "leave"> & { me?: Play["me"] | null } & Partial<Pick<Play, "act" | "busy" | "say" | "seen">>;

/** とどける数の刻み（市場の個数と同じ考え。自由な数を打たせない） */
const DELIVER_LOTS = [1, 3, 5, 10];

/** 長い冒険で短い条件も埋まる（3-2）。その条件を進められる、ほかの長さ */
const ALSO: Record<string, string[]> = { s: ["m", "l"], m: ["l"], l: [] };

/**
 * 建設クエストの数え（`QuestTally`）。WP-E の型が変わっても読めるよう、島の答えから要るものを全部渡す
 * （変数に入れてから渡すので、型に無い欄があっても通る）
 */
function tallyOf(island: IslandState | null) {
  const t = {
    cooks: island?.cooks ?? {},
    errands: island?.errands ?? {},
    delivered: island?.delivered,
    base: island?.base,
    people: island?.people,
  };
  return t;
}

/** 条件ごとの進み（`goal` で止める）と、全体の割合 */
function progressOf2(pl: Plot, island: IslandState | null) {
  const rows = questProgress(pl, tallyOf(island)).map((r) => ({ now: Math.min(r.now, r.goal), goal: r.goal }));
  const have = rows.reduce((n, r) => n + r.now, 0);
  const need = rows.reduce((n, r) => n + r.goal, 0);
  return { rows, have, need, pct: need ? Math.floor((have / need) * 100) : 100 };
}

/** かまどの次の口までの帯（一覧の上の1行） */
function StoveStrip({ island }: { island: IslandState | null }) {
  if (!island) return null;
  const cooks = island.cooks ?? {};
  const next = STOVES.find((s) => s.goal && !island.open[s.id] && progressOf(s, cooks) < s.goal.count);
  if (!next || !next.goal) {
    return (
      <div className="gp-strip is-all">
        <Pic src={stoveArt(STOVES[STOVES.length - 1].id, true).src} size={40} />
        <p>かまどは、ぜんぶ使えるようになりました</p>
      </div>
    );
  }
  const have = progressOf(next, cooks);
  const left = Math.max(0, next.goal.count - have);
  return (
    <div className="gp-strip">
      <Pic src={stoveArt(next.id, false).src} size={40} />
      <div className="gp-strip-main">
        <p>
          みんなで あと<b>{left.toLocaleString("ja-JP")}</b>皿作ると、かまど「{next.name}」が使えるようになります
        </p>
        <Bar have={have} need={next.goal.count} />
      </div>
    </div>
  );
}

/**
 * 建つ前の絵: 建った絵をセピアの淡い影にし、足場を重ねた1枚（`tools/sprites/plotbefore.mjs`）。形で何が建つか読める。
 * 建った絵がまだ無い予定地は足場の絵。`hero` は開いたカードの幅いっぱいの見出し絵
 */
function PlanArt({ id, hero }: { id: string; hero?: boolean }) {
  return (
    <span className={hero ? "gp-quest-hero" : "gp-quest-art is-plan"} aria-hidden>
      <img className={hasPlotArt(id) ? "gp-before" : "gp-scaffold"} src={plotBeforeSrc(id)} alt="" draggable={false} loading="lazy" />
    </span>
  );
}

/** たたんだカードの、条件1つの札（絵と「いま/目標」だけ） */
function NeedChip({ n, now, goal }: { n: QuestNeed; now: number; goal: number }) {
  const done = now >= goal;
  const label = `${n.kind === "dish" ? dishName(n.slug) : tierName(n.tier)} ${now}/${goal}${n.kind === "dish" ? "皿" : "回"}`;
  return (
    <span className={done ? "gp-nchip is-done" : "gp-nchip"} aria-label={label} title={label}>
      {n.kind === "dish" ? (
        <img src={dishImg(n.slug)} alt="" width={26} height={26} draggable={false} loading="lazy" />
      ) : (
        <span className="gp-nchip-bird">
          <img src={UI_ART.birdFly} alt="" width={26} height={26} draggable={false} />
          <i>{TIER_MARK[n.tier]}</i>
        </span>
      )}
      <span className="gp-nchip-n" aria-hidden>
        <b>{now.toLocaleString("ja-JP")}</b>/{goal.toLocaleString("ja-JP")}
      </span>
    </span>
  );
}

/** 条件1つの行（料理: とどける / 冒険: 進みだけ） */
function NeedRow({
  p,
  pl,
  n,
  now,
  goal,
  sent,
}: {
  p: Quest;
  pl: Plot;
  n: QuestNeed;
  now: number;
  goal: number;
  /** とどけた皿数を、島の答えが読み直されるまで足しておく */
  sent: (k: number) => void;
}) {
  const [pick, setPick] = useState<number | null>(null);
  const done = now >= goal;
  const unit = n.kind === "dish" ? "皿" : "回";

  if (n.kind === "errand") {
    const also = ALSO[n.tier]?.map(tierName).filter(Boolean) ?? [];
    return (
      <li className={done ? "gp-need is-done" : "gp-need"}>
        <span className="gp-need-pic">
          <img src={UI_ART.birdFly} alt="" width={40} height={40} draggable={false} />
          <i className="gp-tier">{TIER_MARK[n.tier]}</i>
        </span>
        <div className="gp-need-main">
          <b className="gp-need-name">{tierName(n.tier)}</b>
          <Bar have={now} need={goal} />
          <span className="gp-need-count">
            <b>{now.toLocaleString("ja-JP")}</b>/{goal.toLocaleString("ja-JP")}
            {unit}
          </span>
          {!done && also.length > 0 && <span className="gp-need-sub">{also.join("・")}でも進みます</span>}
        </div>
        {done && <Done />}
      </li>
    );
  }

  const have = p.me?.bag[dishKey(n.slug)] ?? 0;
  const room = Math.max(0, Math.min(deliverRoom(pl, n.slug, tallyOf(p.island)), goal - now));
  const most = Math.min(have, room, QUEST.maxDeliver);
  const lots = [...new Set([...DELIVER_LOTS.filter((l) => l <= most), most])].filter((l) => l > 0).sort((a, b) => a - b);
  const canGive = !!p.me && !!p.act && !done;
  const learned = !!p.me?.recipes.includes(n.slug);

  return (
    <li className={done ? "gp-need is-done" : pick !== null ? "gp-need is-open" : "gp-need"}>
      <Pic src={dishImg(n.slug)} size={40} />
      <div className="gp-need-main">
        <b className="gp-need-name">{dishName(n.slug)}</b>
        <Bar have={now} need={goal} />
        <span className="gp-need-count">
          <b>{now.toLocaleString("ja-JP")}</b>/{goal.toLocaleString("ja-JP")}
          {unit}
        </span>
        {canGive && !done && (
          <span className={have > 0 ? "gp-need-sub is-have" : "gp-need-sub"}>
            {have > 0 ? `持っている数 ${have}` : learned ? "持っていません。かまどで作れます" : "持っていません。市場で買えます"}
          </span>
        )}
      </div>
      {done ? (
        <Done />
      ) : (
        canGive && (
          <Go tone="sub" small disabled={p.busy || most <= 0} onClick={() => setPick((v) => (v === null ? most : null))}>
            {pick === null ? "とどける" : "やめる"}
          </Go>
        )
      )}
      {canGive && pick !== null && most > 0 && (
        <div className="gp-give">
          <p className="gp-give-note">とどけた料理は、持ち物からなくなります。</p>
          <div className="g-chips" role="group" aria-label="とどける数">
            {lots.map((l) => (
              <button key={l} className={pick === l ? "g-chip is-on" : "g-chip"} onClick={() => setPick(l)} aria-pressed={pick === l}>
                {l}皿
              </button>
            ))}
          </div>
          <Go
            tone="gold"
            disabled={p.busy}
            onClick={async () => {
              const k = pick;
              const res = await p.act!({ type: "deliver", plot: pl.id, slug: n.slug, n: k });
              if (!res.ok) return;
              const got = res.got?.delivered ?? k;
              setPick(null);
              sent(got);
              p.seen?.("gave");
              const filled = now + got >= goal;
              p.say?.(filled ? `${dishName(n.slug)}がそろったよ` : `${dishName(n.slug)}を${got}皿とどけたよ`);
            }}
          >
            <span className="g-go-stack">
              <span>{pick}皿とどける</span>
            </span>
          </Go>
        </div>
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

/** 工事中のカード。たたんだ姿（絵・名前・全体の帯・条件の札）を押すと、見出し絵ととどける行が開く */
function PlanCard({ p, pl, focus }: { p: Quest; pl: Plot; focus: boolean }) {
  /* とどけた皿数（条件の並び → 皿）。島の答えが新しくなったら、そちらに入っているので捨てる */
  const [sent, setSent] = useState<Record<number, number>>({});
  const [open, setOpen] = useState(focus);
  useEffect(() => setSent({}), [p.island]);
  useEffect(() => {
    if (focus) setOpen(true);
  }, [focus]);
  const base = progressOf2(pl, p.island);
  const rows = base.rows.map((r, i) => ({ now: Math.min(r.goal, r.now + (sent[i] ?? 0)), goal: r.goal }));
  const have = rows.reduce((a, r) => a + r.now, 0);
  const pr = { rows, pct: base.need ? Math.floor((have / base.need) * 100) : 100 };
  const cls = ["gp-quest", "is-fold", open ? "is-open" : "", focus ? "is-focus" : ""].filter(Boolean).join(" ");
  return (
    <li data-plot={pl.id} className={cls}>
      <button className="gp-quest-fold" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open && <PlanArt id={pl.id} hero />}
        <span className="gp-quest-top">
          {!open && <PlanArt id={pl.id} />}
          <span className="gp-quest-head">
            <b className="gp-quest-name">{pl.name}</b>
            <span className="gp-meter">
              <span
                className="gp-meter-bar"
                role="progressbar"
                aria-label={`工事の進み ${pr.pct}%`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pr.pct}
              >
                <i style={{ width: `${pr.pct}%` }} />
              </span>
              <b className="gp-meter-pct">{p.island ? `${pr.pct}%` : "…"}</b>
            </span>
            {!open && (
              <span className="gp-nchips">
                {pl.needs.map((n, i) => (
                  <NeedChip key={`${n.kind}-${i}`} n={n} now={pr.rows[i]?.now ?? 0} goal={pr.rows[i]?.goal ?? n.count} />
                ))}
              </span>
            )}
          </span>
          <i className="gp-fold-mark" aria-hidden />
        </span>
      </button>
      {open && (
        <ul className="gp-needs">
          {pl.needs.map((n, i) => (
            <NeedRow
              key={`${n.kind}-${i}`}
              p={p}
              pl={pl}
              n={n}
              now={pr.rows[i]?.now ?? 0}
              goal={pr.rows[i]?.goal ?? n.count}
              sent={(k) => setSent((v) => ({ ...v, [i]: (v[i] ?? 0) + k }))}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

/** 思い出の1行の頭に付ける日付（1行がすでに日付で始まっていれば付けない） */
const hasDate = (s: string) => /^\d{4}年/.test(s);

/** 建った建物の「思い出」（この日の配信を見る・記事を読む）。一覧のカードと、島の上で押したときのパネルで同じもの */
function Memory({ pl, leave, big }: { pl: Plot; leave: (href: string) => void; big?: boolean }) {
  return (
    <div className={big ? "gp-memory is-big" : "gp-memory"}>
      <span className="gp-postcard" aria-hidden>
        <img src={plotArt(pl.id, true).src} alt="" draggable={false} loading="lazy" />
      </span>
      <div className="gp-memory-main">
        {!big && (
          <span className="gp-memory-head">
            <span className="gp-badge is-built">完成</span>
            <b className="gp-quest-name">{pl.name}</b>
          </span>
        )}
        {!hasDate(pl.memory) && (
          <time className="gp-date" dateTime={pl.seen.date}>
            {dateWord(pl.seen.date)}
          </time>
        )}
        <p className="gp-memory-line">{pl.memory}</p>
        <span className="gp-links">
          <a className="g-link" href={`https://www.youtube.com/watch?v=${pl.seen.videoId}${pl.seen.t ? `&t=${pl.seen.t}s` : ""}`} target="_blank" rel="noopener noreferrer">
            この日の配信を見る
          </a>
          {pl.article && (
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
          )}
        </span>
      </div>
    </div>
  );
}

export default function QuestSheet({ p, focus }: { p: Quest; focus?: string }) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focus) return;
    list.current?.querySelector(`[data-plot="${focus}"]`)?.scrollIntoView({ block: "center" });
  }, [focus]);
  const built = (pl: Plot) => !!p.island?.open[pl.id];
  /*
   * 島に置かれた建物だけ（見た日の順に3日ごと。4-4）。建った絵がまだ無い予定地は、建てられる順で後ろに回す
   * （島にも出していない）
   */
  const plans = PLOTS.filter((pl) => !built(pl) && isPlaced(p.island, pl.id)).sort((a, b) => Number(hasPlotArt(b.id)) - Number(hasPlotArt(a.id)));
  const done = PLOTS.filter(built).sort((a, b) => (p.island?.open[b.id] ?? 0) - (p.island?.open[a.id] ?? 0));
  return (
    <Panel title={NAMES.quest} help={HELP.quest} onClose={p.close} wide className="gp-quests">
      <div ref={list}>
        <StoveStrip island={p.island} />
        <h3 className="gp-h3">
          工事中の建物<span className="gp-h3-n">{plans.length}</span>
        </h3>
        {p.me === null && plans.length > 0 && <p className="g-note">ログインすると、料理をとどけられます。</p>}
        {plans.length ? (
          <ul className="gp-cards">
            {plans.map((pl) => (
              <PlanCard key={pl.id} p={p} pl={pl} focus={focus === pl.id} />
            ))}
          </ul>
        ) : (
          <p className="g-note">
            {p.island?.first ? "次の建物の工事は、もうすぐ始まります。" : "島で料理かおつかいを受け取ると、最初の建物の工事が始まります。"}
          </p>
        )}
        {done.length > 0 && (
          <>
            <h3 className="gp-h3">
              完成した建物<span className="gp-h3-n">{done.length}</span>
            </h3>
            <ul className="gp-cards">
              {done.map((pl) => (
                <li key={pl.id} data-plot={pl.id} className={focus === pl.id ? "gp-quest is-built is-focus" : "gp-quest is-built"}>
                  <Memory pl={pl} leave={p.leave} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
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
