/**
 * だるまの貯金箱（2027年1月〜の旅。#1936。オーナー 2026-12-23「だるまの貯金箱とピポで行きましょう」）。
 *
 *   npx jest app/alertbox/__tests__/run.test.tsx
 *
 * 守りたいのは8つ。
 *   1. 期間は 1/1 0:00〜2/1 0:00（JST）。いまは live: false（試し見 ?theme=jan2027 だけで出る）。期間の外は豚
 *   2. 置いてある部品（run.json・ピポの切り絵）が読めて、絵が全部あり、大きさが表と同じ。欠けていれば読まない
 *   3. 大きさは豚と同じ物差しで 1.6 倍。だるまは枠の高さの約6割、ピポの背は約45%で、頭に乗っても枠に入る
 *   4. 字は3行とも地面の面の中。いまの額がいちばん大きい。だるまも、手前を走るピポも、字に掛からない
 *   5. 赤は額のぶんだけ。右の瞳は 100% から
 *   6. 7つの飾りが円のふちに沿って回り続け、いつも4〜5個見える
 *   7. ハートは絶え間なく、枠の中で、字にもだるまの目にも重ならない
 *   8. 同じ芸を続けない。アラート明けは、ちゅ～るを受け取ったあとに赤が前の額から今の額まで上がる
 */
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import React from "react";
import renderer, { act } from "react-test-renderer";
import { THEMES, themeAt, themeFromParam } from "../themes";
import { parseRig, rigFiles } from "../season/rig/rig";
import {
  HEART_GAP,
  HEART_GAP_OVER,
  HEART_LIFE,
  HEART_POOL,
  RIDE,
  RUN_FONT,
  eyeOpen,
  eyeRects,
  fillClip,
  fillTop,
  groundY,
  heartFlights,
  heartKeyBounds,
  orbit,
  propsInView,
  readRunDef,
  rideFoot,
  runBox,
  runFiles,
  runLayout,
  runLevel,
  runOver,
  textRows,
  zoomed,
  type Rect,
  type RunLayout,
} from "../season/bank/run";
import { NAP_GAP, RUN_GAP, initialRunBrain, nextRunAction, runActionMs, type RunTrick } from "../season/bank/runBrain";
import { groundAtFn, runnerSpots } from "../season/bank/runner";
import { seededRandom } from "../season/plan";

/* 絵の読み込みは、この箱では DOM が無いので、すぐ読めたことにする */
jest.mock("../season/useSeason", () => ({
  loadImage: (url: string) => Promise.resolve({ url, width: 120, height: 94 }),
}));
// eslint-disable-next-line import/first
import { RunBank, resetRunBankForTest, runnerFrame } from "../season/bank/RunBank";

const jst = (s: string) => new Date(`${s}+09:00`);
const jan = THEMES.find((t) => t.id === "jan2027")!;
const PUB = join(__dirname, "../../../public");
const DIR = join(PUB, jan.runBank!.dir);
const RAW = JSON.parse(readFileSync(join(DIR, "run.json"), "utf-8"));
const RIG = JSON.parse(readFileSync(join(DIR, "rig/kuro/rig.json"), "utf-8"));
const def = readRunDef(RAW)!;
const SIZES = [150, 218, 332];
const each = (fn: (L: RunLayout) => void) => SIZES.forEach((w) => fn(runLayout(runBox(w), def)));
const inside = (r: Rect, W: number, H: number) => r.x >= -1e-6 && r.y >= -1e-6 && r.x + r.w <= W + 1e-6 && r.y + r.h <= H + 1e-6;
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const pngSize = (f: string) => {
  const b = readFileSync(f);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};
/** 字の幅（全角 1・数字 0.6・カンマ 0.3 で数える）。いちばん長くなる額で */
const widths = (L: RunLayout) => ({ label: L.font.label * 4, amount: L.font.amount * (6 * 0.6 + 0.3 + 1), target: L.font.target * (2 + 0.3 + 6 * 0.6 + 0.3 + 1) });

