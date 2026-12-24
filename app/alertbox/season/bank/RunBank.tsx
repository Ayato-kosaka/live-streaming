/**
 * だるまの貯金箱（2027年1月〜の旅。#1936）。オーナー 2026-12-23「だるまの貯金箱とピポで行きましょう」
 * 「手前の背景が回ってたら疾走感あるかも！」。
 *
 * ## 形（寸法は `run.ts`、絵と色は `run.json`、絵の作り方は `tools/alert-theme/bank_jan2027.py`）
 *
 * - 下に大きな円の地面。ふちに立つ松・のぼり・小旗・門松が、円の中心まわりに左へ流れ続ける（1つずつ。止まらない）
 * - 真ん中やや左にだるま（いつも赤）。おなかの丸い窓に小判の山が下から上がり、走りに合わせて起き上がり小法師のように
 *   ころんころんと揺れる。ふだんは右の目がウインクで、**100% に届いた瞬間に右の目が開く**（ぽんと弾んで光る）。
 *   ときどきまばたきし、うれしいときは両目がにっこり（ウインクの線を左右に使う）。超えたら後ろが金色に光る
 * - ピポ（鏡もち・白い襟巻き・梅柄のちゃんちゃんこ。ポーズの絵を切り替えて動かす。`runner.ts`）が、だるまの前・後ろ・
 *   頭の上・両脇を駆け回る。何をするかは `runBrain.ts` のくじ
 * - ハートがピポの背中から後ろへ、絶え間なくぴょんぴょん跳ねる
 * - 字は地面の面の上に3行（旅の名前・いまの額・目標額）。何も前を横切らない
 *
 * ## アラート明け（SKILL.md 0「アラート明け」。豚・11月の城・12月のスノードームと同じ。#1478・§35.6）
 *
 * 前に出ていたときより額が増えて出直したら、ピポが足を止めて両手を上げ、アラートの面の真ん中から**共通のちゅ～る**
 * （`treat.ts`）が 3 本飛び込む → 持ったまま喜ぶ → 小判が前の額から今の額まで上がる。`alertPending` の扱いは
 * `XmasBank.tsx` と同じ。
 *
 * ## 大きさと重さ
 *
 * 場面は豚の 1.6 倍（`castleBox`。Dimensions の幅だけで決まる）。場面の外は切る。動かすのは transform と opacity だけ
 * （Web Animations）。rAF を回すのは小判が上がるあいだと数え上げだけ。頭に乗るときだけ、景色を1枚の箱ごと少し引く。
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RunBankDef, SeasonTheme, TextTone } from "../../themes";
import { loadImage, type LoadedImage } from "../useSeason";
import { useStableWindow } from "../useBoxSize";
import { EASE, Motion, range, type Rand } from "../rig/motion";
import { seededRandom } from "../plan";
import { outline } from "../ThemedGauge";
import { Runner } from "./runner";
import { initialRunBrain, nextRunAction, type RunAction, type RunTrick } from "./runBrain";
import {
  CATCH_SQUASH,
  SPARK_BG,
  SPARK_FRAMES,
  SPARK_MS,
  TREAT_EASING,
  TREAT_FLIGHT,
  TREAT_URL,
  TREATS,
  alertCenterIn,
  treatFlights,
  treatsLandBy,
} from "./treat";
import {
  COINS_WIDE,
  HEART,
  HEART_GAP,
  HEART_GAP_OVER,
  HEART_POOL,
  RIDE,
  RUN_LINE,
  RUN_TREAT,
  WIND,
  coinTop,
  greyClip,
  eyeOpen,
  eyeRects,
  groundTilt,
  heartFlights,
  orbit,
  readRunDef,
  runBox,
  runFiles,
  runLayout,
  runLevel,
  runOver,
  windowRect,
  type RunDef,
} from "./run";

type Props = {
  theme: SeasonTheme;
  def: RunBankDef;
  currentAmount: number;
  targetAmount: number;
  label: string;
  /** 出す前のアラートがあるか（あるあいだは額の増えを取っておき、アラート明けにちゅ～ると一緒に見せる） */
  alertPending: boolean;
  /** 部品が読めなかったときに出すもの（豚） */
  fallback: React.ReactNode;
};

type Loaded = { def: RunDef; imgs: Map<string, LoadedImage> };

/** 部品はページに1つずつ読む（アラートのたびに出直すので、毎回読み直さない） */
const cache = new Map<string, Promise<Loaded | null>>();

function loadParts(dir: string): Promise<Loaded | null> {
  const hit = cache.get(dir);
  if (hit) return hit;
  const p = (async () => {
    try {
      const res = await fetch(`${dir}/run.json`);
      if (!res.ok) return null;
      const def = readRunDef(await res.json());
      if (!def) return null;
      const files = runFiles(def);
      // ちゅ～るは季節の外の共通の絵（`treat.ts`）。部品と一緒に読み、同じ表に公開側のパスで置く（城・スノードームと同じ）
      const imgs = await Promise.all([...files.map((f) => `${dir}/${f}`), TREAT_URL].map((u) => loadImage(u)));
      if (!imgs.every(Boolean)) return null;
      return { def, imgs: new Map([...files, TREAT_URL].map((f, i) => [f, imgs[i]!])) };
    } catch {
      return null;
    }
  })();
  cache.set(dir, p);
  p.then((v) => {
    if (!v) cache.delete(dir);
  });
  return p;
}

export const RunBank: React.FC<Props> = (props) => {
  const [parts, setParts] = useState<Loaded | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadParts(props.def.dir).then((p) => {
      if (alive) setParts(p);
    });
    return () => {
      alive = false;
    };
  }, [props.def.dir]);
  // 読んでいる途中は何も出さない（豚を一瞬出してから差し替えると、ちらつく）
  if (parts === undefined) return null;
  if (parts === null) return <>{props.fallback}</>;
  return <RunScene {...props} parts={parts} />;
};

