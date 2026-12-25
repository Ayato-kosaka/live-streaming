/**
 * **塔からの眺めの絵。**（VU-105）島と同じ画（`stage` の `over`）に、画面の px で描く。奥から順に:
 * 海と空 → 遠い霧 → 影 → 近い霧 → 自分の島の岸 → 手すりとランタン → 主人公（描き手の `aloft` が手前に出す）。
 *
 * 何をいつ動かすかは `play.ts` が決める。ここは、置いて、毎フレームすこし動かすだけ。絵が届いていないあいだは、
 * ぼけた丸（霧・影）で描き、四角い空の枠を出さない
 */

import { CanvasSource, Container, Graphics, Sprite, Texture, TilingSprite } from "pixi.js";
import type { Stage4 } from "../stage";
import { LINE, ASPECT, GLOWS4, arcAt, at, barsOf, camAt, faceOf, finderOf, lightName, lightOf, placeOf, turnOf, type Light4, type Pt, type Shade4, type Turn4 } from "./geo";
import type { PhotoCam, PhotoLook } from "../../photoCam";

const FX = "/game/fx/";
const FORMS = ["tower", "bridge", "dome", "castle", "stairs", "ship"] as const;
const TAU = Math.PI * 2;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (p: number) => p * p * (3 - 2 * p);
/** 行き過ぎて戻る（立ちあがる・置く） */
const pop = (p: number) => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
const blend = (a: number, b: number, p: number) => {
  const c = (s: number) => Math.round(mix((a >> s) & 255, (b >> s) & 255, p)) << s;
  return c(16) | c(8) | c(0);
};

/** 沖の影と、手前の影の色（遠いほど空の色に溶ける） */
const FAR = 0x7690b8;
const NEAR = 0x475684;
const GOLD = 0xffd34d;

let soft: Texture | null = null;
/** ぼけた丸 */
function softTex(): Texture {
  if (soft && !soft.destroyed) return soft;
  const n = 96;
  const cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const c = cv.getContext("2d")!;
  const g = c.createRadialGradient(n / 2, n / 2, 1, n / 2, n / 2, n / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,.7)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
  soft = new Texture({ source: new CanvasSource({ resource: cv }) });
  return soft;
}
const puff = (r: number, color: number, alpha = 1): Sprite => {
  const s = new Sprite(softTex());
  s.anchor.set(0.5);
  s.width = s.height = r * 2;
  s.tint = color;
  s.alpha = alpha;
  return s;
};

/** 絵の形だけを白く抜いた1枚（色はあとで付ける。輪郭を光らせるのにも使う） */
function whiten(t: Texture): Texture | null {
  const src = t.source.resource as CanvasImageSource | undefined;
  if (!src) return null;
  const cv = document.createElement("canvas");
  cv.width = t.source.pixelWidth;
  cv.height = t.source.pixelHeight;
  const c = cv.getContext("2d")!;
  try {
    c.drawImage(src, 0, 0, cv.width, cv.height);
  } catch {
    return null;
  }
  c.globalCompositeOperation = "source-in";
  c.fillStyle = "#fff";
  c.fillRect(0, 0, cv.width, cv.height);
  /* 元の絵は半透明の霧の色なので、重ねて濃くする */
  c.globalCompositeOperation = "source-over";
  for (let i = 0; i < 2; i++) c.drawImage(cv, 0, 0);
  return new Texture({ source: new CanvasSource({ resource: cv, autoGenerateMipmaps: true }) });
}

/**
 * **型の決まらない影。** 船とも家とも塔とも読める、ふちのぼけた塊（前は煙突のある家並みで、帆船が出てくると、うそになった）。
 * 屋根・煙突・窓・帆のような、1つに決まる形を描かない。小さく描いて引き伸ばすので、ふちは霧に溶ける。
 * かたまり = [まん中の x・y, 半分の幅・背]、とがり = [先の x・y, 根元の半分の幅]（どれも 0〜1）
 */
const HEAPS: Readonly<Record<string, { mass: readonly (readonly [number, number, number, number])[]; peak: readonly (readonly [number, number, number])[] }>> = {
  any: { mass: [[0.5, 0.84, 0.44, 0.24], [0.4, 0.6, 0.22, 0.28]], peak: [[0.6, 0.1, 0.17]] },
  any1: { mass: [[0.5, 0.86, 0.4, 0.2], [0.5, 0.6, 0.27, 0.32]], peak: [[0.44, 0.06, 0.2]] },
  any2: { mass: [[0.5, 0.84, 0.45, 0.24], [0.3, 0.62, 0.2, 0.24], [0.66, 0.54, 0.21, 0.36]], peak: [[0.68, 0.09, 0.12]] },
  any3: { mass: [[0.5, 0.86, 0.46, 0.22], [0.68, 0.66, 0.2, 0.26]], peak: [[0.34, 0.1, 0.16], [0.7, 0.3, 0.13]] },
  any4: { mass: [[0.5, 0.85, 0.43, 0.22], [0.42, 0.52, 0.27, 0.36]], peak: [[0.74, 0.24, 0.14]] },
};
function heap(h: (typeof HEAPS)[string], a: number): Texture {
  const out = document.createElement("canvas");
  out.width = Math.round(Math.min(268, 230 * a));
  out.height = Math.round(out.width / a);
  const [W, H] = [30, Math.max(12, Math.round(30 / a))];
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  /* 白で描く（色はほかの型の影と同じに、あとで付ける）。ふちが切れないよう、内側に寄せて描く */
  c.translate(W * 0.06, H * 0.07);
  c.scale(0.88, 0.93);
  c.fillStyle = "#fff";
  for (const [x, y, rx, ry] of h.mass) {
    c.beginPath();
    c.ellipse(W * x, H * y, W * rx, H * ry, 0, 0, TAU);
    c.fill();
  }
  for (const [x, y, w] of h.peak) {
    c.beginPath();
    c.moveTo(W * (x - w), H * 0.8);
    c.quadraticCurveTo(W * (x - w * 0.3), H * (y + 0.24), W * x, H * y);
    c.quadraticCurveTo(W * (x + w * 0.3), H * (y + 0.24), W * (x + w), H * 0.8);
    c.fill();
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "destination-out";
  const g = c.createLinearGradient(0, H * 0.62, 0, H);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,.96)");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const o = out.getContext("2d")!;
  o.imageSmoothingEnabled = true;
  o.imageSmoothingQuality = "high";
  for (let i = 0; i < 2; i++) o.drawImage(cv, 0, 0, out.width, out.height);
  return new Texture({ source: new CanvasSource({ resource: out, autoGenerateMipmaps: true }) });
}

/** 写真の空と海（光ごとに1枚。水平線は背の `SKY_Y`）。日・月・雪・波の光まで描く */
const SKY_Y = 0.6;
function skyTex(k: Light4): Texture {
  const [W, H] = [320, 260];
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  const v = GLOWS4[k];
  const y0 = H * SKY_Y;
  const fall = (top: number, foot: number, [a, b]: readonly [string, string]) => {
    const g = c.createLinearGradient(0, top, 0, foot);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.fillStyle = g;
    c.fillRect(0, top, W, foot - top);
  };
  fall(0, y0, v.sky);
  const disc = (x: number, y: number, r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  };
  const cloud = (x: number, y: number, w: number, color: string) => {
    for (const [dx, r] of [[-0.34, 0.15], [-0.1, 0.23], [0.16, 0.19], [0.36, 0.12]]) disc(x + w * dx, y, w * r, color);
  };
  if (k === "sunset") {
    disc(W * 0.73, y0 - 14, 46, "rgba(255,240,170,.45)");
    disc(W * 0.73, y0 - 14, 30, "#fff2b0");
    cloud(W * 0.24, y0 * 0.42, 120, "rgba(255,196,150,.75)");
  } else if (k === "morning") {
    disc(W * 0.26, y0 - 34, 44, "rgba(255,255,255,.5)");
    disc(W * 0.26, y0 - 34, 25, "#fffdf0");
    cloud(W * 0.72, y0 * 0.5, 130, "rgba(255,255,255,.7)");
  } else if (k === "night") {
    disc(W * 0.77, y0 * 0.34, 27, "#ffeeb0");
    disc(W * 0.77 - 14, y0 * 0.34 - 8, 25, "#27336f");
    for (let i = 0; i < 26; i++) disc(((i * 97) % W) * 1.0, ((i * 53) % 100) * 0.01 * y0 * 0.86 + 5, 1.6 + (i % 3) * 0.8, "#fff8dc");
  } else if (k === "snow") cloud(W * 0.3, y0 * 0.3, 170, "rgba(255,255,255,.55)");
  fall(y0, H, v.sea);
  /* 波の光。日と月の下は、道のように濃く */
  const under = k === "sunset" ? 0.73 : k === "night" ? 0.77 : k === "morning" ? 0.26 : null;
  c.lineCap = "round";
  c.lineWidth = 3;
  for (let i = 0; i < 15; i++) {
    const y = y0 + 9 + i * 6.6;
    const x = under !== null && i % 2 ? W * under + Math.sin(i * 2.3) * 9 : ((i * 113) % W);
    const w = 9 + i * 1.5;
    c.strokeStyle = k === "night" ? "rgba(255,238,176,.55)" : "rgba(255,255,255,.6)";
    c.beginPath();
    c.moveTo(x - w, y);
    c.lineTo(x + w, y);
    c.stroke();
  }
  if (k === "snow") for (let i = 0; i < 46; i++) disc((i * 71) % W, (i * 43) % H, 2.4 + (i % 3), "rgba(255,255,255,.95)");
  return new Texture({ source: new CanvasSource({ resource: cv }) });
}

