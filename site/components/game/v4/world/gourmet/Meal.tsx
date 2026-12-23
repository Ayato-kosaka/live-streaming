"use client";

/**
 * **店に入って、席に着き、食べながら答え、写真を撮って、店を出る。**（VU-95 の段5〜9）
 *
 * 島の景色のまま進む（全画面の板を開かない）。問いの進め方は `useAsk4`（時計・選び・送る）、星は口が決める（V-C05-11）
 */

import { useEffect, useRef, useState } from "react";
import type { Body4, Res4, View4 } from "../../api4";
import { mediaPic4 } from "../../pics";
import { brName4 } from "../../ui/ItemCell4";
import { whyPlace4 } from "../../screens/place/facility4";
import { eateryOf, type Ask4, type Dined4 } from "../../screens/place/fields4";
import { Mark4 } from "../../screens/place/Marks4";
import { useSteady4 } from "../../screens/place/steady4";
import { useAsk4 } from "../../screens/place/useAsk4";
import { Ph4 } from "../../ui/phrase4";
import { usePress4 } from "../../ui/press4";
import { emit } from "../../act/bus";
import type { Moving4, Stage4 } from "../stage";
import { Fly4, Name4 } from "../Tell4";
import { useTick4 } from "../World4";
import { room4, type Room4 } from "./room";
import { mark4, puffs4 } from "./shop";
import type { Open4 } from "./store";
import { SEAT4 } from "./table";

/** 段: 席に着く・食べながら答える・撮る・写真になる・名前と星・店を出る */
type Step = "sit" | "eat" | "shoot" | "print" | "show" | "out";

/** 撮らずに待ったとき、ひとりでにシャッターが切れるまで（秒） */
const AUTO_SHOT = 2;
/** 白く光って、写真に固まるまで（ミリ秒） */
const PRINT_MS = 900;
/** 名前と星を見せておく長さ（ミリ秒。初めての料理は、思い出の1行のぶん長い。押せば進む） */
const SHOW_MS = { first: 6200, again: 2600 } as const;
/** この字数を超える選択肢は、横に2マス使う */
const LONG = 18;

/** `2026-09-03` → 2026年9月3日 */
const dayOf = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");
const nap = (ms: number) => new Promise<void>((ok) => window.setTimeout(ok, ms));

