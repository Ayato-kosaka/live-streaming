"use client";

/**
 * **店に入って、席に着き、料理を撮り、食べながら店の人に答えて、店を出る。**（VU-103 の段5〜9）
 *
 * 島の景色のまま進む（板を開かない）。後ろに見えるのは、いま入ったその店の、開いた扉と灯り。店の人は扉の奥から吹き出しで聞き、
 * 答えは皿のまわりの木札。答えるたびに**先に体と皿が返す**（ひと口食べて、皿の中身が減る）。問いの進め方は `useAsk4`
 * （時計・選び・送る）、星は口が決める（V-C05-11）
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Body4, Res4, View4 } from "../../api4";
import { mediaPic4 } from "../../pics";
import { InnerBack4 } from "../../ui/inner4";
import { brName4 } from "../../ui/ItemCell4";
import { whyPlace4 } from "../../screens/place/facility4";
import { eateryOf, type Ask4, type Dined4, type Dish4 } from "../../screens/place/fields4";
import { Mark4 } from "../../screens/place/Marks4";
import { useSteady4 } from "../../screens/place/steady4";
import { useAsk4 } from "../../screens/place/useAsk4";
import { Ph4 } from "../../ui/phrase4";
import { usePress4 } from "../../ui/press4";
import { emit } from "../../act/bus";
import type { Moving4, Stage4 } from "../stage";
import { Fly4, Name4 } from "../Tell4";
import { useTick4 } from "../World4";
import { seatFit4 } from "./fit";
import { dayOf4 } from "./Peek";
import { room4, type Room4 } from "./room";
import { mark4, puffs4 } from "./shop";
import type { Open4 } from "./store";
import { callOf4, SEAT4 } from "./table";

/** 段: 席に着く・撮る・写真になる・食べながら答える・平らげる・名前と星・店を出る */
type Step = "sit" | "shoot" | "print" | "eat" | "last" | "show" | "out";

/** 白く光って、写真に固まるまで（ミリ秒） */
const PRINT_MS = 1250;
/** 最後のひと口から、名前と星まで（ミリ秒） */
const LAST_MS = 1150;
/** 料理の写真（置き場の写しがあれば、それ） */
const picOf = (d: Dish4) => mediaPic4(d.photo) ?? d.photo;

/** 名前と星を見せておく長さ（ミリ秒。初めての料理は、思い出の1行のぶん長い。押せば進む） */
const SHOW_MS = { first: 6200, again: 2600 } as const;
const nap = (ms: number) => new Promise<void>((ok) => window.setTimeout(ok, ms));