/** 影の後ろの、光の印（低い夕日・月と星・高い日・淡い朝日・舞う雪）。どの光の影かが、選ぶ前に見える。足元が原点 */
function lightMark(k: Light4, w: number, h: number): Container {
  const box = new Container();
  const g = new Graphics();
  box.addChild(g);
  const u = clamp(Math.min(w, h) * 0.2, 11, 24);
  if (k === "sunset") g.circle(w * 0.34, -h * 0.42, u * 1.7).fill({ color: 0xffa23c, alpha: 0.5 }).circle(w * 0.34, -h * 0.42, u * 1.2).fill(0xffd873);
  else if (k === "morning") g.circle(-w * 0.4, -h * 0.66, u * 1.35).fill({ color: 0xffffff, alpha: 0.6 }).circle(-w * 0.4, -h * 0.66, u * 0.85).fill(0xfff6d2);
  else if (k === "night") {
    const [x, y] = [w * 0.46, -h * 0.98];
    /* 三日月（丸と、ずらした丸で囲む） */
    g.moveTo(x + u * 0.35, y - u * 0.94).arc(x, y, u, -1.21, 1.93, false).arc(x - u * 0.42, y - u * 0.12, u * 0.86, 1.72, -1.02, true).fill(0xffe9a0).stroke({ color: 0x33407f, width: 2.5, join: "round" });
    for (const [dx, dy, r] of [[-0.42, -1.12, 3.2], [-0.1, -1.24, 2.4], [0.2, -1.2, 2]] as const) g.circle(w * dx, h * dy, r + 1.2).fill(0x46559c).circle(w * dx, h * dy, r).fill(0xfff3c0);
  } else if (k === "day") {
    const [x, y] = [w * 0.46, -h * 0.98];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.moveTo(x + Math.cos(a) * u * 1.15, y + Math.sin(a) * u * 1.15).lineTo(x + Math.cos(a) * u * 1.55, y + Math.sin(a) * u * 1.55).stroke({ color: 0xffb52e, width: 3.4, cap: "round" });
    }
    g.circle(x, y, u * 0.86).fill(0xffd64a).stroke({ color: 0xffffff, width: 2.5 });
  } else
    for (let i = 0; i < 11; i++) {
      const f = new Graphics().circle(0, 0, 2.6 + (i % 3) * 0.9).fill(0xffffff).stroke({ color: 0x8aa2c6, width: 1.2 });
      f.position.set(w * (-0.62 + ((i * 0.618) % 1) * 1.24), 0);
      f.label = "flake";
      box.addChild(f);
    }
  return box;
}

/** 後ろから射す光（外へ行くほど消える） */
function raysTex(color: string): Texture {
  const n = 384;
  const cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const c = cv.getContext("2d")!;
  c.translate(n / 2, n / 2);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, n / 2);
  g.addColorStop(0, `rgba(${color},.95)`);
  g.addColorStop(0.45, `rgba(${color},.5)`);
  g.addColorStop(1, `rgba(${color},0)`);
  c.fillStyle = g;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const w = i % 2 ? 0.07 : 0.13;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, n / 2, a - w, a + w);
    c.fill();
  }
  return new Texture({ source: new CanvasSource({ resource: cv }) });
}

/** 影が1つずつ湧く間（秒） */
export const RISE = 0.34;

export type Spot = {
  v: Shade4;
  /** 見える向き（同じ形が並ぶときだけ替わる） */
  turn: Turn4;
  /** 足元を隠す霧と、寄って撮っているあいだ晴れているか */
  cover: Sprite[];
  bare: boolean;
  box: Container;
  /** 影の体（足元が原点） */
  core: Container;
  body: Sprite;
  water: Sprite;
  rim: Sprite[];
  mist: Sprite[];
  glow: Sprite;
  /** 光の印（日・月・雪） */
  mark: Container;
  stars: Graphics[];
  x: number;
  foot: number;
  w: number;
  h: number;
  /** いまの濃さと、向かう濃さ */
  a: number;
  to: number;
  /** 湧いてからの秒（負なら、まだ） */
  born: number;
  /** 沈みぐあい（0〜1） */
  sink: number;
  rimTo: number;
  mistTo: number;
  shake: number;
};

export class Deck {
  readonly root = new Container();
  /** 寄る・引く組（海・霧・影・名所） */
  readonly view = new Container();
  private sky = new Container();
  private fogs: { s: TilingSprite; v: number; y: number; h: number; a: number }[] = [];
  private thick: Sprite[] = [];
  private mid1: TilingSprite[] = [];
  private points: { g: Graphics; y: number }[] = [];
  private spotsBox = new Container();
  private hero = new Container();
  private shore = new Container();
  private rail = new Container();
  private marks = new Container();
  private arc = new Graphics();
  private ringG = new Graphics();
  private orb = new Container();
  private finder = new Graphics();
  private prints = new Container();
  private card = new Container();
  private flashG = new Graphics();
  private sweepBox = new Container();
  private waves = new Graphics();
  private rows: TilingSprite[] = [];
  private lamps: { off: Sprite; on: Sprite; halo: Sprite; v: number; hop: number }[] = [];
  private sil: Record<string, Texture> = {};
  private owned: Texture[] = [];
  private bits: { g: Container; x: number; y: number; vx: number; vy: number; t: number; T: number; grow?: number; g0?: number }[] = [];

  spots: Spot[] = [];
  W = 1;
  H = 1;
  /** 寄りぐあい: 見る点（眺めの px）を、画面のどこに、何倍で置くか */
  cam = { x: 0, y: 0, sx: 0, sy: 0, z: 1 };
  /** 霧の濃さ（0 いつも・1 天気が悪い） */
  murk = 0;
  murkTo = 0;
  lampTo: number[] = [];
  ring: { x: number; y: number; r: number; on: boolean; show: number; t: number } = { x: 0, y: 0, r: 40, on: false, show: 0, t: 0 };
  hand: Pt = { x: 0, y: 0 };
  private t = 0;
  private dead = false;

  constructor(
    private stage: Stage4,
    private veils: readonly string[],
    private bare: boolean,
    /** 撮れる影がまだ1つも無い（ランタンを並べず、布をかぶった名所を大きく見せる） */
    private empty: boolean,
  ) {
    this.root.visible = false;
    this.root.eventMode = "none";
    this.view.addChild(this.sky, this.waves, this.spotsBox, this.hero);
    this.root.addChild(this.view, this.shore, this.rail, this.marks, this.prints, this.card, this.flashG, this.sweepBox);
    this.marks.addChild(this.arc, this.ringG, this.finder, this.orb);
    this.spotsBox.sortableChildren = true;
    this.finder.visible = false;
    this.card.visible = false;
    stage.put(this.root, "over");
    const { w, h } = stage.size();
    this.W = w;
    this.H = h;
    this.build();
    for (const [k, v] of Object.entries(HEAPS)) this.owned.push((this.sil[k] = heap(v, ASPECT[k])));
    for (const f of FORMS)
      void stage.tex(`${FX}shade-${f}.webp`, 130).then((t) => {
        const w0 = t && !this.dead ? whiten(t) : null;
        if (!w0) return;
        this.sil[f] = w0;
        this.owned.push(w0);
        for (const s of this.spots) this.dress(s);
      });
  }

