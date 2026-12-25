/**
 * だるまの貯金箱（2027年1月〜の旅。#1936。オーナー 2026-12-23「だるまの貯金箱とピポで行きましょう」）。
 *
 *   npx jest app/alertbox/__tests__/run.test.tsx
 *
 * 守りたいのは8つ。
 *   1. 期間は 1/1 0:00〜2/1 0:00（JST）。期間の前は12月、あとは豚。投げ銭の演出7段の動画を持つ
 *   2. 置いてある部品（run.json）が読めて、絵が全部あり、大きさが表と同じ。欠けていれば読まない
 *   3. 大きさは豚と同じ物差しで 1.6 倍。だるまは枠の高さの約6割。ピポの顔は12月（場面の幅の 13.5%）より大きく、
 *      どのポーズでも同じ幅で、足もとが同じ高さ。頭に乗っても、跳んでも、鏡もちが枠の上で切れない
 *   4. 字は3行とも地面の面の中。いまの額がいちばん大きい。だるまも、手前を走るピポも、字に掛からない
 *   5. 窓の小判は額のぶんだけ。右の目は 100% で開く。目の貼り替えは同じ高さで左右に対
 *   6. 7つの飾りが円のふちに沿って回り続け、いつも4〜5個見える
 *   7. ハートは絶え間なく、枠の中で、字にもだるまの目にも重ならない
 *   8. 同じ芸を続けない。アラート明けは、ちゅ～るを受け取ったあとに小判が前の額から今の額まで上がる
 */
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import React from "react";
import renderer, { act } from "react-test-renderer";
import { THEMES, themeAt, themeFromParam } from "../themes";
import {
  COINS_WIDE,
  HEART_GAP,
  HEART_GAP_OVER,
  HEART_LIFE,
  HEART_POOL,
  POSES,
  RIDE,
  RUN_CYCLE,
  RUN_FONT,
  bodyLine,
  coinLevel,
  coinTop,
  eyeOpen,
  greyClip,
  eyeRects,
  groundY,
  heartFlights,
  heartKeyBounds,
  orbit,
  poseBox,
  poseHold,
  propsInView,
  readRunDef,
  rideFoot,
  runBox,
  runFiles,
  runLayout,
  runLevel,
  runOver,
  textRows,
  windowRect,
  zoomed,
  type Rect,
  type RunLayout,
} from "../season/bank/run";
import { NAP_GAP, RUN_GAP, initialRunBrain, nextRunAction, runActionMs, type RunTrick } from "../season/bank/runBrain";
import { dashReach, groundAtFn, jumpRoom, poseReach, runnerSpots } from "../season/bank/runner";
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
const each = (fn: (L: RunLayout) => void) => SIZES.forEach((w) => fn(runLayout(runBox(w), def)));
const inside = (r: Rect, W: number, H: number) => r.x >= -1e-6 && r.y >= -1e-6 && r.x + r.w <= W + 1e-6 && r.y + r.h <= H + 1e-6;
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** 絵の大きさ（PNG と、透明つきの WebP） */
const artSize = (f: string) => {
  const b = readFileSync(f);
  if (b.toString("latin1", 8, 12) !== "WEBP") return [b.readUInt32BE(16), b.readUInt32BE(20)];
  expect(b.toString("latin1", 12, 16)).toBe("VP8X");
  return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
};
/** 字の幅（全角 1・数字 0.6・カンマ 0.3 で数える）。いちばん長くなる額で */
/** 字の幅の見積もり。旅の名前は本物の長さ（オーナー 2026-12-25「目標はインドを旅したい！にかえてください」） */
const widths = (L: RunLayout) => ({ label: L.font.label * "インドを旅したい！".length, amount: L.font.amount * (6 * 0.6 + 0.3 + 1), target: L.font.target * (2 + 0.3 + 6 * 0.6 + 0.3 + 1) });

