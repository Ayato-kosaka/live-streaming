/**
 * **台の上の見え方。**（火・鍋・中の材料・湯気と煙・できた皿・炭の皿。VU-104 の段3〜7と「焦げた」）
 *
 * 段は数えず、見た目だけで順が分かるようにする: とろ火 → 煮える → 緑 → 黄 → 赤 → 焦げた の順に、火が高く、鍋の揺れが
 * 大きく、中身の色が濃く、煙が白から黒になる。字を消しても、あとどれだけで焦げるかが読める
 */

import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { burst4, lamp4, smoke4 } from "../fx";
import type { P4, Stage4 } from "../stage";
import { SHELF, standAt, stoveAt } from "./spots";

export const PAN = "/game/fx/hold-pan.webp";
export const CHAR = "/game/fx/fx-char.webp";
/** 使えない台に掛かっている布 */
const COVER = "/game/stove/stove-1-closed.webp";

export type Look4 = {
  kind: "empty" | "cook" | "ready" | "burnt";
  /** 焦げの段（合図が出ていなければ 0） */
  heat: 0 | 1 | 2 | 3;
  held: boolean;
  /** どこまで火が通ったか（0〜1。1品の長さのうち） */
  done?: number;
};

const mixTint = (a: number, b: number, p: number): number => {
  const c = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * p) << s;
  return c(16) | c(8) | c(0);
};
/** できあがりの色（皿の絵のまん中あたりの色のならし。読めなければ、こんがりした色） */
const TOAST = 0xd08a3c;
export function dishTone(t: Texture | null): number {
  const src = t?.source.resource as CanvasImageSource | undefined;
  if (!t || !src) return TOAST;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 12;
  const c = cv.getContext("2d", { willReadFrequently: true });
  if (!c) return TOAST;
  const f = t.frame;
  const k = t.source.resolution;
  try {
    /* 皿のふちを避けて、料理の見えているまん中だけ */
    c.drawImage(src, (f.x + f.width * 0.3) * k, (f.y + f.height * 0.28) * k, f.width * 0.4 * k, f.height * 0.36 * k, 0, 0, 12, 12);
    const d = c.getImageData(0, 0, 12, 12).data;
    const sum = [0, 0, 0, 0];
    for (let i = 0; i < d.length; i += 4) {
      /* 白い皿と、抜けた所は数えない */
      if (d[i + 3] < 200 || Math.min(d[i], d[i + 1], d[i + 2]) > 215) continue;
      for (let j = 0; j < 3; j++) sum[j] += d[i + j];
      sum[3]++;
    }
    if (sum[3] < 12) return TOAST;
    return (Math.round(sum[0] / sum[3]) << 16) | (Math.round(sum[1] / sum[3]) << 8) | Math.round(sum[2] / sum[3]);
  } catch {
    return TOAST;
  }
}

/** 段ごとの火の高さ・鍋の揺れ・煙・中身の色 */
const FIRE = { held: 0.42, boil: 0.72, 1: 0.95, 2: 1.3, 3: 1.75 } as const;
const SHAKE = { held: 0, boil: 0.35, 1: 0.7, 2: 1.5, 3: 2.7 } as const;
const BROWN = { held: 0xffffff, boil: 0xffffff, 1: 0xffffff, 2: 0xd9a877, 3: 0x7d5236 } as const;

/** 描いておく炎の高さと、炎の舌（横の位置・幅・ゆらぎのずれ） */
const TALL = 15;
const TONGUES = [[-9, 8, 0], [0, 10, 2.1], [9, 8, 4.2], [-4, 6, 1.2], [5, 6, 3.1]] as const;

const put = (s: Sprite, t: Texture | null, h: number) => {
  if (!t) return;
  s.texture = t;
  s.scale.set(h / t.height);
};
const back = (p: number) => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;