  off(): void {
    this.dead = true;
    if (!this.root.destroyed) this.root.destroy({ children: true });
    for (const t of this.owned) t.destroy(true);
  }

  /* ------------------------------------------------------------ 組み立て */

  private img(url: string, h: number, on: (t: Texture) => void): void {
    void this.stage.tex(url, h / Math.max(0.2, this.stage.scale())).then((t) => {
      if (t && !this.dead) on(t);
    });
  }

  /** 画面の大きさが変わったら、置き直す */
  private build(): void {
    const { W, H } = this;
    for (const c of [this.sky, this.shore, this.rail, this.sweepBox]) for (const x of c.removeChildren()) x.destroy({ children: true });
    this.fogs = [];
    this.rows = [];
    this.thick = [];
    this.lamps = [];
    this.cam = { x: W / 2, y: H * 0.4, sx: W / 2, sy: H * 0.4, z: 1 };

    /* 海と空。絵が届くまでは、同じ色の段 */
    const bg = new Graphics();
    const horizon = H * LINE.sea;
    const wide = W * 0.6;
    bg.rect(-wide, -H, W + wide * 2, H + horizon).fill(0x8fd0fb);
    bg.rect(-wide, horizon, W + wide * 2, H).fill(0x7fdcec);
    this.sky.addChild(bg);
    this.img(`${FX}view-sea.webp`, H, (t) => {
      this.seaTex = t;
      const s = new Sprite(t);
      const k = Math.max((H * 1.12) / t.height, (W * 1.22) / t.width);
      s.scale.set(k);
      s.position.set(W / 2 - (t.width * k) / 2, horizon - t.height * k * 0.515);
      this.sky.addChildAt(s, 1);
      /* カメラが寄ると、絵の下と左右の端が画面に入る（PC の幅で、右の影を撮ると海が途中で切れていた）。裏返した絵を継いで、途切れないようにする */
      const w = t.width * k;
      const foot = s.y + t.height * k * 2 - 1;
      for (const [x, flip, down] of [[s.x, false, true], [s.x + 1, true, false], [s.x + 1, true, true], [s.x + w * 2 - 1, true, false], [s.x + w * 2 - 1, true, true]] as const) {
        const more = new Sprite(t);
        more.scale.set(flip ? -k : k, down ? -k : k);
        more.position.set(x, down ? foot : s.y);
        this.sky.addChildAt(more, 1);
      }
    });

    const fog = (into: Container, name: string, y: number, h: number, v: number, a: number, tint = 0xffffff, ratio = 4.25) => {
      const s = new TilingSprite({ texture: Texture.EMPTY, width: W + wide * 2, height: h });
      s.position.set(-wide, y);
      s.alpha = a;
      s.tint = tint;
      into.addChild(s);
      this.fogs.push({ s, v, y, h, a });
      this.img(`${FX}${name}.webp`, h, (t) => {
        if (s.destroyed) return;
        s.texture = t;
        s.tileScale.set((h * ratio) / t.width, h / t.height);
      });
      return s;
    };
    fog(this.sky, "fog-far", horizon - H * 0.03, H * 0.055, 5, 0.95, 0xffffff, 14.8);
    /* 天気が悪いときに濃くなる、ぼけた雲の列（影の奥と手前） */
    const n = Math.ceil(W / (H * 0.14)) + 3;
    for (let i = 0; i < n * 2; i++) {
      const p = puff(H * 0.15, 0xf0f5fb, 0);
      p.width = H * 0.42;
      p.height = H * 0.2;
      p.position.set((i % n) * H * 0.14 - H * 0.14, H * (i < n ? 0.36 : 0.56) + Math.sin(i * 1.9) * H * 0.02);
      this.thick.push(p);
    }
    for (const p of this.thick) this.sky.addChild(p);

    /* 影のあいだを流れる、薄い霧の帯（奥の影ほど霧の向こうに見える） */
    for (const x of this.mid1) x.destroy();
    this.mid1 = ([[0.44, 0.075, -4, 0.62], [0.545, 0.095, 6, 0.5]] as const).map(([y, h, v, a], k) => {
      const s = fog(this.spotsBox, "fog-near", H * (y - h), H * h, v, a);
      s.zIndex = H * y;
      s.tilePosition.x = k * 190;
      return s;
    });

    /* 自分の島の岸: 手すりのすぐ向こうに、家の屋根と木が見える */
    const b = barsOf(W, H);
    const near = fog(this.shore, "fog-near", H * 0.605, H * 0.13, -9, 0.92);
    near.label = "near";
    const snow = new Graphics();
    snow.moveTo(-10, H * 0.79);
    snow.bezierCurveTo(W * 0.2, H * 0.71, W * 0.3, H * 0.75, W * 0.5, H * 0.752);
    snow.bezierCurveTo(W * 0.72, H * 0.755, W * 0.82, H * 0.705, W + 10, H * 0.775);
    snow.lineTo(W + 10, H).lineTo(-10, H).fill(0xf4f9ff);
    snow.moveTo(-10, H * 0.815).bezierCurveTo(W * 0.3, H * 0.74, W * 0.7, H * 0.79, W + 10, H * 0.8).lineTo(W + 10, H).lineTo(-10, H).fill(0xd6e6f6);
    this.shore.addChild(snow);
    const stand = (url: string, x: number, foot: number, h: number, z = 0) => {
      const s = new Sprite(Texture.EMPTY);
      s.anchor.set(0.5, 1);
      s.position.set(x, foot);
      s.zIndex = z;
      this.shore.addChild(s);
      this.img(url, h, (t) => {
        if (s.destroyed) return;
        s.texture = t;
        s.scale.set(h / t.height);
      });
      return s;
    };
    const u = H;
    stand("/game/prop/tree-birch-snow.webp", W * 0.015 + 8, u * 0.765, u * 0.1);
    stand("/game/prop/tree-fir-snow.webp", W - 12, u * 0.77, u * 0.115);
    stand("/game/xs/house/home-old-1.webp", b.x > 40 ? W * 0.1 : W * 0.115, u * 0.79, u * 0.105);
    stand("/game/xs/house/home-old-3.webp", b.x > 40 ? W * 0.88 : W * 0.85, u * 0.79, u * 0.098);
    if (b.x > 40) {
      stand("/game/prop/tree-fir-snow.webp", W * 0.19, u * 0.785, u * 0.1);
      stand("/game/xs/house/home-old-3.webp", W * 0.27, u * 0.795, u * 0.1);
      stand("/game/prop/tree-birch-snow.webp", W * 0.73, u * 0.785, u * 0.11);
      stand("/game/xs/house/home-old-1.webp", W * 0.79, u * 0.795, u * 0.1);
    }
    /* 布をかぶった名所・予定地の柵。岸のまん中に、よく見えるように */
    const vs = this.veils.slice(0, 2);
    this.points = [];
    vs.forEach((_, k) => {
      const two = vs.length > 1;
      const x = b.x + b.w * (this.empty ? (two ? 0.31 + k * 0.38 : 0.5) : two ? 0.36 + k * 0.28 : 0.42);
      const h = u * (this.empty ? (two ? 0.2 : 0.24) : two ? 0.13 : 0.155);
      stand("/game/plot/scaffold.webp", x, u * 0.785, h, 2);
      if (!this.empty) return;
      /* 「ここ」と上から指す印（触れると、降りて足あとが出る） */
      const g = new Graphics();
      g.poly([-15, -20, 15, -20, 0, 2]).fill(0xffd34d).stroke({ color: 0x5b3a15, width: 3.5, join: "round" });
      g.position.set(x, u * 0.785 - h - 8);
      this.shore.addChild(g);
      this.points.push({ g, y: g.y });
    });
    if (this.bare) this.shore.addChild(fence(b.x + b.w * 0.5, u * 0.775, u * 0.0019));

    /* 床 */
    const floor = new Graphics();
    floor.rect(-4, H * LINE.floor, W + 8, H).fill(0xb87333);
    const planks = 7;
    for (let i = 0; i <= planks * 2; i++) {
      /* 奥から手前へ広がる板の目 */
      const p = (i / (planks * 2)) * 2 - 1;
      floor.moveTo(W / 2 + p * W * 0.62, H * LINE.floor).lineTo(W / 2 + p * W * 1.05, H + 4).stroke({ color: 0x8c5222, width: 2.4, alpha: 0.75 });
    }
    floor.rect(-4, H * LINE.floor, W + 8, 9).fill({ color: 0x5b3414, alpha: 0.35 });
    /* 端に残った雪 */
    for (const [x, w] of [[-6, W * 0.24], [W * 0.8, W * 0.26]] as const) floor.ellipse(x + w / 2, H * 1.0, w * 0.62, H * 0.026).fill(0xf7fbff);
    const hr = H * 0.118;
    const rail = new TilingSprite({ texture: Texture.EMPTY, width: W + 8, height: hr });
    rail.position.set(-4, H * LINE.rail);
    this.rail.addChild(floor, rail);
    this.img(`${FX}deck-rail.webp`, hr, (t) => {
      if (rail.destroyed) return;
      rail.texture = t;
      rail.tileScale.set(hr / t.height);
      rail.tilePosition.x = W / 2 - (t.width * (hr / t.height)) / 2;
    });
    this.lampRow();

    for (let r = 0; r < 6; r++) {
      const h = H * 0.42;
      const s = new TilingSprite({ texture: Texture.EMPTY, width: W + 8, height: h });
      s.position.set(-4, 0);
      this.sweepBox.addChild(s);
      this.rows.push(s);
      this.img(`${FX}fog-near.webp`, h, (t) => {
        if (s.destroyed) return;
        s.texture = t;
        s.tileScale.set(h / t.height);
        s.tilePosition.x = r * 170;
      });
    }
    this.sweepBox.visible = false;
    for (const s of this.spots) this.settle(s);
  }

