/**
 * アラート明けのちゅ～る（#1478。前は金貨）。
 *
 *   npx jest app/alertbox/__tests__/treat.test.tsx
 *
 * 守りたいのは7つ。どれも対照（守りを外すと落ちる形）を並べる。
 *   1. 飛ばし方（`season/bank/treat.ts`）: 本数・順・着く所・着いたときの傾きと大きさ。同じ額なら同じ飛び方
 *   2. いつ飛ばすか: アラートが明けて額が増えて出直したときだけ。初めて開いたとき・「もう一度出して」（額が増えない）・
 *      続けて来たアラートのすきまでは飛ばさない。アラートを待っているあいだは前の額を書き換えない
 *   3. 豚のときのピポ（`components/PiggyGauge/treatLayout.ts`）: 城のピポと同じ顔の大きさ・豚の字の帯に乗らない・
 *      ちゅ～るは抱えたちゅ～るの所へ着く・絵の大きさが書いた大きさと同じ
 *   4. 豚のときの出し方（`PipoTreat.tsx`）: ふだんは何も描かない（豚は今と画素まで同じ）。明けたときだけ出て、
 *      終わったら DOM に何も残さない
 *   5. 城: ちゅ～るは共通の絵を使い、城の部品に金貨を持たない
 *   6. 12月のスノードーム: 5 と同じ（部品に金貨を持たない）。ちゅ～るはピポの上げた両手のあいだ（`treatIn`）へ着く。
 *      #1478 より前に城を写して作ったので、金貨 6 枚のまま配信に出してしまった（`docs/island-misses.md` #352）
 *   7. 季節の貯金箱（`season/bank/*Bank.tsx`）は全部、飛ばし方を `./treat` から取る（季節ごとに別の物を飛ばさない）。
 *      10月のハロウィン（`KuroBank.tsx`）だけは、アラート明けの動きそのものが無いので #1543 まで断る
 */
import React from "react";
import renderer, { act } from "react-test-renderer";
import { existsSync, readFileSync, readdirSync } from "fs";
import { join } from "path";
import {
  TREATS,
  TREAT_FLIGHT,
  TREAT_GAP,
  TREAT_URL,
  noteShown,
  treatFlights,
  treatsDue,
  treatsLandBy,
  type ShownAmount,
} from "../season/bank/treat";
import { castleBox, castleFiles, fitPipoX, pipoRect, readCastleDef } from "../season/bank/castle";
import { GLOBE_TREAT, canvasBox, globeFiles, globeTreatIn, readGlobeDef, xmasBox, xmasLayout } from "../season/bank/xmas";
import { seededRandom } from "../season/plan";
import { HUG_TREAT, TIP_FACE, TIP_POSES, tipPoseSize, treatLayout, type TipPose } from "../components/PiggyGauge/treatLayout";

/* 絵の読み込みは、この箱では DOM が無いので、すぐ読めたことにする */
jest.mock("../season/useSeason", () => ({
  loadImage: (url: string) => Promise.resolve({ url, width: 120, height: 94 }),
}));
// eslint-disable-next-line import/first
import { PipoTreat, resetPipoTreatForTest } from "../components/PiggyGauge/PipoTreat";

const PUB = join(__dirname, "../../../public");

/** `translate(xpx, ypx) rotate(adeg) scale(s)` を読む */
function readT(tf: string) {
  const m = tf.match(/translate\(([-\d.e]+)px, ([-\d.e]+)px\) rotate\(([-\d.e]+)deg\) scale\(([-\d.e]+)\)/);
  if (!m) throw new Error(`読めない transform: ${tf}`);
  return { x: +m[1], y: +m[2], a: +m[3], s: +m[4] };
}