describe("1. 期間と、配信に出すか", () => {
  it("1/1 0:00〜2/1 0:00（JST）。いまは live: false で、試し見 ?theme=jan2027 だけで出る", () => {
    expect([jan.from, jan.until, jan.live]).toEqual(["2027-01-01T00:00", "2027-02-01T00:00", false]);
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
  it("貯金箱はだるまだけを持つ（ほかの貯金箱・7段の動画を持たない）", () => {
    expect(jan.runBank).toEqual({ kind: "run", dir: "/alert/themes/jan2027" });
    expect([jan.castleBank, jan.xmasBank, jan.rigBank, jan.fxVideo]).toEqual([undefined, undefined, undefined, undefined]);
    expect(jan.tiers).toHaveLength(1);
  });
});

describe("2. 置いてある部品", () => {
  it("run.json の絵が全部あり、大きさが表と同じ", () => {
    for (const f of runFiles(def)) expect(existsSync(join(DIR, f))).toBe(true);
    const d = def.daruma;
    expect(pngSize(join(DIR, d.empty))).toEqual(d.size);
    expect(pngSize(join(DIR, d.full))).toEqual(d.size);
    expect(pngSize(join(DIR, d.ink))).toEqual(d.inkSize);
    for (const p of def.props) expect(pngSize(join(DIR, p.file))).toEqual(p.size);
    for (const f of def.heart.files) expect(pngSize(join(DIR, f))).toEqual(def.heart.size);
  });
  it("ピポは10月の黒猫と同じ部品（帽子だけ鉢巻に替わる）で、絵が全部ある", () => {
    const rig = parseRig(RIG)!;
    for (const f of rigFiles(rig)) expect(existsSync(join(DIR, "rig/kuro", f))).toBe(true);
    const oct = parseRig(JSON.parse(readFileSync(join(PUB, "alert/themes/halloween/rig/kuro/rig.json"), "utf-8")))!;
    const ids = (r: typeof rig) => r.parts.map((p) => p.id).sort();
    expect(ids(rig)).toEqual(ids(oct).map((i) => (i === "hat" ? "band" : i)).sort());
    expect(rig.parts.find((p) => p.id === "eye")!.swaps).toEqual(oct.parts.find((p) => p.id === "eye")!.swaps);
  });
  it("欠けていれば読まない（豚に落ちる）", () => {
    expect(readRunDef(null)).toBeNull();
    for (const k of ["daruma", "props", "heart", "colors"]) expect(readRunDef({ ...RAW, [k]: undefined })).toBeNull();
    expect(readRunDef({ ...RAW, daruma: { ...RAW.daruma, eyes: [[0.3, 0.3]] } })).toBeNull();
  });
});

describe("3. 大きさ", () => {
  it("だるまは枠の高さの約6割・ピポの背は約45%。だるまは枠の中で、右にピポが立てる", () => {
    each((L) => {
      expect(L.daruma.h / L.H).toBeCloseTo(0.6, 2);
      expect(L.pipoH / L.H).toBeCloseTo(0.45, 2);
      // 弾む高さ（枠の高さの 2.2%）と伸び（2%）を足しても、上の端に届かない
      expect(L.daruma.top).toBeGreaterThan(L.H * 0.022 + L.daruma.h * 0.02);
      expect(L.daruma.x / L.W).toBeLessThan(0.45);
      const s = runnerSpots(L);
      expect(s.right[1] - s.right[0]).toBeGreaterThan(L.W * 0.1);
      expect(s.right[0]).toBeGreaterThan(L.daruma.right);
      // 左の端から右の端まで動く幅は、枠の幅の 55% より広い
      expect(s.max - s.min).toBeGreaterThan(L.W * 0.55);
    });
  });
  it("頭に乗っても、引いて見せるので耳の先まで枠に入る。対照: 引かなければ上へ出る", () => {
    each((L) => {
      for (const deg of [-RIDE.sway, 0, RIDE.sway]) {
        const f = rideFoot(L, deg);
        const top = { x: f.x, y: f.y - L.pipoH * 1.035 };
        expect(zoomed(L, top).y).toBeGreaterThan(0);
        expect(top.y).toBeLessThan(0);
      }
    });
  });
  it("ピポの背丈は、部品の絵から耳の先〜足もとで数える", () => {
    const rig = parseRig(RIG)!;
    const images = new Map(rigFiles(rig).map((f) => [f, (([width, height]) => ({ url: f, width, height }))(pngSize(join(DIR, "rig/kuro", f)))]));
    const f = runnerFrame({ def: rig, base: "", images });
    expect(f.height).toBeGreaterThan(rig.size[1] * 0.85);
    expect(f.height).toBeLessThan(rig.size[1] * 1.0);
    expect(f.feetY).toBeGreaterThan(f.height);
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
      const s = runnerSpots(L);
      const at = groundAtFn(L);
      for (let x = s.min; x <= s.max; x += 2) {
        const foot = Number(at(x, L.H * 0.022).match(/, ([-\d.]+)px\)/)![1]);
        expect(foot).toBeCloseTo(groundY(L, x) + L.H * 0.022, 1);
        // 足もと（左右に背丈の 0.3 ずつ）が、どの行の字の上半分にも入らない
        for (const r of rows) expect(hit({ x: x - L.pipoH * 0.3, y: foot - 2, w: L.pipoH * 0.6, h: 2 }, { ...r, y: r.y + r.h * 0.2 })).toBe(false);
      }
    });
  });
});

