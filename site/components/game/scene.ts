/**
 * **遊ぶ島の描き手。** Pixi（WebGL）の1枚の canvas に、地面・建物・主人公を描き、
 * 歩く・カメラ・拡大・近づいた遊び場を、毎フレームの手続き1本で回す。
 *
 * ## React の外で動く
 *
 * 毎フレームの位置は React の state を通さない（`docs/island-design.md`「動きは React の外で」）。
 * React に知らせるのは**変わったときだけ**——近づいた遊び場が替わった（`onFocus`）、
 * 描き終わった（`onReady`）、決めるボタンが押された（`onAction`）。
 *
 * ## 動かしかた3つ（G-81）
 *
 * - ジョイスティック: 画面の左半分に指を置くと、その下に出る（`joystick` の枠）。指が離れたら消える
 * - 地面を押して歩く: 押したところへ歩く。建物を押したら、その入口の前まで歩く（面は変わらない）
 * - キーボード: WASD・矢印。**遊ぶ層が開いているあいだだけ**受ける。字を打つ欄の上・変換中は受けない
 *
 * ## カメラ（G-82・歩く島の4原則）
 *
 * 主人公は画面の決まった場所（横のまん中、縦の `FOOT`）に居て、動くのは世界のほう。
 * 追いかけは止まるまでに追いつききる。島の端（世界の端）でだけカメラが止まり、主人公が寄る。
 * 寄りの倍率は「画面の横幅に主人公が何人ぶん入るか」（表紙の島と同じ 5.6人）。
 * 指2本・ホイールで寄せ引きでき、離すと決まった段（`ZOOMS`）に落ち着く。
 */

import { Container, Graphics, Rectangle, Sprite, Texture, autoDetectRenderer, type Renderer } from "pixi.js";

import { PLACES } from "@/components/island/layout";
import { PLOTS, STOVES, type Wear } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import {
  AYATO_WALK_FH,
  AYATO_WALK_FRAMES,
  AYATO_WALK_FW,
  AYATO_WALK_LIFT,
  AYATO_WALK_REST,
  AYATO_WALK_ROW,
  AYATO_WALK_SRC,
} from "@/lib/ayatoArt";
import { ART, AVATAR_BOX, artFoot, artUrl, wearRect, type Art } from "./art";
import { GROUND_RES, paintGround } from "./ground";
import {
  AVATAR_H,
  BRIDGE,
  ERRAND_AT,
  KITCHEN_AT,
  MARKET_AT,
  PLOT_AT,
  REACH,
  REACH_KITCHEN,
  RECIPE_AT,
  SAND,
  SHORE,
  SPAWN,
  SPOTS,
  SQUARE,
  STOVE_AT,
  TOWN,
  WALK_SPEED,
  WORLD,
  PATHS,
  inRiver,
  onLand,
  riverY,
  walkable,
} from "./layout";

/** 主人公の足元が、画面の縦のどこに居るか（0 が上ふち）。上の帯と下の指の両方から離す */
export const FOOT = 0.58;
/** 寄りで、画面の横幅に主人公が何人ぶん入るか（表紙の島の `ACROSS_PHONE` と同じ） */
const ACROSS = 5.6;
/** 横長の画面では、縦にこれだけの世界を見せる（ワールド単位） */
const SPAN_H = 520;
/**
 * 寄せ引きの段。指を離すと、いちばん近い段に落ち着く。
 * 入ったときは 0.8（横に主人公 7人ぶん）。表紙の島より少し引いて、遊び場の広がりが見えるところから
 */
const ZOOMS = [0.6, 0.8, 1, 1.35] as const;
const ZOOM_START = 0.8;
const ZOOM_MIN = 0.55;
const ZOOM_MAX = 1.6;
/** ジョイスティックの半径（画面 px）と、効き始め（割合） */
const STICK_R = 56;
const STICK_DZ = 0.14;
/** 押した指がこれより動かず離れたら「押した」（歩く先を決める） */
const TAP_SLOP = 10;
const TAP_MS = 320;

export type SceneView = {
  /** 開いているかまどと、その用事（終わる時刻はサーバーの時計） */
  stoves: Record<string, { open: boolean; slug: string | null; endsAt: number | null }>;
  errand: { endsAt: number } | null;
  /** 建った予定地 */
  built: Record<string, boolean>;
  wear: Wear;
  /** サーバーの時計 − 手元の時計（ミリ秒） */
  skew: number;
  /** 案内で指している遊び場 */
  guide: string | null;
};

export type SceneEvents = {
  onFocus: (spot: string | null) => void;
  onReady: () => void;
  onAction: () => void;
};

export type Scene = {
  setView: (v: SceneView) => void;
  /** 板が開いているあいだは歩かない */
  setPaused: (p: boolean) => void;
  /** その遊び場の前まで歩く */
  walkTo: (spot: string) => void;
  /** 主人公の足元（ワールド単位）。確かめる道具のため */
  where: () => { x: number; y: number; zoom: number };
  destroy: () => void;
};

type Ob = { x: number; y: number; r: number };
type Dir = "side" | "front" | "back";

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const editable = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};

/** 点から折れ線までの近さ */
function nearPath(x: number, y: number, pts: [number, number][]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
  }
  return best;
}

