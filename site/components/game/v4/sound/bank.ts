/**
 * **波形の置き場。** 表（`cues.ts`）の1行から波形を作り、大きさをそろえて持っておく。
 *
 * - 1回だけ鳴る音は、口が開いたら画面の手が空いたときに、よく鳴る順に全部作る。まだ無いうちに短い音を鳴らすときは、その場で
 *   作る（遅れるより、少し待たせても鳴らす）
 * - 半秒を超える音と輪（まわりの音）は、その場では作らない（画面が止まるため）。できるまで鳴らさず、少しずつ作る
 * - 持つのは `AudioBuffer`（1サンプル4バイト）だけ。合計は `bytes()`。上限は 8MB（`common3` の 4章）
 *
 * 録った音の束（第2段）を足すときは、`put` に入れる。開けない端末では入れずに、ここで作った音のまま続ける。
 */
import { CUES, LOOPS, RATE, rateOf, type CueDef, type CueId, type LoopId } from "./cues";
import { LOUD_MS, loudness, render, type Spec } from "./dsp";
import { amp, UI0 } from "./mix";

/** 波形1つ */
export type Wave = { x: Float32Array; sr: number };

/**
 * 表の1行から、大きさのそろった波形を作る（途中で手を止められる形）
 * @param spec 作り
 * @param db 大きさ（押す音を 0 とした dB）
 * @param sr 標本化
 * @param v 何番目の種か
 * @return 波形
 */
export function* make(spec: Spec, db: number, sr: number, v = 0): Generator<void, Wave, void> {
  const x = yield* render(v ? { ...spec, seed: (spec.seed ?? 1) + v * 101 } : spec, sr);
  const is = yield* loudness(x, sr, spec.loop ? 0 : LOUD_MS);
  const k = is > -119 ? amp(UI0 + db - is) : 0;
  for (let i = 0; i < x.length; i++) x[i] *= k;
  return { x, sr };
}
/** `make` を一気に */
export function makeSync(spec: Spec, db: number, sr: number, v = 0): Wave {
  return finish(make(spec, db, sr, v));
}
function finish(g: Generator<void, Wave, void>): Wave {
  for (;;) {
    const s = g.next();
    if (s.done) return s.value;
  }
}
const job = (id: CueId, v: number): Generator<void, Wave, void> => make(CUES[id].spec, CUES[id].db, rateOf(CUES[id]), v);
/** 表の音1つ（`v` 番目の種） */
export const cueWave = (id: CueId, v = 0): Wave => finish(job(id, v));
export const loopWave = (id: LoopId): Wave => makeSync(LOOPS[id].spec, LOOPS[id].db, RATE.long);

/** 口が開いたら先に作っておく音の順（よく鳴る順。そのあとに、いま居る所のまわりの音、残りの音の順） */
const FIRST: readonly CueId[] = [
  "ui.press", "ui.decide", "ui.close", "step.snow", "step.cobble", "step.pave", "step.board",
  "pick", "shake", "fall", "land", "dig", "get", "deny", "first",
  "cook.now1", "cook.now2", "cook.now3", "cook.start", "cook.hit", "cook.soon", "coin",
];
/** これより長い音は、鳴らす瞬間に作らない（ミリ秒） */
const ON_SPOT_MS = 500;
/** 1回に使ってよい長さと、次までの間（ミリ秒）。歩いている絵を止めない */
const TURN = { work: 3, gap: 30 } as const;

/** `turn` 作る順（0 すぐ要る・1 よく鳴る・2 まわりの音・3 残り）。同じなら頼まれた順 */
type Job = { key: string; turn: number; g: Generator<void, Wave, void> };
type Maker = { createBuffer(ch: number, n: number, sr: number): AudioBuffer };

export class Bank {
  private have = new Map<string, AudioBuffer>();
  private jobs: Job[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  constructor(private ac: Maker) {}

  /** 音の口を作り直したとき。作った波形は、新しい口でもそのまま使える */
  use(ac: Maker): void {
    this.ac = ac;
  }
  put(key: string, w: Wave): AudioBuffer {
    const b = this.ac.createBuffer(1, w.x.length, w.sr);
    b.getChannelData(0).set(w.x);
    this.have.set(key, b);
    return b;
  }
  /** 1回だけ鳴る音。無ければ、短い音はその場で作り（作りかけなら続きから）、長い音は次に作る番へ回して null を返す */
  cue(id: CueId, v: number): AudioBuffer | null {
    const key = `${id}#${v}`;
    const b = this.have.get(key);
    if (b) return b;
    if (CUES[id].spec.ms > ON_SPOT_MS) {
      this.ask(key, 0, () => job(id, v));
      return null;
    }
    const i = this.jobs.findIndex((j) => j.key === key);
    return this.put(key, finish(i < 0 ? job(id, v) : this.jobs.splice(i, 1)[0].g));
  }
  /** 長い音（輪・楽器）。無ければ作りはじめて、null を返す */
  slow(key: string, def: Pick<CueDef, "spec" | "db">): AudioBuffer | null {
    const b = this.have.get(key);
    if (!b) this.ask(key, 2, () => make(def.spec, def.db, RATE.long));
    return b ?? null;
  }
  /** 1回だけ鳴る音を、よく鳴る順に全部作っておく */
  warm(): void {
    for (const id of new Set([...FIRST, ...(Object.keys(CUES) as CueId[])])) for (let v = 0; v < (CUES[id].vary ?? 1); v++) this.ask(`${id}#${v}`, FIRST.includes(id) ? 1 : 3, () => job(id, v));
  }
  /** まだ作っていない波形の数 */
  making(): number {
    return this.jobs.length;
  }
  /** 持っている波形の合計（バイト） */
  bytes(): number {
    let n = 0;
    for (const b of this.have.values()) n += b.length * b.numberOfChannels * 4;
    return n;
  }
  /** 作りかけをやめる */
  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.jobs = [];
  }

  private ask(key: string, turn: number, g: () => Job["g"]): void {
    if (this.have.has(key)) return;
    const was = this.jobs.find((j) => j.key === key);
    if (was && was.turn <= turn) return;
    if (was) was.turn = turn;
    else this.jobs.push({ key, turn, g: g() });
    this.jobs.sort((a, b) => a.turn - b.turn);
    this.timer ??= setTimeout(this.turn, TURN.gap);
  }
  private turn = (): void => {
    this.timer = null;
    const end = performance.now() + TURN.work;
    while (this.jobs.length && performance.now() < end) {
      const j = this.jobs[0];
      if (this.have.has(j.key)) {
        this.jobs.shift();
        continue;
      }
      const s = j.g.next();
      if (!s.done) continue;
      this.jobs.shift();
      this.put(j.key, s.value);
    }
    if (this.jobs.length) this.timer = setTimeout(this.turn, TURN.gap);
  };
}