export function makeRange4(stage: Stage4, no: number) {
  const at = stoveAt(no);
  const z = at.y + 0.1;
  const box = new Container();
  box.position.set(at.x, at.y - SHELF);
  const glow = lamp4(stage, { x: at.x, y: at.y + 5 }, { r: 50, color: 0xff9a3d });
  /* 炎は1度だけ描き、毎コマは伸び縮みと傾きだけ変える（毎コマ描き直すと、台が6つ煮えたとき軽い端末で重い） */
  const fire = new Container();
  fire.visible = false;
  const tongues = TONGUES.map(([x, w]) => {
    const g = new Graphics();
    g.blendMode = "add";
    g.moveTo(-w / 2, 0).quadraticCurveTo(-w * 0.62, -0.45 * TALL, 0, -TALL).quadraticCurveTo(w * 0.62, -0.45 * TALL, w / 2, 0).fill({ color: 0xff7a1f, alpha: 0.72 });
    g.moveTo(-w * 0.28, 0).quadraticCurveTo(-w * 0.34, -0.25 * TALL, 0, -0.58 * TALL).quadraticCurveTo(w * 0.34, -0.25 * TALL, w * 0.28, 0).fill({ color: 0xffd860, alpha: 0.8 });
    g.position.set(x, 2);
    fire.addChild(g);
    return g;
  });
  const pan = new Container();
  const iron = new Sprite(Texture.EMPTY);
  iron.anchor.set(0.63, 0.62);
  const foods: Sprite[] = [];
  /* 煮えてくると、鍋の底に、できあがりの色がにじんで広がる */
  const sauce = new Graphics().ellipse(0, 0, 11.5, 4).fill(0xffffff).ellipse(-3, -0.8, 4.2, 1.1).fill({ color: 0xffffff, alpha: 0.6 });
  sauce.position.set(3.5, -3.4);
  sauce.alpha = 0;
  const sizes = new Map<Sprite, number>();
  let tone = TOAST;
  /** 火の通りぐあい（過ぎた長さと、合図に応えた回数の、進んでいるほう） */
  let doneness = 0;
  let turns = 0;
  pan.addChild(iron, sauce);
  const dish = new Sprite(Texture.EMPTY);
  dish.anchor.set(0.5, 0.86);
  box.addChild(fire, pan, dish);
  const drop = stage.put(box, "things", z);
  void stage.tex(PAN, 24).then((t) => !gone && put(iron, t, 24));

  let gone = false;
  let look: Look4 = { kind: "empty", heat: 0, held: false };
  let smoke: ReturnType<typeof smoke4> | null = null;
  let level = -1;
  let power = 0;
  let art = "";
  let came = 0;
  let hop = -1;
  let calmed = 0;
  let away = 0;
  let inPan = false;
  let t = 0;

  const smokeTo = (n: number, size: number) => {
    if (n < 0) {
      smoke?.off();
      smoke = null;
      level = -1;
      return;
    }
    if (!smoke) smoke = smoke4(stage, { x: at.x, y: at.y - SHELF - 12 }, { step: n as 0 | 1 | 2 | 3, z: z + 0.05, size });
    else if (n !== level) smoke.step(n as 0 | 1 | 2 | 3);
    level = n;
  };
  const showDish = (url: string, h: number) => {
    if (art === url) return;
    art = url;
    came = 0;
    dish.texture = Texture.EMPTY;
    void stage.tex(url, h).then((x) => !gone && art === url && put(dish, x, h));
  };

  const stop = stage.tick((dt, _now, lite, calm) => {
    t += dt;
    came += dt;
    calmed = Math.max(0, calmed - dt);
    away = Math.max(0, away - dt);
    if (hop >= 0) hop = hop > 0.4 ? -1 : hop + dt;
    const cook = look.kind === "cook";
    const k = look.heat || (look.held ? "held" : "boil");
    /* 火: 押した瞬間に落ち着く */
    const want = cook && inPan ? (calmed ? 0.5 : FIRE[k]) : 0;
    power += (want - power) * Math.min(1, dt * 7);
    glow.power(look.kind === "burnt" ? 0.12 : Math.min(1, power * 0.62));
    fire.visible = power > 0.04;
    if (fire.visible) {
      const f = calm ? 1.3 : t;
      tongues.forEach((g, n) => {
        const w = TONGUES[n][2];
        const h = power * (15 + 4 * Math.sin(f * 9 + w) + 2.5 * Math.sin(f * 17 + w * 2));
        g.scale.y = h / TALL;
        g.skew.x = (Math.sin(f * 6 + w) * 2.4) / Math.max(6, h);
        g.tint = look.heat === 3 ? 0xff8f7a : 0xffffff;
      });
    }
    /* 鍋と、中で跳ねる材料 */
    pan.visible = cook && !away;
    if (pan.visible) {
      const sh = calm || calmed ? 0 : SHAKE[k];
      pan.position.set(Math.sin(t * 43) * sh * 0.6, -1 - Math.abs(Math.sin(t * 31)) * sh * 0.7);
      pan.rotation = Math.sin(t * 37) * sh * 0.022;
      /* 生のままではなく、過ぎた長さと、合図に応えた数だけ、できあがりの色と形へ近づく（皿になる直前まで、生の人参とチーズだった） */
      const goal = Math.min(1, Math.max(look.done ?? 0, turns * 0.24));
      doneness += (goal - doneness) * (calm ? 1 : Math.min(1, dt * 3.2));
      const cooked = Math.min(1, doneness * 1.18);
      sauce.visible = inPan;
      sauce.tint = look.heat === 3 ? mixTint(tone, 0x4a2c1a, 0.55) : tone;
      sauce.alpha = Math.min(0.96, Math.max(0, (cooked - 0.12) * 1.25));
      sauce.scale.set(0.55 + 0.45 * cooked, 0.7 + 0.45 * cooked);
      foods.forEach((s, i) => {
        s.visible = inPan;
        const up = calm ? 0 : Math.max(0, Math.sin(t * (look.held ? 3 : 8.5) + i * 2.1)) * (look.held ? 0.6 : 2.4 + sh * 1.4);
        /* 煮えるほど、しんなりと小さく、まん中へ寄って、汁に沈む */
        const soft = 1 - 0.3 * cooked;
        s.scale.set((sizes.get(s) ?? s.scale.x) * soft, (sizes.get(s) ?? s.scale.y) * soft * (1 - 0.18 * cooked));
        s.position.set(3.5 + (i - (foods.length - 1) / 2) * 4.8 * (1 - 0.2 * cooked), -4.5 - up * (1 - 0.4 * cooked) - (i % 2) * 1.5 * (1 - cooked) + cooked * 0.7);
        s.tint = mixTint(mixTint(0xffffff, mixTint(tone, 0xffffff, 0.25), cooked), BROWN[k], look.heat > 1 ? 0.75 : 0);
      });
    }
    /* 皿 */
    const plate = look.kind === "ready" || look.kind === "burnt";
    dish.visible = plate && dish.texture !== Texture.EMPTY;
    if (dish.visible) {
      const p = calm ? 1 : Math.min(1, came / 0.32);
      const s = (dish.texture.height ? (look.kind === "burnt" ? 23 : 25) / dish.texture.height : 1) * (0.4 + 0.6 * back(p));
      const q = hop >= 0 && !calm ? Math.sin(Math.min(1, hop / 0.4) * Math.PI) : 0;
      dish.scale.set(s * (1 - q * 0.08), s * (1 + q * 0.1));
      dish.y = 2 - q * 9;
    }
    /* 煙と湯気（遠い端末は粒が少ない。色は同じに替わる） */
    if (cook && inPan) smokeTo(calmed ? 0 : look.heat, lite ? 1.25 : look.held ? 0.6 : 0.8 + look.heat * 0.18);
    else if (look.kind === "ready") smokeTo(0, 0.7);
    else if (look.kind === "burnt") smokeTo(came < 6 ? 3 : 2, came < 6 ? 1.3 : 0.8);
    else smokeTo(-1, 1);
  });

  const off = () => {
    if (gone) return;
    gone = true;
    stop();
    smokeTo(-1, 1);
    glow.off();
    drop();
  };
  return {
    /** いまの段にする。`dishArt` は、できた皿の絵 */
    set(l: Look4, dishArt: string | null) {
      if (l.kind !== look.kind && smoke) smokeTo(-1, 1);
      if (l.kind === "ready" && dishArt) showDish(dishArt, 25);
      if (l.kind === "burnt") showDish(CHAR, 23);
      if (l.kind === "empty") {
        art = "";
        inPan = false;
      }
      if (l.kind !== "cook") doneness = turns = 0;
      look = l;
    },
    /** 鍋の中の材料の絵を入れ替える。`dishArt` は、できあがりの色を取る絵 */
    foods(urls: readonly string[], dishArt: string | null = null) {
      for (const s of foods.splice(0)) s.destroy();
      sizes.clear();
      doneness = turns = 0;
      tone = TOAST;
      if (dishArt) void stage.tex(dishArt, 25).then((x) => !gone && (tone = dishTone(x)));
      urls.slice(0, 4).forEach((u) => {
        const s = new Sprite(Texture.EMPTY);
        s.anchor.set(0.5);
        s.visible = false;
        foods.push(s);
        pan.addChild(s);
        void stage.tex(u, 11).then((x) => {
          if (gone || s.destroyed || !x) return;
          put(s, x, 11);
          sizes.set(s, s.scale.x);
        });
      });
    },
    /** 材料が入った（ここから火が大きくなる） */
    land() {
      inPan = true;
    },
    /** 主人公が鍋を持ち上げているあいだ、台の鍋を消す（秒） */
    lend(s: number) {
      away = s;
    },
    /** 押せた: 火が落ち着き、金の粒が弾ける */
    hit() {
      calmed = 1.1;
      turns++;
      burst4(stage, { x: at.x, y: at.y - SHELF - 14 }, { n: stage.lite() ? 8 : 16, color: 0xffd34d, r: 46 });
    },
    /** 皿が跳ねる（取りに来た） */
    hop() {
      hop = 0;
    },
    off,
  };
}
export type Range4 = ReturnType<typeof makeRange4>;

