/**
 * 走るピポの貯金箱（2027年1月〜の旅。#1936。オーナー 2026-12-21「疾走感が欲しい」）。
 *
 *   npx jest app/alertbox/__tests__/run.test.tsx
 *
 * 守りたいのは7つ。
 *   1. 期間は 1/1 0:00〜2/1 0:00（JST）。いまは live: false（試し見 ?theme=jan2027 だけで出る）。期間の外は豚
 *   2. 置いてある run.json が読めて、呼ぶ絵が全部あり、絵の大きさが表と同じ。欠けていれば読まない
 *   3. 大きさは豚と同じ物差し（Dimensions の幅）。道と札で、豚の 1.6 倍の四角を幅・高さとも 97% 以上使う
 *   4. 字: いまの額がいちばん大きく、旅の名前と目標額はその 6〜7 割。字の四角は帯・札の台の上
 *   5. ピポは塗りの先頭を走り、どの形（走る・ダッシュ・見上げる・振り返る・跳ぶ・受け取る・バンザイ）でも四角から出ない。
 *      跳んでも札の台に掛からない。顔の幅は場面の幅の 13.5%
 *   6. ハート・速さの線・土けむり・沿道は、どの溜まり具合・どのくじでも四角から出ない。ハートは絶え間なく出て
 *      （いつ見ても3〜5個）、字（いまの額・札の台）に重ならない。沿道は帯と札に掛からない
 *   7. くじは同じ芸を続けない・止まりきらない。ちゅ～るを受け取ったあとに帯が前の額から今の額まで伸びる
 */
import React from "react";
import renderer, { act } from "react-test-renderer";
import { Dimensions } from "react-native";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { THEMES, themeAt, themeFromParam } from "../themes";
import { CASTLE_TIMES, PIG_BOX, castleBox } from "../season/bank/castle";
import {
  HEART,
  HEART_GAP,
  HEART_GAP_OVER,
  HEART_LIFE,
  HEART_POOL,
  HOP_LIFT,
  LINE_H,
  ROADSIDE,
  RUN_FONT,
  RUN_FRAMES,
  RUN_POSES,
  dustPuffs,
  frameKeys,
  isRunFrame,
  fillWidth,
  heartFlights,
  heartKeyBounds,
  hopLift,
  pipoBounds,
  pipoForms,
  pipoRange,
  pipoXAt,
  readRunDef,
  roadsideBand,
  runBox,
  runFiles,
  runLayout,
  runLevel,
  runOver,
  signTextHeight,
  spriteSize,
  surgeAt,
  trailLines,
  type Rect,
  type RunLayout,
} from "../season/bank/run";
import { RUN_GAP, TRICK_MS, initialRunBrain, nextRunAction, runActionMs, type RunTrick } from "../season/bank/runBrain";
import { seededRandom } from "../season/plan";

/* 絵の読み込みは、この箱では DOM が無いので、すぐ読めたことにする */
jest.mock("../season/useSeason", () => ({
  loadImage: (url: string) => Promise.resolve({ url, width: 120, height: 94 }),
}));
// eslint-disable-next-line import/first
import { RunBank, resetRunBankForTest } from "../season/bank/RunBank";

const jst = (s: string) => new Date(`${s}+09:00`);
const jan = THEMES.find((t) => t.id === "jan2027")!;
const PUB = join(__dirname, "../../../public");
const DIR = join(PUB, jan.runBank!.dir);
const RAW = JSON.parse(readFileSync(join(DIR, "run.json"), "utf-8"));
const def = readRunDef(RAW)!;
const SIZES = [150, 218, 332];
const inside = (r: Rect, W: number, H: number, pad = 0) => r.x >= -pad && r.y >= -pad && r.x + r.w <= W + pad && r.y + r.h <= H + pad;
const levels = Array.from({ length: 101 }, (_, i) => i / 100);