describe("1. 期間と、配信に出すか", () => {
  it("1/1 0:00 から 1/31 23:59 まで（JST）配信に出る。前は12月、2/1 からは豚。試し見でも出る", () => {
    expect([jan.from, jan.until]).toEqual(["2027-01-01T00:00", "2027-02-01T00:00"]);
    expect(jan.live).not.toBe(false);
    expect(themeAt(jst("2026-12-31T23:59:00"))?.id).toBe("christmas");
    expect(themeAt(jst("2027-01-01T00:00:00"))?.id).toBe("jan2027");
    expect(themeAt(jst("2027-01-31T23:59:00"))?.id).toBe("jan2027");
    expect(themeAt(jst("2027-02-01T00:00:00"))).toBeNull();
    expect(themeFromParam("jan2027")?.id).toBe("jan2027");
  });
  it("貯金箱はだるまだけを持ち、投げ銭の演出は1月の7段の動画", () => {
    expect(jan.runBank).toEqual({ kind: "run", dir: "/alert/themes/jan2027" });
    expect([jan.castleBank, jan.xmasBank, jan.rigBank]).toEqual([undefined, undefined, undefined]);
    expect([jan.fxVideo?.dir, jan.fxVideo?.live, jan.fxVideo?.tiers.length]).toEqual(["/alert/themes/jan2027/fx", true, 7]);
    expect(jan.tiers).toHaveLength(1);
  });
});

describe("2. 置いてある部品", () => {
  it("run.json の絵が全部あり、大きさが表と同じ", () => {
    for (const f of runFiles(def)) expect(existsSync(join(DIR, f))).toBe(true);
    const d = def.daruma;
    expect(artSize(join(DIR, d.body))).toEqual(d.size);
    expect(artSize(join(DIR, d.grey))).toEqual(d.size);
    expect(artSize(join(DIR, d.coins))).toEqual(d.coinsSize);
    for (const e of [d.eye, d.closed]) expect(artSize(join(DIR, e.file))).toEqual(e.size);
    for (const p of POSES) expect(artSize(join(DIR, def.pipo.poses[p].file))).toEqual(def.pipo.poses[p].size);
    for (const p of def.props) expect(artSize(join(DIR, p.file))).toEqual(p.size);
    for (const f of def.heart.files) expect(artSize(join(DIR, f))).toEqual(def.heart.size);
  });
  it("ピポの13枚は、どれも違う絵。前の版の絵（切り絵・白い体のだるま）は残っていない", () => {
    expect(new Set(POSES.map((p) => def.pipo.poses[p].file)).size).toBe(POSES.length);
    for (const f of ["rig", "daruma/daruma-empty.png", "daruma/daruma-full.png", "daruma/eye-ink.png"]) expect(existsSync(join(DIR, f))).toBe(false);
  });
  it("欠けていれば読まない（豚に落ちる）", () => {
    expect(readRunDef(null)).toBeNull();
    for (const k of ["daruma", "pipo", "props", "heart", "colors"]) expect(readRunDef({ ...RAW, [k]: undefined })).toBeNull();
    expect(readRunDef({ ...RAW, daruma: { ...RAW.daruma, eye: { ...RAW.daruma.eye, at: [[0.3, 0.3]] } } })).toBeNull();
    for (const p of POSES) expect(readRunDef({ ...RAW, pipo: { poses: { ...RAW.pipo.poses, [p]: undefined } } })).toBeNull();
  });
});

