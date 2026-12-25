/**
 * **店1軒の見え方。**（VU-103 の「閉まった店・仕込み中の店・開いた店」）
 *
 * 開いた店は、灯りだけで分けない（島の家の窓は、いつも琥珀に光っている）。下りた日よけ・動く湯気・雪に伸びる光・
 * またたく飾り・見つけた瞬間のふくらみで分ける。珍しい料理ほど、足すものが増える（字では言わない）
 */

import { Container, Graphics, Texture } from "pixi.js";
import { burst4, lamp4, smoke4, twinkle4, type Fx4 } from "../fx";
import type { P4, Stage4 } from "../stage";
import type { XY } from "../../../islands/types";
import { DISH4, look4, type Look4, type Shape4 } from "./table";

const ease = (v: number) => 1 - (1 - v) ** 3;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** 窓に浮かぶ料理の影（形だけ。色と字は無い） */
export function shape4(g: Graphics, k: Shape4, w: number, color: number): void {
  const u = w / 20;
  const plate = () => g.ellipse(0, 6 * u, 10 * u, 2 * u).fill(color);
  if (k === "pie") {
    plate();
    g.moveTo(-8.5 * u, 5 * u).quadraticCurveTo(-8 * u, -4 * u, 0, -4.6 * u).quadraticCurveTo(8 * u, -4 * u, 8.5 * u, 5 * u).fill(color);
    for (const x of [-4, 0, 4]) g.circle(x * u, -4 * u, 1.5 * u).fill(color);
  } else if (k === "wrap") {
    g.poly([-5 * u, -3 * u, 5 * u, -3 * u, 1.6 * u, 9 * u, -1.6 * u, 9 * u]).fill(color);
    for (const [x, y, r] of [[-3.4, -4, 2.8], [0, -5.4, 3.2], [3.6, -4, 2.7]]) g.circle(x * u, y * u, r * u).fill(color);
    g.roundRect(3.2 * u, -11 * u, 1.6 * u, 8 * u, 0.6 * u).fill(color);
  } else if (k === "bowl") {
    g.moveTo(-9 * u, -2 * u).quadraticCurveTo(-7.5 * u, 7 * u, 0, 7.4 * u).quadraticCurveTo(7.5 * u, 7 * u, 9 * u, -2 * u).fill(color);
    g.ellipse(0, -2 * u, 9 * u, 2.4 * u).fill(color);
    g.poly([5 * u, -2 * u, 9.5 * u, -10 * u, 11 * u, -9.4 * u, 7 * u, -1 * u]).fill(color);
  } else if (k === "sticks") {
    plate();
    for (let i = 0; i < 4; i++) g.roundRect((-7.6 + i * 3.9) * u, -5 * u, 3 * u, 10.6 * u, 1.5 * u).fill(color);
  } else if (k === "bread") {
    plate();
    g.moveTo(-8 * u, 5 * u).quadraticCurveTo(-9.5 * u, -5 * u, 0, -5.4 * u).quadraticCurveTo(9.5 * u, -5 * u, 8 * u, 5 * u).fill(color);
  } else if (k === "sweets") {
    plate();
    for (const [x, y, r] of [[-4, 1.4, 4.4], [4.2, 1.4, 4.4], [0, -4, 3.8]]) g.circle(x * u, y * u, r * u).fill(color);
  } else {
    plate();
    for (const [x, y] of [[-5, 2], [5, 2], [0, -2.6]]) g.roundRect((x - 4.6) * u, (y - 2.6) * u, 9.2 * u, 5.4 * u, 2.7 * u).fill(color);
  }
}

/** 絵を1枚、足元の割合で置く（読めたら出る） */
const art = (stage: Stage4, url: string, foot: XY, l: Look4, z: number) => stage.sprite(url, { x: foot[0], y: foot[1], h: l.h, anchor: l.anchor, z });

export type Shop4View = {
  /** 見つけた瞬間（0.6秒。1度だけ） */
  find: () => void;
  /** 扉の前に立った（0〜1。窓の影と、足もとの光） */
  near: (v: number) => void;
  /** 灯りを落として閉める・点ける */
  lit: (on: boolean) => void;
  off: () => void;
};

/**
 * 開いた店。
 * @param o `at` 口が返した字・`rank` 珍しさ・`dark` 暗いまま置いて、あとで `lit(true)`（買った料理が開く場面）
 */