export async function createScene(
  host: HTMLElement,
  surface: HTMLElement,
  stickEls: { base: HTMLElement; knob: HTMLElement },
  ev: SceneEvents,
): Promise<Scene> {
  const vw = () => host.clientWidth || window.innerWidth;
  const vh = () => host.clientHeight || window.innerHeight;
  const res = Math.min(window.devicePixelRatio || 1, 2);

  const renderer: Renderer = await autoDetectRenderer({
    preference: "webgl",
    width: vw(),
    height: vh(),
    resolution: res,
    autoDensity: true,
    antialias: false,
    background: "#3aa8c8",
    /* 当たり・字・読み上げの仕組みは使わない（押すのは DOM で受ける）。読まずに済ませる */
    skipExtensionImports: true,
  });
  const canvas = renderer.canvas as HTMLCanvasElement;
  canvas.className = "play-canvas";
  host.prepend(canvas);

  /* ------------------------------------------------------------ 絵を読む */

  const tex = new Map<string, Texture>();
  const urls = new Set<string>();
  for (const a of Object.values(ART)) urls.add(artUrl(a.src));
  for (const p of PLACES) urls.add(artUrl(p.icon));
  for (const k of ["villager-a", "villager-b", "villager-c", "villager-d"]) {
    urls.add(artUrl(`${ART[k].src}-walk-a`));
    urls.add(artUrl(`${ART[k].src}-walk-b`));
  }
  urls.add(AYATO_WALK_SRC);
  await Promise.all(
    [...urls].map(async (u) => {
      const img = await loadImage(u);
      if (img) tex.set(u, Texture.from(img));
    }),
  );
  /** 料理の絵は、持たせたとき・できたときに読む */
  const dishTex = async (slug: string): Promise<Texture | null> => {
    const icon = recipeBySlug(slug)?.icon;
    if (!icon) return null;
    const u = artUrl(icon);
    if (!tex.has(u)) {
      const img = await loadImage(u);
      if (!img) return null;
      tex.set(u, Texture.from(img));
    }
    return tex.get(u) ?? null;
  };

  /* ------------------------------------------------------------ 舞台 */

  const stage = new Container();
  const world = new Container();
  stage.addChild(world);
  /* 地面は1枚に描いて、4枚に切って貼る。1枚のままだと 2400px になり、
     古い端末の上限（2048px）を越える */
  const groundTex: Texture[] = [];
  {
    const full = paintGround();
    const tw = Math.ceil(full.width / 2);
    const th = Math.ceil(full.height / 2);
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 2; i++) {
        const cv = document.createElement("canvas");
        cv.width = Math.min(tw, full.width - i * tw);
        cv.height = Math.min(th, full.height - j * th);
        cv.getContext("2d")!.drawImage(full, -i * tw, -j * th);
        const t = Texture.from(cv);
        groundTex.push(t);
        const g = new Sprite(t);
        g.position.set((i * tw) / GROUND_RES, (j * th) / GROUND_RES);
        g.scale.set(1 / GROUND_RES);
        world.addChild(g);
      }
    }
    full.width = full.height = 0;
  }
  /** 足元の影・押した印。物より下 */
  const under = new Container();
  world.addChild(under);
  /** 物。足元の y で奥から手前へ並べる */
  const things = new Container();
  things.sortableChildren = true;
  world.addChild(things);
  /** 吹き出し・案内の矢印。物より上 */
  const over = new Container();
  world.addChild(over);

  const obstacles: Ob[] = [];
  /** 押したらその遊び場へ歩く、絵の範囲 */
  const hitSprites: { spot: string; s: Container }[] = [];

  function place(art: Art, x: number, y: number, opt: { flip?: boolean; parent?: Container; z?: number } = {}): Sprite | null {
    const t = tex.get(artUrl(art.src));
    if (!t) return null;
    const { fx, fy, body } = artFoot(art);
    const s = new Sprite(t);
    s.anchor.set(fx, fy);
    const k = art.h / body;
    s.scale.set(opt.flip ? -k : k, k);
    s.position.set(x, y);
    s.zIndex = opt.z ?? y;
    (opt.parent ?? things).addChild(s);
    return s;
  }
  const put = (key: string, x: number, y: number, r = 0, spot?: string, flip?: boolean) => {
    const s = place(ART[key], x, y, { flip });
    if (r) obstacles.push({ x, y, r });
    if (s && spot) hitSprites.push({ spot, s });
    return s;
  };

  /* 街の9つ。名前・絵・大きさは `PLACES` が持つ */
  for (const p of PLACES) {
    const at = TOWN[p.id];
    const s = place({ src: p.icon, h: p.size }, at.x, at.y);
    if (s) hitSprites.push({ spot: `town:${p.id}`, s });
    obstacles.push({ x: at.x, y: at.y - 10, r: Math.min(60, p.size * 0.5) });
  }
  /* 広場 */
  put("fountain", SQUARE.x, SQUARE.y - 18, 46);
  for (const [dx, dy] of [[-150, -70], [150, -70], [-150, 92], [150, 92]] as const) put("lantern", SQUARE.x + dx, SQUARE.y + dy, 8);
  put("bench", SQUARE.x - 92, SQUARE.y + 36, 18);
  put("bench", SQUARE.x + 86, SQUARE.y + 40, 18, undefined, true);
  put("pot-plant", SQUARE.x - 40, SQUARE.y - 110, 10);
  put("pot-plant", SQUARE.x + 40, SQUARE.y - 110, 10);
  /* 橋 */
  {
    const b = place(ART.bridge, BRIDGE.x, riverY(BRIDGE.x) + 30);
    if (b) b.zIndex = riverY(BRIDGE.x) - 60;
  }
  /* 市場 */
  put("market-stall-a", MARKET_AT.x - 110, MARKET_AT.y - 40, 40, "market");
  put("market-stall-b", MARKET_AT.x + 10, MARKET_AT.y - 56, 36, "market");
  put("market-stall-c", MARKET_AT.x + 120, MARKET_AT.y - 36, 40, "market", true);
  put("market-crate", MARKET_AT.x - 170, MARKET_AT.y + 40, 16);
  put("market-sack", MARKET_AT.x - 140, MARKET_AT.y + 60, 14);
  put("market-cart", MARKET_AT.x + 170, MARKET_AT.y + 60, 26);
  put("market-tomato", MARKET_AT.x - 6, MARKET_AT.y - 62);
  put("market-pepper", MARKET_AT.x + 26, MARKET_AT.y - 60);
  /* レシピ屋 */
  put("recipe-shop", RECIPE_AT.x, RECIPE_AT.y, 60, "recipe");
  put("recipe-sign", RECIPE_AT.x - 70, RECIPE_AT.y + 26, 10);
  put("recipe-barrel", RECIPE_AT.x + 72, RECIPE_AT.y + 20, 16);
  /* かまどの広場 */
  put("kitchen-lantern", KITCHEN_AT.x - 262, KITCHEN_AT.y - 40, 8);
  put("kitchen-lantern", KITCHEN_AT.x + 262, KITCHEN_AT.y - 40, 8);
  put("kitchen-bench", KITCHEN_AT.x - 250, KITCHEN_AT.y + 80, 18);
  put("kitchen-bench", KITCHEN_AT.x + 250, KITCHEN_AT.y + 80, 18, undefined, true);

  /* かまど8口 */
  type StoveV = {
    root: Container;
    vessel: Sprite | null;
    fire: Sprite | null;
    rope: Graphics;
    smoke: Graphics;
    bubble: Container;
    bubbleDish: Sprite;
    dish: string | null;
    open: boolean;
    endsAt: number | null;
  };
  const stoves = new Map<string, StoveV>();
  for (const s of STOVES) {
    const at = STOVE_AT[s.id];
    const root = new Container();
    root.position.set(at.x, at.y);
    root.zIndex = at.y;
    things.addChild(root);
    place(ART["stove-base"], 0, 6, { parent: root, z: 0 });
    const fire = place(ART["stove-fire"], 0, 2, { parent: root, z: 1 });
    const vessel = place(ART[s.id] ?? ART["stove-1"], 0, -6, { parent: root, z: 2 });
    if (fire) fire.visible = false;
    const rope = new Graphics();
    rope.moveTo(-30, -6).bezierCurveTo(-12, 6, 12, 6, 30, -6).stroke({ width: 3, color: 0xc9a25f });
    for (const px of [-30, 30]) rope.roundRect(px - 3, -26, 6, 30, 3).fill(0x9a7146);
    rope.zIndex = 3;
    root.addChild(rope);
    root.sortableChildren = true;
    const smoke = new Graphics();
    smoke.zIndex = 4;
    root.addChild(smoke);
    const bubble = new Container();
    const bg = new Graphics();
    bg.circle(0, 0, 19).fill(0xfffdf6);
    bg.poly([-6, 16, 6, 16, 0, 26]).fill(0xfffdf6);
    bubble.addChild(bg);
    const bubbleDish = new Sprite(Texture.EMPTY);
    bubbleDish.anchor.set(0.5);
    bubble.addChild(bubbleDish);
    bubble.position.set(at.x, at.y - 66);
    bubble.visible = false;
    over.addChild(bubble);
    obstacles.push({ x: at.x, y: at.y, r: 24 });
    stoves.set(s.id, { root, vessel, fire, rope, smoke, bubble, bubbleDish, dish: null, open: false, endsAt: null });
  }

  /* 小鳥のおつかい */
  put("errand-post", ERRAND_AT.x, ERRAND_AT.y, 14, "errand");
  put("errand-stump", ERRAND_AT.x + 40, ERRAND_AT.y + 14, 12);
  const birdHome = place(ART["errand-bird"], ERRAND_AT.x + 40, ERRAND_AT.y + 4);
  if (birdHome) birdHome.zIndex = ERRAND_AT.y + 16;
  const birdBack = place(ART["errand-bird-fly"], ERRAND_AT.x + 40, ERRAND_AT.y + 2);
  if (birdBack) {
    birdBack.zIndex = ERRAND_AT.y + 16;
    birdBack.visible = false;
  }
  if (birdHome) hitSprites.push({ spot: "errand", s: birdHome });
  const birdBubble = new Graphics();
  birdBubble.circle(0, 0, 13).fill(0xffd34d);
  birdBubble.roundRect(-2.5, -8, 5, 10, 2.5).fill(0x6b4a1f);
  birdBubble.circle(0, 6, 2.6).fill(0x6b4a1f);
  birdBubble.position.set(ERRAND_AT.x + 40, ERRAND_AT.y - 56);
  birdBubble.visible = false;
  over.addChild(birdBubble);

  /* 予定地6つ */
  const plots = new Map<string, { scaffold: Container; built: Sprite | null }>();
  for (const p of PLOTS) {
    const at = PLOT_AT[p.id];
    place(ART["plot-base"], at.x, at.y + 8, { z: at.y - 40 });
    const scaffold = new Container();
    scaffold.position.set(at.x, at.y);
    scaffold.zIndex = at.y;
    const g = new Graphics();
    /* 足場: 柱4本・横木2本・布1枚。布は国ごとの色にせず、島の帆布の色1つ */
    g.roundRect(-40, -78, 80, 58, 6).fill({ color: 0xf6e7c8, alpha: 0.95 });
    g.roundRect(-40, -78, 80, 10, 5).fill(0xe8b96a);
    for (const px of [-44, -14, 14, 44]) g.roundRect(px - 3, -96, 6, 98, 3).fill(0xa97b4c);
    g.roundRect(-50, -60, 100, 5, 2.5).fill(0xbf8f5c);
    g.roundRect(-50, -26, 100, 5, 2.5).fill(0xbf8f5c);
    g.moveTo(44, -96).lineTo(44, -120).stroke({ width: 3, color: 0xa97b4c });
    g.poly([44, -120, 70, -112, 44, -104]).fill(0xf08a5d);
    scaffold.addChild(g);
    things.addChild(scaffold);
    const built = place(ART[`plot-built-${p.id}`] ?? ART["plot-base"], at.x, at.y);
    if (built) built.visible = false;
    hitSprites.push({ spot: `plot:${p.id}`, s: scaffold });
    if (built) hitSprites.push({ spot: `plot:${p.id}`, s: built });
    obstacles.push({ x: at.x, y: at.y - 6, r: 44 });
    plots.set(p.id, { scaffold, built });
  }

  /* 飾り（木・茂み・花・岩）。種つきで毎回同じ所に。道・遊び場・川をよける */
  {
    const r = rng(1634);
    const keep: Ob[] = [
      ...obstacles.map((o) => ({ ...o, r: o.r + 70 })),
      ...SPOTS.map((s) => ({ x: s.x, y: s.y, r: 90 })),
      { x: SQUARE.x, y: SQUARE.y, r: SQUARE.rx + 60 },
      { x: KITCHEN_AT.x, y: KITCHEN_AT.y, r: KITCHEN_AT.rx + 50 },
      { x: MARKET_AT.x, y: MARKET_AT.y, r: 220 },
      { x: SPAWN.x, y: SPAWN.y, r: 60 },
    ];
    const free = (x: number, y: number, pad: number) =>
      keep.every((o) => Math.hypot(x - o.x, (y - o.y) * 1.3) > o.r + pad) &&
      PATHS.every((p) => nearPath(x, y, p.pts) > p.w / 2 + pad + 10) &&
      Math.abs(y - riverY(x)) > 64 + pad;
    const trees = ["tree-a", "tree-b", "tree-c", "tree-d"];
    let n = 0;
    for (let i = 0; i < 2400 && n < 120; i++) {
      const a = r() * Math.PI * 2;
      const x = SHORE.cx + Math.sin(a) * 1200 * Math.sqrt(r());
      const y = SHORE.cy - Math.cos(a) * 1000 * Math.sqrt(r());
      /* 木は島のふち寄りに多く、真ん中は少なく */
      const edge = !onLand(x, y, SAND + 240);
      if (!onLand(x, y, SAND + 30) || (!edge && r() < 0.75) || !free(x, y, 30)) continue;
      put(trees[Math.floor(r() * trees.length)], x, y, 18, undefined, r() < 0.5);
      keep.push({ x, y, r: 40 });
      n++;
    }
    const small = ["bush-a", "bush-b", "flower-a", "flower-b", "flower-c", "flower-a", "rock-b"];
    n = 0;
    for (let i = 0; i < 3000 && n < 150; i++) {
      const x = 200 + r() * (WORLD.w - 400);
      const y = 160 + r() * (WORLD.h - 300);
      if (!onLand(x, y, SAND + 20) || !free(x, y, 0)) continue;
      const k = small[Math.floor(r() * small.length)];
      put(k, x, y, k.startsWith("bush") ? 14 : 0, undefined, r() < 0.5);
      keep.push({ x, y, r: 26 });
      n++;
    }
    /* 浜の岩 */
    n = 0;
    for (let i = 0; i < 600 && n < 14; i++) {
      const a = r() * Math.PI * 2;
      const x = SHORE.cx + Math.sin(a) * 1100;
      const y = SHORE.cy - Math.cos(a) * 1100 * SHORE.squash;
      const k = r() < 0.4 ? "rock-a" : "rock-b";
      if (!onLand(x, y, 6) || onLand(x, y, SAND - 8) || inRiver(x, y)) continue;
      put(k, x, y, 0, undefined, r() < 0.5);
      n++;
    }
  }

  /* 島の住人（にぎわいの演出。G-36: 人数や進み具合ではない） */
  type Folk = { s: Sprite; idle: Texture; a: Texture; b: Texture; x: number; y: number; tx: number; ty: number; wait: number; k: number };
  const folk: Folk[] = [];
  {
    const r = rng(77);
    const homes = [
      [SQUARE.x - 120, SQUARE.y + 10],
      [SQUARE.x + 110, SQUARE.y - 40],
      [MARKET_AT.x + 40, MARKET_AT.y + 40],
      [KITCHEN_AT.x + 140, KITCHEN_AT.y + 70],
    ];
    ["villager-a", "villager-b", "villager-c", "villager-d"].forEach((key, i) => {
      const art = ART[key];
      const idle = tex.get(artUrl(art.src));
      const a = tex.get(artUrl(`${art.src}-walk-a`));
      const b = tex.get(artUrl(`${art.src}-walk-b`));
      if (!idle || !a || !b) return;
      const s = place(art, homes[i][0], homes[i][1]);
      if (!s) return;
      folk.push({ s, idle, a, b, x: homes[i][0], y: homes[i][1], tx: homes[i][0], ty: homes[i][1], wait: r() * 3, k: s.scale.y });
    });
  }

  /* 主人公 */
  const me = { x: SPAWN.x as number, y: SPAWN.y as number, dir: "front" as Dir, left: true, walking: false, walkT: 0, target: null as { x: number; y: number } | null, path: [] as { x: number; y: number }[], stuck: 0 };
  const avatar = new Container();
  avatar.position.set(me.x, me.y);
  things.addChild(avatar);
  const shadow = new Graphics();
  shadow.ellipse(4, 2, 17, 6).fill({ color: 0x2f3d26, alpha: 0.32 });
  under.addChild(shadow);
  const body = new Container();
  avatar.addChild(body);
  const sheet = tex.get(AYATO_WALK_SRC);
  const frames: Record<Dir, Texture[]> = { side: [], front: [], back: [] };
  if (sheet) {
    for (const d of Object.keys(AYATO_WALK_ROW) as Dir[]) {
      for (let i = 0; i < AYATO_WALK_FRAMES; i++) {
        frames[d].push(
          new Texture({
            source: sheet.source,
            frame: new Rectangle(i * AYATO_WALK_FW + 1, AYATO_WALK_ROW[d] * AYATO_WALK_FH + 1, AYATO_WALK_FW - 2, AYATO_WALK_FH - 2),
          }),
        );
      }
    }
  }
  const still = tex.get(artUrl(ART.avatar.src)) ?? Texture.WHITE;
  const fig = new Sprite(frames.front[AYATO_WALK_REST] ?? still);
  fig.anchor.set(0.5, 1);
  const figK = AVATAR_H / (sheet ? AYATO_WALK_FH : artFoot(ART.avatar).body);
  fig.scale.set(figK);
  body.addChild(fig);
  const held = new Sprite(Texture.EMPTY);
  held.anchor.set(0.5);
  held.visible = false;
  body.addChild(held);
  let heldSlug: string | null = null;

  /* 案内の矢印・押した印 */
  const guideMark = new Graphics();
  guideMark.poly([-14, -10, 14, -10, 0, 8]).fill(0xff8a3d);
  guideMark.roundRect(-6, -30, 12, 22, 5).fill(0xff8a3d);
  guideMark.visible = false;
  over.addChild(guideMark);
  const ripple = new Graphics();
  ripple.visible = false;
  under.addChild(ripple);
  let rippleT = 1;

  /* ------------------------------------------------------------ 見た目の状態 */

  let view: SceneView | null = null;
  const serverNow = () => Date.now() + (view?.skew ?? 0);

  function applyView(v: SceneView) {
    view = v;
    for (const [id, st] of stoves) {
      const s = v.stoves[id];
      st.open = !!s?.open;
      st.endsAt = s?.endsAt ?? null;
      st.dish = s?.slug ?? null;
      st.rope.visible = !st.open;
      st.root.alpha = st.open ? 1 : 0.72;
      if (st.vessel) st.vessel.visible = st.open;
      if (st.dish) {
        const slug = st.dish;
        void dishTex(slug).then((t) => {
          if (t && st.dish === slug) {
            st.bubbleDish.texture = t;
            const k = 26 / Math.max(t.width, t.height);
            st.bubbleDish.scale.set(k);
          }
        });
      }
    }
    for (const [id, pl] of plots) {
      const b = !!v.built[id];
      pl.scaffold.visible = !b;
      if (pl.built) pl.built.visible = b;
    }
    const w = v.wear;
    if (w.dish !== heldSlug) {
      heldSlug = w.dish;
      held.visible = false;
      if (w.dish) {
        const slug = w.dish;
        void dishTex(slug).then((t) => {
          if (t && heldSlug === slug) {
            held.texture = t;
            layoutHeld();
            held.visible = true;
          }
        });
      }
    }
    layoutHeld();
  }

  /** 持たせた料理を、主人公の枠に対する割合で置く（`art.ts` の `wearRect`） */
  function layoutHeld() {
    if (!view || !held.texture || held.texture === Texture.EMPTY) return;
    const r = wearRect(AVATAR_BOX.w, AVATAR_BOX.h, view.wear);
    held.position.set(-AVATAR_BOX.w / 2 + r.cx, -AVATAR_BOX.h + r.cy);
    const k = r.size / Math.max(held.texture.width, held.texture.height);
    held.scale.set(k);
  }

  /* ------------------------------------------------------------ カメラ */

  const cam = { x: me.x, y: me.y, zoom: ZOOM_START, goal: ZOOM_START, scale: 1 };
  function baseScale() {
    const w = vw();
    const h = vh();
    const byW = w / (AVATAR_BOX.w * ACROSS);
    return w < 640 ? byW : Math.min(byW, h / SPAN_H);
  }
  function clampCam() {
    const s = cam.scale;
    const w = vw() / s;
    const h = vh() / s;
    const top = h * FOOT;
    const bottom = h - top;
    cam.x = w >= WORLD.w ? WORLD.w / 2 : Math.max(w / 2, Math.min(WORLD.w - w / 2, cam.x));
    cam.y = h >= WORLD.h ? WORLD.h / 2 : Math.max(top, Math.min(WORLD.h - bottom, cam.y));
  }
  const toWorld = (sx: number, sy: number) => ({
    x: cam.x + (sx - vw() / 2) / cam.scale,
    y: cam.y + (sy - vh() * FOOT) / cam.scale,
  });
  const nearestZoom = (z: number) => ZOOMS.reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a));

  /* ------------------------------------------------------------ 指・マウス・キー */

  const stick = { x: 0, y: 0, active: false, id: -1, ox: 0, oy: 0, t0: 0, moved: false };
  const pointers = new Map<number, { x: number; y: number; t: number; x0: number; y0: number }>();
  let pinch: { d0: number; z0: number } | null = null;
  let paused = false;
  const keys = new Set<string>();

  const placeEl = (el: HTMLElement, x: number, y: number) => (el.style.transform = `translate3d(${x}px, ${y}px, 0)`);
  function stickOff() {
    stick.active = false;
    stick.id = -1;
    stick.x = stick.y = 0;
    stickEls.base.classList.remove("is-on");
    stickEls.knob.classList.remove("is-on");
  }

  function tapAt(sx: number, sy: number) {
    if (paused) return;
    /* 建物を押したら、その入口の前まで歩く（面は変わらない。札のボタンが出るだけ） */
    let hit: string | null = null;
    let best = -Infinity;
    for (const h of hitSprites) {
      if (!h.s.visible) continue;
      const b = h.s.getBounds();
      const padX = b.width * 0.12;
      if (sx >= b.x + padX && sx <= b.x + b.width - padX && sy >= b.y && sy <= b.y + b.height) {
        /* 重なっていたら手前（足元が下）のもの */
        const z = h.s.parent === things ? h.s.zIndex : (h.s.parent?.zIndex ?? 0);
        if (z > best) {
          best = z;
          hit = h.spot;
        }
      }
    }
    if (hit) {
      walkTo(hit);
    } else {
      const p = toWorld(sx, sy);
      goTo(p.x, p.y);
    }
    const p = toWorld(sx, sy);
    ripple.position.set(p.x, p.y);
    rippleT = 0;
  }

  function down(e: PointerEvent) {
    if (e.button > 0) return;
    surface.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), x0: e.clientX, y0: e.clientY });
    if (pointers.size === 2) {
      /* 指2本: 寄せ引き。ジョイスティックはやめる */
      stickOff();
      const [a, b] = [...pointers.values()];
      pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: cam.zoom };
      return;
    }
    if (pointers.size > 2 || paused) return;
    const r = surface.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (e.pointerType !== "mouse" && x < r.width / 2) {
      stick.id = e.pointerId;
      stick.ox = x;
      stick.oy = y;
      stick.t0 = performance.now();
      stick.moved = false;
      stick.active = true;
      placeEl(stickEls.base, x, y);
      placeEl(stickEls.knob, x, y);
      stickEls.base.classList.add("is-on");
      stickEls.knob.classList.add("is-on");
    }
  }
  function move(e: PointerEvent) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      cam.zoom = cam.goal = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, (pinch.z0 * d) / pinch.d0));
      return;
    }
    if (e.pointerId !== stick.id) return;
    const r = surface.getBoundingClientRect();
    let dx = e.clientX - r.left - stick.ox;
    let dy = e.clientY - r.top - stick.oy;
    const d = Math.hypot(dx, dy);
    if (d > TAP_SLOP) stick.moved = true;
    if (d > STICK_R) {
      dx *= STICK_R / d;
      dy *= STICK_R / d;
    }
    placeEl(stickEls.knob, stick.ox + dx, stick.oy + dy);
    const m = Math.min(d, STICK_R) / STICK_R;
    const s = m < STICK_DZ ? 0 : (m - STICK_DZ) / (1 - STICK_DZ);
    stick.x = m ? (dx / STICK_R / m) * s : 0;
    stick.y = m ? (dy / STICK_R / m) * s : 0;
    if (s > 0) { me.target = null; me.path = []; }
  }
  function up(e: PointerEvent) {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pinch) {
      if (pointers.size < 2) {
        pinch = null;
        cam.goal = nearestZoom(cam.zoom);
      }
      return;
    }
    if (!p) return;
    const quick = performance.now() - p.t < TAP_MS && Math.hypot(p.x - p.x0, p.y - p.y0) < TAP_SLOP;
    const wasStick = e.pointerId === stick.id;
    if (wasStick) stickOff();
    if (quick && e.type === "pointerup") {
      const r = surface.getBoundingClientRect();
      tapAt(p.x - r.left, p.y - r.top);
    }
  }
  let wheelTimer = 0;
  function wheel(e: WheelEvent) {
    e.preventDefault();
    cam.zoom = cam.goal = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, cam.zoom * Math.exp(-e.deltaY * 0.0015)));
    clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(() => (cam.goal = nearestZoom(cam.zoom)), 200);
  }
  const KEYMAP: Record<string, string> = {
    KeyW: "up",
    ArrowUp: "up",
    KeyS: "down",
    ArrowDown: "down",
    KeyA: "left",
    ArrowLeft: "left",
    KeyD: "right",
    ArrowRight: "right",
  };
  function keydown(e: KeyboardEvent) {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || editable(e.target)) return;
    const k = KEYMAP[e.code];
    if (k) {
      e.preventDefault();
      if (paused) return;
      keys.add(k);
      me.target = null;
      me.path = [];
      return;
    }
    if (e.code === "Enter" || e.code === "Space") {
      /* 決めるボタン（いま出ている札）を押す。押せるものにフォーカスがあるときはそちらに任せる */
      const t = e.target as HTMLElement | null;
      if (t && t.closest("button, a")) return;
      e.preventDefault();
      if (!paused && focus) ev.onAction();
      return;
    }
    if (e.key === "-" || e.key === "+" || e.key === "=") {
      const i = ZOOMS.indexOf(nearestZoom(cam.goal) as (typeof ZOOMS)[number]);
      cam.goal = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + (e.key === "-" ? -1 : 1)))];
    }
  }
  function keyup(e: KeyboardEvent) {
    const k = KEYMAP[e.code];
    if (k) keys.delete(k);
  }
  const blur = () => keys.clear();
  const noMenu = (e: Event) => e.preventDefault();
  surface.addEventListener("pointerdown", down);
  surface.addEventListener("pointermove", move);
  surface.addEventListener("pointerup", up);
  surface.addEventListener("pointercancel", up);
  surface.addEventListener("wheel", wheel, { passive: false });
  surface.addEventListener("contextmenu", noMenu);
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("blur", blur);

  /* ------------------------------------------------------------ 歩く */

  function walkTo(id: string) {
    const s = SPOTS.find((x) => x.id === id);
    if (s) goTo(s.x, s.y);
  }

  /* 道さがし。島を 24 単位の升に切り、歩ける升だけをつないで最短を探す（A*）。
     まっすぐ行けるところは升を飛ばす（見通しの効く点まで一直線）。
     押したところ・案内の行き先が木や建物の向こうでも、回りこんで着く */
  const CELL = 24;
  const GW = Math.ceil(WORLD.w / CELL);
  const GH = Math.ceil(WORLD.h / CELL);
  const clearOf = (x: number, y: number, pad: number) =>
    walkable(x, y) && obstacles.every((o) => Math.hypot(x - o.x, (y - o.y) * 2) >= o.r + pad);
  const free = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) free[j * GW + i] = clearOf((i + 0.5) * CELL, (j + 0.5) * CELL, 8) ? 1 : 0;
  const cellOf = (x: number, y: number) => [Math.max(0, Math.min(GW - 1, Math.floor(x / CELL))), Math.max(0, Math.min(GH - 1, Math.floor(y / CELL)))];
  function nearestFree(i: number, j: number): number | null {
    for (let r = 0; r < 12; r++) {
      let best: number | null = null;
      let bd = Infinity;
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const a = i + di;
          const b = j + dj;
          if (a < 0 || b < 0 || a >= GW || b >= GH || !free[b * GW + a]) continue;
          const d = di * di + dj * dj;
          if (d < bd) {
            bd = d;
            best = b * GW + a;
          }
        }
      }
      if (best !== null) return best;
    }
    return null;
  }
  /** a から b が升の上で見通せるか。両端の1升ぶんは見ない（入口の前は建物に近い） */
  const sees = (ax: number, ay: number, bx: number, by: number) => {
    const d = Math.hypot(bx - ax, by - ay);
    const n = Math.ceil(d / 8);
    for (let k = 1; k < n; k++) {
      const t = k / n;
      if (t * d < CELL || (1 - t) * d < CELL) continue;
      const i = Math.floor((ax + (bx - ax) * t) / CELL);
      const j = Math.floor((ay + (by - ay) * t) / CELL);
      if (i < 0 || j < 0 || i >= GW || j >= GH || !free[j * GW + i]) return false;
    }
    return true;
  };
  function plan(tx: number, ty: number): { x: number; y: number }[] {
    if (sees(me.x, me.y, tx, ty)) return [{ x: tx, y: ty }];
    const [si, sj] = cellOf(me.x, me.y);
    const [ti, tj] = cellOf(tx, ty);
    const start = free[sj * GW + si] ? sj * GW + si : nearestFree(si, sj);
    const goal = free[tj * GW + ti] ? tj * GW + ti : nearestFree(ti, tj);
    if (start === null || goal === null) return [{ x: tx, y: ty }];
    const g = new Float32Array(GW * GH).fill(Infinity);
    const from = new Int32Array(GW * GH).fill(-1);
    const shut = new Uint8Array(GW * GH);
    const gx = goal % GW;
    const gy = Math.floor(goal / GW);
    const h = (c: number) => Math.hypot((c % GW) - gx, Math.floor(c / GW) - gy);
    /* 開いた升の山（小さな二分ヒープ） */
    const heap: [number, number][] = [];
    const push = (f: number, c: number) => {
      heap.push([f, c]);
      let k = heap.length - 1;
      while (k > 0) {
        const up = (k - 1) >> 1;
        if (heap[up][0] <= heap[k][0]) break;
        [heap[up], heap[k]] = [heap[k], heap[up]];
        k = up;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let k = 0;
        for (;;) {
          const l = k * 2 + 1;
          const r = l + 1;
          let m = k;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]];
          k = m;
        }
      }
      return top[1];
    };
    g[start] = 0;
    push(h(start), start);
    while (heap.length) {
      const c = pop();
      if (c === goal) break;
      if (shut[c]) continue;
      shut[c] = 1;
      const ci = c % GW;
      const cj = Math.floor(c / GW);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const a = ci + di;
          const b = cj + dj;
          if (a < 0 || b < 0 || a >= GW || b >= GH) continue;
          const nc = b * GW + a;
          if (!free[nc] || shut[nc]) continue;
          /* 角を斜めに切らない（木の幹をかすめない） */
          if (di && dj && (!free[cj * GW + a] || !free[b * GW + ci])) continue;
          const ng = g[c] + (di && dj ? Math.SQRT2 : 1);
          if (ng < g[nc]) {
            g[nc] = ng;
            from[nc] = c;
            push(ng + h(nc), nc);
          }
        }
      }
    }
    if (from[goal] === -1 && goal !== start) return [{ x: tx, y: ty }];
    const cells: { x: number; y: number }[] = [];
    for (let c = goal; c !== -1 && c !== start; c = from[c]) cells.push({ x: ((c % GW) + 0.5) * CELL, y: (Math.floor(c / GW) + 0.5) * CELL });
    cells.reverse();
    const end = free[tj * GW + ti] ? { x: tx, y: ty } : cells[cells.length - 1] ?? { x: tx, y: ty };
    if (free[tj * GW + ti]) cells.push(end);
    /* 見通しの効く点まで飛ばす */
    const out: { x: number; y: number }[] = [];
    let ax = me.x;
    let ay = me.y;
    let k = 0;
    while (k < cells.length) {
      let far = k;
      for (let m = cells.length - 1; m > k; m--) {
        if (sees(ax, ay, cells[m].x, cells[m].y)) {
          far = m;
          break;
        }
      }
      out.push(cells[far]);
      ax = cells[far].x;
      ay = cells[far].y;
      k = far + 1;
    }
    return out;
  }
  function goTo(x: number, y: number) {
    me.path = plan(x, y);
    me.target = me.path.shift() ?? null;
    me.stuck = 0;
  }

  /** 当たりから押し出す。足元の楕円（奥行きぶん縦をつぶす） */
  function resolve(x: number, y: number) {
    for (const o of obstacles) {
      const dx = x - o.x;
      const dy = (y - o.y) * 2;
      const d = Math.hypot(dx, dy);
      if (d < o.r && d > 0.001) {
        x = o.x + (dx / d) * o.r;
        y = o.y + (dy / d) * o.r * 0.5;
      }
    }
    return { x, y };
  }

  function stepMe(dt: number) {
    let dx = 0;
    let dy = 0;
    let speed = WALK_SPEED;
    if (!paused && stick.active && (stick.x || stick.y)) {
      const m = Math.hypot(stick.x, stick.y);
      dx = stick.x / m;
      dy = stick.y / m;
      speed = WALK_SPEED * Math.min(1, 0.35 + m * 0.8);
    } else if (!paused && keys.size) {
      dx = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
      dy = (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0);
      const m = Math.hypot(dx, dy);
      if (m) {
        dx /= m;
        dy /= m;
      }
    } else if (me.target) {
      const tx = me.target.x - me.x;
      const ty = me.target.y - me.y;
      const d = Math.hypot(tx, ty);
      if (d < (me.path.length ? 14 : 6)) me.target = me.path.shift() ?? null;
      else {
        dx = tx / d;
        dy = ty / d;
        speed = me.path.length ? WALK_SPEED : Math.min(WALK_SPEED, d / dt);
      }
    }
    const moving = !!(dx || dy);
    if (moving) {
      const step = speed * dt;
      let nx = me.x + dx * step;
      let ny = me.y + dy * step;
      if (!walkable(nx, ny)) {
        /* 縁に沿ってすべる */
        if (walkable(nx, me.y)) ny = me.y;
        else if (walkable(me.x, ny)) nx = me.x;
        else {
          nx = me.x;
          ny = me.y;
        }
      }
      const p = resolve(nx, ny);
      if (!walkable(p.x, p.y)) {
        p.x = me.x;
        p.y = me.y;
      }
      const gone = Math.hypot(p.x - me.x, p.y - me.y);
      if (me.target && gone < step * 0.2) {
        me.stuck += dt;
        if (me.stuck > 0.35) {
          me.target = null;
          me.path = [];
        }
      } else me.stuck = 0;
      me.x = p.x;
      me.y = p.y;
      /* 向き。斜めでは今の向きを保つ（`AyatoSprite.tsx` の TURN と同じ考え） */
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      const want: Dir = ax * (me.dir === "side" ? 1 : 1.3) >= ay * (me.dir === "side" ? 1.3 : 1) ? "side" : dy > 0 ? "front" : "back";
      me.dir = want;
      if (want === "side") me.left = dx < 0;
    }
    me.walking = moving;
    me.walkT = moving ? me.walkT + dt : 0;
    avatar.position.set(me.x, me.y);
    avatar.zIndex = me.y + 0.5;
    shadow.position.set(me.x, me.y);
    const f = frames[me.dir];
    if (f.length) {
      const i = moving ? Math.floor(me.walkT / 0.125) % AYATO_WALK_FRAMES : AYATO_WALK_REST;
      fig.texture = f[i];
      fig.y = moving && (i === 1 || i === 3) ? -AYATO_WALK_LIFT * figK : 0;
    }
    /* 横の段は左向きの絵。右へは反転する。正面・背中は反転しない */
    body.scale.x = me.dir === "side" && !me.left ? -1 : 1;
    /* 背中を見せているときは、持った料理を体の向こうへ */
    body.setChildIndex(held, me.dir === "back" ? 0 : body.children.length - 1);
  }

  function stepFolk(dt: number, t: number) {
    const r = rng(Math.floor(t * 10));
    for (const f of folk) {
      if (f.wait > 0) {
        f.wait -= dt;
        f.s.texture = f.idle;
        if (f.wait <= 0) {
          const a = r() * Math.PI * 2;
          const d = 40 + r() * 110;
          const nx = f.x + Math.cos(a) * d;
          const ny = f.y + Math.sin(a) * d * 0.6;
          if (walkable(nx, ny) && obstacles.every((o) => Math.hypot(nx - o.x, (ny - o.y) * 2) > o.r + 10)) {
            f.tx = nx;
            f.ty = ny;
          } else f.wait = 0.5;
        }
        continue;
      }
      const dx = f.tx - f.x;
      const dy = f.ty - f.y;
      const d = Math.hypot(dx, dy);
      if (d < 3) {
        f.wait = 1.5 + r() * 3.5;
        continue;
      }
      const step = Math.min(d, 54 * dt);
      f.x += (dx / d) * step;
      f.y += (dy / d) * step;
      f.s.position.set(f.x, f.y);
      f.s.zIndex = f.y;
      f.s.texture = Math.floor(t * 4) % 2 ? f.a : f.b;
      f.s.scale.x = dx < 0 ? f.k : -f.k;
    }
  }

  /* ------------------------------------------------------------ 近づいた遊び場 */

  let focus: string | null = null;
  function stepFocus() {
    let best: string | null = null;
    let bestD = Infinity;
    for (const s of SPOTS) {
      const reach = s.kind === "kitchen" ? REACH_KITCHEN : REACH;
      const d = Math.hypot(me.x - s.x, (me.y - s.y) * 1.4);
      if (d < reach && d < bestD) {
        bestD = d;
        best = s.id;
      }
    }
    if (best !== focus) {
      focus = best;
      ev.onFocus(best);
    }
  }

  /* ------------------------------------------------------------ 毎フレーム */

  let raf = 0;
  let last = performance.now();
  let alive = true;
  let ready = false;
  let tick = 0;

  function frame(now: number) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    stepMe(dt);
    stepFolk(dt, t);
    stepFocus();

    /* 寄せ引き: 指を離したら段へ寄る */
    if (!pinch && Math.abs(cam.goal - cam.zoom) > 0.001) cam.zoom += (cam.goal - cam.zoom) * (1 - Math.exp(-dt * 10));
    cam.scale = baseScale() * cam.zoom;
    /* 追いかけ。止まれば追いつききる */
    const k = 1 - Math.exp(-dt * 12);
    cam.x += (me.x - cam.x) * k;
    cam.y += (me.y - cam.y) * k;
    if (Math.abs(me.x - cam.x) < 0.3 && Math.abs(me.y - cam.y) < 0.3) {
      cam.x = me.x;
      cam.y = me.y;
    }
    clampCam();
    world.scale.set(cam.scale);
    world.position.set(
      Math.round((vw() / 2 - cam.x * cam.scale) * res) / res,
      Math.round((vh() * FOOT - cam.y * cam.scale) * res) / res,
    );

    /* 用事の印（半秒に1回見れば足りる） */
    if ((tick++ & 15) === 0 && view) {
      const sn = serverNow();
      for (const st of stoves.values()) {
        const busy = st.open && st.endsAt !== null;
        const done = busy && st.endsAt! <= sn;
        if (st.fire) st.fire.visible = busy && !done;
        st.bubble.visible = done && st.bubbleDish.texture !== Texture.EMPTY;
        st.smoke.visible = busy && !done;
      }
      const away = !!view.errand && view.errand.endsAt > sn;
      const back = !!view.errand && view.errand.endsAt <= sn;
      if (birdHome) birdHome.visible = !view.errand;
      if (birdBack) birdBack.visible = back;
      birdBubble.visible = back;
      void away;
    }
    for (const st of stoves.values()) {
      if (st.bubble.visible) st.bubble.pivot.y = Math.sin(t * 3) * 3;
      if (st.smoke.visible) {
        st.smoke.clear();
        for (let i = 0; i < 3; i++) {
          const p = (t * 0.6 + i / 3) % 1;
          st.smoke.circle(Math.sin(p * 6 + i) * 5, -30 - p * 46, 5 + p * 8).fill({ color: 0xffffff, alpha: 0.5 * (1 - p) });
        }
      }
    }
    if (birdBubble.visible) birdBubble.pivot.y = Math.sin(t * 3) * 3;
    if (birdBack?.visible) birdBack.pivot.y = Math.sin(t * 4) * 20;

    /* 案内の矢印 */
    const g = view?.guide ? SPOTS.find((s) => s.id === view!.guide) : null;
    guideMark.visible = !!g && focus !== g.id;
    if (g) guideMark.position.set(g.x, g.y - (g.kind === "kitchen" ? 150 : 150) + Math.sin(t * 4) * 6);

    /* 押した印 */
    if (rippleT < 1) {
      rippleT = Math.min(1, rippleT + dt * 2.2);
      ripple.visible = true;
      ripple.clear();
      ripple.ellipse(0, 0, 10 + rippleT * 22, 4 + rippleT * 9).stroke({ width: 3, color: 0xffffff, alpha: 0.85 * (1 - rippleT) });
    } else ripple.visible = false;

    renderer.render(stage);
    if (!ready) {
      ready = true;
      ev.onReady();
    }
    raf = requestAnimationFrame(frame);
  }

  /* 大きさが変わったら描き直す（向き・アドレスバー・キーボード） */
  const ro = new ResizeObserver(() => renderer.resize(vw(), vh()));
  ro.observe(host);
  const vis = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      keys.clear();
    } else if (alive) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  document.addEventListener("visibilitychange", vis);
  cam.scale = baseScale() * cam.zoom;
  clampCam();
  raf = requestAnimationFrame(frame);

  return {
    setView: applyView,
    setPaused(p) {
      paused = p;
      if (p) {
        keys.clear();
        stickOff();
        me.target = null;
        me.path = [];
      }
    },
    walkTo,
    where: () => ({ x: me.x, y: me.y, zoom: cam.zoom }),
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", vis);
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", up);
      surface.removeEventListener("wheel", wheel);
      surface.removeEventListener("contextmenu", noMenu);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      clearTimeout(wheelTimer);
      stage.destroy({ children: true });
      for (const t of tex.values()) t.destroy(true);
      for (const t of groundTex) t.destroy(true);
      renderer.destroy();
      canvas.remove();
    },
  };
}
