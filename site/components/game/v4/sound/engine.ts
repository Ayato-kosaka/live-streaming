/**
 * **音を鳴らす所。1つだけ。**（決定の記録 0118。押したあとに `tap.ts` が取りに来る）
 *
 *     束（つまみ × 絞り）→ 合わせる → 消す・裏・動画の絞り → 山を押さえる → 出口
 *
 * - ほかの部品は音を直接鳴らさない。合図（`act.ts`）を出すと、ここが `route.ts` で音に直す
 * - 1回の操作で鳴るのは1つ。60ms のうちに重なったら、強いほう（`cues.ts` の `rank`）だけにする
 * - 同時に鳴らす数は段ごと（`mix.ts` の `VOICES`）。超えたら、まわりの音 → 足音の順に古いものを捨てる
 * - **`navigator.audioSession` は触らない。** 触らなければ、iPhone の消音の切り替えに従い、別のアプリで聴いている音楽も止めない。
 *   `playback` にすると、どちらも破る（電車の中で急に鳴る・聴いていた曲が止まる）
 * - 音が鳴らない・読めないことを、画面では言わない。音が無くても遊べる作りなので、黙って続ける
 */
import { liteLevel } from "../../guard";
import { mockFlagOf } from "../../local";
import { on, type ActEvent } from "./act";
import { Bank } from "./bank";
import { CUES, LOOPS, type CueId, type LoopId } from "./cues";
import { amp, BUSES, FADE, FAR_VIEW, KIND_BUS, LIMIT, LIMIT_TRIM, ONE_MS, PLAY_MUSIC, REVIVE_MS, START_MS, VOICES, volGain, type Bus } from "./mix";
import { routeOf } from "./route";
import { onSound, soundNow, type Kind } from "./store";
import { hands, UI_CUE } from "./ui";

/** `gain` は表の大きさに掛ける倍率、`delay` は秒 */
export type CueOpt = { pan?: number; gain?: number; rate?: number; delay?: number };
/** 鳴らした記録（確かめる道具が読む。`tools/game/sound/mixdown.mjs`）。`t` は `performance.now()` の字で、耳に届く手前の時刻 */
export type Heard = { ev: "cue" | "loop" | "cut" | "vol" | "master" | "far"; id: string; bus?: Bus; t: number; v?: number; gain?: number; rate?: number; pan?: number; ms?: number };

type Voice = { id: string; bus: Bus; src: AudioBufferSourceNode; g: GainNode; pan: StereoPannerNode | null; at: number; end: number; loop: boolean; /** 前に記録した大きさ（輪だけ） */ told: number };
type Graph = {
  ac: AudioContext;
  vol: Record<Bus, GainNode>;
  duck: Record<Bus, GainNode>;
  far: BiquadFilterNode;
  farGain: GainNode;
  master: GainNode;
};

let g: Graph | null = null;
let bank: Bank | null = null;
let voices: Voice[] = [];
let onDead: () => void = () => {};
let onLost: () => void = () => {};
let hidden = false;
/** 島から出た（台所の合図だけで口を開いたときは、出たことにしない） */
let out = false;
/** こちらから止めている（裏・消した・島から出た）。端末に止められたのと見分ける */
let asleep = false;
let hushed = false;
let wired: (() => void)[] = [];
let offHands: (() => void) | null = null;
let last: { t: number; rank: number; v: Voice | null } = { t: -1e9, rank: 0, v: null };
const lastVary = new Map<string, number>();
let sleep: ReturnType<typeof setTimeout> | null = null;

/* ---------------------------------------------------------------- 記録 */

function note(h: Heard): void {
  if (mockFlagOf() === null) return;
  const w = window as unknown as { __snd?: Heard[] };
  const a = (w.__snd ??= []);
  if (a.length < 5000) a.push(h);
}

/* ---------------------------------------------------------------- 口 */

/** いまの値から `v` へ、`ms` かけて動かす（途中で変えても段が付かない） */
function ramp(p: AudioParam, v: number, ms: number): void {
  if (!g) return;
  const t = g.ac.currentTime;
  p.cancelScheduledValues(t);
  p.setValueAtTime(p.value, t);
  p.linearRampToValueAtTime(v, t + ms / 1000);
}

