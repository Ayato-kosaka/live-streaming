"use client";

/**
 * **名所写真家の塔の画面。**（VU-60・VU-61。仕組みは `docs/island-game-v4.md` 13章 V-C06・V-C07）
 *
 * 施設の画面の型（`facility4.tsx` の `PlaceScreen4`。乗り場・台所と同じ）。上に塔のイラスト、その下に塔からの景色。
 * 画面の下の一番の操作は「のぞく」（強調は1つ。VU-7）。断りは知らせで1行返す（`ui/notice.tsx`）。
 *
 * - のぞく（`photo.start`）→ 景色が塔のイラストの場所に替わって大きくなり、手ぶれする枠が動く。シャッター（または景色）を押した時刻だけを
 *   送る（`photo.shoot`）。枠の動きは口が返した通り道（`photoCam.ts` の `camAt`。サーバーと同じ式）。判定と星は口
 * - 3回撮ったら終える（`photo.finish`）。**撮れた名所の写真を大きく**（カードと、カメラの印・星・どの配信で
 *   見たか・思い出の1行。V-C06-11）。3回とも外れなら、名所は明かさない（V-C06-4）
 * - 撮っているあいだ、名所の名前と正体を見せない。景色の影は大きさだけの共通の形（V-C06-2）
 * - 機会が無いときは「天候が悪くて見えない」（V-C07-3）、名所が建っていなければ「遠くに何も見えない」。
 *   建っていても撮れる名所が0（布を外していない）なら同じ景色で「のぞく」を押せなくし、布の所へ行く1行を出す（V-F01-1）。
 *   機会の数はカメラの絵の点き方で見せ、字の数にしない
 * - 見出しに習熟度・経験値・スタミナの数を出さない（VU-61）。経験値と写真素材は島の画面の知らせで返す
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { now4 } from "../../clock4";
import { placeOf } from "../../district";
import { useGameClock } from "../../ui";
import { camAt } from "../../photoCam";
import type { Body4, Res4 } from "../../api4";
import { nameOfKey4 } from "../../name4";
import { shortName4 } from "../../say4";
import { Stars4 } from "../../ui/state";
import { Cost4, PlaceScreen4, Soon4, soonMain4, Tired4, whyPlace4, type PlaceProps4 } from "./facility4";
import { Badge4, Mark4 } from "./Marks4";
import { useSteady4 } from "./steady4";
import { clock4, towerOf, type Shot4 } from "./fields4";
import "./tower4.css";

/** 塔だけの断り（ほかは施設の型の `whyPlace4`） */
const WHY: Record<string, string> = {
  "no-landmark": "まだ、遠くに何も見えません。",
  "no-chance": "天候が悪くて、いまはよく見えません。",
};
const whyOf = (why: string) => WHY[why] ?? whyPlace4(why, "photo.shoot");

/** 1回撮ったときの一言 */
const SHOT_WORD = (star: number | null) => (star === null ? "ぶれた…" : star >= 5 ? "ぴったり！" : star >= 3 ? "いい感じ！" : "とれた");
/** 撮れた星の一言 */
const STAR_WORD = ["", "まずまずの一枚", "いい写真！", "きれいに撮れた！", "見事な一枚！", "最高の一枚！"];
const dayOf = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");

/** 景色の影（撮っている名所によらない共通の形。大きさだけが手がかり。V-C06-2） */
function Shape({ size, x, y, w }: { size: number; x: number; y: number; w: number }) {
  const width = `${w * (0.5 + 0.17 * Math.min(3, Math.max(1, size))) * 100}%`;
  return (
    <svg className="tw4-shape" viewBox="0 0 120 100" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width }} aria-hidden="true">
      {size >= 3 ? (
        <path d="M6 100V46h12V34h10v12h10V22l8-10 8 10v24h28V22l8-10 8 10v24h10V34h10v12h12v54z" />
      ) : size === 2 ? (
        <path d="M22 100V52h14V40c0-14 10-24 24-24s24 10 24 24v12h14v48zM56 16V4h8v12z" />
      ) : (
        <path d="M24 100V56L60 26l36 30v44z" />
      )}
    </svg>
  );
}

