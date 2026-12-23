/**
 * **席。** 店の壁が透けて、奥の部屋が見える（別の画面を作らない。店の絵の1階の上に、部屋を1枚開く）。
 * 屋台は外の席なので、机と椅子だけを置く。皿・湯気・ひと口も、ここが描く
 */

import { CanvasSource, Container, Graphics, Sprite, Texture } from "pixi.js";
import type { P4, Stage4 } from "../stage";
import type { XY } from "../../../islands/types";
import { OWN4 } from "./shop";
import { ROOM4, SEAT4 } from "./table";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const hex = (n: number, k = 1) => {
  const c = [16, 8, 0].map((s) => Math.round(Math.min(255, ((n >> s) & 255) * k)));
  return `rgb(${c.join(",")})`;
};
const INK = "#5a3416";

/** 部屋の広さ（島の単位）と、描く細かさ */
const RW = SEAT4.w;
const RH = SEAT4.h;
const PX = 5;

/** 部屋を1枚描く（店ごとの壁・腰板・床の色） */
function paint(c: { wall: number; trim: number; floor: number }): Texture {
  const cv = document.createElement("canvas");
  cv.width = RW * PX;
  cv.height = RH * PX;
  const g = cv.getContext("2d")!;
  g.scale(PX, PX);
  const box = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  const ink = (w = 1) => {
    g.lineWidth = w;
    g.strokeStyle = INK;
    g.stroke();
  };
  const FL = RH - 40;
  box(1.5, 1.5, RW - 3, RH - 3, 9);
  g.save();
  g.clip();
  /* 壁 */
  let f = g.createLinearGradient(0, 0, 0, FL);
  f.addColorStop(0, hex(c.wall, 0.86));
  f.addColorStop(0.5, hex(c.wall, 1.03));
  f.addColorStop(1, hex(c.wall, 0.94));
  g.fillStyle = f;
  g.fillRect(0, 0, RW, FL);
  /* 腰板 */
  const WY = FL - 25;
  f = g.createLinearGradient(0, WY, 0, FL);
  f.addColorStop(0, hex(c.trim, 1.12));
  f.addColorStop(1, hex(c.trim, 0.78));
  g.fillStyle = f;
  g.fillRect(0, WY, RW, 25);
  for (let x = 6; x < RW; x += 17) {
    box(x, WY + 6, 13, 15, 2);
    g.fillStyle = hex(c.trim, 0.9);
    g.fill();
    g.lineWidth = 0.8;
    g.strokeStyle = hex(c.trim, 1.3);
    g.stroke();
  }
  g.fillStyle = "#a9713c";
  g.fillRect(0, WY - 3.4, RW, 4.4);
  g.fillStyle = "#d79f5e";
  g.fillRect(0, WY - 3.4, RW, 1.4);
  /* 床板（手前へ広がる） */
  f = g.createLinearGradient(0, FL, 0, RH);
  f.addColorStop(0, hex(c.floor, 0.78));
  f.addColorStop(1, hex(c.floor, 1.16));
  g.fillStyle = f;
  g.fillRect(0, FL, RW, RH - FL);
  g.lineWidth = 0.8;
  g.strokeStyle = hex(c.floor, 0.62);
  for (let i = -8; i <= 8; i++) {
    g.beginPath();
    g.moveTo(RW / 2 + i * 11, FL);
    g.lineTo(RW / 2 + i * 19, RH);
    g.stroke();
  }
  f = g.createLinearGradient(0, FL, 0, FL + 7);
  f.addColorStop(0, "rgba(60,30,10,.42)");
  f.addColorStop(1, "rgba(60,30,10,0)");
  g.fillStyle = f;
  g.fillRect(0, FL, RW, 7);
  /* 窓（外は昼の雪） */
  const wx = 13;
  const wy = 17;
  box(wx, wy, 33, 27, 3);
  f = g.createLinearGradient(0, wy, 0, wy + 27);
  f.addColorStop(0, "#8fd0f2");
  f.addColorStop(1, "#e4f4fb");
  g.fillStyle = f;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = "#fdfeff";
  g.beginPath();
  g.ellipse(wx + 9, wy + 29, 17, 9, 0, 0, 7);
  g.ellipse(wx + 28, wy + 28, 14, 8, 0, 0, 7);
  g.fill();
  g.fillStyle = "#4f8f6c";
  for (const [x, h] of [[8, 13], [26, 10]] as const) {
    g.beginPath();
    g.moveTo(wx + x, wy + 21 - h);
    g.lineTo(wx + x + 5, wy + 22);
    g.lineTo(wx + x - 5, wy + 22);
    g.fill();
  }
  g.restore();
  box(wx, wy, 33, 27, 3);
  g.lineWidth = 3.4;
  g.strokeStyle = "#8a5528";
  g.stroke();
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(wx + 16.5, wy);
  g.lineTo(wx + 16.5, wy + 27);
  g.moveTo(wx, wy + 13);
  g.lineTo(wx + 33, wy + 13);
  g.stroke();
  box(wx - 4, wy + 26, 41, 4.5, 2);
  g.fillStyle = "#c98f50";
  g.fill();
  ink(0.8);
  /* カーテン */
  for (const s of [-1, 1]) {
    const x = wx + 16.5 + s * 16.5;
    g.beginPath();
    g.moveTo(x + s * 3, wy - 3);
    g.lineTo(x - s * 11, wy - 3);
    g.quadraticCurveTo(x - s * 6, wy + 12, x + s * 3, wy + 20);
    g.closePath();
    g.fillStyle = hex(c.trim, 1.15);
    g.fill();
    ink(0.8);
  }
  g.fillStyle = "#8a5528";
  g.fillRect(wx - 5, wy - 5.4, 43, 2.8);
  /* 棚（皿・つぼ・瓶） */
  const sx = RW - 51;
  for (const y of [25, 44]) {
    g.fillStyle = "rgba(70,36,12,.2)";
    g.fillRect(sx + 1, y + 3, 38, 3);
    box(sx, y, 40, 3.6, 1.4);
    g.fillStyle = "#b97b40";
    g.fill();
    ink(0.8);
  }
  for (const [x, col] of [[6, "#fffaf0"], [16, "#f3d9b2"], [26, "#fffaf0"]] as const) {
    g.beginPath();
    g.arc(sx + x + 1, 18.5, 6, 0, 7);
    g.fillStyle = col;
    g.fill();
    ink(0.9);
    g.beginPath();
    g.arc(sx + x + 1, 18.5, 3.4, 0, 7);
    g.lineWidth = 0.9;
    g.strokeStyle = hex(c.trim, 1.1);
    g.stroke();
  }
  for (const [x, w, h, col] of [[4, 7, 10, "#c9632f"], [14, 5, 12, "#5f8f4a"], [22, 8, 8, "#e0a64a"], [33, 5, 11, "#7a4a86"]] as const) {
    box(sx + x, 44 - h, w, h, 1.8);
    g.fillStyle = col;
    g.fill();
    g.fillStyle = "rgba(255,255,255,.35)";
    g.fillRect(sx + x + 1.2, 44 - h + 2, 1.2, h - 4);
    box(sx + x, 44 - h, w, h, 1.8);
    ink(0.9);
    g.fillStyle = "#8a5528";
    g.fillRect(sx + x + 0.8, 44 - h - 1.8, w - 1.6, 2.2);
  }
  /* 灯りの下の、丸い明るさ */
  let r = g.createRadialGradient(RW / 2, 24, 4, RW / 2, 40, 84);
  r.addColorStop(0, "rgba(255,226,140,.78)");
  r.addColorStop(0.5, "rgba(255,206,110,.26)");
  r.addColorStop(1, "rgba(90,40,10,.2)");
  g.fillStyle = r;
  g.fillRect(0, 0, RW, RH);
  /* つりランプ */
  g.beginPath();
  g.moveTo(RW / 2, 0);
  g.lineTo(RW / 2, 9);
  ink(1.4);
  g.beginPath();
  g.moveTo(RW / 2 - 4, 9);
  g.lineTo(RW / 2 + 4, 9);
  g.lineTo(RW / 2 + 12, 19);
  g.lineTo(RW / 2 - 12, 19);
  g.closePath();
  g.fillStyle = hex(c.trim, 1.2);
  g.fill();
  ink(1.1);
  g.beginPath();
  g.arc(RW / 2, 20, 4.4, 0, Math.PI);
  g.fillStyle = "#fff3bf";
  g.fill();
  ink(0.8);
  /* 梁と、豆の灯り */
  g.fillStyle = "#8a5528";
  g.fillRect(0, 0, RW, 4.5);
  for (const s of [0, 1]) {
    const a = s ? RW / 2 + 9 : 5;
    const b = s ? RW - 5 : RW / 2 - 9;
    g.beginPath();
    g.moveTo(a, 5);
    g.quadraticCurveTo((a + b) / 2, 15, b, 5);
    g.lineWidth = 2.6;
    g.strokeStyle = "#3f7a4b";
    g.stroke();
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      const x = a + (b - a) * t;
      const y = 5 + 20 * t * (1 - t);
      g.beginPath();
      g.arc(x, y + 1, 1.7, 0, 7);
      g.fillStyle = i % 2 ? "#fff0a8" : "#ff9a7a";
      g.fill();
    }
  }
  g.restore();
  /* 切り口の太い縁（壁を外した、とわかる） */
  box(2, 2, RW - 4, RH - 4, 9);
  g.lineWidth = 4;
  g.strokeStyle = "#7a4a20";
  g.stroke();
  box(3, 3, RW - 6, RH - 6, 8);
  g.lineWidth = 1.4;
  g.strokeStyle = "#d9a566";
  g.stroke();
  const t = new Texture({ source: new CanvasSource({ resource: cv, autoGenerateMipmaps: true }) });
  return t;
}