describe("1. 期間と、配信に出すか", () => {
  it("1/1 0:00〜2/1 0:00（JST）。いまは live: false で、試し見 ?theme=jan2027 だけで出る", () => {
    expect(jan.from).toBe("2027-01-01T00:00");
    expect(jan.until).toBe("2027-02-01T00:00");
    expect(jan.live).toBe(false);
    expect(themeAt(jst("2027-01-15T12:00:00"))).toBeNull();
    expect(themeFromParam("jan2027")?.id).toBe("jan2027");
  });
  it("live を外せば 1/1 0:00 から 1/31 23:59 まで出て、前は12月、2/1 からは豚", () => {
    const on = THEMES.map((t) => (t.id === "jan2027" ? { ...t, live: true } : t));
    expect(themeAt(jst("2026-12-31T23:59:00"), on)?.id).toBe("christmas");
    expect(themeAt(jst("2027-01-01T00:00:00"), on)?.id).toBe("jan2027");
    expect(themeAt(jst("2027-01-31T23:59:00"), on)?.id).toBe("jan2027");
    expect(themeAt(jst("2027-02-01T00:00:00"), on)).toBeNull();
  });
  it("貯金箱は走るピポだけを持つ（ほかの貯金箱・7段の動画を持たない）", () => {
    expect(jan.runBank).toEqual({ kind: "run", dir: "/alert/themes/jan2027" });
    expect(jan.castleBank).toBeUndefined();
    expect(jan.xmasBank).toBeUndefined();
    expect(jan.rigBank).toBeUndefined();
    expect(jan.fxVideo).toBeUndefined();
    expect(jan.tiers).toHaveLength(1);
  });
});

describe("2. 置いてある部品", () => {
  /** PNG の幅・高さ（IHDR） */
  const pngSize = (f: string) => {
    const b = readFileSync(join(DIR, f));
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
  };
  it("run.json が読めて、呼ぶ絵が全部ある。ポーズは8つ（走る4コマ・跳ぶ・振り返る・受け取る・バンザイ）", () => {
    expect(def).not.toBeNull();
    for (const f of runFiles(def)) expect(existsSync(join(DIR, f))).toBe(true);
    expect(Object.keys(def.pipo.poses).sort()).toEqual([...RUN_POSES].sort());
  });
  it("絵の大きさが表と同じ（ずれると足もとと顔が跳ねる）", () => {
    for (const p of RUN_POSES) expect(pngSize(def.pipo.poses[p].file)).toEqual(def.pipo.poses[p].size);
    for (const f of def.heart.files) expect(pngSize(f)).toEqual(def.heart.size);
    expect(pngSize(def.goal.file)).toEqual(def.goal.size);
    expect(pngSize(def.roadside.near.file)).toEqual(def.roadside.near.size);
    expect(pngSize(def.roadside.far.file)).toEqual(def.roadside.far.size);
  });
  it("欠けていれば読まない（部品の欠けた道を出さない。豚に落ちる）", () => {
    expect(readRunDef(null)).toBeNull();
    expect(readRunDef({ ...RAW, pipo: { ...RAW.pipo, poses: { run0: RAW.pipo.poses.run0 } } })).toBeNull();
    expect(readRunDef({ ...RAW, heart: { files: ["heart.png"] } })).toBeNull();
    expect(readRunDef({ ...RAW, heart: { ...RAW.heart, files: [] } })).toBeNull();
    expect(readRunDef({ ...RAW, roadside: { near: RAW.roadside.near } })).toBeNull();
    expect(readRunDef({ ...RAW, goal: { ...RAW.goal, text: [0.9, 0.2, 0.1, 0.8] } })).toBeNull();
    expect(readRunDef({ ...RAW, colors: { ...RAW.colors, fill: ["#fff"] } })).toBeNull();
  });
  it("ちゅ～るは共通の絵（道の部品に持たない）", () => {
    expect(runFiles(def).some((f) => /treat|coin/.test(f))).toBe(false);
  });
});

describe("3. 大きさは豚と同じ物差し", () => {
  it("場面は豚の 1.6 倍（11月の城・12月と同じ式）", () => {
    for (const w of SIZES) expect(runBox(w)).toEqual(castleBox(w));
    expect(runBox(218).width / (218 * PIG_BOX.w)).toBeCloseTo(CASTLE_TIMES, 1);
  });
  it("道・札・柱は四角の中で、道と札で幅・高さとも 97% 以上を使う（豚の 1.55 倍以上。1.5 を割らない）", () => {
    for (const w of SIZES) {
      const box = runBox(w);
      const L = runLayout(box, def);
      for (const r of [L.bar, L.board, L.post, L.text, L.amount]) expect(inside(r, L.W, L.H)).toBe(true);
      const left = Math.min(L.bar.x, L.board.x);
      const right = Math.max(L.bar.x + L.bar.w, L.board.x + L.board.w);
      const top = Math.min(L.bar.y, L.board.y);
      const bottom = Math.max(L.bar.y + L.bar.h, L.board.y + L.board.h);
      expect((right - left) / L.W).toBeGreaterThan(0.97);
      expect((bottom - top) / L.H).toBeGreaterThan(0.97);
    }
  });
  it("ゴールの柱は帯の右の端の丸い所の真ん中に立ち、札の台の真ん中を支える", () => {
    const L = runLayout(runBox(218), def);
    expect(L.bar.x + L.bar.w - L.bar.h / 2).toBeCloseTo(L.goalX, 5);
    expect(L.post.x + L.post.w / 2).toBeCloseTo(L.goalX, 5);
    expect(L.board.x + L.board.w / 2).toBeCloseTo(L.goalX, 5);
    expect(L.post.y + L.post.h).toBeGreaterThan(L.bar.y);
  });
});