/**
 * 絵が弧を描いて飛ぶ（皿が手に渡る・材料が渡される）。動きを減らす設定では、着く先にふわっと出る
 * @param o `h` 島での大きさ・`s` 秒・`up` 弧の高さ・`wait` 遅れて出る秒・`meet` 着いた所に1コマだけ残す（手の物に替わる継ぎ目で、皿が1コマ消える）
 * @return 着いたら解ける
 */
export function flyArt4(stage: Stage4, url: string, a: P4, b: () => P4, o: { h?: number; s?: number; up?: number; wait?: number; meet?: boolean } = {}): Promise<void> {
  const { h = 26, s: T = 0.42, up = 54, wait = 0, meet = false } = o;
  return new Promise((ok) => {
    const s = new Sprite(Texture.EMPTY);
    s.anchor.set(0.5);
    s.visible = false;
    let t = -wait;
    let over = false;
    let came = false;
    const drop = stage.put(s, "over");
    void stage.tex(url, h).then((x) => !over && put(s, x, h));
    const stop = stage.tick((dt, _n, _l, calm) => {
      t += dt;
      if (t < 0) return;
      if (came) return end();
      const p = Math.min(1, t / T);
      const e = calm ? 1 : p * (2 - p);
      const to = b();
      s.visible = s.texture !== Texture.EMPTY;
      s.alpha = calm ? p : 1;
      s.position.set(a.x + (to.x - a.x) * e, a.y + (to.y - a.y) * e - (calm ? 0 : Math.sin(p * Math.PI) * up));
      s.rotation = calm ? 0 : Math.sin(p * Math.PI) * 0.25 * Math.sign(to.x - a.x || 1);
      if (p < 1) return;
      if (!meet) return end();
      came = true;
      ok();
    });
    function end() {
      if (over) return;
      over = true;
      free();
      stop();
      drop();
      ok();
    }
    const free = stage.onGone(end);
  });
}