describe("3. 大きさ", () => {
  it("だるまは枠の高さの約6割で、揺れても弾んでも枠の中。右にピポが立てる", () => {
    each((L) => {
      expect(L.daruma.h / L.H).toBeCloseTo(0.6, 2);
      // 右上のリボンは、左へ 8° 傾くといちばん高くなる。そこへ弾む高さ（2.2%）を足しても、上の端に届かない
      const a = (8 * Math.PI) / 180;
      const corner = L.daruma.h * Math.cos(a) + L.daruma.w * 0.36 * Math.sin(a);
      expect(L.daruma.y - corner * 1.015).toBeGreaterThan(L.H * 0.022);
      expect(L.daruma.x / L.W).toBeLessThan(0.45);
      const s = runnerSpots(L, def);
      expect(s.right[1] - s.right[0]).toBeGreaterThan(L.W * 0.04);
      // 左の端から右の端まで動く幅は、枠の幅の半分より広い
      expect(s.max - s.min).toBeGreaterThan(L.W * 0.5);
    });
  });
  it("ピポの顔は12月より大きく、どのポーズでも同じ幅・足もとが同じ高さ", () => {
    each((L) => {
      expect(L.face / L.W).toBeGreaterThan(0.15);
      for (const p of POSES) {
        const q = def.pipo.poses[p];
        const b = poseBox(L, def, p);
        expect(q.face[2] * b.k).toBeCloseTo(L.face, 6);
        expect(b.y + q.foot[1] * b.k).toBeCloseTo(0, 6);
        // 絵は、出す大きさ（配信の画面の 2.6 倍）より細かい
        expect(q.size[1]).toBeGreaterThan(b.h * (285 / L.W) * 2.6);
      }
      // 走りの4コマは、顔の高さがほとんど同じ（コマが替わるたびに顔が上下に跳ねない）
      const faces = RUN_CYCLE.map((p) => (def.pipo.poses[p].face[1] - def.pipo.poses[p].foot[1]) / def.pipo.poses[p].face[2]);
      expect(Math.max(...faces) - Math.min(...faces)).toBeLessThan(0.3);
    });
  });
  it("だるまの右を走るあいだ、ピポはだるまの目と窓に掛からず、枠の左右にも出ない", () => {
    each((L) => {
      const s = runnerSpots(L, def);
      const win = windowRect(L, def);
      const eye = eyeRects(L, def, "closed")[1];
      const clear = L.daruma.left + Math.max(win.x + win.w, eye.x + eye.w);
      for (const p of RUN_CYCLE) {
        const r = poseReach(L, def, p);
        expect(s.right[0] - r.back).toBeGreaterThan(clear);
        expect(s.right[1] + r.front).toBeLessThanOrEqual(L.W + 1e-6);
        expect(s.min - r.front).toBeGreaterThanOrEqual(-1e-6);
      }
      // 全力で前へ倒れても、頬と耳が枠の端で切れない（倒れたぶんは、まっすぐ立つ幅より顔の 1/8 は前へ出る）
      const lean = dashReach(L, def, s.max);
      expect(s.max + lean).toBeLessThanOrEqual(L.W + 1e-6);
      expect(s.min - dashReach(L, def, s.min)).toBeGreaterThanOrEqual(-1e-6);
      expect(lean - Math.max(...RUN_CYCLE.map((p) => poseReach(L, def, p).front))).toBeGreaterThan(L.face * 0.125);
    });
  });
  it("頭に乗っても、引いて見せるので鏡もちの上まで枠に入る。対照: 引かなければ上へ出る", () => {
    each((L) => {
      for (const p of ["balance", "cheer"] as const)
        for (const deg of [-RIDE.sway, 0, RIDE.sway]) {
          const f = rideFoot(L, deg);
          const top = { x: f.x, y: f.y + poseBox(L, def, p).y * 1.05 };
          expect(zoomed(L, top).y).toBeGreaterThan(0);
          expect(top.y).toBeLessThan(0);
        }
    });
  });
  it("だるまの右で跳んでも、鏡もちが枠の上で切れない。それでも、はっきり浮く", () => {
    each((L) => {
      const s = runnerSpots(L, def);
      for (const p of ["jump", "cheer"] as const)
        for (const x of s.right) {
          const room = jumpRoom(L, def, p, x);
          expect(groundY(L, x) + L.H * 0.022 - room + poseBox(L, def, p).y * 1.05).toBeGreaterThan(0);
          expect(room).toBeGreaterThan(L.H * 0.08);
        }
    });
  });
  it("ちゅ～るは、受け取る形でも喜ぶ形でも、体の上（顔から離れた宙ではない）に来る", () => {
    each((L) => {
      for (const p of ["catch", "cheer", "wave"] as const) {
        const h = poseHold(L, def, p)!;
        const b = poseBox(L, def, p);
        expect(inside({ x: h.x - b.x, y: h.y - b.y, w: 0, h: 0 }, b.w, b.h)).toBe(true);
      }
    });
  });
});