  private lampRow(): void {
    if (this.empty) return;
    const { W, H } = this;
    const b = barsOf(W, H);
    const n = Math.max(1, this.lampTo.length || 5);
    const h = H * 0.078;
    /* まん中は主人公の後ろ頭が通るので空ける */
    const xs = n === 5 ? [0.075, 0.215, 0.355, 0.66, 0.8] : Array.from({ length: n }, (_, i) => 0.08 + (i / Math.max(1, n - 1)) * 0.72);
    for (let i = 0; i < n; i++) {
      const x = b.x + b.w * xs[i];
      const y = H * (LINE.rail + 0.012);
      const halo = puff(h * 0.95, 0xffc45a, 0);
      halo.position.set(x, y - h * 0.4);
      const off = new Sprite(Texture.EMPTY);
      const on = new Sprite(Texture.EMPTY);
      for (const s of [off, on]) {
        s.anchor.set(0.5, 1);
        s.position.set(x, y);
      }
      on.alpha = 0;
      this.rail.addChild(halo, off, on);
      this.lamps.push({ off, on, halo, v: this.lampTo[i] ?? 0, hop: 0 });
      for (const [s, u] of [[off, "deck-lamp-off"], [on, "deck-lamp-on"]] as const)
        this.img(`${FX}${u}.webp`, h, (t) => {
          if (s.destroyed) return;
          s.texture = t;
          s.scale.set(h / t.height);
        });
    }
  }
  /** ランタンの灯りの所（眺めの外の px） */
  lampAt(i: number): Pt {
    const l = this.lamps[clamp(i, 0, this.lamps.length - 1)];
    return l ? { x: l.off.x, y: l.off.y - this.H * 0.03 } : this.hand;
  }
  lampHop(i: number): void {
    const l = this.lamps[i];
    if (l) l.hop = 0.5;
  }

  /* ------------------------------------------------------------ 影 */

  private settle(s: Spot): void {
    const p = placeOf(s.v, this.W, this.H);
    Object.assign(s, p, { w: p.w * s.turn.wide });
    s.box.position.set(p.x, p.foot);
    s.box.zIndex = p.foot;
    this.dress(s);
  }
  private dress(s: Spot): void {
    const t = this.sil[faceOf(s.v)] ?? this.sil[s.v.form];
    const depth = s.v.y;
    const tint = blend(FAR, NEAR, 0.25 + depth * 0.75);
    const put = (x: Sprite, tex: Texture, w: number, h: number) => {
      x.texture = tex;
      x.width = w;
      x.height = h;
    };
    if (t) {
      put(s.body, t, s.w, s.h);
      put(s.water, t, s.w, s.h * 0.4);
      s.water.scale.y *= -1;
      for (const r of s.rim) put(r, t, s.w, s.h);
      s.body.anchor.set(0.5, 1);
      for (const x of [s.body, s.water, ...s.rim]) x.scale.x = Math.abs(x.scale.x) * s.turn.flip;
    } else {
      /* 絵が届くまで: 足元まで届く、ぼけた影 */
      put(s.body, softTex(), s.w * 1.2, s.h * 1.5);
      s.body.anchor.set(0.5, 0.8);
      put(s.water, Texture.EMPTY, 1, 1);
      for (const r of s.rim) r.texture = Texture.EMPTY;
    }
    s.body.tint = tint;
    s.water.tint = tint;
    const R = Math.max(3, s.w * 0.045);
    s.rim.forEach((r, k) => {
      const a = (k / s.rim.length) * TAU;
      r.position.set(Math.cos(a) * R, Math.sin(a) * R);
    });
    s.glow.width = s.w * 2;
    s.glow.height = s.h * 2;
    s.glow.position.set(0, -s.h * 0.5);
    for (const x of s.mark.removeChildren()) x.destroy({ children: true });
    s.mark.addChild(lightMark(lightName(s.v), s.w, s.h));
    s.mist.forEach((m, k) => {
      m.width = s.w * (0.95 - (k % 2) * 0.15);
      m.height = s.h * 0.72;
    });
    s.cover.forEach((m, k) => {
      m.width = s.w * 0.95;
      m.height = s.h * s.turn.hide * 2.2;
      m.position.set((k - 1) * s.w * 0.36, -s.h * s.turn.hide * 0.34);
    });
    s.stars.forEach((g, k) => {
      g.position.set(Math.sin(k * 2.5 + s.v.i) * s.w * 0.56, -s.h * (0.12 + 0.98 * ((k * 0.618 + 0.1) % 1)));
    });
  }
  private make(v: Shade4, wait: number, turn: Turn4): Spot {
    const box = new Container();
    const core = new Container();
    const sprite = () => {
      const s = new Sprite(Texture.EMPTY);
      s.anchor.set(0.5, 1);
      return s;
    };
    const glow = puff(10, v.kira > 1 ? 0xffe9a6 : lightOf(v).glow, 0);
    const rim = Array.from({ length: 8 }, sprite);
    for (const r of rim) {
      r.tint = 0xffc21f;
      r.alpha = 0;
    }
    const body = sprite();
    const water = sprite();
    const mist = Array.from({ length: 4 }, () => puff(10, 0xf3f8fd, 0));
    const cover = Array.from({ length: turn.hide ? 3 : 0 }, () => puff(10, 0xeef5fc, 0));
    const stars = Array.from({ length: v.kira > 1 ? 9 : v.kira ? 3 : 0 }, () => {
      const r = v.kira > 1 ? 13 : 8;
      const g = new Graphics();
      g.star(0, 0, 4, r, r * 0.3).fill(v.kira > 1 ? 0xffe27a : 0xffffff);
      g.alpha = 0;
      return g;
    });
    core.addChild(...rim, body);
    const mark = new Container();
    mark.alpha = 0;
    box.addChild(glow, mark, water, core, ...cover, ...mist, ...stars);
    this.spotsBox.addChild(box);
    const s: Spot = { v, turn, cover, bare: false, box, core, body, water, rim, mist, glow, mark, stars, x: 0, foot: 0, w: 1, h: 1, a: 0, to: 1, born: -wait, sink: 0, rimTo: 0, mistTo: 0, shake: 0 };
    this.settle(s);
    return s;
  }
  /**
   * 口の影の並びに合わせる。同じ番号・同じ回の影はそのまま残し、替わった枠だけ、あとから湧く
   * @param keep 並びに無くても残す影（いま撮っている影）
   * @return 新しく湧く影
   */
  sync(list: readonly Shade4[], keep: number | null = null): Spot[] {
    const same = (s: Spot, v: Shade4) => s.v.i === v.i && s.v.n === v.n;
    this.spots = this.spots.filter((s) => {
      if (s.v.i === keep || list.some((v) => same(s, v))) return true;
      s.box.destroy({ children: true });
      return false;
    });
    const fresh = list.filter((v) => !this.spots.some((s) => same(s, v)));
    /* 手前から順に湧く */
    const made = [...fresh].sort((a, b) => b.y - a.y).map((v, k) => this.make(v, 0.1 + k * RISE, turnOf(v, list)));
    this.spots.push(...made);
    return made;
  }
  spot = (i: number): Spot | undefined => this.spots.find((s) => s.v.i === i);
  /** 影のまん中（いまの画の px） */
  mid(s: Spot): Pt {
    return this.toScreen({ x: s.x, y: s.foot - s.h * 0.5 });
  }
  toScreen(p: Pt): Pt {
    const c = this.cam;
    return { x: c.sx + (p.x - c.x) * c.z, y: c.sy + (p.y - c.y) * c.z };
  }

