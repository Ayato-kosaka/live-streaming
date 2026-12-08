/**
 * **遊ぶ島の描き手。** Pixi（WebGL）の1枚の canvas に、地面・建物・住人・遊ぶ人を描き、
 * 歩く・カメラ・寄せ引き・近づいた遊び場を、毎フレームの手続き1本で回す。
 *
 * 島ごとに違うもの（並び・家・飾り・予定地の区画）は定義（`islands/*.ts`）から読む。
 * ここは全部の島で同じ（`docs/island-game.md` G-10）。
 *
 * ## React の外で動く
 *
 * 毎フレームの位置は React の state を通さない（`docs/island-design.md`「動きは React の外で」）。
 * React に知らせるのは**変わったときだけ**——近づいた遊び場が替わった（`onFocus`）、
 * 描き終わった（`onReady`）、決めるボタンが押された（`onAction`）、押した建物に着いた（`onArrive`）。
 *
 * ## 表紙の島そのものなので、ページの送りを奪わない（G-80）
 *
 * - **島の上は縦に払えばページが動く**（受ける面は `touch-action: pan-y`）。島が受けるのは
 *   「押した」（指が動かずに離れた）だけ。押したところへ歩き、建物なら入口の前まで歩いて着いたら知らせる
 * - **ジョイスティックはいつも同じ場所に見えていて、そこだけが指を取る**（`touch-action: none`）
 * - **キーボードは島を押してから**。島（`keys` の要素）に焦点があるときだけ矢印・WASD で歩く。
 *   焦点が無ければ、矢印キーはページを送る（表紙の島の d1e595c と同じ決まり）
 * - ホイールと指2本は受けない（ページの送りと拡大のまま）。寄せ引きはボタンで、決まった段だけ（G-82）
 *
 * ## カメラ（G-82・歩く島の4原則）
 *
 * 主人公は画面の決まった場所（横のまん中、縦の `FOOT`）に居て、動くのは世界のほう。
 * 島の端（世界の端）でだけカメラが止まり、主人公が寄る。
 * 寄りの倍率は「画面の横幅に主人公が何人ぶん入るか」（表紙の島と同じ 5.6人）に段を掛ける。
 *
 * ## 最初の1枚（G-83）
 *
 * `poster` を渡すと、降り立ったときのカメラで町だけを描いた1枚を作る（住人・案内なし）。
 * 表紙はこの絵を先に出し、描き手が届いたら同じ位置に重ねて入れ替える（`tools/sprites/gameposter.mjs`）。
 */

import { CanvasSource, Container, Graphics, ImageSource, Rectangle, Sprite, Texture, autoDetectRenderer, type Renderer } from "pixi.js";

import { PLACES } from "@/components/island/layout";
import { PLOTS, STOVES, type Wear } from "@/content/game";
import { charBox, charPlace } from "@/content/characterBox";
import { charImg } from "@/lib/charImg";
import { containIn, heldRect, type Held } from "@/lib/held";
import {
  AYATO_WALK_FH,
  AYATO_WALK_FRAMES,
  AYATO_WALK_FW,
  AYATO_WALK_LIFT,
  AYATO_WALK_REST,
  AYATO_WALK_ROW,
  AYATO_WALK_SRC,
} from "@/lib/ayatoArt";
import { ART, FIGURE_W, houseArt, plotArt, sceneDish, spriteArt, stoveArt, type Art } from "./art";
import { GROUND_RES, paintGround } from "./ground";
import type { Figure } from "./look";
import { storeKey } from "./local";
import { ACROSS, AVATAR_H, FOOT, PHONE_MAX, REACH, REACH_KITCHEN, SPAN_H, WALK_SPEED, makeGeo } from "./layout";
import type { FarOut } from "./farLayout";
import type { HouseDef, IslandDef, PosterDef } from "./islands/types";

export { ACROSS, FOOT, SPAN_H };
/** ジョイスティックの半径（画面 px）と、効き始め（割合） */
const STICK_R = 46;
const STICK_DZ = 0.14;
/** 押した指がこれより動かず離れたら「押した」（歩く先を決める） */
const TAP_SLOP = 10;
const TAP_MS = 450;
/** 描き終わりを待つ上限（ミリ秒）。絵が1枚届かなくても、島には入れる */
const READY_MAX_MS = 6000;
/** キャラクターの「描かれた部分」の大きさ（`look.ts` と同じ） */
const CHAR_FIGURE = 46;
/** 島を歩く住人の上限（重さのため。表紙の島の `outToday` と同じ考え） */
export const FOLK_MAX = 10;
/** 札の字の大きさ（ワールド単位）。降り立った段（0.6）のスマホで 15px ほど */
const SIGN_FONT = 15;
/** 工事の動きの長さ（秒）。足場が揺れて、ガチャンガチャンのあとに建物が出る */
const BUILD_SEC = 2.2;
const SEEN_KEY = "island-game:built-seen";

export type SceneView = {
  /** 開いているかまどと、その用事（終わる時刻はサーバーの時計） */
  stoves: Record<string, { open: boolean; slug: string | null; endsAt: number | null }>;
  errand: { endsAt: number } | null;
  /** 建った予定地 */
  built: Record<string, boolean>;
  /** 持たせた料理。描いたキャラクターを持つ人だけ（G-28）。ほかは null */
  wear: Wear | null;
  /** サーバーの時計 − 手元の時計（ミリ秒） */
  skew: number;
  /** 案内で指している遊び場 */
  guide: string | null;
};

/**
 * カメラの段（0053。引きと寄りの2つだけ。G-82）。持ち主は島の枠（`GameLive.tsx`）で、いつも引きで始める。
 * 描き手は頼まれた段へ動き、動きの始めと終わりを `onMode` で返す
 */
export type Mode = "far" | "near";

export type SceneEvents = {
  onFocus: (spot: string | null) => void;
  onReady: () => void;
  onAction: () => void;
  /** 押した建物・遊び場の前に着いた */
  onArrive: (spot: string) => void;
  /** @deprecated 寄せ引きの段が替わった（いまの段・段の数）。+/− を無くすときに消す（interaction.md 5章） */
  onZoom?: (i: number, n: number) => void;
  /** 段の切り替えの始めと終わり（`setMode` で頼まれた段。同じ段なら出ない） */
  onMode: (mode: Mode, phase: "start" | "end") => void;
  /** 引きで遊びの場所・予定地・ツリーを押した。"kitchen" | "market" | "recipe" | "errand" | "plot:<id>" | "square" */
  onFarPick: (spot: string) => void;
  /** 寄りで話せる近さの住人が替わった（居なくなったら null）。引きでは出さない */
  onFolk: (near: { icon: string } | null) => void;
  /** 主人公の足元（ワールド単位）。動いたときだけ、4Hz まで（島をながめるボタンの点） */
  onMove: (x: number, y: number) => void;
};

/** 島を歩く住人1人。`held` は持たせている料理（決定の記録 0049） */
export type FolkIn = { icon: string; held: Held | null };

export type SceneOpts = {
  def: IslandDef;
  /** 絵の canvas を入れる箱（大きさ = 島の枠） */
  host: HTMLElement;
  /** 押した・離したを受ける面（`touch-action: pan-y`） */
  surface: HTMLElement;
  /** キーボードを受ける要素（焦点があるときだけ歩く） */
  keys: HTMLElement;
  /** いつも同じ場所に居るジョイスティック（台と玉） */
  stick: { base: HTMLElement; knob: HTMLElement };
  folk: FolkIn[];
  /** 最初の1枚を作るとき（住人・案内を描かず、この範囲だけを描く） */
  poster?: PosterDef;
  ev: SceneEvents;
};