function build(ac: AudioContext): Graph {
  const node = (v: number) => {
    const n = ac.createGain();
    n.gain.value = v;
    return n;
  };
  const master = node(0);
  const limit = ac.createDynamicsCompressor();
  for (const k of ["threshold", "knee", "ratio", "attack", "release"] as const) limit[k].value = LIMIT[k];
  master.connect(limit).connect(node(LIMIT_TRIM)).connect(ac.destination);
  const vol = {} as Graph["vol"];
  const duck = {} as Graph["duck"];
  for (const b of BUSES) {
    vol[b] = node(1);
    duck[b] = node(1);
    vol[b].connect(duck[b]);
    if (b !== "amb") duck[b].connect(master);
  }
  const far = ac.createBiquadFilter();
  far.type = "lowpass";
  far.frequency.value = 18000;
  const farGain = node(1);
  duck.amb.connect(far).connect(farGain).connect(master);
  return { ac, vol, duck, far, farGain, master };
}

const open = (): boolean => !!g && !soundNow().off && !hidden && !hushed;

/** 消す・裏・動画のどれかで絞る。どれも無ければ戻す */
function level(ms: number): void {
  if (!g) return;
  const v = open() ? 1 : 0;
  ramp(g.master.gain, v, ms);
  note({ ev: "master", id: "master", t: performance.now(), v, ms });
}
/** 止める（絞り終えてから）。電池を使わせず、裏で鳴らさない */
function rest(ms: number): void {
  level(ms);
  if (sleep) clearTimeout(sleep);
  asleep = true;
  sleep = setTimeout(() => {
    sleep = null;
    if (g) void g.ac.suspend().catch(() => {});
  }, ms + 10);
}
/** 止めるのをやめる。絞っている途中で戻ったときに、残った時計があとから止めないように消す */
function wake(): void {
  if (sleep) clearTimeout(sleep);
  sleep = null;
  asleep = false;
}
/** 少し待って、音の時計が進んでいなければ口を捨てる（次に触ったときに作り直す） */
function check(mine: Graph): void {
  const from = mine.ac.currentTime;
  setTimeout(
    () => {
      if (asleep || g !== mine) return;
      if (mine.ac.state === "running" && mine.ac.currentTime > from) return;
      drop();
      g = null;
      onDead();
    },
    from > 0 ? REVIVE_MS : START_MS,
  );
}

/**
 * 鳴らす口をつなぐ（`tap.ts` が、人が触った操作の中で呼ぶ。同じ口なら何もしない）
 * @param ac 音の口
 * @param dead 口が死んでいるときに呼ぶ（次に触ったときに作り直す）
 * @param lost 口が端末に止められたときに呼ぶ（次に触ったときに、もう1回動かす）
 * @param isle_ 島にいるか
 */
export function start(ac: AudioContext, dead: () => void, lost: () => void, isle_: boolean): void {
  onDead = dead;
  onLost = lost;
  if (g?.ac !== ac) {
    drop();
    g = build(ac);
    if (bank) bank.use(ac);
    else bank = new Bank(ac);
    volumes(0);
    /* 着信・Siri・目覚ましは、画面を隠さないまま口を止めることがある（iPhone の interrupted。戻るかは端末しだい） */
    ac.onstatechange = () => {
      if (g?.ac === ac && ac.state !== "running" && !asleep) onLost();
    };
  }
  out = false;
  wake();
  if (ac.state !== "running") check(g);
  level(20);
  if (!wired.length) {
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("pagehide", away);
    window.addEventListener("pageshow", seen);
    document.addEventListener("click", video, true);
    wired = [
      on(hear),
      onSound(changed),
      () => document.removeEventListener("visibilitychange", seen),
      () => window.removeEventListener("pagehide", away),
      () => window.removeEventListener("pageshow", seen),
      () => document.removeEventListener("click", video, true),
    ];
  }
  /* 島の外（台所の合図だけ）で開いたときは、押す音の聞き手を置かない */
  if (isle_) isle(true);
  bank?.warm();
  /* 取りに行っているあいだに裏へ回っていたら、聞き手がまだ無かったので、ここで止める */
  if (document.visibilityState === "hidden") away();
}