  /* ------------------------------------------------------------ 寄る */

  /** 影が、撮る枠の的に収まる寄りかた */
  close(s: Spot, target: Pt, look: PhotoLook): typeof this.cam {
    s.bare = true;
    const b = finderOf(this.W, this.H);
    const z = clamp(Math.min((look.frame.w * b.w * 0.98) / s.w, (look.frame.h * b.h * 0.96) / s.h), 0.8, 3.4);
    const p = at(b, target);
    return { x: s.x, y: s.foot - s.h * 0.5, sx: p.x, sy: p.y, z };
  }
  wide(): typeof this.cam {
    for (const s of this.spots) s.bare = false;
    return { x: this.W / 2, y: this.H * 0.4, sx: this.W / 2, sy: this.H * 0.4, z: 1 };
  }
  camMix(a: typeof this.cam, b: typeof this.cam, p: number): void {
    /* 動きを減らす設定では、寄らずに、薄い霧の向こうで画が替わる */
    const calm = this.stage.calm();
    this.cut = calm ? 1 - Math.abs(2 * clamp(p) - 1) : 0;
    const e = calm ? (p < 0.5 ? 0 : 1) : ease(p);
    for (const k of ["x", "y", "sx", "sy", "z"] as const) this.cam[k] = mix(a[k], b[k], e);
  }

  /* ------------------------------------------------------------ 輪・弧・光 */