export type Scene = {
  setView: (v: SceneView) => void;
  /** 遊ぶ人の姿を替える（`look.ts` の `figureOf`） */
  setLook: (f: Figure) => void;
  /** 住人の持たせている料理が届いたら差し替える */
  setHeld: (m: Map<string, Held>) => void;
  /** 板が開いているあいだは歩かない */
  setPaused: (p: boolean) => void;
  /** その遊び場の前まで歩く。`arrive` なら着いたときに `onArrive` */
  walkTo: (spot: string, arrive?: boolean) => void;
  /** 島の枠の中の点を押したのと同じ（描き手が届く前に押された1回を、届いてから渡す） */
  tapAt: (sx: number, sy: number) => void;
  /** @deprecated 寄せ引きを1段。+/− を無くすときに消す（interaction.md 5章）。呼ぶ側は `zoomBy?.()` で */
  zoomBy?: (d: 1 | -1) => void;
  /**
   * 段を替える（同じ段なら何もしない）。寄りへは `at`（遊び場の鍵）の立つ所へ**移して**（歩かせない）降ろす。
   * `instant` は動きなし（動きを減らす設定・眠りから起きた直後）
   */
  setMode: (mode: Mode, opt?: { at?: string; instant?: boolean }) => void;
  /** 引きの解（`farLayout`）。引きのカメラはこれに合わせる */
  setFar: (out: FarOut) => void;
  /** その住人と話す（止めてこちらを向かせ、カメラを2人のまん中へ）。null で話し終わる */
  talk: (icon: string | null) => void;
  /** 主人公の足元（ワールド単位）・段・倍率（px/単位）。確かめる道具のため */
  where: () => { x: number; y: number; mode: Mode; s: number; look: string | null };
  /** 確かめる道具だけが使う: その場へ移り、倍率 s（px/単位）で見る（島ぜんぶを1枚に撮る） */
  peek: (x: number, y: number, s: number) => void;
  /** 最初の1枚の絵（PNG の data URL）。`poster` のときだけ */
  posterPng: () => string | null;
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

function readSeenBuilt(island: string): Set<string> {
  try {
    const v = JSON.parse(window.localStorage.getItem(`${storeKey(SEEN_KEY)}:${island}`) ?? "[]");
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}
function saveSeenBuilt(island: string, s: Set<string>) {
  try {
    window.localStorage.setItem(`${storeKey(SEEN_KEY)}:${island}`, JSON.stringify([...s]));
  } catch {
    /* 残せない端末では、次も工事から見せる */
  }
}

/** 島の札の字（ページと同じ丸ゴシック。島で焼いていない字は端末の丸ゴシックへ落ちる） */
function signFont(px: number) {
  const body = getComputedStyle(document.documentElement).getPropertyValue("--font-body").trim();
  return `800 ${px}px ${body || "sans-serif"}`;
}

export async function createScene(opts: SceneOpts): Promise<Scene> {
  const { def, host, surface, keys: keyEl, stick: stickEls, ev } = opts;
  const poster = opts.poster ?? null;
  const geo = makeGeo(def);
  const { walkable, onLand, inRiver, riverY, spots, stoveAt, plotAt, spareLots, kitchenGate } = geo;
  const WORLD = def.world;
  const SQUARE = def.square;

  const vw = () => (poster ? Math.round(poster.w * poster.res) : host.clientWidth || window.innerWidth);
  const vh = () => (poster ? Math.round(poster.h * poster.res) : host.clientHeight || window.innerHeight);
  const res = poster ? 1 : Math.min(window.devicePixelRatio || 1, 2);

  const renderer: Renderer = await autoDetectRenderer({
    preference: "webgl",
    width: vw(),
    height: vh(),
    resolution: res,
    autoDensity: !poster,
    antialias: false,
    background: "#3aa8c8",
    preserveDrawingBuffer: !!poster,
    /* 当たり・字・読み上げの仕組みは使わない（押すのは DOM で受ける）。読まずに済ませる */
    skipExtensionImports: true,
  });
  const canvas = renderer.canvas as HTMLCanvasElement;
  canvas.className = "play-canvas";
  host.prepend(canvas);

  /* ------------------------------------------------------------ カメラの物差し */

  const ZOOMS = def.zooms;
  function baseScale() {
    if (poster) return poster.res;
    const w = vw();
    const h = vh();
    const byW = w / (FIGURE_W * ACROSS);
    return w < PHONE_MAX ? byW : Math.min(byW, h / SPAN_H);
  }
  /** いちばん寄せたとき、ワールド1単位が画面の何画素になるか（絵を縮める上限） */
  const pxMax = poster ? poster.res : baseScale() * Math.max(...ZOOMS) * 1.1 * res;

  /* ------------------------------------------------------------ 絵を読む */

  const tex = new Map<string, Texture>();
  /** 読んだときに縮めた割合（1 なら元のまま）。置くときに戻す */
  const shrink = new Map<string, number>();
  const loading = new Map<string, Promise<Texture | null>>();
  const owned: Texture[] = [];

  /**
   * 絵を1枚読む。`k` はその絵をいちばん大きく使うときの縮尺（1px あたりのワールド単位）。
   * 絵の寸法で決まるとき（姿）は、元の絵の高さ（px）から縮尺を出す関数で渡す
   */
  function need(url: string, k: number | ((px: number) => number)): Promise<Texture | null> {
    const had = tex.get(url);
    if (had) return Promise.resolve(had);
    const wait = loading.get(url);
    if (wait) return wait;
    const p = loadImage(url).then((img) => {
      if (!img) return null;
      const kk = typeof k === "number" ? k : k(img.naturalHeight);
      const f = Math.min(1, kk * pxMax * 1.1);
      let t: Texture;
      if (f < 0.8) {
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.naturalWidth * f));
        cv.height = Math.max(1, Math.round(img.naturalHeight * f));
        const c = cv.getContext("2d")!;
        c.imageSmoothingQuality = "high";
        c.drawImage(img, 0, 0, cv.width, cv.height);
        t = new Texture({ source: new CanvasSource({ resource: cv, autoGenerateMipmaps: true }) });
        shrink.set(url, cv.width / img.naturalWidth);
      } else {
        t = new Texture({ source: new ImageSource({ resource: img, autoGenerateMipmaps: true }) });
      }
      owned.push(t);
      tex.set(url, t);
      return t;
    });
    loading.set(url, p);
    return p;
  }
  const needArt = (a: Art) => need(a.src, a.k);

  const houses: [string, HouseDef][] = [...Object.entries(def.town), ["recipe", def.recipe]];
  const propArt = (p: NonNullable<HouseDef["prop"]>) => spriteArt(p.sprite, p.h);

  /* 町の絵と飾りは、はじめに全部読む。かまど・予定地・料理・姿は、使うときに読む */
  {
    const first: Promise<unknown>[] = [];
    const seen = new Set<string>();
    const add = (a: Art) => {
      if (seen.has(a.src)) return;
      seen.add(a.src);
      first.push(needArt(a));
    };
    const used = new Set<string>([
      ...def.ground.map((g) => g.art),
      ...def.decor.map((d) => d.art),
      ...def.trees.kinds,
      ...def.trees.smallKinds,
      "rock-a",
      "rock-b",
      "errand-post",
      "errand-bird",
      "errand-bird-fly",
      "signpost-flags",
      "sit-a",
      "sit-b",
    ]);
    for (const k of used) if (ART[k]) add(ART[k]);
    for (const [, h] of houses) {
      add(houseArt(h.sprite, h.h));
      if (h.prop && !h.prop.sprite.startsWith("@")) add(propArt(h.prop));
    }
    first.push(need(AYATO_WALK_SRC, 1));
    /* 札の字は、ページの字が届いてから焼く（届く前に焼くと、端末の字で固まる） */
    first.push(
      Promise.race([document.fonts?.load(signFont(SIGN_FONT * 2), "冒険の入口レシピ屋予定地") ?? Promise.resolve(), new Promise((ok) => setTimeout(ok, 1500))]),
    );
    await Promise.all(first);
  }

  /* ------------------------------------------------------------ 舞台 */

  const stage = new Container();
  const world = new Container();
  stage.addChild(world);
  /* 地面は1枚に描いて、4枚に切って貼る。1枚のままだと 2400px になり、
     古い端末の上限（2048px）を越える */
  {
    const full = paintGround(geo);
    const tw = Math.ceil(full.width / 2);
    const th = Math.ceil(full.height / 2);
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 2; i++) {
        const cv = document.createElement("canvas");
        cv.width = Math.min(tw, full.width - i * tw);
        cv.height = Math.min(th, full.height - j * th);
        cv.getContext("2d")!.drawImage(full, -i * tw, -j * th);
        const t = new Texture({ source: new CanvasSource({ resource: cv }) });
        owned.push(t);
        const g = new Sprite(t);
        g.position.set((i * tw) / GROUND_RES, (j * th) / GROUND_RES);
        g.scale.set(1 / GROUND_RES);
        world.addChild(g);
      }
    }
    full.width = full.height = 0;
  }
  /** 平らな地面の絵（石だたみ・敷石・水路）。人や物より必ず下 */
  const flat = new Container();
  world.addChild(flat);
  /** 足元の影・押した印。物より下 */
  const under = new Container();
  world.addChild(under);
  /** 物。足元の y で奥から手前へ並べる */
  const things = new Container();
  things.sortableChildren = true;
  world.addChild(things);
  /** 吹き出し・案内の矢印・工事の土ぼこり。物より上 */
  const over = new Container();
  world.addChild(over);

  const obstacles: Ob[] = [...def.blocks];
  /** 押したらその遊び場へ歩く、絵の範囲 */
  const hitSprites: { spot: string; s: Container }[] = [];
  /** 案内の矢印を出す高さ（遊び場の鍵 → 矢印の足元の y） */
  const markY = new Map<string, number>();

  /** 絵の縮尺どおりに、足元を (x, y) に合わせて置く */
  function fit(s: Sprite, art: Art, flip = false) {
    const f = shrink.get(art.src) ?? 1;
    const k = art.k / f;
    s.anchor.set(art.foot[0], art.foot[1]);
    s.scale.set(flip ? -k : k, k);
  }
  function place(art: Art, x: number, y: number, opt: { flip?: boolean; parent?: Container; z?: number } = {}): Sprite | null {
    const t = tex.get(art.src);
    if (!t) return null;
    const s = new Sprite(t);
    fit(s, art, opt.flip);
    s.position.set(x, y);
    s.zIndex = opt.z ?? y;
    (opt.parent ?? things).addChild(s);
    return s;
  }
  /** 絵がまだ届いていない置き物。届いたら差し込む（かまど・予定地） */
  function slot(x: number, y: number): Sprite {
    const s = new Sprite(Texture.EMPTY);
    s.position.set(x, y);
    s.zIndex = y;
    things.addChild(s);
    return s;
  }
  const put = (key: string, x: number, y: number, r = 0, spot?: string, flip?: boolean) => {
    const a = ART[key];
    if (!a) return null;
    const s = place(a, x, y, { flip });
    if (r) obstacles.push({ x, y, r });
    if (s && spot) hitSprites.push({ spot, s });
    return s;
  };

  /* ---- 札（板に字）。字は 2D で焼いて1枚の絵にする（Pixi の字の仕組みは読まない） ---- */
  const signRes = Math.max(2, Math.min(4, pxMax * 1.15));
  function signTex(label: string, small = false): { t: Texture; w: number; h: number } {
    const fs = (small ? SIGN_FONT * 0.82 : SIGN_FONT) * signRes;
    const cv = document.createElement("canvas");
    const c0 = cv.getContext("2d")!;
    c0.font = signFont(fs);
    const tw = c0.measureText(label).width;
    const padX = fs * 0.62;
    const bw = Math.ceil(tw + padX * 2);
    const bh = Math.ceil(fs * 1.62);
    const lip = Math.ceil(fs * 0.22);
    cv.width = bw + 4;
    cv.height = bh + lip + 4;
    const c = cv.getContext("2d")!;
    const r = bh * 0.34;
    const rr = (x: number, y: number, w: number, h: number, rad: number) => {
      c.beginPath();
      c.moveTo(x + rad, y);
      c.arcTo(x + w, y, x + w, y + h, rad);
      c.arcTo(x + w, y + h, x, y + h, rad);
      c.arcTo(x, y + h, x, y, rad);
      c.arcTo(x, y, x + w, y, rad);
      c.closePath();
    };
    /* 板の厚み（下の影）→ 板 → ふち → 字。輪郭線は使わず、明るさの差で板を見せる */
    rr(2, 2 + lip, bw, bh, r);
    c.fillStyle = "#9a6735";
    c.fill();
    rr(2, 2, bw, bh, r);
    const g = c.createLinearGradient(0, 2, 0, 2 + bh);
    g.addColorStop(0, "#fbe7bd");
    g.addColorStop(1, "#efcf92");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = Math.max(2, fs * 0.12);
    c.strokeStyle = "#b07a40";
    c.stroke();
    c.font = signFont(fs);
    c.fillStyle = "#5a3818";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(label, 2 + bw / 2, 2 + bh / 2 + fs * 0.04);
    const t = new Texture({ source: new CanvasSource({ resource: cv, autoGenerateMipmaps: true }) });
    owned.push(t);
    return { t, w: cv.width / signRes, h: cv.height / signRes };
  }
  /** 吊り札（家の軒・門の梁から下がる）。足元は札の下ふち */
  function hangSign(label: string, x: number, y: number, z: number, spot?: string): Container {
    const { t, w, h } = signTex(label);
    const box = new Container();
    const rope = new Graphics();
    rope.moveTo(-w * 0.3, -h).lineTo(-w * 0.26, -h - 7).moveTo(w * 0.3, -h).lineTo(w * 0.26, -h - 7);
    rope.stroke({ width: 1.6, color: 0x7a5228 });
    box.addChild(rope);
    const s = new Sprite(t);
    s.anchor.set(0.5, 1);
    s.scale.set(1 / signRes);
    box.addChild(s);
    box.position.set(x, y);
    box.zIndex = z;
    things.addChild(box);
    if (spot) hitSprites.push({ spot, s: box });
    return box;
  }
  /** 立て札（杭2本の上に板）。足元は杭の根もと */
  function standSign(label: string, x: number, y: number, small = false, spot?: string): Container {
    const { t, w, h } = signTex(label, small);
    const box = new Container();
    const legH = small ? 12 : 16;
    const legs = new Graphics();
    for (const lx of [-w * 0.28, w * 0.28]) legs.roundRect(lx - 2.2, -legH - 4, 4.4, legH + 4, 2).fill(0x8a5a2b);
    box.addChild(legs);
    const s = new Sprite(t);
    s.anchor.set(0.5, 1);
    s.scale.set(1 / signRes);
    s.y = -legH;
    box.addChild(s);
    box.position.set(x, y);
    box.zIndex = y;
    things.addChild(box);
    obstacles.push({ x, y, r: 8 });
    if (spot) hitSprites.push({ spot, s: box });
    void h;
    return box;
  }

  /* 平らな地面の絵 */
  for (const g of def.ground) {
    const a = ART[g.art];
    if (a) place(a, g.x, g.y, { flip: g.flip, parent: flat });
  }

  /* ---- 家（街の9つの入口とレシピ屋）。その辺にありそうな家に、札と小物1つ（G-37） ---- */
  const labelOf = (id: string) => (id === "recipe" ? "レシピ屋" : PLACES.find((p) => p.id === id)?.label ?? "");
  for (const [id, h] of houses) {
    const spot = id === "recipe" ? "recipe" : `town:${id}`;
    const art = houseArt(h.sprite, h.h);
    const s = place(art, h.x, h.y, { flip: h.flip });
    if (s) hitSprites.push({ spot, s });
    obstacles.push({ x: h.x, y: h.y - 8, r: Math.min(64, art.w * 0.46) });
    const top = h.y - h.h - 2;
    hangSign(labelOf(id), h.x, top, h.y + 0.2, spot);
    markY.set(spot, top - 34);
    if (h.prop) {
      if (h.prop.sprite === "@antenna") {
        /* 配信の塔の屋根に、細いアンテナ（絵を1枚読まずに描く） */
        const g = new Graphics();
        const ax = h.x + (h.flip ? 10 : -10);
        g.moveTo(ax, top + 18).lineTo(ax, top - h.prop.h + 18).stroke({ width: 3, color: 0x8b8f9c });
        g.moveTo(ax - 9, top - h.prop.h + 30).lineTo(ax + 9, top - h.prop.h + 30).stroke({ width: 2.4, color: 0x8b8f9c });
        g.circle(ax, top - h.prop.h + 16, 3.4).fill(0xff6b5a);
        g.zIndex = h.y + 0.1;
        things.addChild(g);
      } else {
        const p = place(propArt(h.prop), h.x + h.prop.dx, h.y + h.prop.dy, { flip: h.prop.flip });
        if (p) hitSprites.push({ spot, s: p });
        obstacles.push({ x: h.x + h.prop.dx, y: h.y + h.prop.dy - 2, r: 12 });
      }
    }
  }

  /* 手で置く飾り（街灯・ベンチ・花箱・ぶどう棚・電球の綱・市場の屋台） */
  for (const d of def.decor) {
    const s = put(d.art, d.x, d.y, d.r ?? 0, d.spot, d.flip);
    /* 噴水の絵（表紙の島から借りた鉢）は水が描かれていないので、鉢の中に水を張る */
    if (s && d.art === "fountain") {
      const top = d.y - s.height * 0.55;
      const w = new Graphics();
      w.ellipse(0, 0, s.width * 0.31, s.height * 0.22).fill(0x5fc3d8);
      w.ellipse(-s.width * 0.04, -s.height * 0.04, s.width * 0.22, s.height * 0.13).fill({ color: 0x9fe3ee, alpha: 0.85 });
      w.ellipse(0, 0, s.width * 0.07, s.height * 0.05).fill({ color: 0xffffff, alpha: 0.9 });
      w.position.set(d.x, top);
      w.zIndex = s.zIndex + 0.01;
      things.addChild(w);
    }
    const posts = def.posts[d.art];
    if (posts) for (const px of posts) obstacles.push({ x: d.x + (d.flip ? -px : px), y: d.y - 4, r: 9 });
  }
  /* ベンチに座っている人（にぎわい。G-36: 人数や進み具合ではない） */
  {
    const benches = def.decor.filter((d) => d.art === "bench");
    const sitters: [number, string][] = [
      [0, "sit-a"],
      [3, "sit-b"],
      [benches.length - 1, "sit-a"],
    ];
    for (const [i, key] of sitters) {
      const b = benches[i];
      if (!b) continue;
      const s = place(ART[key], b.x + (b.flip ? 6 : -6), b.y - 3, { flip: b.flip });
      if (s) s.zIndex = b.y + 0.5;
    }
  }

  /* 橋（川をまたぐ町の木の橋。予定地の「石の橋」とは別のもの）。板を並べて描く（絵を1枚読まない） */
  if (def.bridge && def.river) {
    const bx = def.bridge.x;
    const ry = riverY(bx);
    const half = def.river.half + 16;
    const w = Math.min(def.bridge.half * 1.25, 72);
    const g = new Graphics();
    g.roundRect(-w / 2 + 5, -half + 8, w, half * 2, 8).fill({ color: 0x1d6474, alpha: 0.3 });
    g.roundRect(-w / 2, -half, w, half * 2, 8).fill(0xd3a067);
    for (let y = -half + 7; y < half - 2; y += 8.5) g.rect(-w / 2 + 4, y, w - 8, 1.5).fill({ color: 0x8a5a2b, alpha: 0.5 });
    for (const x of [-w / 2 - 3, w / 2 - 4]) {
      g.roundRect(x, -half - 2, 7, half * 2 + 4, 3).fill(0xa8713c);
      for (const y of [-half, 0, half]) g.roundRect(x - 1.5, y - 10, 10, 13, 3).fill(0x7a5228);
    }
    g.position.set(bx, ry);
    /* 渡っている人より下（人の足元は橋の上の y） */
    g.zIndex = ry - half - 1;
    things.addChild(g);
  }

  /* 遊び場の札（市場・かまどの広場）。家ではないので、立て札と門の梁に */
  standSign("市場", def.market.x + 236, def.market.y + 58, false, "market");
  markY.set("market", def.market.y - 140);
  hangSign("かまどの広場", kitchenGate.x, kitchenGate.y + 12 - 118, kitchenGate.y + 14, "kitchen");
  markY.set("kitchen", def.kitchen.y - 190);

  /* かまど。開いた・閉じたで絵が替わる（1口に1枚ずつ） */
  type StoveV = {
    s: Sprite;
    smoke: Graphics;
    bubble: Container;
    bubbleDish: Sprite;
    dish: string | null;
    open: boolean | null;
    endsAt: number | null;
  };
  const stoves = new Map<string, StoveV>();
  for (const st of STOVES) {
    const at = stoveAt[st.id];
    const s = slot(at.x, at.y);
    hitSprites.push({ spot: "kitchen", s });
    const smoke = new Graphics();
    smoke.position.set(at.x, at.y);
    smoke.visible = false;
    over.addChild(smoke);
    const bubble = new Container();
    const bg = new Graphics();
    bg.circle(0, 0, 19).fill(0xfffdf6);
    bg.poly([-6, 16, 6, 16, 0, 26]).fill(0xfffdf6);
    bubble.addChild(bg);
    const bubbleDish = new Sprite(Texture.EMPTY);
    bubbleDish.anchor.set(0.5);
    bubble.addChild(bubbleDish);
    bubble.position.set(at.x, at.y - 96);
    bubble.visible = false;
    over.addChild(bubble);
    obstacles.push({ x: at.x, y: at.y - 4, r: 30 });
    stoves.set(st.id, { s, smoke, bubble, bubbleDish, dish: null, open: null, endsAt: null });
  }

  /* 冒険の入口（おつかいの小鳥）。行き先の札の立った道しるべと、門の札で「ここから出かける」を見せる */
  const E = def.errand;
  put("errand-post", E.x, E.y, 16, "errand");
  put("signpost-flags", E.x - 58, E.y + 22, 10, "errand");
  hangSign("冒険の入口", E.x - 6, E.y - 112, E.y + 0.3, "errand");
  markY.set("errand", E.y - 150);
  const birdHome = place(ART["errand-bird"], E.x + 44, E.y + 10);
  const birdBack = place(ART["errand-bird-fly"], E.x + 44, E.y + 6);
  if (birdBack) birdBack.visible = false;
  if (birdHome) hitSprites.push({ spot: "errand", s: birdHome });
  const birdBubble = new Graphics();
  birdBubble.circle(0, 0, 13).fill(0xffd34d);
  birdBubble.roundRect(-2.5, -8, 5, 10, 2.5).fill(0x6b4a1f);
  birdBubble.circle(0, 6, 2.6).fill(0x6b4a1f);
  birdBubble.position.set(E.x + 44, E.y - 44);
  birdBubble.visible = false;
  over.addChild(birdBubble);

  /* ---- 予定地の区画。建つまでは杭と縄の空き地、建ったら名所（工事の動きのあとに出る） ---- */
  function stakes(x: number, y: number): Graphics {
    const g = new Graphics();
    const w = 66;
    const top = y - 64;
    const bot = y - 4;
    const pts: [number, number][] = [
      [x - w, bot],
      [x - w + 12, top],
      [x + w - 12, top],
      [x + w, bot],
    ];
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % 4];
      g.moveTo(ax, ay - 9).quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 - 4, bx, by - 9);
    }
    g.stroke({ width: 1.6, color: 0xf3ead6, alpha: 0.95 });
    for (const [px, py] of pts) g.roundRect(px - 2, py - 14, 4, 14, 1.5).fill(0xa8743c);
    g.zIndex = top;
    things.addChild(g);
    return g;
  }
  type PlotV = { s: Sprite; stakes: Graphics; sign: Container; hit: Graphics; built: boolean | null; anim: number; at: { x: number; y: number } };
  const plots = new Map<string, PlotV>();
  for (const p of PLOTS) {
    const at = plotAt[p.id];
    if (!at) continue;
    const s = slot(at.x, at.y);
    const st = stakes(at.x, at.y);
    const sign = standSign("予定地", at.x + 82, at.y + 10, true, `plot:${p.id}`);
    const hit = new Graphics();
    hit.rect(at.x - 84, at.y - 150, 168, 160).fill({ color: 0xffffff, alpha: 0.001 });
    things.addChild(hit);
    hitSprites.push({ spot: `plot:${p.id}`, s: hit });
    hitSprites.push({ spot: `plot:${p.id}`, s });
    obstacles.push({ x: at.x, y: at.y - 10, r: 56 });
    markY.set(`plot:${p.id}`, at.y - 196);
    plots.set(p.id, { s, stakes: st, sign, hit, built: null, anim: -1, at });
  }
  /* まだ予定地の決まっていない区画も、杭と縄だけ張っておく（G-84: 島ぜんぶを先に決める） */
  for (const at of spareLots) {
    stakes(at.x, at.y);
    obstacles.push({ x: at.x, y: at.y - 10, r: 40 });
  }
  const seenBuilt = poster ? new Set<string>() : readSeenBuilt(def.key);
  /** 工事の土ぼこりと、金づちの火花 */
  const dust = new Graphics();
  over.addChild(dust);

  /* 木・茂み・花。種つきで毎回同じ所に。道・遊び場・町・川をよける */
  {
    const T = def.trees;
    const r = rng(T.seed);
    const keep: Ob[] = [
      ...obstacles.map((o) => ({ ...o, r: o.r + 40 })),
      ...spots.map((s) => ({ x: s.x, y: s.y, r: 70 })),
      ...def.decor.map((d) => ({ x: d.x, y: d.y, r: 34 })),
      { x: def.spawn.x, y: def.spawn.y, r: 60 },
    ];
    const cleared = (x: number, y: number, pad: number) =>
      T.clear.some((c) => ((x - c.x) / (c.rx + pad)) ** 2 + ((y - c.y) / (c.ry + pad)) ** 2 < 1);
    const free = (x: number, y: number, pad: number) =>
      !cleared(x, y, pad) &&
      keep.every((o) => Math.hypot(x - o.x, (y - o.y) * 1.3) > o.r + pad) &&
      def.paths.every((p) => nearPath(x, y, p.pts) > p.w / 2 + pad + 12) &&
      (!def.river || Math.abs(y - riverY(x)) > 60 + pad);
    let n = 0;
    for (let i = 0; i < 5000 && n < T.count; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      const x = def.shore.cx + Math.sin(a) * 1150 * d;
      const y = def.shore.cy - Math.cos(a) * 960 * d;
      if (!onLand(x, y, def.sand + 30) || !free(x, y, 26)) continue;
      /* 島のふち（浜の手前）に寄せる。歩く所の近くは庭のように少しだけ */
      const edge = !onLand(x, y, def.sand + 200);
      if (!edge && r() < 0.6) continue;
      put(T.kinds[Math.floor(r() * T.kinds.length)], x, y, 16, undefined, r() < 0.5);
      keep.push({ x, y, r: 44 });
      n++;
    }
    n = 0;
    for (let i = 0; i < 5000 && n < T.small; i++) {
      const x = 200 + r() * (WORLD.w - 400);
      const y = 160 + r() * (WORLD.h - 300);
      if (!onLand(x, y, def.sand + 20) || !free(x, y, 0)) continue;
      const k = T.smallKinds[Math.floor(r() * T.smallKinds.length)];
      put(k, x, y, k.startsWith("bush") ? 14 : 0, undefined, r() < 0.5);
      keep.push({ x, y, r: 22 });
      n++;
    }
    /* 浜の岩 */
    n = 0;
    for (let i = 0; i < 600 && n < T.rocks; i++) {
      const a = r() * Math.PI * 2;
      const x = def.shore.cx + Math.sin(a) * 1100;
      const y = def.shore.cy - Math.cos(a) * 1100 * def.shore.squash;
      const k = r() < 0.4 ? "rock-a" : "rock-b";
      if (!onLand(x, y, 6) || onLand(x, y, def.sand - 8) || inRiver(x, y)) continue;
      put(k, x, y, 0, undefined, r() < 0.5);
      n++;
    }
  }

  /* ---- 住人（表紙の島と同じ顔ぶれ。名簿から日替わり。人数は `FOLK_MAX` まで） ---- */
  type FolkV = {
    icon: string;
    box: Container;
    body: Container;
    fig: Sprite;
    held: Sprite;
    heldData: Held | null;
    fw: number;
    fh: number;
    foot: [number, number];
    x: number;
    y: number;
    tx: number;
    ty: number;
    hx: number;
    hy: number;
    wait: number;
    t: number;
  };
  const folk: FolkV[] = [];
  if (!poster) {
    const r = rng(77);
    const homes: { x: number; y: number }[] = [
      { x: SQUARE.x - 96, y: SQUARE.y + 30 },
      { x: SQUARE.x + 88, y: SQUARE.y - 36 },
      ...houses.map(([, h]) => ({ x: h.x, y: h.y + 60 })),
      { x: def.market.x + 60, y: def.market.y + 150 },
      { x: def.kitchen.x + 120, y: def.kitchen.y + 150 },
    ];
    opts.folk.slice(0, FOLK_MAX).forEach((f, i) => {
      const home = homes[i % homes.length];
      const p = charPlace(f.icon, CHAR_FIGURE);
      const ar = charBox(f.icon)[4] || 1;
      const box = new Container();
      const body = new Container();
      box.addChild(body);
      const fig = new Sprite(Texture.EMPTY);
      body.addChild(fig);
      const held = new Sprite(Texture.EMPTY);
      held.visible = false;
      body.addChild(held);
      const sh = new Graphics();
      sh.ellipse(1, 1, 14, 5).fill({ color: 0x2f3d26, alpha: 0.28 });
      box.addChildAt(sh, 0);
      box.position.set(home.x, home.y);
      box.zIndex = home.y;
      box.visible = false;
      things.addChild(box);
      const v: FolkV = {
        icon: f.icon,
        box,
        body,
        fig,
        held,
        heldData: f.held,
        fw: p.h * ar,
        fh: p.h,
        foot: [-p.x / p.w, -p.y / p.h],
        x: home.x,
        y: home.y,
        tx: home.x,
        ty: home.y,
        hx: home.x,
        hy: home.y,
        wait: r() * 3,
        t: r() * 10,
      };
      folk.push(v);
      void need(charImg(f.icon, 128), (px) => p.h / px).then((t) => {
        if (!t) return;
        fig.texture = t;
        fig.anchor.set(v.foot[0], v.foot[1]);
        fig.scale.set(v.fh / t.height);
        box.visible = true;
        layoutFolkHeld(v);
      });
    });
  }
  function layoutFolkHeld(v: FolkV) {
    const h = v.heldData;
    if (!h) {
      v.held.visible = false;
      return;
    }
    const src = sceneDish(h.dish);
    if (!src) return;
    void need(src, 0.5).then((t) => {
      if (!t || v.heldData !== h) return;
      v.held.texture = t;
      const sq = heldRect(h, v.fw, v.fh);
      const rr = containIn(sq, t.width / t.height);
      v.held.anchor.set(0, 0);
      v.held.position.set(-v.foot[0] * v.fw + rr.x, -v.foot[1] * v.fh + rr.y);
      v.held.scale.set(rr.w / t.width, rr.h / t.height);
      v.held.visible = true;
    });
  }

  /* ---- あやとの歩く絵（遊ぶ人があやとの姿のときと、町の人としてのあやと） ---- */
  const ayatoFrames: Record<Dir, Texture[]> | null = (() => {
    const sheet = tex.get(AYATO_WALK_SRC);
    if (!sheet) return null;
    const frames: Record<Dir, Texture[]> = { side: [], front: [], back: [] };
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
    return frames;
  })();
  const AYATO_K = AVATAR_H / AYATO_WALK_FH;

  /* あやと（町の人）。遊ぶ人が自分のキャラクターで歩いているときだけ、家の前を行き来する */
  const npc = (() => {
    if (!ayatoFrames || poster) return null;
    const about = def.town.about;
    const home = { x: about.x - 70, y: about.y + 80 };
    const s = new Sprite(ayatoFrames.front[AYATO_WALK_REST]);
    s.anchor.set(0.5, 1);
    s.scale.set(AYATO_K);
    s.position.set(home.x, home.y);
    s.visible = false;
    things.addChild(s);
    return { s, x: home.x, y: home.y, tx: home.x, ty: home.y, wait: 1.2, dir: "front" as Dir, left: true, t: 0, home };
  })();

  /* 遊ぶ人 */
  const me = {
    x: def.spawn.x as number,
    y: def.spawn.y as number,
    dir: "front" as Dir,
    left: true,
    walking: false,
    walkT: 0,
    target: null as { x: number; y: number } | null,
    path: [] as { x: number; y: number }[],
    stuck: 0,
    arrive: null as string | null,
  };
  const avatar = new Container();
  avatar.position.set(me.x, me.y);
  things.addChild(avatar);
  const shadow = new Graphics();
  shadow.ellipse(2, 2, 17, 6).fill({ color: 0x2f3d26, alpha: 0.32 });
  under.addChild(shadow);
  /** 弾むのは体だけ（影は地面に残す） */
  const body = new Container();
  avatar.addChild(body);
  const fig = new Sprite(Texture.EMPTY);
  body.addChild(fig);
  const held = new Sprite(Texture.EMPTY);
  held.visible = false;
  body.addChild(held);
  let heldSlug: string | null = null;
  /** いまの姿（絵1枚のとき。絵の枠の背と横幅、ワールド単位）。あやとの姿のときは null */
  let figure: (Extract<Figure, { kind: "char" }> & { w: number }) | null = null;
  let isAyato = false;
  let lookSrc: string | null = null;
  avatar.visible = false;

  function setLook(f: Figure) {
    if (f.kind === "ayato") {
      lookSrc = "ayato";
      figure = null;
      isAyato = !!ayatoFrames;
      if (ayatoFrames) {
        fig.texture = ayatoFrames.front[AYATO_WALK_REST];
        fig.anchor.set(0.5, 1);
        fig.scale.set(AYATO_K);
      }
      held.visible = false;
      avatar.visible = true;
      if (npc) npc.s.visible = false;
      lookReady = true;
      return;
    }
    lookSrc = f.src;
    void need(f.src, (px) => f.h / px).then((t) => {
      if (!t || lookSrc !== f.src) return;
      isAyato = false;
      const ratio = t.width / t.height || f.ar;
      figure = { ...f, w: f.h * ratio };
      fig.texture = t;
      fig.anchor.set(f.foot[0], f.foot[1]);
      fig.scale.set(f.h / t.height);
      avatar.visible = true;
      if (npc) npc.s.visible = true;
      layoutHeld();
      lookReady = true;
    });
  }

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
  let viewReady = false;
  let lookReady = false;
  const serverNow = () => Date.now() + (view?.skew ?? 0);

  function applyView(v: SceneView) {
    view = v;
    /* 建った予定地で渡れる橋を替える（石の橋。地形の持ち主は `layout.ts`）。0053 の契約で足した口。
       建つ動き（BUILD_SEC）のあとに開くようにするのは包み B */
    geo.setOpen(v.built);
    const waits: Promise<unknown>[] = [];
    for (const [id, st] of stoves) {
      const s = v.stoves[id];
      const open = !!s?.open;
      st.endsAt = s?.endsAt ?? null;
      st.dish = s?.slug ?? null;
      if (st.open !== open) {
        st.open = open;
        const art = stoveArt(id, open);
        waits.push(
          needArt(art).then((t) => {
            if (!t || st.open !== open) return;
            st.s.texture = t;
            fit(st.s, art);
          }),
        );
      }
      if (st.dish) {
        const slug = st.dish;
        void need(sceneDish(slug), 0.5).then((t) => {
          if (t && st.dish === slug) {
            st.bubbleDish.texture = t;
            const k = 28 / Math.max(t.width, t.height);
            st.bubbleDish.scale.set(k);
          }
        });
      }
    }
    for (const [id, pl] of plots) {
      const b = !!v.built[id];
      if (pl.built === b) continue;
      pl.built = b;
      pl.stakes.visible = !b;
      pl.sign.visible = !b;
      if (!b) {
        pl.s.texture = Texture.EMPTY;
        continue;
      }
      const art = plotArt(id, true);
      /* 初めて見る人には、工事のあとに出す（見えたときに始める。`stepBuild`） */
      const fresh = !poster && !seenBuilt.has(id);
      waits.push(
        needArt(art).then((t) => {
          if (!t || pl.built !== b) return;
          pl.s.texture = t;
          fit(pl.s, art);
          pl.s.visible = !fresh;
          pl.anim = fresh ? 0 : -1;
        }),
      );
      if (fresh) void needArt(plotArt(id, false));
    }
    const w = v.wear;
    const dish = w?.dish ?? null;
    if (dish !== heldSlug) {
      heldSlug = dish;
      held.visible = false;
      if (dish) {
        const slug = dish;
        void need(sceneDish(slug), 0.5).then((t) => {
          if (t && heldSlug === slug) {
            held.texture = t;
            layoutHeld();
            held.visible = !isAyato;
          }
        });
      }
    }
    layoutHeld();
    if (!viewReady) void Promise.all(waits).then(() => (viewReady = true));
  }

  /**
   * 持たせた料理を、姿の絵の枠に対する割合で置く（`lib/held.ts`。島・図鑑・アラートと同じ決まり）。
   * 枠の左上が (0, 0)。料理は正方形の中に縦横比のまま収める
   */
  function layoutHeld() {
    if (!view || !figure || held.texture === Texture.EMPTY) return;
    const wear = view.wear;
    if (!wear?.dish) return;
    const sq = heldRect({ dish: wear.dish, x: wear.x, y: wear.y, s: wear.s }, figure.w, figure.h);
    const r = containIn(sq, held.texture.width / held.texture.height);
    const ox = -figure.foot[0] * figure.w;
    const oy = -figure.foot[1] * figure.h;
    held.anchor.set(0, 0);
    held.position.set(ox + r.x, oy + r.y);
    held.scale.set(r.w / held.texture.width, r.h / held.texture.height);
  }

  /* ------------------------------------------------------------ カメラ */

  let zi = Math.max(0, ZOOMS.indexOf(def.zoomStart));
  const cam = poster
    ? { x: poster.x0 + poster.w / 2, y: poster.y0 + poster.h * FOOT, zoom: 1, goal: 1, scale: poster.res }
    : { x: me.x, y: me.y, zoom: ZOOMS[zi], goal: ZOOMS[zi], scale: 1 };
  function clampCam() {
    if (poster) return;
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
  function zoomBy(d: 1 | -1) {
    zi = Math.max(0, Math.min(ZOOMS.length - 1, zi + d));
    cam.goal = ZOOMS[zi];
    ev.onZoom?.(zi, ZOOMS.length);
  }

  /*
   * 段（0053。interaction.md 1章）。**契約の仮**: 段を覚えて始めと終わりを返すだけで、カメラはまだ
   * いまの寄せ引きのまま動かない。引きのカメラ（`setFar` の解）・切り替えの動き・会話のカメラは包み B が入れる
   */
  let mode: Mode = "far";
  let far: FarOut | null = null;
  let talking: string | null = null;
  function setMode(m: Mode, opt?: { at?: string; instant?: boolean }) {
    if (m === mode) return;
    mode = m;
    void opt;
    ev.onMode(m, "start");
    ev.onMode(m, "end");
  }
  /** 島をながめるボタンの点へ、動いたときだけ 4Hz まで知らせる */
  let moveAt = 0;
  let movedX = NaN;
  let movedY = NaN;
  function tellMove(now: number) {
    if (now - moveAt < 250) return;
    moveAt = now;
    if (me.x === movedX && me.y === movedY) return;
    movedX = me.x;
    movedY = me.y;
    ev.onMove(me.x, me.y);
  }

  /* ------------------------------------------------------------ 指・マウス・キー */

  const stick = { x: 0, y: 0, active: false, id: -1 };
  const pointers = new Map<number, { x: number; y: number; t: number; x0: number; y0: number }>();
  let paused = false;
  const keys = new Set<string>();

  function stickOff() {
    stick.active = false;
    stick.id = -1;
    stick.x = stick.y = 0;
    stickEls.knob.style.transform = "";
    stickEls.base.classList.remove("is-on");
  }

  function tapAt(sx: number, sy: number) {
    if (paused) return;
    /* 建物を押したら、その入口の前まで歩き、着いたら知らせる（街の入口なら、その面へ） */
    let hit: string | null = null;
    let best = -Infinity;
    for (const h of hitSprites) {
      if (!h.s.visible || !h.s.parent) continue;
      const b = h.s.getBounds();
      const padX = b.width * 0.08;
      if (sx >= b.x + padX && sx <= b.x + b.width - padX && sy >= b.y && sy <= b.y + b.height) {
        /* 重なっていたら手前（足元が下）のもの */
        const z = h.s.zIndex;
        if (z > best) {
          best = z;
          hit = h.spot;
        }
      }
    }
    if (hit) walkTo(hit, true);
    else {
      const p = toWorld(sx, sy);
      goTo(p.x, p.y);
      me.arrive = null;
    }
    const p = toWorld(sx, sy);
    ripple.position.set(p.x, p.y);
    rippleT = 0;
  }

  /* 島の面: 押した（指が動かずに離れた）だけを受ける。払えばページが動く（`pan-y`） */
  function down(e: PointerEvent) {
    if (e.button > 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), x0: e.clientX, y0: e.clientY });
    /* 島を押したら、キーボードは島が受ける（矢印で歩ける） */
    if (document.activeElement !== keyEl) keyEl.focus({ preventScroll: true });
  }
  function move(e: PointerEvent) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
  }
  function up(e: PointerEvent) {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!p || e.type !== "pointerup") return;
    const quick = performance.now() - p.t < TAP_MS && Math.hypot(p.x - p.x0, p.y - p.y0) < TAP_SLOP;
    if (!quick) return;
    const r = surface.getBoundingClientRect();
    tapAt(p.x - r.left, p.y - r.top);
  }

  /* ジョイスティック: 台を押しているあいだだけ指を取る（台は `touch-action: none`） */
  function stickDown(e: PointerEvent) {
    if (e.button > 0 || paused) return;
    e.preventDefault();
    stickEls.base.setPointerCapture?.(e.pointerId);
    stick.id = e.pointerId;
    stick.active = true;
    stickEls.base.classList.add("is-on");
    stickMove(e);
    if (document.activeElement !== keyEl) keyEl.focus({ preventScroll: true });
  }
  function stickMove(e: PointerEvent) {
    if (e.pointerId !== stick.id) return;
    const r = stickEls.base.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > STICK_R) {
      dx *= STICK_R / d;
      dy *= STICK_R / d;
    }
    stickEls.knob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    const m = Math.min(d, STICK_R) / STICK_R;
    const s = m < STICK_DZ ? 0 : (m - STICK_DZ) / (1 - STICK_DZ);
    stick.x = m ? (dx / STICK_R / m) * s : 0;
    stick.y = m ? (dy / STICK_R / m) * s : 0;
    if (s > 0) {
      me.target = null;
      me.path = [];
      me.arrive = null;
    }
  }
  function stickUp(e: PointerEvent) {
    if (e.pointerId === stick.id) stickOff();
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
  /** 島の枠が、いま画面に入っているか（キーを受けるかどうかだけに使う） */
  function hostOnScreen() {
    const r = host.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  }
  function keydown(e: KeyboardEvent) {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || editable(e.target)) return;
    /* **島を画面の外へ送ったら、キーはページに返す**（G-80）。ホイールで送っても焦点は島に残るので、
       ここで止めないと矢印・スペースでページが動かず、スペースが近くの建物を開いてしまう。
       描くのを止める見張り（下の `onScreen`）は描き始めを早めるために 60px 手前から「見えている」と言うので、
       ここでは使わない。押したその時の枠の位置で、画面に1px でも入っているかを見る */
    if (!hostOnScreen()) return;
    const k = KEYMAP[e.code];
    if (k) {
      e.preventDefault();
      if (paused) return;
      keys.add(k);
      me.target = null;
      me.path = [];
      me.arrive = null;
      return;
    }
    if (e.code === "Enter" || e.code === "Space") {
      /* 決めるボタン（いま出ている札）を押す。押せるものにフォーカスがあるときはそちらに任せる */
      const t = e.target as HTMLElement | null;
      if (t && t !== keyEl && t.closest("button, a")) return;
      e.preventDefault();
      if (!paused && focus) ev.onAction();
      return;
    }
    if (e.key === "-" || e.key === "+" || e.key === "=") zoomBy(e.key === "-" ? -1 : 1);
  }
  function keyup(e: KeyboardEvent) {
    const k = KEYMAP[e.code];
    if (k) keys.delete(k);
  }
  const blur = () => keys.clear();
  const noMenu = (e: Event) => e.preventDefault();
  if (!poster) {
    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("pointercancel", up);
    surface.addEventListener("contextmenu", noMenu);
    stickEls.base.addEventListener("pointerdown", stickDown);
    stickEls.base.addEventListener("pointermove", stickMove);
    stickEls.base.addEventListener("pointerup", stickUp);
    stickEls.base.addEventListener("pointercancel", stickUp);
    stickEls.base.addEventListener("contextmenu", noMenu);
    keyEl.addEventListener("keydown", keydown);
    keyEl.addEventListener("keyup", keyup);
    keyEl.addEventListener("focusout", blur);
    window.addEventListener("blur", blur);
  }

  /* ------------------------------------------------------------ 歩く */

  function walkTo(id: string, arrive = false) {
    const s = spots.find((x) => x.id === id);
    if (!s) return;
    goTo(s.x, s.y);
    me.arrive = arrive ? id : null;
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
    if (isAyato && ayatoFrames) {
      /* あやとの姿は歩く絵（4コマ）。横の段は左向きの絵なので、右へは反転する */
      const i = moving ? Math.floor(me.walkT / 0.15) % AYATO_WALK_FRAMES : AYATO_WALK_REST;
      fig.texture = ayatoFrames[me.dir][i];
      fig.scale.set(me.dir === "side" && !me.left ? -AYATO_K : AYATO_K, AYATO_K);
      body.y = moving && (i === 1 || i === 3) ? -AYATO_WALK_LIFT * AYATO_K : 0;
      body.rotation = 0;
    } else {
      /* 姿は1枚の絵なので、歩くあいだは弾ませて、進む向きへ少し傾ける。
         左右は返さない——キャラクターの絵には、字や持ち物が描かれていることがある */
      const hop = moving ? Math.abs(Math.sin(me.walkT * 10)) : 0;
      body.y = -hop * 4.5;
      body.rotation = moving && me.dir === "side" ? (me.left ? -0.06 : 0.06) : 0;
    }
  }

  function stepFolk(dt: number, t: number) {
    const r = rng(Math.floor(t * 10));
    for (const f of folk) {
      if (!f.box.visible) continue;
      if (f.wait > 0) {
        f.wait -= dt;
        f.body.y = 0;
        f.body.rotation = 0;
        if (f.wait <= 0) {
          const a = r() * Math.PI * 2;
          const d = 30 + r() * 90;
          const nx = f.hx + Math.cos(a) * d;
          const ny = f.hy + Math.sin(a) * d * 0.6;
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
      const step = Math.min(d, 50 * dt);
      f.x += (dx / d) * step;
      f.y += (dy / d) * step;
      f.t += dt;
      f.box.position.set(f.x, f.y);
      f.box.zIndex = f.y;
      f.body.y = -Math.abs(Math.sin(f.t * 9)) * 4;
      f.body.rotation = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? -0.05 : 0.05) : 0;
    }
  }

  /** あやと（町の人）。家（あやとのこと）の前を、ゆっくり行き来する */
  function stepNpc(dt: number) {
    const a = npc;
    if (!a || !a.s.visible || !ayatoFrames) return;
    if (a.wait > 0) {
      a.wait -= dt;
      a.s.texture = ayatoFrames[a.dir][AYATO_WALK_REST];
      a.s.y = a.y;
      if (a.wait <= 0) {
        const r = rng(Math.floor(performance.now()));
        const nx = a.home.x + (r() - 0.5) * 200;
        const ny = a.home.y + (r() - 0.5) * 70;
        if (walkable(nx, ny) && obstacles.every((o) => Math.hypot(nx - o.x, (ny - o.y) * 2) > o.r + 12)) {
          a.tx = nx;
          a.ty = ny;
        } else a.wait = 0.6;
      }
      return;
    }
    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 3) {
      a.wait = 2 + Math.random() * 3;
      return;
    }
    const step = Math.min(d, 60 * dt);
    a.x += (dx / d) * step;
    a.y += (dy / d) * step;
    a.t += dt;
    a.dir = Math.abs(dx) * 1.2 >= Math.abs(dy) ? "side" : dy > 0 ? "front" : "back";
    if (a.dir === "side") a.left = dx < 0;
    const i = Math.floor(a.t / 0.15) % AYATO_WALK_FRAMES;
    a.s.texture = ayatoFrames[a.dir][i];
    a.s.position.set(a.x, a.y - (i === 1 || i === 3 ? AYATO_WALK_LIFT * AYATO_K : 0));
    a.s.zIndex = a.y;
    a.s.scale.x = a.dir === "side" && !a.left ? -AYATO_K : AYATO_K;
  }

  /* ------------------------------------------------------------ 近づいた遊び場・着いた */

  let focus: string | null = null;
  function stepFocus() {
    let best: string | null = null;
    let bestD = Infinity;
    for (const s of spots) {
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
    /* 押した建物の前に着いた（歩き終わった・その遊び場の届く所に居る） */
    if (me.arrive && !me.target && !paused) {
      const id = me.arrive;
      me.arrive = null;
      const s = spots.find((x) => x.id === id);
      const reach = s?.kind === "kitchen" ? REACH_KITCHEN : REACH;
      if (s && Math.hypot(me.x - s.x, (me.y - s.y) * 1.4) < reach + 30) ev.onArrive(id);
    }
  }

  /* ------------------------------------------------------------ 工事の動き（G-35） */

  function inView(x: number, y: number) {
    const w = vw() / cam.scale;
    const h = vh() / cam.scale;
    return Math.abs(x - cam.x) < w / 2 - 20 && y - 80 > cam.y - h * FOOT && y < cam.y + h * (1 - FOOT);
  }
  function stepBuild(dt: number, t: number) {
    dust.clear();
    for (const [id, pl] of plots) {
      if (pl.anim < 0 || !pl.built) continue;
      if (pl.anim === 0 && !inView(pl.at.x, pl.at.y)) continue;
      const scaffold = tex.get(plotArt(id, false).src);
      if (pl.anim === 0) {
        if (!scaffold) continue;
        pl.anim = 1e-6;
      }
      pl.anim += dt;
      const a = pl.anim;
      const sArt = plotArt(id, false);
      const bArt = plotArt(id, true);
      if (a < BUILD_SEC) {
        /* 足場が揺れ、金づちの火花と土ぼこり（ガチャンガチャン） */
        if (scaffold && pl.s.texture !== scaffold) {
          pl.s.texture = scaffold;
          fit(pl.s, sArt);
        }
        pl.s.visible = true;
        const hit = Math.floor(a / 0.28);
        const ph = (a % 0.28) / 0.28;
        pl.s.x = pl.at.x + (ph < 0.25 ? Math.sin(ph * 40) * 2.5 : 0);
        pl.s.y = pl.at.y + (ph < 0.2 ? -2 : 0);
        for (let i = 0; i < 6; i++) {
          const k = ((a * 0.9 + i / 6) % 1);
          const side = i % 2 ? 1 : -1;
          pl.s.zIndex = pl.at.y;
          dust.circle(pl.at.x + side * (30 + k * 46), pl.at.y - 6 - k * 22, 9 + k * 14).fill({ color: 0xf3e6c8, alpha: 0.55 * (1 - k) });
        }
        if (ph < 0.35) {
          const hx = pl.at.x + ((hit * 37) % 90) - 45;
          const hy = pl.at.y - 60 - ((hit * 53) % 70);
          const sz = 7 + (1 - ph / 0.35) * 7;
          dust.star(hx, hy, 4, sz, sz * 0.38).fill({ color: 0xffd34d, alpha: 1 - ph / 0.35 });
        }
      } else {
        /* 建物がぽんと出る */
        const p = Math.min(1, (a - BUILD_SEC) / 0.45);
        const bt = tex.get(bArt.src);
        if (bt && pl.s.texture !== bt) {
          pl.s.texture = bt;
          fit(pl.s, bArt);
        }
        pl.s.x = pl.at.x;
        pl.s.y = pl.at.y;
        const k = bArt.k / (shrink.get(bArt.src) ?? 1);
        const pop = p < 0.6 ? 0.55 + (p / 0.6) * 0.53 : 1.08 - ((p - 0.6) / 0.4) * 0.08;
        pl.s.scale.set(k * pop, k * pop);
        if (p < 0.5) {
          for (let i = 0; i < 8; i++) {
            const an = (i / 8) * Math.PI * 2 + t;
            dust.circle(pl.at.x + Math.cos(an) * (40 + p * 120), pl.at.y - 70 + Math.sin(an) * (26 + p * 70), 4).fill({ color: 0xffffff, alpha: 1 - p * 2 });
          }
        }
        if (p >= 1) {
          pl.anim = -1;
          fit(pl.s, bArt);
          seenBuilt.add(id);
          saveSeenBuilt(def.key, seenBuilt);
        }
      }
    }
  }

  /* ------------------------------------------------------------ 毎フレーム */

  let raf = 0;
  let last = performance.now();
  const born = last;
  let alive = true;
  let running = false;
  let ready = false;
  let tick = 0;
  let posterUrl: string | null = null;

  function frame(now: number) {
    if (!alive || !running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    if (!poster) {
      stepMe(dt);
      stepFolk(dt, t);
      stepNpc(dt);
      stepFocus();
      stepBuild(dt, t);
      tellMove(now);
    } else {
      stepMe(0);
    }

    /* 寄せ引き: 段へ寄る */
    if (Math.abs(cam.goal - cam.zoom) > 0.001) cam.zoom += (cam.goal - cam.zoom) * (1 - Math.exp(-dt * 10));
    cam.scale = baseScale() * cam.zoom;
    if (!poster) {
      /* 追いかけ。止まれば追いつききる */
      const k = 1 - Math.exp(-dt * 12);
      cam.x += (me.x - cam.x) * k;
      cam.y += (me.y - cam.y) * k;
      if (Math.abs(me.x - cam.x) < 0.3 && Math.abs(me.y - cam.y) < 0.3) {
        cam.x = me.x;
        cam.y = me.y;
      }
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
        const busy = !!st.open && st.endsAt !== null;
        const done = busy && st.endsAt! <= sn;
        st.bubble.visible = done && st.bubbleDish.texture !== Texture.EMPTY;
        st.smoke.visible = busy && !done;
      }
      const back = !!view.errand && view.errand.endsAt <= sn;
      if (birdHome) birdHome.visible = !view.errand;
      if (birdBack) birdBack.visible = back;
      birdBubble.visible = back;
    }
    for (const st of stoves.values()) {
      if (st.bubble.visible) st.bubble.pivot.y = Math.sin(t * 3) * 3;
      if (st.smoke.visible) {
        st.smoke.clear();
        for (let i = 0; i < 3; i++) {
          const p = (t * 0.6 + i / 3) % 1;
          st.smoke.circle(Math.sin(p * 6 + i) * 5, -64 - p * 46, 5 + p * 8).fill({ color: 0xffffff, alpha: 0.5 * (1 - p) });
        }
      }
    }
    if (birdBubble.visible) birdBubble.pivot.y = Math.sin(t * 3) * 3;
    if (birdBack?.visible) birdBack.pivot.y = Math.sin(t * 4) * 20;

    /* 案内の矢印 */
    const g = view?.guide ? spots.find((s) => s.id === view!.guide) : null;
    guideMark.visible = !!g && focus !== g.id;
    if (g) guideMark.position.set(g.x, (markY.get(g.id) ?? g.y - 150) + Math.sin(t * 4) * 6);

    /* 押した印 */
    if (rippleT < 1) {
      rippleT = Math.min(1, rippleT + dt * 2.2);
      ripple.visible = true;
      ripple.clear();
      ripple.ellipse(0, 0, 10 + rippleT * 22, 4 + rippleT * 9).stroke({ width: 3, color: 0xffffff, alpha: 0.85 * (1 - rippleT) });
    } else ripple.visible = false;

    renderer.render(stage);
    if (poster) {
      if (!ready && lookReady && viewReady) {
        posterUrl = canvas.toDataURL("image/png");
        ready = true;
        ev.onReady();
      }
    } else if (!ready && ((viewReady && lookReady) || now - born > READY_MAX_MS)) {
      /* 描き終わり＝かまど・予定地・遊ぶ人の姿まで届いたところ。届かなくても、待つのは上限まで */
      ready = true;
      ev.onReady();
    }
    raf = requestAnimationFrame(frame);
  }

  /* 見えていないあいだ（ページを送って島が画面の外・タブが裏）は回さない */
  let onScreen = true;
  function run() {
    if (running || !alive || document.hidden || !onScreen) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    keys.clear();
  }
  const io = new IntersectionObserver(
    ([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) run();
      else stop();
    },
    { rootMargin: "60px" },
  );
  if (!poster) io.observe(host);
  const vis = () => (document.hidden ? stop() : run());
  document.addEventListener("visibilitychange", vis);

  /* 大きさが変わったら描き直す（向き・アドレスバー・キーボード） */
  const ro = new ResizeObserver(() => {
    if (!poster) renderer.resize(vw(), vh());
  });
  ro.observe(host);
  cam.scale = baseScale() * cam.zoom;
  clampCam();
  if (poster) setLook({ kind: "ayato" });
  run();
  ev.onZoom?.(zi, ZOOMS.length);

  return {
    setView: applyView,
    setLook,
    setHeld(m) {
      for (const f of folk) {
        const h = m.get(f.icon) ?? null;
        if (h?.dish === f.heldData?.dish && h?.x === f.heldData?.x && h?.y === f.heldData?.y && h?.s === f.heldData?.s) continue;
        f.heldData = h;
        layoutFolkHeld(f);
      }
    },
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
    tapAt,
    zoomBy,
    setMode,
    setFar(out) {
      far = out;
    },
    talk(icon) {
      talking = icon;
    },
    where: () => ({ x: me.x, y: me.y, mode, s: cam.scale, look: lookSrc }),
    peek(x, y, s) {
      me.x = x;
      me.y = y;
      me.target = null;
      me.path = [];
      me.arrive = null;
      cam.x = x;
      cam.y = y;
      /* 倍率は px/単位で受け、いまの段の数（寄せ引き）に直す */
      cam.zoom = cam.goal = s / baseScale();
    },
    posterPng: () => posterUrl,
    destroy() {
      alive = false;
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", vis);
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", up);
      surface.removeEventListener("contextmenu", noMenu);
      stickEls.base.removeEventListener("pointerdown", stickDown);
      stickEls.base.removeEventListener("pointermove", stickMove);
      stickEls.base.removeEventListener("pointerup", stickUp);
      stickEls.base.removeEventListener("pointercancel", stickUp);
      stickEls.base.removeEventListener("contextmenu", noMenu);
      keyEl.removeEventListener("keydown", keydown);
      keyEl.removeEventListener("keyup", keyup);
      keyEl.removeEventListener("focusout", blur);
      window.removeEventListener("blur", blur);
      stage.destroy({ children: true });
      for (const t of owned) t.destroy(true);
      renderer.destroy();
      canvas.remove();
    },
  };
}