/** 島に入った・出た。出たら、押す音もまわりの音も止める（表紙やほかの面で鳴らさない） */
export function isle(on_: boolean): void {
  out = !on_;
  if (on_) {
    offHands ??= hands(document, (k) => cue(UI_CUE[k], {}, k === "deny" ? 2 : 1));
    if (g && open()) {
      wake();
      if (g.ac.state !== "running") void g.ac.resume().catch(() => {});
      level(20);
    }
    return;
  }
  offHands?.();
  offHands = null;
  if (g) rest(FADE.hide);
}

function drop(): void {
  for (const v of voices) {
    try {
      v.src.stop();
    } catch {
      /* もう止まっている */
    }
  }
  voices = [];
}

/* ---- 裏と表 */
function away(): void {
  if (hidden) return;
  hidden = true;
  rest(FADE.hide);
}
function seen(): void {
  if (document.visibilityState === "hidden") return away();
  if (!hidden) return;
  hidden = false;
  if (!g || soundNow().off || out) return;
  wake();
  void g.ac.resume().catch(() => {});
  level(FADE.hide);
  check(g);
}

/* ---- 設定 */
function volumes(ms: number): void {
  if (!g) return;
  for (const k of Object.keys(KIND_BUS) as Kind[]) setVol(k, soundNow()[k] / 100, ms);
}
/** つまみ1本の大きさ（0〜1） */
export function setVol(kind: Kind, v: number, ms = 60): void {
  if (!g) return;
  const x = volGain(kind, v);
  for (const b of KIND_BUS[kind]) {
    ramp(g.vol[b].gain, x, ms);
    note({ ev: "vol", id: b, bus: b, t: performance.now(), v: x, ms });
  }
}
let wasOff = false;
function changed(): void {
  const { off } = soundNow();
  volumes(60);
  if (off === wasOff) return;
  wasOff = off;
  if (off) return rest(FADE.hide);
  /* 出す側の再開は、押した操作の中で `openSound()` がやる */
  if (!out) wake();
  level(FADE.hide);
}

/* ---- 動画と本人の配信。自分で鳴り出す YouTube の埋め込みが在るあいだは、島の音を0にする */
const VIDEO = 'iframe[src*="youtube"][src*="autoplay=1"]';
let eye: ReturnType<typeof setInterval> | null = null;
function video(): void {
  /* 押した答えで埋め込みが入るのは、この click のあと */
  setTimeout(look, 0);
  setTimeout(look, 250);
}
function look(): void {
  const up = !!document.querySelector(VIDEO);
  if (up === hushed) return;
  hush(up);
  if (up) eye ??= setInterval(look, 250);
  else if (eye) {
    clearInterval(eye);
    eye = null;
  }
}
/** 島の音を0にする・戻す */
export function hush(on_: boolean): void {
  if (hushed === on_) return;
  hushed = on_;
  level(on_ ? FADE.hush : FADE.back);
}

/** 束を `dB` だけ下げる（0 で戻す） */
export function duck(bus: Bus, dB: number, ms: number): void {
  if (g) ramp(g.duck[bus].gain, amp(dB), ms);
}
/** 島を見わたしている（まわりの音を遠くする） */
export function farView(on_: boolean): void {
  if (!g) return;
  ramp(g.farGain.gain, on_ ? amp(FAR_VIEW.db) : 1, FAR_VIEW.ms);
  ramp(g.far.frequency, on_ ? FAR_VIEW.hz : 18000, FAR_VIEW.ms);
  note({ ev: "far", id: "far", t: performance.now(), v: on_ ? 1 : 0, ms: FAR_VIEW.ms });
}

/* ---------------------------------------------------------------- 鳴らす */

