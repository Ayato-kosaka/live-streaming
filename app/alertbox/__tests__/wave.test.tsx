/**
 * 貯金箱の溜まり方（`components/PiggyGauge/wave.ts`・`WaveFill.tsx`）を、待機中に JS を起こさない形にした。
 *
 *   npx jest app/alertbox/__tests__/wave.test.tsx
 *
 * 守りたいのは4つ。どれも対照を並べる。
 *   1. 見た目は前と同じ: 水面の高さ・波の高さ・山の数・流れる速さ・2.2 秒で溜まって 15 秒ごとに溜め直す
 *   2. 中身の絵は止まって見える（水面の層の動きと、中身を戻す動きが、ちょうど打ち消し合う）
 *   3. 動かすのは transform だけで、rAF を1回も頼まない。4本は同じ時刻から流す
 *   4. 空（0%）のときは何も描かず、何も動かさない
 */
import React from "react";
import renderer, { act } from "react-test-renderer";
import {
  AMP,
  DURATION,
  FILL_EASING,
  PERIOD,
  WAVES,
  WAVE_MS,
  makeWaveClipPath,
  waterY,
  waveFrames,
  wavePlan,
  type WavePlan,
} from "../components/PiggyGauge/wave";
import { WaveFill } from "../components/PiggyGauge/WaveFill";