describe("5. 赤と、右の瞳", () => {
  const top = (lv: number) => fillTop(def, lv);
  it("額のぶんだけ下から見える。0% は無し、100% はぜんぶ", () => {
    expect(runLevel(40000, 80000)).toBe(0.5);
    expect(runLevel(100000, 80000)).toBe(1);
    expect(runLevel(10, 0)).toBe(0);
    expect(top(0)).toBeGreaterThan(1);
    expect(top(1)).toBeLessThan(0);
    const [a, b] = def.daruma.body;
    expect(top(0.5)).toBeCloseTo((a + b) / 2, 6);
    for (let i = 1; i <= 100; i++) expect(top(i / 100)).toBeLessThan(top((i - 1) / 100));
  });
  it("切り口は少し波打つ（絵の高さの 3% より小さく）", () => {
    const ys = [...fillClip(def, 0.5).matchAll(/([\d.]+)% ([\d.]+)%/g)].slice(0, 17).map((q) => Number(q[2]));
    const range = Math.max(...ys) - Math.min(...ys);
    expect(range).toBeGreaterThan(1.5);
    expect(range).toBeLessThan(4);
  });
  it("右の瞳は 100% から（99.9% では入らない）。超えたかは 100% ちょうどを含まない", () => {
    expect([eyeOpen(0.999), eyeOpen(1)]).toEqual([false, true]);
    expect([runOver(80000, 80000), runOver(80001, 80000)]).toEqual([false, true]);
  });
  it("瞳は白目の真ん中で、白目より小さい", () => {
    each((L) => {
      eyeRects(L, def).forEach((r, i) => {
        const [x, y] = def.daruma.eyes[i];
        expect(r.x + r.w / 2).toBeCloseTo(L.daruma.w * x, 6);
        expect(r.y + r.h / 2).toBeCloseTo(L.daruma.h * y, 6);
        expect(r.h).toBeLessThan(L.daruma.w * def.daruma.eyeWhite * 0.9);
      });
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
  const eyesOf = (L: RunLayout): Rect[] =>
    def.daruma.eyes.map(([x, y]) => {
      const w = L.daruma.w * def.daruma.eyeWhite;
      return { x: L.daruma.left + L.daruma.w * x - w / 2, y: L.daruma.top + L.daruma.h * y - w / 2, w, h: w };
    });
  it("どこから出ても、どのコマも枠の中で、字の行に掛からない。だるまの前を抜けるときも目に掛からない", () => {
    each((L) => {
      const s = runnerSpots(L);
      for (let i = 0; i < 240; i++) {
        const r = seededRandom(`h${i}`);
        const x = s.min + (s.max - s.min) * r();
        const dir = r() < 0.5 ? 1 : -1;
        const from = { x: x + dir * L.pipoH * 0.34, y: groundY(L, x) - L.pipoH * 0.52 };
        for (const f of heartFlights(L, from, 3, r, dir)) {
          for (const k of f.keys) {
            const b = heartKeyBounds(f, k);
            expect(inside(b, L.W, L.H)).toBe(true);
            expect(b.y + b.h).toBeLessThan(L.text.y);
          }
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
  let nodes: { host: Node[]; eye: Node[]; orbit: Node[] };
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
    if (el.props["data-run-eye"]) nodes.eye.push(n);
    if (el.props["data-run-orbit"]) nodes.orbit.push(n);
    return n;
  };
  const bank = (amount: number, pending: boolean) => (
    <RunBank theme={jan} def={jan.runBank!} currentAmount={amount} targetAmount={50000} label="インド旅" alertPending={pending} fallback={null} />
  );
  const g = global as unknown as { fetch: unknown; document?: unknown };
  const doc = g.document;

  beforeEach(() => {
    jest.useFakeTimers();
    resetRunBankForTest();
    nodes = { host: [], eye: [], orbit: [] };
    g.fetch = jest.fn(async (u: string) => ({ ok: true, json: async () => (/rig\.json$/.test(u) ? RIG : RAW) }));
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
    const out = { before, host: nodes.host[nodes.host.length - 1], eye: nodes.eye[nodes.eye.length - 1], orbit: nodes.orbit.slice(-def.props.length) };
    await act(async () => {
      r.unmount();
    });
    return out;
  };
  const levels = (n: Node) => n.log.filter((s) => s.startsWith("level:")).map((s) => Number(s.slice(6)));

  it("ちゅ～るを受け取った（treats）あとに、赤が前の額（2%）から今の額（52%）まで上がる", async () => {
    const { before, host, eye } = await flow(1000, 26000, true);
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
    // アラートを待っていたあいだに、先に上がっていない。まだ 100% でないので右の瞳は無い
    expect(Math.max(...levels(before))).toBeCloseTo(0.02, 3);
    expect(eye.style.visibility).toBe("hidden");
  });
  it("100% に届くと、右の瞳がぽんと入る", async () => {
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