/** 同時の数の席を1つ空ける。空けられなければ false */
function seat(bus: Bus, id: string): boolean {
  if (!g) return false;
  const t = g.ac.currentTime;
  voices = voices.filter((v) => v.loop || v.end > t);
  if (voices.length < VOICES[liteLevel()]) return true;
  const weak = (v: { bus: Bus; id: string }) => (v.bus === "amb" || v.bus === "music" ? 2 : v.id.startsWith("step.") ? 1 : 0);
  const me = weak({ bus, id });
  /* 弱い順（まわりの音 → 足音 → そのほか）、同じなら古い順。自分より強いものは捨てない */
  const out = voices.filter((v) => weak(v) >= me && !(v.loop && me === 2)).sort((a, b) => weak(b) - weak(a) || a.at - b.at)[0];
  if (!out) return false;
  cut(out);
  return true;
}
function cut(v: Voice): void {
  voices = voices.filter((x) => x !== v);
  note({ ev: "cut", id: v.id, bus: v.bus, t: performance.now() });
  if (!g) return;
  const t = g.ac.currentTime;
  try {
    if (v.at > t) v.g.gain.setValueAtTime(0, t);
    else ramp(v.g.gain, 0, 8);
    v.src.stop(Math.max(t, v.at) + 0.01);
  } catch {
    /* もう止まっている */
  }
}

/** 波形1つを束へつなぐ */
function plug(buf: AudioBuffer, id: string, bus: Bus, o: Required<CueOpt>, loop: boolean): Voice | null {
  if (!g || !seat(bus, id)) return null;
  const { ac } = g;
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = loop;
  src.playbackRate.value = o.rate;
  const gain = ac.createGain();
  gain.gain.value = loop ? 0 : o.gain;
  /* 左右に振れない古い端末では、まん中で鳴らす */
  const pan = typeof ac.createStereoPanner === "function" ? ac.createStereoPanner() : null;
  src.connect(gain);
  if (pan) {
    pan.pan.value = o.pan;
    gain.connect(pan).connect(g.vol[bus]);
  } else gain.connect(g.vol[bus]);
  const at = ac.currentTime + o.delay;
  src.start(at);
  const v: Voice = { id, bus, src, g: gain, pan, at, end: at + buf.duration / o.rate, loop, told: -1 };
  voices.push(v);
  return v;
}

/**
 * 音を1つ鳴らす
 * @param id 音（`cues.ts`）
 * @param o 左右・倍率・速さ・遅らせる秒
 * @param rank 1回の操作で争うときの強さ（渡さなければ表の値）
 * @return 鳴らしたか
 */
export function cue(id: CueId, o: CueOpt = {}, rank: number = CUES[id].rank ?? 0): boolean {
  if (!g || !bank || !open() || g.ac.state !== "running") return false;
  const d = CUES[id];
  const now = performance.now();
  /* 押す音だけ 8ms あとに置く。同じ操作の中で採集の音が来たら、鳴り出す前に取り消せる */
  const delay = Math.max(0, o.delay ?? 0) + (d.bus === "ui" ? 0.008 : 0);
  if (rank && now - last.t < ONE_MS && rank <= last.rank) return false;
  const n = d.vary ?? 1;
  const was = lastVary.get(id);
  let k = Math.floor(Math.random() * n);
  if (n > 1 && k === was) k = (k + 1) % n;
  lastVary.set(id, k);
  const [lo, hi] = d.jit ?? [1, 1];
  const buf = bank.cue(id, k);
  if (!buf) return false;
  if (rank && last.v && now - last.t < ONE_MS) cut(last.v);
  const full = { pan: o.pan ?? 0, gain: o.gain ?? 1, rate: (o.rate ?? 1) * (lo + (hi - lo) * Math.random()), delay };
  const v = plug(buf, id, d.bus, full, false);
  if (rank) last = { t: now, rank, v };
  if (!v) return false;
  note({ ev: "cue", id: `${id}#${k}`, bus: d.bus, t: now + delay * 1000, gain: full.gain, rate: full.rate, pan: full.pan });
  return true;
}

/**
 * まわりの音の輪。大きさと左右を滑らかに動かす。0 なら消えて止まる
 * @param id 輪
 * @param gain 表の大きさに掛ける倍率
 * @param pan 左右
 */