/** 塔からの景色に立つもの（島の絵の部品をそのまま使う。[絵, 左, 足元, 高さ]。奥から手前の順） */
const STAND4: readonly (readonly [string, number, number, number])[] = [
  ["/game/prop/tree-birch-snow.webp", 28, 262, 54],
  ["/game/xs/house/home-old-3.webp", 316, 268, 58],
  ["/game/xs/house/home-old-1.webp", 58, 278, 60],
  ["/game/prop/tree-fir-snow.webp", 276, 270, 46],
  ["/game/prop/tree-fir-snow.webp", 366, 288, 74],
  ["/game/prop/tree-fir-snow.webp", 112, 284, 44],
  ["/game/prop/tree-fir-snow.webp", -8, 296, 84],
];

/**
 * 塔からの景色。空・雪の山・向こう岸・海・手前の雪の丘。遠くは空の色に溶かし、手前には島の家と木の絵を立てる
 * （単色の図形だけの景色は、島の絵と並べて見劣りした）。名所の影は向こう岸に立つ（影の足元は `Shape` がもやに溶かす）
 */
function Land() {
  return (
    <svg className="tw4-land" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="tw4-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6db9f2" />
          <stop offset="0.38" stopColor="#b4dcf8" />
          <stop offset="0.66" stopColor="#fdf0dc" />
        </linearGradient>
        <radialGradient id="tw4-sun">
          <stop offset="0" stopColor="#fffdf0" />
          <stop offset="0.26" stopColor="#fff6cf" />
          <stop offset="0.32" stopColor="#fff2c0" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff2c0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tw4-cloud" cx="0.5" cy="0.35" r="0.6">
          <stop offset="0.35" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="tw4-peak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fb0d2" />
          <stop offset="1" stopColor="#d5e3ef" />
        </linearGradient>
        <linearGradient id="tw4-shore" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eaf3fa" />
          <stop offset="1" stopColor="#b9d3e6" />
        </linearGradient>
        <linearGradient id="tw4-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd3ee" />
          <stop offset="1" stopColor="#2f93cf" />
        </linearGradient>
        <linearGradient id="tw4-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9dcf0" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#tw4-sky)" />
      <circle cx="316" cy="62" r="84" fill="url(#tw4-sun)" />
      <g fill="url(#tw4-cloud)">
        <ellipse cx="92" cy="58" rx="46" ry="15" />
        <ellipse cx="116" cy="49" rx="30" ry="17" />
        <ellipse cx="232" cy="92" rx="38" ry="11" />
        <ellipse cx="252" cy="86" rx="22" ry="12" />
        <ellipse cx="372" cy="104" rx="40" ry="12" />
      </g>
      {/* 雪の山（日なたと日かげの2面） */}
      <g strokeLinejoin="round" strokeWidth="5">
        <path d="M-20 200 58 120l34 34 62-66 58 62 42-36 44 42 46-34 80 78z" fill="url(#tw4-peak)" stroke="url(#tw4-peak)" />
        <path d="M58 120 40 140l12-4 6 8 9-7 11 7zM154 88l-27 29 13-5 9 10 12-12 10 8 12-1zM254 114l-15 13 10-2 7 7 8-7 11 5zM344 122l-20 15 13-3 8 7 9-6 11 4z" fill="#fff" stroke="#fff" strokeWidth="3" />
        <path d="M154 88l58 62 0 50h-50l-14-60z" fill="#7d9fc4" opacity="0.26" />
        <path d="M58 120l34 34 0 46H70L54 156z" fill="#7d9fc4" opacity="0.22" />
        <path d="M344 122l80 78h-60l-24-44z" fill="#7d9fc4" opacity="0.2" />
      </g>
      {/* 向こう岸 */}
      <path d="M0 224v-42c40-12 78-6 116-12 44-7 76-10 118-3 54 8 104 2 166 10v47z" fill="url(#tw4-shore)" />
      <g fill="#86a9bd" opacity="0.7">
        <path d="M22 188l5-14 5 14zM33 190l4-11 4 11zM83 183l5-14 5 14zM300 184l5-15 5 15zM312 186l4-11 4 11zM352 186l5-14 5 14zM374 188l4-12 4 12z" />
      </g>
      <rect y="217" width="400" height="51" fill="url(#tw4-sea)" />
      <path d="M0 217h400v3c-70 3-130-1-200 1-70 2-130 0-200-1z" fill="#fff" opacity="0.75" />
      <g stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.7">
        <path d="M132 227h16M158 233h10M206 226h22M240 235h14M186 239h18M262 228h10M96 230h12" />
      </g>
      {/* 手前の雪の丘 */}
      <path d="M0 300v-52c46-18 100-16 150-4 40 10 76 12 116 2 48-12 92-12 134-2v56z" fill="url(#tw4-snow)" />
      {STAND4.map(([src, x, foot, h], i) => (
        <image key={i} href={src} x={x} y={foot - h} width={h} height={h} preserveAspectRatio="xMidYMax meet" />
      ))}
      <path d="M0 300v-14c60-12 120-4 180 2 76 6 150-10 220-2v14z" fill="#fff" opacity="0.92" />
    </svg>
  );
}