describe("4. 字", () => {
  it("いまの額がいちばん大きく、旅の名前と目標額はその 6〜7 割（同じ大きさ）", () => {
    expect(RUN_FONT.amount).toBeGreaterThan(RUN_FONT.target);
    expect(RUN_FONT.target / RUN_FONT.amount).toBeGreaterThanOrEqual(0.6);
    expect(RUN_FONT.target / RUN_FONT.amount).toBeLessThanOrEqual(0.7);
    expect(RUN_FONT.label).toBe(RUN_FONT.target);
  });
  it("いまの額は豚の字（20px）くらい（Dimensions の幅 218 のとき）", () => {
    const L = runLayout(runBox(218), def);
    expect(L.font.amount).toBeGreaterThan(18);
    expect(L.font.amount).toBeLessThan(23);
  });
  it("字の四角は帯・札の台の上（絵の上に直に乗せない）。いまの額は帯の高さに縁取りごと収まる", () => {
    for (const w of SIZES) {
      const L = runLayout(runBox(w), def);
      const within = (a: Rect, b: Rect) => a.x >= b.x - 0.01 && a.y >= b.y - 0.01 && a.x + a.w <= b.x + b.w + 0.01 && a.y + a.h <= b.y + b.h + 0.01;
      expect(within(L.amount, L.bar)).toBe(true);
      expect(within(L.text, L.board)).toBe(true);
      expect(L.font.amount * 1.2).toBeLessThan(L.bar.h);
      // 札の台に2行（旅の名前・目標額）が入る
      expect(signTextHeight(L)).toBeLessThan(L.text.h);
    }
  });
  it("「目標 80,000円」が縮めずに札の台に入る幅（字の幅は 全角 1・数字 0.6 で数える）", () => {
    const L = runLayout(runBox(218), def);
    const est = L.font.target * (3 * 1 + 1 * 0.3 + 6 * 0.6);
    expect(est).toBeLessThan(L.text.w * 0.96);
  });
});

