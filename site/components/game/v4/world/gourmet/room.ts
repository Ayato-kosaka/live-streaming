/**
 * **席。** 店の前に、机と椅子を出す（別の画面も、額縁に入った部屋も作らない。後ろに見えるのは、いま入ったその店の、開いた扉と
 * 窯と灯り）。皿・湯気・ひと口も、ここが描く
 */

import { CanvasSource, Container, Graphics, Sprite, Texture } from "pixi.js";
import type { P4, Stage4 } from "../stage";
import type { XY } from "../../../islands/types";
import { OWN4 } from "./shop";
import { gameSize } from "../../../art";
import { look4, SEAT4 } from "./table";

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** 店の人の影の色（上から下へ。戸口の灯りを背にした、あたたかい茶） */
const SHADE = ["#8a5a35", "#5f3b22"] as const;
/** 絵の形だけを、灯りを背にした影にする（顔の線を残して染めると、別の人の顔に見える） */
function backlit(t: Texture): Texture | null {
  const src = t.source.resource as CanvasImageSource | undefined;
  const cv = document.createElement("canvas");
  cv.width = t.source.pixelWidth;
  cv.height = t.source.pixelHeight;
  const c = cv.getContext("2d");
  if (!src || !c) return null;
  try {
    c.drawImage(src, 0, 0, cv.width, cv.height);
  } catch {
    return null;
  }
  c.globalCompositeOperation = "source-in";
  const g = c.createLinearGradient(0, 0, 0, cv.height);
  g.addColorStop(0, SHADE[0]);
  g.addColorStop(1, SHADE[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, cv.width, cv.height);
  return new Texture({ source: new CanvasSource({ resource: cv, autoGenerateMipmaps: true }) });
}

export type Room4 = {
  /** 机と椅子を出す・しまう */
  open: (on: boolean) => void;
  /** 皿が運ばれてきて、机に着いたら `done` */
  serve: (done: () => void) => void;
  /** 湯気の濃さ（1 いっぱい・0 消える） */
  steam: (v: number) => void;
  /** ひと口（皿から口へ飛び、そのぶん皿の中身が減る）。`left` は、残り（1 まるごと・0 からっぽ） */
  bite: (left: number) => void;
  /** 皿のふちが光る（撮る前） */
  shine: (on: boolean) => void;
  /** 皿を下げる */
  clear: () => void;
  plate: P4;
  /** 店の人の頭の上（吹き出しの足を向ける所） */
  keeper: P4;
  off: () => void;
};

/**
 * 席を1つ作る。
 * @param o `at` 店の置き場の字・`photo` 料理の写真・`left` 皿の残り（席にもどったとき）
 */
export function room4(stage: Stage4, o: { at: string; foot: XY; stand: XY; photo: string; left?: number }): Room4 {
  const [sx, sy] = o.stand;
  /* 場面の中のもの（机・皿・湯気・ひと口）には `OWN4` の札を付け、透かさない。あとから通りかかった住人は透かす */
  const things = stage.layer("things");
  /* 椅子は主人公の後ろ、机は手前 */
  const chair = stage.sprite("/game/fx/eat-chair.webp", { x: sx + SEAT4.me - 7, y: sy + 1, h: 46, z: sy - 0.5 });
  const TX = sx + SEAT4.table;
  const TY = sy + 9;
  const desk = stage.sprite("/game/fx/eat-table.webp", { x: TX, y: TY, h: SEAT4.desk, z: sy + 1 });
  /* 店の人: 戸口の灯りを背にして立つ影（だれが聞いているのか分からなかった）。屋台は、台の向こう */
  const l = look4(o.at, false);
  const cart = o.at.startsWith("cart:");
  const tall = cart ? 52 : Math.min(48, l.door.h * 0.9);
  const who = { x: o.foot[0] + l.door.x, y: o.foot[1] - (cart ? 5 : 1) };
  const keeper = new Sprite(Texture.EMPTY);
  keeper.anchor.set(0.5, 1);
  keeper.position.set(who.x, who.y);
  stage.put(keeper, "things", cart ? o.foot[1] - 0.2 : o.foot[1] + 0.45);
  let dusk: Texture | null = null;
  void stage.tex(gameSize("npc-chef")!.src, tall).then((t) => {
    if (!t || keeper.destroyed) return;
    /* 影にできない端末では、出さない（吹き出しは店へ向く） */
    if (!(dusk = backlit(t))) return;
    keeper.texture = dusk;
    keeper.scale.set(tall / dusk.height);
  });
  chair.alpha = desk.alpha = keeper.alpha = 0;
  const plate = { x: TX, y: TY - SEAT4.desk * 0.84 };
  /* 皿: ふち・料理の写真（丸く切る）・湯気 */
  const dish = new Container();
  dish.position.set(plate.x, plate.y);
  const PW = SEAT4.plate / 2;
  const PH = PW * 0.6;
  const glow = new Graphics().ellipse(0, 1, PW + 6, PH + 5).fill({ color: 0xffe27a, alpha: 0.95 });
  glow.visible = false;
  /* 机に落ちる影。無いと、写真の丸が机に貼って見えた */
  const shade = new Graphics().ellipse(2, 5.6, PW + 1, PH * 0.94).fill({ color: 0x3a2414, alpha: 0.34 });
  /* 島の絵の皿（`fx/eat-table` と同じ、茶のふちどりの焼き物）: 高台 → 厚みのあるふち → くぼみ */
  dish.addChild(
    shade,
    glow,
    new Graphics().ellipse(0, 3, PW * 0.94, PH * 0.94).fill(0xb98f62),
    new Graphics().ellipse(0, 0, PW, PH).fill(0xfff6e2).stroke({ color: 0x8a5a34, width: 1.1 }),
    new Graphics().ellipse(0, 0.5, PW * 0.84, PH * 0.82).fill(0xe6d2ab),
  );
  const food = new Container();
  const cut = new Graphics().ellipse(0, -0.3, PW * 0.76, PH * 0.74).fill(0xffffff);
  dish.addChild(food, cut, new Graphics().ellipse(0, -0.3, PW * 0.76, PH * 0.74).stroke({ color: 0x8a5a34, width: 0.7, alpha: 0.55 }));
  food.mask = cut;
  let photo: Texture | null = null;
  void stage.tex(o.photo, 90).then((t) => {
    if (!t || dish.destroyed) return;
    photo = t;
    const s = new Sprite(t);
    s.anchor.set(0.5);
    s.width = PW * 1.62;
    s.height = PW * 1.62 * 0.74;
    food.addChildAt(s, 0);
  });
  /* 食べたところ: 皿の地と、かじった跡（右から左へ） */
  const eaten = new Graphics();
  food.addChild(eaten);
  let leftNow = o.left ?? 1;
  let leftTo = leftNow;
  const drawEaten = () => {
    eaten.clear();
    if (leftNow > 0.985) return;
    const x = -PW + PW * 2 * leftNow * 0.96;
    eaten.rect(x, -PH - 2, PW * 2, PH * 2 + 4).fill(0xfbf5e6);
    for (let i = 0; i < 4; i++) eaten.circle(x + (i % 2 ? 1.6 : -0.6), -PH + ((i + 0.5) * PH) / 2, PH / 3.1).fill(0xfbf5e6);
    /* こぼれた、ひとかけら */
    for (const [dx, dy] of [[9, -4], [15, 3], [6, 6]] as const) if (x + dx < PW * 0.8) eaten.circle(x + dx, dy, 0.9).fill(0xc98a4a);
  };
  drawEaten();
  for (const x of [chair, desk, dish, keeper]) x.label = OWN4;
  dish.visible = false;
  stage.put(dish, "things", sy + 1.2);
  const vapor = new Graphics();
  vapor.label = OWN4;
  vapor.position.set(plate.x, plate.y - 4);
  stage.put(vapor, "things", sy + 1.4);

  /* 机のまわりに居る人と飾りは、食べているあいだ透かす（主人公と皿に重ねない） */
  const veiled = new Map<Container, { a: number; k: number }>();
  const veil = (dt: number, calm: boolean) => {
    const me = stage.me();
    const bottom = sy + SEAT4.front;
    const over = (c: Container) =>
      want > 0 && c.zIndex > o.foot[1] + 0.9 && c.zIndex < bottom + 86 && Math.abs(c.x - sx) < SEAT4.w / 2 && Math.hypot(c.x - me.x, c.y - me.y) > 1 && c.label !== OWN4;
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
    veil(dt, calm);
    chair.alpha = desk.alpha = keeper.alpha = clamp(v * 1.3);
    /* 聞きながら、小さくうなずく */
    if (!calm) keeper.rotation = Math.sin(now * 0.0024) * 0.025;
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
    if (Math.abs(leftNow - leftTo) > 0.002) {
      leftNow = calm ? leftTo : leftNow + (leftTo - leftNow) * (1 - Math.exp(-dt * 12));
      drawEaten();
    }
    glow.visible = shine;
    if (shine) glow.alpha = calm ? 0.9 : 0.55 + 0.45 * Math.sin(now * 0.009);
    /* 湯気3本。濃さ・太さ・背が、残り時間と一緒に細る */
    hot += ((dish.visible && !serving && leftTo > 0 ? power * (0.45 + 0.55 * leftTo) : 0) - hot) * (1 - Math.exp(-dt * 5));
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
    keeper: { x: who.x, y: who.y - tall },
    open: (on) => (want = on ? 1 : 0),
    serve: (done) => (serving = { t: 0, done }),
    steam: (n) => (power = clamp(n)),
    bite(left) {
      leftTo = clamp(left);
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
      for (const x of [chair, desk, dish, vapor, keeper]) if (!x.destroyed) x.destroy({ children: true });
      dusk?.destroy(true);
    },
  };
}
