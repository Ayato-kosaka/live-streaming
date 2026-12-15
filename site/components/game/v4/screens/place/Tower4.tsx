"use client";

/**
 * **名所写真家の塔の画面。**（VU-60・VU-61。仕組みは `docs/island-game-v4.md` 13章 V-C06・V-C07）
 *
 * 全画面。上に塔のイラスト、その下に塔からの景色。主役のボタンは「のぞく」（強調は1つ。VU-7）。
 *
 * - のぞく（`photo.start`）→ 景色が大きくなり、手ぶれする枠が動く。シャッター（または景色）を押した時刻だけを
 *   送る（`photo.shoot`）。枠の動きは口が返した通り道（`photoCam.ts` の `camAt`。サーバーと同じ式）。判定と星は口
 * - 3回撮ったら終える（`photo.finish`）。**撮れた名所の写真を大きく**（カードと、カメラの印・星・どの配信で
 *   見たか・思い出の1行。V-C06-11）。3回とも外れなら、名所は明かさない（V-C06-4）
 * - 撮っているあいだ、名所の名前と正体を見せない。景色の影は大きさだけの共通の形（V-C06-2）
 * - 機会が無いときは「天候が悪くて見えない」（V-C07-3）、名所が建っていなければ「遠くに何も見えない」。
 *   機会の数はカメラの絵の点き方で見せ、字の数にしない
 * - 見出しに習熟度・経験値・スタミナの数を出さない（VU-61）。経験値と写真素材は島の画面の知らせで返す
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Help4 } from "../../Help4";
import { placeOf } from "../../district";
import { useGameClock } from "../../ui";
import { camAt } from "../../photoCam";
import type { Api4, Body4, Res4, View4 } from "../../api4";
import { FullScreen4 } from "../../ui/panel";
import { Stars4 } from "../../ui/state";
import { placeArt4 } from "../table4";
import { why4 } from "../reply4";
import { Act4, Front4 } from "./Front4";
import { Mark4 } from "./Marks4";
import { clock4, towerOf, type Shot4 } from "./fields4";
import "../../ui/ui4.css";
import "./front4.css";
import "./tower4.css";

const WHY: Record<string, string> = {
  "no-landmark": "まだ、遠くに何も見えません。",
  "no-chance": "天候が悪くて、いまはよく見えません。",
};
const whyOf = (why: string) => WHY[why] ?? why4(why);

/** 1回撮ったときの一言 */
const SHOT_WORD = (star: number | null) => (star === null ? "ぶれた…" : star >= 5 ? "ぴったり！" : star >= 3 ? "いい感じ！" : "とれた");
/** 撮れた星の一言 */
const STAR_WORD = ["", "撮れた！", "いい写真！", "きれいに撮れた！", "見事な一枚！", "最高の一枚！"];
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

/** 塔からの景色（空・遠くの山・海・近くの丘。島の色のトークン） */
function Land() {
  return (
    <svg className="tw4-land" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="tw4-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7cc6ff" />
          <stop offset="0.7" stopColor="#d6efff" />
          <stop offset="1" stopColor="#fff3d6" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#tw4-sky)" />
      <circle cx="320" cy="70" r="26" fill="#fff6c7" opacity="0.9" />
      <path d="M0 196 60 150l40 22 62-52 70 50 50-30 64 40 54-26v42H0z" fill="#a9c6dd" />
      <path d="M0 206 80 178l60 16 80-30 90 28 90-14v30H0z" fill="#8db6cf" />
      <rect y="214" width="400" height="22" fill="var(--sea-mid, #2ea5ef)" />
      <rect y="214" width="400" height="4" fill="var(--sea-shelf, #94f4f0)" opacity="0.7" />
      <path d="M0 300V244c50-18 110-20 170-6 60-16 140-20 230 2v60z" fill="var(--grass2, #64de6a)" />
      <path d="M0 300v-34c70-14 140-8 210 6 70-12 130-12 190 0v28z" fill="var(--grass, #52cc5e)" />
    </svg>
  );
}