describe("5. ピポ", () => {
  it("顔の幅は場面の幅の 13.5%（城と同じ。配信の実寸で顔と表情が分かる）", () => {
    for (const p of RUN_POSES) {
      const sp = def.pipo.poses[p];
      const { k } = spriteSize(def, 285, p);
      expect(((sp.face[2] - sp.face[0]) * k) / 285).toBeCloseTo(0.135, 3);
    }
  });
  it("走る絵は4コマを順に入れ替え、どの時刻も見えている走る絵はちょうど1枚", () => {
    expect(RUN_FRAMES.length).toBe(4);
    // 段のキーフレーム（同じ offset に2つ並ぶ所で切り替わる）の、時刻 t の値
    const at = (keys: { opacity: number; offset: number }[], t: number) => {
      let v = keys[0].opacity;
      for (const k of keys) if (k.offset <= t) v = k.opacity;
      return v;
    };
    for (let j = 0; j < 400; j++) {
      const t = j / 400;
      const vis = RUN_FRAMES.map((_, i) => at(frameKeys(i, RUN_FRAMES.length), t));
      expect(vis.filter((v) => v === 1).length).toBe(1);
      expect(vis.indexOf(1)).toBe(Math.floor(t * RUN_FRAMES.length));
    }
  });
  it("塗りの先頭を走る: 溜まるほど右へ。0% は左の端、100% はゴールの柱", () => {
    for (const w of SIZES) {
      const L = runLayout(runBox(w), def);
      const xs = levels.map((lv) => pipoXAt(def, L, lv));
      for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThanOrEqual(xs[i - 1]);
      expect(xs[0]).toBe(pipoRange(def, L).min);
      expect(xs[100]).toBeCloseTo(L.goalX, 5);
      // 途中は塗りの頭のすぐ後ろ（帯の高さの半分以内）
      const head = L.bar.x + fillWidth(L, 0.5);
      expect(Math.abs(xs[50] - head)).toBeLessThan(L.bar.h * 0.5);
    }
  });
  it("どの形（走る・ダッシュ・見上げる・振り返る・跳ぶ・受け取る・バンザイ）でも、どの溜まり具合でも四角から出ない", () => {
    for (const w of SIZES) {
      const L = runLayout(runBox(w), def);
      const forms = pipoForms(L.H);
      for (const lv of levels) {
        const x = pipoXAt(def, L, lv);
        for (const f of forms) expect(inside(pipoBounds(def, L.W, f, x, L.ground), L.W, L.H)).toBe(true);
        // ダッシュで前へ出たところ（前傾いっぱい）
        const s = surgeAt(def, L, x);
        for (const f of forms.filter((g) => isRunFrame(g.pose)))
          expect(inside(pipoBounds(def, L.W, f, x + s, L.ground), L.W, L.H)).toBe(true);
      }
    }
  });
  it("ダッシュで前へ出る（0% の近くでは、場面の幅の 4% 以上）", () => {
    const L = runLayout(runBox(218), def);
    expect(surgeAt(def, L, pipoXAt(def, L, 0))).toBeGreaterThan(L.W * 0.04);
  });
  it("跳んでも札の台に掛からず、四角の上の端に届かない", () => {
    for (const w of SIZES) {
      const L = runLayout(runBox(w), def);
      for (const pose of ["jump", "cheer"] as const) {
        const lift = hopLift(def, L, pose);
        expect(lift).toBeGreaterThan(L.H * 0.04);
        expect(lift).toBeLessThanOrEqual(L.H * HOP_LIFT + 1e-9);
        for (const lv of [0, 0.5, 1]) {
          const r = pipoBounds(def, L.W, { pose, dir: 1, tilt: pose === "jump" ? 7 : 0, lift, scale: 1.012 }, pipoXAt(def, L, lv), L.ground);
          expect(r.y).toBeGreaterThan(L.board.y + L.board.h);
        }
      }
    }
  });
  it("対照: 範囲の外（右の端）に置くと、四角から出たと分かる", () => {
    const L = runLayout(runBox(218), def);
    const f = pipoForms(L.H)[0];
    expect(inside(pipoBounds(def, L.W, f, L.W - 2, L.ground), L.W, L.H)).toBe(false);
  });
});