export type Room4 = {
  /** 部屋を開く・閉じる */
  open: (on: boolean) => void;
  /** 皿が運ばれてきて、机に着いたら `done` */
  serve: (done: () => void) => void;
  /** 湯気の濃さ（1 いっぱい・0 消える） */
  steam: (v: number) => void;
  /** ひと口（皿から口へ） */
  bite: () => void;
  /** 皿のふちが光る（撮る前） */
  shine: (on: boolean) => void;
  /** 皿を下げる */
  clear: () => void;
  plate: P4;
  off: () => void;
};

/**
 * 席を1つ作る。
 * @param o `room` 部屋の色の鍵（屋台は null）・`photo` 料理の写真
 */
export function room4(stage: Stage4, o: { foot: XY; stand: XY; room: string | null; photo: string }): Room4 {
  const [sx, sy] = o.stand;
  /* 場面の中のもの（机・皿・湯気・ひと口）には `OWN4` の札を付け、透かさない。あとから通りかかった住人は透かす */
  const things = stage.layer("things");
  const box = new Container();
  const look = o.room ? ROOM4[o.room] : null;
  let tex: Texture | null = null;
  if (look) {
    tex = paint(look);
    const s = new Sprite(tex);
    s.anchor.set(0.5, 1);
    s.width = RW;
    s.height = RH;
    box.addChild(s);
  }
  box.position.set(sx, sy + SEAT4.front);
  box.visible = false;
  stage.put(box, "things", o.foot[1] + 1);
  /* 椅子は主人公の後ろ、机は手前 */
  const chair = stage.sprite("/game/fx/eat-chair.webp", { x: sx + SEAT4.me - 7, y: sy + 1, h: 46, z: sy - 0.5 });
  const TX = sx + SEAT4.table;
  const TY = sy + 9;
  const desk = stage.sprite("/game/fx/eat-table.webp", { x: TX, y: TY, h: SEAT4.desk, z: sy + 1 });
  chair.alpha = desk.alpha = 0;
  const plate = { x: TX, y: TY - SEAT4.desk * 0.84 };
  /* 皿: ふち・料理の写真（丸く切る）・湯気 */
  const dish = new Container();
  dish.position.set(plate.x, plate.y);
  const PW = SEAT4.plate / 2;
  const PH = PW * 0.6;
  const glow = new Graphics().ellipse(0, 1, PW + 6, PH + 5).fill({ color: 0xffe27a, alpha: 0.95 });
  glow.visible = false;
  dish.addChild(glow, new Graphics().ellipse(0, 3.4, PW, PH).fill(0xcdb894).stroke({ color: 0x5a3416, width: 1.5 }), new Graphics().ellipse(0, 0, PW, PH).fill(0xfffdf6).stroke({ color: 0x5a3416, width: 1.5 }));
  const food = new Container();
  const cut = new Graphics().ellipse(0, -0.5, PW * 0.84, PH * 0.82).fill(0xffffff);
  dish.addChild(food, cut, new Graphics().ellipse(0, -0.5, PW * 0.84, PH * 0.82).stroke({ color: 0x5a3416, width: 0.9, alpha: 0.5 }));
  food.mask = cut;
  let photo: Texture | null = null;
  void stage.tex(o.photo, 90).then((t) => {
    if (!t || dish.destroyed) return;
    photo = t;
    const s = new Sprite(t);
    s.anchor.set(0.5);
    s.width = PW * 1.84;
    s.height = PW * 1.84 * 0.74;
    food.addChild(s);
  });
  for (const x of [box, chair, desk, dish]) x.label = OWN4;
  dish.visible = false;
  stage.put(dish, "things", sy + 1.2);
  const vapor = new Graphics();
  vapor.label = OWN4;
  vapor.position.set(plate.x, plate.y - 4);
  stage.put(vapor, "things", sy + 1.4);

  /* 部屋に重なる人と飾りは、開いているあいだ透かす（店の外の人が、部屋の中に立っているように見える） */
  const veiled = new Map<Container, { a: number; k: number }>();
  const veil = (dt: number, calm: boolean) => {
    const me = stage.me();
    const bottom = sy + SEAT4.front;
    const over = (c: Container) =>
      want > 0 && !!look && c.zIndex > o.foot[1] + 0.9 && c.zIndex < bottom + 86 && Math.abs(c.x - sx) < RW / 2 + 34 && Math.hypot(c.x - me.x, c.y - me.y) > 1 && c.label !== OWN4;
    for (const c of things.children) if (!veiled.has(c) && over(c)) veiled.set(c, { a: c.alpha, k: 0 });
    for (const [c, s] of veiled) {
      if (c.destroyed || c.parent !== things) {
        veiled.delete(c);
        continue;
      }
      const to = over(c) ? 1 : 0;
      s.k = calm ? to : s.k + Math.sign(to - s.k) * Math.min(Math.abs(to - s.k), dt * 5);
      c.alpha = s.a * (1 - s.k);
      /* いっしょに島にいる人の濃さは、描き手が毎コマ書き戻す。透けきる所で、描くのを止める */
      c.renderable = s.k < 0.7;
      if (!to && s.k <= 0) veiled.delete(c);
    }
  };
  let want = 0;
  let v = 0;
  let serving: { t: number; done: () => void } | null = null;
  let hot = 0;
  let power = 1;
  let shine = false;
  let hop = 0;
  const bites: { g: Sprite; t: number }[] = [];
  const stop = stage.tick((dt, now, _lite, calm) => {
    v = calm ? want : v + (want - v) * (1 - Math.exp(-dt * 9));
    const over = want && !calm ? Math.sin(clamp(v) * Math.PI) * 0.05 : 0;
    veil(dt, calm);
    box.visible = v > 0.01;
    box.alpha = clamp(v * 1.4);
    box.scale.set(0.62 + 0.38 * v + over, 0.5 + 0.5 * v + over);
    chair.alpha = desk.alpha = clamp(v * 1.3);
    if (serving) {
      serving.t += dt;
      const q = clamp(serving.t / (calm ? 0.01 : 0.42));
      dish.visible = true;
      const e = 1 - (1 - q) ** 2;
      dish.position.set(plate.x + (1 - e) * 62, plate.y - Math.sin(q * Math.PI) * 20 - (1 - e) * 10);
      dish.alpha = clamp(q * 4);
      if (q >= 1) {
        const f = serving.done;
        serving = null;
        hop = 1;
        f();
      }
    } else if (hop > 0) {
      hop = Math.max(0, hop - dt * 4);
      const k = Math.sin(hop * Math.PI) * 0.12;
      dish.scale.set(1 + k, 1 - k);
    }
    glow.visible = shine;
    if (shine) glow.alpha = calm ? 0.9 : 0.55 + 0.45 * Math.sin(now * 0.009);
    /* 湯気3本。濃さ・太さ・背が、残り時間と一緒に細る */
    hot += ((dish.visible && !serving ? power : 0) - hot) * (1 - Math.exp(-dt * 5));
    vapor.clear();
    if (hot > 0.02) {
      const t = calm ? 0.4 : now / 1000;
      for (let i = 0; i < 3; i++) {
        const n = 9;
        const L = (20 + 16 * hot) * (i === 1 ? 1.2 : 1);
        const at = (k: number) => ({ x: (i - 1) * 12 + Math.sin(k * 0.9 - t * 3.2 + i * 1.7) * (2 + k * 0.5), y: -(k / n) * L });
        for (const [w, a, c] of [[7, 0.28, 0xffffff], [3.4, 0.78, 0xffffff]] as const)
          for (let k = 0; k < n; k++) {
            const p = at(k);
            const q = at(k + 1);
            const f = Math.sin(((k + 0.6) / n) * Math.PI);
            vapor.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke({ color: c, width: w * (0.25 + 0.75 * hot) * (0.5 + 0.5 * f), alpha: a * f * (0.25 + 0.75 * hot), cap: "round" });
          }
      }
    }
    for (let i = bites.length - 1; i >= 0; i--) {
      const b = bites[i];
      b.t += dt;
      const q = clamp(b.t / 0.34);
      const m = { x: sx + SEAT4.me + 9, y: sy - 34 };
      b.g.position.set(plate.x - 6 + (m.x - plate.x + 6) * q, plate.y - 2 + (m.y - plate.y + 2) * q - Math.sin(q * Math.PI) * 15);
      b.g.scale.set(b.g.scale.x * (q > 0.75 ? 0.9 : 1));
      if (q >= 1) {
        b.g.destroy({ children: true });
        bites.splice(i, 1);
      }
    }
  });
  return {
    plate,
    open: (on) => (want = on ? 1 : 0),
    serve: (done) => (serving = { t: 0, done }),
    steam: (n) => (power = clamp(n)),
    bite() {
      if (!photo || stage.calm()) return;
      const g = new Sprite(photo);
      g.anchor.set(0.5);
      const k = 15 / photo.width;
      g.scale.set(k);
      const m = new Graphics().circle(0, 0, photo.width * 0.32).fill(0xffffff);
      g.addChild(m);
      g.mask = m;
      g.label = OWN4;
      stage.put(g, "things", sy + 2);
      bites.push({ g, t: 0 });
      hop = 0.7;
    },
    shine: (on) => (shine = on),
    clear() {
      dish.visible = false;
      shine = false;
    },
    off() {
      stop();
      for (const [c, s] of veiled) if (!c.destroyed) {
        c.alpha = s.a;
        c.renderable = true;
      }
      veiled.clear();
      for (const b of bites) if (!b.g.destroyed) b.g.destroy({ children: true });
      for (const x of [box, chair, desk, dish, vapor]) if (!x.destroyed) x.destroy({ children: true });
      tex?.destroy(true);
    },
  };
}