export default function Tower4({ view, api, onBack }: { view: View4; api: Api4; onBack: () => void }) {
  const p = towerOf(view);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState<Shot4 | null>(null);
  const [snap, setSnap] = useState<{ n: number; x: number; y: number; star: number | null | undefined } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const sending = useRef(false);
  const lastT = useRef(0);
  /** 最後に撮っていた影（終えた直後、光が消えるまで景色に残す） */
  const lastShape = useRef({ size: 2, x: 0.5, y: 0.52 });

  const play = p?.play ?? null;
  const shots = play?.shots ?? [];
  const full = !!play && shots.length >= play.total;
  const phase = done ? (snap ? "hold" : "done") : !play ? "deck" : full && !snap ? "finish" : "shoot";
  if (play) lastShape.current = { size: play.size, x: play.cam.target.x, y: play.cam.target.y };

  const send = async (body: Body4): Promise<Res4> => {
    setBusy(true);
    try {
      const r = await api.act(body);
      setMsg(r.ok ? null : whyOf(r.why));
      return r;
    } finally {
      setBusy(false);
    }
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
    if (!snap) return;
    const id = window.setTimeout(() => setSnap(null), 900);
    return () => window.clearTimeout(id);
  }, [snap]);
  /* 撮影の機会が戻る時刻に、読み直す */
  const due = p && !play ? p.chances.nextAt : null;
  useEffect(() => {
    if (!due) return;
    const timer = window.setTimeout(() => void api.me(), Math.min(30 * 60_000, Math.max(1000, due - Date.now() + 500)));
    return () => window.clearTimeout(timer);
  }, [api, due]);

  const title = placeOf("tower")?.name ?? "塔";
  const head = (body: ReactNode) => (
    <FullScreen4 title={title} onBack={onBack} help={<Help4 id="photo" />} id="photo">
      {body}
    </FullScreen4>
  );
  if (!p) return null;
  const art = placeArt4("tower");
  if (!p.open) {
    return head(
      <>
        <Front4 art={art} tone="sky" />
        <p className="fr4-empty">名所写真家を始めると、ここから名所を撮れるよ。</p>
      </>,
    );
  }

  const finish = async () => {
    const r = await send({ type: "photo.finish" });
    if (r.ok && r.got?.photo) setDone(r.got.photo as Shot4);
  };
  const shoot = async (e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    if (!play || full || sending.current) return;
    const t = Math.round(game.current());
    /* 撮った直後は、続けて押しても撮らない（押しまちがいで回を減らさない） */
    if (shots.length && t < lastT.current + p.look.freezeMs) return;
    sending.current = true;
    lastT.current = t;
    place(t);
    const at = camAt(play.cam, p.look, t);
    const n = shots.length + 1;
    setSnap({ n, x: at.x, y: at.y, star: undefined });
    try {
      const r = await api.act({ type: "photo.shoot", i: shots.length, t });
      if (!r.ok) {
        setMsg(whyOf(r.why));
        setSnap(null);
        return;
      }
      setMsg(null);
      const got = r.got?.shot as { star: number | null } | undefined;
      setSnap({ n, x: at.x, y: at.y, star: got?.star ?? null });
      if (n >= play.total) {
        const f = await api.act({ type: "photo.finish" });
        if (f.ok && f.got?.photo) setDone(f.got.photo as Shot4);
        else if (!f.ok) setMsg(whyOf(f.why));
      }
    } finally {
      sending.current = false;
    }
  };

  const look = p.look;
  const frameStyle = (x: number, y: number) => ({ width: `${look.frame.w * 100}%`, height: `${look.frame.h * 100}%`, left: `${x * 100}%`, top: `${y * 100}%` });
  const weather = !play && p.ready && p.chances.free < 1;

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
                <span className="fr4-mark">
                  <Mark4 k="camera" size={16} />
                </span>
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
        <Act4 why={msg}>
          <button type="button" className="u4-btn" onClick={() => setDone(null)}>
            もう一度ながめる
          </button>
        </Act4>
      </>,
    );
  }

  const playing = phase === "shoot" || phase === "hold" || phase === "finish";
  const say = !p.ready ? "まだ、遠くに何も見えない" : weather ? "天候が悪くなって、よく見えない" : "遠くに、何かが見える";
  const why =
    msg ??
    (phase !== "deck"
      ? null
      : !p.ready
        ? "島に名所が建つと、ここから見えるよ。"
        : weather
          ? p.chances.nextAt
            ? `${clock4(p.chances.nextAt)}ごろ、晴れてきそう。`
            : "少しすると、晴れてきそう。"
          : !p.canPay
            ? `スタミナが足りません${view.stamina.nextAt ? `（次の1つは ${clock4(view.stamina.nextAt)}）` : ""}`
            : p.playsLeft < 1
              ? "今日はたくさん撮ったね。続きはまた明日。"
              : null);

  return head(
    <>
      {!playing ? <Front4 art={art} tone="sky" /> : null}
      <div
        className={`tw4-view${playing ? " is-big" : ""}${!p.ready && !playing ? " is-empty" : ""}${weather ? " is-cloudy" : ""}`}
        onPointerDown={phase === "shoot" ? (e) => void shoot(e) : undefined}
      >
        <Land />
        {play || phase === "hold" ? <Shape size={lastShape.current.size} x={lastShape.current.x} y={lastShape.current.y} w={look.frame.w} /> : null}
        {phase === "deck" && p.ready && !weather ? <Shape size={2} x={0.5} y={0.52} w={look.frame.w * 0.7} /> : null}
        {phase === "deck" && (weather || !p.ready) ? <div className="tw4-fog" aria-hidden="true" /> : null}
        {phase === "shoot" && play ? (
          <div ref={frameRef} className="tw4-frame" style={frameStyle(play.cam.target.x, play.cam.target.y)} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
        ) : null}
        {snap ? (
          <div key={`g${snap.n}`} className="tw4-frame is-ghost" style={frameStyle(snap.x, snap.y)} aria-hidden="true">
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

      <Act4 why={why}>
        {phase === "deck" ? (
          <button
            type="button"
            className="u4-btn"
            disabled={busy || !p.ready || weather || !p.canPay || p.playsLeft < 1}
            onClick={() => {
              setDone(null);
              void send({ type: "photo.start" });
            }}
          >
            <Mark4 k="camera" size={22} />
            のぞく
          </button>
        ) : null}
        {phase === "shoot" || phase === "hold" ? (
          <button type="button" className="tw4-shutter" onPointerDown={(e) => void shoot(e)} aria-label="撮る" disabled={phase !== "shoot"}>
            <span />
          </button>
        ) : null}
        {phase === "finish" ? (
          <button type="button" className="u4-btn" disabled={busy} onClick={() => void finish()}>
            写真を見る
          </button>
        ) : null}
      </Act4>
    </>,
  );
}