describe("1. 飛ばし方", () => {
  const from = { x: 200, y: -300 };
  const to = { x: 240, y: 80 };
  const opts = { lift: 50, spread: { x: 90, y: 30 }, endScale: 0.5, endAngle: -19 };
  const fl = treatFlights(from, to, { ...opts, rnd: seededRandom("treats-500") });

  it(`${TREATS} 本を ${TREAT_GAP}ms おきに出し、全部が ${treatsLandBy()}ms で着く`, () => {
    expect(fl).toHaveLength(TREATS);
    expect(fl.map((f) => f.delay)).toEqual(Array.from({ length: TREATS }, (_, i) => i * TREAT_GAP));
    expect(treatsLandBy()).toBe((TREATS - 1) * TREAT_GAP + TREAT_FLIGHT);
  });
  it("アラートの面の真ん中のまわりから出て、受け取る所に、決めた傾きと大きさで着いて消える", () => {
    for (const f of fl) {
      const a = readT(f.frames[0].transform as string);
      const z = readT(f.frames[f.frames.length - 1].transform as string);
      expect(Math.abs(a.x - from.x)).toBeLessThanOrEqual(opts.spread.x / 2);
      expect(Math.abs(a.y - from.y)).toBeLessThanOrEqual(opts.spread.y / 2);
      expect(a.s).toBeCloseTo(1);
      expect(z.x).toBeCloseTo(to.x);
      expect(z.y).toBeCloseTo(to.y);
      expect(z.a).toBeCloseTo(opts.endAngle);
      expect(z.s).toBeCloseTo(opts.endScale);
      expect(f.frames[f.frames.length - 1].opacity).toBe(0);
      expect(f.frames.slice(0, -1).every((k) => k.opacity === 1)).toBe(true);
      // くるっと1回転する（途中で 300° 以上回る）
      const angs = f.frames.map((k) => readT(k.transform as string).a);
      expect(Math.max(...angs) - Math.min(...angs)).toBeGreaterThan(300);
    }
  });
  it("同じ額なら同じ飛び方（録画を撮り直せる）。対照: 額が違えば出る所が違う", () => {
    const again = treatFlights(from, to, { ...opts, rnd: seededRandom("treats-500") });
    expect(again).toEqual(fl);
    const other = treatFlights(from, to, { ...opts, rnd: seededRandom("treats-501") });
    expect(other[0].frames[0]).not.toEqual(fl[0].frames[0]);
  });
  it("対照: 着く所を変えると、最後のコマも変わる（着く所を本当に見ている）", () => {
    const moved = treatFlights(from, { x: 10, y: 10 }, { ...opts, rnd: seededRandom("treats-500") });
    const z = readT(moved[0].frames[moved[0].frames.length - 1].transform as string);
    expect(z.x).toBeCloseTo(10);
    expect(z.y).toBeCloseTo(10);
  });
});

describe("2. いつ飛ばすか", () => {
  /** 本物の順: 開く → 投げ銭が来る（額を足して、同じ描き直しでアラートを待つ）→ アラートで貯金箱が消える → 明けて出直す */
  const flow = (guard: boolean) => {
    const s: ShownAmount = { amount: 0, seen: false };
    const firstOpen = treatsDue(s, 1000, false);
    noteShown(s, 1000, false);
    // 額が増えた描き直し（アラートを待っている）。守りを外すと、ここで前の額を書き換えてしまう
    noteShown(s, 1500, guard ? true : false);
    return { firstOpen, after: treatsDue(s, 1500, false), s };
  };
  it("初めて開いたときは飛ばさず、アラートが明けて額が増えて出直したら飛ばす", () => {
    const r = flow(true);
    expect(r.firstOpen).toBe(false);
    expect(r.after).toBe(true);
  });
  it("対照: アラートを待っているあいだに前の額を書き換えると、明けても飛ばない", () => {
    expect(flow(false).after).toBe(false);
  });
  it("「もう一度出して」（額が増えない）では飛ばさない", () => {
    const s: ShownAmount = { amount: 1500, seen: true };
    expect(treatsDue(s, 1500, false)).toBe(false);
  });
  it("続けて来たアラートのすきまでは飛ばさず、最後のアラートが明けたときに飛ばす", () => {
    const s: ShownAmount = { amount: 1000, seen: true };
    // 2件が続けて来た。1件目が明けたすきまに出直す（まだ待っている）
    expect(treatsDue(s, 2000, true)).toBe(false);
    noteShown(s, 2000, true);
    expect(treatsDue(s, 2000, false)).toBe(true);
  });
});