describe("4. 字", () => {
  it("いまの額がいちばん大きく、旅の名前と目標額はその6割", () => {
    expect(RUN_FONT.label / RUN_FONT.amount).toBeCloseTo(0.58, 1);
    expect(RUN_FONT.target).toBe(RUN_FONT.label);
  });
  it("3行とも、地面の面の中（引いて見せるあいだも）と枠の中に収まる", () => {
    each((L) => {
      for (const r of textRows(L, widths(L))) {
        expect(inside(r, L.W, L.H)).toBe(true);
        for (const k of [1, RIDE.zoom]) {
          const R = L.ground.r * k;
          for (const x of [r.x, r.x + r.w]) {
            const edge = L.ground.top + R - Math.sqrt(R * R - (x - L.W / 2) ** 2);
            // 字の線の真ん中より上に、地面のふちが来ない
            expect(edge).toBeLessThan(r.y + r.h * 0.5);
          }
        }
      }
    });
  });
  it("だるまの底も、手前を走るピポの足も、字の1行目より上（端で下がった所では、字の横）", () => {
    each((L) => {
      const rows = textRows(L, widths(L));
      expect(L.daruma.y).toBeLessThan(L.text.y);
      const s = runnerSpots(L, def);
      const at = groundAtFn(L);
      for (let x = s.min; x <= s.max; x += 2) {
        const foot = Number(at(x, L.H * 0.022).match(/, ([-\d.]+)px\)/)![1]);
        expect(foot).toBeCloseTo(groundY(L, x) + L.H * 0.022, 1);
        // 足もと（左右に顔の幅の半分ずつ）が、どの行の字の上半分にも入らない
        // 旅の名前は長いので、両端の1文字の横には足が並ぶ（字は手前に描くので読める）。その内側は、字の下半分に届かない
        const feet = { x: x - L.face * 0.5, y: foot - 2, w: L.face, h: 2 };
        const [name, ...rest] = rows;
        for (const r of rest) expect(hit(feet, { ...r, y: r.y + r.h * 0.2 })).toBe(false);
        expect(hit(feet, { x: name.x + L.font.label, y: name.y + name.h * 0.5, w: name.w - L.font.label * 2, h: name.h * 0.5 })).toBe(false);
      }
    });
  });
});

