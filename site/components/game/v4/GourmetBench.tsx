"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、美食家の欄。**（#1767。`/me/game-v4` だけが使う）
 *
 * 口が返す `gourmet`（`functions/src/game/v4/gourmet.ts` の `gourmetView`）を並べる。
 *
 * - 飲食店街ごとの席: 空いている席は「店の名前・料理・空きあり」、使った席は「準備中」と戻る時刻だけ（V-C04-3）
 * - 入る: `{type: "gourmet.enter", street, seat, dish}` を1つ送る。スタミナは口が1度だけ使う
 * - 答える: 選んだ番号だけを `{type: "gourmet.answer", i, picked}` で送る。判定は口（V-C05-11）。
 *   正しい項目は、答えて判定が済んだ問いの分だけ口が返すので、答え合わせはそれで描く
 * - 終える: `{type: "gourmet.finish"}`。星と動画素材は口の答え（`got.dined`）で出す
 *
 * **この部品は在庫（`quizStock.ts`）も試作の出題（`quiz.ts`）も読まない。** 正しい項目を端末に配らないため
 * （`functions/selftest/game_v4_gourmet_selftest.mjs` の QZ-9 が見張る）。見た目は試作の台（`Quiz.tsx`）の
 * 型（`v4.css`）を借りる。島の上の飲食店街の作り込みは、あとの段。
 *
 * 1問の時計（K-34）は画面が数え、時間が来たらその時点で選んでいた項目を送る。画面を離れているあいだは
 * 進めない（答えていない問いは、戻ってから出す。V-X08-4）。
 */

import { useEffect, useRef, useState } from "react";
import type { Api4, Body4, Res4, View4 } from "./api4";
import { clock } from "./GatherBench";
import { Stars, V4Defs, V4Icon, useGameClock } from "./ui";
import { Head4 } from "./Help4";
import "./v4.css";
import "./gourmet4.css";

/** 店と料理（`gourmet.ts` の `DishView4`） */
type Dish4 = {
  id: string;
  name: string;
  shop: string;
  city: string;
  date: string;
  v: string;
  photo: string;
  card: boolean;
  rarity: "common" | "uncommon" | "rare";
};

/** 美食家の欄（`gourmet.ts` の `GourmetView4`） */
type Gourmet4 = {
  open: boolean;
  level: number;
  cap: number;
  cost: number;
  canPay: boolean;
  sec: number;
  editMin: number;
  streets: {
    id: string;
    name: string;
    seats: { seat: number; free: boolean; backAt: number | null; dish: Dish4 | null }[];
  }[];
  play: {
    id: string;
    startedAt: number;
    dish: Dish4 & { intro: string; memory: string };
    total: number;
    steps: { i: number; pts: number; picked: number[]; right: number[] }[];
    next: { i: number; kind: "A" | "B"; q: string; hint: string; opts: string[] } | null;
  } | null;
};

/** 食事を終えた結果（`gourmet.ts` の `Dined4`） */
type Dined4 = { dish: string; star: number; pts: number; max: number; xp: number; first: boolean; item: string };

/** いま出ている問い（口は字だけを返す） */
type Ask4 = NonNullable<NonNullable<Gourmet4["play"]>["next"]>;

type Props = {
  v: View4;
  busy: boolean;
  setBusy: (b: boolean) => void;
  api: Api4;
  setView: (v: View4) => void;
};

const KIND_WORD = { A: "料理の問題", B: "配信の問題" } as const;
const RARITY_WORD = { common: "", uncommon: "やや珍しい", rare: "珍しい" } as const;
const WHY: Record<string, string> = {
  seat: "その席は、いま準備中です",
  gone: "その席に出ている店が変わりました。もう一度選んでください",
  stamina: "スタミナが足りません",
  limit: "今日はもう遊べません",
  locked: "美食家がまだ開いていません",
};

const day = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");