export function loop(id: LoopId, gain = 1, pan = 0): void {
  if (!g || !bank) return;
  const t = g.ac.currentTime;
  let v = voices.find((x) => x.loop && x.id === id);
  if (!v) {
    if (gain < 0.001 || !open()) return;
    const buf = bank.slow(id, LOOPS[id]);
    if (!buf) return;
    v = plug(buf, id, LOOPS[id].bus, { gain: 0, pan, rate: 1, delay: 0 }, true) ?? undefined;
    if (!v) return;
  }
  v.g.gain.setTargetAtTime(gain, t, 0.25);
  v.pan?.pan.setTargetAtTime(pan, t, 0.25);
  /* 記録は、動いたときだけ（1秒に4回来るので、全部残すと記録がすぐ埋まる） */
  if (Math.abs(gain - v.told) > 0.01 || gain < 0.001) {
    v.told = gain;
    note({ ev: "loop", id, bus: "amb", t: performance.now(), gain, pan });
  }
  if (gain < 0.001) {
    const gone = v;
    voices = voices.filter((x) => x !== gone);
    gone.src.stop(t + 1.5);
  }
}

/* ---- 曲（まだ流さない。`mix.ts` の PLAY_MUSIC） */
let tuneTimer: ReturnType<typeof setInterval> | null = null;
/**
 * 曲を始める・やめる。切の印が入っているあいだと、軽い端末（段2・3）では何もしない。譜面と楽器は、始めるときに取りに行く
 * @param id 譜面（`score.ts` の `TUNES`）。null でやめる
 */
export async function music(id: string | null): Promise<void> {
  if (tuneTimer) clearInterval(tuneTimer);
  tuneTimer = null;
  if (!id || !PLAY_MUSIC.music || liteLevel() >= 2) return;
  const [{ TUNES }, m] = await Promise.all([import("./score"), import("./music")]);
  const t = TUNES.find((x) => x.id === id);
  if (!t || !g || !bank || tuneTimer) return;
  for (const e of m.eventsOf(t)) {
    const n = m.noteOf(e.inst, e.midi, e.sec);
    bank.slow(n.key, n.def);
  }
  const go = m.player(t, g.ac.currentTime + 2.5, (e, when) => {
    const n = m.noteOf(e.inst, e.midi, e.sec);
    const buf = g && open() ? bank?.slow(n.key, n.def) : null;
    if (!g || !buf) return;
    const v = plug(buf, `music.${e.inst}`, "music", { gain: e.vel, pan: e.pan, rate: n.rate, delay: when - g.ac.currentTime }, false);
    if (v) note({ ev: "cue", id: n.key, bus: "music", t: performance.now() + (when - g.ac.currentTime) * 1000, gain: e.vel, rate: n.rate, pan: e.pan });
  });
  tuneTimer = setInterval(() => {
    if (g && g.ac.state === "running") go(g.ac.currentTime);
  }, m.TICK_MS);
}

/** 合図を聞いて鳴らす。画面が固まっていたあいだの足音は、まとめて鳴らさず捨てる */
export function hear(e: ActEvent): void {
  const late = e.at === undefined ? 0 : performance.now() - e.at;
  if (e.id === "step" && late > 120) return;
  const list = routeOf(e);
  /* 硬貨は1回の操作で何枚も鳴る。争うのは1枚目だけ */
  let go = true;
  list.forEach((p, i) => {
    if (go) go = cue(p.id, { ...p, delay: (p.delay ?? 0) + Math.max(0, -late / 1000) }, i ? 0 : undefined) || i > 0;
  });
}

/** 確かめる道具と自己テストのための、いまの様子 */
export const peek = () => ({ voices: voices.map((v) => v.id), bytes: bank?.bytes() ?? 0, making: bank?.making() ?? 0, running: g?.ac.state === "running", hushed, hidden });
/** 全部外す（自己テスト） */
export function stopAll(): void {
  drop();
  bank?.stop();
  offHands?.();
  offHands = null;
  for (const f of wired) f();
  wired = [];
  if (sleep) clearTimeout(sleep);
  if (tuneTimer) clearInterval(tuneTimer);
  if (eye) clearInterval(eye);
  g = null;
}