export default function Meal({
  stage,
  view,
  call,
  shop,
  away,
  onRefuse,
  onEnd,
}: {
  stage: Stage4;
  view: View4;
  call: (body: Body4) => Promise<Res4>;
  shop: Open4;
  away: boolean;
  /** 入れなかった（扉の前に戻して、ひとこと） */
  onRefuse: (why: string) => void;
  /** 店を出た。`ate` は、食べ終えたか（途中で席を立ったら false） */
  onEnd: (ate: boolean) => void;
}) {
  const g = eateryOf(view);
  const play = g?.play ?? null;
  const [step, setStep] = useState<Step>("sit");
  const [dined, setDined] = useState<Dined4 | null>(null);
  const [oops, setOops] = useState<string | null>(null);
  const [fly, setFly] = useState(false);
  const room = useRef<Room4 | null>(null);
  const cam = useRef<((ms?: number) => void) | null>(null);
  const body = useRef<Moving4 | null>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const print = useRef<HTMLDivElement>(null);
  const finder = useRef<HTMLSpanElement>(null);
  const live = useRef({ step, away, onRefuse, onEnd, call });
  live.current = { step, away, onRefuse, onEnd, call };
  /** 料理の思い出（終えると口の欄から消えるので、控えておく） */
  const memo = useRef("");
  if (play?.dish.memory) memo.current = play.dish.memory;
  const photo = mediaPic4(shop.dish.photo) ?? shop.dish.photo;
  const seatAt = { x: shop.stand[0] + SEAT4.me, y: shop.stand[1] };

  /** 横にしたスマホ・低い窓（`gourmet.css` の `max-height: 460px` と同じ境）は、左に部屋、右に問いと名前 */
  const low = () => stage.size().h <= 460;
  /** 部屋と主人公が、画面の上半分（低い窓は左の 44%）に大きく入る寄り */
  const seatShot = (ms: number, on: "seat" | "dish" = "seat") => {
    const { w, h } = stage.size();
    const near = near0.current;
    const s = Math.min((w - 8) / SEAT4.w, (h * 0.44) / (SEAT4.h + 6));
    /* 撮るときは、皿へもう一歩寄る（狙っている、が画でわかる） */
    if (on === "dish") cam.current = stage.shot({ at: { x: shop.stand[0] + SEAT4.table * 0.62, y: shop.stand[1] - 26 }, zoom: (s * 1.42) / near, fy: 0.36, ms });
    else if (low()) cam.current = stage.shot({ at: { x: shop.stand[0], y: shop.stand[1] + SEAT4.front - SEAT4.h / 2 }, zoom: Math.min((w * 0.44 - 16) / SEAT4.w, (h * 0.9) / SEAT4.h) / near, fx: 0.22, ms });
    else cam.current = stage.shot({ at: { x: shop.stand[0], y: shop.stand[1] + SEAT4.front - SEAT4.h / 2 }, zoom: s / near, fy: 0.29, ms });
  };
  const near0 = useRef(stage.scale());

  /* ------------------------------------------------------------ 席に着く */
  useEffect(() => {
    let gone = false;
    const r = room4(stage, { foot: shop.foot, stand: shop.stand, room: shop.at.startsWith("shop:") ? shop.at.slice(5) : null, photo });
    room.current = r;
    emit({ id: "door", door: "bell" });
    seatShot(520);
    r.open(true);
    void (async () => {
      const sent = shop.resume ? Promise.resolve({ ok: true } as Res4) : live.current.call({ type: "gourmet.enter", street: shop.street, seat: shop.seat, dish: shop.dish.id, at: shop.at });
      /* 場面が始まると、歩きがいちど止まる（`World4.tsx` の `lock`）。止まり終えてから椅子へ歩き、届かなければ歩き直す */
      await nap(40);
      for (let i = 0; i < 3 && !gone && Math.hypot(stage.me().x - seatAt.x, stage.me().y - seatAt.y) > 7; i++) await stage.goTo(seatAt);
      if (gone) return;
      body.current = stage.body("sit", { seat: false, hold: null, ms: Infinity, to: { x: r.plate.x, y: seatAt.y } });
      emit({ id: "sit" });
      const [res] = await Promise.all([sent, nap(420)]);
      if (gone) return;
      if (!res.ok) {
        body.current?.stop();
        r.open(false);
        cam.current?.(360);
        return live.current.onRefuse(whyPlace4((res as { why: string }).why, "gourmet.enter"));
      }
      r.serve(() => {
        emit({ id: "plate" });
        puffs4(stage, { x: r.plate.x, y: r.plate.y - 6 }, shop.stand[1] + 2, 0.7);
        window.setTimeout(() => !gone && setStep((s) => (s === "sit" ? "eat" : s)), 260);
      });
    })();
    return () => {
      gone = true;
      body.current?.stop();
      r.off();
      cam.current?.(200);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 1回の食事に1度だけ
  }, []);

  /* ------------------------------------------------------------ 食べながら答える */
  const limit = step === "eat" && !away ? (g?.sec ?? 0) * 1000 : 0;
  const ask = useAsk4<Ask4>({
    play,
    limit,
    send: async (b) => {
      const r = await live.current.call(b);
      setOops(r.ok ? null : whyPlace4(r.why, b.type));
      return r;
    },
    onLeft: (left) => {
      if (bar.current) bar.current.style.transform = `scaleX(${left.toFixed(4)})`;
      room.current?.steam(left);
    },
  });
  const mark = ask.phase === "review" && play ? (play.steps.find((s) => s.i === ask.q?.i) ?? null) : null;
  const all = !!mark && mark.right.length === mark.picked.length && mark.right.every((i) => mark.picked.includes(i));
  const judged = mark ? `${play?.id}:${mark.i}` : "";
  const good = all || (mark?.pts ?? 0) > 0;
  /* 1問答えるたびに、ひと口食べる */
  useEffect(() => {
    if (!judged || step !== "eat") return;
    room.current?.bite();
    emit({ id: "bite" });
    const id = window.setTimeout(() => {
      mark4(stage, good ? "good" : "miss", 62);
      emit({ id: good ? "right" : "wrong" });
    }, 300);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 答え合わせに入ったときに1度だけ
  }, [judged]);
  /* 全部答えてから離れた人は、撮るところから */
  useEffect(() => {
    if (step === "eat" && play && ask.phase === "finish") setStep("shoot");
  }, [step, play, ask.phase]);

  /* ------------------------------------------------------------ 撮る */
  useEffect(() => {
    if (step !== "shoot") return;
    const r = room.current;
    r?.steam(1);
    r?.shine(true);
    emit({ id: "aimOn" });
    if (r) body.current = stage.body("aim", { to: { x: r.plate.x, y: stage.me().y - 24 }, ms: Infinity });
    seatShot(420, "dish");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 撮る段に入ったときに1度だけ
  }, [step, stage]);
  const snapping = useRef(false);
  const snap = async () => {
    if (snapping.current || live.current.step !== "shoot") return;
    snapping.current = true;
    emit({ id: "snap" });
    setOops(null);
    setStep("print");
    room.current?.shine(false);
    const [r] = await Promise.all([live.current.call({ type: "gourmet.finish" }), nap(PRINT_MS)]);
    snapping.current = false;
    if (!r.ok) {
      setOops(whyPlace4(r.why, "gourmet.finish"));
      if (r.why === "no-play") return leave(false);
      return setStep("shoot");
    }
    setDined((r.got?.dined as Dined4 | undefined) ?? { dish: shop.dish.id, star: 0, first: false, item: "" });
    room.current?.clear();
    body.current = stage.body("lift", { hold: null, ms: Infinity });
    const h = stage.size().h;
    cam.current = stage.shot({ at: { x: stage.me().x + 16, y: stage.me().y - 30 }, zoom: Math.min(1.9, (h * 0.0033) / near0.current), fx: low() ? 0.24 : 0.5, fy: low() ? 0.76 : 0.66, ms: 420 });
    setStep("show");
  };
  const waited = useRef(0);
  useTick4(stage, (dt) => {
    const s = live.current.step;
    if (s === "shoot" && !live.current.away && !snapping.current && !oops) {
      waited.current += dt;
      if (waited.current > AUTO_SHOT) void snap();
    } else if (s !== "print") waited.current = 0;
    /* 撮れた写真: 皿の上で固まり、主人公の手の上へ */
    const e = print.current;
    const r = room.current;
    if (r && finder.current) {
      const f = stage.toScreen({ x: r.plate.x, y: r.plate.y - 8 });
      const w = SEAT4.plate * 1.5 * stage.scale();
      Object.assign(finder.current.style, { left: `${f.x.toFixed(1)}px`, top: `${f.y.toFixed(1)}px`, width: `${w.toFixed(1)}px`, height: `${(w * 0.86).toFixed(1)}px` });
    }
    if (!e || !r) return;
    const m = stage.me();
    const to = s === "print" ? { x: r.plate.x, y: r.plate.y - 10 } : { x: m.x, y: m.y - 62 };
    const p = stage.toScreen(to);
    const half = e.offsetHeight / 2;
    const at = { x: Math.max(e.offsetWidth / 2 + 8, Math.min(stage.size().w - e.offsetWidth / 2 - 8, p.x)), y: s === "print" ? Math.max(half + 60, p.y) : p.y - half };
    const was = held.current;
    const k = was ? 1 - Math.exp(-dt * 11) : 1;
    held.current = was ? { x: was.x + (at.x - was.x) * k, y: was.y + (at.y - was.y) * k } : at;
    e.style.transform = `translate(${held.current.x.toFixed(1)}px, ${held.current.y.toFixed(1)}px) translate(-50%, -50%)`;
  });
  const held = useRef<{ x: number; y: number } | null>(null);

  /* ------------------------------------------------------------ 名前と星 → 店を出る */
  const leaving = useRef(false);
  function leave(ate: boolean) {
    if (leaving.current) return;
    leaving.current = true;
    if (ate && dined?.first) setFly(true);
    setStep("out");
    body.current?.stop();
    room.current?.clear();
    room.current?.open(false);
    emit({ id: "door", door: "bell" });
    cam.current?.(480);
    void stage.body("stand").done.then(() => stage.body("notice", { to: { x: shop.foot[0], y: shop.foot[1] - 60 } }));
    window.setTimeout(() => live.current.onEnd(ate), ate && dined?.first ? 1150 : 700);
  }
  useEffect(() => {
    if (step !== "show" || !dined || away) return;
    const id = window.setTimeout(() => leave(true), dined.first ? SHOW_MS.first : SHOW_MS.again);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 見せ始めてから数える
  }, [step, dined, away]);

  /* ------------------------------------------------------------ 押すもの */
  /* 段が替わった直後の押しは読まない（続けて押した指で、最後の答え合わせと、料理の名前と星を読まずに飛ばさない） */
  const steady = useSteady4(`${step}:${step === "eat" ? `${ask.phase}:${ask.q?.i}` : ""}`);
  const go = usePress4(() => {
    if (ask.phase === "review") return ask.more ? ask.toNext() : void (steady() && setStep("shoot"));
    if (ask.picked.length) void ask.answer();
  });
  const shut = usePress4(() => void snap());
  const next = usePress4(() => step === "show" && steady() && leave(true));
  const stand = usePress4(() => leave(false));
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || live.current.away || live.current.step !== "eat") return;
      e.stopPropagation();
      leave(false);
    };
    window.addEventListener("keydown", f, true);
    return () => window.removeEventListener("keydown", f, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 席を立つだけ
  }, []);

  const q = step === "eat" ? ask.q : null;
  const longs = q ? q.opts.filter((t) => [...t].length > LONG).length : 0;
  const cells = (q?.opts.length ?? 0) + longs;
  const word = mark ? (all ? "ぜんぶ正解！" : mark.pts > 0 ? "おしい！" : "ざんねん…") : null;

  return (
    <div className="ge-meal" data-step={step} data-away={away ? "" : undefined}>
      {step === "eat" && !away ? (
        <button type="button" className="ge-stand" aria-label="席を立つ" {...stand}>
          <Mark4 k="back" size={22} />
        </button>
      ) : null}
      {q ? (
        <section className="ge-ask" data-rows={Math.ceil((cells + (cells % 2 ? 1 : 2)) / 2)} data-review={mark ? "" : undefined} aria-live="polite">
          <span className="ge-bar" aria-hidden="true">
            <span ref={bar} />
          </span>
          <div className="ge-q">
            {word ? (
              <p className="ge-word" data-good={good ? "" : undefined}>
                {word}
              </p>
            ) : (
              <p className="ge-qt">
                <Ph4 t={q.q} />
              </p>
            )}
            {ask.phase === "ask" && !ask.hint ? (
              <button type="button" className="ge-hint-b" aria-label="ヒント" onClick={ask.openHint}>
                <Mark4 k="bulb" size={24} />
              </button>
            ) : null}
          </div>
          {ask.hint || mark ? (
            <p className="ge-hint">
              <Ph4 t={q.hint} />
            </p>
          ) : null}
          <ul className="ge-opts">
            {q.opts.map((t, i) => {
              const on = mark ? mark.picked.includes(i) : ask.picked.includes(i);
              const ok = !!mark?.right.includes(i);
              const state = mark ? (ok ? (on ? "hit" : "missed") : on ? "wrong" : "off") : on ? "on" : undefined;
              return (
                <li key={`${q.i}:${i}`} data-wide={[...t].length > LONG ? "" : undefined}>
                  <button
                    type="button"
                    className="ge-opt"
                    data-state={state}
                    aria-pressed={on}
                    aria-label={mark ? `${t}（${ok ? (on ? "正解" : "これも正解") : on ? "ちがう" : "選んでいない"}）` : undefined}
                    disabled={!!mark || ask.waiting}
                    onClick={() => ask.toggle(i)}
                  >
                    <span>
                      <Ph4 t={t} />
                    </span>
                  </button>
                </li>
              );
            })}
            <li data-wide={cells % 2 ? undefined : ""}>
              <button type="button" className="wd-go ge-go" disabled={ask.waiting || (!mark && !ask.picked.length)} {...go}>
                {mark ? (ask.more ? "つぎへ" : "写真を撮る") : ask.picked.length ? "これ！" : "ぜんぶ選んでね"}
              </button>
            </li>
          </ul>
          {oops ? <p className="ge-oops">{oops}</p> : null}
        </section>
      ) : null}
      {step === "shoot" ? (
        <>
          <span ref={finder} className="ge-finder" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <button type="button" className="ge-shutter" aria-label="写真を撮る" {...shut}>
            <Mark4 k="camera" size={34} />
          </button>
          {oops ? <p className="ge-oops is-alone">{oops}</p> : null}
        </>
      ) : null}
      {step === "print" || step === "show" ? (
        <>
          {step === "print" ? <span className="ge-flash" aria-hidden="true" /> : null}
          <div ref={print} className="ge-print" data-step={step}>
            <img src={photo} alt="" draggable={false} />
          </div>
        </>
      ) : null}
      {step === "show" && dined ? (
        <>
          <button type="button" className="ge-next" aria-label="店を出る" {...next} />
          <Name4 name={brName4(shop.dish.name)} stars={dined.star} line={`${dayOf(shop.dish.date)}の配信`} fresh={dined.first} />
          {dined.first && memo.current ? (
            <p className="ge-memo">
              <Ph4 t={memo.current} />
            </p>
          ) : null}
        </>
      ) : null}
      {fly ? <Fly4 stage={stage} from={{ x: stage.me().x, y: stage.me().y - 80 }} art={photo} size={72} onDone={() => setFly(false)} /> : null}
    </div>
  );
}