describe("6. ハート・速さの線・土けむり", () => {
  const from = (L: RunLayout, x: number) => {
    const r = spriteSize(def, L.W, "run0");
    return { x: x - r.w * 0.22, y: L.ground - r.h * 0.72 };
  };
  it("ハートは、どの溜まり具合・どのくじでも、どのコマも四角の中（傾けても広げても）", () => {
    for (const w of SIZES) {
      const L = runLayout(runBox(w), def);
      for (const lv of levels.filter((_, i) => i % 5 === 0)) {
        const x = pipoXAt(def, L, lv);
        for (let seed = 0; seed < 40; seed++) {
          for (const f of heartFlights(L, from(L, x), 3, seededRandom(`h-${seed}`)))
            for (const k of f.keys) expect(inside(heartKeyBounds(f, k), L.W, L.H)).toBe(true);
        }
      }
    }
  });
  it("ハートは後ろ（左）へ弧を描いて2回跳ね（2回目は低い）、大きさと間がばらつく", () => {
    const L = runLayout(runBox(218), def);
    const x = pipoXAt(def, L, 0.6);
    const fs = heartFlights(L, from(L, x), 3, seededRandom("arc"));
    for (const f of fs) {
      const ys = f.keys.map((k) => k.y);
      expect(f.keys[f.keys.length - 1].x).toBeLessThan(f.keys[0].x);
      expect(Math.min(...ys)).toBeLessThan(f.keys[0].y - L.H * 0.1);
      expect(f.keys[0].o).toBe(0);
      expect(f.keys[f.keys.length - 1].o).toBe(0);
      // 時刻は 0 から 1 へ並ぶ（WAAPI の offset）
      expect(f.keys[0].t).toBe(0);
      expect(f.keys[f.keys.length - 1].t).toBe(1);
      for (let i = 1; i < f.keys.length; i++) expect(f.keys[i].t).toBeGreaterThan(f.keys[i - 1].t);
      // 山が2つ（1回目の山 → 谷 → 2回目の山。2回目は低い）
      const peaks = ys.filter((y, i) => i > 0 && i < ys.length - 1 && y < ys[i - 1] && y <= ys[i + 1]);
      expect(peaks.length).toBe(2);
      expect(peaks[1]).toBeGreaterThan(peaks[0]);
    }
    const sizes = new Set(fs.map((f) => f.size.toFixed(2)));
    expect(sizes.size).toBe(3);
    expect(fs[1].delay - fs[0].delay).not.toBeCloseTo(fs[2].delay - fs[1].delay, 0);
    for (const f of fs) {
      expect(f.size).toBeGreaterThanOrEqual(L.W * HEART.size * HEART.min - 1e-9);
      expect(f.size).toBeLessThanOrEqual(L.W * HEART.size * HEART.max + 1e-9);
    }
  });
  it("ハートは12月の試作（5.8%）の約2倍。いつ見ても3〜5個（100% を超えたら6個まで。絶え間なく出す。寿命 ÷ 間）", () => {
    expect(HEART.size / 0.058).toBeGreaterThanOrEqual(1.8);
    expect(HEART.size / 0.058).toBeLessThanOrEqual(2);
    // RunBank と同じ並び（間は HEART_GAP、超えたら HEART_GAP_OVER、寿命は HEART_LIFE）で 60 秒出したとき、不透明度 0.5 以上で見えている数
    const L = runLayout(runBox(218), def);
    for (const [lv, gap] of [[0.5, HEART_GAP], [1, HEART_GAP_OVER]] as const) {
      const x = pipoXAt(def, L, lv);
      const rnd = seededRandom("count");
      const born: { at: number; f: ReturnType<typeof heartFlights>[number] }[] = [];
      for (let t = 120; t < 60000; t += gap[0] + (gap[1] - gap[0]) * rnd()) {
        const [f] = heartFlights(L, from(L, x), 1, rnd);
        born.push({ at: t + f.delay, f });
      }
      const opacityAt = (f: (typeof born)[number]["f"], q: number) => {
        const k = f.keys;
        for (let i = 1; i < k.length; i++)
          if (q <= k[i].t) return k[i - 1].o + ((k[i].o - k[i - 1].o) * (q - k[i - 1].t)) / (k[i].t - k[i - 1].t);
        return 0;
      };
      let min = Infinity;
      let max = 0;
      let alive = 0;
      for (let t = 3000; t < 60000; t += 50) {
        const on = born.filter((b) => t >= b.at && t < b.at + b.f.ms && opacityAt(b.f, (t - b.at) / b.f.ms) >= 0.5).length;
        min = Math.min(min, on);
        max = Math.max(max, on);
        alive = Math.max(alive, born.filter((b) => t >= b.at && t < b.at + b.f.ms).length);
      }
      expect(min).toBeGreaterThanOrEqual(3);
      expect(max).toBeLessThanOrEqual(lv < 1 ? 5 : 6);
      // 使い回す数は、同時に飛ぶ数と芸の着地の3個より多い（足りないと飛んでいる途中のハートが消える）
      expect(HEART_POOL).toBeGreaterThanOrEqual(alive + 3);
      expect(HEART_LIFE[1] / gap[0] + 3).toBeLessThanOrEqual(HEART_POOL);
    }
  });
  it("ハートは字に重ならない: いまの額（帯）より上、札の台（旅の名前・目標額）に掛からない", () => {
    const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    for (const w of SIZES) {
      const L = runLayout(runBox(w), def);
      for (const lv of levels.filter((_, i) => i % 5 === 0)) {
        const x = pipoXAt(def, L, lv);
        for (let seed = 0; seed < 20; seed++)
          for (const f of heartFlights(L, from(L, x), 3, seededRandom(`t-${seed}`)))
            for (const k of f.keys) {
              const r = heartKeyBounds(f, k);
              expect(r.y + r.h).toBeLessThanOrEqual(L.bar.y);
              expect(hit(r, L.board)).toBe(false);
            }
      }
    }
  });
  it("対照: 札の台の下に置いたまま高く跳ばせると、台に掛かる（台の下で高さを抑えているのが効いている）", () => {
    const L = runLayout(runBox(218), def);
    const x = pipoXAt(def, L, 1);
    const [f] = heartFlights(L, from(L, x), 1, seededRandom("roof"));
    const top = Math.min(...f.keys.map((k) => heartKeyBounds(f, k).y));
    expect(top).toBeGreaterThanOrEqual(L.board.y + L.board.h);
    // 抑えずに、くじのいちばん高い弧（0.38H）で跳ばせたときの頂は、台の下の端より上に出る
    expect(f.keys[0].y - L.H * 0.38 - f.size / 2).toBeLessThan(L.board.y + L.board.h);
  });
  it("沿道は四角の中で、地面（帯の上のふち）に足を着け、札の台に掛からない。淡く、富士は近い列よりゆっくり", () => {
    for (const w of SIZES) {
      const L = runLayout(runBox(w), def);
      for (const which of ["near", "far"] as const) {
        const b = roadsideBand(def, L, which);
        expect(inside(b, L.W, L.H)).toBe(true);
        expect(b.y + b.h).toBeCloseTo(L.bar.y, 6);
        expect(b.y).toBeGreaterThan(L.board.y + L.board.h);
        expect(b.opacity).toBeLessThanOrEqual(0.65);
        // 絵1枚の幅は四角の幅以上（同じ並びが一度に2回見えない）
        expect(b.tile).toBeGreaterThanOrEqual(L.W);
      }
      expect(ROADSIDE.far.speed).toBeLessThan(ROADSIDE.near.speed);
    }
  });
  it("対照: 0% の近く（左に空きが無い）では、飛ぶ幅を空きまで縮めている（縮めないと左の端から出る）", () => {
    const L = runLayout(runBox(218), def);
    const x = pipoXAt(def, L, 0);
    const f0 = from(L, x);
    expect(f0.x - L.W * 0.1).toBeLessThan(L.W * HEART.size);
    for (const f of heartFlights(L, f0, 3, seededRandom("edge"))) {
      expect(f.keys[f.keys.length - 1].x).toBeGreaterThan(0);
      // 後ろに空きが無いので、前（右）へ跳ねて広がる（同じ所に縦に積み上がらない）
      expect(f.keys[f.keys.length - 1].x - f.keys[0].x).toBeGreaterThan(L.W * 0.15);
    }
  });
  it("速さの線は、流れきっても四角の左の端から出ない。体の高さに並ぶ", () => {
    for (const w of SIZES) {
      const L = runLayout(runBox(w), def);
      for (const lv of levels) {
        const x = pipoXAt(def, L, lv);
        for (const ln of trailLines(def, L, x)) {
          expect(ln.x - ln.len - ln.travel).toBeGreaterThanOrEqual(0);
          expect(ln.x).toBeLessThanOrEqual(x);
          expect(ln.y - ln.h / 2).toBeGreaterThan(0);
          expect(ln.y + ln.h / 2).toBeLessThan(L.ground);
          // 太い線（12月の試作の 1.2% の倍以上。配信の実寸で暗い道に消えない）
          expect(ln.h).toBeGreaterThanOrEqual(Math.max(2.5, L.H * Math.min(...LINE_H)) - 1e-9);
          expect(Math.min(...LINE_H)).toBeGreaterThanOrEqual(0.024);
        }
      }
      // 50% のあたりでは、線がしっかり見える長さ
      const mid = trailLines(def, L, pipoXAt(def, L, 0.5));
      expect(Math.min(...mid.map((l) => l.len))).toBeGreaterThan(L.W * 0.08);
    }
  });
  it("土けむりは、流れて広がりきっても四角の中", () => {
    for (const w of SIZES) {
      const L = runLayout(runBox(w), def);
      for (const lv of levels) {
        for (const d of dustPuffs(def, L, pipoXAt(def, L, lv))) {
          const r = d.r * d.grow;
          expect(inside({ x: d.x + d.dx - r, y: d.y + d.dy - r, w: 2 * r, h: 2 * r }, L.W, L.H)).toBe(true);
          expect(inside({ x: d.x - r, y: d.y - r, w: 2 * r, h: 2 * r }, L.W, L.H)).toBe(true);
        }
      }
    }
  });
});

