/**
 * 走るピポの貯金箱（2027年1月〜の旅。#1936。オーナー 2026-12-21）。
 *
 * > 疾走感みたいなのが欲しい。TikTok のウィジェットでよく見る、犬みたいなのが走ってて、そこにハートがピョンピョン出るとか、
 * > 動きがあって可愛らしい。貯金箱は貯金箱であって、ピポが動き回ってて、疾走感があって可愛らしいオブジェクトで、
 * > しっかり投げ銭の目標が書いてあって、今いくら溜まってるのかが分かればいい
 *
 * ## 形（寸法は `run.ts`、絵と色は `run.json`）
 *
 * - 横長の**道**（帯）が貯金箱の本体。塗りが いまの額 / 目標額。帯の右の端に**ゴールの札**（上に貯金箱の口の付いた台）が
 *   柱で立ち、旅の名前と目標額を載せる。いまの額は帯の中（いちばん大きい字）
 * - ピポは**塗りの先頭**で走る: 4コマの足（1コマ 70ms）・浮いたコマで体が上がる弾み・前傾。後ろに白から金の先細りの
 *   速さの線（明るい地でも暗い地でも見える縁付き）、足もとに土けむり。ピポの後ろを**沿道**（松・のぼり・応援の小旗・
 *   門松、遠くに富士）が左へ流れ、足もとの目印（小石・草）と塗りの縞も流れる（その場で走っていても進んで見える）。
 *   ハートは**絶え間なく**（0.27〜0.33 秒おき）背中から出て、弧を描いて後ろへ2回跳ねる（いつ見ても3〜5個。赤と桃を
 *   交互に、大きさをばらす。100% を超えたら間を少し詰める。字には重ねない）
 * - ときどきの出来事（`runBrain.ts` のくじ。同じ芸を続けない。止まりきらない）: 一気に加速して前へ出る・小さく跳ぶ・
 *   振り返って手を振る・ゴールの札を見上げる（札がきらっと光る）・100% を超えたらバンザイで跳ねる
 * - 100% を超えたら塗りが金色に変わり、札のまわりが金色に光る（100% ちょうどと違って見える）
 *
 * ## アラート明け（SKILL.md 0「アラート明け」。豚・11月の城・12月のスノードームと同じ。#1478・§35.6）
 *
 * 前に出ていたときより額が増えて出直したら、ピポが足を止めて両手を出し（`catch`）、アラートの面の真ん中から
 * **共通のちゅ～る**（`treat.ts`）が 3 本飛び込む → バンザイ（ハートがぽんと出る）→ ピポが加速して走りながら、
 * 帯が前の額から今の額まで伸びる（約 2.8 秒）。`alertPending` の扱いは `XmasBank.tsx` と同じ。
 *
 * ## 大きさと重さ
 *
 * 場面は豚の 1.6 倍（`castleBox`。Dimensions の幅だけで決まる）。道・札・ピポ・ハート・線・けむりは場面から出さない
 * （`run.ts` の関数が決め、`__tests__/run.test.ts` が確かめる。念のため場面で切る）。動かすのは transform と opacity だけ
 * （Web Animations）。rAF を回すのは帯が伸びるあいだと数え上げだけ。無限に回る層は、足4枚・弾み・線3本・けむり3つ・
 * 地面の目印1枚・沿道2枚・塗りの縞1枚（どれも小さい）。ハートは飛ぶあいだだけ（同時に 4〜6 個）。大きさは絵の幅を
 * 変えずに transform の scale で決める（飛ぶたびに寸法を書き換えない）。ピポの絵は出す大きさの約 2.6 倍、ハートは約 2 倍の絵を使う。
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RunBankDef, SeasonTheme, TextTone } from "../../themes";
import { loadImage, type LoadedImage } from "../useSeason";
import { useStableWindow } from "../useBoxSize";
import { EASE, Motion, range, type Rand } from "../rig/motion";
import { seededRandom } from "../plan";
import { outline } from "../ThemedGauge";
import { initialRunBrain, nextRunAction, TRICK_MS, type RunAction, type RunTrick } from "./runBrain";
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
  BOB,
  BOB_PHASE,
  DASH_LINES,
  GROUND_SPEED,
  GROUND_TILE,
  HEART,
  HEART_GAP,
  HEART_GAP_OVER,
  HEART_POOL,
  LEAN,
  LINES,
  POSE_LEAN,
  RUN_FRAMES,
  RUN_POSES,
  RUN_TREAT,
  SIGN_LINE,
  STEP_MS,
  WAVE_SWAY,
  dustPuffs,
  fillWidth,
  frameKeys,
  heartFlights,
  hopLift,
  isRunFrame,
  pipoXAt,
  readRunDef,
  roadsideBand,
  runBox,
  runFiles,
  runLayout,
  runLevel,
  runOver,
  runTreatIn,
  spriteSize,
  surgeAt,
  trailLines,
  type RunDef,
  type RunPose,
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
      // ちゅ～るは季節の外の共通の絵（`treat.ts`）。道の部品と一緒に読み、同じ表に公開側のパスで置く（城・スノードームと同じ）
      const urls = [...files.map((f) => `${dir}/${f}`), TREAT_URL];
      const imgs = await Promise.all(urls.map((u) => loadImage(u)));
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
 * - `pipoAct=dash,hop,wave,lookUp,cheer,run:2000`: 最初にこの順で動く。そのあとはくじ。
 *   城の名前も読み替える（flag → wave・look → lookUp・walk → dash・dance → cheer。座る・眠るは持たないので飛ばす）
 */