/** いま見せている答え合わせ（`i` 問目）。全部合っていたか・点が付いたか。答え合わせの段でなければ mark は null */
function markOf(play: NonNullable<ReturnType<typeof eateryOf>>["play"] | null, i: number | undefined) {
  const mark = play?.steps.find((s) => s.i === i) ?? null;
  const all = !!mark && mark.right.length === mark.picked.length && mark.right.every((n) => mark.picked.includes(n));
  return { mark, all, judged: mark ? `${play?.id}:${mark.i}` : "", good: all || (mark?.pts ?? 0) > 0 };
}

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
  /** 入る店（レシピを持っている店だけなので、料理は分かっている） */
  shop: Open4 & { dish: Dish4 };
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
  const finder = useRef<HTMLButtonElement>(null);
  const live = useRef({ step, away, onRefuse, onEnd, call });
  live.current = { step, away, onRefuse, onEnd, call };
  /** 料理の思い出（終えると口の欄から消えるので、控えておく） */
  const memo = useRef("");
  if (play?.dish.memory) memo.current = play.dish.memory;
  const photo = picOf(shop.dish);
  /** 撮った写真が届かなかったら、2秒あとに読み直す（電波が戻っても、白い枠のままだった） */
  const [lost, setLost] = useState(0);
  const wait = useRef(0);
  const again = () => {
    window.clearTimeout(wait.current);
    wait.current = window.setTimeout(() => setLost((n) => n + 1), 2000);
  };
  useEffect(() => () => window.clearTimeout(wait.current), []);
  const seatAt = { x: shop.stand[0] + SEAT4.me, y: shop.stand[1] };

  /** 横にしたスマホ・低い窓（`gourmet.css` の `max-height: 460px` と同じ境）は、左に部屋、右に問いと名前 */
  const low = () => stage.size().h <= 460;
  /** 主人公と皿と店の扉が、吹き出しと木札のあいだ（低い窓は左の 39%）に大きく入る寄り */
  const seatShot = (ms: number, on: "seat" | "dish" = "seat") => {
    const { w, h } = stage.size();
    const near = near0.current;
    const s = Math.min((w - 8) / SEAT4.w, (h * 0.5) / SEAT4.h);
    /* 撮るときは、皿へもう一歩寄る（狙っている、が画でわかる） */
    if (on === "dish") cam.current = stage.shot({ at: { x: shop.stand[0] + SEAT4.table * 0.62, y: shop.stand[1] - 26 }, zoom: (s * 1.42) / near, fy: 0.42, ms });
    else if (low()) cam.current = stage.shot({ at: { x: shop.stand[0], y: shop.stand[1] + SEAT4.front - SEAT4.h / 2 }, zoom: Math.min((w * 0.39 - 12) / SEAT4.w, (h * 0.9) / SEAT4.h) / near, fx: 0.2, ms });
    else cam.current = stage.shot({ at: { x: shop.stand[0], y: shop.stand[1] + SEAT4.front - SEAT4.h / 2 }, zoom: s / near, fy: 0.42, ms });
  };
  const near0 = useRef(stage.scale());
  const talkEl = useRef<HTMLDivElement>(null);
  const askEl = useRef<HTMLElement>(null);
  const fitted = useRef<{ s: number; feet: number; w: number } | null>(null);
  /** 食べながら答える画: 吹き出しと木札の段に合わせて、主人公と皿が隠れない大きさと高さへ寄せ直す（少しの違いでは動かさない） */
  const askShot = (ms: number) => {
    const t = talkEl.current;
    const a = askEl.current;
    const { w, h } = stage.size();
    if (low() || !t || !a) {
      /* 低い窓は、左の部屋の画のまま（向きを替えたときだけ寄せ直す） */
      if (fitted.current?.w !== -w) seatShot(ms);
      return void (fitted.current = { s: 0, feet: 0, w: -w });
    }
    /* 動きの途中の大きさではなく、置き場で測る */
    const top = t.offsetTop + t.offsetHeight + 12;
    const bottom = a.offsetTop - 10;
    const f = seatFit4({ w, h, top, bottom }, SEAT4);
    const was = fitted.current;
    if (was?.w === w && was.feet - SEAT4.up * was.s >= top - 1 && was.feet + SEAT4.down * was.s <= bottom + 1 && was.s > f.s * 0.86) return;
    fitted.current = { ...f, w };
    cam.current = stage.shot({ at: { x: shop.stand[0], y: shop.stand[1] }, zoom: f.s / near0.current, fy: f.feet / h, ms });
  };

  /** 席にもどったとき、もう答えてある数（1つでも答えていれば、写真は撮ってある） */
  const done0 = shop.resume ? (play?.steps.length ?? 0) : 0;
  /** 皿の残り: 1問につき、ひと口。最後のひと口（全部答えたあと）のぶんを、皿に見える大きさで残す */
  const leftOf = (n: number, total: number) => 1 - (n / Math.max(1, total)) * 0.62;
  const sitDown = () => (body.current = stage.body("sit", { seat: false, hold: null, ms: Infinity, to: { x: room.current!.plate.x, y: seatAt.y } }));
  /** 匙を運んで、ひと口食べる。食べ終えたら、座り直す */
  const munch = () => {
    const m = (body.current = stage.body("eat", { seat: false, hold: null, to: { x: room.current!.plate.x, y: seatAt.y } }));
    void m.done.then(() => body.current === m && ["eat", "last"].includes(live.current.step) && sitDown());
  };
  /** 座ったままの返事: 首をかしげる（ちがった。「つぎへ」まで困り顔のまま）・大きく笑う（合っていた） */
  const react = (k: "hmm" | "yum") => (body.current = stage.body(k, { seat: false, hold: null, ...(k === "hmm" ? { ms: Infinity } : {}), to: { x: room.current!.plate.x, y: seatAt.y } }));

  /* ------------------------------------------------------------ 席に着く */
  useEffect(() => {
    let gone = false;
    const r = room4(stage, { at: shop.at, foot: shop.foot, stand: shop.stand, photo, left: done0 ? leftOf(done0, play!.total) : 1 });
    room.current = r;
    emit({ id: "door", door: "bell" });
    seatShot(520);
    r.open(true);
    void (async () => {
      const sent = shop.resume ? Promise.resolve({ ok: true } as Res4) : live.current.call({ type: "gourmet.enter", street: shop.street, eat: shop.eat });
      /* 場面が始まると、歩きがいちど止まる（`World4.tsx` の `lock`）。止まり終えてから椅子へ歩き、届かなければ歩き直す */
      await nap(40);
      for (let i = 0; i < 3 && !gone && Math.hypot(stage.me().x - seatAt.x, stage.me().y - seatAt.y) > 7; i++) await stage.goTo(seatAt);
      if (gone) return;
      sitDown();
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
        window.setTimeout(() => !gone && setStep((s) => (s === "sit" ? (done0 ? "eat" : "shoot") : s)), 260);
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
  const { mark, all, judged, good } = markOf(play, ask.phase === "review" ? ask.q?.i : undefined);
  /* 1問答えるたびに、体が返す。合っていれば笑ってから、ひと口食べる。ちがえば首をかしげたまま「つぎへ」を待ち、食べるのは
     そのあと（すぐ食べ始めると、合っていたときと同じ顔に戻り、まちがえたと分からなかった） */
  useEffect(() => {
    if (!judged || step !== "eat") return;
    /* 答えが届いた。送り直しで届いたときも、届かない知らせを残さない */
    setOops(null);
    const m = react(good ? "yum" : "hmm");
    if (good) mark4(stage, "good", 62);
    emit({ id: good ? "right" : "wrong" });
    let gone = false;
    const bite = () => {
      if (gone) return;
      gone = true;
      if (live.current.step !== "eat") return;
      room.current?.bite(leftOf(play!.steps.length, play!.total));
      munch();
      emit({ id: "bite" });
    };
    if (good) void m.done.then(bite);
    /* 食べる前に「つぎへ」を押した人の皿も、ひと口減る */
    return bite;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 答え合わせに入ったときに1度だけ
  }, [judged]);
  /* 全部答えてから離れた人は、最後のひと口から */
  useEffect(() => {
    if (step === "eat" && play && ask.phase === "finish") void finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 食べる段に入ったときに1度だけ
  }, [step, !!play, ask.phase]);

  /* ------------------------------------------------------------ 平らげる */
  const ending = useRef(false);
  /** 最後のひと口 → 星が決まる → 名前と星 */
  const finish = async () => {
    if (ending.current) return;
    ending.current = true;
    setOops(null);
    setStep("last");
    room.current?.bite(0);
    munch();
    emit({ id: "bite" });
    const [r] = await Promise.all([live.current.call({ type: "gourmet.finish" }), nap(LAST_MS)]);
    ending.current = false;
    if (!r.ok) {
      setOops(whyPlace4(r.why, "gourmet.finish"));
      if (r.why === "no-play") leave(false);
      return;
    }
    setDined((r.got?.dined as Dined4 | undefined) ?? { dish: shop.dish.id, star: 0, first: false, item: "" });
    body.current = stage.body("lift", { hold: null, ms: Infinity });
    const h = stage.size().h;
    cam.current = stage.shot({ at: { x: stage.me().x + 16, y: stage.me().y - 30 }, zoom: Math.min(1.9, (h * 0.0033) / near0.current), fx: low() ? 0.24 : 0.5, fy: low() ? 0.76 : 0.66, ms: 420 });
    setStep("show");
  };

  /* ------------------------------------------------------------ 撮る（料理が来たら、まず1枚） */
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
  /** 撮る。押すまで待つ（ひとりでには切れない） */
  const snap = () => {
    if (live.current.step !== "shoot") return;
    emit({ id: "snap" });
    setStep("print");
    room.current?.shine(false);
    window.setTimeout(() => {
      if (live.current.step !== "print") return;
      sitDown();
      setStep("eat");
    }, PRINT_MS);
  };
  useTick4(stage, (dt) => {
    const s = live.current.step;
    /* 撮れた写真: 皿の上で固まり、主人公の手の上へ */
    const e = print.current;
    const r = room.current;
    if (r && finder.current) {
      const f = stage.toScreen({ x: r.plate.x, y: r.plate.y - 8 });
      const w = SEAT4.plate * 1.5 * stage.scale();
      Object.assign(finder.current.style, { left: `${f.x.toFixed(1)}px`, top: `${f.y.toFixed(1)}px`, width: `${w.toFixed(1)}px`, height: `${(w * 0.86).toFixed(1)}px` });
    }
    /* 吹き出しの足は、戸口の店の人へ */
    const talkBox = talkEl.current;
    if (r && talkBox) {
      const x = Math.round(Math.max(22, Math.min(talkBox.offsetWidth - 42, stage.toScreen(r.keeper).x - talkBox.offsetLeft - 10)));
      if (x !== tail.current.x || talkBox !== tail.current.on) talkBox.style.setProperty("--ge-tail", `${x}px`);
      tail.current = { on: talkBox, x };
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
  const tail = useRef<{ on: HTMLElement | null; x: number }>({ on: null, x: -1 });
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
    /* 図鑑へ飛ぶ写真（`Fly4`）が着いてから場面を終える。知らせは場面の終わりで出るので、写真に「スフラキ +1」が隠れない */
    window.setTimeout(() => live.current.onEnd(ate), ate && dined?.first ? 1300 : 700);
  }
  useEffect(() => {
    if (step !== "show" || !dined || away) return;
    const id = window.setTimeout(() => leave(true), dined.first ? SHOW_MS.first : SHOW_MS.again);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 見せ始めてから数える
  }, [step, dined, away]);

  /* 問い・答え・ヒントで、吹き出しと木札の段が替わる。替わったら寄せ直す */
  const layout = step === "eat" ? `${ask.phase}:${ask.q?.i}:${ask.hint}:${!!oops}` : "";
  useLayoutEffect(() => {
    if (!layout) return void (fitted.current = null);
    askShot(fitted.current ? 300 : 420);
    const again = () => askShot(200);
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 段が替わったときだけ
  }, [layout]);

  /* ------------------------------------------------------------ 押すもの */
  /* 段が替わった直後の押しは読まない（続けて押した指で、最後の答え合わせと、料理の名前と星を読まずに飛ばさない） */
  const steady = useSteady4(`${step}:${step === "eat" ? `${ask.phase}:${ask.q?.i}` : ""}`);
  const go = usePress4(() => {
    if (step === "last") return void finish();
    if (ask.phase === "review") return ask.more ? ask.toNext() : void (steady() && finish());
    if (ask.picked.length) void ask.answer();
  });
  const shut = usePress4(snap);
  /* 皿と枠を押しても撮れる（目が行くのは皿で、下のボタンだけだと、押しても何も起きなかった） */
  const plate = usePress4(snap);
  const next = usePress4(() => step === "show" && steady() && leave(true));
  const stand = usePress4(() => leave(false));
  const q = step === "eat" ? ask.q : null;
  const one = q?.pick === 1;
  const word = !mark ? null : all ? (one ? "正解！" : "ぜんぶ正解！") : mark.pts > 0 ? "おしい！" : "ざんねん";
  /** 店の人の言葉。答えたあとは、合ったかどうかの1語と、配信の答え（まちがいを責める字は出さない） */
  const talk = q ? (mark ? q.hint : q.q) : step === "shoot" ? callOf4(shop.dish.id, shop.key) : null;
  const back = (): void | false => {
    if (step === "show") return leave(true);
    if (step === "sit" || step === "last" || leaving.current) return false;
    leave(false);
  };

  return (
    <div className="ge-meal" data-step={step} data-away={away ? "" : undefined}>
      {step !== "out" ? <InnerBack4 onClose={back} /> : null}
      {(step === "eat" || step === "shoot") && !away ? (
        <button type="button" className="ge-stand" aria-label="席を立つ" {...stand}>
          <Mark4 k="back" size={22} />
        </button>
      ) : null}
      {talk ? (
        <div ref={talkEl} className="ge-talk" data-review={mark ? "" : undefined} key={step === "shoot" ? "dish" : `${judged || q?.i}`} role="status">
          {step === "shoot" ? <b>お待たせしました</b> : word ? <b data-good={good ? "" : undefined} data-bad={good ? undefined : ""}>{word}</b> : null}
          <p>
            <Ph4 t={talk} />
          </p>
          {q && !mark ? <small data-hint={ask.hint ? "" : undefined}>{ask.hint ? <Ph4 t={q.hint} /> : q.pick === 1 ? "どれか1つ" : "当てはまるものを、ぜんぶ"}</small> : null}
          {/* 届かなかった知らせは、吹き出しの中（木札の段が多いと、木札の字に重なった） */}
          {oops && !mark ? (
            <small className="ge-oops" data-in="">
              <Ph4 t={oops} />
            </small>
          ) : null}
          {limit > 0 && q && !mark ? (
            <span className="ge-bar" aria-hidden="true">
              <span ref={bar} />
            </span>
          ) : null}
          {q && ask.phase === "ask" && !ask.hint ? (
            <button type="button" className="ge-hint-b" aria-label="ヒント" onClick={ask.openHint}>
              <Mark4 k="bulb" size={24} />
            </button>
          ) : null}
        </div>
      ) : null}
      {q ? (
        <section ref={askEl} className="ge-ask" data-review={mark ? "" : undefined} aria-live="polite">
          <ul className="ge-opts" key={q.i} data-one={q.pick === 1 ? "" : undefined}>
            {q.opts.map((t, i) => {
              const on = mark ? mark.picked.includes(i) : ask.picked.includes(i);
              const ok = !!mark?.right.includes(i);
              const state = mark ? (ok ? (on ? "hit" : "missed") : on ? "wrong" : "off") : on ? "on" : undefined;
              return (
                <li key={`${q.i}:${i}`}>
                  <button
                    type="button"
                    className="ge-opt"
                    data-state={state}
                    aria-pressed={on}
                    aria-label={mark ? `${t}（${ok ? (on || one ? "正解" : "これも正解") : on ? "ちがう" : "選んでいない"}）` : undefined}
                    disabled={!!mark || ask.waiting}
                    onClick={() => ask.toggle(i)}
                  >
                    <Ph4 t={t} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {(q || (step === "last" && oops)) && !away ? (
        <button type="button" className="play-act is-main ge-go" data-quick4="" disabled={!!q && (ask.waiting || (!mark && !ask.picked.length))} {...go}>
          <span>{!q ? "もう一度" : mark ? (ask.more ? "つぎへ" : "平らげる") : "これ！"}</span>
        </button>
      ) : null}
      {oops && !talk ? (
        <p className="ge-oops" role="status">
          <Ph4 t={oops} />
        </p>
      ) : null}
      {step === "shoot" ? (
        <>
          <button ref={finder} type="button" className="ge-finder" aria-label="写真を撮る" aria-hidden="true" tabIndex={-1} data-quick4="" {...plate}>
            <i />
            <i />
            <i />
            <i />
          </button>
          <button type="button" className="ge-shutter" aria-label="写真を撮る" data-quick4="" {...shut}>
            <Mark4 k="camera" size={34} />
          </button>
        </>
      ) : null}
      {step === "print" || step === "show" ? (
        <>
          {step === "print" ? <span className="ge-flash" aria-hidden="true" /> : null}
          <div ref={print} className="ge-print" data-step={step}>
            <img key={lost} src={photo} alt="" draggable={false} onError={again} />
          </div>
        </>
      ) : null}
      {step === "show" && dined ? (
        <>
          <button type="button" className="ge-next" aria-label="店を出る" {...next} />
          <Name4 name={brName4(shop.dish.name)} stars={dined.star} line={`${dayOf4(shop.dish.date)}の配信`} fresh={dined.first} />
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