/**
 * 試し表示（`?preview=`）のときだけ効く、ピポの動きの決め方（城・スノードームの `previewPipo` と同じ書き方）。
 * - `pipoSeed=<数>`: くじの並び（同じ数なら同じ動き）
 * - `pipoAct=lap,ride,peek,run:2000`: 最初にこの順で動く。そのあとはくじ。城の名前も読み替える。
 *   `|` で区切ると、アラートが明けて出直すたびに次の組を使う（投げ銭が続く録画で、毎回ちがう動きを見せるため）
 */
let previewRound = 0;
function previewRun(): { seed: string | null; acts: RunAction[] } {
  if (typeof window === "undefined" || !window.location) return { seed: null, acts: [] };
  const q = new URLSearchParams(window.location.search);
  if (!q.get("preview")) return { seed: null, acts: [] };
  const NAMES: RunTrick[] = ["lap", "ride", "peek", "dash", "hop", "spin", "wash", "tilt", "nap", "joy"];
  const ALIAS: Record<string, RunTrick> = { flag: "joy", look: "peek", walk: "lap", dance: "joy", sleep: "nap", cheer: "joy" };
  const acts: RunAction[] = [];
  const rounds = (q.get("pipoAct") ?? "").split("|");
  for (const raw of rounds[Math.min(previewRound++, rounds.length - 1)].split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)) {
    const [k, v] = raw.split(":");
    const trick = NAMES.find((n) => n === k) ?? ALIAS[k];
    if (k === "run") acts.push({ kind: "run", ms: Number(v ?? 2000) || 2000 });
    else if (trick) acts.push({ kind: "trick", trick });
  }
  return { seed: q.get("pipoSeed"), acts };
}

/** 出直しをまたいで、前に見せていた額・溜まり具合・あふれを覚えておく（アラート明けに、前の額から上げるため） */
const shown = { amount: 0, level: 0, over: false, seen: false };

/** 試験のときだけ: 前に見せていた額を忘れる（ページを開き直したのと同じ） */
export function resetRunBankForTest() {
  shown.amount = 0;
  shown.level = 0;
  shown.over = false;
  shown.seen = false;
}

const fmt = (n: number) => `${Math.round(n).toLocaleString("ja-JP")}円`;

/** 豚と同じ字体（react-native-web の既定） */
const FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';

/** 動きが止められた（場面を組み直す・片づける）ことを伝える印 */
const STOP = Symbol("stop");

/** 小判が上がるあいだ・ダッシュのときの、地面が流れる速さの倍率 */
const DASH_RATE = 1.7;
/** だるまの揺れの片道（ms）と傾き（度）。走りの2歩で片道 */
const ROLL_MS = 640;
const ROLL_DEG = 8;
/** 小判の山が、窓の中でだるまの揺れに遅れて傾く（度） */
const SLOSH_DEG = 3.5;

/**
 * 重なり（奥から）。ピポは、だるまの後ろを抜けるときは `back`、丘のかげから顔を出すときは `under` へ回る。
 * ハートはだるまの後ろを通す: 走っているあいだ絶え間なく流れるので、手前だと小判の窓（溜まり具合）が隠れる
 */
const Z = { props: 1, under: 2, ground: 3, blades: 4, halo: 5, back: 6, hearts: 7, daruma: 8, dust: 9, front: 10 } as const;

/** 地面のふちの草の筋（円の面の上で、飾りと一緒に流れる。小さいのを数本だけ） */
const BLADES = 6;
const DUST = 8;