export default function GourmetBench({ v, busy, setBusy, api, setView }: Props) {
  const g = (v as View4 & { gourmet?: Gourmet4 }).gourmet;
  const [picked, setPicked] = useState<number[]>([]);
  const [hint, setHint] = useState(false);
  /** 答え合わせを見せている問い（答えた直後） */
  const [review, setReview] = useState<number | null>(null);
  const [done, setDone] = useState<{ r: Dined4; dish: Dish4 & { intro: string; memory: string } } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const pickedRef = useRef<number[]>([]);
  const sending = useRef(false);
  /** 時間が来て送った問い（1問に1度だけ送る） */
  const fired = useRef<number | null>(null);
  /** 答え合わせに描く問い（答えたあとは口が次の問いを返すので、答えた問いの字はここに控える） */
  const reviewQ = useRef<Ask4 | null>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  pickedRef.current = picked;

  const play = g?.play ?? null;
  const next = play?.next ?? null;
  const phase = done ? "done" : !play ? "street" : review !== null ? "review" : next ? "ask" : "finish";
  const limit = (g?.sec ?? 0) * 1000;

  const send = async (body: Body4): Promise<Res4> => {
    setBusy(true);
    try {
      const r = await api.act(body);
      if (r.me) setView(r.me);
      setMsg(r.ok ? null : (WHY[r.why] ?? `断られました（${r.why}）`));
      return r;
    } finally {
      setBusy(false);
    }
  };

  const answer = async () => {
    if (!next || sending.current) return;
    sending.current = true;
    reviewQ.current = next;
    try {
      const r = await send({ type: "gourmet.answer", i: next.i, picked: pickedRef.current });
      if (r.ok) setReview(next.i);
    } finally {
      sending.current = false;
    }
  };

  useGameClock({
    running: phase === "ask" && limit > 0,
    base: 0,
    onFrame: (t) => {
      const bar = barRef.current;
      if (bar) bar.style.transform = `scaleX(${Math.max(0, 1 - t / limit).toFixed(4)})`;
      if (t >= limit && next && fired.current !== next.i) {
        fired.current = next.i;
        void answer();
      }
    },
    onHide: () => {},
  });

  /* 準備中の席が戻る時刻に、読み直す */
  const due = g?.streets.flatMap((s) => s.seats.map((x) => x.backAt ?? Infinity)).reduce((a, b) => Math.min(a, b), Infinity);
  useEffect(() => {
    if (!due || due === Infinity) return;
    const timer = setTimeout(() => {
      void api.me().then((r) => {
        if (r.ok) setView(r.me);
      });
    }, Math.min(30 * 60_000, Math.max(1000, due - Date.now() + 500)));
    return () => clearTimeout(timer);
  }, [api, due, setView]);

  if (!g) return null;

  const enter = async (street: string, seat: number, dish: string) => {
    setDone(null);
    setReview(null);
    setPicked([]);
    setHint(false);
    await send({ type: "gourmet.enter", street, seat, dish });
  };

  const toNext = () => {
    setReview(null);
    setPicked([]);
    setHint(false);
  };

  const finish = async () => {
    if (!play) return;
    const dish = play.dish;
    const r = await send({ type: "gourmet.finish" });
    if (r.ok && r.got?.dined) {
      setReview(null);
      setDone({ r: r.got.dined as Dined4, dish });
    }
  };

  const toggle = (i: number) => setPicked((xs) => (xs.includes(i) ? xs.filter((x) => x !== i) : [...xs, i]));

  const head = (
    <p className="lv4-sub gm4-meta">
      習熟度 Lv{g.level}・星{g.cap}まで・入店 スタミナ {g.cost}・編集 1本 {g.editMin}分
    </p>
  );

  if (!g.open) {
    return (
      <section className="lv4-card gm4" aria-labelledby="gm4-h">
        <Head4 id="gm4-h" help="gourmet">美食家</Head4>
        <p className="lv4-sub">美食家はまだ開いていません。</p>
      </section>
    );
  }

  /* 答え合わせの問い（口が返した、判定の済んだ段。正しい項目の番号は判定のあとにだけ届く） */
  const step = review !== null ? (play?.steps.find((s) => s.i === review) ?? null) : null;
  const rq = step && reviewQ.current?.i === step.i ? reviewQ.current : null;
  const shown = phase === "ask" ? next : null;

  return (
    <section className="lv4-card gm4" aria-labelledby="gm4-h">
      <V4Defs />
      <Head4 id="gm4-h" help="gourmet">美食家</Head4>
      {head}
      {msg ? <p className="lv4-note is-why" role="status">{msg}</p> : null}

      {phase === "street" ? (
        <div className="gm4-streets">
          {!g.canPay ? (
            <p className="lv4-sub">
              スタミナが足りません{v.stamina.nextAt ? `（次の1つは ${clock(v.stamina.nextAt)}）` : ""}
            </p>
          ) : null}
          {g.streets.map((st) => (
            <div key={st.id} className="gm4-street">
              <h3 className="gm4-sh">{st.name}</h3>
              <ul className="gm4-seats">
                {st.seats.map((x) => {
                  const d = x.free ? x.dish : null;
                  return d ? (
                    <li key={x.seat}>
                      <button type="button" className="gm4-seat" disabled={busy || !g.canPay}
                        onClick={() => void enter(st.id, x.seat, d.id)}>
                        <span className="gm4-photo">
                          <img src={d.photo} alt="" loading="lazy" />
                          <span className="gm4-open">空きあり</span>
                        </span>
                        <span className="gm4-dish">
                          <b>{d.name}</b>
                          <span className="gm4-shop">{d.shop}</span>
                          {RARITY_WORD[d.rarity] ? (
                            <span className={`gm4-rare is-${d.rarity}`}>{RARITY_WORD[d.rarity]}</span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  ) : (
                    <li key={x.seat}>
                      <div className="gm4-seat is-wait" aria-label="準備中">
                        <span className="gm4-photo is-blank" aria-hidden="true">
                          <V4Icon name="seat" size={34} />
                        </span>
                        <span className="gm4-dish">
                          <b>準備中</b>
                          <span className="gm4-shop">{x.backAt ? `${clock(x.backAt)} に空きます` : ""}</span>
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ) : null}

      {phase !== "street" ? (
        <div className="gv4-bench gm4-bench">
          <div className={`gv4-game gv4-quiz gm4-game is-${phase}`}>
            <header className="gv4-ghead">
              <span className="gv4-ghead-icon">
                <V4Icon name="seat" size={30} />
              </span>
              <div className="gv4-ghead-main">
                <b>{(done?.dish ?? play?.dish)?.shop}</b>
                <Stars n={g.cap} size={14} label={`星${g.cap}まで`} />
              </div>
              {play && phase !== "done" ? (
                <span className="gv4-count">
                  {Math.min(play.total, (review ?? next?.i ?? play.total - 1) + 1)} / {play.total}
                </span>
              ) : null}
            </header>

            {shown ? (
              <div className="gv4-ask">
                <div className="gv4-ask-top">
                  <span className={`gv4-tag is-${shown.kind}`}>{KIND_WORD[shown.kind]}</span>
                  {limit > 0 ? (
                    <span className="gv4-timer" aria-hidden>
                      <span ref={barRef} />
                    </span>
                  ) : null}
                </div>
                <p className="gv4-q">{shown.q}</p>
                <p className="gv4-q-sub">あてはまるものを、ぜんぶ選ぼう</p>
                {hint ? <p className="gv4-hint">{shown.hint}</p> : null}
                <ul className="gv4-opts">
                  {shown.opts.map((t, i) => {
                    const on = picked.includes(i);
                    return (
                      <li key={i}>
                        <button type="button" className={`gv4-opt ${on ? "is-on" : ""}`} aria-pressed={on}
                          disabled={busy} onClick={() => toggle(i)}>
                          <span className="gv4-opt-box" aria-hidden />
                          <span>{t}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            {phase === "review" && step && rq ? (
              <div className="gv4-ask">
                <div className="gv4-ask-top">
                  <span className={`gv4-tag is-${rq.kind}`}>{KIND_WORD[rq.kind]}</span>
                  <b className={`gv4-pts ${step.pts > 0 ? "is-good" : ""}`}>+{step.pts}</b>
                </div>
                <p className="gv4-q">{rq.q}</p>
                <p className="gv4-hint is-after">{rq.hint}</p>
                <ul className="gv4-opts">
                  {rq.opts.map((t, i) => {
                    const on = step.picked.includes(i);
                    const ok = step.right.includes(i);
                    const mark = ok ? (on ? "is-hit" : "is-missed") : on ? "is-wrong" : "is-off";
                    return (
                      <li key={i}>
                        <button type="button" className={`gv4-opt ${mark}`} aria-pressed={on} disabled>
                          <span className="gv4-opt-box" aria-hidden />
                          <span>{t}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            {phase === "finish" && play ? (
              <div className="gv4-shop">
                <p className="gv4-shop-intro">全部の問題に答えました。</p>
                <p className="gv4-memo">
                  {play.steps.reduce((a, s) => a + s.pts, 0)} 点
                </p>
              </div>
            ) : null}

            {phase === "done" && done ? (
              <div className="gv4-reveal">
                <figure className="gv4-card">
                  <img src={done.dish.photo} alt="" />
                  <span className="gv4-card-badge">
                    <V4Icon name="video" size={20} />
                  </span>
                </figure>
                <b className="gv4-reveal-name">{done.dish.name}の動画素材</b>
                <Stars n={done.r.star} size={26} />
                <p className="gv4-memo">
                  {done.r.pts} / {done.r.max} 点・美食家の経験値 +{done.r.xp}{done.r.first ? "（初めての料理）" : ""}
                </p>
                <p className="gv4-shop-where">
                  {done.dish.city}・{day(done.dish.date)}の配信
                </p>
                <p className="gv4-shop-intro">{done.dish.intro}</p>
                <p className="gv4-memo">{done.dish.memory}</p>
              </div>
            ) : null}

            <div className="gv4-foot">
              {phase === "ask" ? (
                <>
                  {!hint ? (
                    <button type="button" className="gv4-go is-sub" onClick={() => setHint(true)}>
                      <V4Icon name="bulb" /> ヒント
                    </button>
                  ) : null}
                  <button type="button" className="gv4-go is-gold" disabled={busy} onClick={() => void answer()}>
                    こたえる
                  </button>
                </>
              ) : null}
              {phase === "review" ? (
                <button type="button" className="gv4-go is-gold" disabled={busy}
                  onClick={() => (next ? toNext() : void finish())}>
                  {next ? "つぎの問題" : "けっかを見る"}
                </button>
              ) : null}
              {phase === "finish" ? (
                <button type="button" className="gv4-go is-gold" disabled={busy} onClick={() => void finish()}>
                  けっかを見る
                </button>
              ) : null}
              {phase === "done" ? (
                <button type="button" className="gv4-go" onClick={() => setDone(null)}>
                  通りに戻る
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