/** 炭が崩れる（黒い粒が、手元から下へこぼれる。上へは跳ねさせない: 跳ねると、見つめている顔に掛かる） */
export function crumble4(stage: Stage4, at: P4): void {
  const g = new Container();
  g.position.set(at.x, at.y);
  const n = stage.lite() ? 6 : 14;
  const bits = Array.from({ length: n }, (_, i) => {
    const b = new Graphics();
    const r = 1.6 + (i % 4) * 0.9;
    b.poly([-r, -r * 0.6, r * 0.3, -r, r, r * 0.2, -r * 0.2, r]).fill(i % 5 === 0 ? 0xff6a2a : 0x2a2428);
    b.position.set(((i % 7) - 3) * 3, (i % 3) * -2.5);
    g.addChild(b);
    return { b, vx: (((i * 37) % 11) - 5) * 4, vy: ((i * 53) % 9) * 5 - 14, r: ((i * 29) % 7) - 3 };
  });
  const drop = stage.put(g, "over");
  let t = 0;
  const stop = stage.tick((dt, _n, _l, calm) => {
    t += dt;
    for (const p of bits) {
      if (!calm) {
        p.vy += 260 * dt;
        p.b.x += p.vx * dt;
        p.b.y += p.vy * dt;
        p.b.rotation += p.r * dt;
      }
    }
    g.alpha = Math.max(0, 1 - Math.max(0, t - 0.45) / 0.35);
    if (t > 0.8) end();
  });
  let over = false;
  function end() {
    if (over) return;
    over = true;
    free();
    stop();
    drop();
  }
  const free = stage.onGone(end);
}