/**
 * 名所は建ったのに、まだ見えないわけ。布をかぶった名所を先に、なければ話の途中の名所を、名前で言う（V-G02-6）。
 * @param veils まだ見えない名所
 * @return 1行
 */
function veilWhy4(veils: NonNullable<ReturnType<typeof towerOf>>["veils"]): string {
  const veil = veils?.find((v) => v.state === "veil") ?? veils?.[0];
  const veilName = shortName4(nameOfKey4(`l:${veil?.id}`, "名所"));
  return veil?.state === "veil" ? `${veilName}の布を外しに行こう。` : `${veilName}の話を聞き終えると、見えるよ。`;
}

export default function Tower4({ view, busy, send: post, api, notice, onBack, onRoute, onEat }: PlaceProps4) {
  const p = towerOf(view);
  const [done, setDone] = useState<Shot4 | null>(null);
  const [snap, setSnap] = useState<{ n: number; x: number; y: number; star: number | null | undefined } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const sending = useRef(false);
  /** 1枚の答えを待っているあいだ（動く枠を隠し、止めた枠だけを残す。前は枠が動き続け、押したのに撮れていないように見えた） */
  const [pend, setPend] = useState(false);
  const lastT = useRef(0);
  /** 最後に撮っていた影（終えた直後、光が消えるまで景色に残す） */
  const lastShape = useRef({ size: 2, x: 0.5, y: 0.52 });

  const play = p?.play ?? null;
  const shots = play?.shots ?? [];
  const full = !!play && shots.length >= play.total;
  const phase = done ? (snap ? "hold" : "done") : !play ? "deck" : full && !snap ? "finish" : "shoot";
  const steady = useSteady4(phase);
  if (play) lastShape.current = { size: play.size, x: play.cam.target.x, y: play.cam.target.y };

  /* 送って、断られたら知らせで1行（施設の型の `useAct4` と同じ。塔だけの断りを足す） */
  const send = async (body: Body4): Promise<Res4> => {
    const r = await post(body);
    if (!r.ok) notice({ text: whyOf(r.why) });
    return r;
  };

  const place = (t: number) => {
    const el = frameRef.current;
    if (!el || !play || !p) return;
    const c = camAt(play.cam, p.look, t);
    el.style.left = `${(c.x * 100).toFixed(3)}%`;
    el.style.top = `${(c.y * 100).toFixed(3)}%`;
  };
  const base = shots.length ? shots[shots.length - 1].t : 0;
  const game = useGameClock({ running: phase === "shoot", base, onFrame: place, onHide: () => {} });
  useEffect(() => {
    lastT.current = base;
  }, [base, play?.id]);
  useEffect(() => {
    if (!snap || pend) return;
    const id = window.setTimeout(() => setSnap(null), 900);
    return () => window.clearTimeout(id);
  }, [snap, pend]);
  /* 撮影の機会が戻る時刻に、読み直す */
  const due = p && !play ? p.chances.nextAt : null;
  useEffect(() => {
    if (!due) return;
    const timer = window.setTimeout(() => void api.me(), Math.min(30 * 60_000, Math.max(1000, due - now4() + 500)));
    return () => window.clearTimeout(timer);
  }, [api, due]);

  const title = placeOf("tower")?.name ?? "塔";
  const head = (body: ReactNode, main?: ReactNode) => (
    <PlaceScreen4 place="tower" title={title} help="photo" onBack={onBack} main={main}>
      {body}
    </PlaceScreen4>
  );
  if (!p) return null;
  if (!p.open) return head(<Soon4 view={view} hobby="photo" />, soonMain4(onBack));

  const finish = async () => {
    const r = await send({ type: "photo.finish" });
    if (r.ok && r.got?.photo) setDone(r.got.photo as Shot4);
  };
  const shoot = async (e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    if (!play || full || sending.current) return;
    const t = Math.round(game.current());
    /* 撮った直後は、続けて押しても撮らない（押しまちがいで回を減らさない）。「のぞく」を続けて押した指でも、1枚目を撮らない */
    if (shots.length ? t < lastT.current + p.look.freezeMs : !steady()) return;
    sending.current = true;
    setPend(true);
    lastT.current = t;
    place(t);
    const at = camAt(play.cam, p.look, t);
    const n = shots.length + 1;
    setSnap({ n, x: at.x, y: at.y, star: undefined });
    try {
      const r = await api.act({ type: "photo.shoot", i: shots.length, t });
      if (!r.ok) {
        notice({ text: whyOf(r.why) });
        setSnap(null);
        return;
      }
      const got = r.got?.shot as { star: number | null } | undefined;
      setSnap({ n, x: at.x, y: at.y, star: got?.star ?? null });
      if (n >= play.total) {
        const f = await api.act({ type: "photo.finish" });
        if (f.ok && f.got?.photo) setDone(f.got.photo as Shot4);
        else if (!f.ok) notice({ text: whyOf(f.why) });
      }
    } finally {
      sending.current = false;
      setPend(false);
    }
  };

  const look = p.look;
  const frameStyle = (x: number, y: number) => ({ width: `${look.frame.w * 100}%`, height: `${look.frame.h * 100}%`, left: `${x * 100}%`, top: `${y * 100}%` });
  /* 名所が建っていても、撮れる名所（本人が布を外して物語を終えた名所。口の `pool`）が0なら、のぞくと断られる（`no-landmark`）。
     押せるのに撮れない形にせず、名所が無いときと同じ景色で、布の所へ行く1行を出す（V-F01-1・G-155「押すと必ず返事」） */
  const veiled = p.ready && p.pool === 0;
  const blind = !p.ready || veiled;
  const weather = !play && !blind && p.chances.free < 1;

  /* ---------------------------------------------------------------- 撮れた（写真を大きく） */
  if (phase === "done" && done) {
    const lm = done.landmark;
    return head(
      <>
        <div className="tw4-done">
          {lm ? (
            <>
              <figure className="tw4-card">
                <img src={lm.photo} alt={lm.name} draggable={false} />
                <Badge4 k="camera" size={16} />
              </figure>
              {done.first ? <span className="tw4-first">はじめての名所</span> : null}
              <h3 className="tw4-done-name">「{lm.name}」が撮れた！</h3>
              <Stars4 n={done.star} size={30} inline />
              <p className="tw4-word">{STAR_WORD[done.star] ?? ""}</p>
              <p className="tw4-src">{dayOf(lm.date)}の配信で見た</p>
              {lm.memory ? <p className="tw4-memory">{lm.memory}</p> : null}
            </>
          ) : (
            <>
              <div className="tw4-card is-blank" aria-hidden="true">
                <Land />
                <Shape size={lastShape.current.size} x={0.5} y={0.55} w={0.8} />
              </div>
              <h3 className="tw4-done-name">うまく撮れなかった…</h3>
              <p className="tw4-word">何の名所だったのかは、分からないまま</p>
            </>
          )}
        </div>
      </>,
      <button type="button" className="u4-btn" onClick={() => steady() && setDone(null)}>
        もう一度ながめる
      </button>,
    );
  }

  const playing = phase === "shoot" || phase === "hold" || phase === "finish";
  const say = blind ? "まだ、遠くに何も見えない" : weather ? "天候が悪くなって、よく見えない" : "遠くに、何かが見える";
  const why =
    phase !== "deck"
      ? null
      : !p.ready
        ? "島に名所が建つと、ここから見えるよ。"
        : veiled
          ? veilWhy4(p.veils)
          : weather
          ? p.chances.nextAt
            ? `${clock4(p.chances.nextAt)}ごろ、晴れてきそう。`
            : "少しすると、晴れてきそう。"
          : p.playsLeft < 1
            ? whyPlace4("quota")
            : null;
  /** 撮れるのに、スタミナだけが足りない */
  const tired = phase === "deck" && p.ready && !why && !p.canPay;

  return head(
    <>
      <div
        className={`tw4-view${playing ? " is-big" : ""}${blind && !playing ? " is-empty" : ""}${weather ? " is-cloudy" : ""}`}
        onPointerDown={phase === "shoot" ? (e) => void shoot(e) : undefined}
      >
        <Land />
        {play || phase === "hold" ? <Shape size={lastShape.current.size} x={lastShape.current.x} y={lastShape.current.y} w={look.frame.w} /> : null}
        {phase === "deck" && !blind && !weather ? <Shape size={2} x={0.5} y={0.52} w={look.frame.w * 0.7} /> : null}
        {phase === "deck" && (weather || blind) ? <div className="tw4-fog" aria-hidden="true" /> : null}
        {phase === "shoot" && play ? (
          <div ref={frameRef} className="tw4-frame" style={{ ...frameStyle(play.cam.target.x, play.cam.target.y), visibility: pend ? "hidden" : undefined }} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
        ) : null}
        {snap ? (
          <div key={`g${snap.n}`} className={snap.star === undefined ? "tw4-frame is-ghost is-held" : "tw4-frame is-ghost"} style={frameStyle(snap.x, snap.y)} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
        ) : null}
        {snap ? <div key={`f${snap.n}`} className="tw4-flash" aria-hidden="true" /> : null}
        {snap && snap.star !== undefined ? (
          <span key={`w${snap.n}`} className={`tw4-pop${snap.star === null ? " is-miss" : ""}`} role="status">
            {SHOT_WORD(snap.star)}
            {snap.star !== null ? <Stars4 n={snap.star} size={16} inline /> : null}
          </span>
        ) : null}
        {phase === "deck" ? <p className="tw4-say">{say}</p> : null}
        <span className="tw4-corner" aria-hidden="true" />
      </div>

      {playing && play ? (
        <ol className="tw4-film" aria-label="撮った回">
          {Array.from({ length: play.total }, (_, i) => {
            const s = shots[i];
            return (
              <li key={i} className={!s ? undefined : s.star === null ? "is-miss" : "is-hit"}>
                <Mark4 k="film" size={22} />
                <span className="tw4-film-t">{!s ? "まだ" : s.star === null ? "ぶれた" : <Stars4 n={s.star} size={13} inline />}</span>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="tw4-deck">
          <ol className="tw4-chances" aria-label={p.chances.free > 0 ? "撮影の機会があります" : "撮影の機会がありません"}>
            {Array.from({ length: p.chances.size }, (_, i) => (
              <li key={i} className={i < p.chances.free ? "is-on" : undefined}>
                <Mark4 k="camera" size={20} />
              </li>
            ))}
          </ol>
          {p.guide > 0 ? <span className="tw4-guide">オーディオガイド あと{p.guide}回</span> : null}
        </div>
      )}

    </>,
    <>
      {why ? <p className="pl4-foot-line">{why}</p> : null}
      {tired ? <Tired4 view={view} cost={p.cost ?? 0} onRoute={onRoute} onEat={onEat} /> : null}
      {phase === "deck" && !tired ? (
          <button
            type="button"
            className="u4-btn"
            data-spend4=""
            disabled={busy || blind || weather || !p.canPay || p.playsLeft < 1}
            onClick={() => {
              /* 「もう一度ながめる」と同じ所に出る（続けて押した指で、次の機会とスタミナを使わない） */
              if (!steady()) return;
              setDone(null);
              void send({ type: "photo.start" });
            }}
          >
            <Mark4 k="camera" size={22} />
            のぞく
            <Cost4 n={p.cost} />
          </button>
        ) : null}
        {phase === "shoot" || phase === "hold" ? (
          <button type="button" className="tw4-shutter" data-quick4="" onPointerDown={(e) => void shoot(e)} onClick={(e) => e.detail === 0 && void shoot(e)} aria-label="撮る" disabled={phase !== "shoot"}>
            <span />
          </button>
        ) : null}
        {phase === "finish" ? (
          <button type="button" className="u4-btn" disabled={busy} onClick={() => void finish()}>
            写真を見る
          </button>
        ) : null}
    </>,
  );
}