  private drawAim(lite: boolean): void {
    const r = this.ring;
    this.arc.clear();
    this.ringG.clear();
    if (r.show < 0.02) return;
    const n = 15;
    for (let k = 1; k < n; k++) {
      const p = (k + (lite ? 0 : (this.t * 1.5) % 1)) / n;
      if (p > 0.94) continue;
      const q = arcAt(this.hand, r, p);
      /* 輪の中までは描かない（影の上に点が重なって、形が読めなくなる） */
      if (Math.hypot(q.x - r.x, q.y - r.y) < r.r + 6) continue;
      const s = mix(4.6, 2.6, p);
      this.arc.circle(q.x, q.y, s + 1.6).fill({ color: 0x35507a, alpha: 0.35 * r.show });
      this.arc.circle(q.x, q.y, s).fill({ color: r.on ? GOLD : 0xffffff, alpha: r.show });
    }
    const beat = lite ? 0 : Math.sin(this.t * 4.4) * (r.on ? 2.5 : 1.5);
    const kick = clamp(1 - r.t / 0.22);
    const R = r.r + beat + kick * 14;
    const c = r.on ? GOLD : 0xffffff;
    this.ringG.circle(r.x, r.y, R).stroke({ color: 0x2f4468, width: r.on ? 10 : 8, alpha: 0.3 * r.show });
    this.ringG.circle(r.x, r.y, R).stroke({ color: c, width: r.on ? 6 : 4.5, alpha: r.show });
    /* 四方の爪（狙っている印） */
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + (lite ? 0 : this.t * (r.on ? 1.2 : 0.4));
      const x = r.x + Math.cos(a) * (R + 9);
      const y = r.y + Math.sin(a) * (R + 9);
      this.ringG.poly([x + Math.cos(a) * 7, y + Math.sin(a) * 7, x + Math.cos(a + 2.2) * 6, y + Math.sin(a + 2.2) * 6, x + Math.cos(a - 2.2) * 6, y + Math.sin(a - 2.2) * 6]).fill({ color: c, alpha: r.show });
    }
  }

  /** ランタンの光の玉を置く（null で消す） */
  glowAt(p: Pt | null, k = 1): void {
    if (!this.orb.children.length) {
      this.orb.addChild(puff(34, 0xffb43c, 0.85), puff(17, 0xfff3c4, 1), new Graphics().circle(0, 0, 7).fill(0xffffff));
    }
    this.orb.visible = !!p;
    if (!p) return;
    this.orb.position.set(p.x, p.y);
    this.orb.scale.set(k);
  }
  /** 光の尾 */
  trail(p: Pt): void {
    if (this.stage.lite() && this.bits.length > 12) return;
    const g = puff(9, 0xffd77a, 0.9);
    g.position.set(p.x, p.y);
    this.marks.addChild(g);
    this.bits.push({ g, x: p.x, y: p.y, vx: 0, vy: 12, t: 0, T: 0.4 });
  }
  /** 霧に広がる輪（光が届いた・ゆらいだ・沈んだ）。眺めの組に置くので、カメラが寄っても影の足元から離れない */
  ripple(s: Spot, color = 0xffffff): void {
    const w = clamp(s.w * 0.36, 22, 48);
    for (const k of [0, 1]) {
      const g = new Graphics();
      g.ellipse(0, 0, w, w * 0.36).stroke({ color, width: 4 });
      g.position.set(s.x, s.foot);
      this.hero.addChildAt(g, 0);
      this.bits.push({ g, x: s.x, y: s.foot, vx: 0, vy: 0, t: -k * 0.14, T: 0.62, grow: 2.2, g0: 0.5 });
    }
  }
  /** ぱっと散る星 */
  burst(p: Pt, n: number, color = GOLD, R = 150): void {
    const m = this.stage.lite() ? Math.min(8, n) : n;
    for (let i = 0; i < m; i++) {
      const r = 9 - (i % 3) * 2;
      const g = new Graphics();
      g.star(0, 0, 4, r, r * 0.34).fill(i % 3 ? color : 0xffffff);
      const a = (i / m) * TAU + (i % 2) * 0.2;
      const v = R * (0.8 + 0.4 * ((i * 0.618) % 1));
      g.position.set(p.x, p.y);
      this.marks.addChild(g);
      this.bits.push({ g, x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, T: 0.75 });
    }
  }
  private stepBits(dt: number, calm: boolean): void {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.t += dt;
      const q = b.t / b.T;
      b.g.visible = q >= 0;
      if (q >= 1) {
        b.g.destroy();
        this.bits.splice(i, 1);
        continue;
      }
      if (q < 0) continue;
      const e = calm ? 0.6 : 1 - (1 - q) ** 2;
      b.g.position.set(b.x + b.vx * e * b.T, b.y + b.vy * e * b.T);
      if (b.grow) b.g.scale.set(calm ? b.grow * 0.6 : mix(b.g0 ?? 1, b.grow, e));
      b.g.alpha = 1 - q;
    }
  }

  /* ------------------------------------------------------------ 撮る枠・撮った1枚 */

  private gold = false;
  private lens(w: number, h: number, on: boolean): void {
    const g = this.finder;
    g.clear();
    const L = Math.min(w, h) * 0.24;
    const c = on ? GOLD : 0xffffff;
    for (const [col, wd, a] of [[0x22304f, on ? 13 : 11, 0.5], [c, on ? 8 : 6, 1]] as const) {
      for (const sx of [-1, 1])
        for (const sy of [-1, 1]) {
          const x = (sx * w) / 2;
          const y = (sy * h) / 2;
          g.moveTo(x - sx * L, y).lineTo(x, y).lineTo(x, y - sy * L).stroke({ color: col, width: wd, alpha: a, cap: "round", join: "round" });
        }
      g.circle(0, 0, on ? 5 : 4).fill({ color: col, alpha: a });
    }
  }
  /** 枠を、通り道の上に置く（null で消す） */
  finderAt(p: Pt | null, look?: PhotoLook, on = false): void {
    this.finder.visible = !!p;
    if (!p || !look) return;
    const b = finderOf(this.W, this.H);
    if (this.gold !== on || !this.lensUp) {
      this.lens(look.frame.w * b.w, look.frame.h * b.h, on);
      this.gold = on;
      this.lensUp = true;
    }
    const q = at(b, p);
    this.finder.position.set(q.x, q.y);
  }
  private lensUp = false;
  finderSwell(k: number): void {
    this.finder.scale.set(k);
  }
  flash(): void {
    this.flashT = 0;
  }
  private flashT = 9;
  private cut = 0;

  /** 撮った1枚（枠の中に写っていたもの）。画面の左下へ縮んで重なる。`old` は、降りる前に撮った1枚（はじめから左下に在る） */
  print(cam: PhotoCam, look: PhotoLook, t: number, s: Spot, n: number, old = false): void {
    const b = finderOf(this.W, this.H);
    const w = look.frame.w * b.w;
    const h = look.frame.h * b.h;
    const p = camAt(cam, look, t);
    const from = at(b, p);
    const c = new Container();
    const rim = 7;
    const paper = new Graphics().roundRect(-w / 2 - rim, -h / 2 - rim, w + rim * 2, h + rim * 3.4, 5).fill(0xffffff).stroke({ color: 0x5b6d8f, width: 2.5, alpha: 0.5 });
    const win = new Container();
    const mask = new Graphics().rect(-w / 2, -h / 2, w, h).fill(0xffffff);
    const y0 = (LINE.sea * this.H - this.cam.y) * this.cam.z + this.cam.sy - from.y;
    const light = lightOf(s.v);
    win.addChild(this.scenery(w, h, Math.max(-h / 2, Math.min(h / 2, y0)), lightName(s.v), (this.H * 1.12 * this.cam.z) / Math.max(1, this.seaTex?.height ?? 1)));
    const m = this.mid(s);
    const pic = new Sprite(s.body.texture);
    pic.anchor.set(0.5, 0.5);
    pic.width = s.w * this.cam.z;
    pic.height = s.h * this.cam.z;
    pic.scale.x *= s.turn.flip;
    pic.tint = light.ink;
    pic.position.set(m.x - from.x, m.y - from.y);
    win.addChild(pic, mask);
    win.mask = mask;
    c.addChild(paper, win);
    c.position.set(from.x, from.y);
    this.prints.addChild(c);
    const k = 66 / w;
    this.shots.push({ c, t: old ? 1 : 0, from, to: { x: 16 + (w * k) / 2 + n * 30, y: this.H * 0.625 - n * 5 }, k, rot: [-0.13, 0.03, 0.15][n % 3] });
  }
  /**
   * 写真の後ろの空と海。昼は塔から見えている絵の切り取り、ほかの光は、その光の空と海（青い海の絵に色をかぶせると、夕方の写真が
   * 緑一色になった）。`y0` 水平線の高さ
   */
  private seaTex: Texture | null = null;
  private skies: Partial<Record<Light4, Texture>> = {};
  private scenery(w: number, h: number, y0: number, light: Light4, k: number): Container {
    const box = new Container();
    const t = light === "day" ? this.seaTex : null;
    if (t && !t.destroyed) {
      const pic = new Sprite(t);
      pic.anchor.set(0.5, 0.515);
      pic.scale.set(Math.max(k, (w * 1.02) / t.width));
      pic.position.set(0, y0);
      box.addChild(pic);
      return box;
    }
    let s = this.skies[light];
    if (!s) this.owned.push((s = this.skies[light] = skyTex(light)));
    const pic = new Sprite(s);
    pic.anchor.set(0.5, SKY_Y);
    pic.scale.set(Math.max((w * 1.02) / s.width, (y0 + h / 2) / (s.height * SKY_Y), (h / 2 - y0) / (s.height * (1 - SKY_Y))) * 1.01);
    pic.position.set(0, y0);
    box.addChild(pic);
    return box;
  }
  private shots: { c: Container; t: number; from: Pt; to: Pt; k: number; rot: number }[] = [];
  dropPrints(): void {
    for (const s of this.shots) s.c.destroy({ children: true });
    this.shots = [];
  }
  private stepPrints(dt: number, calm: boolean): void {
    for (const s of this.shots) {
      s.t += dt;
      const p = calm ? 1 : ease(clamp((s.t - 0.16) / 0.42));
      s.c.position.set(mix(s.from.x, s.to.x, p), mix(s.from.y, s.to.y, p) - Math.sin(p * Math.PI) * 26);
      s.c.scale.set(mix(1, s.k, p));
      s.c.rotation = s.rot * p;
    }
  }

  /* ------------------------------------------------------------ 渦 → 名所 → 掲げる1枚 */

  private swirl: { puffs: Sprite[]; lines: Graphics; at: Pt; r: number; a: number; to: number; gold: number; out: number } | null = null;
  swirlOn(s: Spot): void {
    const at0 = { x: s.x, y: s.foot - s.h * 0.5 };
    const puffs = Array.from({ length: this.stage.lite() ? 9 : 14 }, () => puff(1, 0xffffff, 0));
    const lines = new Graphics();
    this.hero.addChild(...puffs, lines);
    this.swirl = { puffs, lines, at: at0, r: Math.max(s.w, s.h) * 0.62, a: 0, to: 1, gold: 0, out: 0 };
  }
  swirlGold(): void {
    if (this.swirl) this.swirl.gold = 1;
  }
  swirlOut(): void {
    if (this.swirl) this.swirl.out = 1e-4;
  }
  private stepSwirl(dt: number, calm: boolean): void {
    const w = this.swirl;
    if (!w) return;
    w.a = Math.min(1, w.a + dt * 3.4);
    if (w.out) w.out = Math.min(1, w.out + dt * 1.7);
    if (w.out >= 1) {
      for (const p of [...w.puffs, w.lines]) p.destroy();
      this.swirl = null;
      return;
    }
    /* 渦の線（中へ巻き込む） */
    w.lines.clear();
    if (!calm)
      for (let k = 0; k < 5; k++) {
        const q = (this.t * 0.9 + k / 5) % 1;
        const a0 = (k / 5) * TAU + this.t * 4.2;
        const r0 = w.r * mix(1.25, 0.25, q);
        for (let j = 0; j <= 9; j++) {
          const a = a0 + j * 0.13;
          const rr = r0 * (1 - j * 0.035);
          const [x, y] = [w.at.x + Math.cos(a) * rr, w.at.y + Math.sin(a) * rr * 0.72];
          if (j) w.lines.lineTo(x, y);
          else w.lines.moveTo(x, y);
        }
        w.lines.stroke({ color: w.gold ? 0xffc93c : 0x9fc0dc, width: 3.4, alpha: 0.85 * Math.sin(q * Math.PI) * ease(w.a) * (1 - w.out), cap: "round", join: "round" });
      }
    const n = w.puffs.length;
    w.puffs.forEach((p, i) => {
      const inner = i % 3;
      const a = (i / n) * TAU + (calm ? 0 : this.t * (2.6 - inner * 0.5) * (inner === 1 ? 1 : 1));
      const e = w.out ? 1 + 2.4 * (1 - (1 - w.out) ** 2) : 1.35 - 0.35 * ease(w.a);
      const r = w.r * (0.3 + inner * 0.33) * (calm ? 1 : e);
      p.position.set(w.at.x + Math.cos(a) * r, w.at.y + Math.sin(a) * r * 0.72);
      const R = w.r * (0.78 - inner * 0.1);
      p.width = R * 2.1;
      p.height = R * 1.5;
      p.alpha = 0.96 * ease(w.a) * (1 - w.out);
      p.tint = w.gold && i % 2 ? 0xffe39a : i % 4 ? 0xffffff : 0xe3edf8;
    });
  }

  private reveal: { s: Sprite; rays: Sprite; glow: Sprite; h: number; t: number } | null = null;
  private rayTex: Record<string, Texture> = {};
  /** 名所を、影の立っていた所に色つきで立たせる */
  rise(s: Spot, tex: Texture | null, grand: boolean): void {
    const key = grand ? "255,214,92" : "255,255,255";
    let tex0 = this.rayTex[key];
    if (!tex0) this.owned.push((tex0 = this.rayTex[key] = raysTex(key)));
    const R = Math.max(s.w, s.h) * 1.7;
    const rays = new Sprite(tex0);
    rays.anchor.set(0.5);
    rays.width = rays.height = R * 2;
    rays.position.set(s.x, s.foot - s.h * 0.55);
    const glow = puff(R * 0.62, grand ? 0xffeaa8 : lightOf(s.v).glow, 0.85);
    glow.position.copyFrom(rays.position);
    const b = new Sprite(tex ?? Texture.EMPTY);
    b.anchor.set(0.5, 1);
    b.tint = lightOf(s.v).tint;
    b.position.set(s.x, s.foot + s.h * 0.04);
    const want = Math.max(s.h * 1.05, s.w * 0.8);
    const h = tex ? Math.min(want, (Math.max(s.w, s.h) * 1.3 * tex.height) / tex.width) : want;
    this.hero.addChildAt(rays, 0);
    this.hero.addChildAt(glow, 1);
    this.hero.addChildAt(b, 2);
    s.box.visible = false;
    this.reveal = { s: b, rays, glow, h, t: 0 };
  }
  dropReveal(): void {
    if (this.reveal) for (const x of [this.reveal.s, this.reveal.rays, this.reveal.glow]) x.destroy();
    this.reveal = null;
  }
  private stepReveal(dt: number, calm: boolean): void {
    const r = this.reveal;
    if (!r) return;
    r.t += dt;
    const p = calm ? 1 : clamp(r.t / 0.5);
    const th = r.s.texture === Texture.EMPTY ? 1 : r.s.texture.height;
    const k = (r.h / th) * Math.max(0.05, pop(p));
    r.s.scale.set(k * (1 + (1 - p) * 0.25), k);
    r.s.alpha = clamp(r.t / 0.12);
    r.rays.rotation = calm ? 0 : this.t * 0.35;
    r.rays.alpha = clamp(r.t / 0.3) * 0.9;
    r.glow.alpha = clamp(r.t / 0.3) * 0.85;
  }

  /** 掲げる1枚（名所の写真）。まん中の点で置く */
  setCard(tex: Texture | null, s?: Spot): void {
    for (const x of this.card.removeChildren()) x.destroy({ children: true });
    this.card.visible = !!tex;
    if (!tex) return;
    const w = 104;
    const h = 84;
    const light = s ? lightName(s.v) : "day";
    this.card.addChild(new Graphics().roundRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 25, 5).fill(0xffffff).stroke({ color: 0x4a2f1b, width: 2.5, alpha: 0.45 }));
    const back = this.scenery(w, h, h * 0.12, light, (h * 1.9) / Math.max(1, this.seaTex?.height ?? 1));
    const edge = new Graphics().rect(-w / 2, -h / 2, w, h).fill(0xffffff);
    back.mask = edge;
    this.card.addChild(back, edge);
    const pic = new Sprite(tex);
    pic.anchor.set(0.5, 1);
    pic.position.set(0, h * 0.46);
    pic.scale.set(Math.min((w * 0.94) / tex.width, (h * 0.82) / tex.height));
    pic.tint = GLOWS4[light].tint;
    this.card.addChild(pic);
  }
  cardAt(p: Pt, k: number, rot = 0): void {
    this.card.position.set(p.x, p.y);
    this.card.scale.set(k);
    this.card.rotation = rot;
  }

  /* ------------------------------------------------------------ 画面を横切る霧（登る・降りる） */

  private sweepV = 0;
  /** 0 何も無い → 1 霧で埋まる → 2 上へ抜ける */
  sweep(v: number): void {
    this.sweepV = v;
    this.sweepBox.visible = v > 0.001 && v < 1.999;
  }
  private stepSweep(): void {
    if (!this.sweepBox.visible) return;
    const { H } = this;
    const v = this.sweepV;
    const calm = this.stage.calm();
    this.rows.forEach((s, r) => {
      const home = H * (-0.2 + r * 0.2);
      if (calm) {
        s.y = home;
        s.alpha = v < 1 ? v : 2 - v;
        return;
      }
      const p = v < 1 ? ease(clamp(v * 1.5 - r * 0.02)) : ease(clamp((v - 1) * 1.35 - (5 - r) * 0.06));
      /* 上へ登るので、霧は下から上がってくるのではなく、上から下へ流れる */
      s.y = v < 1 ? mix(home - H * 1.25, home, p) : mix(home, home + H * 1.3, p);
      s.alpha = v < 1 ? clamp(p * 1.6) : 1 - clamp((p - 0.55) / 0.45);
      s.tilePosition.x += (r % 2 ? 1 : -1) * 0.7;
    });
  }

  /* ------------------------------------------------------------ 毎フレーム */

  /** 島の窓に貼りつける（画面の px で描けるように） */
  place(): void {
    if (this.root.destroyed) return;
    const o = this.stage.toWorld({ x: 0, y: 0 });
    this.root.position.set(o.x, o.y);
    this.root.scale.set(1 / this.stage.scale());
  }
  /**
   * @param held 輪が付いている影（薄れない）
   */
  step(dt: number, held: number | null): void {
    if (this.root.destroyed) return;
    const { stage } = this;
    const lite = stage.lite();
    const calm = stage.calm();
    this.t += dt;
    const size = stage.size();
    if (Math.abs(size.w - this.W) > 1 || Math.abs(size.h - this.H) > 1) {
      this.W = size.w;
      this.H = size.h;
      this.lensUp = false;
      this.build();
    }
    this.place();
    this.stepSweep();

    const c = this.cam;
    this.view.scale.set(c.z);
    this.view.position.set(c.sx - c.x * c.z, c.sy - c.y * c.z);
    /* 寄ると、岸と霧は手前へ流れて下がる */
    const near = clamp((c.z - 1) / 1.2);
    this.shore.y = near * this.H * 0.07;

    this.murk += (this.murkTo - this.murk) * (calm ? 1 : 1 - Math.exp(-dt * 2.6));
    for (const f of this.fogs) {
      if (!lite) f.s.tilePosition.x += f.v * dt;
      f.s.alpha = f.a;
    }
    this.thick.forEach((p, i) => {
      p.alpha = this.murk * 0.92;
      if (!lite) p.x += (i % 2 ? 7 : -5) * dt;
    });

    /* 1つずつ、薄れて、少し離れた所にまた現れる（見た目だけ） */
    const turn = 6.5;
    const who = this.spots.length > 3 ? Math.floor(this.t / turn) % this.spots.length : -1;
    const ph = (this.t % turn) / turn;
    this.spots.forEach((s, i) => {
      s.born += dt;
      const up = calm ? (s.born >= 0 ? 1 : 0) : ease(clamp(s.born / 1.1));
      let veil = 1;
      if (i === who && s.v.i !== held && !calm) veil = 1 - 0.82 * Math.sin(clamp((ph - 0.1) / 0.8) * Math.PI);
      const want = s.to * veil * (1 - this.murk * 0.62);
      s.a += (want - s.a) * (calm ? 1 : 1 - Math.exp(-dt * 5));
      const seed = s.v.i * 1.7 + s.v.n;
      const slow = calm ? 0 : 1;
      const dir = s.v.i % 2 ? 1 : -1;
      const drift = Math.sin(this.t * (0.16 + s.v.i * 0.03) + seed) * dir * this.W * 0.018 * slow;
      const bob = Math.sin(this.t * 0.9 + seed) * 2 * slow;
      const quake = s.shake && !calm ? Math.sin(this.t * 34) * s.shake * 5 : 0;
      s.shake = Math.max(0, s.shake - dt * 1.9);
      s.x = placeOf(s.v, this.W, this.H).x + drift;
      const down = s.sink * s.h * 1.15 + (1 - up) * s.h * 0.35;
      s.box.position.set(s.x, s.foot);
      s.core.position.set(quake, bob + down);
      s.core.skew.x = Math.sin(this.t * 1.3 + seed) * 0.018 * slow;
      s.core.scale.set(1 - this.murk * 0.12);
      const a = s.a * up * (1 - s.sink);
      s.core.alpha = a * (s.v.y < 0.3 ? 0.88 : 0.95);
      s.water.alpha = a * 0.2;
      /* 足元を隠す霧は、寄って撮るときに晴れる（枠を合わせる形が見える） */
      for (const m of s.cover) m.alpha += ((s.bare ? 0 : a * 0.95) - m.alpha) * (calm ? 1 : 1 - Math.exp(-dt * 6));
      s.water.position.set(quake * 0.5, 1);
      /* 珍しい影は、選んでいるあいだ輪郭もうっすら光る（撮るときの「いま」の光と混ざらないよう、霧に包まれたら消す） */
      const rare = s.v.kira > 1 && !s.rimTo && !s.mistTo ? 0.42 + (lite || calm ? 0 : 0.2 * Math.sin(this.t * 2.4)) : 0;
      const rim = Math.max(s.rimTo, rare * up * (1 - s.sink) * (1 - this.murk * 0.4));
      const cur = s.rim[0].alpha;
      const next = calm ? rim * 0.9 : cur + (rim * 0.9 - cur) * (1 - Math.exp(-dt * 26));
      for (const r of s.rim) r.alpha = next;
      s.body.tint = blend(blend(FAR, NEAR, 0.25 + s.v.y * 0.75), 0x2c3a66, next * 0.7);
      /* 遠さの光（選ぶ手がかり）。霧に包まれたら消す */
      const light = s.mistTo ? 0 : lightOf(s.v).a * (0.9 + (lite || calm ? 0 : 0.1 * Math.sin(this.t * 1.7 + seed))) * up * (1 - s.sink) * (1 - this.murk * 0.6) * Math.max(0.5, veil);
      s.glow.alpha = Math.max(light, s.v.kira > 1 ? (0.55 + (lite ? 0 : 0.15 * Math.sin(this.t * 2.4))) * Math.max(up * (1 - s.sink), 0) * Math.max(0.6, veil) : 0, next * 0.8);
      /* 光の印は、選ぶ手がかり。霧に包まれたら（撮り始めたら）消す */
      const sign = s.mistTo ? 0 : up * (1 - s.sink) * (1 - this.murk * 0.75) * Math.max(0.55, veil) * clamp(s.to * 1.2);
      s.mark.alpha += (sign - s.mark.alpha) * (calm ? 1 : 1 - Math.exp(-dt * 9));
      if (lightName(s.v) === "snow")
        s.mark.children[0]?.children.forEach((f, j) => {
          if (f.label !== "flake") return;
          const q = ((lite || calm ? 0 : this.t * 0.16) + j * 0.382) % 1;
          f.y = -s.h * (1.25 - q * 1.2);
          f.alpha = Math.min(1, q * 6, (1 - q) * 6);
        });
      s.mist.forEach((m, j) => {
        const want2 = s.mistTo * 0.88;
        m.alpha += (want2 - m.alpha) * (calm ? 1 : 1 - Math.exp(-dt * 22));
        const sw = lite ? 0 : Math.sin(this.t * 1.1 + j * 1.6) * s.w * 0.06;
        m.position.set((j % 2 ? 0.26 : -0.26) * s.w * (1 + (1 - s.mistTo) * 0.7) + sw, -s.h * (0.24 + 0.24 * j * 0.85));
      });
      s.stars.forEach((g, j) => {
        const v = lite ? (j % 2 ? 0.7 : 1) : Math.max(0, Math.sin(this.t * 3.1 + j * 1.9));
        g.alpha = v * up * (1 - s.sink) * Math.max(0.55, this.murk ? 0.7 : 1);
        g.scale.set((0.4 + 0.75 * v) * (s.w < 60 ? 0.85 : 1));
      });
    });

    for (const p of this.points) p.g.y = p.y - (calm ? 0 : Math.abs(Math.sin(this.t * 3.4)) * 9);
    const soon = this.lampTo.findIndex((v) => v < 1);
    this.lamps.forEach((l, i) => {
      const v = this.lampTo[i] ?? 0;
      l.v += (v - l.v) * (calm ? 1 : 1 - Math.exp(-dt * 9));
      l.on.alpha = l.v;
      const f = lite ? 1 : 0.9 + 0.1 * Math.sin(this.t * 6 + i * 2);
      /* 次に灯るランタンだけ、火種がふくらんだりしぼんだりする（もうすぐ灯る、が見える） */
      const ember = i === soon ? 0.24 + (v / 0.4) * 0.3 + (lite ? 0 : 0.1 * Math.sin(this.t * 2.2)) : 0;
      l.halo.alpha = l.v > 0.9 ? 0.75 * f : Math.max(ember, l.v * 0.45);
      l.hop = Math.max(0, l.hop - dt);
      const h = l.hop && !calm ? Math.sin((l.hop / 0.5) * Math.PI * 4) * l.hop : 0;
      l.on.rotation = l.off.rotation = h * 0.5;
    });

    this.flashT += dt;
    this.flashG.clear();
    if (this.flashT < 0.26) this.flashG.rect(0, 0, this.W, this.H).fill({ color: 0xffffff, alpha: (calm ? 0.35 : 0.9) * (1 - this.flashT / 0.26) ** 1.5 });
    if (this.cut > 0.01) this.flashG.rect(0, 0, this.W, this.H).fill({ color: 0xe6f3fb, alpha: this.cut });
    this.ring.t += dt;
    this.drawAim(lite);
    this.stepBits(dt, calm);
    this.stepPrints(dt, calm);
    this.stepSwirl(dt, calm);
    this.stepReveal(dt, calm);

    this.waves.clear();
    if (this.root.visible && !lite)
      for (let i = 0; i < 9; i++) {
        const y = this.H * (LINE.sea + 0.05 + 0.034 * i);
        const x = this.W * ((i * 0.377 + 0.1) % 1);
        const a = 0.5 + 0.5 * Math.sin(this.t * 1.1 + i * 2);
        this.waves.moveTo(x - 9 - i * 1.6, y).lineTo(x + 9 + i * 1.6, y).stroke({ color: 0xffffff, width: 1.6, alpha: 0.55 * a, cap: "round" });
      }
  }
}