function previewRun(): { seed: string | null; acts: RunAction[] } {
  if (typeof window === "undefined" || !window.location) return { seed: null, acts: [] };
  const q = new URLSearchParams(window.location.search);
  if (!q.get("preview")) return { seed: null, acts: [] };
  const ALIAS: Record<string, RunTrick> = {
    dash: "dash",
    hop: "hop",
    wave: "wave",
    lookup: "lookUp",
    cheer: "cheer",
    flag: "wave",
    look: "lookUp",
    walk: "dash",
    dance: "cheer",
  };
  const acts: RunAction[] = [];
  for (const raw of (q.get("pipoAct") ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
    const [k, v] = raw.split(":");
    if (k === "run") acts.push({ kind: "run", ms: Number(v ?? 2000) || 2000 });
    else if (ALIAS[k.toLowerCase()]) acts.push({ kind: "trick", trick: ALIAS[k.toLowerCase()] });
  }
  return { seed: q.get("pipoSeed"), acts };
}

/** 出直しをまたいで、前に見せていた額・溜まり具合・あふれを覚えておく（アラート明けに、前の額から伸ばすため） */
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

/** 沿道の両の端を溶かす（四角の端で松がぶつ切りに見えない） */
const ROAD_FADE = "linear-gradient(90deg, rgba(0,0,0,0) 0%, #000 7%, #000 93%, rgba(0,0,0,0) 100%)";
/** 速さの線の形（右＝背中の側が太く、左の尾へ細る） */
const LINE_EDGE = "polygon(0% 34%, 92% 0%, 100% 50%, 92% 100%, 0% 66%)";
const LINE_CORE = "polygon(0% 40%, 90% 0%, 100% 50%, 90% 100%, 0% 60%)";

/** 動きが止められた（場面を組み直す・片づける）ことを伝える印 */
const STOP = Symbol("stop");

/** ダッシュ・帯が伸びるあいだの速さ（足・線・地面の流れ） */
const DASH_RATE = 1.8;

const RunScene: React.FC<Props & { parts: Loaded }> = ({ theme, parts, currentAmount, targetAmount, label, alertPending }) => {
  const { width: dimW } = useStableWindow();
  const box = runBox(dimW);
  const { def, imgs } = parts;
  const L = runLayout(box, def);
  const W = L.W;

  const level = runLevel(currentAmount, targetAmount);
  const over = runOver(currentAmount, targetAmount);
  const live = useRef({ level, amount: currentAmount, over });
  const pending = useRef(alertPending);
  pending.current = alertPending;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const amountRef = useRef<HTMLSpanElement | null>(null);
  // 帯
  const fillRef = useRef<HTMLDivElement | null>(null);
  const overFillRef = useRef<HTMLDivElement | null>(null);
  const stripesRef = useRef<HTMLDivElement | null>(null);
  const groundRef = useRef<HTMLDivElement | null>(null);
  const roadRefs = useRef<(HTMLDivElement | null)[]>([]);
  // 線・けむり（ピポの x に置く）
  const trailRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dustRefs = useRef<(HTMLDivElement | null)[]>([]);
  const heartRefs = useRef<(HTMLDivElement | null)[]>([]);
  // ピポ: 位置 → 前へ出る（ダッシュ）→ 傾き → 左右 → 体（弾む・跳ぶ・縮む）→ 絵
  const actorRef = useRef<HTMLDivElement | null>(null);
  const surgeRef = useRef<HTMLDivElement | null>(null);
  const leanRef = useRef<HTMLDivElement | null>(null);
  const flipRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const poseRefs = useRef<Partial<Record<RunPose, HTMLImageElement | null>>>({});
  // 札
  const glowRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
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
    const tr = (x: number, y: number) => `translate(${x}px, ${y}px)`;
    const pv = previewRun();
    const rand: Rand = pv.seed != null ? seededRandom(`run-pipo-${pv.seed}`) : Math.random;

    const anim = (el: Element | null | undefined, frames: Keyframe[], opts: KeyframeAnimationOptions) =>
      new Promise<void>((res, rej) => {
        if (dead) return rej(STOP);
        const a = m.play(el, frames, opts);
        if (!a) return res();
        a.finished.then(() => res(), () => rej(STOP));
      });
    const wait = (ms: number) =>
      new Promise<void>((res, rej) => {
        if (dead) return rej(STOP);
        m.after(ms, res);
      });

    /* ---- 速さ: ずっと回る層は全部この速さで回す（ダッシュ・帯が伸びるあいだは速く） ---- */
    let rate = 1;
    const loops = new Set<Animation>();
    const loop = (el: Element | null | undefined, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
      const a = m.play(el, frames, { ...opts, iterations: Infinity });
      if (!a) return null;
      a.playbackRate = rate;
      loops.add(a);
      const drop = () => loops.delete(a);
      a.addEventListener("cancel", drop);
      return a;
    };
    const setRate = (r: number) => {
      rate = r;
      loops.forEach((a) => {
        if (typeof a.updatePlaybackRate === "function") a.updatePlaybackRate(r);
        else a.playbackRate = r;
      });
    };

    /* ---- 帯 ---- */
    const fill = fillRef.current;
    /** 溜まり具合 `lv` に置く（塗りと、塗りの先頭を走るピポ） */
    const place = (lv: number) => {
      cur = lv;
      const fw = fillWidth(L, lv);
      if (fill) {
        fill.style.transform = `translateX(${(fw - L.bar.w).toFixed(2)}px)`;
        fill.style.visibility = fw > 0 ? "visible" : "hidden";
      }
      placePipo(pipoXAt(def, L, lv));
    };
    /** 100% を超えた: 塗りが金色に、札のまわりが金色に光る */
    let glowLoop: Animation | null = null;
    const setOverflow = (on: boolean, animate: boolean) => {
      if (on === curOver && (glowLoop || !on)) return;
      curOver = on;
      const of = overFillRef.current;
      if (of) of.style.visibility = on ? "visible" : "hidden";
      glowLoop?.cancel();
      glowLoop = null;
      const g = glowRef.current;
      if (g) g.style.visibility = on ? "visible" : "hidden";
      if (!on) return;
      if (animate) m.play(of, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "ease-out" });
      glowLoop = m.play(g, [{ opacity: 0.55, transform: "scale(0.97)" }, { opacity: 1, transform: "scale(1.02)" }, { opacity: 0.55, transform: "scale(0.97)" }], {
        duration: 1800,
        iterations: Infinity,
        easing: "ease-in-out",
      });
    };

    /** 溜まり具合を `to` まで伸ばす。**rAF はこのあいだだけ**回す。ピポは塗りの先頭について走る */
    let tweenDone: (() => void) | null = null;
    const tween = (to: number, ms: number, ov: boolean) =>
      new Promise<void>((res0) => {
        cancelAnimationFrame(raf);
        tweenDone?.();
        tweenDone = res0;
        const res = () => {
          if (tweenDone === res0) tweenDone = null;
          res0();
        };
        const a = cur;
        const t0 = performance.now();
        const step = (t: number) => {
          if (dead) return res();
          const q = Math.min(1, (t - t0) / ms);
          place(a + (to - a) * (1 - Math.pow(1 - q, 3)));
          if (q < 1) raf = requestAnimationFrame(step);
          else {
            setOverflow(ov, true);
            layTrail();
            res();
          }
        };
        if (Math.abs(to - a) < 1e-4) {
          place(to);
          setOverflow(ov, true);
          layTrail();
          return res();
        }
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

    /* ---- ずっと流れるもの: 塗りの縞・足もとの目印 ---- */
    const tile = W * GROUND_TILE;
    loop(groundRef.current, [{ transform: "translateX(0px)" }, { transform: `translateX(${-tile}px)` }], {
      duration: (tile / (W * GROUND_SPEED)) * 1000,
      easing: "linear",
    });
    // 沿道（遠い富士はゆっくり、近い松・のぼり・小旗は速く）
    (["far", "near"] as const).forEach((which, i) => {
      const b = roadsideBand(def, L, which);
      loop(roadRefs.current[i], [{ transform: "translateX(0px)" }, { transform: `translateX(${(-b.tile).toFixed(2)}px)` }], {
        duration: b.ms,
        easing: "linear",
      });
    });
    const stripe = L.bar.h * 0.62;
    loop(stripesRef.current, [{ transform: "translateX(0px) skewX(-24deg)" }, { transform: `translateX(${stripe}px) skewX(-24deg)` }], {
      duration: 300,
      easing: "linear",
    });

    /* ---- ピポ ---- */
    const actor = actorRef.current!;
    const trail = trailRef.current!;
    const body = bodyRef.current!;
    const lean = leanRef.current!;
    const flip = flipRef.current!;
    let px = pipoXAt(def, L, cur);
    /** 線・けむりを置いた x（ピポがそこから動いたぶんだけ、層ごとずらす） */
    let laidX = px;
    function placePipo(x: number) {
      px = x;
      if (actor) actor.style.transform = tr(x, L.ground);
      if (trail) trail.style.transform = `translateX(${(x - laidX).toFixed(2)}px)`;
    }
    const show = (p: RunPose | "run") => {
      for (const name of RUN_POSES) {
        const el = poseRefs.current[name];
        if (!el) continue;
        const on = p === "run" ? isRunFrame(name) : name === p;
        el.style.visibility = on ? "visible" : "hidden";
      }
      const pose: RunPose = p === "run" ? "run0" : p;
      lean.style.transform = `rotate(${POSE_LEAN[pose]}deg)`;
      flip.style.transform = `scaleX(${pose === "wave" ? -1 : 1})`;
    };
    /** 足の入れ替えと、1歩ごとの弾み。跳ぶ・受け取るあいだは止める（体の動きと取り合わない） */
    let legs: (Animation | null)[] = [];
    let bob: Animation | null = null;
    const setRunning = (legsOn: boolean, bobOn = legsOn) => {
      legs.forEach((a) => a?.cancel());
      legs = [];
      bob?.cancel();
      bob = null;
      if (legsOn) {
        // 走りの1周（4コマ）は2歩ぶん。コマ i は 1周の i/N〜(i+1)/N のあいだだけ見せる（止めると最初のコマに戻る）
        const opt = { duration: STEP_MS * 2, easing: "linear" };
        legs = RUN_FRAMES.map((name, i) => loop(poseRefs.current[name], frameKeys(i, RUN_FRAMES.length), opt));
      }
      // 弾みの山を、足が地面を離れたコマ（run1・run3）の真ん中に合わせる（足と同時に始めて `BOB_PHASE` ずらす）
      if (bobOn)
        bob = loop(body, [
          { transform: "translateY(0px) scale(1.05, 0.94)", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
          { transform: `translateY(${(-L.H * BOB).toFixed(2)}px) scale(0.97, 1.04)`, offset: 0.5, easing: "cubic-bezier(0.6, 0, 0.8, 0.4)" },
          { transform: "translateY(0px) scale(1.05, 0.94)" },
        ], { duration: STEP_MS, delay: legsOn ? -BOB_PHASE * STEP_MS : 0, easing: "linear" });
    };

    /** 線・けむりを、いまのピポの x に置き直す（線の長さは左の端までの空きで変わる）。動き出しと、帯が伸び終わったとき */
    let trailLoops: (Animation | null)[] = [];
    let extraOn = false;
    function layTrail() {
      laidX = px;
      if (trail) trail.style.transform = "translateX(0px)";
      trailLoops.forEach((a) => a?.cancel());
      trailLoops = [];
      const lines = trailLines(def, L, px);
      lines.forEach((ln, i) => {
        const el = lineRefs.current[i];
        if (!el) return;
        el.style.left = `${ln.x - ln.len}px`;
        el.style.top = `${ln.y - ln.h / 2}px`;
        el.style.width = `${ln.len}px`;
        el.style.height = `${ln.h}px`;
        el.style.visibility = ln.len > 2 && (i < LINES || extraOn) ? "visible" : "hidden";
        if (i >= LINES && !extraOn) return;
        trailLoops.push(
          // すぐ伸びて、しばらくはっきり見えたまま流れ、尾へ縮んで消える（止め絵でも線が見える）
          loop(el, [
            { opacity: 0, transform: "translateX(0px) scaleX(0.4)" },
            { opacity: 1, transform: `translateX(${(-ln.travel * 0.2).toFixed(2)}px) scaleX(1)`, offset: 0.18 },
            { opacity: 1, transform: `translateX(${(-ln.travel * 0.65).toFixed(2)}px) scaleX(0.9)`, offset: 0.68 },
            { opacity: 0, transform: `translateX(${(-ln.travel).toFixed(2)}px) scaleX(0.55)` },
          ], { duration: ln.ms, delay: ln.delay, easing: "linear" })
        );
      });
      dustPuffs(def, L, px).forEach((d, i) => {
        const el = dustRefs.current[i];
        if (!el) return;
        el.style.left = `${d.x - d.r}px`;
        el.style.top = `${d.y - d.r}px`;
        el.style.width = `${d.r * 2}px`;
        el.style.height = `${d.r * 2}px`;
        trailLoops.push(
          loop(el, [
            { opacity: 0.85, transform: "translate(0px, 0px) scale(0.45)" },
            { opacity: 0, transform: `translate(${d.dx.toFixed(2)}px, ${d.dy.toFixed(2)}px) scale(${d.grow})` },
          ], { duration: d.ms, delay: d.delay, easing: "ease-out" })
        );
      });
    }
    /** ダッシュの線を足す・外す */
    const extraLines = (on: boolean) => {
      if (on === extraOn) return;
      extraOn = on;
      layTrail();
    };

    /* ---- ハート: 背中の上から絶え間なく、弧を描いて後ろへぴょんぴょん（赤と桃を交互に。絵の幅は変えず scale で大きさ） ---- */
    let heartNext = 0;
    const run0 = spriteSize(def, W, "run0");
    const heartBase = W * HEART.size;
    const burst = (n: number) => {
      const from = { x: px - run0.w * 0.22, y: L.ground - run0.h * 0.72 };
      const flights = heartFlights(L, from, n, rand);
      for (const f of flights) {
        const el = heartRefs.current[heartNext];
        heartNext = (heartNext + 1) % HEART_POOL;
        if (!el) continue;
        const k0 = f.size / heartBase;
        m.after(f.delay, () => {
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
            el.style.visibility = "hidden";
          };
          if (a) a.finished.then(done, done);
          else done();
        });
      }
    };
    // 1個ずつ、絶え間なく（ちゅ～るを受け取るあいだも止めない。いつ見ても3〜5個）
    const heartTick = () => {
      if (dead) return;
      burst(1);
      const [a, b] = curOver ? HEART_GAP_OVER : HEART_GAP;
      m.after(range(rand, a, b), heartTick);
    };

    /* ---- 出来事（くじ） ---- */
    const dash = async () => {
      setPhase("dash");
      extraLines(true);
      setRate(DASH_RATE);
      const s = surgeAt(def, L, px);
      const ms = TRICK_MS.dash;
      m.play(surgeRef.current, [
        { transform: "translateX(0px)" },
        { transform: `translateX(${s.toFixed(2)}px)`, offset: 0.35, easing: "ease-in-out" },
        { transform: `translateX(${s.toFixed(2)}px)`, offset: 0.7, easing: "ease-in-out" },
        { transform: "translateX(0px)" },
      ], { duration: ms, easing: "ease-out" });
      await anim(lean, [
        { transform: `rotate(${LEAN.run}deg)` },
        { transform: `rotate(${LEAN.dash}deg)`, offset: 0.2 },
        { transform: `rotate(${LEAN.dash}deg)`, offset: 0.75 },
        { transform: `rotate(${LEAN.run}deg)` },
      ], { duration: ms, easing: "ease-in-out" });
      setRate(1);
      extraLines(false);
    };
    /** 跳ぶ（`pose` jump は小さく跳ぶ、cheer はバンザイで跳ねる）。着地でハートがぽんと出る */
    const hop = async (pose: "jump" | "cheer", times: number, hearts: number) => {
      setRunning(false);
      show(pose);
      const lift = hopLift(def, L, pose);
      const per = pose === "jump" ? 600 : 560;
      await anim(body, [
        { transform: "translateY(0px) scale(1, 1)" },
        { transform: "translateY(0px) scale(1.07, 0.9)", offset: 0.15 },
        { transform: `translateY(${(-lift).toFixed(2)}px) scale(0.96, 1.05)`, offset: 0.5 },
        { transform: "translateY(0px) scale(1.06, 0.92)", offset: 0.85 },
        { transform: "translateY(0px) scale(1, 1)" },
      ], { duration: per, iterations: times, easing: "ease-in-out" });
      if (hearts) burst(hearts);
      show("run");
      setRunning(true);
    };
    const wave = async () => {
      setPhase("wave");
      setRunning(false, true);
      show("wave");
      await anim(lean, [
        { transform: "rotate(0deg)" },
        { transform: `rotate(${-WAVE_SWAY}deg)`, offset: 0.2 },
        { transform: `rotate(${WAVE_SWAY}deg)`, offset: 0.45 },
        { transform: `rotate(${-WAVE_SWAY}deg)`, offset: 0.7 },
        { transform: "rotate(0deg)" },
      ], { duration: TRICK_MS.wave, easing: "ease-in-out" });
      show("run");
      setRunning(true);
    };
    const lookUp = async () => {
      setPhase("lookUp");
      // 見上げたところで、札がきらっと光る
      m.after(TRICK_MS.lookUp * 0.3, () => {
        const g = glowRef.current;
        if (!g || curOver) return;
        g.style.visibility = "visible";
        const a = m.play(g, [{ opacity: 0, transform: "scale(0.9)" }, { opacity: 1, transform: "scale(1.03)", offset: 0.35 }, { opacity: 0, transform: "scale(1)" }], {
          duration: 900,
          easing: "ease-out",
        });
        const done = () => {
          if (!curOver) g.style.visibility = "hidden";
        };
        if (a) a.finished.then(done, done);
        m.play(boardRef.current, [{ transform: "rotate(0deg)" }, { transform: "rotate(-2.5deg)", offset: 0.3 }, { transform: "rotate(2deg)", offset: 0.6 }, { transform: "rotate(0deg)" }], {
          duration: 700,
          easing: "ease-in-out",
        });
      });
      await anim(lean, [
        { transform: `rotate(${LEAN.run}deg)` },
        { transform: `rotate(${LEAN.lookUp}deg)`, offset: 0.25 },
        { transform: `rotate(${LEAN.lookUp}deg)`, offset: 0.75 },
        { transform: `rotate(${LEAN.run}deg)` },
      ], { duration: TRICK_MS.lookUp, easing: "ease-in-out" });
    };
    const trick = async (t: RunTrick) => {
      if (t === "dash") await dash();
      else if (t === "hop") {
        setPhase("hop");
        await hop("jump", 1, 2);
      } else if (t === "wave") await wave();
      else if (t === "lookUp") await lookUp();
      else {
        setPhase("cheer");
        await hop("cheer", 2, 3);
      }
      setPhase("idle");
    };

    /* ---- アラート明け: 足を止めてちゅ～るを受け取る → バンザイ → 加速して走りながら帯が伸びる
       （飛ばし方は `treat.ts`。城・スノードームの `treats` と同じ組み立て） ---- */
    const treats = async () => {
      setPhase("treats");
      setRunning(false);
      show("catch");
      await anim(body, [
        { opacity: 0.4, transform: `translateY(${(L.H * 0.03).toFixed(2)}px) scale(0.9)` },
        { opacity: 1, transform: "translateY(0px) scale(1)" },
      ], { duration: 220, easing: EASE.out });
      const hands = runTreatIn(def, W, px, L.ground);
      // アラートの面の真ん中（額の字が出ていた所）。四角の左上からの px
      const start = alertCenterIn(host, { x: W / 2, y: -L.H });
      const flights = treatFlights(start, hands, {
        lift: L.H * 0.28,
        spread: { x: W * 0.36, y: L.H * 0.2 },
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
          m.play(body, CATCH_SQUASH, { duration: 200, easing: "ease-out" });
          const sk = sparkRef.current;
          if (sk) {
            sk.style.transform = tr(hands.x, hands.y);
            m.play(sk.firstElementChild, SPARK_FRAMES, { duration: SPARK_MS, easing: "ease-out" });
          }
        });
      });
      await wait(treatsLandBy(flights.length) + 120);
      // 入った！ → バンザイ（ハートがぽんと出る）
      await hop("cheer", 1, 3);
      // 加速して走りながら、前の額から今の額まで伸びる
      setPhase("rise");
      extraLines(true);
      setRate(DASH_RATE);
      started = true;
      const { level: lv, amount: am, over: ov } = live.current;
      shown.level = lv;
      shown.amount = am;
      shown.over = ov;
      countUp(fromAmount, am, 1200);
      await tween(lv, 1200, ov);
      setRate(1);
      extraLines(false);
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
      setOverflow(curOver, false);
      show("run");
      setRunning(true);
      layTrail();
      m.after(120, heartTick);
      if (treatsIn) {
        if (amountRef.current) amountRef.current.textContent = fmt(fromAmount);
        await treats();
      } else if (fresh && (cur !== lv0 || curOver !== ov0)) {
        /* 初めて開いたとき: 0 から今の額まで、走りながら伸ばす（ちゅ～るは出さない） */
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
        started = true;
        if (amountRef.current) amountRef.current.textContent = fmt(am0);
        place(lv0);
        setOverflow(ov0, false);
        layTrail();
        shown.level = lv0;
        shown.amount = am0;
        shown.over = ov0;
      }
      setPhase("idle");
      const brain = initialRunBrain(rand, curOver);
      const t0 = m.time();
      const forced = [...pv.acts];
      for (;;) {
        brain.t = m.time() - t0;
        brain.overflow = curOver;
        const act = forced.shift() ?? nextRunAction(brain, rand);
        if (act.kind === "run") await wait(act.ms);
        else await trick(act.trick);
      }
    };
    main().catch((e) => {
      if (e !== STOP) console.error(e);
    });

    return () => {
      dead = true;
      tweenDone?.();
      api.current = null;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(countRaf);
      m.dispose();
    };
    // 場面は大きさと部品で組む。額の変化は api 経由で渡す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box.width, box.height, parts]);

  useEffect(() => {
    live.current = { level, amount: currentAmount, over };
    api.current?.setLevel(level, currentAmount, over);
  }, [level, currentAmount, over]);

  /* 字が台・帯からはみ出さないように縮める（描いた字の幅で測る。旅の名前が長いとき・額の桁が増えたとき） */
  const fitRefs = useRef<(HTMLDivElement | null)[]>([]);
  useLayoutEffect(() => {
    const fit = () => {
      fitRefs.current.forEach((el, i) => {
        if (!el) return;
        el.style.transform = "";
        const max = (i === 0 ? L.amount.w : L.text.w) * 0.96;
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
  }, [currentAmount, targetAmount, label, L.amount.w, L.text.w]);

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
  /** ピポの絵1枚（足もとが (0,0)） */
  const pose = (p: RunPose) => {
    const sp = def.pipo.poses[p];
    const { w, h } = spriteSize(def, W, p);
    return (
      <img
        key={p}
        ref={(el) => {
          poseRefs.current[p] = el;
        }}
        src={url(sp.file)}
        alt=""
        draggable={false}
        // 顔の幅 ÷ 絵の幅（`tools/sprites/alert-pipoface.mjs` が配信の実寸の顔の幅を数える）
        data-pipo-face={((sp.face[2] - sp.face[0]) / sp.size[0]).toFixed(4)}
        style={{
          position: "absolute",
          left: -w * sp.foot[0],
          top: -h * sp.foot[1],
          width: w,
          height: h,
          visibility: isRunFrame(p) ? "visible" : "hidden",
          // 足の入れ替え（`setRunning`）が止まっているときは、走る絵の最初のコマだけを見せる
          opacity: isRunFrame(p) && p !== RUN_FRAMES[0] ? 0 : 1,
          pointerEvents: "none",
          userSelect: "none",
        }}
      />
    );
  };
  const { bar, board, post } = L;
  const r = bar.h / 2;
  const groundH = L.H * 0.05;
  const tile = W * GROUND_TILE;
  const stripe = bar.h * 0.62;
  const heartW = W * HEART.size;
  const heartH = (heartW * def.heart.size[1]) / def.heart.size[0];
  const roads = (["far", "near"] as const).map((which) => ({ which, b: roadsideBand(def, L, which) }));

  return (
    <div ref={hostRef} data-run-bank="road" data-run-phase="idle" style={{ position: "relative", width: L.W, height: L.H }}>
      {/* 場面ぜんぶを豚の 1.6 倍の四角で切る（どの動きも `run.ts` が四角の中に決めてあるが、念のため） */}
      <div style={{ ...abs, width: L.W, height: L.H, overflow: "hidden", pointerEvents: "none" }}>
        {/* 沿道（いちばん奥。遠い富士・近い松とのぼりと小旗が、左へ流れる。淡く、両の端は溶かす） */}
        {roads.map(({ which, b }, i) => (
          <div
            key={which}
            data-run-road={which}
            style={{
              position: "absolute",
              left: b.x,
              top: b.y,
              width: b.w,
              height: b.h,
              overflow: "hidden",
              opacity: b.opacity,
              WebkitMaskImage: ROAD_FADE,
              maskImage: ROAD_FADE,
            }}
          >
            <div
              ref={(el) => {
                roadRefs.current[i] = el;
              }}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: b.w + b.tile,
                height: b.h,
                backgroundImage: `url(${url(def.roadside[which].file)})`,
                backgroundSize: `${b.tile.toFixed(2)}px ${b.h.toFixed(2)}px`,
                backgroundRepeat: "repeat-x",
              }}
            />
          </div>
        ))}
        {/* 札のまわりの金の光（100% を超えたとき・見上げたとき） */}
        <div
          ref={glowRef}
          style={{
            position: "absolute",
            left: board.x,
            top: board.y,
            width: board.w,
            height: board.h,
            borderRadius: board.h * 0.4,
            visibility: "hidden",
            pointerEvents: "none",
            background: "radial-gradient(closest-side, rgba(255,226,120,0.85), rgba(255,205,80,0.45) 70%, rgba(255,200,70,0) 100%)",
          }}
        />
        {/* ゴールの柱（帯の右の端の丸い所の真ん中に立つ） */}
        <div
          style={{
            position: "absolute",
            left: post.x,
            top: post.y,
            width: post.w,
            height: post.h,
            borderRadius: post.w / 2,
            // つやは柱の色に依らない（季節の色の上に、明るい筋と両端の陰を重ねる。1月は朱塗りの柱）
            background: `linear-gradient(90deg, rgba(0,0,0,0.28), rgba(255,236,200,0.55) 45%, rgba(0,0,0,0.28)), ${C.post}`,
            boxShadow: "0 0 0 1px rgba(40,20,4,0.85)",
          }}
        />
        {/* 帯（道）。まだ溜まっていない所は `colors.track`（1月は漆の黒紅）、塗りは左から右へのグラデーション（超えたら金色）。縞が前へ流れる */}
        <div
          style={{
            position: "absolute",
            left: bar.x,
            top: bar.y,
            width: bar.w,
            height: bar.h,
            borderRadius: r,
            overflow: "hidden",
            background: C.track,
            boxShadow: `inset 0 0 0 ${Math.max(1.5, bar.h * 0.07).toFixed(2)}px ${C.trackEdge}`,
          }}
        >
          <div ref={fillRef} data-run-fill="1" style={{ ...abs, width: bar.w, height: bar.h, borderRadius: r, overflow: "hidden", visibility: "hidden" }}>
            <div style={{ ...abs, width: bar.w, height: bar.h, background: `linear-gradient(90deg, ${C.fill[0]}, ${C.fill[1]})` }} />
            <div
              ref={overFillRef}
              style={{ ...abs, width: bar.w, height: bar.h, visibility: "hidden", background: `linear-gradient(90deg, ${C.over[0]}, ${C.over[1]})` }}
            />
            <div
              ref={stripesRef}
              style={{
                position: "absolute",
                left: -stripe * 2,
                top: 0,
                width: bar.w + stripe * 4,
                height: bar.h,
                background: `repeating-linear-gradient(90deg, rgba(255,255,255,0.24) 0px, rgba(255,255,255,0.24) ${(stripe * 0.42).toFixed(2)}px, rgba(255,255,255,0) ${(stripe * 0.42).toFixed(2)}px, rgba(255,255,255,0) ${stripe.toFixed(2)}px)`,
              }}
            />
            {/* 塗りの上の光（丸みに見せる） */}
            <div style={{ position: "absolute", left: 0, top: bar.h * 0.12, width: bar.w, height: bar.h * 0.28, background: "rgba(255,255,255,0.28)", borderRadius: r }} />
          </div>
          {/* ふち（塗りの上にもう一度） */}
          <div style={{ ...abs, width: bar.w, height: bar.h, borderRadius: r, boxShadow: `inset 0 0 0 ${Math.max(1.5, bar.h * 0.07).toFixed(2)}px ${C.trackEdge}` }} />
        </div>
        {/* 足もとの目印（小石・草）。帯の上のふちに並び、後ろへ流れる */}
        <div style={{ position: "absolute", left: bar.x + r, top: L.ground - groundH, width: bar.w - bar.h, height: groundH, overflow: "hidden" }}>
          <div
            ref={groundRef}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: bar.w - bar.h + tile,
              height: groundH,
              backgroundImage: [
                `radial-gradient(ellipse ${(tile * 0.035).toFixed(2)}px ${(groundH * 0.2).toFixed(2)}px at 18% 88%, ${C.pebble} 98%, transparent 100%)`,
                `radial-gradient(ellipse ${(tile * 0.022).toFixed(2)}px ${(groundH * 0.14).toFixed(2)}px at 52% 92%, ${C.pebble} 98%, transparent 100%)`,
                `radial-gradient(ellipse ${(tile * 0.016).toFixed(2)}px ${(groundH * 0.42).toFixed(2)}px at 74% 84%, ${C.grass} 98%, transparent 100%)`,
                `radial-gradient(ellipse ${(tile * 0.014).toFixed(2)}px ${(groundH * 0.32).toFixed(2)}px at 80% 88%, ${C.grass} 98%, transparent 100%)`,
              ].join(", "),
              backgroundSize: `${tile.toFixed(2)}px ${groundH.toFixed(2)}px`,
              backgroundRepeat: "repeat-x",
            }}
          />
        </div>
        {/* 速さの線・土けむり（ピポの後ろ） */}
        <div ref={trailRef} style={{ ...abs, width: L.W, height: L.H }}>
          {Array.from({ length: LINES + DASH_LINES }, (_, i) => (
            <div
              key={`l${i}`}
              ref={(el) => {
                lineRefs.current[i] = el;
              }}
              style={{ position: "absolute", left: 0, top: 0, opacity: 0, visibility: "hidden", transformOrigin: "100% 50%" }}
            >
              {/* 先細りの線（背中の側が太く、尾へ細る）。外に琥珀の縁（明るい地で見える）、中に金から白（暗い地で見える） */}
              <div style={{ position: "absolute", inset: 0, clipPath: LINE_EDGE, background: "linear-gradient(90deg, rgba(150,78,0,0.1), rgba(150,78,0,0.8) 40%, rgba(120,60,0,0.9))" }} />
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: "6%",
                  top: "18%",
                  bottom: "18%",
                  clipPath: LINE_CORE,
                  background: "linear-gradient(90deg, rgba(255,206,70,0.2), rgba(255,210,80,1) 30%, #FFF8E2 80%, #FFFFFF)",
                }}
              />
            </div>
          ))}
          {Array.from({ length: 3 }, (_, i) => (
            <div
              key={`d${i}`}
              ref={(el) => {
                dustRefs.current[i] = el;
              }}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                opacity: 0,
                borderRadius: "50%",
                background: "radial-gradient(closest-side, rgba(250,242,226,0.95), rgba(236,222,196,0.6) 60%, rgba(236,222,196,0))",
              }}
            />
          ))}
        </div>
        {/* ハート（ピポの後ろ・札の奥） */}
        {Array.from({ length: HEART_POOL }, (_, i) => (
          <div
            key={`h${i}`}
            ref={(el) => {
              heartRefs.current[i] = el;
            }}
            style={{ ...abs, width: 0, height: 0, visibility: "hidden", pointerEvents: "none" }}
          >
            {img(def.heart.files[i % def.heart.files.length], -heartW / 2, -heartH / 2, heartW, heartH)}
          </div>
        ))}
        {/* ピポ */}
        <div ref={actorRef} style={{ ...abs, width: 0, height: 0 }}>
          <div ref={surgeRef} style={{ ...abs, width: 0, height: 0 }}>
            <div ref={leanRef} style={{ ...abs, width: 0, height: 0, transformOrigin: "0px 0px" }}>
              <div ref={flipRef} style={{ ...abs, width: 0, height: 0 }}>
                <div ref={bodyRef} style={{ ...abs, width: 0, height: 0, transformOrigin: "0px 0px" }}>
                  {RUN_POSES.map((p) => pose(p))}
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* ゴールの札（台） */}
        <div
          ref={boardRef}
          style={{ position: "absolute", left: board.x, top: board.y, width: board.w, height: board.h, transformOrigin: "50% 100%" }}
        >
          {img(def.goal.file, 0, 0, board.w, board.h)}
        </div>
      </div>
      {/* 字（旅の名前・目標額は札の台に、いまの額は帯の中）。3つとも縁取り付きで、半透明にしない */}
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
          justifyContent: "center",
          fontFamily: FONT,
          lineHeight: SIGN_LINE,
          whiteSpace: "nowrap",
          pointerEvents: "none",
        }}
      >
        {/* 字の大きさは行（div）に付ける。中の span だけに付けると、行の高さが既定の 16px で決まって2行が札からはみ出す */}
        <div
          ref={(el) => {
            fitRefs.current[1] = el;
          }}
          style={{ transformOrigin: "50% 50%", fontSize: L.font.label }}
        >
          <span data-ink="fill" data-ink-role="label" style={{ fontWeight: 900, ...tone(theme.text.bottom, Math.max(1.2, W * 0.0048)) }}>
            {label}
          </span>
        </div>
        <div
          ref={(el) => {
            fitRefs.current[2] = el;
          }}
          style={{ transformOrigin: "50% 50%", fontSize: L.font.target }}
        >
          <span data-ink="fill" data-ink-role="target" style={{ fontWeight: 800, ...tone(theme.text.top, Math.max(1.2, W * 0.0048)) }}>
            {`目標 ${fmt(targetAmount)}`}
          </span>
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: L.amount.x,
          top: L.amount.y,
          width: L.amount.w,
          height: L.amount.h,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: FONT,
          lineHeight: 1,
          whiteSpace: "nowrap",
          pointerEvents: "none",
        }}
      >
        <div
          ref={(el) => {
            fitRefs.current[0] = el;
          }}
          style={{ transformOrigin: "50% 50%" }}
        >
          <span ref={amountRef} data-ink="fill" data-ink-role="amount" style={{ fontSize: L.font.amount, fontWeight: 900, ...tone(theme.text.center, Math.max(1.4, W * 0.0065)) }}>
            {fmt(currentAmount)}
          </span>
        </div>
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