/** 選んだ料理の材料を、主人公が手元に出す（頭の上に並ぶ） */
export function holdUp4(stage: Stage4, url: string, no: number, i: number, n: number): () => void {
  const s = new Sprite(Texture.EMPTY);
  s.anchor.set(0.5);
  s.visible = false;
  const drop = stage.put(s, "over");
  let over = false;
  let k = 1;
  void stage.tex(url, 17).then((x) => {
    if (!x || over) return;
    put(s, x, 17);
    k = s.scale.x;
  });
  const side = Math.sign(stoveAt(no).x - standAt(no).x);
  let t = -i * 0.05;
  const stop = stage.tick((dt, _n, _l, calm) => {
    const m = stage.me();
    if (!m.walking) t += dt;
    s.visible = t > 0 && !m.walking && s.texture !== Texture.EMPTY;
    const p = calm ? 1 : Math.min(1, Math.max(0, t) / 0.24);
    s.scale.set(k * (0.5 + 0.5 * back(p)));
    s.position.set(m.x + side * 4 + (i - (n - 1) / 2) * 16, m.y - 72 - (calm ? 0 : Math.sin(t * 3 + i) * 1.4));
  });
  return () => {
    over = true;
    stop();
    drop();
  };
}

/** 台が増えた: 掛かっていた布が、ふわっと舞い上がって外れる */
export function unveil4(stage: Stage4, no: number): void {
  const at = stoveAt(no);
  const s = stage.sprite(COVER, { x: at.x, y: at.y, h: 76, z: at.y + 0.2 });
  let t = 0;
  let over = false;
  let k = 0;
  const stop = stage.tick((dt, _n, _l, calm) => {
    if (s.destroyed) return end();
    if (!s.visible) return;
    k ||= s.scale.x;
    t += dt;
    const p = Math.max(0, t - 0.35) / 0.75;
    if (p >= 1) return end();
    const q = t < 0.35 ? Math.sin((t / 0.35) * Math.PI) * 0.1 : 0;
    s.scale.set(k * (1 + q), k * (1 - q));
    s.alpha = 1 - Math.max(0, p - 0.45) / 0.55;
    if (!calm) {
      s.position.set(at.x + Math.sin(p * 5) * 12, at.y - 92 * (1 - (1 - p) ** 2));
      s.rotation = Math.sin(p * 4) * 0.35;
    }
  });
  function end() {
    if (over) return;
    over = true;
    free();
    stop();
    if (!s.destroyed) s.visible = false;
  }
  const free = stage.onGone(end);
  burst4(stage, { x: at.x, y: at.y - 40 }, { n: stage.lite() ? 6 : 14, color: 0xffe08a, r: 54 });
}