describe("5. 窓の小判と、右の目", () => {
  it("小判は額のぶんだけ下から上がる。0円は空、100% は窓いっぱい。少しでも入れば底に見える", () => {
    expect(runLevel(40000, 80000)).toBe(0.5);
    expect(runLevel(100000, 80000)).toBe(1);
    expect(runLevel(10, 0)).toBe(0);
    expect([coinLevel(0), coinLevel(1)]).toEqual([0, 1]);
    each((L) => {
      const w = windowRect(L, def);
      const top = (lv: number) => coinTop(L, def, lv);
      expect(top(0)).toBeGreaterThan(w.h);
      expect(top(1)).toBeLessThan(-w.h * 0.05);
      expect(top(0.02)).toBeLessThan(w.h * 0.95);
      // 50% は、山の表面（上の端は、いちばん高い所から谷まで窓の 1/4 ほど）が窓のおよそ真ん中
      expect(Math.abs(top(0.5) / w.h + 0.12 - 0.5)).toBeLessThan(0.1);
      for (let i = 1; i <= 100; i++) expect(top(i / 100)).toBeLessThan(top((i - 1) / 100));
      // 満タンでも、山の下の端は窓の底より下（底に隙間が空かない）
      const pileH = (w.w * COINS_WIDE * def.daruma.coinsSize[1]) / def.daruma.coinsSize[0];
      expect(top(1) + pileH).toBeGreaterThan(w.h * 1.03);
    });
  });
  it("だるまの体は、額のぶんだけ下から灰色が赤になる。0円は全部灰色、100% は全部赤。少しでも入れば底に赤が見える", () => {
    const [top, bottom] = def.daruma.fill;
    expect(top).toBeGreaterThan(0);
    expect(bottom).toBeLessThanOrEqual(1);
    expect([bodyLine(def, 0), bodyLine(def, 1)]).toEqual([1, 0]);
    expect([greyClip(def, 0), greyClip(def, 1)]).toEqual(["none", "inset(0 0 100% 0)"]);
    expect(bodyLine(def, 0.001)).toBeLessThan(bottom - 0.05);
    // 50% は体のほぼ真ん中、99.9% は体の上の端
    expect(Math.abs(bodyLine(def, 0.5) - (top + bottom) / 2)).toBeLessThan(0.04);
    expect(bodyLine(def, 0.999)).toBeCloseTo(top, 2);
    for (let i = 1; i <= 100; i++) expect(bodyLine(def, i / 100)).toBeLessThan(bodyLine(def, (i - 1) / 100));
    expect(greyClip(def, 0.5)).toMatch(/^polygon\(0% 0%, 100% 0%, 100\.00% /);
  });
  it("右の目は 100% で開く（99.9% では開かない）。超えたかは 100% ちょうどを含まない", () => {
    expect([eyeOpen(0.999), eyeOpen(1)]).toEqual([false, true]);
    expect([runOver(80000, 80000), runOver(80001, 80000)]).toEqual([false, true]);
  });
  it("左右の目は同じ高さで、口の上で対になる。開いた目も閉じた目も、同じ所に重なる", () => {
    each((L) => {
      const [open, shut] = [eyeRects(L, def, "eye"), eyeRects(L, def, "closed")];
      const mid = (r: Rect) => r.x + r.w / 2;
      for (const e of [open, shut]) expect(e[0].y).toBeCloseTo(e[1].y, 6);
      for (const i of [0, 1]) expect(Math.abs(mid(open[i]) - mid(shut[i]))).toBeLessThan(L.daruma.w * 0.02);
      expect((mid(open[0]) + mid(open[1])) / 2).toBeCloseTo((mid(shut[0]) + mid(shut[1])) / 2, 0);
      expect(open[0].x + open[0].w).toBeLessThan(open[1].x);
    });
  });
});

describe("6. 回る地面", () => {
  it("飾りは円の中心まわりに、等しい間で回る。7つのうち、いつも4〜5個見えて、引いても端は枠の外で現れる", () => {
    each((L) => {
      const n = def.props.length;
      expect(propsInView(L, n)).toBeGreaterThan(4);
      expect(n).toBeLessThanOrEqual(7);
      const os = def.props.map((p, i) => orbit(L, p.size, L.H * p.h, L.H * 0.03, i, n));
      for (const o of os) {
        const [, oy] = o.origin.match(/[\d.]+/g)!.map(Number);
        expect(o.top + oy).toBeCloseTo(L.ground.cy, 1);
        expect(o.ms).toBeCloseTo(os[0].ms, 6);
        // 引いた景色の、現れる所の x
        const x = L.ground.r * RIDE.zoom * Math.sin(Math.PI / 4);
        expect(x - o.w * 0.6 * RIDE.zoom).toBeGreaterThan(L.W * 0.4);
      }
      expect(new Set(os.map((o) => Math.round(o.delay))).size).toBe(n);
    });
  });
});

describe("7. ハート", () => {
  const eyesOf = (L: RunLayout): Rect[] => eyeRects(L, def, "eye").map((r) => ({ ...r, x: r.x + L.daruma.left, y: r.y + L.daruma.top }));
  it("どこから出ても、どのコマも枠の中で、字の行に掛からない。だるまの前を抜けるときも目に掛からない", () => {
    each((L) => {
      const s = runnerSpots(L, def);
      for (let i = 0; i < 240; i++) {
        const r = seededRandom(`h${i}`);
        const x = s.min + (s.max - s.min) * r();
        const dir = r() < 0.5 ? 1 : -1;
        const from = { x: x + dir * L.pipoH * 0.3, y: groundY(L, x) - L.pipoH * 0.46 };
        for (const f of heartFlights(L, from, 3, r, dir)) {
          for (const k of f.keys) {
            const b = heartKeyBounds(f, k);
            expect(inside(b, L.W, L.H)).toBe(true);
            expect(b.y + b.h).toBeLessThan(L.text.y);
          }
          // 頭の上（だるまの天辺）から出ても、目に掛からない
          if (i < 60)
            for (const g of heartFlights(L, { x: L.daruma.x + dir * L.pipoH * 0.3, y: L.daruma.top - L.pipoH * 0.3 }, 1, r, dir))
              for (const k of g.keys.filter((q) => q.o > 0.5)) for (const e of eyesOf(L)) expect(hit(heartKeyBounds(g, k), e)).toBe(false);
          // ふだん（だるまの右を走って、左へ跳ねる）は、はっきり見えているあいだ目に掛からない
          if (x >= s.right[0] && dir < 0)
            for (const k of f.keys.filter((q) => q.o > 0.5)) for (const e of eyesOf(L)) expect(hit(heartKeyBounds(f, k), e)).toBe(false);
        }
      }
    });
  });
  it("いつ見ても3〜5個（超えたら6個まで）。使い回す数は足りる", () => {
    for (const [gap, most] of [[HEART_GAP, 6.2], [HEART_GAP_OVER, 7.2]] as const) {
      expect((HEART_LIFE[0] * 0.85) / gap[1]).toBeGreaterThan(3);
      expect(HEART_LIFE[1] / gap[0]).toBeLessThan(most);
      expect(HEART_LIFE[1] / gap[0] + 5).toBeLessThanOrEqual(HEART_POOL);
    }
    expect(HEART_POOL % 2).toBe(0);
  });
});

describe("8. くじと、アラート明け", () => {
  const simulate = (seed: string, over: boolean, seconds = 90) => {
    const r = seededRandom(seed);
    const st = initialRunBrain(r, over);
    const tricks: RunTrick[] = [];
    let longest = 0;
    while (st.t < seconds * 1000) {
      const a = nextRunAction(st, r);
      if (a.kind === "trick") tricks.push(a.trick);
      else longest = Math.max(longest, a.ms);
      st.t += runActionMs(a);
    }
    return { tricks, longest };
  };
  it("同じ芸を2回続けない。芸のあいだは必ず走り、走るだけの長さは 1.6 秒まで", () => {
    for (let s = 0; s < 60; s++)
      for (const over of [false, true]) {
        const { tricks, longest } = simulate(`b-${s}`, over);
        for (let i = 1; i < tricks.length; i++) expect(tricks[i]).not.toBe(tricks[i - 1]);
        expect(longest).toBeLessThanOrEqual(RUN_GAP[1]);
      }
  });
  it("90 秒のうちに、1周・頭に乗る・のぞき込むが必ず入る。居眠りは多くて2回、喜ぶのは 100% を超えたときだけ", () => {
    for (let s = 0; s < 40; s++) {
      const { tricks } = simulate(`d-${s}`, false);
      for (const t of ["lap", "ride", "peek"] as const) expect(tricks).toContain(t);
      expect(tricks.filter((t) => t === "nap").length).toBeLessThanOrEqual(2);
      expect(tricks).not.toContain("joy");
    }
    expect(NAP_GAP[0]).toBeGreaterThanOrEqual(60000);
    expect(Array.from({ length: 10 }, (_, s) => simulate(`o-${s}`, true).tricks).flat()).toContain("joy");
  });

  /* ---- 描いて、アラート明けまで流す（この箱には DOM も Web Animations も無いので、要素は書き込みを控えるだけの偽物） ---- */
  type Node = { log: string[]; attrs: Record<string, string>; style: Record<string, string>; anims: { frames: Keyframe[]; opts: KeyframeAnimationOptions }[] };
  let nodes: { host: Node[]; eye: Node[]; wink: Node[]; orbit: Node[] };
  const makeNode = (props: Record<string, unknown> = {}): Node & Record<string, unknown> => {
    const log: string[] = [];
    const attrs: Record<string, string> = {};
    const anims: Node["anims"] = [];
    return {
      log,
      attrs,
      anims,
      style: {},
      dataset: { ms: String(props["data-ms"] ?? ""), delay: String(props["data-delay"] ?? "") },
      offsetWidth: 40,
      textContent: "",
      setAttribute: (k: string, v: string) => {
        attrs[k] = v;
        if (k === "data-run-phase") log.push(`phase:${v}`);
        if (k === "data-run-level") log.push(`level:${v}`);
      },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
      firstElementChild: { style: {} },
      appendChild: (c: unknown) => c,
      remove: () => {},
      getAnimations: () => [],
      animate: (frames: Keyframe[], opts: KeyframeAnimationOptions) => {
        anims.push({ frames, opts });
        const ms = opts.iterations === Infinity ? 1e9 : (Number(opts.duration) || 0) + (opts.delay ?? 0);
        const on: Record<string, (() => void)[]> = {};
        const a = {
          cancel: () => {},
          pause: () => {},
          play: () => {},
          addEventListener: (k: string, f: () => void) => (on[k] ??= []).push(f),
          playbackRate: 1,
          finished: new Promise<void>((res) => setTimeout(() => (on.finish?.forEach((f) => f()), res()), Math.min(ms, 1e8))),
        };
        return a as unknown as Animation;
      },
    };
  };
  const fake = (el: { props: Record<string, unknown> }) => {
    const n = makeNode(el.props);
    if (el.props["data-run-bank"]) nodes.host.push(n);
    if (el.props["data-run-eye"] === "right") nodes.eye.push(n);
    if (el.props["data-run-eye"] === "right-closed") nodes.wink.push(n);
    if (el.props["data-run-orbit"]) nodes.orbit.push(n);
    return n;
  };
  const bank = (amount: number, pending: boolean) => (
    <RunBank theme={jan} def={jan.runBank!} currentAmount={amount} targetAmount={50000} label="インドを旅したい！" alertPending={pending} fallback={null} />
  );
  const g = global as unknown as { fetch: unknown; document?: unknown };
  const doc = g.document;

  beforeEach(() => {
    jest.useFakeTimers();
    resetRunBankForTest();
    nodes = { host: [], eye: [], wink: [], orbit: [] };
    g.fetch = jest.fn(async () => ({ ok: true, json: async () => RAW }));
    g.document = { createElement: () => makeNode() };
  });
  afterEach(() => {
    jest.useRealTimers();
    g.document = doc;
  });
  const run = async (ms: number) => {
    for (let t = 0; t < ms; t += 50)
      await act(async () => {
        jest.advanceTimersByTime(50);
      });
  };
  /** 開いて、投げ銭が来て、アラートで消えて、明けて出直す。`wired` が false なら、待っていることを渡し忘れた形 */
  const flow = async (from: number, to: number, wired: boolean) => {
    let r!: renderer.ReactTestRenderer;
    await act(async () => {
      r = renderer.create(bank(from, false), { createNodeMock: fake });
    });
    await run(3000);
    // 投げ銭は額を足してからアラートを出す（そのすきまに額の増えが来る）
    await act(async () => {
      r.update(bank(to, wired));
    });
    await run(500);
    const before = nodes.host[0];
    await act(async () => {
      r.unmount();
    });
    await act(async () => {
      r = renderer.create(bank(to, false), { createNodeMock: fake });
    });
    await run(7500);
    const out = { before, host: nodes.host[nodes.host.length - 1], eye: nodes.eye[nodes.eye.length - 1], wink: nodes.wink[nodes.wink.length - 1], orbit: nodes.orbit.slice(-def.props.length) };
    await act(async () => {
      r.unmount();
    });
    return out;
  };
  const levels = (n: Node) => n.log.filter((s) => s.startsWith("level:")).map((s) => Number(s.slice(6)));

  it("ちゅ～るを受け取った（treats）あとに、小判が前の額（2%）から今の額（52%）まで上がる", async () => {
    const { before, host, eye, wink } = await flow(1000, 26000, true);
    const phases = host.log.filter((s) => s.startsWith("phase:"));
    const i = phases.indexOf("phase:treats");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(phases.indexOf("phase:rise")).toBeGreaterThan(i);
    expect(phases.lastIndexOf("phase:idle")).toBeGreaterThan(phases.indexOf("phase:rise"));
    // 受け取るあいだ（rise の前）は前の額のまま。そのあと増えるだけで、今の額で止まる
    const pre = levels({ ...host, log: host.log.slice(0, host.log.indexOf("phase:rise")) });
    expect(Math.max(...pre)).toBeCloseTo(0.02, 3);
    const lv = levels(host);
    for (let k = 1; k < lv.length; k++) expect(lv[k]).toBeGreaterThanOrEqual(lv[k - 1] - 1e-6);
    expect(lv[lv.length - 1]).toBeCloseTo(0.52, 3);
    // アラートを待っていたあいだに、先に上がっていない。まだ 100% でないので右の目はウインク
    expect(Math.max(...levels(before))).toBeCloseTo(0.02, 3);
    expect([eye.style.visibility, wink.style.visibility]).toEqual(["hidden", "visible"]);
  });
  it("100% に届くと、右の目がぽんと開く", async () => {
    const { host, eye } = await flow(26000, 50000, true);
    expect(levels(host).pop()).toBe(1);
    expect(eye.style.visibility).toBe("visible");
    expect(eye.anims.some((a) => /scale\(0\)/.test(String(a.frames[0].transform)))).toBe(true);
  });
  it("飾りは全部、止まらずに回り続ける（1つずつ、同じ長さで繰り返す）", async () => {
    const { orbit: os } = await flow(1000, 26000, true);
    expect(os).toHaveLength(def.props.length);
    for (const o of os) {
      expect(o.anims).toHaveLength(1);
      expect(o.anims[0].opts.iterations).toBe(Infinity);
      expect(o.anims[0].opts.easing).toBe("linear");
      expect(o.anims[0].frames.map((f) => f.transform)).toEqual(["rotate(45deg)", "rotate(-45deg)"]);
    }
  });
  it("対照: アラートを待っていることを渡さないと、明ける前に上がってしまい、明けてもちゅ～るが飛ばない", async () => {
    const { host } = await flow(1000, 26000, false);
    expect(host.log).not.toContain("phase:treats");
  });
});