/** mask の path（`M x y L x y …`）の上の端を、x で引く（折れ線の間は直線でつなぐ） */
function maskTop(plan: WavePlan) {
  const nums = plan.maskPath.match(/-?[\d.]+/g)!.map(Number);
  const pts: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
  // 先頭の M と、最後の閉じ（右下・左下）を除いた、上の端の点
  const top = pts.slice(1, -2);
  return (x: number) => {
    for (let i = 1; i < top.length; i++) {
      if (x <= top[i][0]) {
        const [x0, y0] = top[i - 1];
        const [x1, y1] = top[i];
        return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
      }
    }
    return top[top.length - 1][1];
  };
}
const ty = (k: Keyframe) => Number(/translate3d\([-\d.]+px, ([-\d.e]+)px/.exec(k.transform as string)![1]);
const tx = (k: Keyframe) => Number(/translate3d\(([-\d.e]+)px/.exec(k.transform as string)![1]);

describe("1. 見た目は前と同じ", () => {
  // 豚（Dimensions 218 の箱）と、季節の貯金箱（上へ溜まりすぎる分を持つ）の2つの呼び方
  const cases = [
    { name: "豚", w: 261.6, h: 113.36, top: undefined, bottom: undefined },
    { name: "季節の貯金箱", w: 240, h: 150, top: -6, bottom: 150 },
  ];
  for (const c of cases)
    it(`${c.name}: 溜まったときの波の線が、前の式（水面 + sin(kx + 位相) × ${AMP}）と同じ所に来る`, () => {
      for (const p of [0.05, 0.37, 0.8, 1]) {
        const plan = wavePlan(c.w, c.h, p, c.top, c.bottom)!;
        const top = maskTop(plan);
        const k = (Math.PI * 2 * WAVES) / c.w;
        const wy = waterY(c.h, p, c.top, c.bottom);
        // 位相 φ は、波の層が左へ φ/k だけ流れた所
        for (const phase of [0, 1.234, 3.9]) {
          const shift = phase / k;
          for (let x = 0; x <= c.w; x += c.w / 37) {
            const y = plan.yFull + plan.clipTop + top(x + shift);
            expect(Math.abs(y - (wy + Math.sin(k * x + phase) * AMP))).toBeLessThan(0.1);
          }
          // 前の折れ線（12 分割）とも 1.1px 以内（折れ線の角と、なめらかな線の差だけ）
          const old = makeWaveClipPath(c.w, c.h, p, phase, c.top, c.bottom).match(/-?[\d.]+(?:e[-+]?\d+)?/gi)!.map(Number);
          for (let i = 2; i + 1 < old.length - 6; i += 2) {
            expect(Math.abs(plan.yFull + plan.clipTop + top(old[i] + shift) - old[i + 1])).toBeLessThan(1.1);
          }
        }
      }
    });
  it("流れる速さは前と同じ（1コマに位相 0.032 を 60 コマ/秒）。1波長は箱の幅 ÷ 山の数", () => {
    expect(WAVE_MS).toBeCloseTo(((Math.PI * 2) / (0.032 * 60)) * 1000, 6);
    expect(wavePlan(300, 100, 0.5)!.lambda).toBe(300 / WAVES);
  });
  it("15 秒の周期の頭で空から、2.2 秒で今の水位まで（easeOutCubic）溜まって、そのまま止まる", () => {
    const plan = wavePlan(300, 100, 0.6)!;
    const fr = waveFrames(plan);
    expect(fr.level.map((k) => k.offset)).toEqual([0, DURATION / PERIOD, 1]);
    expect(fr.level[0].easing).toBe(FILL_EASING);
    expect(ty(fr.level[0]) + plan.clipTop + AMP).toBeCloseTo(waterY(100, 0));
    expect(ty(fr.level[1]) + plan.clipTop + AMP).toBeCloseTo(waterY(100, 0.6));
    expect(ty(fr.level[2])).toBe(ty(fr.level[1]));
  });
  it("満杯で波の山が箱の上へ出ても切れない（切り抜く箱を上へ広げる）。対照: 広げないと山が切れる", () => {
    const plan = wavePlan(300, 100, 1)!;
    const crest = waterY(100, 1) - AMP; // 波の山のいちばん上
    expect(plan.clipTop).toBeLessThanOrEqual(crest);
    expect(0).toBeGreaterThan(crest);
  });
});

describe("2. 中身の絵は止まって見える", () => {
  it("水面の層の動き（縦・横）と、中身を戻す動きは、どのコマでも足して 0", () => {
    const fr = waveFrames(wavePlan(300, 100, 0.42)!);
    fr.level.forEach((k, i) => expect(ty(k) + ty(fr.levelBack[i])).toBeCloseTo(0));
    fr.drift.forEach((k, i) => expect(tx(k) + tx(fr.driftBack[i])).toBeCloseTo(0));
    expect(fr.levelBack.map((k) => k.offset)).toEqual(fr.level.map((k) => k.offset));
    expect(fr.levelBack[0].easing).toBe(fr.level[0].easing);
  });
  it("対照: 戻す動きの向きを間違えると、足して 0 にならない（中身が2倍動く）", () => {
    const fr = waveFrames(wavePlan(300, 100, 0.42)!);
    expect(ty(fr.level[1]) + ty(fr.level[1])).not.toBeCloseTo(0);
  });
});

describe("3・4. 待機中に JS を起こさない", () => {
  type Made = { el: string; frames: Keyframe[]; opts: KeyframeAnimationOptions; startTime: number | null; cancelled: boolean };
  let made: Made[] = [];
  let raf: jest.SpyInstance | null = null;
  const node = (el: { type: string; props: Record<string, unknown> }) => ({
    style: {},
    animate(frames: Keyframe[], opts: KeyframeAnimationOptions) {
      const a: Made = { el: el.type, frames, opts, startTime: null, cancelled: false };
      made.push(a);
      return {
        set startTime(v: number) {
          a.startTime = v;
        },
        cancel() {
          a.cancelled = true;
        },
      };
    },
  });
  beforeEach(() => {
    made = [];
    (global as unknown as { document: unknown }).document = { timeline: { currentTime: 5000 } };
    (global as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = () => 0;
    raf = jest.spyOn(global as unknown as { requestAnimationFrame: () => number }, "requestAnimationFrame");
  });
  afterEach(() => {
    raf?.mockRestore();
    delete (global as unknown as { document?: unknown }).document;
  });

  it("transform だけの動きを4本、同じ時刻から流し、rAF を1回も頼まない", () => {
    let r!: renderer.ReactTestRenderer;
    act(() => {
      r = renderer.create(
        <WaveFill width={262} height={113} progress={0.5}>
          <span />
        </WaveFill>,
        { createNodeMock: node }
      );
    });
    expect(made).toHaveLength(4);
    for (const a of made) {
      for (const k of a.frames) for (const p of Object.keys(k)) expect(["offset", "easing", "transform"]).toContain(p);
      expect(a.opts.iterations).toBe(Infinity);
      expect(a.startTime).toBe(5000);
    }
    expect(raf!).not.toHaveBeenCalled();
    // 額が変わったら、同じ周期のまま（周期の頭を置き直さない）新しい水位に
    (global as unknown as { document: { timeline: { currentTime: number } } }).document.timeline.currentTime = 9000;
    act(() => {
      r.update(
        <WaveFill width={262} height={113} progress={0.7}>
          <span />
        </WaveFill>
      );
    });
    expect(made.slice(0, 4).every((a) => a.cancelled)).toBe(true);
    expect(made.slice(4)).toHaveLength(4);
    expect(made.slice(4).every((a) => a.startTime === 5000)).toBe(true);
    expect(raf!).not.toHaveBeenCalled();
    act(() => r.unmount());
    expect(made.every((a) => a.cancelled)).toBe(true);
  });
  it("空（0%）のときは何も描かず、何も動かさない。対照: 少しでも溜まっていれば動く", () => {
    let r!: renderer.ReactTestRenderer;
    act(() => {
      r = renderer.create(
        <WaveFill width={262} height={113} progress={0}>
          <span />
        </WaveFill>,
        { createNodeMock: node }
      );
    });
    expect(r.toJSON()).toBeNull();
    expect(made).toHaveLength(0);
    act(() => {
      r.update(
        <WaveFill width={262} height={113} progress={0.01}>
          <span />
        </WaveFill>
      );
    });
    expect(made).toHaveLength(4);
    act(() => r.unmount());
  });
});