/** 名所の予定地の柵と、小さな旗（まだ1つも建っていない島） */
function fence(x: number, y: number, u: number): Graphics {
  const g = new Graphics();
  const w = 118 * u;
  const h = 40 * u;
  g.ellipse(x, y + 4 * u, w * 0.62, 14 * u).fill(0xe4eefa);
  for (const row of [0, 1]) {
    const yy = y - 16 * u + row * 22 * u;
    g.moveTo(x - w / 2, yy - 16 * u).lineTo(x + w / 2, yy - 16 * u).stroke({ color: row ? 0x9a5b2c : 0x7d4720, width: 5 * u });
    for (let i = 0; i < 5; i++) {
      const px = x - w / 2 + (i * w) / 4;
      g.roundRect(px - 4 * u, yy - h * 0.75, 8 * u, h * 0.86, 2 * u).fill(row ? 0xb46f38 : 0x8f5427);
      g.ellipse(px, yy - h * 0.75, 5.5 * u, 3 * u).fill(0xffffff);
    }
  }
  g.moveTo(x, y - 8 * u).lineTo(x, y - 82 * u).stroke({ color: 0x7d4720, width: 5 * u });
  g.poly([x + 2 * u, y - 82 * u, x + 40 * u, y - 70 * u, x + 2 * u, y - 56 * u]).fill(0xe5483a);
  return g;
}
