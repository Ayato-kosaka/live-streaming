"use client";

/**
 * **飲食店の画面（美食家の施設）。**（VU-60・VU-61。仕組みは `docs/island-game-v4.md` 12章 V-C04・V-C05）
 *
 * 施設の画面の型（`facility4.tsx` の `PlaceScreen4`。乗り場・台所と同じ）。上に料理通りのイラスト、その下に
 * **店の席と料理の写真**。空いている席は「空きあり」、使った席は「準備中」と空く時刻（V-C04-3）。席を写真で選び、
 * 画面の下の一番の操作「この店に入る」を押す（強調は1つ。VU-7）。断りは知らせで1行返す（`ui/notice.tsx`）。
 *
 * - 席の上に「あなたの料理」（レシピ屋で買って受け取った料理と、章が渡した料理）。料理ごとに、どの通りで食べられるかと、いま空いて
 *   いるか・空く時刻。押すとその席を選ぶ（席は通りごとの抽選なので、席だけ並べると、買った料理がどこにあるのかが分からない。
 *   利用者の付箋 2026-12-22）。買ってまだ受け取っていない料理は、その上に「準備中」の行で出す
 * - 通りの見出しに空いている店の数。持っている料理の無い通りは「準備中」と言わない（待っても空かない）。次にすることを出す
 * - 入ると、**料理の写真を主役に**したクイズ（V-C05-1）。料理の写真が施設のイラストの場所に替わり、その下に問いと
 *   選択肢。1問の時計は写真の下の帯
 *   （K-34。画面が見えているあいだだけ進む。V-X08-4）。時間が来たら、その時点で選んでいた項目を送る
 * - 判定と星はサーバー（V-C05-11）。画面は選んだ番号だけを送り、答え合わせは口が返した判定の済んだ段で描く
 * - 終えたら、動画素材のカード（写真・ビデオの印・星・どの配信の店か・思い出の1行。V-C04-8）
 * - 見出しの字に習熟度・経験値・スタミナの数を出さない（VU-61）。経験値と手に入れた素材は、島の画面の知らせ
 *   （`ui/notice.tsx`。`boardApi` が口の答えから出す）で返す
 * - 確かめ台（`GourmetBench.tsx`）・在庫（`quizStock.ts`）・試作の出題（`quiz.ts`）は読まない（正しい項目を端末に
 *   配らない。`functions/selftest/game_v4_gourmet_selftest.mjs` の QZ-9）
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { now4 } from "../../clock4";
import { EATS4, placeOf } from "../../district";
import { useGameClock } from "../../ui";
import type { Body4, Res4 } from "../../api4";
import { mediaPic4 } from "../../pics";
import { brName4 } from "../../ui/ItemCell4";
import { PickMark4 } from "../../ui/Target4";
import { askedFirst4, pickOf4 } from "../../quest4";
import { Meter4, Stars4 } from "../../ui/state";
import { eateryArt4, placeArt4 } from "../table4";
import { boughtOf } from "../../story/bought";
import { writeFollow } from "../../story/follow";
import { Bought4, PlaceScreen4, whyPlace4, type PlaceProps4 } from "./facility4";
import { Badge4, Mark4 } from "./Marks4";
import { clock4, eateryOf, type Ask4, type Dined4, type Dish4, type OwnDish4 } from "./fields4";
import "./eatery4.css";

/** 断りの理由（飲食店だけのもの。ほかは施設の型の `whyPlace4`） */
const WHY: Record<string, string> = {
  seat: "その席は、いま準備中です。",
  gone: "その席のお店が替わりました。もう一度選んでね。",
};
const whyOf = (why: string) => WHY[why] ?? whyPlace4(why, "gourmet.answer");

const KIND_WORD = { A: "料理の問題", B: "配信の問題" } as const;
const RARITY_WORD = { common: null, uncommon: "やや珍しい", rare: "珍しい" } as const;
/** 星の数の一言（終えたときのカード） */
const STAR_WORD = ["", "食べてきた！", "おいしかった！", "いい食べっぷり！", "通の食べかた！", "最高の一皿！"];