export function openShop4(stage: Stage4, o: { at: string; foot: XY; stand: XY; dish: string; rank: 0 | 1 | 2; dark?: boolean }): Shop4View {
  const l = look4(o.at, o.rank === 2);
  const [fx, fy] = o.foot;
  const d = DISH4[o.dish] ?? { shape: "bowl" as Shape4, color: 0xffb35c, call: "" };
  const cart = !l.w || o.at.startsWith("cart:");
  /* 絵: 小さな店・屋台は開いた姿を重ねる。もとからある建物は、閉まった1階を外す（同じ絵が下に在る） */
  const body = l.open ? art(stage, l.open, o.foot, l, fy + 0.2) : null;
  const lid = l.shut ? art(stage, l.shut, o.foot, l, fy + 0.2) : null;
  let lit = o.dark ? 0 : 1;
  let v = o.dark ? 0 : 1;
  const w = l.win;
  const warm = lamp4(stage, { x: o.stand[0], y: o.stand[1] - 8 }, { r: cart ? 78 : Math.min(150, l.w * 1.06), color: 0xffb648 });
  const glow = lamp4(stage, { x: fx + w.x, y: fy + 4 }, { r: 30, windows: [{ x: fx + w.x - w.w / 2, y: fy + w.y - w.h / 2, w: w.w, h: w.h }], color: 0xffc45a, z: fy + 0.3 });
  /* 戸口から雪の上へ伸びる光 */
  const beam = new Graphics();
  const bx = fx + l.door.x;
  /* 1枚で塗ると、光が紙を貼ったように見える。長さと幅の違う面を重ねて、先と横をぼかす */
  if (!cart)
    for (let i = 0; i < 7; i++) {
      const k = 1 - i / 8;
      beam.poly([bx - 6 - 7 * k, fy - 1, bx + 6 + 7 * k, fy - 1, bx + 8 + 26 * k, fy + 20 + 42 * k, bx - 8 - 26 * k, fy + 20 + 42 * k]).fill({ color: 0xffdc8c, alpha: 0.13 });
    }
  stage.put(beam, "under");
  const steams: Fx4[] = [];
  const steamOn = () => {
    if (steams.length) return;
    steams.push(smoke4(stage, { x: fx + l.steam.x, y: fy + l.steam.y }, { size: o.rank === 2 ? 1.15 : 0.95, z: fy + 0.5 }));
  };
  const steamOff = () => steams.splice(0).forEach((x) => x.off());
  /* 窓に浮かぶ料理の影（近づくと濃くなる） */
  const shadow = new Graphics();
  shape4(shadow, d.shape, Math.min(w.w * 0.62, w.h * 1.15), 0x5a2f14);
  shadow.position.set(fx + w.x, fy + w.y);
  shadow.alpha = 0;
  if (!cart) stage.put(shadow, "things", fy + 0.4);
  /* 珍しい店の飾り: やや珍しい = 色のまたたき、珍しい = 上に星がめぐる */
  const rare: Fx4[] = [];
  const rareOn = () => {
    if (rare.length || !o.rank) return;
    rare.push(twinkle4(stage, { x: fx, y: fy - 6 }, { w: (cart ? 90 : l.w) * 1.05, h: Math.min(l.h, 120), n: o.rank === 2 ? 8 : 4, color: o.rank === 2 ? 0x9fe8ff : 0xffe27a }));
  };
  /* 見つけた瞬間: 灯りの輪が、雪の上へ広がる */
  const ring = new Graphics();
  ring.position.set(o.stand[0], o.stand[1] - 10);
  ring.visible = false;
  stage.put(ring, "under");
  let found = -1;
  let close = 0;
  const stop = stage.tick((dt, now, _lite, calm) => {
    v = calm ? lit : v + (lit - v) * (1 - Math.exp(-dt * 6));
    if (found >= 0) {
      found += dt;
      const q = clamp(found / 0.75);
      ring.visible = q < 1;
      if (ring.visible) {
        const r = (calm ? 0.7 : ease(q)) * (cart ? 120 : l.w * 1.05);
        ring.clear().ellipse(0, 0, r, r * 0.44).fill({ color: 0xffd36b, alpha: 0.5 * (1 - q) }).stroke({ color: 0xfff1c4, width: 5 * (1 - q) + 1, alpha: 0.95 * (1 - q) });
      }
    }
    /* ふくらんで（0.2秒）戻る */
    const pop = found >= 0 && !calm ? Math.sin(clamp(found / 0.6) * Math.PI) : 0;
    if (body) {
      body.alpha = v;
      const k = body.texture === Texture.EMPTY ? 0 : l.h / body.texture.height;
      if (k) body.scale.set(k * (1 + 0.045 * pop), k * (1 + 0.075 * pop));
    }
    if (lid) lid.alpha = 1 - v;
    warm.power(v * (0.62 + 0.38 * Math.max(pop, close)));
    glow.power(v * (0.3 + 0.7 * pop));
    beam.alpha = v * (0.45 + 0.55 * Math.max(pop, close)) * (calm ? 1 : 0.95 + 0.05 * Math.sin(now * 0.005));
    beam.scale.set(1, 1);
    shadow.alpha = v * close * 0.72;
    if (!calm) shadow.rotation = Math.sin(now * 0.0022) * 0.05;
  });
  if (!o.dark) {
    steamOn();
    rareOn();
  }
  return {
    find() {
      if (found >= 0) return;
      found = 0;
      burst4(stage, { x: fx, y: fy - Math.min(l.h, 110) * 0.62 }, { n: o.rank === 2 ? 16 : 9, r: o.rank === 2 ? 84 : 62, color: o.rank === 2 ? 0x9fe8ff : 0xffd34d });
      puffs4(stage, { x: fx + l.steam.x, y: fy + l.steam.y }, fy + 0.6);
    },
    near: (n) => (close = clamp(n)),
    lit(on) {
      lit = on ? 1 : 0;
      if (on) {
        steamOn();
        rareOn();
      } else {
        steamOff();
        rare.splice(0).forEach((x) => x.off());
      }
    },
    off() {
      stop();
      steamOff();
      rare.splice(0).forEach((x) => x.off());
      warm.off();
      glow.off();
      for (const x of [body, lid, beam, shadow, ring]) if (x && !x.destroyed) x.destroy();
    },
  };
}