const RunScene: React.FC<Props & { parts: Loaded }> = ({ theme, parts, currentAmount, targetAmount, label, alertPending }) => {
  const { width: dimW } = useStableWindow();
  const box = runBox(dimW);
  const { def, imgs } = parts;
  const L = runLayout(box, def);
  const { W, H, daruma: D } = L;

  const level = runLevel(currentAmount, targetAmount);
  const over = runOver(currentAmount, targetAmount);
  const live = useRef({ level, amount: currentAmount, over });
  const pending = useRef(alertPending);
  pending.current = alertPending;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const amountRef = useRef<HTMLSpanElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const windRefs = useRef<(HTMLDivElement | null)[]>([]);
  const orbitRefs = useRef<(HTMLDivElement | null)[]>([]);
  // だるま: 影 → 傾く → 弾む → 絵
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const rollRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const hopRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const greyRef = useRef<HTMLDivElement | null>(null);
  const pileRef = useRef<HTMLDivElement | null>(null);
  /** 目の絵: 左の開いた目・左の閉じた目・右の開いた目・右の閉じた目 */
  const eyeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const eyeGlowRef = useRef<HTMLDivElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);
  const pipoRef = useRef<HTMLDivElement | null>(null);
  const heartRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dustRefs = useRef<(HTMLDivElement | null)[]>([]);
  const treatRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sparkRef = useRef<HTMLDivElement | null>(null);

  /** 場面の外から、溜まり具合と額を渡す口（場面を組み直さずに） */
  const api = useRef<{ setLevel: (lv: number, amount: number, ov: boolean) => void } | null>(null);

  useEffect(() => {
    const m = new Motion();
    let raf = 0;
    let countRaf = 0;
    let dead = false;
    let cur = shown.seen ? shown.level : 0;
    let curOver = shown.seen ? shown.over : false;
    let started = false;
    const fromAmount = shown.seen ? shown.amount : 0;
    const { level: lv0, amount: am0, over: ov0 } = live.current;
    /** アラート明け（前に出ていたときより額が増えて出直した）。ちゅ～るを飛ばす */
    const treatsIn = shown.seen && am0 > shown.amount;
    const fresh = !shown.seen || shown.amount !== am0;
    shown.seen = true;
    const host = hostRef.current;
    const setPhase = (p: string) => host?.setAttribute("data-run-phase", p);
    const pv = previewRun();
    const rand: Rand = pv.seed != null ? seededRandom(`run-pipo-${pv.seed}`) : Math.random;
    const wait = (ms: number) =>
      new Promise<void>((res, rej) => {
        if (dead) return rej(STOP);
        m.after(ms, res);
      });

    /* ---- 回る地面: 飾りを1つずつ、円の中心まわりに。止めない（小判が上がるあいだだけ速く） ---- */
    const loops: Animation[] = [];
    orbitRefs.current.forEach((el) => {
      if (!el) return;
      const [ms, delay] = [Number(el.dataset?.ms), Number(el.dataset?.delay)];
      const a = m.play(el, [{ transform: "rotate(45deg)" }, { transform: "rotate(-45deg)" }], { duration: ms, delay, iterations: Infinity, easing: "linear" });
      if (a) loops.push(a);
    });
    // 空を横切る速さの線（1周の前半で抜けて、後半は休む）
    WIND.forEach((w, i) => {
      const a = m.play(windRefs.current[i], [
        // 景色を引いているあいだも、枠の外まで抜けてから休む
        { transform: `translateX(${W * 1.35}px)`, opacity: 0.9 },
        { transform: `translateX(${-W * (w.len + 0.35)}px)`, opacity: 0.9, offset: 0.5 },
        { transform: `translateX(${-W * (w.len + 0.35)}px)`, opacity: 0 },
      ], { duration: w.ms, delay: -w.delay, iterations: Infinity, easing: "linear" });
      if (a) loops.push(a);
    });
    const setRate = (r: number) => loops.forEach((a) => (typeof a.updatePlaybackRate === "function" ? a.updatePlaybackRate(r) : (a.playbackRate = r)));

    /* ---- だるま ---- */
    const roll = rollRef.current;
    const hop = hopRef.current;
    /** 走りに合わせて、起き上がり小法師のようにころんころんと揺れて、1回ごとに小さく弾む */
    m.play(roll, [{ transform: `rotate(${-ROLL_DEG}deg)` }, { transform: `rotate(${ROLL_DEG}deg)` }], {
      duration: ROLL_MS, iterations: Infinity, direction: "alternate", easing: "ease-in-out",
    });
    m.play(hop, [
      { transform: "translateY(0px) scale(1.035, 0.965)", easing: EASE.up },
      { transform: `translateY(${(-H * 0.022).toFixed(2)}px) scale(0.985, 1.015)`, offset: 0.5, easing: EASE.down },
      { transform: "translateY(0px) scale(1.035, 0.965)" },
    ], { duration: ROLL_MS, iterations: Infinity });
    m.play(shadowRef.current, [{ transform: "scaleX(1)" }, { transform: "scaleX(0.92)", offset: 0.5 }, { transform: "scaleX(1)" }], { duration: ROLL_MS, iterations: Infinity, easing: "ease-in-out" });
    /** ぽんと1回大きく動く（揺れの外側の箱で。揺れは止めない） */
    const nudge = (frames: Keyframe[], ms: number) => m.play(tipRef.current, frames, { duration: ms });

    // 小判の山は、だるまの揺れに少し遅れて傾く（中で滑っているように見える）
    m.play(pileRef.current, [{ transform: `rotate(${SLOSH_DEG}deg)` }, { transform: `rotate(${-SLOSH_DEG}deg)` }], {
      duration: ROLL_MS, delay: -ROLL_MS * 1.72, iterations: Infinity, direction: "alternate", easing: "ease-in-out",
    });
    /** 小判がはずむ（山ごと、だんだん小さく） */
    const coinHop = () =>
      m.play(fillRef.current?.firstElementChild, [
        { transform: "translateY(0%)", easing: EASE.up },
        { transform: "translateY(-9%)", offset: 0.16, easing: EASE.down },
        { transform: "translateY(0%)", offset: 0.34, easing: EASE.up },
        { transform: "translateY(-5%)", offset: 0.48, easing: EASE.down },
        { transform: "translateY(0%)", offset: 0.63, easing: EASE.up },
        { transform: "translateY(-2.5%)", offset: 0.75, easing: EASE.down },
        { transform: "translateY(0%)", offset: 0.87 },
        { transform: "translateY(0%)" },
      ], { duration: 1150 });

    /* 目。ふだんは左が開いて右がウインク、100% で両方開く。`happy` のあいだは両方とも閉じた線（にっこり） */
    let eyeOn = eyeOpen(cur);
    let happy = 0;
    let blinking = false;
    const eyes = () => {
      const [lo, lc, ro, rc] = eyeRefs.current;
      const l = !happy && !blinking;
      const r = l && eyeOn;
      const vis = (el: HTMLDivElement | null | undefined, on: boolean) => el && (el.style.visibility = on ? "visible" : "hidden");
      vis(lo, l);
      vis(lc, !l);
      vis(ro, r);
      vis(rc, !r);
    };
    /** `ms` のあいだ、にっこりする */
    const smile = (ms: number) => {
      const id = ++happySeq;
      happy = id;
      eyes();
      m.after(ms, () => {
        if (happy !== id) return;
        happy = 0;
        eyes();
      });
    };
    let happySeq = 0;
    const blink = (ms: number, then?: () => void) => {
      blinking = true;
      eyes();
      m.after(ms, () => {
        blinking = false;
        eyes();
        // 開くときに、目が少し縦に伸びて戻る
        for (const i of [0, 2]) m.play(eyeRefs.current[i], [{ transform: "scale(1.06, 0.55)", easing: EASE.out }, { transform: "scale(1, 1)" }], { duration: 110 });
        then?.();
      });
    };
    const blinkLoop = () => {
      m.after(range(rand, 2200, 5200), () => {
        if (dead) return;
        if (!happy) blink(110, rand() < 0.25 ? () => m.after(130, () => !happy && blink(100)) : undefined);
        blinkLoop();
      });
    };
    blinkLoop();

    let halo: Animation | null = null;
    const setOverflow = (on: boolean) => {
      curOver = on;
      const g = haloRef.current;
      if (g) g.style.visibility = on ? "visible" : "hidden";
      halo?.cancel();
      halo = on
        ? m.play(g, [{ opacity: 0.6, transform: "scale(0.96)" }, { opacity: 1, transform: "scale(1.02)" }], { duration: 900, iterations: Infinity, direction: "alternate", easing: "ease-in-out" })
        : null;
    };
    /** 溜まり具合 `lv` に置く。右の目は 100% に届いた瞬間に開く */
    const place = (lv: number) => {
      cur = lv;
      const el = fillRef.current;
      if (el) {
        el.style.transform = `translateY(${coinTop(L, def, lv).toFixed(2)}px)`;
        el.style.visibility = lv > 0 ? "visible" : "hidden";
      }
      const gy = greyRef.current;
      if (gy) gy.style.clipPath = greyClip(def, lv);
      host?.setAttribute("data-run-level", lv.toFixed(4));
      const open = eyeOpen(lv);
      const pop = open && !eyeOn && started;
      eyeOn = open;
      eyes();
      if (pop) popEye();
    };
    /** 右の目が開く: ぽんと弾んで光り、だるまが跳ね、ハートが広がる */
    function popEye() {
      happy = 0;
      blinking = false;
      eyes();
      m.play(eyeRefs.current[2], [
        { transform: "scale(0)", easing: EASE.out },
        { transform: "scale(1.4)", offset: 0.35, easing: "ease-in-out" },
        { transform: "scale(0.88)", offset: 0.65, easing: "ease-in-out" },
        { transform: "scale(1)" },
      ], { duration: 620 });
      m.play(eyeGlowRef.current, [
        { opacity: 0, transform: "scale(0.3) rotate(0deg)" },
        { opacity: 1, transform: "scale(1.1) rotate(40deg)", offset: 0.25 },
        { opacity: 0.9, transform: "scale(0.9) rotate(80deg)", offset: 0.6 },
        { opacity: 0, transform: "scale(1.3) rotate(120deg)" },
      ], { duration: 1300, easing: "ease-out" });
      nudge([
        { transform: "translateY(0px) scale(1.08, 0.9)", easing: EASE.up },
        // 頭が枠の上の端で切れない高さまで
        { transform: `translateY(${(-H * 0.022).toFixed(1)}px) scale(0.98, 1.02)`, offset: 0.35, easing: EASE.down },
        { transform: "translateY(0px) scale(1.06, 0.94)", offset: 0.65, easing: EASE.back },
        { transform: "translateY(0px) scale(1, 1)" },
      ], 760);
      m.after(120, () => burst(5));
    }

    /** 溜まり具合を `to` まで上げる。**rAF はこのあいだだけ**回す */
    let tweenDone: (() => void) | null = null;
    const tween = (to: number, ms: number, ov: boolean) =>
      new Promise<void>((res0) => {
        cancelAnimationFrame(raf);
        tweenDone?.();
        tweenDone = res0;
        const fin = () => {
          if (tweenDone === res0) tweenDone = null;
          place(to);
          setOverflow(ov);
          res0();
        };
        const a = cur;
        if (Math.abs(to - a) < 1e-4) return fin();
        const t0 = performance.now();
        const step = (t: number) => {
          if (dead) return res0();
          const q = Math.min(1, (t - t0) / ms);
          if (q >= 1) return fin();
          place(a + (to - a) * (1 - Math.pow(1 - q, 3)));
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      });
    const countUp = (a: number, b: number, ms: number) => {
      const el = amountRef.current;
      if (!el) return;
      cancelAnimationFrame(countRaf);
      const t0 = performance.now();
      const step = (t: number) => {
        const q = Math.min(1, (t - t0) / ms);
        el.textContent = fmt(a + (b - a) * (1 - Math.pow(1 - q, 3)));
        if (q < 1) countRaf = requestAnimationFrame(step);
      };
      countRaf = requestAnimationFrame(step);
    };

    /* ---- 土ぼこり（着地・止まり際・走る足もと）: 用意した丸を使い回す ---- */
    let dustNext = 0;
    const puff = (x: number, y: number, dir: number, n: number) => {
      const gy = L.ground.top + (x - W / 2) ** 2 / (2 * L.ground.r) + Math.min(y, H * 0.022);
      for (let i = 0; i < n; i++) {
        const el = dustRefs.current[dustNext];
        dustNext = (dustNext + 1) % DUST;
        if (!el) continue;
        const dx = (dir === 0 ? (i - (n - 1) / 2) * 1.6 : dir * (0.8 + i * 0.6)) * W * 0.03 - W * 0.03;
        m.play(el, [
          { opacity: 0.9, transform: `translate(${x.toFixed(1)}px, ${gy.toFixed(1)}px) scale(0.45)` },
          { opacity: 0, transform: `translate(${(x + dx).toFixed(1)}px, ${(gy - H * 0.05).toFixed(1)}px) scale(1.4)` },
        ], { duration: 420 + i * 70, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" });
      }
    };

    /* ---- ピポ ---- */
    const kbox = pipoRef.current;
    const world = worldRef.current;
    let riding: Animation | null = null;
    const pipo = new Runner(
      m,
      L,
      def,
      (f) => imgs.get(f)!.url,
      kbox!,
      rand,
      (depth) => {
        if (kbox) kbox.style.zIndex = String(Z[depth]);
      },
      puff,
      {
        // 引いて見せるのは頭に乗るときだけ。軸は地面のいちばん高い所（字の場所は動かない）
        zoom(on, ms) {
          const [a, b] = on ? [1, RIDE.zoom] : [RIDE.zoom, 1];
          if (world) world.style.transform = `scale(${b})`;
          m.play(world, [{ transform: `scale(${a})` }, { transform: `scale(${b})` }], { duration: ms, easing: EASE.inOut });
        },
        landed() {
          nudge([{ transform: "scale(1, 1)", easing: EASE.out }, { transform: "scale(1.1, 0.86)", offset: 0.3, easing: EASE.back }, { transform: "scale(1, 1)" }], 420);
          coinHop();
          smile(700);
          burst(3);
        },
        // 足踏みのあいだは、だるまの傾きを足の置き場に合わせる（ふだんの揺れの上に重ねず、置き換える）
        sway(frames, ms) {
          riding = m.play(roll, frames.map((f) => ({ transform: `rotate(${f.deg}deg)`, offset: f.offset, easing: "ease-in-out" })), { duration: ms + 220, fill: "forwards" });
          m.play(hop, [{ transform: "none" }, { transform: "none" }], { duration: ms + 220 });
        },
        left() {
          riding?.cancel();
          riding = null;
          nudge([{ transform: "scale(1, 1)" }, { transform: "scale(0.94, 1.08)", offset: 0.4 }, { transform: "scale(1, 1)" }], 380);
        },
        brush(dir) {
          if (dir < 0) clearLeft();
          nudge([{ transform: "rotate(0deg)", easing: EASE.out }, { transform: `rotate(${dir * 5}deg)`, offset: 0.4, easing: "ease-in-out" }, { transform: `rotate(${-dir * 3}deg)`, offset: 0.7, easing: "ease-in-out" }, { transform: "rotate(0deg)" }], 900);
        },
      },
      imgs.get(TREAT_URL) ?? null
    );
    pipo.startLoops();
    pipo.startRun();

    /* ---- ハート: ピポの背中から絶え間なく、後ろへぴょんぴょん（赤と桃を交互に。絵の幅は変えず scale で大きさ） ---- */
    let heartNext = 0;
    /** 飛んでいるハートが左右どちらへ向かっているか（0 = 飛んでいない）と、薄くしているアニメ */
    const heartGo: number[] = [];
    const heartFade: (Animation | null)[] = [];
    /** これからピポが顔を出す左側へ向かっているハートを、先に薄くして消す（ハートは後ろを抜けるピポより手前なので、顔に重なる） */
    const clearLeft = () =>
      heartRefs.current.forEach((el, i) => {
        if (el && heartGo[i] < 0) heartFade[i] = m.play(el.firstElementChild, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: "forwards" });
      });
    const heartBase = W * HEART.size;
    function burst(n: number) {
      const from = pipo.hearts();
      for (const f of heartFlights(L, from, n, rand, from.dir)) {
        const i = heartNext;
        const el = heartRefs.current[i];
        heartNext = (heartNext + 1) % HEART_POOL;
        if (!el) continue;
        const k0 = f.size / heartBase;
        m.after(f.delay, () => {
          heartFade[i]?.cancel();
          heartFade[i] = null;
          heartGo[i] = Math.sign(f.keys[f.keys.length - 1].x - f.keys[0].x);
          el.style.visibility = "visible";
          const a = m.play(
            el,
            f.keys.map((k) => ({
              transform: `translate(${k.x.toFixed(1)}px, ${k.y.toFixed(1)}px) rotate(${k.r.toFixed(1)}deg) scale(${(k.s * k0).toFixed(3)})`,
              opacity: k.o,
              offset: k.t,
            })),
            { duration: f.ms, easing: "linear" }
          );
          const done = () => {
            heartGo[i] = 0;
            el.style.visibility = "hidden";
          };
          if (a) a.finished.then(done, done);
          else done();
        });
      }
    }
    // 1個ずつ、絶え間なく（ちゅ～るを受け取るあいだも止めない。いつ見ても3〜5個）
    const heartTick = () => {
      if (dead) return;
      burst(1);
      const [a, b] = curOver ? HEART_GAP_OVER : HEART_GAP;
      m.after(range(rand, a, b), heartTick);
    };

    const trick = async (t: RunTrick) => {
      setPhase(t);
      if (t === "lap") await pipo.lap();
      else if (t === "ride") await pipo.ride();
      else if (t === "peek") await pipo.peekOut();
      else if (t === "dash") {
        setRate(DASH_RATE);
        await pipo.dash();
        setRate(1);
      } else if (t === "hop") await pipo.jump();
      else if (t === "joy") {
        burst(3);
        smile(1500);
        await pipo.joy();
      } else await pipo.still(t);
      if (dead) throw STOP;
      setPhase("idle");
    };

    /* ---- アラート明け: 足を止めてちゅ～るを受け取る → 持ったまま喜ぶ → 小判が上がる
       （飛ばし方は `treat.ts`。城・スノードームの `treats` と同じ組み立て） ---- */
    const treats = async () => {
      setPhase("treats");
      const release = await pipo.reach();
      const hands = pipo.hands();
      // アラートの面の真ん中（額の字が出ていた所）。四角の左上からの px
      const start = alertCenterIn(host, { x: W / 2, y: -H });
      const flights = treatFlights(start, hands, {
        lift: H * 0.28,
        spread: { x: W * 0.36, y: H * 0.2 },
        endScale: RUN_TREAT.endScale,
        endAngle: RUN_TREAT.endAngle,
        rnd: seededRandom(`treats-${am0}`),
        n: treatRefs.current.length,
      });
      flights.forEach((f, i) => {
        const el = treatRefs.current[i];
        if (!el) return;
        m.after(f.delay, () => {
          el.style.visibility = "visible";
          const fly = m.play(el, f.frames, { duration: TREAT_FLIGHT, easing: TREAT_EASING });
          const done = () => {
            el.style.visibility = "hidden";
          };
          if (fly) fly.finished.then(done, done);
          else done();
        });
        // 受け取った瞬間: ピポがぽよん、手もとがきらっ
        m.after(f.delay + TREAT_FLIGHT - 30, () => {
          pipo.hold(true);
          pipo.bounce(CATCH_SQUASH, 200);
          const sk = sparkRef.current;
          if (sk) {
            sk.style.transform = `translate(${hands.x}px, ${hands.y}px)`;
            m.play(sk.firstElementChild, SPARK_FRAMES, { duration: SPARK_MS, easing: "ease-out" });
          }
        });
      });
      await wait(treatsLandBy(flights.length) + 120);
      release();
      burst(3);
      // 持ったまま喜ぶ。その途中から、だるまの窓の小判が前の額から今の額まで上がる
      const cheer = pipo.joy();
      await wait(620);
      setPhase("rise");
      setRate(DASH_RATE);
      nudge([{ transform: "scale(1, 1)", easing: EASE.out }, { transform: "scale(1.07, 0.93)", offset: 0.12, easing: EASE.back }, { transform: "scale(0.97, 1.04)", offset: 0.6, easing: "ease-in-out" }, { transform: "scale(1, 1)" }], 1300);
      coinHop();
      smile(eyeOpen(live.current.level) ? 700 : 1500);
      m.after(760, coinHop);
      started = true;
      const { level: lv, amount: am, over: ov } = live.current;
      shown.level = lv;
      shown.amount = am;
      shown.over = ov;
      countUp(fromAmount, am, 1200);
      await tween(lv, 1200, ov);
      await cheer;
      if (dead) throw STOP;
      setRate(1);
      pipo.hold(false);
      pipo.startRun();
      // 目が入ったら、もう1回喜ぶ
      if (eyeOpen(lv) && !eyeOpen(runLevel(fromAmount, targetAmount))) await trick("joy");
      setPhase("idle");
    };

    // 外から溜まり具合が変わったとき（場面は組み直さない）
    api.current = {
      setLevel(lv, amount, ov) {
        live.current = { level: lv, amount, over: ov };
        // アラートを出す前の増えは、アラート明けにちゅ～ると一緒に見せる（ここでは「前の額」を書き換えない）
        if (!started || (pending.current && amount > shown.amount)) return;
        cancelAnimationFrame(countRaf);
        shown.level = lv;
        shown.amount = amount;
        shown.over = ov;
        if (amountRef.current) amountRef.current.textContent = fmt(amount);
        void tween(lv, 420, ov);
      },
    };

    const main = async () => {
      // まず前の状態で場面を置いて、走り出す
      place(cur);
      setOverflow(curOver);
      m.after(120, heartTick);
      if (treatsIn) {
        if (amountRef.current) amountRef.current.textContent = fmt(fromAmount);
        await wait(260);
        await treats();
      } else if (fresh && (cur !== lv0 || curOver !== ov0)) {
        /* 初めて開いたとき: 0 から今の額まで、走りながら上げる（ちゅ～るは出さない） */
        if (amountRef.current) amountRef.current.textContent = fmt(fromAmount);
        await wait(300);
        started = true;
        countUp(fromAmount, am0, 1500);
        shown.level = lv0;
        shown.amount = am0;
        shown.over = ov0;
        await tween(lv0, 1500, ov0);
      } else {
        // 箱の大きさが変わって組み直したときは、続きから何事もなく
        if (amountRef.current) amountRef.current.textContent = fmt(am0);
        place(lv0);
        started = true;
        setOverflow(ov0);
        shown.level = lv0;
        shown.amount = am0;
        shown.over = ov0;
      }
      setPhase("idle");
      const brain = initialRunBrain(rand, curOver);
      const t0 = m.time();
      const forced = [...pv.acts];
      for (;;) {
        if (dead) return;
        brain.t = m.time() - t0;
        brain.overflow = curOver;
        const act = forced.shift() ?? nextRunAction(brain, rand);
        if (act.kind === "run") await pipo.ahead(act.ms);
        else await trick(act.trick);
      }
    };
    main().catch((e) => {
      if (e !== STOP) console.error(e);
    });

    return () => {
      dead = true;
      pipo.dispose();
      tweenDone?.();
      api.current = null;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(countRaf);
      m.dispose();
      if (world) world.style.transform = "";
      if (kbox) kbox.textContent = "";
    };
    // 場面は大きさと部品で組む。額の変化は api 経由で渡す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box.width, box.height, parts]);

  useEffect(() => {
    live.current = { level, amount: currentAmount, over };
    api.current?.setLevel(level, currentAmount, over);
  }, [level, currentAmount, over]);

  /* 字が地面からはみ出さないように縮める（描いた字の幅で測る。旅の名前が長いとき・額の桁が増えたとき） */
  const fitRefs = useRef<(HTMLDivElement | null)[]>([]);
  useLayoutEffect(() => {
    const fit = () => {
      fitRefs.current.forEach((el, i) => {
        if (!el) return;
        el.style.transform = "";
        // 1行目（旅の名前）は円のいちばん高い所なので、面の幅が狭い
        const max = L.text.w * (i === 0 ? 0.62 : 0.96);
        const w = el.offsetWidth;
        el.style.transform = w > max ? `scale(${(max / w).toFixed(4)})` : "";
      });
    };
    fit();
    let alive = true;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (alive) fit();
      });
    }
    return () => {
      alive = false;
    };
  }, [currentAmount, targetAmount, label, L.text.w]);

  const abs: React.CSSProperties = { position: "absolute", left: 0, top: 0 };
  const url = (f: string) => imgs.get(f)!.url;
  const img = (f: string, x: number, y: number, w: number, h: number, extra?: React.CSSProperties) => (
    <img
      src={url(f)}
      alt=""
      draggable={false}
      style={{ position: "absolute", left: x, top: y, width: w, height: h, pointerEvents: "none", userSelect: "none", ...extra }}
    />
  );
  const C = def.colors;
  const treatIm = imgs.get(TREAT_URL)!;
  const treatW = W * RUN_TREAT.w;
  const treatH = (treatIm.height / treatIm.width) * treatW;
  const tone = (t: TextTone, w: number): React.CSSProperties => ({ color: t.color, textShadow: outline(t.shadow, w) });
  const heartW = W * HEART.size;
  const heartH = (heartW * def.heart.size[1]) / def.heart.size[0];
  const eyes = eyeRects(L, def, "eye");
  const lids = eyeRects(L, def, "closed");
  const glow = eyes[1].w * 4.4;
  const win = windowRect(L, def);
  const glassW = win.w * 1.045;
  const pileW = win.w * COINS_WIDE;
  const pileH = (pileW * def.daruma.coinsSize[1]) / def.daruma.coinsSize[0];
  /** 目の絵1枚（`i` は `eyeRefs` の並び） */
  const eyeImg = (i: number, file: string, r: { x: number; y: number; w: number; h: number }, on: boolean, mirror = false) => (
    <div
      ref={(el) => {
        eyeRefs.current[i] = el;
      }}
      data-run-eye={["left", "left-closed", "right", "right-closed"][i]}
      style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, visibility: on ? "visible" : "hidden" }}
    >
      {img(file, 0, 0, r.w, r.h, mirror ? { transform: "scaleX(-1)" } : undefined)}
    </div>
  );
  /** 地面の面（見えている上のふちだけ。引いたときも端と下が切れない広さ） */
  const gw = W * 1.56;
  const gh = (H - L.ground.top) / RIDE.zoom + 2;
  const line = Math.max(1.6, H * 0.013);
  const at = (d: number) => `${(L.ground.r - d).toFixed(2)}px`;
  const dustR = W * 0.022;
  const font = (k: keyof typeof RUN_LINE, t: TextTone, w: number, role: string, weight: number, text: string, ref?: React.Ref<HTMLSpanElement>) => (
    <div
      key={role}
      ref={(el) => {
        fitRefs.current[role === "label" ? 0 : role === "amount" ? 1 : 2] = el;
      }}
      // 字の大きさは行（div）に付ける。中の span だけに付けると、行の高さが既定の 16px で決まって下へはみ出す
      style={{ transformOrigin: "50% 50%", fontSize: L.font[k], lineHeight: RUN_LINE[k] }}
    >
      <span ref={ref} data-ink="fill" data-ink-role={role} style={{ fontWeight: weight, ...tone(t, w) }}>
        {text}
      </span>
    </div>
  );

  return (
    <div ref={hostRef} data-run-bank="daruma" data-run-phase="idle" style={{ position: "relative", width: W, height: H }}>
      {/* 場面ぜんぶを豚の 1.6 倍の四角で切る */}
      <div style={{ ...abs, width: W, height: H, overflow: "hidden", pointerEvents: "none" }}>
        {/* 景色（頭に乗るときだけ、ごと少し引く） */}
        <div ref={worldRef} style={{ ...abs, width: W, height: H, transformOrigin: `${W / 2}px ${L.ground.top}px`, willChange: "transform" }}>
          {/* 空を横切る速さの線（明るい地でも暗い地でも見えるように、クリーム色に細い縁） */}
          {WIND.map((w, i) => (
            <div
              key={i}
              ref={(el) => {
                windRefs.current[i] = el;
              }}
              style={{ position: "absolute", zIndex: 0, left: 0, top: H * w.y, width: W * w.len, height: Math.max(1.6, H * 0.012), opacity: 0, borderRadius: 4, background: C.rim, boxShadow: "0 0 0 0.75px rgba(42,10,28,0.55)", willChange: "transform" }}
            />
          ))}
          {/* ふちに立つ飾り。足もとは地面の面に隠れる */}
          <div style={{ ...abs, zIndex: Z.props }}>
            {def.props.map((p, i) => {
              const o = orbit(L, p.size, H * p.h, H * 0.03, i, def.props.length);
              return (
                <div
                  key={p.file}
                  ref={(el) => {
                    orbitRefs.current[i] = el;
                  }}
                  data-run-orbit="prop"
                  data-ms={o.ms}
                  data-delay={o.delay}
                  style={{ position: "absolute", left: o.left, top: o.top, width: o.w, height: o.h, transformOrigin: o.origin, transform: "rotate(90deg)", willChange: "transform" }}
                >
                  {img(p.file, 0, 0, o.w, o.h)}
                </div>
              );
            })}
          </div>
          {/* 地面（単色の大きな円。上のふちに、クリームの縁と濃い線） */}
          <div
            style={{
              position: "absolute",
              zIndex: Z.ground,
              left: W / 2 - gw / 2,
              top: L.ground.top,
              width: gw,
              height: gh,
              background: `radial-gradient(circle at 50% ${L.ground.r.toFixed(2)}px, ${C.ground} 0, ${C.ground} ${at(line * 2.1)}, ${C.line} ${at(line * 2.1 - 0.6)}, ${C.line} ${at(line)}, ${C.rim} ${at(line - 0.6)}, ${C.rim} ${at(0.6)}, rgba(255,244,214,0) ${at(0)})`,
            }}
          />
          {/* 草の筋（面の上も一緒に流れて見える） */}
          <div style={{ ...abs, zIndex: Z.blades }}>
            {Array.from({ length: BLADES }, (_, i) => {
              const h = H * (i % 2 ? 0.014 : 0.018);
              const o = orbit(L, [i % 3 ? 11 : 17, 1.2], h, H * (0.05 + 0.014 * (i % 3)), i + 0.4, BLADES);
              return (
                <div
                  key={i}
                  ref={(el) => {
                    orbitRefs.current[def.props.length + i] = el;
                  }}
                  data-ms={o.ms}
                  data-delay={o.delay}
                  style={{ position: "absolute", left: o.left, top: o.top, width: o.w, height: o.h, transformOrigin: o.origin, transform: "rotate(90deg)", borderRadius: h, background: C.blade }}
                />
              );
            })}
          </div>
          {/* 100% を超えたときの、だるまの後ろの金の光 */}
          <div
            ref={haloRef}
            style={{
              position: "absolute",
              zIndex: Z.halo,
              // 枠の上の端で丸が切れない大きさまで
              left: D.x - D.w * 0.62,
              top: D.top + D.h * 0.5 - D.w * 0.62,
              width: D.w * 1.24,
              height: D.w * 1.24,
              visibility: "hidden",
              background: "radial-gradient(closest-side, rgba(255,214,90,1) 0, rgba(255,210,80,0.95) 80%, rgba(255,200,60,0) 100%)",
            }}
          />
          {/* だるま（底を軸に傾く） */}
          <div style={{ position: "absolute", zIndex: Z.daruma, left: D.left, top: D.top, width: D.w, height: D.h, transform: `rotate(${groundTilt(L, D.x).toFixed(2)}deg)`, transformOrigin: "50% 100%" }}>
            <div
              ref={shadowRef}
              style={{ position: "absolute", left: D.w * 0.18, top: D.h * 0.972, width: D.w * 0.68, height: D.h * 0.055, borderRadius: "50%", background: "rgba(24,52,14,0.5)" }}
            />
            <div ref={tipRef} style={{ ...abs, width: D.w, height: D.h, transformOrigin: "50% 98%" }}>
              <div ref={rollRef} style={{ ...abs, width: D.w, height: D.h, transformOrigin: "50% 98%" }}>
                <div ref={hopRef} data-run-daruma="1" style={{ ...abs, width: D.w, height: D.h, transformOrigin: "50% 98%", willChange: "transform" }}>
                  {/* 窓の奥: ガラスの地 → 小判の山。体の絵の窓は穴なので、丸く見えるのは体の側（ここは四角く切るだけ） */}
                  {img(def.daruma.glass, win.x + win.w / 2 - glassW / 2, win.y + win.h / 2 - glassW / 2, glassW, glassW)}
                  <div data-run-window="1" style={{ position: "absolute", left: win.x - 1, top: win.y - 1, width: win.w + 2, height: win.h + 2, overflow: "hidden" }}>
                    <div ref={fillRef} data-run-fill="1" style={{ position: "absolute", left: win.w / 2 + 1 - pileW / 2, top: 1, width: pileW, height: pileH, visibility: "hidden", willChange: "transform" }}>
                      <div style={{ ...abs, width: pileW, height: pileH }}>
                        <div ref={pileRef} style={{ ...abs, width: pileW, height: pileH, transformOrigin: "50% 30%" }}>
                          {img(def.daruma.coins, 0, 0, pileW, pileH)}
                        </div>
                      </div>
                    </div>
                  </div>
                  {img(def.daruma.body, 0, 0, D.w, D.h)}
                  {/* まだ溜まっていない所の灰色。額のぶんだけ下から外れて、赤が上がってくる */}
                  <div ref={greyRef} data-run-grey="1" style={{ ...abs, width: D.w, height: D.h }}>
                    {img(def.daruma.grey, 0, 0, D.w, D.h)}
                  </div>
                  {eyeImg(0, def.daruma.eye.file, eyes[0], true)}
                  {eyeImg(1, def.daruma.closed.file, lids[0], false, true)}
                  <div
                    ref={eyeGlowRef}
                    style={{
                      position: "absolute",
                      left: eyes[1].x + eyes[1].w / 2 - glow / 2,
                      top: eyes[1].y + eyes[1].h / 2 - glow / 2,
                      width: glow,
                      height: glow,
                      opacity: 0,
                      // 真ん中の白い光と、8本の光の筋
                      background: `radial-gradient(circle, rgba(255,255,255,1) 0 16%, rgba(255,240,150,0.95) 26%, rgba(255,214,70,0) 46%), repeating-conic-gradient(from -8deg, rgba(255,226,90,0.95) 0deg 10deg, rgba(255,226,90,0) 16deg 39deg, rgba(255,226,90,0.95) 45deg)`,
                      WebkitMaskImage: "radial-gradient(circle, #000 45%, transparent 70%)",
                      maskImage: "radial-gradient(circle, #000 45%, transparent 70%)",
                      borderRadius: "50%",
                    }}
                  />
                  {eyeImg(2, def.daruma.eye.file, eyes[1], false)}
                  {eyeImg(3, def.daruma.closed.file, lids[1], true)}
                </div>
              </div>
            </div>
          </div>
          {/* ハート（だるまの奥。小判の窓を隠さない） */}
          <div style={{ ...abs, zIndex: Z.hearts }}>
            {Array.from({ length: HEART_POOL }, (_, i) => (
              <div
                key={i}
                ref={(el) => {
                  heartRefs.current[i] = el;
                }}
                style={{ ...abs, width: 0, height: 0, visibility: "hidden" }}
              >
                {img(def.heart.files[i % def.heart.files.length], -heartW / 2, -heartH / 2, heartW, heartH)}
              </div>
            ))}
          </div>
          {/* 土ぼこり */}
          <div style={{ ...abs, zIndex: Z.dust }}>
            {Array.from({ length: DUST }, (_, i) => (
              <div
                key={i}
                ref={(el) => {
                  dustRefs.current[i] = el;
                }}
                style={{ position: "absolute", left: -dustR, top: -dustR, width: dustR * 2, height: dustR * 2, opacity: 0, borderRadius: "50%", background: "radial-gradient(closest-side, rgba(255,250,236,1) 55%, rgba(236,226,196,0.7) 80%, rgba(236,226,196,0))" }}
              />
            ))}
          </div>
          {/* ピポ（ポーズの絵。組むのは `Runner`） */}
          <div ref={pipoRef} data-run-pipo="1" style={{ ...abs, zIndex: Z.front }} />
        </div>
      </div>
      {/* 字（地面の面の上に3行）。3つとも縁取り付きで、半透明にしない */}
      <div
        style={{
          position: "absolute",
          left: L.text.x,
          top: L.text.y,
          width: L.text.w,
          height: L.text.h,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-start",
          fontFamily: FONT,
          whiteSpace: "nowrap",
          pointerEvents: "none",
        }}
      >
        {font("label", theme.text.bottom, Math.max(1.2, W * 0.0052), "label", 900, label)}
        {font("amount", theme.text.center, Math.max(1.4, W * 0.0075), "amount", 900, fmt(currentAmount), amountRef)}
        {font("target", theme.text.top, Math.max(1.2, W * 0.0052), "target", 800, `目標 ${fmt(targetAmount)}`)}
      </div>
      {/* ちゅ～る（アラート明けだけ。飛ぶあいだは四角の外を通ってよい）と、受け取った所のきらっ */}
      {Array.from({ length: TREATS }, (_, i) => (
        <div
          key={`t${i}`}
          ref={(el) => {
            treatRefs.current[i] = el;
          }}
          style={{ ...abs, width: 0, height: 0, visibility: "hidden", pointerEvents: "none" }}
        >
          {img(TREAT_URL, -treatW / 2, -treatH / 2, treatW, treatH)}
        </div>
      ))}
      <div ref={sparkRef} style={{ ...abs, width: 0, height: 0, pointerEvents: "none" }}>
        <div style={{ position: "absolute", left: -W * 0.05, top: -W * 0.05, width: W * 0.1, height: W * 0.1, opacity: 0, borderRadius: "50%", background: SPARK_BG }} />
      </div>
    </div>
  );
};