describe("3. 豚のときのピポの置き場", () => {
  // Dimensions の幅 218（PRISM 140%・箱 436）のときの豚の箱（`PiggyGauge`: 幅 × 1.2、高さは 600:260）
  const dimW = 218;
  const w = dimW * 1.2;
  const h = (w * 260) / 600;
  const L = treatLayout(w, h);
  const rect = (p: TipPose) => {
    const { w: pw, h: ph } = tipPoseSize(p, L.k);
    const f = TIP_POSES[p].foot;
    return { l: L.spot.x - pw * f[0], r: L.spot.x + pw * (1 - f[0]), t: L.spot.y - ph * f[1], b: L.spot.y + ph * (1 - f[1]) };
  };

  it("顔の幅は城のピポと同じ（城の場面の幅の 13.5%。配信の実寸で顔と表情が分かる大きさ）", () => {
    const castleFace = 0.135 * castleBox(dimW).width;
    expect(Math.abs(TIP_FACE * w - castleFace) / castleFace).toBeLessThan(0.02);
    // 対照: Dimensions の幅に 14.7% を当てると（豚の箱でなく）、城より 2 割小さくなる
    expect(Math.abs(TIP_FACE * dimW - castleFace) / castleFace).toBeGreaterThan(0.1);
  });
  it("ピポは豚のおしりの横に立ち、豚の字の帯（箱の真ん中の 56%）に乗らない", () => {
    for (const p of ["sit", "hug", "cheer"] as TipPose[]) {
      expect(rect(p).l).toBeGreaterThan(w * 0.78);
      expect(rect(p).b).toBeGreaterThanOrEqual(h - 1); // 地面は豚の足と同じ
    }
    // 対照: 真ん中に立たせると、帯に乗る
    const mid = { ...L, spot: { x: w / 2, y: h } };
    const { w: pw } = tipPoseSize("sit", mid.k);
    expect(mid.spot.x - pw * TIP_POSES.sit.foot[0]).toBeLessThan(w * 0.78);
  });
  it("ちゅ～るは、抱えた絵の中のちゅ～るの所へ着く（着いた瞬間に絵を替えても跳ばない）", () => {
    const r = rect("hug");
    const hw = r.r - r.l;
    const hh = r.b - r.t;
    expect((L.catchAt.x - r.l) / hw).toBeCloseTo(HUG_TREAT.at[0], 3);
    expect((L.catchAt.y - r.t) / hh).toBeCloseTo(HUG_TREAT.at[1], 3);
    // 着いたときの長さが、抱えたちゅ～るの長さ（絵の px × 縮め方）と同じ
    expect(L.endScale * L.treatW * (137 / 120)).toBeCloseTo(HUG_TREAT.len * L.k, 3);
  });
  it("絵が置いてあり、大きさが書いた大きさと同じ（ずれると足もとと顔が跳ねる）", () => {
    for (const p of Object.keys(TIP_POSES) as TipPose[]) {
      const sp = TIP_POSES[p];
      const b = readFileSync(join(PUB, sp.file));
      expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual(sp.size);
    }
    expect(existsSync(join(PUB, TREAT_URL))).toBe(true);
  });
});