/** 店と席の場面が足したものの札（部屋に重なるものを透かすときに、外す） */
export const OWN4 = "ge-own";

/** ひとかたまりの湯気が、ぽわっと上がる */
export function puffs4(stage: Stage4, at: P4, z: number, k = 1): void {
  if (stage.calm()) return;
  const box = new Container();
  box.label = OWN4;
  box.position.set(at.x, at.y);
  const drop = stage.put(box, "things", z);
  const list = Array.from({ length: stage.lite() ? 3 : 6 }, (_, i) => {
    const g = new Graphics().circle(0, 0, 9 + (i % 3) * 3).fill({ color: 0xffffff, alpha: 0.75 });
    /* 動きはじめる前の1コマだけ、もとの大きさで出ていた */
    g.visible = false;
    box.addChild(g);
    return { g, x: (i - 2.5) * 9, d: i * 0.05 };
  });
  let t = 0;
  const stop = stage.tick((dt) => {
    t += dt;
    if (t > 1.1) {
      stop();
      drop();
      return;
    }
    for (const p of list) {
      const q = clamp((t - p.d) / 0.85);
      p.g.visible = q > 0;
      p.g.position.set(p.x * ease(q) * k, -46 * ease(q) * k);
      p.g.scale.set((0.35 + 0.95 * ease(q)) * k);
      p.g.alpha = (1 - q * q) * Math.min(1, 0.15 + q * 3);
    }
  });
}

/**
 * 開いていない店（もとからある建物は、閉まった1階を重ねる）。持っている料理の店は、仕込み中の小さな灯りが1つ
 * @return `peek` は、暗い窓に料理の影が1秒浮かぶ
 */