describe("7. くじと、アラート明け", () => {
  /** `seconds` 秒ぶん机の上で回した出来事の並び */
  const simulate = (seed: string, overflow: boolean, seconds = 90) => {
    const r = seededRandom(seed);
    const st = initialRunBrain(r, overflow);
    const tricks: RunTrick[] = [];
    let longestRun = 0;
    while (st.t < seconds * 1000) {
      const a = nextRunAction(st, r);
      if (a.kind === "trick") tricks.push(a.trick);
      else longestRun = Math.max(longestRun, a.ms);
      st.t += runActionMs(a);
    }
    return { tricks, longestRun };
  };
  it("同じ芸を2回続けない（どのくじの並びでも）", () => {
    for (let s = 0; s < 60; s++) {
      for (const over of [false, true]) {
        const { tricks } = simulate(`b-${s}`, over);
        for (let i = 1; i < tricks.length; i++) expect(tricks[i]).not.toBe(tricks[i - 1]);
      }
    }
  });
  it("対照: 前の芸を忘れさせると、同じ芸が続く並びが出る（見張りが効いている）", () => {
    let repeats = 0;
    for (let s = 0; s < 30; s++) {
      const r = seededRandom(`c-${s}`);
      const st = initialRunBrain(r, false);
      let last: RunTrick | null = null;
      while (st.t < 90000) {
        st.lastTrick = null;
        const a = nextRunAction(st, r);
        if (a.kind === "trick") {
          if (a.trick === last) repeats++;
          last = a.trick;
        }
        st.t += runActionMs(a);
      }
    }
    expect(repeats).toBeGreaterThan(0);
  });
  it("90 秒のうちに4つの芸（ダッシュ・跳ぶ・振り返る・見上げる）が全部入り、バンザイは 100% を超えたときだけ", () => {
    for (let s = 0; s < 20; s++) {
      const a = simulate(`d-${s}`, false);
      expect(new Set(a.tricks)).toEqual(new Set(["dash", "hop", "wave", "lookUp"]));
      const b = simulate(`d-${s}`, true);
      expect(b.tricks).toContain("cheer");
    }
  });
  it("止まりきらない: 走るだけの長さは 4.2 秒まで、出来事は 1.5 秒まで（座る・眠るは持たない）", () => {
    for (let s = 0; s < 20; s++) expect(simulate(`e-${s}`, false).longestRun).toBeLessThanOrEqual(RUN_GAP[1] + 1);
    for (const ms of Object.values(TRICK_MS)) expect(ms).toBeLessThanOrEqual(1500);
  });

  /* ---- 描いて確かめる（DOM の代わりに、style と属性を書く所だけ持つ） ---- */
  type Fake = { style: Record<string, string>; log: string[]; attrs: Record<string, string> };
  let nodes: { fill: Fake[]; host: Fake[] };
  const fake = (element: { props: Record<string, unknown> }) => {
    const log: string[] = [];
    const attrs: Record<string, string> = {};
    const style = new Proxy({} as Record<string, string>, {
      set(t, k, v) {
        t[k as string] = v;
        if (k === "transform") log.push(String(v));
        return true;
      },
    });
    const node = {
      style,
      log,
      attrs,
      offsetWidth: 40,
      setAttribute: (k: string, v: string) => {
        attrs[k] = v;
        if (k === "data-run-phase") log.push(`phase:${v}`);
      },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
      firstElementChild: { style: {} as Record<string, string> },
      animate: undefined,
    };
    if (element.props["data-run-fill"]) nodes.fill.push(node);
    if (element.props["data-run-bank"]) nodes.host.push(node);
    return node;
  };
  const bank = (amount: number, pending: boolean) => (
    <RunBank
      theme={jan}
      def={jan.runBank!}
      currentAmount={amount}
      targetAmount={50000}
      label="インド旅"
      alertPending={pending}
      fallback={null}
    />
  );
  const fillX = (tf: string) => Number(tf.match(/translateX\(([-\d.]+)px\)/)?.[1]);

  beforeEach(() => {
    jest.useFakeTimers();
    resetRunBankForTest();
    nodes = { fill: [], host: [] };
    (global as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({ ok: true, json: async () => RAW }));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("札の2行は、描いた要素の行の高さで数えても札の字の場所に収まる（目標額が下の金の枠に乗らない）", async () => {
    // 配信の条件（Dimensions の幅 218）で描く。字が既定の 16px より小さいこの幅でだけ、はみ出しが出る
    const win = Dimensions.get("window");
    Dimensions.set({ window: { ...win, width: 218, height: 388 } });
    let r!: renderer.ReactTestRenderer;
    await act(async () => {
      r = renderer.create(bank(1000, false), { createNodeMock: fake });
    });
    // 行の高さは、行（div）の字の大きさ × lineHeight で決まる。中の span だけに大きさを付けると、行は既定の 16px で決まる
    const lineOf = (role: string) => {
      const line = r.root.findByProps({ "data-ink-role": role }).parent!;
      const box = line.parent!;
      const size = (line.props.style as React.CSSProperties).fontSize ?? 16;
      return { h: Number(size) * Number(box.props.style.lineHeight), room: Number(box.props.style.height) };
    };
    const a = lineOf("label");
    const b = lineOf("target");
    await act(async () => {
      r.unmount();
    });
    Dimensions.set({ window: win });
    expect(a.h + b.h).toBeLessThanOrEqual(a.room);
  });

  /** 開いて、投げ銭が来て、アラートで消えて、明けて出直す。`pendingWired` が false なら、待っていることを渡し忘れた形 */
  const flow = async (pendingWired: boolean) => {
    let r!: renderer.ReactTestRenderer;
    await act(async () => {
      r = renderer.create(bank(1000, false), { createNodeMock: fake });
    });
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    // 投げ銭は額を足してからアラートを出す（そのすきまに額の増えが来る）
    await act(async () => {
      r.update(bank(26000, pendingWired));
    });
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    const before = nodes.fill[nodes.fill.length - 1].log.slice();
    await act(async () => {
      r.unmount();
    });
    let after!: renderer.ReactTestRenderer;
    await act(async () => {
      after = renderer.create(bank(26000, false), { createNodeMock: fake });
    });
    const host = nodes.host[nodes.host.length - 1];
    const fill = nodes.fill[nodes.fill.length - 1];
    for (let i = 0; i < 40; i++) {
      await act(async () => {
        jest.advanceTimersByTime(100);
      });
    }
    after.unmount();
    return { before, host, fill };
  };

  it("ちゅ～るを受け取り（treats）→ バンザイのあとに、帯が前の額（2%）から今の額（52%）まで伸びる", async () => {
    const { before, host, fill } = await flow(true);
    const L = runLayout(runBox(Dimensions.get("window").width), def);
    const at = (lv: number) => fillWidth(L, lv) - L.bar.w;
    const phases = host.log.filter((s) => s.startsWith("phase:"));
    expect(phases.indexOf("phase:treats")).toBeGreaterThanOrEqual(0);
    expect(phases.indexOf("phase:treats")).toBeLessThan(phases.indexOf("phase:rise"));
    expect(phases.indexOf("phase:rise")).toBeLessThan(phases.lastIndexOf("phase:idle"));
    // 帯の動き: 受け取るあいだ（rise の前）は前の額のまま、rise で今の額まで伸びる。途中は増えるだけ
    const xs = fill.log.map(fillX).filter((v) => Number.isFinite(v));
    expect(xs[0]).toBeCloseTo(at(1000 / 50000), 1);
    expect(xs[xs.length - 1]).toBeCloseTo(at(26000 / 50000), 1);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThanOrEqual(xs[i - 1] - 1e-6);
    // アラートを待っていたあいだ（before）に、帯は今の額まで伸びていない
    const pre = before.map(fillX).filter((v) => Number.isFinite(v));
    expect(pre[pre.length - 1]).toBeCloseTo(at(1000 / 50000), 1);
  });
  it("対照: アラートを待っていることを渡さないと、明ける前に伸びてしまい、明けてもちゅ～るが飛ばない", async () => {
    const { host } = await flow(false);
    expect(host.log).not.toContain("phase:treats");
  });
});

/** 溜まり具合と、超えたか */
describe("8. 溜まり具合", () => {
  it("0〜1 に収め、100% ちょうどは超えていない", () => {
    expect(runLevel(40000, 80000)).toBe(0.5);
    expect(runLevel(100000, 80000)).toBe(1);
    expect(runLevel(10, 0)).toBe(0);
    expect(runOver(80000, 80000)).toBe(false);
    expect(runOver(80001, 80000)).toBe(true);
  });
  it("0% は塗らず、少しでも溜まれば丸い頭が見える。100% で帯いっぱい", () => {
    const L = runLayout(runBox(218), def);
    expect(fillWidth(L, 0)).toBe(0);
    expect(fillWidth(L, 0.001)).toBeGreaterThan(L.bar.h * 0.7);
    expect(fillWidth(L, 1)).toBeCloseTo(L.bar.w, 6);
  });
});