describe("4. 豚のときの出し方", () => {
  /** 描いた DOM の代わり（transform を書く・測る所だけ持つ） */
  const fakeNode = () => {
    const child = { style: {} as Record<string, string> };
    return {
      style: {} as Record<string, string>,
      setAttribute: () => {},
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
      firstElementChild: child,
    };
  };
  const pig = (amount: number, alertPending: boolean) => (
    <PipoTreat width={262} height={113} amount={amount} alertPending={alertPending} />
  );
  const phase = (r: renderer.ReactTestRenderer) => r.root.findAll((n) => n.props["data-pipo-phase"] != null).length;

  beforeEach(() => {
    jest.useFakeTimers();
    resetPipoTreatForTest();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  /** 開いて、投げ銭が来て、アラートで消えて、明けて出直す。`pendingWired` が false なら、待っていることを渡し忘れた形 */
  const run = async (pendingWired: boolean, added = 500) => {
    let r!: renderer.ReactTestRenderer;
    await act(async () => {
      r = renderer.create(pig(1000, false), { createNodeMock: fakeNode });
    });
    const atRest = r.toJSON();
    await act(async () => {
      r.update(pig(1000 + added, pendingWired));
    });
    await act(async () => {
      r.unmount();
    });
    let after!: renderer.ReactTestRenderer;
    await act(async () => {
      after = renderer.create(pig(1000 + added, false), { createNodeMock: fakeNode });
    });
    const shown = phase(after);
    await act(async () => {
      jest.advanceTimersByTime(6000);
    });
    return { atRest, shown, end: after.toJSON() };
  };

  it("ふだん（開いたとき）は何も描かない。明けて額が増えて出直したときだけ出て、終わったら何も残さない", async () => {
    const r = await run(true);
    expect(r.atRest).toBeNull();
    expect(r.shown).toBe(1);
    expect(r.end).toBeNull();
  });
  it("対照: アラートを待っていることを渡さないと、明けても出ない", async () => {
    expect((await run(false)).shown).toBe(0);
  });
  it("対照: 額が増えずに出直したとき（もう一度出して）は出ない", async () => {
    expect((await run(true, 0)).shown).toBe(0);
  });
});

describe("5. 城", () => {
  const DIR = join(PUB, "alert/themes/castle");
  const RAW = JSON.parse(readFileSync(join(DIR, "castle.json"), "utf8"));
  it("城の部品に金貨を持たず、袋の口（treatIn）を持つ。ちゅ～るは共通の絵", () => {
    const def = readCastleDef(RAW)!;
    expect(def).not.toBeNull();
    expect(RAW.coin).toBeUndefined();
    expect(def.pipo.treatIn).toHaveLength(2);
    expect(castleFiles(def).some((f) => /coin/.test(f))).toBe(false);
    expect(existsSync(join(DIR, "coin.png"))).toBe(false);
  });
  it("対照: 前の形（coinIn だけ）の castle.json は読まない（城の部品が欠けたらコマ送りに落ちる）", () => {
    const { treatIn, ...rest } = RAW.pipo;
    expect(readCastleDef({ ...RAW, pipo: { ...rest, coinIn: treatIn } })).toBeNull();
  });
});

describe("6. 12月（スノードーム）", () => {
  const DIR = join(PUB, "alert/themes/christmas/bank");
  const RAW = JSON.parse(readFileSync(join(DIR, "globe.json"), "utf8"));
  const def = readGlobeDef(RAW)!;
  it("スノードームの部品に金貨を持たず、両手のあいだ（treatIn）を持つ。ちゅ～るは共通の絵", () => {
    expect(def).not.toBeNull();
    expect(RAW.coin).toBeUndefined();
    expect(def.pipo.treatIn).toHaveLength(2);
    expect(globeFiles(def).some((f) => /coin/.test(f))).toBe(false);
    expect(existsSync(join(DIR, "coin.png"))).toBe(false);
  });
  it("対照: 前の形（金貨を持ち、treatIn が無い）の globe.json は読まない（部品が欠けたらコマ送りに落ちる）", () => {
    const { treatIn, ...rest } = RAW.pipo;
    expect(treatIn).toHaveLength(2);
    expect(readGlobeDef({ ...RAW, coin: "coin.png", pipo: rest })).toBeNull();
  });
  it("ちゅ～るは、門で両手を上げたピポ（catch の絵）の、上げた両手のあいだ（treatIn）へ着く", () => {
    const CB = canvasBox(def);
    // `XmasBank` の `treats` と同じ: 門に置いて右向きで catch を出す（場面から出るなら寄せる）
    const x = fitPipoX(def, CB, "catch", def.stage.gate[0], 1);
    const y = def.stage.gate[1];
    const r = pipoRect(def, CB, "catch", x, y);
    const at = globeTreatIn(def, x, y);
    expect((at.x - r.x) / r.w).toBeCloseTo(def.pipo.treatIn[0], 3);
    expect((at.y - r.y) / r.h).toBeCloseTo(def.pipo.treatIn[1], 3);
    // 四角の px に直した所へ、3 本とも縦に立って（絵の軸 -30° を -60° 回す）小さくなって着く
    const box = xmasBox(218);
    const L = xmasLayout(box, def);
    const to = { x: L.ox + at.x * L.s, y: L.oy + at.y * L.s };
    const fl = treatFlights({ x: box.width / 2, y: -box.height }, to, {
      lift: box.height * 0.28,
      spread: { x: box.width * 0.36, y: box.height * 0.2 },
      endScale: GLOBE_TREAT.endScale,
      endAngle: GLOBE_TREAT.endAngle,
      rnd: seededRandom("treats-1500"),
    });
    expect(fl).toHaveLength(TREATS);
    for (const f of fl) {
      const z = readT(f.frames[f.frames.length - 1].transform as string);
      expect(z.x).toBeCloseTo(to.x);
      expect(z.y).toBeCloseTo(to.y);
      expect(z.a).toBeCloseTo(GLOBE_TREAT.endAngle);
      expect(z.s).toBeCloseTo(GLOBE_TREAT.endScale);
    }
  });
  it("対照: treatIn を変えると、着く所も変わる（globe.json の treatIn を本当に読んでいる）", () => {
    const moved = readGlobeDef({ ...RAW, pipo: { ...RAW.pipo, treatIn: [0.7, 0.3] } })!;
    const [gx, gy] = def.stage.gate;
    expect(globeTreatIn(moved, gx, gy).x).not.toBeCloseTo(globeTreatIn(def, gx, gy).x, 1);
  });
});

describe("7. 季節の貯金箱は全部、飛ばし方を ./treat から取る", () => {
  const BANK_DIR = join(__dirname, "../season/bank");
  /** アラート明けのちゅ～るを、まだ持たない貯金箱と、その理由 */
  const NOT_YET: Record<string, string> = {
    "KuroBank.tsx": "10月のハロウィン。アラート明けの動きそのものが無い（#1543 で、ちゅ～るを入れる）",
  };
  const banks = readdirSync(BANK_DIR).filter((f) => /Bank\.tsx$/.test(f)).sort();
  /** `./treat` から取り込んでいる名前 */
  const treatImports = (src: string): string[] => {
    const m = src.match(/import\s*\{([^}]*)\}\s*from\s*["']\.\/treat["']/);
    return m ? m[1].split(",").map((n) => n.trim()).filter(Boolean) : [];
  };
  /** 共通の絵・飛ばし方・着くまでの時間を、`./treat` から取っているか */
  const usesTreat = (src: string) => ["TREAT_URL", "treatFlights", "treatsLandBy"].every((n) => treatImports(src).includes(n));
  const read = (f: string) => readFileSync(join(BANK_DIR, f), "utf8");

  it("季節の貯金箱を見落としていない（城・スノードーム・ハロウィンを含む）", () => {
    expect(banks).toEqual(expect.arrayContaining(["CastleBank.tsx", "KuroBank.tsx", "XmasBank.tsx"]));
  });
  it.each(banks.filter((f) => !NOT_YET[f]))("%s は ./treat の共通のちゅ～る（TREAT_URL・treatFlights・treatsLandBy）を使う", (f) => {
    expect(usesTreat(read(f))).toBe(true);
  });
  it("断っているのは、まだ ./treat を使っていないものだけ（使い始めたら断りを外す）", () => {
    for (const f of Object.keys(NOT_YET)) {
      expect(banks).toContain(f);
      expect(usesTreat(read(f))).toBe(false);
    }
  });
  it("対照: XmasBank から ./treat の取り込みを外すと、使っていないと分かる", () => {
    const src = read("XmasBank.tsx");
    expect(usesTreat(src)).toBe(true);
    expect(usesTreat(src.replace(/import\s*\{[^}]*\}\s*from\s*["']\.\/treat["'];?/, ""))).toBe(false);
  });
});
