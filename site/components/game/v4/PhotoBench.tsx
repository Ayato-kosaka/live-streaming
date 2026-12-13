"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、名所写真家の欄。**（#1768。`/me/game-v4` だけが使う）
 *
 * 口が返す `photo`（`functions/src/game/v4/photo.ts` の `photoView`）を、展望台の撮影として並べる。
 *
 * - 展望台: 撮影の機会の残り・次に戻る時刻を出し、「のぞく」で `{type: "photo.start"}` を1つ送る。
 *   島に名所が無いときは遠くに何も見えない景色、機会が無いときは天候が悪くて見えない景色にする（V-C06-2・V-C07-3）
 * - 撮る: 口が返したカメラの通り道（`play.cam`）で枠を動かし（`photoCam.ts`。サーバーと同じ式）、押した時刻だけを
 *   `{type: "photo.shoot", i, t}` で送る。判定と星は口が返す（V-X08-1）
 * - 終える: 3回撮ったら `{type: "photo.finish"}`。撮れた名所は、そのときに口が初めて返す（V-C06-4）
 *
 * **この部品は撮っている名所を知らない。** 影は大きさ（1〜3）に合わせた共通の形で描く（V-C06-2）。
 * 見た目は試作の台（`Photo.tsx`）の型（`v4.css`）を借りる。遊んでいる時間は画面が見えているあいだだけ進み、
 * 離れて戻ると、最後に撮った時刻から続きを動かす（V-X08-4）。
 */

import { useEffect, useRef, useState } from "react";
import type { Api4, Body4, Res4, View4 } from "./api4";
import { clock } from "./GatherBench";
import { camAt, type PhotoCam, type PhotoLook } from "./photoCam";
import { Stars, V4Icon, useGameClock } from "./ui";
import { Head4 } from "./Help4";
import "./v4.css";
import "./photo4.css";

/** 名所写真家の欄（`photo.ts` の `PhotoView4`） */
type Photo4 = {
  open: boolean;
  level: number;
  cap: number;
  cost: number;
  canPay: boolean;
  ready: boolean;
  pool: number;
  chances: { free: number; size: number; nextAt: number | null };
  guide: number;
  playsLeft: number;
  look: PhotoLook;
  dex: number;
  play: {
    id: string;
    startedAt: number;
    size: number;
    total: number;
    cam: PhotoCam;
    shots: { i: number; t: number; star: number | null }[];
  } | null;
};

/** 撮れた結果（`photo.ts` の `Shot4`） */
type Shot4 = {
  star: number;
  item: string | null;
  xp: number;
  first: boolean;
  landmark: { id: string; name: string; date: string; memory: string; photo: string; card: boolean } | null;
};

type Props = {
  v: View4;
  busy: boolean;
  setBusy: (b: boolean) => void;
  api: Api4;
  setView: (v: View4) => void;
};

const WHY: Record<string, string> = {
  "no-landmark": "まだ、遠くに何も見えません",
  "no-chance": "天候が悪くて、いまはよく見えません",
  stamina: "スタミナが足りません",
  limit: "今日はもう遊べません",
  locked: "名所写真家がまだ開いていません",
  "bad-request": "うまく届きませんでした。もう一度押してください",
};

const SHOT_WORD = (star: number | null) => (star === null ? "ぶれた…" : star >= 5 ? "ぴったり！" : star >= 3 ? "いい感じ！" : "とれた");
const day = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");

/** 影の形（撮っている名所によらない共通の形。大きさだけが手がかり） */
function Shape({ size, x, y, w }: { size: number; x: number; y: number; w: number }) {
  const width = `${(w * (0.5 + 0.17 * Math.min(3, Math.max(1, size)))) * 100}%`;
  return (
    <svg className="ph4-shape" viewBox="0 0 120 100" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width }} aria-hidden>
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