export function shutShop4(stage: Stage4, o: { at: string; foot: XY; dish: string; prep: boolean }): { peek: () => void; off: () => void } {
  const l = look4(o.at, false);
  const [fx, fy] = o.foot;
  const lid = l.shut ? art(stage, l.shut, o.foot, l, fy + 0.2) : null;
  const w = l.win;
  /* 四角く塗ると、窓に紙を貼ったように見える。奥で1つ点いている、丸いぼんやりした灯りにする（地面は照らさない） */
  const lamp = o.prep ? new Graphics() : null;
  if (lamp) {
    const r = Math.min(w.h, w.w) * 0.52;
    for (let i = 5; i > 0; i--) lamp.circle(0, 0, (r * i) / 5).fill({ color: 0xffb648, alpha: 0.13 });
    lamp.circle(0, 0, r * 0.13).fill({ color: 0xfff0c0, alpha: 0.95 });
    lamp.position.set(fx + w.x + w.w * 0.2, fy + w.y - w.h * 0.04);
    stage.put(lamp, "things", fy + 0.3);
  }
  const g = new Container();
  g.position.set(fx + w.x, fy + w.y);
  g.alpha = 0;
  const pane = new Graphics().roundRect(-w.w / 2, -w.h / 2, w.w, w.h, 3).fill({ color: 0xffd58a, alpha: 0.5 });
  const s = new Graphics();
  shape4(s, (DISH4[o.dish] ?? { shape: "bowl" as Shape4 }).shape, Math.min(w.w * 0.66, w.h * 1.2), 0x3a2414);
  g.addChild(pane, s);
  stage.put(g, "things", fy + 0.4);
  let t = -1;
  let puffed = false;
  const stop = stage.tick((dt, now, _l, calm) => {
    if (lamp && !calm) lamp.alpha = 0.86 + 0.14 * Math.sin(now * 0.0031 + fx);
    if (t < 0) return;
    t += dt;
    g.alpha = clamp(t / 0.3) * clamp((1.7 - t) / 0.4);
    if (!calm) s.position.set(Math.sin(now * 0.002) * 1.2, 0);
    if (o.prep && t > 0.4 && !puffed) {
      puffed = true;
      puffs4(stage, { x: fx + w.x, y: fy + w.y - w.h * 0.3 }, fy + 0.6, 0.6);
    }
    if (t > 1.8) t = -1;
  });
  return {
    peek() {
      t = 0;
      puffed = false;
    },
    off() {
      stop();
      for (const x of [lid, g, lamp]) if (x && !x.destroyed) x.destroy({ children: true } as never);
    },
  };
}

/** 主人公の頭の上に、ひとつ跳ねる印（歩いたままでも出る） */
export function mark4(stage: Stage4, kind: "find" | "smell" | "good" | "miss", up = 74): () => void {
  const g = new Graphics();
  const INK = 0x4a2f1b;
  if (kind === "find") {
    for (const [c, k] of [[INK, 5.5], [0xffd34d, 0]] as const) {
      g.poly([-3.6, -20, 3.6, -20, 2, -4, -2, -4]).fill(c).stroke({ color: c, width: 2 + k, join: "round" });
      g.circle(0, 3, 2.4).fill(c).stroke({ color: c, width: 1.5 + k });
    }
  } else if (kind === "miss") {
    for (const [c, k] of [[INK, 8], [0xbfd4e8, 3.6]] as const) {
      g.moveTo(-5.5, -13).quadraticCurveTo(-5, -20, 1, -20).quadraticCurveTo(7, -19, 5.5, -13).quadraticCurveTo(4, -9.5, 0.5, -6.5).stroke({ color: c, width: k, cap: "round", join: "round" });
      g.circle(0.4, 1, k * 0.34 + 1).fill(c);
    }
  } else if (kind === "good") {
    for (const [c, k] of [[INK, 6], [0xffd34d, 2.6]] as const) {
      g.moveTo(-6, 0).lineTo(-6, -17).lineTo(8, -20).lineTo(8, -4).stroke({ color: c, width: k, cap: "round", join: "round" });
      g.ellipse(-9, 0, 4, 3).fill(c).stroke({ color: c, width: k * 0.5 });
      g.ellipse(5, -4, 4, 3).fill(c).stroke({ color: c, width: k * 0.5 });
    }
  } else
    for (const [c, k] of [[0xffffff, 6.5], [0xe58a2f, 3]] as const)
      for (const x of [-7, 1, 9]) g.moveTo(x, 2).quadraticCurveTo(x - 6, -4, x, -9).quadraticCurveTo(x + 6, -14, x, -19).stroke({ color: c, width: k, cap: "round" });
  const drop = stage.put(g, "over");
  let t = 0;
  let over = false;
  const off = () => {
    if (over) return;
    over = true;
    stop();
    drop();
  };
  const T = kind === "find" ? 0.95 : 1.15;
  const stop = stage.tick((dt, _n, _l, calm) => {
    t += dt;
    if (t >= T) return off();
    const m = stage.me();
    const q = clamp(t / 0.2);
    const k = calm ? 1 : q < 1 ? ease(q) * 1.3 : 1.3 - 0.3 * clamp((t - 0.2) / 0.12);
    g.position.set(m.x, m.y - up - (calm ? 0 : 7 * Math.abs(Math.sin(clamp(t / 0.55) * Math.PI))));
    g.scale.set(k);
    g.alpha = clamp((T - t) / 0.2);
  });
  return off;
}