/** `2026-09-03` → 2026年9月3日 */
const dayOf = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");

/** 飲食店街（district の `street`）の店の絵。無ければ料理通りの絵 */
function eateryArt(street: string | null): string | null {
  const d = street ? EATS4.find((e) => e.street === street)?.district : null;
  return d ? eateryArt4(d) : placeArt4("diner");
}

type Pick = { street: string; seat: number; dish: string };

export default function Eatery4({ view, street, busy, send: post, api, notice, onBack, onRoute }: PlaceProps4 & { street: string | null }) {
  const g = eateryOf(view);
  const [pick, setPick] = useState<Pick | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [hint, setHint] = useState(false);
  /** 答え合わせを見せている問い（答えた直後） */
  const [review, setReview] = useState<number | null>(null);
  const [done, setDone] = useState<{ r: Dined4; dish: Dish4 & { intro: string; memory: string } } | null>(null);
  const pickedRef = useRef<number[]>([]);
  pickedRef.current = picked;
  const sending = useRef(false);
  /** 時間が来て送った問い（1問に1度だけ） */
  const fired = useRef<number | null>(null);
  /** 答え合わせに描く問い（答えたあとは口が次の問いを返すので、答えた問いの字を控える） */
  const reviewQ = useRef<Ask4 | null>(null);
  const barRef = useRef<HTMLSpanElement>(null);

  const play = g?.play ?? null;
  const next = play?.next ?? null;
  const phase = done ? "done" : !play ? "street" : review !== null ? "review" : next ? "ask" : "finish";
  const limit = (g?.sec ?? 0) * 1000;

  /* 送って、断られたら知らせで1行（施設の型の `useAct4` と同じ。飲食店だけの断りを足す） */
  const send = async (body: Body4): Promise<Res4> => {
    const r = await post(body);
    if (!r.ok) notice({ text: whyOf(r.why) });
    return r;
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

  /* 準備中の席が空く時刻に、読み直す */
  const due = g?.streets.flatMap((s) => s.seats.map((x) => x.backAt ?? Infinity)).reduce((a, b) => Math.min(a, b), Infinity);
  useEffect(() => {
    if (!due || due === Infinity) return;
    const timer = window.setTimeout(() => void api.me(), Math.min(30 * 60_000, Math.max(1000, due - now4() + 500)));
    return () => window.clearTimeout(timer);
  }, [api, due]);

  /* 並べる通り（店の前から入ったら、その通りを先に。ほかの通りもその下に並べる: レシピ屋で買って受け取った料理は、その料理の
     街の通りにだけ出るので、入った通りだけを出すと「受け取った料理がどこにも無い」に見えた。2026-12-21・記録 #402） */
  const streets = useMemo(() => {
    const all = g?.streets ?? [];
    if (!street) return all;
    return [...all.filter((s) => s.id === street), ...all.filter((s) => s.id !== street)];
  }, [g, street]);
  /* 選んでいる席（無い・もう空いていなければ、いまの手順か依頼の料理の席、まだ食べていない料理の席、それも無ければ最初の空き。店の前から入ったときは、その通りの中で） */
  const fresh = new Set((g?.dishes ?? []).filter((d) => !d.eaten).map((d) => d.id));
  const free = streets.flatMap((st) => st.seats.filter((x) => x.free && x.dish).map((x) => ({ street: st.id, seat: x.seat, dish: x.dish!.id })));
  const chosen = (pick && free.find((f) => f.street === pick.street && f.seat === pick.seat && f.dish === pick.dish)) ?? askedFirst4(view, "dine", free, (f) => `o:${f.dish}`) ?? free.find((f) => (!street || f.street === street) && fresh.has(f.dish)) ?? free[0] ?? null;

  const title = placeOf("diner")?.name ?? "料理通り";
  /** 準備中の席に出す店の絵（入った通りの店） */
  const art = eateryArt(street ?? streets[0]?.id ?? null);
  const head = (body: ReactNode, main?: ReactNode) => (
    <PlaceScreen4 top={`${phase}:${phase === "ask" ? next?.i : review}`} place="diner" title={title} help="gourmet" onBack={onBack} main={main}>
      {body}
    </PlaceScreen4>
  );

  if (!g) return null;
  if (!g.open) return head(<p className="pl4-empty">美食家を始めると、料理通りのお店に入れるよ。</p>);

  const enter = async () => {
    if (!chosen) return;
    setDone(null);
    setReview(null);
    setPicked([]);
    setHint(false);
    fired.current = null;
    await send({ type: "gourmet.enter", street: chosen.street, seat: chosen.seat, dish: chosen.dish });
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

  /* ---------------------------------------------------------------- 通り（席と料理の写真） */
  if (phase === "street") {
    const dishes = g.dishes ?? null;
    const stamina = !g.canPay ? `スタミナが足りません${view.stamina.nextAt ? `（次の1つは ${clock4(view.stamina.nextAt)}）` : ""}` : null;
    const soon = streets.flatMap((st) => st.seats.flatMap((x) => (x.backAt ? [x.backAt] : []))).reduce((a, b) => Math.min(a, b), Infinity);
    const none = soon === Infinity ? "いま食べられる料理が、まだありません。" : `どの店も準備中です。${clock4(soon)}に空きます。`;
    const sel = chosen ? streets.find((s) => s.id === chosen.street) : null;
    const selDish = sel?.seats.find((x) => x.seat === chosen?.seat)?.dish ?? null;
    const line: ReactNode = stamina ?? (!chosen ? none : selDish && sel ? (
      <>
        <span className="kc4-nowrap">{selDish.name}</span> <small className="kc4-nowrap ea4-at">{sel.name}</small>
      </>
    ) : null);
    /* 買って、まだ受け取っていない料理（レシピ屋の「準備中」と同じ行。ここで食べられると思って来た人に、次にすることを返す） */
    const waiting = boughtOf(view.story, "dish", now4()).flatMap((b) => {
      const d = view.shelf?.gourmetBought?.find((x) => x.id === b.id);
      return d ? [{ ...b, art: mediaPic4(d.photo), name: d.name, hint: d.street ? `受け取ると、${d.street}で食べられるよ` : null }] : [];
    });
    const word = (d: OwnDish4) => (d.seat !== null ? "空きあり" : d.backAt ? `${clock4(d.backAt)}に空く` : "いまは出ていない");
    const toSeat = (d: OwnDish4) => {
      if (d.seat !== null) setPick({ street: d.street, seat: d.seat, dish: d.id });
      document.getElementById(`ea4-${d.street}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
    };
    return head(
      <>
        <Bought4
          rows={waiting}
          label="買った料理（準備中）"
          onStory={(story) => {
            writeFollow(story);
            onBack();
          }}
        />
        {dishes?.length ? (
          <section className="ea4-mine" aria-label="あなたの料理">
            <h3 className="pl4-h">あなたの料理</h3>
            <ul>
              {dishes.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    className={d.seat !== null ? "ea4-own is-open" : "ea4-own"}
                    data-dish={d.id}
                    aria-pressed={chosen?.dish === d.id && chosen.street === d.street}
                    onClick={() => toSeat(d)}
                  >
                    <img src={mediaPic4(d.photo) ?? d.photo} alt="" width={56} height={56} loading="lazy" draggable={false} />
                    <span>
                      <b>{brName4(d.name)}</b>
                      <small>{d.streetName}</small>
                      <em>
                        {word(d)}
                        {d.eaten ? null : <i>はじめて</i>}
                      </em>
                    </span>
                    <PickMark4 p={pickOf4(view, "dine", `o:${d.id}`)} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {streets.map((st) => {
          const open = st.seats.filter((x) => x.free && x.dish).length;
          /* 持っている料理がこの通りに無い（前の口は `dishes` を返さないので、そのときは席の様子だけで決める） */
          const empty = dishes ? !dishes.some((d) => d.street === st.id) : false;
          const sold = (view.shelf?.gourmet ?? []).some((x) => x.street === st.name);
          return (
            <section key={st.id} id={`ea4-${st.id}`} className="ea4-street" aria-label={st.name}>
              <h3 className="pl4-h">
                {st.name}
                {empty ? null : <small className={open ? "ea4-n is-open" : "ea4-n"}>{open ? `空き ${open}` : "準備中"}</small>}
              </h3>
              {empty ? (
                <div className="ea4-none">
                  <p>
                    {sold
                      ? "この通りで食べられる料理は、まだ持っていないよ。レシピ屋で買えるよ"
                      : "この通りで食べられる料理は、まだ持っていないよ。美食家のレベルが上がると、レシピ屋に並ぶよ"}
                  </p>
                  {sold && onRoute ? (
                    <button type="button" className="u4-btn is-sub" onClick={() => onRoute({ place: "recipe" })}>
                      レシピ屋への道を出す
                    </button>
                  ) : null}
                </div>
              ) : (
                <ul className="ea4-seats">
                  {st.seats.map((x) => {
                    const d = x.free ? x.dish : null;
                    if (!d) {
                      return (
                        <li key={x.seat}>
                          <div className="ea4-seat is-wait">
                            <span className="ea4-photo">
                              {art ? <img src={art} alt="" draggable={false} /> : null}
                              <span className="ea4-sign">準備中</span>
                            </span>
                            <span className="ea4-name">
                              <b>{x.backAt ? `${clock4(x.backAt)}に空きます` : "準備中"}</b>
                            </span>
                          </div>
                        </li>
                      );
                    }
                    const on = !!chosen && chosen.street === st.id && chosen.seat === x.seat;
                    const rare = RARITY_WORD[d.rarity];
                    return (
                      <li key={x.seat}>
                        <button type="button" className="ea4-seat" aria-pressed={on} onClick={() => setPick({ street: st.id, seat: x.seat, dish: d.id })}>
                          <span className="ea4-photo">
                            <img src={d.photo} alt="" loading="lazy" draggable={false} />
                            <span className="ea4-open">空きあり</span>
                            {rare ? <span className={`ea4-rare is-${d.rarity}`}>{rare}</span> : null}
                          </span>
                          <span className="ea4-name">
                            <b>{brName4(d.name)}</b>
                            <small>{d.shop}</small>
                          </span>
                          <PickMark4 p={pickOf4(view, "dine", `o:${d.id}`)} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </>,
      <>
        {line ? <p className="pl4-foot-line">{line}</p> : null}
        {chosen ? (
          <button type="button" className="u4-btn" disabled={busy || !g.canPay} onClick={() => void enter()}>
            この店に入る
          </button>
        ) : null}
      </>,
    );
  }

  /* ---------------------------------------------------------------- 食べた（動画素材のカード） */
  if (phase === "done" && done) {
    const d = done.dish;
    return head(
      <>
        <div className="ea4-done">
          <figure className="ea4-card">
            <img src={d.photo} alt="" draggable={false} />
            <Badge4 k="video" size={15} />
          </figure>
          {done.r.first ? <span className="ea4-first">はじめての料理</span> : null}
          <h3 className="ea4-done-name">{d.name}の動画素材</h3>
          <Stars4 n={done.r.star} size={30} inline />
          <p className="ea4-word">{STAR_WORD[done.r.star] ?? ""}</p>
          <p className="ea4-src">
            <span>
              {d.shop}・{d.city}
            </span>
            <span>{dayOf(d.date)}の配信</span>
          </p>
          {d.intro ? <p className="ea4-intro">{d.intro}</p> : null}
          {d.memory ? <p className="ea4-memory">{d.memory}</p> : null}
        </div>
      </>,
      <button type="button" className="u4-btn" onClick={() => setDone(null)}>
        通りにもどる
      </button>,
    );
  }

  /* ---------------------------------------------------------------- クイズ（料理の写真が主役） */
  if (!play) return null;
  const step = review !== null ? (play.steps.find((s) => s.i === review) ?? null) : null;
  const rq = step && reviewQ.current?.i === step.i ? reviewQ.current : null;
  const q = phase === "ask" ? next : phase === "review" ? rq : null;
  const answered = play.steps.length;
  const word = step ? (step.right.every((i) => step.picked.includes(i)) && step.picked.every((i) => step.right.includes(i)) ? "ぜんぶ正解！" : step.pts > 0 ? "おしい！" : "ざんねん…") : null;

  return head(
    <div className="ea4-play">
      <figure className="ea4-hero">
        <img src={play.dish.photo} alt={play.dish.name} draggable={false} />
        <figcaption>
          <b>{play.dish.name}</b>
          <small>{play.dish.shop}</small>
        </figcaption>
        {phase === "ask" && limit > 0 ? (
          <span className="ea4-timer" aria-hidden="true">
            <span ref={barRef} />
          </span>
        ) : null}
      </figure>
      <Meter4 n={answered} need={play.total} label="答えた問題" />
      {q ? (
        <section className={`ea4-q${phase === "review" ? " is-review" : ""}`} aria-live="polite">
          <div className="ea4-q-top">
            <span className={`ea4-tag is-${q.kind}`}>{KIND_WORD[q.kind]}</span>
            {word ? <b className={step && step.pts > 0 ? "ea4-word-q is-good" : "ea4-word-q"}>{word}</b> : null}
            {phase === "ask" && !hint ? (
              <button type="button" className="u4-btn is-sub ea4-hint-b" onClick={() => setHint(true)}>
                <Mark4 k="bulb" size={18} />
                ヒント
              </button>
            ) : null}
          </div>
          <p className="ea4-qt">{q.q}</p>
          {phase === "ask" ? <p className="ea4-qs">あてはまるものを、ぜんぶ選ぼう</p> : null}
          {(phase === "ask" && hint) || phase === "review" ? (
            <p className="ea4-hint">
              <Mark4 k="bulb" size={18} />
              <span>{q.hint}</span>
            </p>
          ) : null}
          <ul className="ea4-opts">
            {q.opts.map((t, i) => {
              if (phase === "ask") {
                const on = picked.includes(i);
                return (
                  <li key={i}>
                    <button type="button" className="ea4-opt" aria-pressed={on} disabled={busy} onClick={() => toggle(i)}>
                      <span className="ea4-box" aria-hidden="true" />
                      <span>{t}</span>
                    </button>
                  </li>
                );
              }
              const on = !!step?.picked.includes(i);
              const ok = !!step?.right.includes(i);
              const mark = ok ? (on ? "is-hit" : "is-missed") : on ? "is-wrong" : "is-off";
              return (
                <li key={i}>
                  <div className={`ea4-opt ${mark}`} aria-label={`${t}（${ok ? (on ? "正解" : "これも正解") : on ? "ちがう" : ""}）`}>
                    <span className="ea4-box" aria-hidden="true" />
                    <span>{t}</span>
                    {mark === "is-missed" ? <small>これも正解</small> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : phase === "finish" ? (
        <p className="pl4-empty">ぜんぶの問題に答えたよ。</p>
      ) : null}
    </div>,
    phase === "ask" ? (
      <button type="button" className="u4-btn" disabled={busy} onClick={() => void answer()}>
        こたえる
      </button>
    ) : phase === "review" ? (
      <button type="button" className="u4-btn" disabled={busy} onClick={() => (next ? toNext() : void finish())}>
        {next ? "つぎの問題" : "けっかを見る"}
      </button>
    ) : phase === "finish" ? (
      <button type="button" className="u4-btn" disabled={busy} onClick={() => void finish()}>
        けっかを見る
      </button>
    ) : null,
  );
}