export default function PhotoBench({ v, busy, setBusy, api, setView }: Props) {
  const p = (v as View4 & { photo?: Photo4 }).photo;
  const [done, setDone] = useState<Shot4 | null>(null);
  const [snap, setSnap] = useState<{ n: number; x: number; y: number; star: number | null | undefined } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const sending = useRef(false);
  const lastT = useRef(0);
  /** 最後に撮っていた影（終えた直後、フラッシュが消えるまで景色に残す） */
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
      if (r.me) setView(r.me);
      setMsg(r.ok ? null : (WHY[r.why] ?? `断られました（${r.why}）`));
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
  const game = useGameClock({
    running: phase === "shoot",
    base,
    onFrame: place,
    onHide: () => {},
  });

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
    const timer = setTimeout(() => {
      void api.me().then((r) => {
        if (r.ok) setView(r.me);
      });
    }, Math.min(30 * 60_000, Math.max(1000, due - Date.now() + 500)));
    return () => clearTimeout(timer);
  }, [api, due, setView]);

  if (!p) return null;

  const finish = async () => {
    const r = await send({ type: "photo.finish" });
    if (r.ok && r.got?.photo) setDone(r.got.photo as Shot4);
  };

  const shoot = async (e?: React.PointerEvent) => {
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
      if (r.me) setView(r.me);
      if (!r.ok) {
        setMsg(WHY[r.why] ?? `断られました（${r.why}）`);
        setSnap(null);
        return;
      }
      setMsg(null);
      const got = r.got?.shot as { star: number | null } | undefined;
      setSnap({ n, x: at.x, y: at.y, star: got?.star ?? null });
      if (n >= play.total) {
        const f = await api.act({ type: "photo.finish" });
        if (f.me) setView(f.me);
        if (f.ok && f.got?.photo) setDone(f.got.photo as Shot4);
        else if (!f.ok) setMsg(WHY[f.why] ?? `断られました（${f.why}）`);
      }
    } finally {
      sending.current = false;
    }
  };

  const look = p.look;
  const frameStyle = (x: number, y: number) => ({
    width: `${look.frame.w * 100}%`,
    height: `${look.frame.h * 100}%`,
    left: `${x * 100}%`,
    top: `${y * 100}%`,
  });

  if (!p.open) {
    return (
      <section className="lv4-card ph4" aria-labelledby="ph4-h">
        <Head4 id="ph4-h" help="photo">名所写真家</Head4>
        <p className="lv4-sub">名所写真家はまだ開いていません。</p>
      </section>
    );
  }

  const weather = !play && p.ready && p.chances.free < 1;
  const say = !p.ready
    ? "まだ、遠くに何も見えない"
    : weather
      ? "天候が悪くなって、よく見えない"
      : "遠くに、何かが見える";

  return (
    <section className="lv4-card ph4" aria-labelledby="ph4-h">
      <Head4 id="ph4-h" help="photo">名所写真家</Head4>
      <p className="lv4-sub ph4-meta">
        習熟度 Lv{p.level}・星{p.cap}まで・撮影 スタミナ {p.cost}・撮った名所 {p.dex}
      </p>
      {msg ? <p className="lv4-note is-why" role="status">{msg}</p> : null}

      <div className="gv4-bench ph4-bench">
        <div className={`gv4-game gv4-photo ph4-game is-${phase}`}>
          <header className="gv4-ghead">
            <span className="gv4-ghead-icon">
              <V4Icon name="camera" size={30} />
            </span>
            <div className="gv4-ghead-main">
              <b>展望台</b>
              <Stars n={p.cap} size={14} label={`星${p.cap}まで`} />
            </div>
            {play ? (
              <ol className="gv4-film" aria-label="撮った回">
                {Array.from({ length: play.total }, (_, i) => {
                  const s = shots[i];
                  return (
                    <li key={i} className={!s ? undefined : s.star === null ? "is-miss" : "is-hit"}>
                      <V4Icon name="film" size={20} />
                      <span className="gv4-sr">{!s ? "まだ" : s.star === null ? "ぶれた" : `星${s.star}`}</span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <ol className="ph4-chances" aria-label={`撮影の機会 ${p.chances.free} / ${p.chances.size}`}>
                {Array.from({ length: p.chances.size }, (_, i) => (
                  <li key={i} className={i < p.chances.free ? "is-on" : undefined}>
                    <V4Icon name="camera" size={18} />
                  </li>
                ))}
              </ol>
            )}
          </header>

          {phase !== "done" ? (
            <div className={`gv4-view ph4-view${phase === "deck" && !p.ready ? " is-empty" : ""}${phase === "deck" && weather ? " is-cloudy" : ""}`}
              onPointerDown={phase === "shoot" ? (e) => void shoot(e) : undefined}>
              <div className="gv4-view-sky" aria-hidden />
              <div className="gv4-view-hills" aria-hidden />
              {play || phase === "hold" ? (
                <Shape size={lastShape.current.size} x={lastShape.current.x} y={lastShape.current.y} w={look.frame.w} />
              ) : null}
              {phase === "deck" && p.ready && !weather ? <Shape size={2} x={0.5} y={0.52} w={look.frame.w * 0.7} /> : null}
              {phase === "deck" && (weather || !p.ready) ? <div className="ph4-fog" aria-hidden /> : null}
              {phase === "shoot" && play ? (
                <div ref={frameRef} className="gv4-frame" style={frameStyle(play.cam.target.x, play.cam.target.y)} aria-hidden>
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              ) : null}
              {snap ? (
                <div key={`g${snap.n}`} className="gv4-frame is-ghost" style={frameStyle(snap.x, snap.y)} aria-hidden>
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              ) : null}
              {snap ? <div key={`f${snap.n}`} className="gv4-flash" aria-hidden /> : null}
              {snap && snap.star !== undefined ? (
                <span key={`w${snap.n}`} className={`gv4-pop ${snap.star === null ? "is-miss" : "is-perfect"}`} role="status">
                  {SHOT_WORD(snap.star)}
                  {snap.star !== null ? <Stars n={snap.star} size={16} /> : null}
                </span>
              ) : null}
              {phase === "deck" ? <p className="gv4-view-say">{say}</p> : null}
            </div>
          ) : null}

          {phase === "done" && done ? (
            <div className="gv4-reveal">
              {done.landmark ? (
                <>
                  <figure className="gv4-card">
                    <img src={done.landmark.photo} alt="" />
                    <span className="gv4-card-badge">
                      <V4Icon name="camera" size={20} />
                    </span>
                  </figure>
                  <b className="gv4-reveal-name">「{done.landmark.name}」が撮れた！</b>
                  <Stars n={done.star} size={26} />
                  <p className="gv4-memo">
                    名所写真家の経験値 +{done.xp}{done.first ? "（初めての名所）" : ""}
                  </p>
                  <p className="gv4-shop-where">{day(done.landmark.date)}の配信で見た</p>
                  <p className="gv4-memo">{done.landmark.memory}</p>
                </>
              ) : (
                <>
                  <div className="gv4-card is-blank ph4-blank" aria-hidden>
                    <Shape size={lastShape.current.size} x={0.5} y={0.55} w={0.8} />
                  </div>
                  <b className="gv4-reveal-name">うまく撮れなかった…</b>
                  <p className="gv4-memo">何の名所だったのかは、分からないまま</p>
                </>
              )}
            </div>
          ) : null}

          {phase === "finish" ? (
            <div className="gv4-shop">
              <p className="gv4-shop-intro">3回撮りました。</p>
            </div>
          ) : null}

          <div className="gv4-foot">
            {phase === "deck" ? (
              <div className="ph4-deck">
                {p.ready && !weather && !p.canPay ? (
                  <p className="lv4-sub">
                    スタミナが足りません{v.stamina.nextAt ? `（次の1つは ${clock(v.stamina.nextAt)}）` : ""}
                  </p>
                ) : null}
                {weather && p.chances.nextAt ? (
                  <p className="lv4-sub">{clock(p.chances.nextAt)}ごろ、晴れてきそうです</p>
                ) : null}
                {p.guide > 0 ? <p className="lv4-sub ph4-guide">オーディオガイド あと {p.guide} 回</p> : null}
                <button type="button" className="gv4-go is-gold"
                  disabled={busy || !p.ready || weather || !p.canPay || p.playsLeft < 1}
                  onClick={() => {
                    setDone(null);
                    void send({ type: "photo.start" });
                  }}>
                  <V4Icon name="camera" /> のぞく
                </button>
              </div>
            ) : null}
            {phase === "shoot" ? (
              <button type="button" className="gv4-shutter" onPointerDown={(e) => void shoot(e)} aria-label="シャッター">
                <span />
              </button>
            ) : null}
            {phase === "finish" ? (
              <button type="button" className="gv4-go is-gold" disabled={busy} onClick={() => void finish()}>
                けっかを見る
              </button>
            ) : null}
            {phase === "done" ? (
              <button type="button" className="gv4-go" onClick={() => setDone(null)}>
                展望台に戻る
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
