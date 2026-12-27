/**
 * **遊ぶ島の描き手。** Pixi（WebGL）の1枚の canvas に、地面・建物・住人・遊ぶ人を描き、
 * 歩く・カメラ（全景と近景）・近づいた遊び場・住人と話すを、毎フレームの手続き1本で回す。
 *
 * 島ごとに違うもの（並び・家・飾り・予定地）は定義（`islands/*.ts`）から読む。
 * ここは全部の島で同じ（`docs/island-game.md` G-10）。
 *
 * ## React の外で動く
 *
 * 毎フレームの位置は React の state を通さない（`docs/island-design.md`「動きは React の外で」）。
 * React に知らせるのは**変わったときだけ**——近づいた遊び場（`onFocus`）・話せる住人（`onFolk`）が替わった、
 * 描き終わった（`onReady`）、決めるボタンが押された（`onAction`）、押した建物・住人に着いた（`onArrive`）、
 * 段の切り替えの始めと終わり（`onMode`）。
 *
 * ## 段は全景（far）と近景（near）の2つだけ（0053・G-82・interaction.md 1章）
 *
 * - **全景**は島の上に据えたカメラ。中心と倍率は引きの解（`farLayout` の `FarOut`。島の枠が `setFar` で渡す）に
 *   そのまま従う（`sx = (x − cx)·s + W/2`）。あやとは追わない。家の絵を押しても何もしない（入口は HTML の札が持つ）。
 *   遊びの場所・予定地・ツリーを押しても何も起きない（ワープを置かない。G-128・G-129。降りるのは「島を歩く」だけ）
 * - **近景**は主人公を追うカメラ。倍率は `sNear`（画面の横幅に主人公 `ACROSS` 人ぶん。G-131）、足元は画面の縦の `foot`。
 *   家・予定地の前では屋根が入るまで足元を下げる（持ち上げ）。住人と話すあいだは2人のまん中を追う
 * - 切り替えは見えている世界の矩形を 400ms で補間する。動きを減らす設定では1フレームで替える
 *
 * ## 表紙の島そのものなので、ページの送りを奪わない（G-80）
 *
 * - **島の上は縦に払えばページが動く**。島が受けるのは「押した」（指が動かずに離れた）だけ
 * - **ジョイスティックだけが指を取る**（`touch-action: none`）
 * - **キーボードは近景で、島に焦点があり、島が画面に入っているときだけ**。全景ではキーを取らない
 * - ホイールと指2本は受けない（ページの送りと拡大のまま）
 *
 * ## 物の前後（decisions2 1-10）
 *
 * 家・木・柱・屋台・人・飾りは、**足元の線の y**（`zIndex`）で奥から手前へ並べる。足元の線は絵の足元
 * （目録の anchor）で、左右に長い斜めの1枚だけが奥に線を持つ（`Art.sortUp`）。札は持ち主の家の 0.2 手前、
 * 煙は口の 0.02 手前。人（あやと・住人・町の人のあやと）は動くたびに足元で並べ直す。
 *
 * ## 最初の1枚（G-83）
 *
 * `poster` を渡すと、その窓（`x0, y0, w, h`）だけを `res` px/単位で描いた1枚を作る
 * （札・住人・あやと・案内の輪は描かない。interaction.md 1.11）。表紙はこの絵を先に出し、描き手が届いたら入れ替える。
 */

import { makeLate } from "./late";
import { nearWalkers } from "./walkers";
import { GATHER_SIZE, PLOT_BED, PROP_SIZE4, TOWN_PX, gatherShape, paintTown4 } from "./v4/town4";
import { LOT_W4 } from "./v4/island4";
import { FRONT_A4, hidesPlot4 } from "./v4/unveil4";
import { emit } from "./v4/act/bus";
import { groundAt } from "./v4/act/ground4";
import { CanvasSource, Container, Graphics, ImageSource, Rectangle, Sprite, Texture, autoDetectRenderer, type Renderer } from "pixi.js";

import { PLACES, type SpotId } from "@/components/island/layout";
import { PLOTS, STOVES, findPet, findRare } from "@/content/game";
import { charBox, charPlace } from "@/content/characterBox";
import { charImg } from "@/lib/charImg";
import { PHOTO_EDGE, PHOTO_EDGE_BOTTOM, containIn, heldRect, turnOf, type Held, type HeldArt, type Turn, type Wear4 } from "@/lib/held";
import {
  AYATO_WALK_FH,
  AYATO_WALK_FRAMES,
  AYATO_WALK_FW,
  AYATO_WALK_LIFT,
  AYATO_ASPECT,
  AYATO_WALK_REST,
  AYATO_WALK_ROW,
  AYATO_WALK_SRC,
} from "@/lib/ayatoArt";
import { ART, FARM_BED_W, bridgeArt, farmArt, gameSize, hasGameArt, MD_SLACK, baseOf, loOf, mdOf, plotArt, plotKitArt, plotSize, rideArt, sceneDish, spriteArt, stoveArt, tallOf, town4Art, townArt, unplaced, type Art } from "./art";
import { bedLooks, farmStage, type BedLook, type FarmStage } from "./farm";
import { STORE_AT, STORE_LABEL, keeperOf, keepersOn } from "./keepers";
import { rideOf } from "./rides";
import { NAMES } from "./words";
import { GROUND_RES, lotBlocks, lotProps, paintGround, paintGroundAsync } from "./ground";
import { sliceStart, tick as cut, yieldMain } from "./slice";
import { hold, paint } from "./hold";
import type { Figure } from "./look";
import { mockFlagOf, onLocal, storeKey } from "./local";
import {
  ACROSS,
  AVATAR_H,
  BODY_GAP,
  CELL,
  FOOT,
  FOOT_TALK,
  NEAR_SMALL_K,
  REACH,
  REACH_FARM,
  REACH_KITCHEN,
  SPAN_H,
  TALK_REACH,
  TRANSITION_MS,
  WALK_SPEED,
  footRounds,
  pickSpot,
  walkStep,
  type SpotNear,
  asideOf,
  footDist,
  makeGeo,
  newFacilities,
  onCarriage,
  sNear,
  type NearZoom,
} from "./layout";
import { farIn, farLayout, type FarOut } from "./farLayout";
import type { BridgeDef, HouseDef, IslandDef, PlotSite, PosterDef, Rect } from "./islands/types";
import { TIERS, makeGovernor, type Tier } from "./tier";
import { firstArts } from "./firstArt";
import { makeGrid } from "./grid";
import { makeCore4, type Core4 } from "./v4/world/core";
import { shopReach4 } from "./v4/world/gourmet/reach";
import { POSES4, POSE_CELL4, POSE_SRC4 } from "./v4/world/pose4";
import type { StageScope4 } from "./v4/world/stage";

export { ACROSS, FOOT, SPAN_H };

/** 足元の影の色。雪の上の家と木の影（`ground.ts`）と同じ青みの灰。前は草の上の色のままで、雪と石畳で緑の染みに見えた（2026-12-22） */
const SHADE = 0x39425f;
/** 人とペットの足元の影。ふちの硬い1枚の円に見えないよう、薄い円を外から内へ重ねてぼかす（段が輪に見えない細かさで） */
const SHADE_STEPS = 18;
function footShade(g: Graphics, x: number, y: number, rx: number, ry: number, alpha: number): void {
  for (let i = 0; i < SHADE_STEPS; i++) {
    const k = 1.2 - (0.72 * i) / (SHADE_STEPS - 1);
    g.ellipse(x, y, rx * k, ry * k).fill({ color: SHADE, alpha: (alpha * 1.25) / SHADE_STEPS });
  }
}
/** ジョイスティックの半径（画面 px）と、効き始め（割合） */
const STICK_R = 46;
/** 向きの決めかた（記録 #362）。横でないときに横へ移る比（ax ≥ ay × これ）と、横のまま居る比。横を優先する */
const FACE_SIDE_ENTER = 0.7;
const FACE_SIDE_KEEP = 0.45;
/** 左右の向きを替える、横の成分の下限（向きの単位ベクトルの |dx|） */
const FACE_FLIP_MIN = 0.15;
/** 見わたし（G-144）でジョイスティックを倒しきったときのカメラの速さ（見えている横幅の何倍/秒） */
const LOOK_PAN = 1.1;
const STICK_DZ = 0.14;
/** 印の絵（矢印・足あと）を描く細かさの上限（1 倍の何倍か。寄りの倍率 × 画素比で、にじまない大きさ。画素比の低い端末はその細かさまで） */
const MARK_PX = 6;
/** 足あとの縦の縮み（地面は奥行きが縮んで見える） */
const ROUTE_SQUASH = 0.72;
/** 押した指がこれより動かず離れたら「押した」（歩く先を決める） */
const TAP_SLOP = 10;
const TAP_MS = 450;
/** 描き終わりを待つ上限（ミリ秒）。絵が1枚届かなくても、島には入れる */
const READY_MAX_MS = 6000;
/** 主人公の姿が1枚も届いていないあいだ、「描けた」を待つ上限（ミリ秒）。影だけの島に降ろさない */
const HERO_MAX_MS = 20_000;
/** キャラクターの「描かれた部分」の大きさ（`look.ts` と同じ） */
const CHAR_FIGURE = 46;
/** 島を歩く住人の上限（重さのため。表紙の島の `outToday` と同じ考え） */
export const FOLK_MAX = 10;

/**
 * **着いた・話せるの近さ**（VU-43。足元から相手の点まで、縦は 1.4 倍に縮めて測る）。物語の「話す」「着いた」と、
 * 島の画面の `near`（`v4/Isle4.tsx`）はこの近さで決める。足あと・自動の歩きは、下の `ARRIVE_STOP` で止める。
 * 前は足あとが 67.2（描き手の `REACH` 112 × 0.6）で消えて自動の歩きも止まり、話せるのは 64 未満だったので、
 * 自動で歩くと、話す手順と行く手順がみな「あと少し届かない」所で止まった（調査 2026-12-14）
 */
export const ARRIVE = 64;
/**
 * 足あとが消え、自動の歩きが止まる近さ。**`ARRIVE` から引く**（別の数を持たない）。島の画面は足元を縦横 8 の遊びで
 * 受け取る（測る物差しで最大 hypot(8, 8×1.4) ≈ 13.8）ので、その分より内側で止めて、止まった所で必ず `ARRIVE` の内に入る
 */
export const ARRIVE_STOP = ARRIVE - 16;
/**
 * NPC（物語の相手・施設の主）の前で止まる所は、相手の**横**（左右のうち歩けて近い方）にする。真南（手前）に止まると、
 * 主人公の絵が相手を隠す（まとめ役の所見 2026-12-16）。横へ空ける幅。主人公と相手の絵が重ならず、止まった所から
 * 相手の点まで `ARRIVE` の内（44 ＋ 島の画面の遊び 13.8 ＜ 64）
 */
export const KEEPER_SIDE = 44;

/** 宿の中庭のコンロの絵（Ver.4。開いた姿・布をかぶせた姿。`art.ts` の表と島の定義の飾り `island4.ts`） */
const COURT_OPEN = "court-stove-open";
const COURT_SHUT = "court-stove-closed";
/** 工事の動きの長さ（秒）。足場が揺れて、ガチャンガチャンのあとに建物が出る */
const BUILD_SEC = 2.2;
/** 名所の布を外す見せ場（`unveil`）の、寄る・布が落ちる・眺める・戻る の秒 */
const UNVEIL_SEC = { in: 0.7, drop: 1, stay: 1.2, out: 0.6 } as const;
/** 見せ場を始めてから、名所の絵が届くのを待つ上限（秒。届かなければ寄りを戻し、いつもの建つ動きに任せる） */
const UNVEIL_WAIT_SEC = 4;
const SEEN_KEY = "island-game:built-seen";
/** 近景の札・案内の矢印を、切り替えの終わり（近景へ）・始め（全景へ）のこの長さで出し入れする（interaction.md 1.3） */
const FADE_MS = 150;
/** 住人を押したとき、その人のこの手前で止まって話す（interaction.md 4.2） */
const TALK_GAP = 40;
/**
 * 最初の2人は降り立つ点の近くを家にし、この半径で歩く（近景に降りてすぐ話せる。interaction.md 4.1）。
 * 家は降り立つ点から `FOLK_GAP_ME` 空けた輪の上（そこからこの幅まで）に取る（主人公に重ならない）
 */
const NEAR_HOME = 80;
const NEAR_WANDER = 60;
/**
 * **住人が空ける距離**（単位。足元どうし。奥行きは近さの式と同じく縦を 1.4 倍で測る）。主人公からは主人公の背
 * （`AVATAR_H` 60）の2倍、島に立つ NPC（物語の相手・施設の主・案内鳥）の立ち位置からは 1.5 倍。
 * 住人が主人公のまわりに固まる・話す相手の前に立って隠す、を止める（Q1-4）。住人は、ここより内を行き先に選ばない。
 * 立ち止まった主人公・NPC のこの内に居れば、少し待ってから外へ歩いて場所を空ける。
 * 話している住人・いま決めるボタンの的の住人（話そうとして近づいた人）は縛らない
 */
const FOLK_GAP_ME = AVATAR_H * 2;
const FOLK_GAP_KEEPER = AVATAR_H * 1.5;
/** 近すぎる住人が、場所を空けに歩き出すまでの間（秒） */
const FOLK_MAKE_ROOM = 0.6;
/** 話し終わった住人が、また歩き出すまでの間（秒。前の島の `hush` と同じ） */
const FOLK_RESUME = 0.4;
/** 決めるボタンの的になった住人が、話しかけられるのを待ってその場に残る長さ（秒。そばに立ったままの人のまわりに、いつまでも固まらない） */
const FOLK_STAY = 20;
/** 話し始めに、主人公の体1つ分の内から横へよける一歩の速さ（単位/秒。`BODY_GAP` ぶんを 0.4 秒ほどで） */
const FOLK_ASIDE_SPEED = 120;
/** 会話のあいだ、話す2人のまわりに空ける距離（体1つ半） */
const TALK_ROOM = 96;
/** 橋の絵を手前の欄干で2枚に分ける高さ（単位）。渡る人を、橋板の上・手前の欄干のうしろに描くため */
const BRIDGE_RAIL = 16;
/** ペット屋の札（決定の記録 0061） */
const PET_SHOP_LABEL = "ペット屋";
/** 第2版の新しい施設の札（G-136）。絵が届いて描くときだけ使う */
const NEW_FACILITY_LABEL: Record<string, string> = { seedShed: "種の小屋", vet: "動物病院", coop: "野鳥の巣箱" };
/**
 * ほかの人の受けた位置へ寄せる長さ（秒）。新しい位置は**読む間**（`walkers.ts` の `WALK.pollMs` 2秒）ごとに届くので、
 * 「前の位置が届いてから今度が届くまで」の実際の間で寄せる（書く間 1.5 秒で寄せると、着いてから次が届くまで
 * 0.5 秒ずつ立ち止まり、歩きがぶつ切れに見える）。これは、ずっと止まっていた人の最初の一歩に使う間
 */
const WALKER_GAP_SEC = 2;
/** 実際の間を使う幅（秒）。これより長く届かなかったら、止まっていた人とみなして上の間を使う */
const WALKER_GAP_MIN = 1;
const WALKER_GAP_MAX = 4;
/**
 * これより離れた印へは寄せずに移す（別の遊び場へ降りた・しばらく印が来なかった）。歩く速さ（`WALK_SPEED` 252/秒）で
 * 届く間（読む間 2〜3 秒＋書く間 1.5 秒）に歩ける長さより大きく取る。小さいと、ふつうに歩いている人が届くたびに飛んで見える
 */
const WALKER_JUMP_SEC = 5;
/** 寄せるいちばん遅い速さ（単位/秒）。わずかなずれで、いつまでも足を動かさない */
const WALKER_MIN_SPEED = 30;

export type SceneView = {
  /**
   * 開いているかまどと、その用事（終わる時刻はサーバーの時計）。**null は「この島に V3 のかまどの輪を描かない」**
   * （Ver.4 の島。絵・当たり・通れない円をみな外す。VU-43・調査 2026-12-14: 次に開くかまどがシェフおじの真ん前に
   * 描かれ、絵の 99% を隠して進めなかった）
   */
  stoves: Record<string, { open: boolean; slug: string | null; endsAt: number | null }> | null;
  /** おつかい（`tier` は長さの id。乗り物を選ぶ。`rides.ts`） */
  errand: { endsAt: number; tier?: string } | null;
  /** 建った予定地 */
  built: Record<string, boolean>;
  /**
   * 島に置かれた予定地（`IslandState.base` に載ったもの）。
   * 置かれていない予定地は、いまの島では工事まえの置き物（布をかけた足場）を置き、Ver.4 の島（`v4` を渡した描き手）では
   * 何も描かない。省くと、絵の在る予定地を全部置く（見本の画面）
   */
  placed?: Record<string, boolean>;
  /**
   * 建ったが、本人がまだ布を外していない名所（Ver.4。V-F01-1）。**建つ姿は見せず、名所の大きさの布と足場で包む**
   * （`dressPlot`）。省くと、建てている途中と同じ淡い姿
   */
  veiled?: Record<string, boolean>;
  /**
   * 持たせた品。描いたキャラクターを持つ人だけ（G-28）。ほかは null。料理は `dish`、Ver.4 の料理のほかの品
   * （珍品・外食・名所の写真）は `item`（`v4/walk4.ts` の `wearOf4`。絵の道はアラートと同じ `carryOf`）
   */
  wear: Wear4 | null;
  /** サーバーの時計 − 手元の時計（ミリ秒） */
  skew: number;
  /** 案内で指している遊び場 */
  guide: string | null;
  /**
   * **宿の中庭のコンロの開いている台数**（Ver.4。K-70・V-C03-8。口の `cook.stoves`）。島の定義の飾りの `court-stove-*` を、
   * 中庭の口から近い順にこの台数だけ開いた姿、残りを布をかぶせた姿で描く。省くか null なら島の定義の姿のまま
   * （はじめの1台。クッキングが開く前・ログインしていない人）
   */
  court?: number | null;
  /**
   * 島の畑（決定の記録 0066 段3・5・7）。`open` は開いた区画の id（島で共有）、`jobs` は**自分の**区画の育ち
   * （ほかの人の作物は描かない・読まない。ログインしていない人は空）。省くと畑を描かない
   */
  farm?: { open: string[]; jobs: Record<string, FarmBedJob | null> } | null;
};

/** 地図の上の区画1つの育ち（`content/game.ts` の `FarmJob` と、作物の絵の鍵 `art`） */
export type FarmBedJob = { art: string; fert: boolean; startedAt: number; endsAt: number };

/**
 * カメラの段（0053。全景と近景の2つだけ。G-82）。持ち主は島の枠（`GameLive.tsx`）で、いつも全景で始める。
 * 描き手は頼まれた段へ動き、動きの始めと終わりを `onMode` で返す
 */
export type Mode = "far" | "near";

export type SceneEvents = {
  onFocus: (spot: string | null) => void;
  onReady: () => void;
  onAction: () => void;
  /** 押した建物・遊び場の前に着いた。住人なら `folk:<icon>`（押して近づいた。住人の側からは話しかけない。G-89） */
  onArrive: (spot: string) => void;
  /** @deprecated 寄せ引きの段。+/− は無くした（interaction.md 5章）。描き手はもう呼ばない。統合の最後に消す */
  onZoom?: (i: number, n: number) => void;
  /** 段の切り替えの始めと終わり（`setMode` で頼まれた段。同じ段なら出ない） */
  onMode: (mode: Mode, phase: "start" | "end") => void;
  /** 近景で話せる近さの住人が替わった（居なくなったら null）。全景では出さない */
  onFolk: (near: { icon: string } | null) => void;
  /** 主人公の足元（ワールド単位）。動いたときだけ、4Hz まで（島をながめるボタンの点） */
  onMove: (x: number, y: number) => void;
  /** 近景で、決めるボタンが効く畑の区画が替わった（柵の中で足元にいちばん近い区画。離れたら null。G-150） */
  onFarmBed?: (field: string | null) => void;
  /** 行き方の行き先が替わった（消えたら null）。`auto` は「自動で歩く」でその道を歩いている途中か（G-128） */
  onRoute?: (route: { id: string; auto: boolean } | null) => void;
  /**
   * 全景で建物・区画・遊びの場所を押した（遊び場の鍵）。降りない・歩かない（G-128・G-129）。受け手が板かお知らせを出す
   * （押せそうに見えて何も起きない、を残さない。G-155・記録 #372）
   */
  onFarTap?: (spot: string) => void;
};

/** 島を歩く住人1人。`held` は持たせている料理（決定の記録 0057） */
export type FolkIn = { icon: string; held: Held | null };

/**
 * いまログインしているほかの人1人（`walkers.ts` が印から作る）。`key` は uid を潰した鍵（uid は渡さない）。
 * 描くのは近景だけ。絵は `icon`（描いたキャラクター）
 */
export type WalkerIn = {
  key: string;
  icon: string;
  x: number;
  y: number;
  left: boolean;
  walking: boolean;
  held: Held | null;
  /**
   * 手に持つ料理のほかの品（Ver.4 の島の珍品・外食・名所の写真。`walkers.ts` の `walkItemOk` を通した同じ置き場の絵の道）。
   * 写真は白い縁の1枚にする（自分の手の品と同じ `needPhoto`）。料理を持つ人は `held` だけ
   */
  item?: ({ src: string; photo: boolean; x: number; y: number; s: number } & Turn) | null;
  /** 連れているペットの種類（V-A03-1）。描くのは Ver.4 の島（`v4` を渡した描き手）だけ。いまの島は描かない */
  pet?: string | null;
};

/**
 * 手に持つ品の絵を矩形 `r` に置く。向き（傾き・左右の反転。#1979）のある品は、品の中心のまわりに回す
 * （見本・アラートの `turnCss` と同じ順: 返してから傾ける）。向きの無い品は、前と同じ左上の置き方のまま
 */
function seatHeld(sp: Sprite, r: { x: number; y: number; w: number; h: number }, turn: Turn) {
  const kx = r.w / sp.texture.width;
  const ky = r.h / sp.texture.height;
  const turned = !!(turn.r || turn.f);
  sp.anchor.set(turned ? 0.5 : 0, turned ? 0.5 : 0);
  sp.position.set(turned ? r.x + r.w / 2 : r.x, turned ? r.y + r.h / 2 : r.y);
  sp.scale.set(turn.f ? -kx : kx, ky);
  sp.rotation = ((turn.r ?? 0) * Math.PI) / 180;
}

/** 自分の姿の今（印を書くため）。歩いているか・横向きのとき左か */
export type Pose = { x: number; y: number; dir: "side" | "front" | "back"; left: boolean; walking: boolean; mode: Mode };

/**
 * 島の定義の遊び場に足す点（`Scene.setSpots`）。`art` は足元に置く絵（採集の場所に出ている食材）、`badge` は扉の上の
 * 吹き出しの絵（コンロの吹き出しと同じ形。空いている飲食店の、いま食べられる料理の写真）
 */
export type ExtraSpot = {
  id: string;
  x: number;
  y: number;
  focus: boolean;
  art?: string | null;
  badge?: string | null;
  /**
   * 開いている店・屋台。立つ点だけでなく、**足元の広さ（`w`×`d`、まん中が `at`）のまわりのどこに着いても**届き、届いているあいだは
   * 採集・住人の「話す」より先に決めるボタンになる（屋台の裏・横から来た人が「拾う」だけになり、入れなかった）
   */
  shop?: { at: readonly [number, number]; w: number; d: number };
};

export type SceneOpts = {
  def: IslandDef;
  /** 絵の canvas を入れる箱（大きさ = 島の枠） */
  host: HTMLElement;
  /** 押した・離したを受ける面 */
  surface: HTMLElement;
  /** キーボードを受ける要素（焦点があるときだけ歩く） */
  keys: HTMLElement;
  /** いつも同じ場所に居るジョイスティック（台と玉） */
  stick: { base: HTMLElement; knob: HTMLElement };
  folk: FolkIn[];
  /** 最初の1枚を作るとき（住人・札・あやとを描かず、この窓だけを描く） */
  poster?: PosterDef;
  /** はじめの段（`tier.ts`。端末の手がかりと、前に落ちた印で決まる。決定の記録 0108） */
  tier?: Tier;
  /** 段を決め打ちする（確かめる道具。遊びながら上げ下げしない） */
  pinned?: boolean;
  /** 立つ所（作り直し・続きから）。`near` は近景のまま始める */
  start?: { x: number; y: number; near: boolean } | null;
  /** 段が替わった（遊びながらの上げ下げ・WebGL が使えずいちばん軽い段で始めた） */
  onTier?: (t: Tier) => void;
  /** 描くたびに投げて、もう描けない（呼び手が作り直す） */
  onStuck?: () => void;
  ev: SceneEvents;
  /**
   * Ver.4 の島（`v4/Isle4.tsx`）だけが渡す。いまの島は渡さない（描き方も決めるボタンも、1つも変えない）。
   * `drop` は決めるボタンの的にしない遊び場の鍵（Ver.4 に無い遊びの建物）。
   * 渡すと、**置かれていない予定地は何も描かない**（工事まえの置き物も区画も無い雪のまま。足元も歩ける。Q1-2）。
   * 島に描く予定地は、建った名所と、いま同時に建てている名所だけ（どれを置くかは包む側が `SceneView.placed` で渡す）
   */
  v4?: {
    drop: readonly string[];
    /** 先に焼いた地面の板（`tools/sprites/groundbake.mjs`）。`tiles` は行ごとの在る無し（0 は海だけの板） */
    ground: { dir: string; print: string; tiles: readonly string[] };
    /** 表紙の止まった1枚に、建った姿で写っている名所。はじめに描くときは工事から見せない（1枚と入れ替わって見える） */
    shown?: readonly string[];
  };
};

export type Scene = {
  setView: (v: SceneView) => void;
  /** 遊ぶ人の姿を替える（`look.ts` の `figureOf`） */
  setLook: (f: Figure) => void;
  /**
   * 本人と結び付いた住人の絵（結び付けが取れない人は null）。本人が島にいるあいだ、その住人は出さない
   * （同じ人が2人に見えない。G-102・決定の記録 0073）
   */
  setSelf: (icon: string | null) => void;
  /** 住人の手に持つ品と、連れて歩く子（種類の id）が届いたら差し替える。子を描くのは Ver.4 の島だけ（ほかの人と同じ） */
  setHeld: (m: Map<string, HeldArt>, pets?: Map<string, string>) => void;
  /** 板が開いているあいだは歩かない */
  setPaused: (p: boolean) => void;
  /** その遊び場の前まで歩く。`arrive` なら着いたときに `onArrive`（確かめる道具だけが使う。遊ぶ人には行き方だけを出す） */
  walkTo: (spot: string, arrive?: boolean) => void;
  /**
   * 行き方（G-128）。足元からその遊び場の戸口まで、道の上に足あとを点々と出し、行き先が画面の外なら画面のふちに
   * 向きの矢印を出す。歩くのは本人のジョイスティックか、「自動で歩く」（`walkRoute`）。着いたら消える。null で消す。
   * 着いたあと、行き先の頭の上の印だけは残す（物語の相手を示す印）。`pin: false` なら印も消す（行き方の一覧から引いた道）
   */
  setRoute: (spot: string | null, opt?: { pin?: boolean }) => void;
  /** 行き先の足あと・矢印・印を出すか（島の画面が、会話・思い出のあいだ消す。`v4/ui/layer4.ts` の `hud`） */
  hud: (on: boolean) => void;
  /** 行き方の道を自動で歩く（G-128。見わたしのあいだは何もしない） */
  walkRoute: () => void;
  /** 島の枠の中の点を押したのと同じ（描き手が届く前に押された1回を、届いてから渡す） */
  tapAt: (sx: number, sy: number) => void;
  /** @deprecated 寄せ引き。+/− は無くした（interaction.md 5章）。描き手はもう持たない。統合の最後に消す */
  zoomBy?: (d: 1 | -1) => void;
  /**
   * 段を替える（同じ段なら何もしない）。近景へは `at`（遊び場の鍵）の立つ所へ**移して**（歩かせない）降ろす。
   * `instant` は動きなし（動きを減らす設定・眠りから起きた直後）
   */
  setMode: (mode: Mode, opt?: { at?: string; instant?: boolean }) => void;
  /** 引きの解（`farLayout`）。全景のカメラはこれに合わせる */
  setFar: (out: FarOut) => void;
  /** 近景の段（G-131 の大・小）。`instant` は動きなし（覚えていた段を最初に戻すとき） */
  setZoom: (z: NearZoom, opt?: { instant?: boolean }) => void;
  /** その住人と話す（止めてこちらを向かせ、カメラを2人のまん中へ）。null で話し終わる */
  talk: (icon: string | null) => void;
  /**
   * 収穫した区画から、作物の絵が跳ねてメニューへ飛ぶ（決定の記録 0066 段4）。豊作なら跳ねが大きい。
   * 口の答えが返ってから呼ぶ（G-90）。動きを減らす設定では跳ねない
   */
  harvestFx: (field: string, art: string, bumper: boolean) => void;
  /**
   * **名所の布を外す見せ場**（Ver.4 の島。`SceneView.built` が真になる返事と一緒に呼ぶ）。カメラが名所の全体を映すまで引き、布と足場が
   * 上から落ちて建った姿が出て、少し眺めてから主人公へ戻る。終わったら `done` を1回呼ぶ（見せられないときはすぐ呼ぶ）。
   * そのあいだは歩かない
   */
  unveil: (id: string, done: () => void) => void;
  /** ほかの人を描き直す（近い順に上限まで。`walkers.ts`）。全景では描かない */
  setWalkers: (list: WalkerIn[]) => void;
  /** 自分の姿の今（印を書くため。`walkers.ts`） */
  pose: () => Pose;
  /**
   * 島の定義の遊び場に点を足す（Ver.4 の島だけが呼ぶ。`v4/Isle4.tsx`）。呼ぶたびに全部を差し替える。
   * `focus` の点は決めるボタンの的になり、どの点も行き方（`setRoute`）の行き先になる。`art` の点は、その絵を足元に置く
   */
  setSpots: (list: ExtraSpot[]) => void;
  /** 決めるボタンの的から外す、島の定義の遊び場（Ver.4 の島の中の遊びが、自分の点を出しているとき。行き先としては残る） */
  setHush: (ids: readonly string[]) => void;
  /**
   * 採集の置き物と主人公を動かす（Ver.4 の島だけ。押したことを、口の答えを待たずに見せる）。`wait` は置き物が揺れ続け、主人公が
   * かがんで手を伸ばす。`done` は置き物が1回跳ね、実が主人公の手元へ飛び、主人公が小さく跳ぶ。`stop` はそのまま止まる（断られた）。
   * 動きを減らす設定では動かさない
   */
  gatherFx?: (spot: string, phase: "wait" | "done" | "stop", verb?: "pick" | "shake" | "dig") => void;
  /**
   * 島の中の遊び（美食家・料理・名所写真家）の差し込み口を1つ渡す（Ver.4 の島だけ。`v4/world/stage.ts`）。使い終わったら `dispose()`。
   * いまの版の島では null
   */
  stage?: () => StageScope4 | null;
  /** 主人公の足元（ワールド単位）・段・いま描いている倍率（px/単位）。確かめる道具のため */
  where: () => { x: number; y: number; mode: Mode; ready: boolean; s: number; look: string | null; cam: { x: number; y: number }; looking: boolean };
  /** 確かめる道具だけが使う: その場へ移り、倍率 s（px/単位）で見る（島ぜんぶを1枚に撮る）。次の `setMode` で解ける */
  peek: (x: number, y: number, s: number) => void;
  /** 最初の1枚の絵（PNG の data URL）。`poster` のときだけ */
  posterPng: () => string | null;
  destroy: () => void;
};

/** 測った足元（絵の道ごと。測れなかった絵は null） */
const SOLID_FOOT = new Map<string, number | null>();
/**
 * 絵の足元（濃く描かれた画素のいちばん下。絵の高さに対する割合）。測れない絵は null。
 * 焼いた表（`characterBox.ts`）は薄いにじみも絵のうちに数えるので、足の下に落ち影や光を持つ絵と、着替えたばかりで表が
 * まだ古い絵は、影が足から 10 単位ほど下に離れて宙に浮いて見えた（レビュー 2026-12-22）。届いた絵を1回だけ、小さく写して測る
 * @param {string} src 絵の道（覚える鍵）
 * @param {Texture} t 届いた絵
 * @return {number | null} 足元（0〜1）
 */
function solidFoot(src: string, t: Texture): number | null {
  const had = SOLID_FOOT.get(src);
  if (had !== undefined) return had;
  let y: number | null = null;
  try {
    const H = 96;
    const W = Math.max(8, Math.round((H * t.width) / t.height));
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const c = cv.getContext("2d", { willReadFrequently: true })!;
    c.drawImage(t.source.resource as CanvasImageSource, 0, 0, W, H);
    const d = c.getImageData(0, 0, W, H).data;
    for (let j = H - 1; j >= 0 && y === null; j--) {
      let n = 0;
      for (let i = 0; i < W; i++) if (d[(j * W + i) * 4 + 3] > 200) n++;
      if (n >= 3) y = (j + 1) / H;
    }
    cv.width = cv.height = 0;
  } catch {
    /* 読めない絵（別の置き場の絵）は、焼いた表のまま */
  }
  SOLID_FOOT.set(src, y);
  return y;
}
/** 焼いた表の足元と、測った足元のうち、上にあるほう（表より下へは動かさない） */
const footAt = (src: string, t: Texture, foot: number) => Math.min(foot, solidFoot(src, t) ?? foot);

type Ob = { x: number; y: number; r: number };
type Dir = "side" | "front" | "back";
/** 見えている世界の矩形（ワールド単位）。描くときの倍率は `W / w` */
type View = { x0: number; y0: number; w: number; h: number };


function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    if (!url) return ok(null);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
}

/**
 * 1回だけ GPU へ送って手放す絵（地面の板と、近景の細かい建物）。`ImageBitmap` で開くと、開く仕事が描く手を止めず、送ったあとに閉じて画素を
 * その場で返せる（`Image` は、いつ返すかを端末が決める）。作れない端末では `Image`
 */
async function openOnce(url: string, had?: Promise<Blob | null>): Promise<HTMLImageElement | ImageBitmap | null> {
  if (typeof createImageBitmap === "function") {
    try {
      const b = await had;
      if (b) return await createImageBitmap(b);
      const r = await fetch(url);
      if (r.ok) return await createImageBitmap(await r.blob());
    } catch {
      /* 開けなければ、ふつうの読みかたで */
    }
  }
  return loadImage(url);
}
/**
 * 島ぜんぶの地面の、0.3px を越える細かさの1枚（`groundbake.mjs`）。引きで1単位が 0.4px までの端末（画素比 2 のスマホとタブレット）は
 * 0.4px の1枚で足りる（0.5px の1枚は開くと 22MB で、映る細かさより多い分は見えない）。表紙の1枚を焼くときは、いつも細かいほう
 */
const farFile = (ppu: number, poster: boolean) => (!poster && ppu <= 0.405 ? "far-md" : "far");

/**
 * 縮めて使う絵を、一度に3枚まで開く。縮めた写しができたら元の画素はすぐ閉じる（`closeImg`）ので、はじめの百枚あまりを同時に
 * 開いて積み上げない。取りにいくのは待たない（開く順だけ待つ）
 */
const OPEN_MAX = 3;
let opening = 0;
const openWait: (() => void)[] = [];
async function openInTurn(url: string): Promise<{ img: HTMLImageElement | ImageBitmap | null; done: (keep?: boolean) => void }> {
  const got = fetch(url)
    .then((r) => (r.ok ? r.blob() : null))
    .catch(() => null);
  await got;
  if (opening >= OPEN_MAX) await new Promise<void>((ok) => openWait.push(ok));
  else opening++;
  const img = await openOnce(url, got);
  let over = false;
  return {
    img,
    done: (keep = false) => {
      if (over) return;
      over = true;
      if (!keep) closeImg(img);
      /* 次に待っている人へ、番をそのまま渡す */
      const next = openWait.shift();
      if (next) next();
      else opening--;
    },
  };
}
const closeImg = (r: unknown) => {
  if (typeof ImageBitmap !== "undefined" && r instanceof ImageBitmap) r.close();
};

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

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerpView = (a: View, b: View, t: number): View => ({
  x0: a.x0 + (b.x0 - a.x0) * t,
  y0: a.y0 + (b.y0 - a.y0) * t,
  w: a.w + (b.w - a.w) * t,
  h: a.h + (b.h - a.h) * t,
});

const editable = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};

/** 点から折れ線までの近さ */
function nearPath(x: number, y: number, pts: readonly (readonly [number, number])[]): number {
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

/** 点が多角形の中か（偶奇） */
function inPoly(x: number, y: number, poly: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) inside = !inside;
  }
  return inside;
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

/** 描き手が出した知らせの控え（時刻・何フレーム目か・知らせ・引数） */
type Trail = { t: number; f: number; e: string; a: unknown[] }[];

/** 確かめる道具のために、描き手が出した知らせを残す（モックサーバーのときだけ。本物の島では包まない） */
function watched(ev: SceneEvents, trail: Trail, frameNo: () => number): SceneEvents {
  const out: Record<string, unknown> = {};
  for (const [k, f] of Object.entries(ev)) {
    if (typeof f !== "function") continue;
    out[k] = (...a: unknown[]) => {
      trail.push({ t: performance.now(), f: frameNo(), e: k, a });
      if (trail.length > 600) trail.splice(0, trail.length - 600);
      (f as (...x: unknown[]) => void)(...a);
    };
  }
  return out as SceneEvents;
}

export async function createScene(opts: SceneOpts): Promise<Scene> {
  const { def, host, surface, keys: keyEl, stick: stickEls } = opts;
  const poster = opts.poster ?? null;
  /** 端末に合わせた段と、その中身（`tier.ts`）。遊びながら替わる（`setTier`） */
  let tier: Tier = poster ? 0 : (opts.tier ?? 0);
  let spec = TIERS[tier];
  /**
   * 確かめる道具の口（`window.__gameCam`）を出すか。モックサーバー（手元の配り）のときと、手元の配りの Ver.4 の撮影の台
   * （`?v4mock=1`。予定地の姿・住人の近さを Ver.4 の島で数える。Q1）のときだけ
   */
  const probe = !poster && (mockFlagOf() !== null || (!!opts.v4 && onLocal() && new URLSearchParams(window.location.search).has("v4mock")));
  const trail: Trail = [];
  /** 描いたフレームの数（確かめる道具が、切り替えが何フレームで終わったかを数える） */
  let frameNo = 0;
  const ev: SceneEvents = probe ? watched(opts.ev, trail, () => frameNo) : opts.ev;
  const geo = makeGeo(def);
  const { walkable, onLand, riverDist, spots, spotById, stoveAt } = geo;
  const WORLD = def.world;
  const SQUARE = def.square;
  /** かまどの広場の北の門（座標で持つ。いまの y − 158 の式の代わり。interaction.md 6.1） */
  const gate = { x: def.kitchen.gate[0], y: def.kitchen.gate[1] };
  /** 着せ替えの家（decisions2 1-7）。島の定義の欄は包み A が足す（契約の型にはまだ無いので、在れば読む） */
  const wardrobe = def.wardrobe ?? null;
  /** 決めるボタンの的にしない遊び場（Ver.4 の島だけ。いまの島では空） */
  const dropSpot = new Set(opts.v4?.drop ?? []);
  /** 足した点（`setSpots`。Ver.4 の島だけ） */
  let extra: ExtraSpot[] = [];
  /** いまだけ的から外す遊び場（`setHush`） */
  let hushed: ReadonlySet<string> = new Set();
  /** 島の中の遊びの差し込み口（Ver.4 の島だけ。作り終わりに入る） */
  let core: Core4 | null = null;
  const cp = def.centerpiece;
  /** 遊び場の立つ所。着せ替えの家は、島の定義の欄（包み A）が遊び場の表に入るまで、家の立つ所から作る */
  /**
   * 第2版の新しい施設（種の小屋・動物病院・鶏小屋。G-136）のうち、絵が届いて島に描いたものの立つ所。
   * 島の定義の遊び場の表（`layout.ts` の `spots`）に入るまで、ここで家の立つ所から作る（着せ替えの家と同じ）
   */
  const drawnFacilities = newFacilities(def).filter(([, h]) => hasGameArt(h.art));
  /*
   * Ver.4 の島（`homes` を持つ島）は、宿・編集所の建物を街並みとして型で描く（絵が届く前から島に在る）ので、
   * 行き先としての立つ所は初日から引ける。絵の届くのを待つと、行き方の「宿」「編集所」が行き先を持たず、
   * 建物を押しても着かなかった。決めるボタンの的（`focusOf`）には足さない（宿の前で台所のボタンを奪わない）
   */
  const townFacilities = def.homes?.length ? newFacilities(def) : [];
  const spotOf = (id: string): { id: string; x: number; y: number; kind: string } | null => {
    const s = spotById(id) ?? (id === "wardrobe" && wardrobe ? { id, x: wardrobe.stand[0], y: wardrobe.stand[1], kind: "town" } : null);
    if (s) return s;
    const f = drawnFacilities.find(([k]) => k === id) ?? townFacilities.find(([k]) => k === id);
    if (f) return { id, x: f[1].stand[0], y: f[1].stand[1], kind: "town" };
    const e = extra.find((q) => q.id === id);
    return e ? { id, x: e.x, y: e.y, kind: "extra" } : null;
  };

  const vw = () => (poster ? Math.round(poster.w * poster.res) : host.clientWidth || window.innerWidth);
  const vh = () => (poster ? Math.round(poster.h * poster.res) : host.clientHeight || window.innerHeight);
  const resOf = () => (poster ? 1 : Math.min(window.devicePixelRatio || 1, spec.res));
  let res = resOf();
  /** 近景の段（G-131 の2段。1 = ちかく、`NEAR_SMALL_K` = 見わたす）。映す世界の広さを何倍にするか */
  let nearK = 1;
  /**
   * 見わたし（G-144）。あやとはその場に立ったまま、ジョイスティック・1本指のドラッグ・矢印は**カメラだけ**を動かす。
   * 押して歩く・案内の歩き・話しかけも止める（オーナー 2026-12-09「ひろくの時はジョイスティックで動けはせず、カメラだけ動くようにしたい」）
   */
  let looking = false;
  /** 近景の倍率（px/単位） */
  const sN = () => (poster ? poster.res : sNear(vw(), vh()) / nearK);
  /* 全景は世界の外（海）も映る。枠の地の色と同じ平らな色にして、縁を見せない（interaction.md 1.4） */
  const sea = getComputedStyle(host).getPropertyValue("--gi-sea").trim() || "#3aa8c8";

  const openRenderer = (preference: "webgl" | "canvas"): Promise<Renderer> =>
    autoDetectRenderer({
      /* 並びで渡すと、書いた描き方だけを試す（WebGPU には回さない） */
      preference: [preference],
      width: vw(),
      height: vh(),
      resolution: res,
      autoDensity: !poster,
      antialias: false,
      background: sea,
      preserveDrawingBuffer: !!poster,
      /* 当たり・字・読み上げの仕組みは使わない（押すのは DOM で受ける）。読まずに済ませる */
      skipExtensionImports: true,
    });
  /* WebGL が使えない端末（切ってある・古い・もう置き場をもらえない）は、ふつうのキャンバスに描く */
  const renderer: Renderer = spec.canvas
    ? await openRenderer("canvas")
    : await openRenderer("webgl").catch((e) => {
        if (poster) throw e;
        tier = 3;
        spec = TIERS[3];
        res = resOf();
        opts.onTier?.(3);
        return openRenderer("canvas");
      });
  const canvas = renderer.canvas as HTMLCanvasElement;
  canvas.className = "play-canvas";
  host.prepend(canvas);

  /** いちばん大きく描くとき、ワールド1単位が画面の何画素になるか（絵を縮める上限。近景の倍率） */
  const pxMax = poster ? poster.res : sN() * 1.1 * res;
  /** 印の絵（矢印・足あと）を描く細かさ。画面に出る大きさより細かく描いても見えないので、画素比の低い端末は下げる */
  const mpx = Math.min(MARK_PX, Math.max(3, Math.ceil(pxMax)));
  /** 絵を縮めるときの余裕。画面に描くときは `pxMax` がもう1割の余裕を持っているので、重ねない（重ねた分の画素は見えず、置き場だけが増えた） */
  const SPARE = poster ? 1.1 : 1;

  /* ------------------------------------------------------------ 絵を読む */

  /**
   * 描き手を片づけた（`destroy`）。片づけたあとに届いた絵は置かない（片づけた絵に触ると投げる）。
   * 作っている途中で片づけられることがある（島の枠が歩く画面を Ver.4 の島に替えたとき・ページを離れたとき）
   */
  let gone = false;
  const tex = new Map<string, Texture>();
  /** 読んだ絵の画素が、元の絵の 1px の何倍か（1 なら元のまま。小さい写しなら 0.25 前後）。置くときに戻す */
  const shrink = new Map<string, number>();
  const loading = new Map<string, Promise<Texture | null>>();
  const owned: Texture[] = [];
  /** 建物の絵の、いちばん大きく使うときの縮尺（元の絵の 1px あたりの単位）。元の絵に差し替えるときに使う */
  const kOf = new Map<string, number>();
  /** 小さい写しで読んだ建物の絵（道 → 写し）。元の絵から写しに戻すときに使う */
  const loTex = new Map<string, { t: Texture; f: number }>();
  /** 元の絵に差し替えた建物の絵（道 → 元の絵。読んでいるあいだは null） */
  const hiTex = new Map<string, { t: Texture; f: number } | null>();
  /** 建物の絵の画素の置き場 → 絵の道（写しも元の絵も。近景の周りの建物を探すときに引く） */
  const srcUrl = new Map<unknown, string>();

  /**
   * 絵をこの場で GPU へ送る。送らずにおくと、最初の1枚を描く瞬間に全部の絵がまとめて送られ、
   * 4 倍に絞った端末で約 2 秒、メインスレッドが止まる。絵が届くたびに送れば、1枚ぶんずつに割れる
   */
  function sendNow(t: Texture) {
    try {
      (renderer.texture as unknown as { initSource?: (s: unknown) => void }).initSource?.(t.source);
    } catch {
      /* 送れなくても、描くときに送られる */
    }
  }
  const upQ: Texture[] = [];
  let upRun: Promise<void> | null = null;
  const nextFrame = () =>
    new Promise<void>((ok) => {
      let d = false;
      const f = () => {
        if (!d) {
          d = true;
          ok();
        }
      };
      requestAnimationFrame(f);
      setTimeout(f, 80);
    });
  async function pump() {
    while (upQ.length) {
      let px = 0;
      while (upQ.length && px < 1e6) {
        const t = upQ.shift()!;
        /* 片づけた絵は送らない（画素の置き場がもう無い） */
        if (gone || !t.source) continue;
        sendNow(t);
        px += t.source.pixelWidth * t.source.pixelHeight;
      }
      await nextFrame();
    }
    upRun = null;
  }
  function upload(t: Texture) {
    upQ.push(t);
    upRun ??= pump();
  }

  /**
   * この割合より縮めなくて済む絵は、縮めずにそのまま使う。縮めると GPU の置き場は減るが、縮めた写しのキャンバスが手元に残る。
   * 軽くした段はキャンバスの予算が狭い（15〜20MB）ので控えめに、いちばん細かい段は GPU の予算のほうが狭いので多めに縮める
   */
  const asIs = () => (poster ? 0.8 : tier ? 0.72 : 0.9);
  /**
   * 読んだ絵を、割合 `f`（読んだ絵の 1px に対する）まで縮めて画素の置き場にする。縮めなかったら `f` は 1。
   * `mip` が偽なら縮めた段（ミップマップ。画素の 1/3 を足す）を作らない（近景でしか使わない細かい絵）
   */
  function texOf(img: HTMLImageElement | ImageBitmap, f: number, mip = true): { t: Texture; f: number } {
    if (f >= asIs()) return { t: new Texture({ source: new ImageSource({ resource: img, autoGenerateMipmaps: mip }) }), f: 1 };
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(img.width * f));
    cv.height = Math.max(1, Math.round(img.height * f));
    const c = cv.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.drawImage(img, 0, 0, cv.width, cv.height);
    return { t: new Texture({ source: new CanvasSource({ resource: cv, autoGenerateMipmaps: mip }) }), f: cv.width / img.width };
  }

  /**
   * 絵を1枚読む。`k` はその絵をいちばん大きく使うときの縮尺（1px あたりのワールド単位）。
   * 絵の寸法で決まるとき（姿）は、元の絵の高さ（px）から縮尺を出す関数で渡す。
   * 建物の絵は、まず小さい写し（`art.ts` の `baseOf`。スマホは1単位 1.6px、ほかは 2.5px 前後）を読む。引きと遠くの建物は
   * これで足り、近景のカメラの周りに入った建物だけ `stepSharp` が細かい絵に差し替える（写しが読めなければ元の絵を読む）。
   * 建物ではない置き物（採集・コンロ・作物など）で中くらいの写しだけを持つ絵は、近景がそれで足りる端末ではそれを読んだまま使う
   */
  function need0(url: string, k: number | ((px: number) => number)): Promise<Texture | null> {
    const had = tex.get(url);
    if (had) return Promise.resolve(had);
    const wait = loading.get(url);
    if (wait) return wait;
    /* 最初の1枚を作るとき（`poster`）は差し替えが無いので、いつも小さい写し */
    /** 引き専用の小さい写し（`farArt`）は、道のうしろに印が付いている。元の絵の表は、印を外した道で引く */
    const raw = url.split("#")[0];
    const lo = poster ? loOf(raw) : baseOf(raw, pxMax);
    const md = lo || poster ? null : mdOf(raw);
    /* 高さから縮尺を出す絵（採集の粉ひき・香草）も、元の高さは目録に在るので、読む前に足りるか分かる */
    const from = lo ?? (md && (typeof k === "number" ? k : k(md.full)) * pxMax <= md.f * MD_SLACK ? md : null);
    /* 縮めて使うと読む前に分かる絵は、縮めた写しができたら開いた画素をその場で返す（`Image` は、いつ返すかを端末が決めるので、
       縮めた写しと元の画素の両方が残る） */
    const tall = from ? null : tallOf(raw);
    const k0 = typeof k === "number" ? k : from && md ? k(md.full) : tall ? k(tall) : null;
    const thin = !poster && k0 !== null && (k0 * pxMax * SPARE) / (from?.f ?? 1) < asIs();
    let done: (keep?: boolean) => void = () => {};
    const open = async (src: string): Promise<HTMLImageElement | ImageBitmap | null> => {
      if (!thin) return loadImage(src);
      const o = await openInTurn(src);
      done = o.done;
      if (!o.img) done();
      return o.img;
    };
    const p = (from ? open(from.src) : Promise.resolve(null)).then(async (small) => {
      const img = small ?? (await open(raw));
      if (!img || gone) {
        done();
        loading.delete(url);
        if (!gone) late.missed(url, () => void need0(url, k));
        return null;
      }
      const base = small ? from!.f : 1;
      const kk = typeof k === "number" ? k : k((img instanceof HTMLImageElement ? img.naturalHeight : img.height) / base);
      let got: { t: Texture; f: number } | null = null;
      try {
        got = texOf(img, Math.min(1, (kk * pxMax * SPARE) / base));
      } finally {
        /* 縮めた写しに写し終えた。縮めなかった絵は、画素をそのまま使うので閉じない */
        done(!!got && got.t.source.resource === (img as unknown));
      }
      owned.push(got.t);
      upload(got.t);
      tex.set(url, got.t);
      shrink.set(url, base * got.f);
      if (small && lo && raw === url) {
        kOf.set(url, kk);
        loTex.set(url, { t: got.t, f: base * got.f });
        srcUrl.set(got.t.source, url);
      }
      late.arrived(url, got.t);
      return got.t;
    });
    loading.set(url, p);
    return p;
  }

  /** 読めなかった絵の読み直しと、届いたときの差し込み（`late.ts`）。1枚を作るときは待たない */
  const late = makeLate<Texture>({ gone: () => gone || !!poster, had: (k) => tex.get(k), gate: () => buildGate, hidden: () => document.hidden });
  /**
   * 描き手を作るあいだ（`buildGate` が在るあいだ）は、絵が届いても、届いたあとの仕事（`.then`）を動かさない。
   * 作る仕事は割れ目ごとに主導権を返す（`slice.ts`）ので、割れ目のあいだに `.then` が先に動くと、
   * まだ宣言していない値を読んで落ちる。**読み込みは今まで通り先に始め**、続きだけを作り終わりまで待たせる
   * （作り終わると同じ順で動く。割れ目が無かった頃は、作り終わるまで動けなかったのと同じ）
   */
  let buildGate: Promise<void> | null = null;
  let openGate: () => void = () => {};
  function need(url: string, k: number | ((px: number) => number)): Promise<Texture | null> {
    const p = need0(url, k);
    /* 作り終えて門が開いたとき、待たせていた続きを1つずつ別の仕事にする（まとめて動かすと、1回で 2 秒ほど止まる）。
       片づけたあとに届いた絵は、無かったことにする（受け手はどれも、絵が無ければ何もしない） */
    return late.hook(url, (buildGate ? buildGate.then(yieldMain).then(() => p) : p).then((t) => (gone ? null : t)));
  }
  /** 絵を何枚かまとめて待つ（ペットの歩きの組）。欠けていた1枚があとから届いたら、もう一度呼ぶ */
  function needAll(urls: (string | null)[], k: (px: number) => number, f: (ts: (Texture | null)[]) => void) {
    void Promise.all(urls.map((u) => (u ? need(u, k) : Promise.resolve(null)))).then((ts) => {
      urls.forEach((u, i) => u && !ts[i] && late.when(u, () => needAll(urls, k, f)));
      f(ts);
    });
  }
  const needArt = (a: Art) => need(a.src, a.src.endsWith(FAR_TAG) ? a.k * FAR_K : a.k);
  /**
   * 引きでだけ見せる絵（建てている途中の足場・水の上の名所の姿）を、引きで足りる細かさで持つ形。近景の細かさで持つと、
   * 引きでは数十 px にしか映らない1枚が、絵の置き場を 2〜4MB ずつ使う。同じ絵の近景の細かさとは別の1枚として覚える
   */
  const FAR_TAG = "#far";
  const FAR_K = Math.min(1, (0.5 * res) / pxMax);
  const farArt = (a: Art): Art => (poster ? a : { ...a, src: a.src + FAR_TAG });
  /** 読んだ絵を手放す（使っている置き物が無くなってから呼ぶ）。次に要るときは、また読む */
  function forget(url: string) {
    const t = tex.get(url);
    if (!t) return;
    blunt(url);
    const cur = tex.get(url) ?? t;
    tex.delete(url);
    shrink.delete(url);
    loading.delete(url);
    kOf.delete(url);
    loTex.delete(url);
    srcUrl.delete(cur.source);
    const i = owned.indexOf(cur);
    if (i >= 0) owned.splice(i, 1);
    cur.destroy(true);
  }

  /** 街の家（9つの入口）とレシピ屋・着せ替えの家。名前は `PLACES` が持つ */
  type HouseIn = { id: string; spot: string; h: HouseDef; label: string };
  const houses: HouseIn[] = [
    ...PLACES.filter((p) => def.town[p.id]).map((p) => ({ id: p.id, spot: `town:${p.id}`, h: def.town[p.id], label: p.label })),
    { id: "recipe", spot: "recipe", h: def.recipe, label: NAMES.recipe },
    ...(wardrobe ? [{ id: "wardrobe", spot: "wardrobe", h: wardrobe, label: NAMES.wear }] : []),
    ...(def.petShop ? [{ id: "petshop", spot: "petshop", h: def.petShop, label: PET_SHOP_LABEL }] : []),
    ...(def.store ? [{ id: STORE_AT, spot: STORE_AT, h: def.store, label: STORE_LABEL }] : []),
    /* 第2版の新しい施設（種の小屋・動物病院・鶏小屋。G-136）は、絵が目録に届いた日から描く */
    ...newFacilities(def)
      .filter(([, h]) => hasGameArt(h.art))
      .map(([id, h]) => ({ id, spot: id, h, label: NEW_FACILITY_LABEL[id] ?? "" })),
  ];
  const propArt = (p: NonNullable<HouseDef["prop"]>) => spriteArt(p.sprite, p.h);

  /* 町の絵と飾りは、はじめに全部読む。かまど・予定地・料理・姿は、使うときに読む */
  {
    const first: Promise<unknown>[] = firstArts(def).map((a) => needArt(a));
    first.push(need(AYATO_WALK_SRC, 1));
    /* 札の字は、ページの字が届いてから焼く（届く前に焼くと、端末の字で固まる） */
    if (!poster)
      first.push(
        Promise.race([document.fonts?.load(signFont(40), `${NAMES.errand}${NAMES.recipe}${NAMES.market}${NAMES.kitchen}工事中${NAMES.wear}${PLOTS.map((q) => q.name).join("")}`) ?? Promise.resolve(), new Promise((ok) => setTimeout(ok, 1500))]),
      );
    await Promise.all(first);
    await (upRun as Promise<void> | null);
  }
  /* ここから先は、割れ目ごとに主導権を返しながら作る（`slice.ts`）。割れ目のあいだ、絵の続きは動かさない（`buildGate`） */
  buildGate = new Promise<void>((ok) => (openGate = ok));
  sliceStart();

  /* ------------------------------------------------------------ 舞台 */

  await cut(599);
  const stage = new Container();
  await cut(601);
  /* カメラが動くたびに 600 個ほどの物の置き場を計算し直さない（動かすのは箱1つ） */
  const world = new Container({ isRenderGroup: true });
  await cut(603);
  stage.addChild(world);
  /** 島ぜんぶの地面の板（近景の細かい板が見える所を全部覆ったら隠す。同じ画面を2回塗らない） */
  await cut(606);
  const baseGround: Sprite[] = [];
  /* 地面は1枚に描いて、4枚に切って貼る。1枚のままだと 2400px になり、
     古い端末の上限（2048px）を越える */
  await cut(610);
  /** 先に焼いた地面（Ver.4 の島）。読めなかったら null にして、下でいままでどおり描く */
  let baked = opts.v4?.ground ?? null;
  const bakedUrl = (name: string) => `${baked!.dir}/${name}.webp?v=${baked!.print}`;
  /**
   * 開いた地面を GPU へ送り、画素を閉じる（描く置き場が戻ったときは `groundBack` が読み直す）。キャンバスに描く段は、
   * 描くたびに要るので閉じない（手放すときに閉じる）
   */
  const sendOnce = (img: HTMLImageElement | ImageBitmap): Texture => {
    const src = new ImageSource({ resource: img });
    /* 映っていないあいだに Pixi に捨てさせない（もう一度送る画素を持っていない） */
    src.autoGarbageCollect = false;
    const gl = (renderer as unknown as { gl?: WebGLRenderingContext; texture?: { initSource?: (s: unknown) => void } }).gl;
    if (gl && !gl.isContextLost() && typeof ImageBitmap !== "undefined" && img instanceof ImageBitmap) {
      (renderer as unknown as { texture: { initSource: (s: unknown) => void } }).texture.initSource(src);
      img.close();
    }
    return new Texture({ source: src });
  };
  /**
   * 描いた1枚を、いま GPU へ送ってキャンバスの画素を返す（描き直しがすぐ済む絵だけ。描く置き場が戻ったときは、呼び手が捨てて作り直す）。
   * キャンバスに描く段は、描くたびに要るので返さない
   */
  const sendOnly = (t: Texture, cv: HTMLCanvasElement) => {
    const gl = (renderer as unknown as { gl?: WebGLRenderingContext }).gl;
    if (!gl || gl.isContextLost()) return;
    t.source.autoGarbageCollect = false;
    sendNow(t);
    cv.width = cv.height = 0;
  };
  let farName = "far-lo";
  if (baked) {
    /* 島ぜんぶの1枚（1単位 0.25・0.4・0.5px）。引きの倍率で足りる、いちばん小さいものを選ぶ（画素比 2 のスマホとタブレットは 0.4） */
    const gl = (renderer as unknown as { gl?: WebGLRenderingContext }).gl;
    const ppu = poster ? poster.res : farLayout(farIn(def), vw(), vh()).s * res;
    const big = !!gl && spec.ground === "hi" && ppu > 0.3 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096;
    if (big) farName = farFile(ppu, !!poster);
    const img = await openOnce(bakedUrl(farName));
    if (img) {
      const [iw, ih] = [img.width, img.height];
      const t = sendOnce(img);
      owned.push(t);
      const g = new Sprite(t);
      g.scale.set(WORLD.w / iw, WORLD.h / ih);
      world.addChild(g);
      baseGround.push(g);
    } else baked = null;
  }
  if (!baked) {
    await cut(612);
    const full = await paintGroundAsync(geo, cut);
    await cut(614);
    const tw = Math.ceil(full.width / 2);
    await cut(616);
    const th = Math.ceil(full.height / 2);
    await cut(618);
    for (let j = 0; j < 2; j++) {
      await cut(620);
      for (let i = 0; i < 2; i++) {
        await cut(622);
        const cv = document.createElement("canvas");
        cv.width = Math.min(tw, full.width - i * tw);
        cv.height = Math.min(th, full.height - j * th);
        cv.getContext("2d")!.drawImage(full, -i * tw, -j * th);
        const t = new Texture({ source: new CanvasSource({ resource: cv }) });
        owned.push(t);
        upload(t);
        await cut(1);
        const g = new Sprite(t);
        g.position.set((i * tw) / GROUND_RES, (j * th) / GROUND_RES);
        g.scale.set(1 / GROUND_RES);
        world.addChild(g);
        baseGround.push(g);
      }
    }
    await cut(638);
    full.width = full.height = 0;
  }
  /**
   * 近景の細かい地面（近景の作り込み）。島ぜんぶの地面は 1px/単位なので、寄ると石畳の目地や雪の縁がにじむ。
   * 近景のあいだだけ、見えている所のまわりを `FINE` 単位の板に切って、画面の画素に近い解像度で描き直して重ねる。
   * 描くのは手の空いたとき1枚ずつ（歩きのフレームを止めない）。遠くへ行った板は捨てる（`FINE_KEEP` 枚まで）
   */
  await cut(639);
  const fine = new Container();
  await cut(641);
  world.addChild(fine);
  await cut(643);
  const fineTiles = new Map<string, { s: Sprite; t: Texture; used: number; bytes?: number }>();
  await cut(645);
  let fineRes = 0;
  await cut(647);
  let finePending = false;
  await cut(649);
  const FINE = 256;
  /** 持っておく板の数（板の画素の合計が段の上限 `groundBytes` に収まる数）。行き来で描き直さない */
  const fineKeep = (R: number) => Math.max(9, Math.floor(spec.groundBytes / ((FINE * R) ** 2 * 4)));
  /** 近景の倍率と端末の画素の比から、板の解像度（px/単位）。2〜3.5 の 0.5 きざみ（にじまない最小で、重さを抑える） */
  const fineResNow = () => Math.max(2, Math.min(3.5, Math.ceil(sN() * res * 2) / 2));
  function fineDrop(key: string) {
    const f = fineTiles.get(key);
    if (!f) return;
    fine.removeChild(f.s);
    f.s.destroy();
    const img = f.t.source.resource as unknown;
    f.t.destroy(true);
    closeImg(img);
    fineTiles.delete(key);
  }
  /** 描く置き場が戻った（中身は空）。閉じた地面は Pixi が送り直せないので、読み直す */
  let groundLost = false;
  let groundTry: ReturnType<typeof setTimeout> | null = null;
  function groundBack() {
    if (!baked) return;
    for (const k of [...fineTiles.keys()]) fineDrop(k);
    tileFail.clear();
    groundLost = true;
    groundRead(true);
  }
  /** 島ぜんぶの1枚を置き換える（前の1枚は手放す） */
  function groundPut(t: Texture, iw: number, ih: number) {
    const g = baseGround[0];
    const old = g.texture;
    const i = owned.indexOf(old);
    if (i >= 0) owned[i] = t;
    g.texture = t;
    g.scale.set(WORLD.w / iw, WORLD.h / ih);
    old.destroy(true);
  }
  /**
   * 島ぜんぶの1枚を読み直す。読めないあいだは、その場で粗く描いた地面を敷いておき（中身の無い1枚のままだと、地面が海の色になる）、
   * 読めるまで 10 秒ごと・電波が戻ったとき・画面に戻ったときに読み直す（前は1回だけで、電波の無い所では直らなかった）
   */
  function groundRead(first = false) {
    if (groundTry) clearTimeout(groundTry);
    groundTry = null;
    void openOnce(bakedUrl(farName)).then((img) => {
      if (gone || !groundLost) return closeImg(img);
      if (img) {
        groundLost = false;
        const [iw, ih] = [img.width, img.height];
        return groundPut(sendOnce(img), iw, ih);
      }
      if (first) {
        const cv = paintGround(geo, { x: 0, y: 0, w: WORLD.w, h: WORLD.h, res: 0.3 });
        groundPut(new Texture({ source: new CanvasSource({ resource: cv }) }), cv.width, cv.height);
      }
      if (groundTry) clearTimeout(groundTry);
      groundTry = setTimeout(groundRead, 10_000);
    });
  }
  /** 読んでいる板と、読めなかった板（次に試す時刻） */
  const tileBusy = new Set<string>();
  const tileFail = new Map<string, number>();
  /** カメラの前の位置と、動いている向き（-1〜1 にならしたもの。先読みに使う） */
  const eyeAt = { x: 0, y: 0 };
  const eyeGo = { x: 0, y: 0 };
  /** いま映っている世界の矩形（板が届いたときに、画面の中かを見る） */
  const shown = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** 届いた板が濃くなりきるまで（ミリ秒）。コマの数で数えると、描くのが遅い端末ほど長くぼけて見える */
  const TILE_IN_MS = 130;
  /** 倍率が替わったあと、見える所の板がそろうのを待って、いっぺんに出す上限（ミリ秒） */
  const TILE_WAIT_MS = 1500;
  let tileLv = "";
  let tileSettle = 0;
  let tileAt = 0;
  /**
   * 次に映る所の板を、圧縮したまま（1枚 3〜30KB）取っておく。押してから取りに行くと、その分だけぼけた地面が見える。
   * 全景では降りる所の板、近景では見わたしたときの板
   */
  const tileWarm = new Map<string, Promise<Blob | null>>();
  const TILE_WARM_MAX = 96;
  const saving = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  function tileLevel(k: number): "hi" | "lo" {
    return spec.ground === "hi" && (sNear(vw(), vh()) / k) * res > 1.7 ? "hi" : "lo";
  }
  let warmFor = "";
  function warmTiles(x: number, y: number, k: number) {
    if (!baked || saving) return;
    const lv = tileLevel(k);
    const id = `${lv}:${Math.round(x / FINE)}:${Math.round(y / FINE)}:${vw()}:${vh()}`;
    if (id === warmFor) return;
    warmFor = id;
    const s = sNear(vw(), vh()) / k;
    const [w, h] = [vw() / s, vh() / s];
    const m = FINE / 4;
    const top = y - h * FOOT;
    for (let j = Math.max(0, Math.floor((top - m) / FINE)); j <= Math.floor((top + h + m) / FINE); j++)
      for (let i = Math.max(0, Math.floor((x - w / 2 - m) / FINE)); i <= Math.floor((x + w / 2 + m) / FINE); i++) {
        const key = `${lv}:${i}:${j}`;
        if (baked.tiles[j]?.[i] !== "1" || tileWarm.has(key) || fineTiles.has(key) || tileBusy.has(key)) continue;
        const p = fetch(bakedUrl(`${lv}/${i}-${j}`), { priority: "low" } as RequestInit)
          .then((r) => (r.ok ? r.blob() : null))
          .catch(() => null);
        tileWarm.set(key, p);
        void p.then((b) => b || tileWarm.delete(key));
      }
    for (const k0 of [...tileWarm.keys()].slice(0, Math.max(0, tileWarm.size - TILE_WARM_MAX))) tileWarm.delete(k0);
  }
  /**
   * 先に焼いた地面の板を、カメラの周りだけ読んで貼る（`groundbake.mjs`）。細かさは映る倍率で選び（見わたす・画素比 1 は
   * 軽い写し）、段の上限を越えた分は長く映っていない順に手放す。**歩くほど増えない**
   */
  function stepBaked(v: View, now: number) {
    shown.x0 = v.x0;
    shown.y0 = v.y0;
    shown.x1 = v.x0 + v.w;
    shown.y1 = v.y0 + v.h;
    const lv = tileLevel(nearK);
    const step = Math.min(1, Math.max(0, now - tileAt) / TILE_IN_MS);
    tileAt = now;
    if (lv !== tileLv || tr || zt) {
      tileLv = lv;
      tileSettle = now + TILE_WAIT_MS;
    }
    const has = (i: number, j: number) => baked!.tiles[j]?.[i] === "1";
    const range = (m: number, q: View = v) => ({
      i0: Math.max(0, Math.floor((q.x0 - m) / FINE)),
      j0: Math.max(0, Math.floor((q.y0 - m) / FINE)),
      i1: Math.min(Math.ceil(WORLD.w / FINE) - 1, Math.floor((q.x0 + q.w + m) / FINE)),
      j1: Math.min(Math.ceil(WORLD.h / FINE) - 1, Math.floor((q.y0 + q.h + m) / FINE)),
    });
    /* 切り替えの途中は、行き先で見える所の板を先に読む（途中の広い画で島じゅうの板を読みに行くと、着いた所の板があとになる） */
    const to = tr || zt ? nearView() : v;
    const see = range(0);
    let covered = !tr;
    for (let j = see.j0; j <= see.j1 && covered; j++) for (let i = see.i0; i <= see.i1; i++) if (has(i, j) && (fineTiles.get(`${lv}:${i}:${j}`)?.s.alpha ?? 0) < 1) covered = false;
    /* 見える所を板が全部覆っていれば、下の1枚は塗らない（塗る画素が半分になる）。キャンバスに描く段は板の継ぎ目に
       下の色が出るので残す */
    for (const g of baseGround) g.visible = !covered || spec.canvas;
    const near = range(FINE / 2, to);
    const cx = to.x0 + to.w / 2;
    const cy = to.y0 + to.h / 2;
    /* 倍率が替わったら、見える所の板がそろうまで出さずに待ち、いっぺんに濃くする（1枚ずつ替わると、ぼけた所と鮮明な所の
       まっすぐな継ぎ目が走る）。待つあいだは、前の細かさの板が見えている */
    const goal = range(0, to);
    let whole = true;
    for (let j = goal.j0; j <= goal.j1 && whole; j++) for (let i = goal.i0; i <= goal.i1; i++) if (has(i, j) && !fineTiles.has(`${lv}:${i}:${j}`) && (tileFail.get(`${lv}:${i}:${j}`) ?? 0) < now) whole = false;
    const wait = !whole && now < tileSettle;
    /* 動いている向きは、先の板まで読んでおく（半枚ぶんだけでは、歩く先の地面がぼけた四角で出て、あとから細かくなった） */
    const [mx, my] = [cx - eyeAt.x, cy - eyeAt.y];
    if (mx || my) {
      const jump = Math.hypot(mx, my) > FINE;
      const k = jump ? 0 : 0.12;
      eyeGo.x += (Math.sign(mx) - eyeGo.x) * k;
      eyeGo.y += (Math.sign(my) - eyeGo.y) * k;
      eyeAt.x = cx;
      eyeAt.y = cy;
    }
    const miss: { i: number; j: number; d: number }[] = [];
    for (let j = near.j0; j <= near.j1; j++) {
      for (let i = near.i0; i <= near.i1; i++) {
        if (!has(i, j)) continue;
        const key = `${lv}:${i}:${j}`;
        const f = fineTiles.get(key);
        if (f) {
          f.used = now;
          /* 届いた板は短く溶けて出る（下の粗い1枚から、板の四角のふちが見える形で入れ替わらない。レビュー 2026-12-22） */
          if (f.s.alpha < 1 && !wait) f.s.alpha = Math.min(1, f.s.alpha + step);
        } else if (!tileBusy.has(key) && (tileFail.get(key) ?? 0) < now) miss.push({ i, j, d: Math.hypot((i + 0.5) * FINE - cx, (j + 0.5) * FINE - cy) });
      }
    }
    /* 細かさが替わったら、いまの細かさの板がそろってから前の板を手放す（ぼけた地面を見せない） */
    if (covered) for (const k of [...fineTiles.keys()]) if (!k.startsWith(lv)) fineDrop(k);
    /* いま映っている前の細かさの板は、同じ所に次の板が出きるまで「使っている」と数える。数えないと、上限を超えたときに
       次の板より先に捨てられ、下の粗い1枚がモザイクのように見えた（2026-12-23） */
    for (const [k, f] of fineTiles) {
      const [, i, j] = k.split(":").map(Number);
      if (i < see.i0 || i > see.i1 || j < see.j0 || j > see.j1) continue;
      /* いまの細かさの板も、映っているあいだは捨てない（切り替えの途中は、行き先の外の板がまだ映っている。下の1枚を塗らないと
         決めたコマで捨てると、その四角だけ海の色が見えた） */
      if (k.startsWith(lv)) f.used = now;
      else if ((fineTiles.get(`${lv}:${i}:${j}`)?.s.alpha ?? 0) < 1) f.used = now;
    }
    let bytes = 0;
    for (const f of fineTiles.values()) bytes += f.bytes ?? 0;
    if (bytes > spec.groundBytes) {
      for (const [k, f] of [...fineTiles.entries()].sort((a, b) => a[1].used - b[1].used)) {
        if (bytes <= spec.groundBytes || f.used >= now) break;
        bytes -= f.bytes ?? 0;
        fineDrop(k);
      }
    }
    /* 先読みは、見える所がそろっていて、段の予算が空いているときだけ（読んでは手放すのをくり返さない） */
    const one = fineTiles.size ? bytes / fineTiles.size : 0;
    if (!miss.length && one && bytes + one * 4 < spec.groundBytes) {
      const ax = Math.abs(eyeGo.x) > 0.5 ? Math.sign(eyeGo.x) : 0;
      const ay = Math.abs(eyeGo.y) > 0.5 ? Math.sign(eyeGo.y) : 0;
      const far = range(FINE * 1.75, to);
      for (let j = ay < 0 ? far.j0 : near.j0; j <= (ay > 0 ? far.j1 : near.j1); j++)
        for (let i = ax < 0 ? far.i0 : near.i0; i <= (ax > 0 ? far.i1 : near.i1); i++) {
          const key = `${lv}:${i}:${j}`;
          const f = fineTiles.get(key);
          if (f) f.used = Math.max(f.used, now - 1);
          else if (has(i, j) && !tileBusy.has(key) && (tileFail.get(key) ?? 0) < now) miss.push({ i, j, d: Math.hypot((i + 0.5) * FINE - cx, (j + 0.5) * FINE - cy) });
        }
    }
    miss.sort((a, b) => a.d - b.d);
    const asks = miss.slice(0, Math.max(0, 4 - tileBusy.size));
    /* 読む前に、届く分の場所を空ける。届いてから捨てると、上限のうえに読んだ枚数がしばらく重なった（細かい板で 1枚 2.4MB） */
    if (asks.length) {
      let over = bytes + (tileBusy.size + asks.length) * one - spec.groundBytes;
      if (over > 0)
        for (const [k, f] of [...fineTiles.entries()].sort((a, b) => a[1].used - b[1].used)) {
          /* 先読みで持っている先の板（1つ前の時刻）と、いま要る板は捨てない */
          if (over <= 0 || f.used >= now - 1) break;
          over -= f.bytes ?? 0;
          fineDrop(k);
        }
    }
    for (const { i, j } of asks) {
      const key = `${lv}:${i}:${j}`;
      tileBusy.add(key);
      void openOnce(bakedUrl(`${lv}/${i}-${j}`), tileWarm.get(key)).then((img) => {
        tileBusy.delete(key);
        if (gone || fineTiles.has(key)) return closeImg(img);
        if (!img) {
          tileFail.set(key, performance.now() + 10_000);
          return;
        }
        /* 閉じると寸法が 0 になるので、先に控える */
        const [iw, ih] = [img.width, img.height];
        const t = sendOnce(img);
        const sp = new Sprite(t);
        sp.position.set(i * FINE, j * FINE);
        sp.scale.set(Math.min(FINE, WORLD.w - i * FINE) / iw, Math.min(FINE, WORLD.h - j * FINE) / ih);
        /* 画面の外で届いた板と、キャンバスに描く段は、溶かさずに置く */
        const seen = i * FINE < shown.x1 && (i + 1) * FINE > shown.x0 && j * FINE < shown.y1 && (j + 1) * FINE > shown.y0;
        sp.alpha = seen && !spec.canvas ? 0 : 1;
        fine.addChild(sp);
        fineTiles.set(key, { s: sp, t, used: performance.now(), bytes: iw * ih * 4 });
      });
    }
    /* 見える所がそろって手が空いたら、「見わたす」（いまが見わたしなら「もどる」）で映る所の板を取っておく */
    if (!miss.length && !tr && !zt && !tileBusy.size) warmTiles(me.x, me.y, looking ? 1 : NEAR_SMALL_K);
  }
  function stepFine(v: View, now: number) {
    const may = !poster && (!!baked || tier < 2);
    /* 島をながめる途中は、細かい板を出したまま、画が引けるにつれて薄くする（押した瞬間に隠すと、まだ寄っている画の地面が
       いっせいに崩れて見えた） */
    if (may && tr && tr.target === "far") {
      const a = tr.from.w;
      const b = farView().w;
      fine.alpha = b > a ? clamp(1 - ((v.w - a) / (b - a) - 0.12) / 0.4, 0, 1) : 1;
      fine.visible = fine.alpha > 0;
      for (const g of baseGround) g.visible = true;
      return;
    }
    fine.alpha = 1;
    const want = may && mode === "near";
    fine.visible = want;
    if (!want) {
      for (const g of baseGround) g.visible = true;
      /* 表紙（全景）を見ているあいだに、降りる所の板を取っておく */
      if (may && baked && !tr && ready && (tick & 63) === 0) {
        const p = landed ? me : (startAt() ?? spawnPoint());
        warmTiles(p.x, p.y, 1);
      }
      return;
    }
    if (baked) return stepBaked(v, now);
    const R = fineResNow();
    if (R !== fineRes) {
      for (const k of [...fineTiles.keys()]) fineDrop(k);
      fineRes = R;
    }
    const m = 48;
    const i0 = Math.max(0, Math.floor((v.x0 - m) / FINE));
    const j0 = Math.max(0, Math.floor((v.y0 - m) / FINE));
    const i1 = Math.min(Math.ceil(WORLD.w / FINE) - 1, Math.floor((v.x0 + v.w + m) / FINE));
    const j1 = Math.min(Math.ceil(WORLD.h / FINE) - 1, Math.floor((v.y0 + v.h + m) / FINE));
    let miss: { i: number; j: number; d: number } | null = null;
    const cx = v.x0 + v.w / 2;
    const cy = v.y0 + v.h / 2;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const f = fineTiles.get(`${i}:${j}`);
        if (f) {
          f.used = now;
          continue;
        }
        const d = Math.hypot((i + 0.5) * FINE - cx, (j + 0.5) * FINE - cy);
        if (!miss || d < miss.d) miss = { i, j, d };
      }
    }
    /* 見える所を細かい板が全部覆っていれば、下の地面は塗らない（ソフトの GL で塗る画素が半分になる） */
    const covered = !miss && !tr;
    for (const g of baseGround) g.visible = !covered;
    const keep = fineKeep(R);
    if (fineTiles.size > keep) {
      const old = [...fineTiles.entries()].sort((a, b) => a[1].used - b[1].used);
      for (const [k, f] of old.slice(0, fineTiles.size - keep)) if (f.used < now) fineDrop(k);
    }
    if (!miss || finePending) return;
    finePending = true;
    const { i, j } = miss;
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const paint = () => {
      finePending = false;
      if (!alive || fineRes !== R || fineTiles.has(`${i}:${j}`)) return;
      const x = i * FINE;
      const y = j * FINE;
      const cv = paintGround(geo, { x, y, w: Math.min(FINE, WORLD.w - x), h: Math.min(FINE, WORLD.h - y), res: R });
      const t = new Texture({ source: new CanvasSource({ resource: cv }) });
      const sp = new Sprite(t);
      sp.position.set(x, y);
      sp.scale.set(1 / R);
      fine.addChild(sp);
      fineTiles.set(`${i}:${j}`, { s: sp, t, used: performance.now() });
    };
    if (idle) idle(paint, { timeout: 120 });
    else setTimeout(paint, 0);
  }
  /** 平らな地面の絵（石だたみ・敷石・水路）。人や物より必ず下 */
  await cut(723);
  const flat = new Container();
  await cut(725);
  world.addChild(flat);
  /** 足元の影・押した印。物より下 */
  await cut(728);
  const under = new Container();
  await cut(730);
  world.addChild(under);

  /*
   * 空気（近景の作り込み）: 舞う雪と、家の窓・街灯の明かりが雪に落ちる暖かい光。どちらも静かに動くだけで、
   * 遊びの知らせには使わない。動きを減らす設定では雪を出さず、光は揺らさない（interaction.md 1.9）
   */
  await cut(737);
  const glowTex = (() => {
    const cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 64;
    const c = cv.getContext("2d")!;
    const g = c.createRadialGradient(64, 32, 2, 64, 32, 62);
    g.addColorStop(0, "rgba(255, 214, 140, 1)");
    g.addColorStop(0.45, "rgba(255, 196, 110, 0.45)");
    g.addColorStop(1, "rgba(255, 190, 100, 0)");
    c.setTransform(1, 0, 0, 0.5, 0, 16);
    c.fillStyle = g;
    c.fillRect(0, -32, 128, 128);
    const t = new Texture({ source: new CanvasSource({ resource: cv }) });
    owned.push(t);
    return t;
  })();
  await cut(754);
  const glows: { s: Sprite; a: number; ph: number }[] = [];
  const addGlow = (x: number, y: number, w: number, h: number, a: number) => {
    const g = new Sprite(glowTex);
    g.anchor.set(0.5, 0.5);
    g.position.set(x, y);
    g.scale.set(w / 128, h / 64);
    g.alpha = a;
    under.addChild(g);
    glows.push({ s: g, a, ph: (x * 0.013 + y * 0.007) % (Math.PI * 2) });
  };
  await cut(765);
  for (const d of def.decor) if (d.art === "lamp-gas-snow" || d.art === "lamp") addGlow(d.x, d.y + 4, 84, 34, 0.32);
  await cut(767);
  for (const h of [...Object.values(def.town), def.recipe, ...(wardrobe ? [wardrobe] : [])]) {
    await cut(776);
    if (h) addGlow(h.x, h.y + 18, h.footprint.w * 1.05, 34, 0.24);
  }
  /** 舞う雪（画面に貼る。世界と一緒には動かない） */
  await cut(772);
  const snowLayer = new Container();
  await cut(774);
  stage.addChild(snowLayer);
  await cut(776);
  const flakeTex = (() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 16;
    const c = cv.getContext("2d")!;
    const g = c.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.5, "rgba(255, 255, 255, 0.8)");
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 16);
    const t = new Texture({ source: new CanvasSource({ resource: cv }) });
    owned.push(t);
    return t;
  })();
  await cut(791);
  const flakes: { s: Sprite; x: number; y: number; v: number; ph: number; z: number }[] = [];
  await cut(793);
  let snowT = 0;
  function stepSnow(dt: number, W: number, H: number) {
    const still = !!reduced?.matches;
    snowT += dt;
    for (const g of glows) g.s.alpha = still ? g.a : g.a * (0.86 + 0.14 * Math.sin(snowT * 1.2 + g.ph));
    snowLayer.visible = !poster && !still && spec.snow > 0;
    if (!snowLayer.visible) return;
    /* 画面の広さに合わせた数（スマホ 約55・広い枠 約100）。手前の大きい粒ほど速い */
    const want = Math.round(Math.min(110, (W * H) / 6000) * spec.snow);
    while (flakes.length < want) {
      const z = 0.4 + Math.random() * 0.6;
      const sp = new Sprite(flakeTex);
      sp.anchor.set(0.5);
      sp.scale.set((2 + z * 4) / 16);
      sp.alpha = 0.45 + z * 0.45;
      snowLayer.addChild(sp);
      flakes.push({ s: sp, x: Math.random() * W, y: Math.random() * H, v: 14 + z * 26, ph: Math.random() * 6.28, z });
    }
    while (flakes.length > want) flakes.pop()!.s.destroy();
    for (const f of flakes) {
      f.y += f.v * dt;
      f.x += Math.sin(snowT * 0.8 + f.ph) * 10 * f.z * dt;
      if (f.y > H + 6) {
        f.y = -6;
        f.x = Math.random() * W;
      }
      if (f.x < -6) f.x += W + 12;
      else if (f.x > W + 6) f.x -= W + 12;
      f.s.position.set(f.x, f.y);
    }
  }
  /**
   * 印（矢印・足あと・押した輪）の絵を、画素を細かくして1回だけ描く。画面の描き手は軽さのために縁をならさない（`antialias: false`）ので、
   * 図形のまま描くと、斜めの縁が階段の形に欠けて見えた。`w`×`h` は 1 倍での大きさ、原点は `ox`・`oy`
   */
  const markTex = (w: number, h: number, ox: number, oy: number, draw: (c: CanvasRenderingContext2D) => void): Texture => {
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(w * mpx);
    cv.height = Math.ceil(h * mpx);
    const c = cv.getContext("2d")!;
    c.scale(mpx, mpx);
    c.translate(ox, oy);
    c.lineJoin = "round";
    draw(c);
    const t = new Texture({ source: new CanvasSource({ resource: cv, autoGenerateMipmaps: true }) });
    owned.push(t);
    return t;
  };
  /** `markTex` の絵を、原点が (0,0) に来るように置く入れ物 */
  const markSprite = (w: number, h: number, ox: number, oy: number, draw: (c: CanvasRenderingContext2D) => void): Sprite => {
    const m = new Sprite(markTex(w, h, ox, oy, draw));
    m.anchor.set(ox / w, oy / h);
    return m;
  };
  /** 行き方の足あと（地面の上・物の下。G-128） */
  await cut(826);
  /** 足あとの入れ物。奥行きの縮み（縦 0.72）は入れ物が掛ける */
  const routeDots = new Container();
  routeDots.scale.set(1, ROUTE_SQUASH);
  await cut(828);
  routeDots.visible = false;
  await cut(830);
  world.addChild(routeDots);

  /** 物。足元の線の y で奥から手前へ並べる */
  await cut(834);
  const things = new Container();
  await cut(836);
  things.sortableChildren = true;
  await cut(838);
  world.addChild(things);
  /** 吹き出し・案内の矢印・工事の土ぼこり。物より上（絵ではなく、知らせの印） */
  await cut(841);
  const over = new Container();
  await cut(843);
  world.addChild(over);

  await cut(846);
  const obstacles: Ob[] = [...def.blocks];
  /** 押したらその遊び場へ歩く、絵の範囲 */
  await cut(849);
  const hitSprites: { spot: string; s: Container }[] = [];
  /** 案内の矢印を出す高さ（遊び場の鍵 → 矢印の足元の y） */
  await cut(852);
  const markY = new Map<string, number>();

  /**
   * 前後を確かめる道具のための、物ごとの名前と「足元の線」（`__gameCam.things`）。描くのには使わない。
   * `legacy` は作り直しの前の描き手が付けていた前後（違うものだけ。確かめの表の「直す前」）
   */
  await cut(859);
  const metas = new Map<Container, { label: string; kind: string; sort: () => number; legacy?: () => number }>();
  const tag = (c: Container, label: string, kind: string, sort: () => number, legacy?: () => number) => {
    if (probe) metas.set(c, { label, kind, sort, legacy });
  };

  /** 絵の縮尺どおりに、足元を (x, y) に合わせて置く */
  function fit(s: Sprite, art: Art, flip = false) {
    const f = shrink.get(art.src) ?? 1;
    const k = art.k / f;
    s.anchor.set(art.foot[0], art.foot[1]);
    s.scale.set(flip ? -k : k, k);
  }
  /** 足元の線（前後を決める y）。ふつうは足元、`sortUp` の絵だけ奥（`art.ts`） */
  const sortOf = (art: Art, s: Sprite) => (art.sortUp ? s.y - art.sortUp * s.texture.height * Math.abs(s.scale.y) : s.y);
  function place(
    art: Art | undefined,
    x: number,
    y: number,
    opt: { flip?: boolean; parent?: Container; z?: number; label?: string; kind?: string } = {},
  ): Sprite | null {
    if (!art) return null;
    const t = tex.get(art.src);
    /* 読めなかった絵は、空の置き物を立てておき、届いたら差し込む（読む予定の無い絵は、いままでどおり置かない） */
    if (!t && !late.has(art.src)) return null;
    const s = new Sprite(t ?? Texture.EMPTY);
    fit(s, art, opt.flip);
    s.position.set(x, y);
    s.zIndex = opt.z ?? sortOf(art, s);
    if (!t)
      late.when(art.src, (got) => {
        if (s.destroyed || s.texture !== Texture.EMPTY) return;
        s.texture = got;
        fit(s, art, opt.flip);
        s.zIndex = opt.z ?? sortOf(art, s);
      });
    (opt.parent ?? things).addChild(s);
    if ((opt.parent ?? things) === things)
      tag(s, opt.label ?? art.src, opt.kind ?? "prop", () => opt.z ?? sortOf(art, s), art.sortUp ? () => s.y : undefined);
    return s;
  }
  /** 絵がまだ届いていない置き物。届いたら差し込む（かまど・予定地） */
  function slot(x: number, y: number, label: string, kind: string): Sprite {
    const s = new Sprite(Texture.EMPTY);
    s.position.set(x, y);
    s.zIndex = y;
    things.addChild(s);
    tag(s, label, kind, () => s.y);
    return s;
  }
  const put = (key: string, x: number, y: number, r = 0, spot?: string, flip?: boolean) => {
    /* 意味の違う借り物の小物は、絵が届くまで置かない（`art.ts` の `unplaced`）。遊び場の物は外さない */
    if (!spot && unplaced(key)) return null;
    const s = place(ART[key], x, y, { flip, label: key });
    if (r) obstacles.push({ x, y, r });
    if (s && spot) hitSprites.push({ spot, s });
    return s;
  };

  /* ---- 札（近景では島の上に札を貼らない。island-design 3章。入る建物の名前は決めるボタンの字で伝える） ---- */
  /** 札の足の杭が避ける円（`x`・`y`）と、建つ前だけ出す印（`want`）だけ残す。**描かない** */
  type SignV = { x: number; y: number; want: boolean };
  function addSign(o: { label: string; at: "hang" | "stand"; x: number; y: number; top?: boolean; z?: number; small?: boolean; spot?: string }): SignV | null {
    if (poster || !o.label) return null;
    return { x: o.x, y: o.y, want: true };
  }

  /* 平らな地面の絵 */
  await cut(919);
  for (const g of def.ground) place(ART[g.art], g.x, g.y, { flip: g.flip, parent: flat });

  /* ---- 家（街の9つの入口・レシピ屋・着せ替えの家）。その辺にありそうな家に、札と小物1つ（G-37） ---- */
  await cut(923);
  for (const { id, spot, h, label } of houses) {
    await cut(933);
    /* Ver.4 の島（`townRules` を持つ）の家は、区画の幅（`LOT_W4`）に収める。いまの島の家は前のまま */
    const fit = def.townRules ? LOT_W4[id] : undefined;
    const art = townArt(h, fit);
    const s = place(art, h.x, h.y, { flip: h.flip, label: `house:${id}`, kind: "house" });
    if (s) hitSprites.push({ spot, s });
    /* 当たりは足元の広さから（`footRounds`。足元の矩形の内に収め、正面へふくらませない） */
    obstacles.push(...footRounds(h.x, h.y, h.footprint.w, h.footprint.d));
    const g = fit ? gameSize(h.art) : null;
    markY.set(spot, h.y - (g ? Math.min(h.h, (fit! * g.h * g.anchor[1]) / g.w) : h.h) - 36);
    /* 近景の札は軒に下ろす（interaction.md 1.5）。足元の下の札の家（住んでる人・やってほしいこと）は前に立て札 */
    if (h.signAnchor === "below") addSign({ label, at: "stand", x: h.x, y: h.nearSignAnchorY, top: true, spot });
    else addSign({ label, at: "hang", x: h.x, y: h.nearSignAnchorY, z: h.y + 0.2, spot });
    if (h.prop) {
      const top = h.y - h.h - 2;
      if (h.prop.sprite === "@antenna") {
        /* 配信の塔の屋根に、細いアンテナ（絵を1枚読まずに描く） */
        const g = new Graphics();
        const ax = h.x + (h.flip ? 10 : -10);
        g.moveTo(ax, top + 18).lineTo(ax, top - h.prop.h + 18).stroke({ width: 3, color: 0x8b8f9c });
        g.moveTo(ax - 9, top - h.prop.h + 30).lineTo(ax + 9, top - h.prop.h + 30).stroke({ width: 2.4, color: 0x8b8f9c });
        g.circle(ax, top - h.prop.h + 16, 3.4).fill(0xff6b5a);
        g.zIndex = h.y + 0.1;
        things.addChild(g);
        tag(g, `antenna:${id}`, "prop", () => h.y + 0.1);
      } else {
        const p = place(propArt(h.prop), h.x + h.prop.dx, h.y + h.prop.dy, { flip: h.prop.flip, label: `prop:${id}` });
        if (p) hitSprites.push({ spot, s: p });
        obstacles.push({ x: h.x + h.prop.dx, y: h.y + h.prop.dy - 2, r: 12 });
      }
    }
  }

  /* ---- Ver.4 の街並み（一般住宅と施設の建物。型で描く仮の絵。VU-52〜VU-57）。押すと施設の点か `home:<id>` ---- */
  await cut(951);
  const townTexOf = new Map<HTMLCanvasElement, Texture>();
  const townTex = (cv: HTMLCanvasElement) => {
    let t = townTexOf.get(cv);
    if (!t) {
      t = new Texture({ source: new CanvasSource({ resource: cv }) });
      owned.push(t);
      townTexOf.set(cv, t);
    }
    return t;
  };
  /** 型で描いた絵を、足元のまん中に置く（canvas の下のふちのまん中が足元） */
  const townSprite = (cv: HTMLCanvasElement, x: number, y: number, flip: boolean | undefined) => {
    const sp = new Sprite(townTex(cv));
    sp.anchor.set(0.5, 1);
    sp.scale.set((flip ? -1 : 1) / TOWN_PX, 1 / TOWN_PX);
    sp.position.set(x, y);
    sp.zIndex = y;
    things.addChild(sp);
    return sp;
  };
  /**
   * 街並みの1つ（`town4.json` の鍵）を置く。**目録に同じ鍵の絵が届いていればその絵**（`town4Art`）、届くまでは型で描いた絵。
   * 絵の担当が目録に行を足すだけで、その鍵の物だけが絵に替わる（コードは直さない。`game_v4_district_selftest` の S-6）
   */
  const townPiece = (key: string, w: number, h: number, x: number, y: number, flip: boolean | undefined, tint = 0, fitW?: number): Sprite | null => {
    const a = town4Art(key, h, fitW);
    if (a) return place(a, x, y, { flip, label: key });
    const cv = paintTown4(key, w, h, tint);
    return cv ? townSprite(cv, x, y, flip) : null;
  };
  for (const h of def.homes ?? []) {
    await cut(953);
    /* 区画の幅を持つ施設（横に長い絵）は、その幅に収める（`LOT_W4`） */
    const s = townPiece(h.kind, h.footprint.w, h.h, h.x, h.y, h.flip, h.tint, LOT_W4[h.id]);
    if (!s) continue;
    tag(s, `home:${h.id}`, "prop", () => h.y);
    hitSprites.push({ spot: h.spot ?? `home:${h.id}`, s });
    obstacles.push(...footRounds(h.x, h.y, h.footprint.w, h.footprint.d));
    /* 印は映った屋根の上（区画に収めて背が低くなった施設は、定義の背より低い。絵の読み込みを待たず目録の寸法で出す） */
    const fit = LOT_W4[h.id];
    const g = fit ? gameSize(h.kind) : null;
    const shown = g ? Math.min(h.h, (fit * g.h * g.anchor[1]) / g.w) : h.h;
    if (h.spot && !markY.has(h.spot)) markY.set(h.spot, h.y - shown - 36);
  }
  /**
   * 採集の置き物（VU-58）。品のアイコンを地面に置かず、「実っている姿」（採れる）と「採ったあとの姿」（戻るのを待つ）を
   * 入れ替えて見せる。採れるかは `setSpots` が渡す点（採集の場所の立つ所）で決まる
   */
  const fixtures = (def.gatherSpots ?? []).map((g0) => {
    const { shape } = gatherShape(g0.ripe);
    const [fw, fh] = GATHER_SIZE[shape] ?? [60, 50];
    const mk = (key: string) => townPiece(key, fw, fh, g0.x, g0.y, g0.flip, 0, shape === "spice" ? fw : undefined);
    /* 菜園と畑の作物の絵（`crop-*`）は、木枠の区画に重ねるために土も枠も持たない。区画の絵を下に敷く（敷かずに置いていて、
       石畳と雪から苗が直に生えて見えた。レビュー 2026-12-22）。採ったあとの姿が空の区画なら、下に敷いた1枚で足りる */
    if (g0.ripe.startsWith("crop-")) mk(PLOT_BED);
    const ripe = mk(g0.ripe);
    const idle = g0.idle === PLOT_BED && ripe ? null : mk(g0.idle);
    if (ripe) ripe.visible = false;
    /* 粉ひき小屋と巣箱は、中を歩き抜けない（背のある置き物の中に主人公が入って、透けた影だけになっていた。レビュー 2026-12-22） */
    if (g0.group === "mill" || g0.group === "hive") obstacles.push({ x: g0.x, y: g0.y - 8, r: Math.round(fw * 0.3) });
    /* 木枠の区画の中は歩き抜けない（枠の奥行きのまん中に、枠の幅の半分ほど） */
    if (g0.group === "garden" || g0.group === "field") obstacles.push({ x: g0.x, y: g0.y - 14, r: Math.round(fw * 0.36) });
    return { g: g0, ripe, idle, top: g0.y - fh - 8 };
  });
  /** その点に立って採る置き物（行き先の印を、立つ点ではなく置き物の絵の上に出す。印が隣の街灯や屋根を指さない） */
  const fixtureAt = (x: number, y: number) => fixtures.find((f) => Math.hypot(f.g.at[0] - x, f.g.at[1] - y) < 3) ?? null;

  /* 広場のまん中の目印（バルカンは大きなツリー）。押すと全景から降り立つ点へ */
  /** 噴水の絵（表紙の島から借りた鉢）は水が描かれていないので、鉢の中に水を張る */
  function water(s: Sprite, x: number, y: number) {
    const top = y - s.height * 0.55;
    const w = new Graphics();
    w.ellipse(0, 0, s.width * 0.31, s.height * 0.22).fill(0x5fc3d8);
    w.ellipse(-s.width * 0.04, -s.height * 0.04, s.width * 0.22, s.height * 0.13).fill({ color: 0x9fe3ee, alpha: 0.85 });
    w.ellipse(0, 0, s.width * 0.07, s.height * 0.05).fill({ color: 0xffffff, alpha: 0.9 });
    w.position.set(x, top);
    w.zIndex = s.zIndex + 0.01;
    things.addChild(w);
    tag(w, "fountain-water", "prop", () => s.zIndex + 0.01);
  }
  await cut(969);
  if (cp) {
    await cut(980);
    const s = put(cp.art, cp.x, cp.y, cp.r, "square");
    await cut(982);
    if (s && cp.art === "fountain") water(s, cp.x, cp.y);
    await cut(984);
    markY.set("square", cp.y - cp.h - 30);
  }

  /* 手で置く飾り（街灯・ベンチ・花箱・ぶどう棚・電球の綱・市場の屋台） */
  await cut(977);
  /* 宿の中庭のコンロ（Ver.4。島の定義の並び＝中庭の口から近い順）。開いている台数は描き手の見た目（`court`）で替える */
  const courtStoves: { s: Sprite; art: string; flip: boolean }[] = [];
  /** 宿の中庭のコンロの開いている台数（Ver.4。`SceneView.court`。null は島の定義の姿のまま） */
  let courtOpen: number | null = null;
  /** 空き区画の木・ベンチ・街灯（`ground.ts` の `lotProps`）。予定地が置かれたら消す（予定地を回す所） */
  const lotDecor = new Map<string, { visible: boolean }[]>();
  for (const d of def.decor) {
    /* 広場の目印と同じ物が飾りにも書いてある定義（いまの噴水）は、二重に描かない */
    await cut(992);
    if (cp && d.art === cp.art && Math.hypot(d.x - cp.x, d.y - cp.y) < 4) continue;
    /* 町の門と城壁（Ver.4）は、表紙の島の絵の表（`ART`）に無いので、街並みと同じ口で置く */
    const z4 = ART[d.art] ? undefined : PROP_SIZE4[d.art];
    if (z4 && d.r) obstacles.push({ x: d.x, y: d.y, r: d.r });
    const s = z4 ? townPiece(d.art, z4[0], z4[1], d.x, d.y, d.flip) : put(d.art, d.x, d.y, d.r ?? 0, d.spot, d.flip);
    if (s && d.art === "fountain") water(s, d.x, d.y);
    if (s && (d.art === COURT_OPEN || d.art === COURT_SHUT)) courtStoves.push({ s, art: d.art, flip: !!d.flip });
    const posts = def.posts[d.art];
    if (posts) for (const px of posts) obstacles.push({ x: d.x + (d.flip ? -px : px), y: d.y - 4, r: 9 });
  }
  paintCourt();
  for (const o of lotProps(def)) {
    const s = put(o.art, o.x, o.y, 0, undefined, o.flip);
    if (s) lotDecor.set(o.site, [...(lotDecor.get(o.site) ?? []), s]);
  }
  /** 空き区画の当たり（木・畝・植え込み・止まっている車）。予定地が置かれたら半径を 0 にする */
  const lotObs = new Map<string, { ob: Ob; r: number }[]>();
  for (const b of lotBlocks(def)) {
    const ob: Ob = { x: b.x, y: b.y, r: b.r };
    obstacles.push(ob);
    lotObs.set(b.site, [...(lotObs.get(b.site) ?? []), { ob, r: b.r }]);
  }
  /* ベンチに座っている人（にぎわい。G-36: 人数や進み具合ではない）。座っているので、ベンチの上に描く */
  await cut(987);
  {
    await cut(1002);
    const benches = def.decor.filter((d) => d.art === "bench" || d.art === "bench-snow");
    await cut(1004);
    const sitters: [number, string][] = [
      [0, "sit-a"],
      [3, "sit-b"],
      [benches.length - 1, "sit-a"],
    ];
    await cut(1010);
    for (const [i, key] of sitters) {
      await cut(1012);
      const b = benches[i];
      if (!b) continue;
      /*
       * 座る人は、前の島の四角い顔の人形（夏服）しか無いあいだは置かない（第4周・配信の中「雪の中に夏服で座る、別のゲームの人」）。
       * 冬服の2頭身の座り姿が `art.json` に届いた日から、ここを通って置かれる（art_requests.md）
       */
      if (!hasGameArt(key)) continue;
      const s = place(ART[key], b.x + (b.flip ? 6 : -6), b.y - 3, { flip: b.flip, z: b.y + 0.5, label: key, kind: "person" });
      void s;
    }
  }

  /* ---- 橋（初日から在る橋。石の橋は予定地で描く）。絵が届くまでは板を並べて描く ---- */
  /**
   * 橋の絵を、手前の欄干の上で2枚に分けて置く（目録の F3: 足元は橋の手前の縁のまん中）。
   * 奥の1枚（橋板と奥の欄干）は橋の奥の縁の線で、手前の1枚（手前の欄干とアーチ）は手前の縁の線で並べる。
   * 1枚のまま手前の縁で並べると、渡っている人が橋板の絵のうしろに隠れる
   */
  function splitBridge(s: Sprite, art: Art, depth: number, label: string): Sprite | null {
    const t = s.texture;
    if (t === Texture.EMPTY) return null;
    const f = shrink.get(art.src) ?? 1;
    const kpx = art.k / f;
    const footRow = art.foot[1] * t.height;
    const cut = Math.round(clamp(footRow - BRIDGE_RAIL / kpx, 1, t.height - 1));
    const back = new Texture({ source: t.source, frame: new Rectangle(t.frame.x, t.frame.y, t.frame.width, cut) });
    const front = new Texture({ source: t.source, frame: new Rectangle(t.frame.x, t.frame.y + cut, t.frame.width, t.frame.height - cut) });
    s.texture = back;
    s.anchor.set(art.foot[0], footRow / cut);
    s.zIndex = s.y - depth - 0.5;
    const fr = new Sprite(front);
    fr.anchor.set(art.foot[0], (footRow - cut) / (t.height - cut));
    fr.scale.copyFrom(s.scale);
    fr.position.copyFrom(s.position);
    fr.zIndex = s.y;
    things.addChild(fr);
    tag(fr, `${label}:front`, "bridge", () => fr.y);
    metas.get(s) && tag(s, `${label}:deck`, "bridge", () => s.y - depth - 0.5);
    return fr;
  }
  function drawBridge(b: BridgeDef) {
    const [[ax, ay], [bx, by]] = b.ends;
    const across = Math.abs(bx - ax) >= Math.abs(by - ay);
    const art = bridgeArt(b.id, b.artW);
    if (art && across) {
      const s = place(art, b.x, b.y + b.artW / 2, { label: `bridge:${b.id}`, kind: "bridge" });
      if (s && !splitBridge(s, art, b.artW, `bridge:${b.id}`)) late.when(art.src, () => splitBridge(s, art, b.artW, `bridge:${b.id}`));
      return;
    }
    const plank = 0xd3a067;
    const rail = 0xa8713c;
    const post = 0x7a5228;
    if (across) {
      /* 東西に渡す橋: 橋板と奥の欄干（奥の縁で並べる）＋手前の欄干（手前の縁で並べる） */
      const x0 = Math.min(ax, bx) - 6;
      const x1 = Math.max(ax, bx) + 6;
      const half = b.artW / 2;
      const deck = new Graphics();
      /* 水の上の影は地面の描き手（`ground.ts`）が落とす。ここで橋の幅の影を敷くと、たもとの石畳と雪の上に水の色の帯が出た（レビュー 2026-12-22） */
      deck.roundRect(x0, b.y - half, x1 - x0, half * 2, 5).fill(0xa06a38);
      /* 橋板: 1枚ずつ色をゆらし、上のふちに光・下のふちに影（まわりの立体の絵とそろえる） */
      for (let x = x0 + 1.5, i = 0; x < x1 - 6; x += 12, i++) {
        const w = Math.min(10.8, x1 - 1.5 - x);
        deck.roundRect(x, b.y - half + 1.5, w, half * 2 - 3, 2.4).fill([0xcf9a62, 0xc48c54, 0xd6a56f, 0xc99259][(i * 7 + (i >> 1)) % 4]);
        deck.roundRect(x + 1.2, b.y - half + 3, 1.6, half * 2 - 6, 0.8).fill({ color: 0xffe9c6, alpha: 0.38 });
        for (const y of [b.y - half + 8, b.y + half - 22]) deck.circle(x + w / 2, y, 0.9).fill({ color: 0x6b4420, alpha: 0.7 });
      }
      /** 欄干1本（柱・横木・その上の雪・柱の灯り）。y は横木の上のふち */
      const railOf = (g: Graphics, y: number) => {
        g.roundRect(x0, y + 7, x1 - x0, 3.4, 1.7).fill(0x8d5a2c);
        g.roundRect(x0, y, x1 - x0, 5, 2.5).fill(rail);
        g.roundRect(x0 + 2, y - 2.4, x1 - x0 - 4, 4.2, 2.1).fill(0xf4f8fd);
        for (const x of [x0 - 1, (x0 + x1) / 2 - 5, x1 - 9]) {
          g.roundRect(x, y - 7, 10, 21, 3).fill(post);
          g.roundRect(x + 1.4, y - 6, 2.4, 18, 1.2).fill({ color: 0xffd9a6, alpha: 0.28 });
          g.ellipse(x + 5, y - 8, 7, 4).fill(0xf4f8fd);
          g.circle(x + 5, y + 1, 2.8).fill(0xffd27a);
          g.circle(x + 5, y + 1, 5.2).fill({ color: 0xffd27a, alpha: 0.28 });
        }
      };
      railOf(deck, b.y - half - 10);
      deck.zIndex = b.y - half - 0.5;
      things.addChild(deck);
      tag(deck, `bridge:${b.id}:deck`, "bridge", () => b.y - half - 0.5);
      const fr = new Graphics();
      railOf(fr, b.y + half - 14);
      fr.zIndex = b.y + half;
      things.addChild(fr);
      tag(fr, `bridge:${b.id}:front`, "bridge", () => b.y + half);
      return;
    }
    /* 南北に渡す橋（いまの島）。人はいつも橋板の上なので、奥の端より奥で並べる */
    const top = Math.min(ay, by) - 6;
    const len = Math.abs(by - ay) + 12;
    const w = Math.min(b.artW, 72);
    const g = new Graphics();
    g.roundRect(b.x - w / 2 + 5, top + 8, w, len, 8).fill({ color: 0x1d6474, alpha: 0.3 });
    g.roundRect(b.x - w / 2, top, w, len, 8).fill(plank);
    for (let y = top + 7; y < top + len - 2; y += 8.5) g.rect(b.x - w / 2 + 4, y, w - 8, 1.5).fill({ color: 0x8a5a2b, alpha: 0.5 });
    for (const x of [b.x - w / 2 - 3, b.x + w / 2 - 4]) {
      g.roundRect(x, top - 2, 7, len + 4, 3).fill(rail);
      for (const y of [top, top + len / 2, top + len]) g.roundRect(x - 1.5, y - 10, 10, 13, 3).fill(post);
    }
    g.zIndex = top - 1;
    things.addChild(g);
    tag(g, `bridge:${b.id}`, "bridge", () => top - 1);
  }
  await cut(1086);
  for (const b of def.bridges) if (!b.plot) drawBridge(b);

  /* 遊び場の札（市場・かまどの広場・冒険の入口）。家ではないので、立て札と門の梁に */
  await cut(1090);
  const M = def.market;
  /* 札は屋台の並びの手前（左端の屋台の脇）。並びの右端の先に立てると、隣の工事中の橋が市場に見えた（レビュー第2周） */
  await cut(1093);
  const stalls = M.stalls?.length ? M.stalls : null;
  await cut(1095);
  const signX = M.sign?.[0] ?? (stalls ? Math.min(...stalls.map((p) => p[0])) - 44 : M.x + M.len / 2 + 40);
  /* 札は屋台の列の西の端の足元（通りの北のふち。屋台を通りへ出したので、根もとは屋台の足元にそろえる） */
  await cut(1098);
  const signY = M.sign?.[1] ?? (stalls ? Math.max(...stalls.map((p) => p[1])) + 4 : M.y + 58);
  await cut(1100);
  addSign({ label: NAMES.market, at: "stand", x: signX, y: signY, spot: "market" });
  await cut(1102);
  obstacles.push({ x: signX, y: signY, r: 8 });
  await cut(1104);
  markY.set("market", M.y - 140);
  await cut(1106);
  addSign({ label: NAMES.kitchen, at: "hang", x: gate.x, y: gate.y - 106, z: gate.y + 14, spot: "kitchen" });
  await cut(1108);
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
  await cut(1121);
  /**
   * 中庭のコンロを、開いている台数に合わせて描き替える（前から `courtOpen` 台を開いた姿に）。飾りを置く前・見た目が届く前に
   * 呼ばれても、置いたあとにもう一度呼ぶ
   */
  function paintCourt() {
    if (courtOpen === null) return;
    courtStoves.forEach((c, i) => {
      const want = i < (courtOpen ?? 0) ? COURT_OPEN : COURT_SHUT;
      if (c.art === want) return;
      c.art = want;
      const a = ART[want];
      void needArt(a).then((t) => {
        if (!t || c.art !== want) return;
        c.s.texture = t;
        fit(c.s, a, c.flip);
      });
    });
  }
  const stoves = new Map<string, StoveV>();
  /** かまどの通れない円（`stoves: null` の島では外す） */
  const stoveObs: Ob[] = [];
  /** V3 のかまどの輪を外したか（`stoves: null`。外したら戻さない） */
  let stovesGone = false;
  await cut(1123);
  for (const st of STOVES) {
    await cut(1142);
    const at = stoveAt[st.id];
    const s = slot(at.x, at.y, `stove:${st.id}`, "stove");
    hitSprites.push({ spot: "kitchen", s });
    /* 煙は口の高さの物（前に立つ人が煙を隠す）。前は「物より上」の層に置いていて、人の上に煙が出ていた */
    const smoke = new Graphics();
    smoke.position.set(at.x, at.y);
    smoke.zIndex = at.y + 0.02;
    smoke.visible = false;
    things.addChild(smoke);
    tag(
      smoke,
      `smoke:${st.id}`,
      "fx",
      () => at.y + 0.02,
      () => 1e9,
    );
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
    const ob = { x: at.x, y: at.y - 4, r: 30 };
    obstacles.push(ob);
    stoveObs.push(ob);
    stoves.set(st.id, { s, smoke, bubble, bubbleDish, dish: null, open: null, endsAt: null });
  }

  /* ------------------------------------------------------------ 島の畑（決定の記録 0066 段2〜7・G-105〜G-107） */

  /**
   * 区画1つ。開いた区画は木枠の畝（育ちの重ね）、次に開く1つは雪の木枠と赤いリボンの杭、残りは雪の低い畝。
   * **絵が目録に無い見せ方は描かない**（似た別の絵で埋めない。`farmArt`）。押せる面は絵が無くても区画の広さで持つ
   */
  type BedV = {
    id: string;
    x: number;
    y: number;
    base: Sprite;
    /** 育ちかけ・実りの重ね（作物ごとの絵。届くまでは作物の小さな絵） */
    crop: Sprite;
    /** 植えた粒・肥料の光の粒（絵にしない。線と点） */
    dots: Graphics;
    hit: Graphics;
    bubble: Container;
    bubbleCrop: Sprite;
    look: BedLook | null;
    job: FarmBedJob | null;
    /** いま描いている鍵（替わったときだけ読み直す） */
    baseKey: string | null;
    cropKey: string | null;
    stage: FarmStage | null;
  };
  await cut(1181);
  const farmDef = def.farm ?? null;
  await cut(1183);
  const beds = new Map<string, BedV>();
  /** 押せる面 → 区画の id（柵・門・かかしは null） */
  await cut(1186);
  const bedOfHit = new Map<Container, string | null>();
  await cut(1188);
  if (farmDef) {
    await cut(1208);
    const B = farmDef.box;
    await cut(1210);
    const bd = farmDef.bed;
    await cut(1212);
    for (const [id, at] of Object.entries(geo.fieldAt)) {
      await cut(1214);
      const base = slot(at.x, at.y, `farm:${id}`, "farm");
      base.visible = false;
      const crop = new Sprite(Texture.EMPTY);
      crop.position.set(at.x, at.y);
      crop.zIndex = at.y + 0.01;
      crop.visible = false;
      things.addChild(crop);
      const dots = new Graphics();
      dots.position.set(at.x, at.y);
      dots.zIndex = at.y + 0.02;
      things.addChild(dots);
      /* 押せる面（区画の足元の広さ。絵が無い見せ方の区画も押せる） */
      const hit = new Graphics();
      hit.rect(-bd.w / 2, -bd.d - 6, bd.w, bd.d + 6).fill({ color: 0xffffff, alpha: 0.001 });
      hit.position.set(at.x, at.y);
      hit.zIndex = at.y - 0.01;
      things.addChild(hit);
      hitSprites.push({ spot: "farm", s: hit });
      hitSprites.push({ spot: "farm", s: base });
      bedOfHit.set(hit, id);
      bedOfHit.set(base, id);
      /* 実ったときの吹き出し（かまどの吹き出しと同じ形） */
      const bubble = new Container();
      const bg = new Graphics();
      bg.circle(0, 0, 16).fill(0xfffdf6);
      bg.poly([-5, 13, 5, 13, 0, 22]).fill(0xfffdf6);
      bubble.addChild(bg);
      const bubbleCrop = new Sprite(Texture.EMPTY);
      bubbleCrop.anchor.set(0.5);
      bubble.addChild(bubbleCrop);
      bubble.position.set(at.x, at.y - bd.d - 34);
      bubble.visible = false;
      over.addChild(bubble);
      beds.set(id, { id, x: at.x, y: at.y, base, crop, dots, hit, bubble, bubbleCrop, look: null, job: null, baseKey: null, cropKey: null, stage: null });
    }
    /* 柵・門・かかし（絵が届いた日から描く。押すと門の前へ歩く） */
    const farmPut = (key: string, x: number, y: number, flip = false) => {
      const a = farmArt(key);
      if (!a) return null;
      const sp = place(a, x, y, { label: key, kind: "farm", flip });
      if (sp) {
        hitSprites.push({ spot: "farm", s: sp });
        bedOfHit.set(sp, null);
      }
      return sp;
    };
    await cut(1261);
    const fence = farmArt("farm-fence-wattle");
    await cut(1263);
    const fw = fence ? (gameSize("farm-fence-wattle")?.w ?? 0) * fence.k : 0;
    await cut(1265);
    if (fence && fw > 4) {
      /*
       * 奥と手前の辺は、辺の幅を同じ長さの区切りに割って隙間なく並べる（1区切りの絵を横だけ少し伸び縮み）。
       * 東西の辺は奥へ向かう辺なので、正面向きの1区切りを横に細く畳んで（端から見た柵）縦に詰めて並べる。
       * 正面向きのまま縦に重ねると、辺が厚い壁に見える（第9周に絵を入れて撮って分かった）。門（東の辺の gate の上 24 単位）は空ける
       */
      await cut(1272);
      const [gx, gy] = farmDef.gate;
      await cut(1274);
      const W = B[2] - B[0];
      await cut(1276);
      const n = Math.max(1, Math.round(W / fw));
      await cut(1278);
      const step = W / n;
      const squeeze = (sp: Sprite | null, by: number) => {
        if (sp) sp.scale.x *= by;
      };
      /* 門が手前（南）の辺に在るときは、門の幅に掛かる区切りを空ける（第2版の畑は、門が通りに面した南の辺） */
      await cut(1284);
      const gateArt = farmArt("farm-gate-wattle");
      await cut(1286);
      const gateW = gateArt ? (gameSize("farm-gate-wattle")?.w ?? 0) * gateArt.k : 0;
      await cut(1288);
      const southGate = Math.abs(gy - B[3]) < 2;
      await cut(1290);
      for (let i = 0; i < n; i++) {
        await cut(1292);
        const x = B[0] + step * (i + 0.5);
        squeeze(farmPut("farm-fence-wattle", x, B[1]), step / fw);
        if (!(southGate && Math.abs(x - gx) < (step + gateW) / 2 - 4)) squeeze(farmPut("farm-fence-wattle", x, B[3]), step / fw);
      }
      await cut(1297);
      const side = Math.min(1, 9 / fw);
      await cut(1299);
      for (let y = B[1] + 12; y < B[3]; y += 12) {
        await cut(1301);
        squeeze(farmPut("farm-fence-wattle", B[0], y, true), side);
        if (!(Math.abs(gx - B[2]) < 2 && y > gy - 26 && y < gy + 2)) squeeze(farmPut("farm-fence-wattle", B[2], y), side);
      }
    }
    await cut(1306);
    farmPut("farm-gate-wattle", farmDef.gate[0], farmDef.gate[1]);
    await cut(1308);
    farmPut("farm-scarecrow-snow", farmDef.scarecrow[0], farmDef.scarecrow[1]);
    /* 柵の中を歩けるので（G-150）、かかしの足元だけは通り抜けない */
    await cut(1311);
    obstacles.push({ x: farmDef.scarecrow[0], y: farmDef.scarecrow[1] - 2, r: 12 });
    await cut(1313);
    markY.set("farm", B[1] - 24);
  }

  /** 雪が滑り落ちる（区画が開いたとき。前に見たときは閉じていて、いま開いた）。動きを減らす設定では出さない */
  await cut(1277);
  const snowSlides: { g: Graphics; t: number }[] = [];
  function snowSlide(x: number, y: number, w: number) {
    if (reduced?.matches) return;
    const g = new Graphics();
    g.roundRect(-w / 2, -14, w, 12, 6).fill(0xf7fbff).stroke({ color: 0xc9d8e6, width: 1 });
    g.position.set(x, y - 6);
    over.addChild(g);
    snowSlides.push({ g, t: 0 });
  }
  function stepSnowSlide(dt: number) {
    for (let i = snowSlides.length - 1; i >= 0; i--) {
      const c = snowSlides[i];
      c.t += dt;
      const k = Math.min(1, c.t / 0.9);
      c.g.y += dt * 40;
      c.g.scale.set(1 + k * 0.2, 1 - k * 0.6);
      c.g.alpha = 1 - k;
      if (k >= 1) {
        c.g.destroy();
        snowSlides.splice(i, 1);
      }
    }
  }

  /** 区画の見せ方と育ちから、描く鍵（届いていない絵は null か代わり。代わりは farm-plot-* と作物の絵だけ） */
  function bedKeys(look: BedLook, job: FarmBedJob | null, stage: FarmStage | null): { base: string | null; crop: string | null; seeds: boolean } {
    const has = (k: string) => hasGameArt(k);
    if (look === "ridge") return { base: has("farm-ridge-snow") ? "farm-ridge-snow" : null, crop: null, seeds: false };
    if (look === "next") return { base: has("farm-plot-snow") ? "farm-plot-snow" : null, crop: null, seeds: false };
    if (!job || !stage) return { base: "farm-plot-empty", crop: null, seeds: false };
    if (stage === "sown") return has("farm-plot-sown") ? { base: "farm-plot-sown", crop: null, seeds: false } : { base: "farm-plot-empty", crop: null, seeds: true };
    if (stage === "grow") return { base: "farm-plot-sprout", crop: null, seeds: false };
    const k = `crop-${job.art}-${stage === "ripe" ? "ripe" : "grow"}`;
    if (has(k)) return { base: "farm-plot-empty", crop: k, seeds: false };
    /* 育ちかけ・実りの絵が届くまでは、芽・実りの区画に作物の小さな絵を重ねる（0066 の残り） */
    return { base: stage === "ripe" ? "farm-plot-ripe" : "farm-plot-sprout", crop: `crop-${job.art}`, seeds: false };
  }
  /** 区画1つを描き直す（見せ方・育ちが替わったときだけ絵を読み直す） */
  function drawBed(b: BedV, now: number) {
    const look = b.look ?? "ridge";
    const stage = look === "open" && b.job ? farmStage(b.job, now) : null;
    const keys = bedKeys(look, b.job, stage);
    b.stage = stage;
    if (keys.base !== b.baseKey) {
      b.baseKey = keys.base;
      const a = keys.base ? farmArt(keys.base) : null;
      if (!a) b.base.visible = false;
      else {
        const key = keys.base;
        void needArt(a).then((t) => {
          if (!t || b.baseKey !== key) return;
          b.base.texture = t;
          fit(b.base, a);
          b.base.visible = true;
        });
      }
    }
    if (keys.crop !== b.cropKey) {
      b.cropKey = keys.crop;
      const a = keys.crop ? farmArt(keys.crop) : null;
      if (!a) b.crop.visible = false;
      else {
        const key: string = keys.crop!;
        void needArt(a).then((t) => {
          if (!t || b.cropKey !== key) return;
          b.crop.texture = t;
          fit(b.crop, a);
          /* 作物の小さな絵は区画の土のまん中に（育ちかけ・実りの絵は区画と同じ大きさの地なので足元のまま） */
          const icon = !/-(grow|ripe)$/.test(key);
          b.crop.position.set(b.x, icon ? b.y - (farmDef?.bed.d ?? 30) * 0.35 : b.y);
          b.crop.visible = true;
        });
      }
    }
    /* 植えた粒（絵が届くまで）と、肥料の光の粒（肥料つきかどうかだけ。豊作かどうかは実るまで見せない） */
    b.dots.clear();
    const d = farmDef?.bed.d ?? 30;
    if (keys.seeds) for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) b.dots.circle(-15 + i * 10 + (r % 2) * 4, -d * 0.25 - r * 7, 1.6).fill(0x8a6a3e);
    if (look === "open" && b.job?.fert && stage !== "ripe")
      for (let i = 0; i < 5; i++) b.dots.star(-18 + i * 9, -d * 0.2 - (i % 2) * 9, 4, 2.4, 1).fill({ color: 0xfff2a8, alpha: 0.9 });
    /* 実ったら吹き出しに作物の絵 */
    b.bubble.visible = false;
    if (stage === "ripe" && b.job) {
      const a = farmArt(`crop-${b.job.art}`);
      if (a) {
        const art = b.job.art;
        void needArt(a).then((t) => {
          if (!t || b.job?.art !== art || b.stage !== "ripe") return;
          b.bubbleCrop.texture = t;
          b.bubbleCrop.scale.set(24 / Math.max(t.width, t.height));
          b.bubble.visible = !poster;
        });
      }
    }
  }
  /** 足した点の絵（`setSpots` の `art`。Ver.4 の島の採集の場所に出ている食材）。点の鍵 → 絵 */
  const spotArt = new Map<string, { s: Sprite; src: string }>();
  /** 足した点の絵の背（ワールド単位。地面に置いた食材1つぶん） */
  const SPOT_ART_H = 18;
  /** 扉の上の吹き出し（`setSpots` の `badge`）。点の鍵 → 吹き出し */
  const spotBadge = new Map<string, { box: Container; src: string }>();
  /** 吹き出しのまん中の、立つ所からの高さ（扉の絵のすぐ上） */
  const BADGE_UP = 172;
  function setBadges(list: ExtraSpot[]) {
    const want = new Map(list.filter((e) => !!e.badge).map((e) => [e.id, e]));
    for (const [id, v] of spotBadge) {
      if (want.get(id)?.badge === v.src) continue;
      v.box.destroy({ children: true });
      spotBadge.delete(id);
    }
    if (poster) return;
    for (const e of want.values()) {
      if (spotBadge.has(e.id) || !e.badge) continue;
      const src = e.badge;
      const box = new Container();
      const bg = new Graphics();
      bg.circle(0, 0, 25).fill(0xfffdf6);
      bg.poly([-7, 22, 7, 22, 0, 34]).fill(0xfffdf6);
      const face = new Sprite(Texture.EMPTY);
      face.anchor.set(0.5);
      const hole = new Graphics();
      hole.circle(0, 0, 21).fill(0xffffff);
      box.addChild(bg, face, hole);
      face.mask = hole;
      box.position.set(e.x, e.y - BADGE_UP);
      /* 扉の前に立つと、決めるボタンが店の名前を言う。吹き出しは画面の上の帯に掛かるので、そのあいだは消す */
      box.alpha = e.id === focus ? 0 : 1;
      box.visible = false;
      over.addChild(box);
      spotBadge.set(e.id, { box, src });
      void need(src, (px) => 42 / px).then((t) => {
        if (!t || spotBadge.get(e.id)?.box !== box) return;
        face.texture = t;
        face.scale.set(42 / Math.min(t.width, t.height));
        box.visible = true;
      });
    }
  }
  /** 押して、口の答えを待っている採集の置き物（`gatherFx`）。`t` は始めてからの秒・`end` は止めにかかった秒 */
  const shaking = new Map<string, { e: ExtraSpot; f: (typeof fixtures)[number]; t: number; end: number | null; hop: boolean }>();
  /** 主人公の拾う動き。`t` は始めてからの秒・`end` は止めにかかった秒（まだ待っていれば null）・`joy` は拾えた。歩き出したら止める */
  let reach: { id: string; t: number; end: number | null; joy: boolean; verb?: "pick" | "shake" | "dig"; /** 体が届いた回数 */ hits: number } | null = null;
  /** 体が実や土に届いた・手に入った、の合図（音はここから鳴る。`v4/act/bus.ts`） */
  const touched = (verb: "pick" | "shake" | "dig" | undefined, n: number) => {
    if (verb === "pick") return n ? undefined : emit({ id: "pick" });
    if (verb) emit({ id: verb === "dig" ? (n ? "dig2" : "dig1") : n ? "shake2" : "shake1" });
  };
  /** 主人公の手元へ飛んでいる実 */
  const catches: { s: Sprite; t: number; x: number; y: number }[] = [];
  /** 1回かがむ長さ・待っているあいだのかがみ直しの間（秒） */
  const REACH_S = 0.42;
  const REACH_EVERY = 1.1;
  /** 飛ぶ実の背・飛ぶ長さ（秒） */
  const CATCH_H = 17;
  const CATCH_S = 0.42;
  /** 拾う動きの、いまの姿（`dip` は 0〜1 のかがみ・`hop` は跳ぶ高さ） */
  function reachPose(dt: number, moving: boolean) {
    if (!reach) return { dip: 0, hop: 0 };
    if (moving) {
      reach = null;
      return { dip: 0, hop: 0 };
    }
    reach.t += dt;
    if (reach.end !== null) reach.end += dt;
    const p = (reach.t % REACH_EVERY) / REACH_S;
    /* かがみきった瞬間が、手が届いた瞬間 */
    if (reach.t >= reach.hits * REACH_EVERY + REACH_S / 2 && (!reach.hits || reach.end === null)) touched(reach.verb, reach.hits++);
    /* 最初の1回は、答えが早く来ても最後までかがむ（一瞬で返る回線でも、手を伸ばしたことが見える） */
    const first = reach.t < REACH_S;
    const dip = p < 1 && (first || reach.end === null) ? Math.sin(p * Math.PI) : 0;
    if (first || reach.end === null) return { dip, hop: 0 };
    const q = (reach.t - Math.max(REACH_S, reach.t - reach.end)) / 0.3;
    if (q >= 1 || !reach.joy) {
      reach = null;
      return { dip: 0, hop: 0 };
    }
    return { dip: 0, hop: Math.sin(q * Math.PI) * 9 };
  }
  function stepCatches(dt: number) {
    for (let i = catches.length - 1; i >= 0; i--) {
      const c = catches[i];
      c.t += dt;
      const p = Math.min(1, Math.max(0, c.t / CATCH_S));
      const e = p * p * (3 - 2 * p);
      c.s.visible = c.t >= 0;
      c.s.position.set(c.x + (me.x - c.x) * e, c.y + (me.y - 40 - c.y) * e - Math.sin(p * Math.PI) * 34);
      c.s.alpha = p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2;
      if (p >= 1) {
        emit({ id: "get" });
        c.s.destroy();
        catches.splice(i, 1);
      }
    }
  }
  /** 実を置き物から主人公の手元へ飛ばす */
  function throwFruit(e: ExtraSpot, late: number) {
    if (!e.art) return;
    void need(e.art, (px) => CATCH_H / px).then((t) => {
      if (!t || !alive) return;
      const s = new Sprite(t);
      s.anchor.set(0.5);
      s.scale.set(CATCH_H / t.height);
      s.visible = false;
      over.addChild(s);
      catches.push({ s, t: -late, x: e.x, y: e.y - 26 });
    });
  }
  function gatherFx(id: string, phase: "wait" | "done" | "stop", verb?: "pick" | "shake" | "dig") {
    const was = shaking.get(id);
    if (phase !== "wait") {
      if (reach?.id === id) {
        reach.end = 0;
        reach.joy = phase === "done";
      }
      if (was) {
        if (phase === "done") throwFruit(was.e, Math.max(0, REACH_S * 0.6 - was.t));
        was.end = 0;
        was.hop = phase === "done";
      }
      return;
    }
    const e = extra.find((x) => x.id === id);
    const f = e && fixtures.find((x) => Math.hypot(e.x - x.g.at[0], e.y - x.g.at[1]) <= 30);
    /* 動きを減らす設定では体が動かないので、押した瞬間が届いた瞬間 */
    if (reduced?.matches) touched(verb, 0);
    if (reduced?.matches || !e) return;
    /* 実の方を向いて、かがむ */
    if (Math.hypot(e.x - me.x, e.y - me.y) > 6) face(e.x - me.x, e.y - me.y);
    reach = { id, t: 0, end: null, joy: false, verb, hits: 0 };
    /* 飛ばす実の絵は、答えを待つあいだに読んでおく */
    if (e.art) void need(e.art, (px) => CATCH_H / px);
    if (f) shaking.set(id, { e, f, t: 0, end: null, hop: false });
  }
  function stepShake(dt: number) {
    for (const [id, v] of shaking) {
      v.t += dt;
      if (v.end !== null) v.end += dt;
      const p = v.end === null ? 0 : Math.min(1, v.end / 0.32);
      /* 押した直後は大きく、待つあいだは小さく揺れ続ける */
      const sway = Math.sin(v.t * 22) * (0.035 + 0.05 * Math.exp(-v.t * 3)) * (1 - p);
      const hop = v.hop ? Math.sin(p * Math.PI) * 9 : 0;
      for (const s of [v.f.ripe, v.f.idle]) {
        if (!s) continue;
        s.rotation = sway;
        s.pivot.y = hop / (Math.abs(s.scale.y) || 1);
      }
      if (p >= 1) {
        for (const s of [v.f.ripe, v.f.idle]) if (s) s.rotation = s.pivot.y = 0;
        shaking.delete(id);
      }
    }
  }
  function setSpots(list: ExtraSpot[]) {
    /* 着いたあとに残した印（`pin`）の点が消えた（採り終えた・行き先を外した）ら、印も消す。何も無い所を指し続けない */
    if (pin && extra.some((e) => e.id === pin?.id) && !list.some((e) => e.id === pin?.id)) pin = null;
    extra = list.slice();
    setBadges(list);
    if (fixtures.length) {
      /* 置き物の島（Ver.4）: 採れる点の置き物を実らせ、ほかは採ったあとの姿。地面に品の絵は置かない（VU-58） */
      const ripeAt = list.filter((e) => !!e.art);
      for (const f of fixtures) {
        const on = ripeAt.some((e) => Math.hypot(e.x - f.g.at[0], e.y - f.g.at[1]) <= 30);
        if (f.ripe) f.ripe.visible = on;
        if (f.idle) f.idle.visible = !on || !f.ripe;
      }
      return;
    }
    const want = new Map(list.filter((e) => !!e.art).map((e) => [e.id, e]));
    for (const [id, v] of spotArt) {
      const e = want.get(id);
      if (e && e.art === v.src) {
        v.s.position.set(e.x, e.y);
        v.s.zIndex = e.y;
        continue;
      }
      v.s.destroy();
      spotArt.delete(id);
    }
    if (poster) return;
    for (const e of want.values()) {
      if (spotArt.has(e.id) || !e.art) continue;
      const src = e.art;
      const sp = new Sprite(Texture.EMPTY);
      sp.anchor.set(0.5, 1);
      sp.position.set(e.x, e.y);
      sp.zIndex = e.y;
      sp.visible = false;
      things.addChild(sp);
      spotArt.set(e.id, { s: sp, src });
      void need(src, (px) => SPOT_ART_H / px).then((t) => {
        if (!t || spotArt.get(e.id)?.s !== sp) return;
        sp.texture = t;
        sp.scale.set(SPOT_ART_H / t.height);
        sp.visible = true;
      });
    }
  }
  /** 収穫した作物が跳ねてメニューへ飛ぶ（段4）。豊作なら跳ねが大きい */
  await cut(1374);
  const flies: { s: Sprite; t: number; x0: number; y0: number; hop: number }[] = [];
  function harvestFx(field: string, art: string, bumper: boolean) {
    const b = beds.get(field);
    const a = farmArt(`crop-${art}`);
    if (!b || !a || reduced?.matches) return;
    void needArt(a).then((t) => {
      if (!t) return;
      const sp = new Sprite(t);
      fit(sp, a);
      sp.position.set(b.x, b.y - 10);
      over.addChild(sp);
      flies.push({ s: sp, t: 0, x0: b.x, y0: b.y - 10, hop: bumper ? 70 : 36 });
    });
  }
  function stepFlies(dt: number) {
    if (!flies.length) return;
    /* 行き先はメニューの時計（画面の右上）。無ければ画面の右上の角 */
    const watch = hudEls().find((e) => e.classList.contains("gm-watch"));
    const r = watch?.getBoundingClientRect();
    const hr = host.getBoundingClientRect();
    const to = r ? toWorld(r.left - hr.left + r.width / 2, r.top - hr.top + r.height / 2) : toWorld(vw() - 30, 30);
    for (let i = flies.length - 1; i >= 0; i--) {
      const f = flies[i];
      f.t += dt;
      if (f.t < 0.45) {
        const p = f.t / 0.45;
        f.s.position.set(f.x0, f.y0 - Math.sin(p * Math.PI) * f.hop);
      } else {
        const p = Math.min(1, (f.t - 0.45) / 0.55);
        const e = p * p;
        f.s.position.set(f.x0 + (to.x - f.x0) * e, f.y0 + (to.y - f.y0) * e);
        f.s.alpha = 1 - p * 0.6;
        if (p >= 1) {
          f.s.destroy();
          flies.splice(i, 1);
        }
      }
    }
  }

  /* 冒険の入口（おつかいの小鳥）。行き先の札の立った道しるべと、門の札で「ここから出かける」を見せる */
  await cut(1416);
  const E = def.errand;
  /* 冒険の入口を撤去した島（Ver.4。VU-59）は、道しるべ・門の札・小鳥を置かない */
  const noErrand = !!def.noErrand;
  await cut(1418);
  if (!noErrand) put("errand-post", E.x, E.y, 16, "errand");
  await cut(1420);
  if (!noErrand) put("signpost-flags", E.x - 58, E.y + 22, 10, "errand");
  await cut(1422);
  if (!noErrand) addSign({ label: NAMES.errand, at: "hang", x: E.x - 6, y: E.y - 128, z: E.y + 0.3, spot: "errand" });
  await cut(1424);
  if (!noErrand) markY.set("errand", E.y - 150);
  await cut(1426);
  const birdHome = noErrand ? null : place(ART["errand-bird"], E.x + 44, E.y + 10, { label: "errand-bird" });
  await cut(1428);
  const birdBack = noErrand ? null : place(ART["errand-bird-fly"], E.x + 44, E.y + 6, { label: "errand-bird-fly" });
  await cut(1430);
  if (birdBack) birdBack.visible = false;
  await cut(1432);
  if (birdHome) hitSprites.push({ spot: "errand", s: birdHome });
  await cut(1434);
  const birdBubble = new Graphics();
  await cut(1436);
  birdBubble.circle(0, 0, 13).fill(0xffd34d);
  await cut(1438);
  birdBubble.roundRect(-2.5, -8, 5, 10, 2.5).fill(0x6b4a1f);
  await cut(1440);
  birdBubble.circle(0, 6, 2.6).fill(0x6b4a1f);
  await cut(1442);
  birdBubble.position.set(E.x + 44, E.y - 44);
  await cut(1444);
  birdBubble.visible = false;
  await cut(1446);
  over.addChild(birdBubble);

  /*
   * ---- おつかいの乗り物（島の上。`rides.ts`。オーナー 2026-12-09）----
   * 出発: 東から来て停まる → 小鳥が乗る → 車体が弾んで小さな煙 → 向きを変えて東へ走り去る。
   * 帰着: 東から来て停まる → 小鳥が降りる → 向きを変えて東へ走り去る。
   * 西は桟橋と海なので、乗り物は桟橋の東の石畳だけを行き来する（桟橋を横切らない）。
   * 板が開いているあいだは進めない（板を閉じたときに島の上で見られる）。動きを減らす設定とポスターでは出さない。
   * 絵（`errand-tram` など）が届くまでは、形の分かる簡単な描き
   */
  /* 停まる所は、桟橋（東のふち）と、かまどの広場の西の口のかまどのあいだ（約 80 単位）。乗り物はそこに収まる大きさに縮める。
     足元は巣箱と主人公の立つ所より奥（前は手前に停まって、主人公と巣箱を隠していた。第3周・配信の中） */
  await cut(1459);
  const RIDE_Y = E.y + 4;
  await cut(1461);
  const RIDE_STOP = E.x + 63;
  /* 停留所の柱（おつかいの板の「出かけている」画と同じ青い丸）。乗り物の前（西の端）の足元に立てる。
     冒険の入口を撤去した島には置かない（降り立つ所の目の前に「進入禁止」に見える柱が残っていた。レビュー 2026-12-22） */
  await cut(1464);
  if (!noErrand) {
    await cut(1507);
    const px = RIDE_STOP - 46;
    await cut(1509);
    const py = RIDE_Y + 10;
    await cut(1511);
    const stop = new Graphics();
    await cut(1513);
    stop.ellipse(0, 0, 7, 2.6).fill({ color: SHADE, alpha: 0.25 });
    await cut(1515);
    stop.roundRect(-1.8, -46, 3.6, 46, 1.6).fill(0x5d6470);
    await cut(1517);
    stop.circle(0, -50, 9.5).fill(0x2f6fd0).stroke({ color: 0xffffff, width: 2.2 });
    await cut(1519);
    stop.roundRect(-4.5, -52, 9, 4, 1.5).fill(0xffffff);
    await cut(1521);
    stop.position.set(px, py);
    await cut(1523);
    stop.zIndex = py;
    await cut(1525);
    things.addChild(stop);
    await cut(1527);
    tag(stop, "errand-stop", "prop", () => py);
  }
  await cut(1478);
  const RIDE_K = 0.78;
  /**
   * 来る・停まる・乗る（降りる）・去るの時刻（秒）。前は 120 来て 220 去る 3.8 秒で、停留所のそばで
   * ふっと現れてすぐ薄れて消えた（第3周・要望の高）。いまは遠くから走って来て停留所で停まり、
   * 小鳥が乗り降りしてから走り出し、遠くへ走り去ってから薄れる
   */
  await cut(1485);
  const RIDE_IN = 2.6;
  await cut(1487);
  const RIDE_BOARD = RIDE_IN + 0.5;
  await cut(1489);
  const RIDE_GO = RIDE_IN + 1.7;
  await cut(1491);
  const RIDE_END = RIDE_GO + 3.0;
  /**
   * 来る道のり・去る道のり（ワールド単位。停留所から東）。浜の道（beach-lane）からかまどの広場のまん中を抜け、
   * 東の口（han-east）まで。広場の西の2口（y 1071 と 1157）のあいだを通るので、かまどに重ならない
   */
  await cut(1497);
  const RIDE_FROM = 440;
  await cut(1499);
  const RIDE_AWAY = 500;
  await cut(1501);
  const rideBox = new Container();
  await cut(1503);
  rideBox.visible = false;
  await cut(1505);
  rideBox.position.set(RIDE_STOP, RIDE_Y);
  await cut(1507);
  rideBox.zIndex = RIDE_Y;
  await cut(1509);
  things.addChild(rideBox);
  await cut(1511);
  tag(rideBox, "errand-ride", "fx", () => RIDE_Y);
  await cut(1513);
  const rideSmoke = new Graphics();
  await cut(1515);
  rideBox.addChild(rideSmoke);
  await cut(1517);
  const rideBody = new Container();
  await cut(1519);
  rideBox.addChild(rideBody);
  await cut(1521);
  const rideG = new Graphics();
  await cut(1523);
  rideBody.addChild(rideG);
  await cut(1525);
  const rideImg = new Sprite(Texture.EMPTY);
  await cut(1527);
  rideBody.addChild(rideImg);
  await cut(1529);
  const rideWheels = new Graphics();
  await cut(1531);
  rideBox.addChild(rideWheels);
  await cut(1533);
  let ride: { kind: "depart" | "arrive"; t: number; tier: string; len: number; wheels: number[]; r: number } | null = null;
  /** 前に見たおつかい（undefined はまだ見ていない。はじめの1回は動きを出さない） */
  await cut(1536);
  let lastErrand: { endsAt: number; tier?: string } | null | undefined = undefined;
  await cut(1538);
  let lastBack = false;

  function drawRide(tier: string) {
    const R = rideOf(tier);
    const g = rideG;
    g.clear();
    const dark = 0x33302b;
    const glass = 0xcfe8f2;
    const L = R.len;
    const art = rideArt(R.key);
    rideImg.visible = false;
    let wheels: number[];
    let r = 6;
    if (art) {
      void needArt(art).then((t) => {
        if (!t || !ride) return;
        rideImg.texture = t;
        fit(rideImg, art);
        rideImg.visible = true;
        g.clear();
      });
    }
    g.ellipse(0, 2, L * 0.55, 7).fill({ color: SHADE, alpha: 0.25 });
    if (R.key === "errand-tram") {
      const H = 36;
      g.moveTo(-6, -H).lineTo(-14, -H - 12).lineTo(8, -H - 12).stroke({ color: dark, width: 2.5 });
      g.roundRect(-L / 2, -H, L, H - 4, 7).fill(R.body).stroke({ color: dark, width: 2 });
      g.rect(-L / 2 + 1, -14, L - 2, 6).fill(R.trim);
      for (let i = 0; i < 5; i++) g.roundRect(-L / 2 + 8 + i * 15.5, -H + 6, 12, 12, 2.5).fill(glass).stroke({ color: dark, width: 1.4 });
      g.roundRect(L / 2 - 10, -H + 6, 7, 13, 2).fill(glass).stroke({ color: dark, width: 1.4 });
      wheels = [-L / 2 + 16, -L / 2 + 28, L / 2 - 28, L / 2 - 16];
      r = 4.5;
    } else if (R.key === "errand-minibus") {
      const H = 34;
      g.moveTo(-L / 2, -4).lineTo(-L / 2, -H + 6).quadraticCurveTo(-L / 2, -H, -L / 2 + 6, -H).lineTo(L / 2 - 14, -H).lineTo(L / 2, -H + 14).lineTo(L / 2, -4).closePath().fill(R.body).stroke({ color: dark, width: 2 });
      g.rect(-L / 2 + 1, -15, L - 2, 5).fill(R.trim);
      for (let i = 0; i < 3; i++) g.roundRect(-L / 2 + 5 + i * 13, -H + 6, 10, 11, 2).fill(glass).stroke({ color: dark, width: 1.3 });
      g.moveTo(L / 2 - 13, -H + 6).lineTo(L / 2 - 3, -H + 16).lineTo(L / 2 - 13, -H + 16).closePath().fill(glass).stroke({ color: dark, width: 1.3 });
      wheels = [-L / 2 + 13, L / 2 - 13];
    } else {
      const H = 42;
      g.roundRect(-L / 2, -H, L, H - 4, 8).fill(R.body).stroke({ color: dark, width: 2 });
      g.rect(-L / 2 + 1, -16, L - 2, 5).fill(R.trim);
      g.roundRect(-L / 2 + 6, -H + 6, L - 24, 14, 3).fill(glass).stroke({ color: dark, width: 1.4 });
      for (let i = 1; i < 4; i++) g.moveTo(-L / 2 + 6 + ((L - 24) * i) / 4, -H + 6).lineTo(-L / 2 + 6 + ((L - 24) * i) / 4, -H + 20).stroke({ color: dark, width: 1.2 });
      g.roundRect(L / 2 - 14, -H + 6, 10, 17, 3).fill(glass).stroke({ color: dark, width: 1.4 });
      wheels = [-L / 2 + 18, -L / 2 + 34, L / 2 - 20];
    }
    return { len: L, wheels, r };
  }
  function startRide(kind: "depart" | "arrive", tier: string) {
    const d = drawRide(tier);
    ride = { kind, t: 0, tier, ...d };
    rideBox.visible = true;
  }
  const easeOut = (x: number) => 1 - (1 - x) ** 3;
  const easeIn = (x: number) => x ** 2.4;
  /** 乗り物の動き。板が開いているあいだ（`paused`）は止めておく */
  function stepRide(dt: number) {
    const a = ride;
    if (!a) return;
    if (!paused) a.t += dt;
    const t = a.t;
    let x: number;
    let moving = true;
    if (t < RIDE_IN) x = RIDE_STOP + RIDE_FROM * (1 - easeOut(t / RIDE_IN));
    else if (t < RIDE_GO) {
      x = RIDE_STOP;
      moving = false;
    } else x = RIDE_STOP + RIDE_AWAY * easeIn(Math.min(1, (t - RIDE_GO) / (RIDE_END - RIDE_GO)));
    rideBox.position.set(x, RIDE_Y);
    /* 来るときは西向き（絵を返す）、去るときは東向き。向きを変える一瞬だけ、少し縮めて回ったように見せる */
    const turn = t >= RIDE_GO ? Math.min(1, (t - RIDE_GO) / 0.18) : 0;
    rideBox.scale.set((t < RIDE_GO ? -1 : 0.6 + 0.4 * turn) * RIDE_K, RIDE_K);
    /* 遠くの端でだけ、うすく出て・うすく消える（停留所のそばでは消えない。走り去ってから薄れる） */
    rideBox.alpha = Math.min(1, t / 0.4, Math.max(0, (RIDE_END - t) / 0.5));
    /* 弾み: 走るあいだは小さく、停まった直後に1回大きく、出る前にエンジンで細かく */
    const idle = !moving && t > RIDE_BOARD;
    rideBody.y = moving ? -Math.abs(Math.sin(t * 16)) * 1.6 : idle ? -Math.abs(Math.sin(t * 34)) * 1.2 : -Math.max(0, Math.sin((t - RIDE_IN) * 9)) * 2.4 * Math.max(0, 1 - (t - RIDE_IN) * 3);
    rideWheels.clear();
    const spin = moving ? t * 14 : 0;
    /* 車輪は、描いた絵が届くまでの簡単な描きのときだけ（絵の下に黒い車輪が3つ残っていた。第3周・配信の中） */
    if (!rideImg.visible) for (const wx of a.wheels) {
      rideWheels.circle(wx, -4, a.r).fill(0x33302b);
      rideWheels.circle(wx, -4, a.r * 0.45).fill(0x9a958c);
      rideWheels.moveTo(wx + Math.cos(spin) * a.r * 0.8, -4 + Math.sin(spin) * a.r * 0.8).lineTo(wx - Math.cos(spin) * a.r * 0.8, -4 - Math.sin(spin) * a.r * 0.8).stroke({ color: 0xe8e3d8, width: 1.2 });
    }
    /* 小さな煙（トラムは出さない）。出る前のエンジンと、走り出し */
    rideSmoke.clear();
    if (a.tier !== "s" && t > RIDE_BOARD) {
      for (let i = 0; i < 3; i++) {
        const p = (t * 1.3 + i / 3) % 1;
        rideSmoke.circle(-a.len / 2 - 4 - p * 16, -8 - p * 12, 3 + p * 6).fill({ color: 0xece8de, alpha: 0.75 * (1 - p) });
      }
    }
    if (t >= RIDE_END) {
      ride = null;
      rideBox.visible = false;
    }
  }

  /*
   * ---- 予定地。3つの姿（G-154。記録 #372）:
   * 工事まえ（まだ島に置かれていない）は、雪をならして縄と杭で囲った区画に、布をかけた足場の一式。
   * 工事中は名所ごとの「建つ前」の姿（足場をかけた淡い建物）と、土の区画。建ったら名所（工事の動きのあとに出る） ----
   */
  type PlotV = {
    site: PlotSite;
    s: Sprite;
    hit: Graphics;
    /** 足元の当たり（置かれるまでは半径 0。区画の足元は `layout.ts` が歩けない所にしていて、そこには工事まえの区画を描く） */
    ob: Ob | null;
    obR: number;
    front: Sprite | null;
    sign: SignV | null;
    built: boolean | null;
    anim: number;
    /** 工事中の足元（土の区画と縄の柵）。建つ前のあいだだけ出す。橋と川に浮かぶ予定地は水の上なので持たない */
    yard: Graphics | null;
    /** いまの姿。null は描いていない（最初の1枚の前） */
    stage: "yet" | "plan" | "built" | null;
    /** 工事まえの置き物（布をかけた足場の一式）と、その区画（雪をならして縄と杭で囲う）。水の上の予定地は区画を持たない */
    kit: Sprite;
    kitArt: Art;
    kitFlip: boolean;
    lot: Graphics | null;
    /** 布をかぶった名所を包む、布と足場の絵（名所の幅に並べる。無いときは空） */
    wrap: Sprite[];
    /** 水の上の予定地（橋・舫った船）。置き物は岸に置き、押せる面は置き物だけ */
    onWater: boolean;
    /** 岸に置いた置き物の当たり（水の上の予定地だけ） */
    kitOb: Ob | null;
    /** 建つ前の姿（`s`）に、近景の細かさの絵が入っているか（入っていなければ、引き用の小さい写しか空） */
    fine: boolean;
    /** 布で包む名所か。布の絵を読んでいる数コマのあいだ（`wrap` がまだ空）も真で、そのあいだに淡い姿を出さない・読まない */
    veil: boolean;
  };
  await cut(1655);
  const plots = new Map<string, PlotV>();
  /**
   * 工事中の足元。土をならした区画と、杭に渡した縄の柵（第3周・デザインの高「工事中の建物が雪原に浮いた箱に見える」）。
   * 建つ前の姿の絵の下（足元の影の層）に敷く。杭の手前の半分は絵の足元より手前に出る
   */
  function plotYard(p: PlotSite): Graphics {
    const g = new Graphics();
    const rx = p.w / 2 + 12;
    const ry = Math.max(16, Math.min(p.d, 70) / 2 + 8);
    const cy = p.y - ry * 0.55;
    g.ellipse(p.x, cy, rx + 4, ry + 3).fill({ color: 0xc9b9a0, alpha: 0.35 });
    g.ellipse(p.x, cy, rx, ry).fill({ color: 0x9c7a52, alpha: 0.42 });
    g.ellipse(p.x - rx * 0.25, cy + ry * 0.2, rx * 0.45, ry * 0.35).fill({ color: 0x86663f, alpha: 0.3 });
    const posts: [number, number][] = [];
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.PI / n;
      posts.push([p.x + Math.cos(a) * (rx + 2), cy + Math.sin(a) * (ry + 2)]);
    }
    for (let i = 0; i < n; i++) {
      const [ax, ay] = posts[i];
      const [bx, by] = posts[(i + 1) % n];
      g.moveTo(ax, ay - 7).quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 - 4, bx, by - 7).stroke({ color: 0xd9c08a, width: 1.4, alpha: 0.9 });
    }
    for (const [x, y] of posts) {
      g.ellipse(x, y + 0.5, 3, 1.2).fill({ color: SHADE, alpha: 0.25 });
      g.roundRect(x - 1.6, y - 9, 3.2, 9.5, 1.2).fill(0x7a5634);
    }
    g.visible = false;
    under.addChild(g);
    return g;
  }
  /**
   * 工事まえの区画（記録 #372・G-154）。区画の足元（歩けない矩形。`layout.ts`）の雪を少しならし、ふちに杭を打って縄を渡す。
   * 四隅の杭には赤い目印の布。何も無い雪原に見えない壁がある、を止める（オーナー 2026-12-11「建設前オブジェがないのでバグってるように見える」）
   */
  function plotLot(p: PlotSite): Graphics {
    const g = new Graphics();
    const x0 = p.x - p.w / 2;
    const x1 = p.x + p.w / 2;
    const y0 = p.y - p.d;
    const y1 = p.y;
    /* ならした雪（青みの影の雪。まわりの雪原よりわずかに沈める。濃くすると全景で灰色の板に見えた） */
    g.roundRect(x0 - 6, y0 - 4, p.w + 12, p.d + 8, 18).fill({ color: 0xb9c5df, alpha: 0.12 });
    /* 杭はふちに沿って 60 単位ごと（四隅を含む）。縄は少したるませる */
    const edge = (ax: number, ay: number, bx: number, by: number) => {
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 60));
      const pts: [number, number][] = [];
      for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n]);
      return pts;
    };
    const ring = [...edge(x0, y1, x0, y0), ...edge(x0, y0, x1, y0), ...edge(x1, y0, x1, y1), ...edge(x1, y1, x0, y1)];
    for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[(i + 1) % ring.length];
      g.moveTo(ax, ay - 9).quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 - 5, bx, by - 9).stroke({ color: 0xe9d3a0, width: 1.6, alpha: 0.95 });
    }
    const corner = (x: number, y: number) => (x === x0 || x === x1) && (y === y0 || y === y1);
    for (const [x, y] of ring) {
      g.ellipse(x, y + 0.6, 3.4, 1.3).fill({ color: 0x4a5578, alpha: 0.3 });
      g.roundRect(x - 1.8, y - 12, 3.6, 12.5, 1.4).fill(0x8a6038);
      g.roundRect(x - 1.8, y - 12, 3.6, 2.6, 1.2).fill(0xf6f2ea);
      if (corner(x, y)) {
        /* 目印の布（風に少しなびく三角） */
        g.moveTo(x + 1.6, y - 11.5).lineTo(x + 9, y - 9.6).lineTo(x + 1.6, y - 7.4).closePath().fill(0xe2553f);
      }
    }
    g.visible = false;
    under.addChild(g);
    return g;
  }
  /* 置き場は定義の予定地と、空き地に割り当てた候補のうち絵の在るもの（`geo.sites`。layout.ts） */
  await cut(1689);
  for (const p of geo.sites) {
    await cut(1743);
    const name = PLOTS.find((q) => q.id === p.id)?.name ?? "";
    const s = slot(p.x, p.y, `plot:${p.id}`, "plot");
    /* 札は名所の名前（「予定地」は遊ぶ人の言葉ではない。decisions2 1-9）。橋の予定地は川の上なので立てない */
    const sign = p.bridge
      ? null
      : addSign({ label: name, at: "stand", x: p.sign?.[0] ?? p.x + Math.min(82, p.w / 2 + 16), y: p.sign?.[1] ?? p.y + 10, small: true, spot: `plot:${p.id}` });
    if (sign) obstacles.push({ x: sign.x, y: sign.y, r: 8 });
    /* 押せる面（絵が届く前・建つ前の低い姿でも押せる大きさ） */
    const hh = Math.max(p.h, 60);
    const hit = new Graphics();
    hit.rect(p.x - p.w / 2, p.y - hh, p.w, hh + 10).fill({ color: 0xffffff, alpha: 0.001 });
    hit.zIndex = p.y - 0.01;
    things.addChild(hit);
    hitSprites.push({ spot: `plot:${p.id}`, s: hit });
    hitSprites.push({ spot: `plot:${p.id}`, s });
    /* 橋の予定地は、建てば渡る所なので当たりを置かない（川が歩かせない）。半径は描いてから入れる（applyView） */
    const obR = Math.min(64, p.w * 0.42, p.d);
    const ob: Ob | null = p.bridge ? null : { x: p.x, y: p.y - obR / 2, r: 0 };
    if (ob) obstacles.push(ob);
    markY.set(`plot:${p.id}`, p.y - p.h - 40);
    /* 押せる面は、描くまで隠す（applyView が出す） */
    hit.visible = false;
    /* 川に浮かぶ予定地（舫った船）は水の上なので、土の区画と縄の柵を持たない（橋と同じ） */
    const onWater = !!p.bridge || p.terrainKind === "river";
    /*
     * 工事まえの置き物。区画の奥行きのまん中に、区画の背の半分ほどの足場（背 150〜200。主人公の 2.5〜3.3 倍）。
     * 水の上の予定地は、立つ所の脇の岸に置く（川の上に足場を浮かべない）。並んだ区画で同じ向きが続かないよう、1つおきに返す
     */
    const kitH = Math.round(Math.min(200, Math.max(150, p.h * 0.55)));
    const kitArt = plotKitArt(kitH);
    const kitAt: [number, number] = onWater ? (p.sign ? [p.sign[0], p.sign[1]] : [p.stand[0] + 86, p.stand[1] - 14]) : [p.x, Math.round(p.y - p.d * 0.42)];
    const kit = slot(kitAt[0], kitAt[1], `plotkit:${p.id}`, "plot");
    kit.visible = false;
    const kitFlip = plots.size % 2 === 1;
    hitSprites.push({ spot: `plot:${p.id}`, s: kit });
    const lot = onWater ? null : plotLot(p);
    if (lot) hitSprites.push({ spot: `plot:${p.id}`, s: lot });
    const kitOb: Ob | null = onWater ? { x: kitAt[0], y: kitAt[1] - 10, r: 0 } : null;
    if (kitOb) obstacles.push(kitOb);
    plots.set(p.id, {
      site: p,
      s,
      wrap: [],
      hit,
      ob,
      obR,
      front: null,
      sign,
      built: null,
      anim: -1,
      yard: onWater ? null : plotYard(p),
      stage: null,
      kit,
      kitArt,
      kitFlip,
      lot,
      onWater,
      kitOb,
      fine: false,
      veil: false,
    });
  }
  await cut(1717);
  /** 建てている途中の淡い姿を、足元の線から何単位奥の並びに敷くか（隣の家と街路樹の足元より奥） */
  const PLAN_BACK = 70;
  /**
   * 建てている途中の名所を、足場だけで見せるか（全景と表紙の1枚）。淡い姿は 1 軒が数十 px の引きでは、家並みに灰色の
   * 半透明の板が重なって、壊れた絵に見えた（レビュー 2026-12-22）。近くまで来たら、何が建つかの淡い姿に替える
   */
  const planFar = (pl: { stage: string | null; onWater: boolean }) => pl.stage === "plan" && !pl.onWater && (poster || (mode === "far" && !tr));
  /** 全景と近景で、途中の名所の見せ方（足場だけ・淡い姿）を替える */
  function stepPlans() {
    stepPlanArt();
    for (const [id, pl] of plots) {
      if (pl.onWater || pl.veil || pl.wrap.length) continue;
      /* 建ったのに、まだ見ていない名所（見えたら工事の動きが始まる）も、それまでは途中の姿のまま。離れているあいだに建つと
         淡い姿も足場も隠したままで、近づいても空き地に見えた */
      const waiting = pl.stage === "built" && pl.anim === 0 && show?.id !== id;
      if (!waiting && (pl.stage !== "plan" || pl.anim >= 0)) continue;
      /* 近づいて読んでいる途中は、淡い姿が届くまで足場のまま（何も無い区画を見せない） */
      const far = (planFar(pl) || pl.s.texture === Texture.EMPTY) && pl.kit.texture !== Texture.EMPTY;
      pl.kit.visible = far;
      pl.s.visible = !far && pl.s.texture !== Texture.EMPTY;
    }
  }
  /**
   * 建てている途中の淡い姿は、近景でだけ見せる。引きのあいだと、遠くにあるあいだは近景の細かさの絵を持たない
   * （1枚 2MB 前後が、島じゅうの途中の名所の数だけ絵の置き場に積まれていた）。画面の外の1画面ぶんまで近づいたら入れ、
   * 2画面ぶんより離れたら手放す。取りにいくのは島を描くときに済ませてあるので、近づいたときは開くだけ
   */
  const PLAN_IN = 1;
  const PLAN_OUT = 2;
  let planAt = -1e9;
  function stepPlanArt() {
    const now = performance.now();
    if (poster || now - planAt < 200) return;
    planAt = now;
    const near = mode === "near" ? !tr || tr.target === "near" : !!tr && tr.target === "near";
    const v = nearView();
    for (const [id, pl] of plots) {
      if (pl.stage !== "plan" || pl.built !== false || pl.veil || pl.wrap.length) continue;
      const o = outline(pl);
      const dx = Math.max(v.x0 - (o.x + o.w), o.x - (v.x0 + v.w), 0) / v.w;
      const dy = Math.max(v.y0 - (o.y + o.h), o.y - (v.y0 + v.h), 0) / v.h;
      const d = near ? Math.max(dx, dy) : Infinity;
      const art = plotArt(id, false, pl.site.h);
      if (!pl.fine && d <= PLAN_IN) {
        pl.fine = true;
        void needArt(art).then((t) => {
          if (!pl.fine || pl.stage !== "plan" || pl.built !== false) return;
          /* 読めなかったら `late` が読み直し、届いたときにここをもう一度通る */
          if (!t) return;
          pl.s.texture = t;
          fit(pl.s, art);
          if (pl.onWater && !pl.veil) pl.s.visible = true;
        });
      } else if (pl.fine && d > PLAN_OUT && tex.has(art.src) && !tr) {
        pl.fine = false;
        const far = pl.onWater ? farArt(art) : null;
        pl.s.texture = (far && tex.get(far.src)) || Texture.EMPTY;
        if (far) fit(pl.s, far);
        else pl.s.visible = false;
        forget(art.src);
      }
    }
  }
  /** 途中の名所の淡い姿を、取りにいくだけ先に済ませる（開かない。近づいたときに開く） */
  const planWarm = new Map<string, HTMLImageElement>();
  function warmPlan(art: Art) {
    if (planWarm.has(art.src)) return;
    const img = new Image();
    img.decoding = "async";
    img.src = baseOf(art.src, pxMax)?.src ?? art.src;
    planWarm.set(art.src, img);
  }
  /** Ver.4 の島では、置かれていない予定地を何も描かない（`CreateOpts.v4`。Q1-2: 工事まえの置き物が島に20近く並んでいた） */
  const bareYet = !!opts.v4;
  /**
   * 予定地の足元（`layout.ts` の `geo.feet` の行。歩けない矩形）。何も描いていない予定地（`bareYet`）は矩形を空にして
   * 歩ける所に戻す（何も無い雪原に見えない壁を作らない。記録 #372）。描くときに元の矩形へ戻す
   */
  const plotFeet = new Map(geo.feet.filter((f) => f.id.startsWith("plot:")).map((f) => [f.id.slice(5), { f, r: f.r }] as const));
  const NO_FOOT: [number, number, number, number] = [0, 0, 0, 0];
  /**
   * 予定地の足元を空ける・戻す。
   * @param id 予定地
   * @param free 空けるか
   * @return 替わったか（替われば歩ける升を作り直す）
   */
  function freeFoot(id: string, free: boolean): boolean {
    const e = plotFeet.get(id);
    if (!e) return false;
    const want = free ? NO_FOOT : e.r;
    if (e.f.r === want) return false;
    e.f.r = want;
    return true;
  }
  const seenBuilt = poster ? new Set<string>() : readSeenBuilt(def.key);
  /** 工事の土ぼこりと、金づちの火花 */
  await cut(1720);
  const dust = new Graphics();
  await cut(1722);
  over.addChild(dust);

  /** 足元の当たり（歩けない所）。歩けるかと、当たりの外か */
  const clearOf = (x: number, y: number, pad: number) =>
    walkable(x, y) && obstacles.every((o) => Math.hypot(x - o.x, (y - o.y) * 2) >= o.r + pad);

  /* 木・茂み・花。種つきで毎回同じ所に。道・面・川と土手・丘の崖・家・予定地・空き地・橋をよける */
  await cut(1730);
  {
    await cut(1785);
    const T = def.trees;
    await cut(1787);
    const r = rng(T.seed);
    await cut(1789);
    const keep: Ob[] = [
      ...obstacles.map((o) => ({ ...o, r: o.r + 40 })),
      ...spots.map((s) => ({ x: s.x, y: s.y, r: 70 })),
      ...def.decor.map((d) => ({ x: d.x, y: d.y, r: 34 })),
      { x: def.spawn.x, y: def.spawn.y, r: 60 },
    ];
    const cleared = (x: number, y: number, pad: number) =>
      T.clear.some((c) => ((x - c.x) / (c.rx + pad)) ** 2 + ((y - c.y) / (c.ry + pad)) ** 2 < 1);
    /** 足場の四角（予定地・空き地）。空き地には木も植えない（reservedRule.drawing） */
    await cut(1799);
    const lots = [...def.plotSites.map((p) => ({ x: p.x, y: p.y, w: p.w, d: p.d })), ...def.reservedSites.map((p) => ({ x: p.x, y: p.y, w: p.w, d: p.d }))];
    /* 道ごとの外接の箱。点が箱から（幅＋余白）より遠ければ、折れ線の全部の線分を測らずに「十分遠い」と言える
       （箱の外へ出た分は、折れ線までの距離の下限になる。答えは全部の線分を測ったときと同じ） */
    await cut(1803);
    const pathBox = def.paths.map((p) => {
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const [px, py] of p.pts) {
        x0 = Math.min(x0, px);
        y0 = Math.min(y0, py);
        x1 = Math.max(x1, px);
        y1 = Math.max(y1, py);
      }
      return { pts: p.pts, w: p.w, x0, y0, x1, y1 };
    });
    const rp = geo.riverPath;
    const riverBox =
      rp.length > 1
        ? {
            x0: Math.min(...rp.map((q) => q.x)),
            x1: Math.max(...rp.map((q) => q.x)),
            y0: Math.min(...rp.map((q) => q.y)),
            y1: Math.max(...rp.map((q) => q.y)),
            w: Math.max(...rp.map((q) => q.w)),
          }
        : null;
    /* 歩く島の木の置き場所の判定（毎回 5,000 回まで呼ばれる）。条件はどれも「当たったら置かない」の積なので、
       安いものから見ても答えは同じ。距離を測る重いもの（道・川・橋）をいちばん最後に回す */
    const free = (x: number, y: number, pad: number) => {
      if (cleared(x, y, pad)) return false;
      if (def.areas.some((a) => ((x - a.x) / (a.rx + pad)) ** 2 + ((y - a.y) / (a.ry + pad)) ** 2 < 1)) return false;
      if (lots.some((l) => Math.abs(x - l.x) < l.w / 2 + pad + 10 && y > l.y - l.d - pad - 10 && y < l.y + pad + 20)) return false;
      if (!keep.every((o) => Math.hypot(x - o.x, (y - o.y) * 1.3) > o.r + pad)) return false;
      for (const b of pathBox) {
        const m = b.w / 2 + pad + 12;
        if (x < b.x0 - m || x > b.x1 + m || y < b.y0 - m || y > b.y1 + m) continue;
        if (nearPath(x, y, b.pts) <= m) return false;
      }
      if (def.hills.some((h) => h.blocks && inPoly(x, y, h.poly))) return false;
      if (def.bridges.some((b) => nearPath(x, y, b.ends) < b.artW / 2 + 30 + pad)) return false;
      /* 川は、点が川の外接の箱から（最大の川幅の半分＋余白）より遠ければ、線分を測らずに「十分遠い」と言える */
      if (riverBox) {
        const m = riverBox.w / 2 + 18 + 40 + pad;
        if (x >= riverBox.x0 - m && x <= riverBox.x1 + m && y >= riverBox.y0 - m && y <= riverBox.y1 + m) {
          const rv = riverDist(x, y);
          if (rv.d < rv.w / 2 + 18 + 40 + pad) return false;
        }
      }
      return true;
    };
    await cut(1835);
    let n = 0;
    await cut(1837);
    for (let i = 0; i < 5000 && n < T.count; i++) {
      await cut(1839);
      await cut(2);
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      const x = def.shore.cx + Math.sin(a) * 1150 * d;
      const y = def.shore.cy - Math.cos(a) * 960 * d;
      if (!onLand(x, y, def.sand + 30) || !free(x, y, 26)) continue;
      /* 島のふち（浜の手前）に寄せる。歩く所の近くは庭のように少しだけ */
      const edge = !onLand(x, y, def.sand + 200);
      if (!edge && r() < 0.6) continue;
      const s = put(T.kinds[Math.floor(r() * T.kinds.length)], x, y, 16, undefined, r() < 0.5);
      if (s) metas.get(s) && tag(s, metas.get(s)!.label, "tree", () => s.y);
      keep.push({ x, y, r: 44 });
      n++;
    }
    await cut(1854);
    n = 0;
    await cut(1856);
    for (let i = 0; i < 5000 && n < T.small; i++) {
      await cut(1858);
      await cut(3);
      const x = 200 + r() * (WORLD.w - 400);
      const y = 160 + r() * (WORLD.h - 300);
      if (!onLand(x, y, def.sand + 20) || !free(x, y, 0)) continue;
      const k = T.smallKinds[Math.floor(r() * T.smallKinds.length)];
      put(k, x, y, k.startsWith("bush") ? 14 : 0, undefined, r() < 0.5);
      keep.push({ x, y, r: 22 });
      n++;
    }
    /* 浜の岩 */
    await cut(1869);
    n = 0;
    await cut(1871);
    for (let i = 0; i < 600 && n < T.rocks; i++) {
      await cut(1873);
      const a = r() * Math.PI * 2;
      const x = def.shore.cx + Math.sin(a) * 1100;
      const y = def.shore.cy - Math.cos(a) * 1100 * def.shore.squash;
      const k = r() < 0.4 ? "rock-a" : "rock-b";
      const rv = riverDist(x, y);
      if (!onLand(x, y, 6) || onLand(x, y, def.sand - 8) || rv.d < rv.w / 2) continue;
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
    heldData: HeldArt | null;
    /** 連れて歩く子（Ver.4 の島だけ。V-A03-1）。連れていなければ null */
    pet: WalkerPet | null;
    /** 左を向いて歩いているか（子が並ぶ側） */
    left: boolean;
    fw: number;
    fh: number;
    foot: [number, number];
    x: number;
    y: number;
    tx: number;
    ty: number;
    /** 歩く楕円（interaction.md 4.1） */
    hx: number;
    hy: number;
    rx: number;
    ry: number;
    wait: number;
    t: number;
    /** 話している（止まって、こちらに手を振る） */
    talk: boolean;
    /** 主人公が話しに近づいている（止まって待つ） */
    hold: boolean;
    /** 島に立つ NPC（歩かない。住人が空ける距離の相手。`FOLK_GAP_KEEPER`） */
    keeper: boolean;
  };
  await cut(1845);
  const folk: FolkV[] = [];
  /*
   * 住人と同じ人が島に居るあいだ、その住人は出さない（G-102・決定の記録 0073。オーナー 2026-12-11 の指摘: 住人の本人が
   * ログインすると、街にその人の住人も居て二重になる）。同じ人は2通り: 本人（自分の画面。`setSelf`。全景でも近景でも）と、
   * 近景で歩いて見えるほかの人（`setWalkers`。離れたら戻す）。話している・話しに近づいている住人は、話し終わるまで隠さない
   */
  let selfIcon: string | null = null;
  let walkerIcons = new Set<string>();
  const isTwin = (f: FolkV) => (f.icon === selfIcon || walkerIcons.has(f.icon)) && !f.talk && !f.hold;
  function showFolk() {
    let n = 0;
    for (const f of folk) {
      /* 段の人数の上限（`tier.ts`）を越えた住人は出さない（遊びながら軽くしたとき。NPC は数えない） */
      if (!f.keeper && ++n > spec.folk && !f.talk) f.box.visible = false;
      else if (isTwin(f)) f.box.visible = false;
      else if (f.fig.texture !== Texture.EMPTY && !f.box.visible) f.box.visible = true;
      if (f.pet) f.pet.box.visible = f.box.visible && f.pet.walk.length > 0;
    }
  }
  await cut(1847);
  /**
   * 島に立つ NPC の立ち位置（下の NPC を並べる所で入れる。住人はここから `FOLK_GAP_KEEPER` 空ける）。
   * 住人の家を選ぶときはまだ空なので、NPC の近くに家を取った住人は、歩き出すときに離れる（`stepFolk`）
   */
  const keeperAt: [number, number][] = [];
  /**
   * 住人がそこに立ってよいか（主人公の足元から `FOLK_GAP_ME`、NPC の立ち位置から `FOLK_GAP_KEEPER` 空いている）。
   * @param x 足元
   * @param y 足元
   * @param mx 主人公の足元
   * @param my 主人公の足元
   * @return 空いているか
   */
  const roomy = (x: number, y: number, mx: number, my: number) =>
    Math.hypot(x - mx, (y - my) * 1.4) >= FOLK_GAP_ME && keeperAt.every(([kx, ky]) => Math.hypot(x - kx, (y - ky) * 1.4) >= FOLK_GAP_KEEPER);
  /**
   * そこに立つと近すぎる相手のうち、いちばん食い込んでいるもの（主人公か NPC の立ち位置と、その空ける距離）。空いていれば null。
   * @param x 足元
   * @param y 足元
   * @param mx 主人公の足元
   * @param my 主人公の足元
   * @return 相手
   */
  const crowd = (x: number, y: number, mx: number, my: number): { x: number; y: number; gap: number } | null => {
    let best: { x: number; y: number; gap: number } | null = null;
    let worst = 0;
    const see = (px: number, py: number, gap: number) => {
      const into = gap - Math.hypot(x - px, (y - py) * 1.4);
      if (into > worst) {
        worst = into;
        best = { x: px, y: py, gap };
      }
    };
    see(mx, my, FOLK_GAP_ME);
    for (const [kx, ky] of keeperAt) see(kx, ky, FOLK_GAP_KEEPER);
    return best;
  };
  /**
   * NPC の立ち位置へ向かうときの止まる所（`KEEPER_SIDE`）。その点に NPC が立っていなければ null（ふつうの行き先）。
   * 左右のうち、歩けて、ほかの NPC に重ならず、主人公に近い方。どちらもふさがっていれば null（いままでどおり相手の点へ）。
   * @param x 行き先
   * @param y 行き先
   * @param mx 主人公の足元
   * @param my 主人公の足元
   * @return 止まる所
   */
  const besideKeeper = (x: number, y: number, mx: number, my: number): { x: number; y: number } | null => {
    const k = keeperAt.find(([kx, ky]) => Math.hypot(kx - x, ky - y) < 3);
    if (!k) return null;
    const sides = [-1, 1]
      .map((sg) => ({ x: k[0] + sg * KEEPER_SIDE, y: k[1] + 2 }))
      .filter((p) => clearOf(p.x, p.y, 8) && keeperAt.every(([ox, oy]) => (ox === k[0] && oy === k[1]) || Math.hypot(p.x - ox, (p.y - oy) * 1.4) > KEEPER_SIDE))
      .sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my));
    return sides[0] ?? null;
  };
  if (!poster) {
    await cut(1916);
    const r = rng(77);
    /* 歩く楕円を上から順に、上限まで割り当てる。最初の2人は降り立つ点の近くを家にし、
       その2人は最初の楕円（広場）の数に入れる（layout.json の residentsWander） */
    type Home = { x: number; y: number; hx: number; hy: number; rx: number; ry: number };
    await cut(1921);
    const homes: Home[] = [];
    /* 家は降り立つ点（主人公が立つ所）と NPC の立ち位置から空ける。空いた所が見つからなければ、空けない所で妥協する */
    const pick = (hx: number, hy: number, rx: number, ry: number): { x: number; y: number } => {
      let fallback: { x: number; y: number } | null = null;
      for (let k = 0; k < 60; k++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r());
        const x = hx + Math.cos(a) * rx * d;
        const y = hy + Math.sin(a) * ry * d;
        /* 車道には家を取らない（受入の審査 2026-12-16「住人が車道に立つ」。降り立つ点のまわりの輪は、歩ける所の3割が車道） */
        if (!clearOf(x, y, 10) || onCarriage(def, x, y)) continue;
        if (roomy(x, y, def.spawn.x, def.spawn.y)) return { x, y };
        fallback ??= { x, y };
      }
      return fallback ?? { x: hx, y: hy };
    };
    await cut(1933);
    for (let i = 0; i < 2; i++) {
      await cut(1935);
      const ring = FOLK_GAP_ME + NEAR_HOME;
      const c = pick(def.spawn.x, def.spawn.y + 10, ring, ring * 0.6);
      homes.push({ ...c, hx: c.x, hy: c.y, rx: NEAR_WANDER, ry: NEAR_WANDER * 0.6 });
    }
    await cut(1939);
    def.residentsWander.forEach((w, wi) => {
      for (let j = wi === 0 ? 2 : 0; j < w.max; j++) homes.push({ ...pick(w.x, w.y, w.rx, w.ry), hx: w.x, hy: w.y, rx: w.rx, ry: w.ry });
    });
    await cut(1943);
    opts.folk.slice(0, Math.min(FOLK_MAX, spec.folk)).forEach((f, i) => {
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
      footShade(sh, 1, 1, 14, 5, 0.28);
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
        pet: null,
        left: false,
        fw: p.h * ar,
        fh: p.h,
        foot: [-p.x / p.w, -p.y / p.h],
        x: home.x,
        y: home.y,
        tx: home.x,
        ty: home.y,
        hx: home.hx,
        hy: home.hy,
        rx: home.rx,
        ry: home.ry,
        wait: r() * 3,
        t: r() * 10,
        talk: false,
        hold: false,
        keeper: false,
      };
      folk.push(v);
      tag(box, "folk", "person", () => v.y);
      void need(charImg(f.icon, 128), (px) => p.h / px).then((t) => {
        if (!t) return;
        fig.texture = t;
        v.foot = [v.foot[0], footAt(f.icon, t, v.foot[1])];
        fig.anchor.set(v.foot[0], v.foot[1]);
        fig.scale.set(v.fh / t.height);
        /* 絵が届くのが、本人・歩く人の印より後のことがある（届いたときに出すと、同じ人が2人に戻る） */
        box.visible = !isTwin(v);
        layoutFolkHeld(v);
      });
    });
  }
  /*
   * 島に立つ NPC（施設の主・物語の先生・案内鳥。`keepers.ts`）。歩かない（楕円の幅 0）住人として並べ、近づくと「話す」。
   * 立つ所は島の定義ごとに場所の ID で引く（`keepersOn`。目的地の印と同じ `keeperStand`）。その島の表に無い主は並べない
   * （物語の先生2人と案内鳥は、Ver.4 の島の定義にだけ在る）。絵は目録の鍵、届くまでは住人の仮の姿
   */
  await cut(1929);
  if (!poster) {
    await cut(2004);
    for (const { keeper: k, at } of keepersOn(def)) {
      await cut(2006);
      const art = ART[k.id];
      if (!art?.src) continue;
      const [x, y] = at;
      keeperAt.push([x, y]);
      const box = new Container();
      const body = new Container();
      box.addChild(body);
      const fig = new Sprite(Texture.EMPTY);
      body.addChild(fig);
      const held = new Sprite(Texture.EMPTY);
      held.visible = false;
      body.addChild(held);
      const sh = new Graphics();
      footShade(sh, 1, 1, 15, 5, 0.28);
      box.addChildAt(sh, 0);
      box.position.set(x, y);
      box.zIndex = y;
      box.visible = false;
      things.addChild(box);
      const v: FolkV = {
        icon: k.id,
        box,
        body,
        fig,
        held,
        heldData: null,
        pet: null,
        left: false,
        fw: 30,
        fh: 60,
        foot: [art.foot[0], art.foot[1]],
        x,
        y,
        tx: x,
        ty: y,
        hx: x,
        hy: y,
        rx: 0,
        ry: 0,
        wait: 1e9,
        t: 0,
        talk: false,
        hold: false,
        keeper: true,
      };
      folk.push(v);
      obstacles.push({ x, y: y - 2, r: 10 });
      tag(box, k.id, "person", () => v.y);
      void needArt(art).then((t) => {
        if (!t) return;
        fig.texture = t;
        fit(fig, art);
        v.fw = Math.abs(fig.width);
        v.fh = Math.abs(fig.height);
        box.visible = true;
      });
    }
  }
  /** 手に持つ絵が同じか（持ち替え・位置・大きさ・向きのどれかが替われば、描き直す） */
  const sameHeld = (a: HeldArt | null, b: HeldArt | null) =>
    a === b || (!!a && !!b && a.dish === b.dish && a.src === b.src && a.x === b.x && a.y === b.y && a.s === b.s && a.r === b.r && a.f === b.f);
  function layoutFolkHeld(v: Pick<FolkV, "held" | "fw" | "fh" | "foot"> & { heldData: HeldArt | null }) {
    const h = v.heldData;
    if (!h) {
      v.held.visible = false;
      return;
    }
    /* 料理は料理の絵、ほかの人の料理のほかの品は印の絵の道（写真は白い縁の1枚） */
    const src = h.src ?? sceneDish(h.dish);
    if (!src) return;
    void (h.photo ? needPhoto(src) : need(src, 0.5)).then((t) => {
      if (!t || v.heldData !== h) return;
      v.held.texture = t;
      const sq = heldRect(h, v.fw, v.fh);
      const rr = containIn(sq, t.width / t.height);
      seatHeld(v.held, { ...rr, x: -v.foot[0] * v.fw + rr.x, y: -v.foot[1] * v.fh + rr.y }, h);
      v.held.visible = true;
    });
  }

  /* ---- いまログインしているほかの人（近景だけ。`walkers.ts`・決定の記録「ほかの人が歩いて見える」） ---- */
  /*
   * 島の住人と同じ描き方（絵1枚・足元の影・手に持つ料理）。受けた位置へ、次の印が来るまでの間で
   * なめらかに寄せる。遠すぎる飛び（別の場所へ降りた）は寄せずに移す。前後は足元の y。
   * 同じ絵の住人（日替わりの顔ぶれ）が歩いていたら、その住人は隠す（同じ人が2人に見えない）
   */
  type WalkerV = {
    key: string;
    icon: string;
    box: Container;
    body: Container;
    fig: Sprite;
    held: Sprite;
    heldData: HeldArt | null;
    fw: number;
    fh: number;
    foot: [number, number];
    x: number;
    y: number;
    tx: number;
    ty: number;
    /** 印の上で歩いていたか（着いたあとも、歩いている印なら弾み続けない） */
    walking: boolean;
    left: boolean;
    t: number;
    /** 寄せる速さ（単位/秒）。位置が届いた時の距離 ÷ 届く間 */
    v: number;
    /** 前に新しい位置が届いた時刻（秒。`performance.now`）。0 はまだ */
    seen: number;
    /** 主人公と重なるときに、描く位置だけ横へよけている量（単位） */
    aside: number;
    /** 連れているペット（Ver.4 の島だけ。V-A03-1）。連れていなければ null */
    pet: WalkerPet | null;
  };
  /** 子を連れて歩く人（ほかの人と、島に立つ住人） */
  type PetOwner = Pick<WalkerV, "x" | "y" | "left" | "box" | "pet">;
  /** ほかの人・住人が連れているペット1匹（自分のペットと同じ絵と動き。大きさは持ち主と同じ割合 `k`） */
  type WalkerPet = {
    id: string;
    /** 持ち主の大きさ（主人公に対して。ほかの人は `WALKER_SCALE`、住人は 1） */
    k: number;
    box: Container;
    fig: Sprite;
    walk: Texture[];
    sit: Texture | null;
    x: number;
    y: number;
    t: number;
    still: number;
    left: boolean;
  };
  await cut(2038);
  const walkers = new Map<string, WalkerV>();
  /** ほかの人の大きさ（主人公に対して） */
  await cut(2041);
  const WALKER_SCALE = 0.9;
  /** 主人公の前後に重なったほかの人を、描く位置だけ横へよけて空ける幅（体の幅ほど。単位） */
  const WALKER_ASIDE = 40;
  /** 奥・手前に何単位離れていれば、よけなくてよいか（体の背ほど。これより近いと、頭の上に人が生えて見える） */
  const WALKER_DEEP = 58;
  await cut(2044);
  function makeWalker(w: WalkerIn): WalkerV {
    const p = charPlace(w.icon, CHAR_FIGURE);
    const ar = charBox(w.icon)[4] || 1;
    const box = new Container();
    const body = new Container();
    box.addChild(body);
    const fig = new Sprite(Texture.EMPTY);
    body.addChild(fig);
    const held = new Sprite(Texture.EMPTY);
    held.visible = false;
    body.addChild(held);
    /* ほかの人は主人公より一回り小さく（0.9 倍）、足元の影は主人公と同じ形をその大きさで（第4周・デザインの中
       「どの画面でも主人公より目立つ」） */
    body.scale.set(WALKER_SCALE);
    const sh = new Graphics();
    footShade(sh, 2 * WALKER_SCALE, 2 * WALKER_SCALE, 17 * WALKER_SCALE, 6 * WALKER_SCALE, 0.32);
    box.addChildAt(sh, 0);
    box.position.set(w.x, w.y);
    box.zIndex = w.y;
    box.visible = false;
    things.addChild(box);
    const v: WalkerV = {
      key: w.key,
      icon: w.icon,
      box,
      body,
      fig,
      held,
      heldData: null,
      fw: p.h * ar,
      fh: p.h,
      foot: [-p.x / p.w, -p.y / p.h],
      x: w.x,
      y: w.y,
      tx: w.x,
      ty: w.y,
      walking: w.walking,
      left: w.left,
      t: 0,
      v: 0,
      seen: 0,
      aside: 0,
      pet: null,
    };
    tag(box, `walker:${w.icon}`, "person", () => v.y);
    /* 撮影用の環境の歩く人も名簿のキャラクターなので、本番と同じ絵の口で描く（撮影ではキャラクターの絵を本番から中継する。
       `tools/sprites/route.mjs` の `relayChars`。島の住人の絵で代わりに描く分岐は、本番と違って見えたので取り除いた） */
    void need(charImg(w.icon, 128), (px) => p.h / px).then((t) => {
      if (!t || walkers.get(v.key) !== v) return;
      fig.texture = t;
      v.foot = [v.foot[0], footAt(w.icon, t, v.foot[1])];
      fig.anchor.set(v.foot[0], v.foot[1]);
      fig.scale.set(v.fh / t.height);
      box.visible = mode === "near" || !!tr;
    });
    return v;
  }
  /**
   * ほかの人ごとの小さなずらし（鍵で決まる。横 ±14・奥行き ±7 単位）。同時に島へ入った人が降り立つ点で1人に重ならないように
   * （レビュー第2周・リアルタイムの人）。鍵から決めるので、読むたびに同じずらしになり、揺れない
   */
  function walkerNudge(key: string): { x: number; y: number } {
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    const a = ((h >>> 0) % 1000) / 1000;
    const b = ((h >>> 10) % 1000) / 1000;
    return { x: Math.round((a - 0.5) * 28), y: Math.round((b - 0.5) * 14) };
  }
  /**
   * ほかの人の描く位置を、NPC の立ち位置から `FOLK_GAP_KEEPER` 空ける（住人と同じ考え。見本の歩く人が主人公のそばを
   * 輪になって歩くと、話している相手の前を横切って隠した）。近すぎる人だけ、相手から離れる向きへ空ける距離の外まで押し出す
   * @param x 足元
   * @param y 足元
   * @return 描く足元
   */
  function offKeeper(x: number, y: number): { x: number; y: number } {
    for (const [kx, ky] of keeperAt) {
      const ax = x - kx;
      const ay = (y - ky) * 1.4;
      const d = Math.hypot(ax, ay);
      if (d >= FOLK_GAP_KEEPER) continue;
      const ux = d > 1e-3 ? ax / d : 1;
      const uy = d > 1e-3 ? ay / d : 0;
      x = kx + ux * FOLK_GAP_KEEPER;
      y = ky + (uy * FOLK_GAP_KEEPER) / 1.4;
    }
    return { x: Math.round(x), y: Math.round(y) };
  }
  function setWalkers(list: WalkerIn[]) {
    if (poster) return;
    const seen = new Set<string>();
    list = nearWalkers(list, spec.walkers, me, (k) => walkers.has(k));
    for (const w0 of list) {
      const n = walkerNudge(w0.key);
      const w: WalkerIn = { ...w0, ...offKeeper(w0.x + n.x, w0.y + n.y) };
      seen.add(w.key);
      let v = walkers.get(w.key);
      if (v && v.icon !== w.icon) {
        dropWalker(v);
        walkers.delete(w.key);
        v = undefined;
      }
      if (!v) {
        v = makeWalker(w);
        walkers.set(w.key, v);
      }
      const d = Math.hypot(w.x - v.x, w.y - v.y);
      if (d > WALK_SPEED * WALKER_JUMP_SEC) {
        v.x = w.x;
        v.y = w.y;
        v.box.position.set(v.x, v.y);
        v.box.zIndex = v.y;
      }
      /* 読むたびに同じ位置も届く。位置が替わったときだけ、届いた間から速さを決め直す（同じ位置で決め直すと、着く前に遅くなる） */
      if (w.x !== v.tx || w.y !== v.ty) {
        const at = performance.now() / 1000;
        const g = at - v.seen;
        const gap = v.seen > 0 && g <= WALKER_GAP_MAX ? Math.max(WALKER_GAP_MIN, g) : WALKER_GAP_SEC;
        const nv = Math.max(WALKER_MIN_SPEED, Math.min(WALK_SPEED * 1.25, d / gap));
        /* 歩き続けているあいだは、急に遅くしない（届く位置の進みは 1.5 秒ぶん・3 秒ぶんと揺れるので、速い・遅いが交互に見える）。
           速くするほうはすぐ（遅れを取り戻す） */
        const going = Math.hypot(v.tx - v.x, v.ty - v.y) > 1.5 && g <= WALKER_GAP_MAX;
        v.v = going ? Math.max(nv, (v.v + nv) / 2) : nv;
        /* 止まった印は、もう次が来ない。ふつうの歩く速さで着かせる（届いた間で割ると、最後の数歩を這うように見える） */
        if (!w.walking) v.v = Math.max(v.v, WALK_SPEED * 0.8);
        v.seen = at;
      }
      v.tx = w.x;
      v.ty = w.y;
      v.walking = w.walking;
      v.left = w.left;
      /* 料理か、料理のほかの品（Ver.4 の島。絵の道で持ち替えを見分ける） */
      const h: HeldArt | null = w.held ?? (w.item ? { dish: "", x: w.item.x, y: w.item.y, s: w.item.s, src: w.item.src, photo: w.item.photo, ...turnOf(w.item) } : null);
      const o = v.heldData;
      if (!sameHeld(h, o)) {
        v.heldData = h;
        if (h) layoutFolkHeld(v);
        else v.held.visible = false;
      }
      const pet = walkerPets ? (w.pet ?? null) : null;
      if (pet !== (v.pet?.id ?? null)) setWalkerPet(v, pet);
    }
    for (const [k, v] of walkers) {
      if (seen.has(k)) continue;
      dropWalker(v);
      walkers.delete(k);
    }
    /* 同じ絵の住人を隠す（いま歩いている本人が、日替わりの住人と2人に見えない）。離れたら戻す */
    walkerIcons = new Set([...walkers.values()].map((v) => v.icon));
    showFolk();
  }
  function stepWalkers(dt: number) {
    const show = mode === "near" || !!tr;
    /* 遊び（コンロ・選び口・店の中）の最中は、通りすがりの人が主人公と台のあいだに入ったら、透かして通す */
    const playing = !!core?.playing();
    for (const v of walkers.values()) {
      if (v.fig.texture === Texture.EMPTY) continue;
      v.box.visible = show;
      if (!show) continue;
      const dx = v.tx - v.x;
      const dy = v.ty - v.y;
      const d = Math.hypot(dx, dy);
      const moving = d > 1.5;
      if (moving) {
        const step = Math.min(d, v.v * dt);
        v.x += (dx / d) * step;
        v.y += (dy / d) * step;
        v.box.position.set(v.x, v.y);
        v.box.zIndex = v.y;
      }
      /*
       * 主人公に重なるときは、主人公より奥へ下げて薄くする（第4周・デザインの中「ほかの人が主人公をすり抜けて重なり、
       * 主人公より目立つ」）。受けた位置をなぞって歩くので回り込ませず、重なりを見せない形にする
       */
      const over = Math.hypot(v.x - me.x, (v.y - me.y) * 2) < 40;
      /* 主人公のすぐ奥・手前に立つと、1人に見えたり、頭から人が生えて見えたりする。描く位置だけ、体の幅が空くまで横へよける
         （受けた位置は変えない。レビュー 2026-12-22）。奥行きが体の背ほど離れるにつれて、よけを戻す */
      const deep = clamp((WALKER_DEEP - Math.abs(v.y - me.y)) / 14, 0, 1);
      const side = v.x === me.x ? (v.key.charCodeAt(0) & 1 ? 1 : -1) : v.x < me.x ? -1 : 1;
      const goal = side * Math.max(0, WALKER_ASIDE - Math.abs(v.x - me.x)) * deep;
      v.aside += (goal - v.aside) * Math.min(1, dt * 6);
      if (Math.abs(v.aside) < 0.1 && !goal) v.aside = 0;
      v.box.x = v.x + v.aside;
      const pass = playing && Math.abs(v.x - me.x) < 120 && Math.abs(v.y - me.y) < 110;
      const seen = pass ? 0.28 : over ? 0.6 : 1;
      v.box.alpha += (seen - v.box.alpha) * Math.min(1, dt * 8);
      v.box.zIndex = over ? Math.min(v.y, me.y - 1) : v.y;
      if (moving || v.walking) {
        v.t += dt;
        v.body.y = -Math.abs(Math.sin(v.t * 10)) * 4.5;
        v.body.rotation = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? -0.06 : 0.06) : 0;
      } else {
        v.t = 0;
        v.body.y = 0;
        v.body.rotation = 0;
      }
      if (v.pet) stepWalkerPet(v, v.pet, dt, moving || v.walking);
    }
  }
  /** ほかの人の連れたペットを描くか（Ver.4 の島だけ。いまの島は切り替えまで1画素も変えない） */
  const walkerPets = !!opts.v4;
  /** ほかの人を片づける（連れているペットも） */
  function dropWalker(v: WalkerV) {
    v.pet?.box.destroy({ children: true });
    v.pet = null;
    v.box.destroy({ children: true });
  }
  /** ほかの人に連れさせるペットを替える（null で外す）。絵は自分のペットと同じ（歩き・座り） */
  function setWalkerPet(v: PetOwner, id: string | null, k: number = WALKER_SCALE) {
    v.pet?.box.destroy({ children: true });
    v.pet = null;
    const def = id ? findPet(id) : undefined;
    if (!id || !def) return;
    const box = new Container();
    const sh = new Graphics();
    footShade(sh, 0, 1, 10 * k, 3.5 * k, 0.28);
    box.addChild(sh);
    const fig = new Sprite(Texture.EMPTY);
    fig.anchor.set(0.5, 0.97);
    box.addChild(fig);
    box.visible = false;
    things.addChild(box);
    const p: WalkerPet = { id, k, box, fig, walk: [], sit: null, x: v.x - PET_GAP * k, y: v.y - 4, t: 0, still: 0, left: false };
    v.pet = p;
    const h = PET_H * k;
    const keys = [...def.walk, `${def.art}-sit`];
    needAll(keys.map((key) => gameSize(key)?.src ?? null), (px) => h / px, (ts) => {
      if (v.pet !== p) return;
      p.walk = ts.slice(0, def.walk.length).filter((t): t is Texture => !!t);
      p.sit = ts[ts.length - 1] ?? p.walk[0] ?? null;
    });
  }
  /** ほかの人のうしろを、少し遅れてついて歩く（自分のペットの `stepPet` と同じ決まりを、ほかの人の大きさで） */
  function stepWalkerPet(v: PetOwner, p: WalkerPet, dt: number, going: boolean) {
    if (!p.walk.length) return;
    const gap = PET_GAP * p.k;
    const dx = v.x - p.x;
    const dy = v.y - p.y;
    const d = Math.hypot(dx, dy);
    let moving = false;
    if (d > 260) {
      p.x = v.x - (v.left ? -gap : gap);
      p.y = v.y - 4;
    } else if (d > gap) {
      const step = Math.min(d - gap, PET_SPEED * dt);
      p.x += (dx / d) * step;
      p.y += (dy / d) * step;
      moving = step > 0.01;
      if (Math.abs(dx) > 2) p.left = dx < 0;
      const e = Math.hypot(v.x - p.x, v.y - p.y);
      const leash = PET_LEASH * p.k;
      if (e > leash) {
        p.x = v.x - ((v.x - p.x) / e) * leash;
        p.y = v.y - ((v.y - p.y) / e) * leash;
      }
    }
    p.still = moving || going ? 0 : p.still + dt;
    p.t = moving ? p.t + dt : 0;
    const sitting = p.still > 0.6 && !!p.sit;
    const tex = sitting ? p.sit! : p.walk.length > 1 && moving ? p.walk[Math.floor(p.t / 0.16) % p.walk.length] : p.walk[0];
    if (p.fig.texture !== tex) p.fig.texture = tex;
    const k = (PET_H * p.k) / tex.height;
    p.fig.scale.set(p.left ? -k : k, k);
    p.fig.y = moving && p.walk.length === 1 ? -Math.abs(Math.sin(p.t * 12)) * 3 : 0;
    p.box.position.set(p.x, p.y);
    p.box.zIndex = p.y + 0.4;
    p.box.alpha = v.box.alpha;
    p.box.visible = v.box.visible;
  }

  /** 住人の連れた子が、住人のうしろをついて歩く（止まっていれば座る。隠れた住人の子も隠れる） */
  function stepFolkPets(dt: number) {
    for (const f of folk) {
      if (!f.pet) continue;
      const going = !f.talk && !f.hold && f.wait <= 0;
      if (going && Math.abs(f.tx - f.x) > 2) f.left = f.tx < f.x;
      stepWalkerPet(f, f.pet, dt, going);
    }
  }

  /* ---- あやとの歩く絵（遊ぶ人があやとの姿のときと、町の人としてのあやと） ---- */
  await cut(2222);
  const cutAyato = (): Record<Dir, Texture[]> | null => {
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
  };
  let ayatoFrames = cutAyato();
  await cut(2239);
  const AYATO_K = AVATAR_H / AYATO_WALK_FH;

  /* あやと（町の人）。遊ぶ人が自分のキャラクターで歩いているときだけ、家の前を行き来する */
  await cut(2243);
  const makeNpc = () => {
    if (!ayatoFrames || poster) return null;
    const about = def.town.about;
    const home = { x: about.x - 70, y: about.y + 80 };
    const s = new Sprite(ayatoFrames.front[AYATO_WALK_REST]);
    s.anchor.set(0.5, 1);
    s.scale.set(AYATO_K);
    s.position.set(home.x, home.y);
    /* 前は歩き出すまで zIndex が 0 のままで、立っているあいだ家のうしろに隠れていた */
    s.zIndex = home.y;
    s.visible = false;
    things.addChild(s);
    const a = { s, x: home.x, y: home.y, tx: home.x, ty: home.y, wait: 1.2, dir: "front" as Dir, left: true, t: 0, home, legacyZ: 0 };
    tag(
      s,
      "npc",
      "person",
      () => a.y,
      () => a.legacyZ,
    );
    return a;
  };
  let npc = makeNpc();

  /* 遊ぶ人。1回目に近景へ降りるときは、降り立つ点で北（広場の目印）を向く（interaction.md 1.2） */
  await cut(2268);
  const me = {
    x: def.spawn.x as number,
    y: def.spawn.y as number,
    dir: "back" as Dir,
    left: true,
    walking: false,
    walkT: 0,
    /** 何歩目か（立っていれば -1） */
    beat: -1,
    target: null as { x: number; y: number } | null,
    path: [] as { x: number; y: number }[],
    stuck: 0,
    /** 詰まって道を引き直した回数（`goTo` で 0 に戻す） */
    replan: 0,
    arrive: null as string | null,
  };
  await cut(2283);
  const avatar = new Container();
  await cut(2285);
  avatar.position.set(me.x, me.y);
  await cut(2287);
  avatar.zIndex = me.y + 0.5;
  await cut(2289);
  things.addChild(avatar);
  await cut(2291);
  tag(avatar, "me", "person", () => me.y + 0.5);
  await cut(2293);
  const shadow = new Graphics();
  await cut(2295);
  footShade(shadow, 2, 2, 17, 6, 0.32);
  await cut(2297);
  under.addChild(shadow);
  /** 弾むのは体だけ（影は地面に残す） */
  await cut(2300);
  const body = new Container();
  await cut(2302);
  avatar.addChild(body);
  await cut(2304);
  const fig = new Sprite(Texture.EMPTY);
  await cut(2306);
  body.addChild(fig);
  await cut(2308);
  const held = new Sprite(Texture.EMPTY);
  await cut(2310);
  held.visible = false;
  await cut(2312);
  body.addChild(held);
  await cut(2314);
  /** 手前の木・家に隠れたときに重ねる、主人公の透けた写し（`stepXray`。物より上・印より下） */
  const xray = new Container();
  const xbody = new Container();
  const xfig = new Sprite(Texture.EMPTY);
  const xheld = new Sprite(Texture.EMPTY);
  const xrim = new Sprite(Texture.EMPTY);
  let rimFor: Texture | null = null;
  xbody.addChild(xrim, xfig, xheld);
  xray.addChild(xbody);
  xray.visible = false;
  xray.alpha = 0;
  world.addChildAt(xray, world.getChildIndex(over));
  let heldSlug: string | null = null;
  /** 手に持つ品があるか（料理か、Ver.4 の料理のほかの品） */
  const holding = (w: Wear4 | null | undefined) => !!(w?.dish || w?.item);
  /**
   * 外食・名所の写真を、アラートと同じ白い縁の1枚にした絵（正方形。縁の幅は `lib/held.ts` の `PHOTO_EDGE`・
   * `PHOTO_EDGE_BOTTOM`、写真は縁の中を覆う。`app/alertbox/components/CharFit.tsx` と同じ形）。正方形なので、
   * 置き方（`heldRect`・`containIn`）は料理と同じ式のまま品の正方形いっぱいに乗る
   */
  function needPhoto(url: string): Promise<Texture | null> {
    const key = `photo-frame:${url}`;
    const had = tex.get(key);
    if (had) return Promise.resolve(had);
    const wait = loading.get(key);
    const p =
      wait ??
      loadImage(url).then((img) => {
        if (!img || !img.naturalWidth || !img.naturalHeight) {
          loading.delete(key);
          late.missed(key, () => void needPhoto(url));
          return null;
        }
        /* 手に持つ写真は、主人公の背より大きくは映らない。画素比の低い端末は、映る大きさまで */
        const n = Math.min(256, Math.ceil(AVATAR_H * pxMax));
        const cv = document.createElement("canvas");
        cv.width = n;
        cv.height = n;
        const c = cv.getContext("2d")!;
        const e = n * PHOTO_EDGE;
        const eb = n * PHOTO_EDGE_BOTTOM;
        c.fillStyle = "#fffdf8";
        c.strokeStyle = "rgba(60, 40, 20, 0.22)";
        c.lineWidth = n / 128;
        c.beginPath();
        if (typeof c.roundRect === "function") c.roundRect(1, 1, n - 2, n - 2, n * 0.03);
        else c.rect(1, 1, n - 2, n - 2);
        c.fill();
        c.stroke();
        const bw = n - 2 * e;
        const bh = n - e - eb;
        const k = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
        const sw = bw / k;
        const sh = bh / k;
        c.imageSmoothingQuality = "high";
        c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, e, e, bw, bh);
        const t = new Texture({ source: new CanvasSource({ resource: cv, autoGenerateMipmaps: true }) });
        owned.push(t);
        upload(t);
        tex.set(key, t);
        late.arrived(key, t);
        return t;
      });
    if (!wait) loading.set(key, p);
    return late.hook(key, (buildGate ? buildGate.then(yieldMain).then(() => p) : p).then((t) => (gone ? null : t)));
  }
  /** 身に付ける品の絵（料理か、めずらしい品。決定の記録 0061） */
  const heldSrc = (id: string) => {
    const r = findRare(id);
    return r ? (gameSize(r.art)?.src ?? "") : sceneDish(id);
  };

  /*
   * 連れて歩くペット（決定の記録 0061）。自分のうしろを少し遅れてついて歩き、止まると座る。
   * 前後は足元の y で並べる（人と同じ決まり）。絵は右向き。左へ歩くときは左右を返す。
   * 歩きの絵が2コマあればコマを送り、1枚なら上下に弾ませる
   */
  await cut(2327);
  const PET_H = 24;
  await cut(2329);
  const PET_GAP = 30;
  await cut(2331);
  const PET_SPEED = WALK_SPEED * 1.15;
  /** ペットと主人公の間の上限（ワールド単位）。こま落ちや短い移し（詰まって建物の前へ降ろした）で開いても、
   *  画面の幅によらずここまでで止める（オーナー確認 2026-12-09「390 でペットの間が 93 まで開く」） */
  await cut(2335);
  const PET_LEASH = 46;
  await cut(2337);
  const pet = {
    id: null as string | null,
    x: 0,
    y: 0,
    t: 0,
    still: 0,
    left: false,
    walk: [] as Texture[],
    sit: null as Texture | null,
  };
  await cut(2348);
  const petBox = new Container();
  await cut(2350);
  petBox.visible = false;
  await cut(2352);
  things.addChild(petBox);
  await cut(2354);
  const petShadow = new Graphics();
  await cut(2356);
  footShade(petShadow, 0, 1, 10, 3.5, 0.28);
  await cut(2358);
  petShadow.visible = false;
  await cut(2360);
  under.addChild(petShadow);
  await cut(2362);
  const petFig = new Sprite(Texture.EMPTY);
  await cut(2364);
  petFig.anchor.set(0.5, 0.97);
  await cut(2366);
  petBox.addChild(petFig);
  function setPet(id: string | null) {
    if (id === pet.id) return;
    pet.id = id;
    petBox.visible = false;
    petShadow.visible = false;
    const def = id ? findPet(id) : undefined;
    if (!def) return;
    const keys = [...def.walk, `${def.art}-sit`];
    needAll(keys.map((k) => gameSize(k)?.src ?? null), (px) => PET_H / px, (ts) => {
      if (pet.id !== id) return;
      pet.walk = ts.slice(0, def.walk.length).filter((t): t is Texture => !!t);
      pet.sit = ts[ts.length - 1] ?? pet.walk[0] ?? null;
      if (!pet.walk.length) return;
      pet.x = me.x - PET_GAP;
      pet.y = me.y - 4;
      stepPet(0, false);
    });
  }
  function stepPet(dt: number, meMoving: boolean) {
    if (!pet.id || !pet.walk.length) return;
    const dx = me.x - pet.x;
    const dy = me.y - pet.y;
    const d = Math.hypot(dx, dy);
    let moving = false;
    if (d > 260) {
      /* 遠くへ飛んだ（降りた・案内で移った）ときは、すぐうしろへ */
      pet.x = me.x - (me.left ? -PET_GAP : PET_GAP);
      pet.y = me.y - 4;
    } else if (d > PET_GAP) {
      const step = Math.min(d - PET_GAP, PET_SPEED * dt);
      pet.x += (dx / d) * step;
      pet.y += (dy / d) * step;
      moving = step > 0.01;
      if (Math.abs(dx) > 2) pet.left = dx < 0;
      const ex = me.x - pet.x;
      const ey = me.y - pet.y;
      const e = Math.hypot(ex, ey);
      if (e > PET_LEASH) {
        pet.x = me.x - (ex / e) * PET_LEASH;
        pet.y = me.y - (ey / e) * PET_LEASH;
      }
    }
    pet.still = moving || meMoving ? 0 : pet.still + dt;
    pet.t = moving ? pet.t + dt : 0;
    const sitting = pet.still > 0.6 && !!pet.sit;
    const tex = sitting ? pet.sit! : pet.walk.length > 1 && moving ? pet.walk[Math.floor(pet.t / 0.16) % pet.walk.length] : pet.walk[0];
    if (petFig.texture !== tex) petFig.texture = tex;
    const k = PET_H / tex.height;
    petFig.scale.set(pet.left ? -k : k, k);
    petFig.y = moving && pet.walk.length === 1 ? -Math.abs(Math.sin(pet.t * 12)) * 3 : 0;
    petBox.position.set(pet.x, pet.y);
    petBox.zIndex = pet.y + 0.4;
    petShadow.position.set(pet.x, pet.y);
    petBox.visible = avatar.visible;
    petShadow.visible = avatar.visible && !poster;
  }
  /** いまの姿（絵1枚のとき。絵の枠の背と横幅、ワールド単位）。あやとの姿のときは null */
  await cut(2425);
  let figure: (Extract<Figure, { kind: "char" }> & { w: number }) | null = null;
  await cut(2427);
  let isAyato = false;
  await cut(2429);
  let lookSrc: string | null = null;
  /** 頼まれた姿（描いた姿が届くまであやとの姿で代わりに歩いているときも、これは頼まれたまま） */
  let asked: Figure | null = null;
  /** 歩きの絵が読めずに始まった: 届いたら、あやとの姿と町の人を作る */
  late.when(AYATO_WALK_SRC, () => {
    ayatoFrames ??= cutAyato();
    npc ??= makeNpc();
    if (lookSrc === "ayato") asAyato();
    else if (npc) npc.s.visible = true;
  });
  await cut(2431);
  avatar.visible = false;
  /* 最初の1枚には、あやと（遊ぶ人）を描かない（interaction.md 1.11） */
  await cut(2434);
  shadow.visible = !poster;

  /**
   * あやとの「遊びの姿」（鍋を振る・掲げる・がっかり・食べる。`v4/world/pose4.ts`）。Ver.4 の島で、あやとの姿のときだけ読む。
   * 台紙は 1120×1200 あり、開くと絵の置き場と手元で 5〜7MB ずつ使う。歩いているだけの人には持たせず、遊びの場（台の前・選び口・
   * 見せ場）に入ったら入れ、離れてしばらくしたら手放す。取りにいくのは島を描くときに済ませておく（開くだけなら1コマ2コマで届く）
   */
  let poses: Texture[] | null = null;
  let askedPoses = false;
  let poseWarm: HTMLImageElement | null = null;
  /** 遊びの場を離れてから、姿を手放すまで（ミリ秒）。続けて遊ぶあいだは読み直さない */
  const POSE_KEEP_MS = 20_000;
  let poseAt = 0;
  async function needPoses() {
    if (!opts.v4 || poster || askedPoses) return;
    askedPoses = true;
    const t = await need(POSE_SRC4, AVATAR_H / POSE_CELL4.tall);
    /* 読めなかったら `late` が読み直す。届いたら、もう一度ここから入る */
    if (gone || !t) return late.when(POSE_SRC4, () => (askedPoses = false));
    /* 端末に合わせて縮めて届くことがあるので、寸法は比で切る */
    const k = t.width / (POSE_CELL4.w * POSE_CELL4.cols);
    const { w, h, cols, foot } = POSE_CELL4;
    poses = POSES4.map((_, i) => new Texture({ source: t.source, frame: new Rectangle(t.frame.x + (i % cols) * w * k, t.frame.y + Math.floor(i / cols) * h * k, w * k, (h - foot) * k) }));
  }
  function warmPoses() {
    if (!opts.v4 || poster || poseWarm) return;
    poseWarm = new Image();
    poseWarm.decoding = "async";
    poseWarm.src = POSE_SRC4;
  }
  /** 遊びの場にいるあいだだけ、遊びの姿を持つ（`acting` は、体の動きの途中か。気づく・見るの動きから、つぎの動きの分を開いておく） */
  function stepPoses(acting: boolean) {
    if (!opts.v4) return;
    const now = performance.now();
    if (isAyato && (acting || core?.playing())) {
      poseAt = now;
      if (!poses) void needPoses();
      return;
    }
    if (!poses || now - poseAt < POSE_KEEP_MS || core?.shooting()) return;
    const src = poses[0].source;
    /* 写しと本体が、手放す絵を指したまま描かれないように */
    if (fig.texture.source === src || xfig.texture.source === src) return;
    dropRims(src);
    for (const p of poses) p.destroy(false);
    poses = null;
    askedPoses = false;
    forget(POSE_SRC4);
  }

  /** あやとの姿にする（頼まれたときと、描いた姿が届くまでの代わり） */
  function asAyato() {
    lookSrc = "ayato";
    figure = null;
    isAyato = !!ayatoFrames;
    if (ayatoFrames) {
      fig.texture = ayatoFrames[me.dir][AYATO_WALK_REST];
      fig.anchor.set(0.5, 1);
      fig.scale.set(AYATO_K);
    }
    /* あやとの姿にも、持たせた品を持たせる（G-28。キャラクターが無くても着せ替えられる） */
    layoutHeld();
    held.visible = held.texture !== Texture.EMPTY && holding(view?.wear);
    avatar.visible = !poster;
    if (npc) npc.s.visible = false;
    /* 姿が1枚も無いうちは「描けた」にしない（影だけが歩く島に降ろさない） */
    lookReady = isAyato;
  }
  function setLook(f: Figure) {
    asked = f;
    if (f.kind === "ayato") return void (asAyato(), warmPoses());
    lookSrc = f.src;
    void need(f.src, (px) => f.h / px).then((t) => {
      if (gone || asked !== f) return;
      /* 描いた姿が届かなかった。影だけで歩かせず、あやとの姿で歩かせる（メニューの顔と同じ。レビュー第1周）。届いたら着せ直す */
      if (!t) return asAyato();
      lookSrc = f.src;
      isAyato = false;
      const ratio = t.width / t.height || f.ar;
      figure = { ...f, w: f.h * ratio, foot: [f.foot[0], footAt(f.src, t, f.foot[1])] };
      fig.texture = t;
      fig.anchor.set(figure.foot[0], figure.foot[1]);
      fig.scale.set(f.h / t.height);
      avatar.visible = !poster;
      if (npc) npc.s.visible = true;
      layoutHeld();
      lookReady = true;
    });
  }

  /* 案内の矢印・押した印 */
  await cut(2474);
  const MARK_K = 1 / mpx;
  const poly = (c: CanvasRenderingContext2D, p: number[]) => {
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
  };
  const guideMark = markSprite(36, 48, 18, 34, (c) => {
    c.fillStyle = "#ff8a3d";
    c.strokeStyle = "#ff8a3d";
    c.lineWidth = 4;
    c.beginPath();
    c.rect(-4, -28, 8, 20);
    c.stroke();
    c.fill();
    poly(c, [-12, -9, 12, -9, 0, 6]);
    c.stroke();
    c.fill();
  });
  await cut(2476);
  guideMark.scale.set(MARK_K);
  await cut(2478);
  await cut(2480);
  guideMark.visible = false;
  await cut(2482);
  over.addChild(guideMark);
  /** 行き方の行き先が画面の外のとき、画面のふちに出す向きの矢印（画面の px で 1 倍。毎フレーム 1/倍率 に縮める） */
  await cut(2485);
  /* 白い丸の外へ、行き先の側だけ白いとがりを出し、中は細長い矢じり。前は中がほぼ正三角形で、斜めを指すと
     どの角が先か読めなかった（レビュー 2026-12-22）。白い地は1つの形で塗る（重ねて塗ると、合わせ目に濃い筋が出た） */
  const routeArrow = markSprite(60, 48, 24, 24, (c) => {
    c.shadowColor = "rgba(60,40,20,0.28)";
    c.shadowBlur = 2.5 * mpx;
    c.shadowOffsetY = 1 * mpx;
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(0, 0, 19, 0.92, Math.PI * 2 - 0.92);
    c.lineTo(31, 0);
    c.closePath();
    c.fill();
    c.shadowColor = "transparent";
    c.fillStyle = "#ff7a26";
    poly(c, [-11, -10, 22, 0, -11, 10, -5, 0]);
    c.fill();
  });
  await cut(2487);
  await cut(2491);
  routeArrow.visible = false;
  await cut(2493);
  over.addChild(routeArrow);
  /**
   * 行き方の行き先が画面の中のとき、相手の頭の上に出す印（VS-3・VU-43。前は画面の中では矢印を隠すだけで、印が無かった）。
   * 下向きの三角に白い縁。画面の px で 1 倍（毎フレーム 1/倍率 に縮める）
   */
  const routeMark = markSprite(44, 40, 22, 36, (c) => {
    c.shadowColor = "rgba(60,40,20,0.28)";
    c.shadowBlur = 2.5 * mpx;
    c.shadowOffsetY = 1 * mpx;
    c.fillStyle = "#fff";
    c.strokeStyle = "#fff";
    c.lineWidth = 3;
    poly(c, [-15.5, -28.5, 15.5, -28.5, 0, -2]);
    c.stroke();
    c.shadowColor = "transparent";
    c.fill();
    c.fillStyle = "#ff8a3d";
    c.strokeStyle = "#ff8a3d";
    c.lineWidth = 2;
    poly(c, [-10, -25.5, 10, -25.5, 0, -8]);
    c.stroke();
    c.fill();
  });
  routeMark.visible = false;
  over.addChild(routeMark);
  /** 行き方（G-128）。足あとは足元から 48 動くたびに引き直す（道さがしは押して歩くのと同じ `plan`） */
  await cut(2496);
  /** 行き方の行き先。`side` は NPC の立ち位置へ向かうときの止まる所（相手の横。`besideKeeper`。それ以外は null） */
  let route: { id: string; x: number; y: number; fx: number; fy: number; side: { x: number; y: number } | null; pin: boolean } | null = null;
  await cut(2498);
  const ROUTE_STEP = 34;
  await cut(2500);
  const ROUTE_REDRAW = 48;
  /**
   * 行き方の足あと1つ。雪に踏んだくつの跡の形（つま先の楕円と、かかとの小さな楕円）を進む向きへ寝かせ、縁を濃くする。
   * 前は橙の丸で、印刷した点線に見えた（レビュー 2026-12-22）
   */
  const footTex = markTex(28, 16, 14, 8, (c) => {
    /* 白いふちを敷いてから載せる。石畳の茶色の石と同じ明るさで、ふちが無いと染みに見える */
    const shape = () => {
      c.beginPath();
      c.ellipse(2.6, 0, 5.4, 3.5, 0, 0, Math.PI * 2);
      c.closePath();
      c.moveTo(-2.5, 0);
      c.ellipse(-5.4, 0, 2.9, 2.7, 0, 0, Math.PI * 2);
    };
    shape();
    c.strokeStyle = "rgba(255,250,240,0.95)";
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = "#ff7a26";
    c.fill();
    c.strokeStyle = "rgba(184,72,15,0.9)";
    c.lineWidth = 1;
    c.stroke();
  });
  /** いま出している足あとの数（入れ物の中の絵は使い回す） */
  let feet = 0;
  function clearFeet() {
    feet = 0;
    for (const c of routeDots.children) c.visible = false;
  }
  function routeFoot(x: number, y: number, ux: number, uy: number, right: boolean) {
    /* つま先は少し外を向く */
    const out = (right ? 1 : -1) * 0.16;
    let f = routeDots.children[feet++];
    if (!f) {
      const n = new Sprite(footTex);
      n.anchor.set(0.5);
      n.scale.set(1 / mpx);
      f = routeDots.addChild(n);
    }
    f.visible = true;
    f.position.set(x, y / ROUTE_SQUASH);
    f.rotation = Math.atan2(uy + ux * out, ux - uy * out);
  }
  /** 点の行き先の印を出す高さ（足元から。人の背 46 前後＋印の間。58 では頭から指1本ぶん浮いていた） */
  const ROUTE_MARK_UP = 50;
  /** 着いて足あとを消したあとも、印だけ残す行き先（話す相手の頭の上。次に行き先が来るまで。VU-43） */
  let pin: { id: string; x: number; y: number } | null = null;
  /**
   * いま案内している行き先（行き方・物語の印）。着いて足あとを消したあとも、次の行き先が来るか案内が消えるまで覚えておき、
   * 決めるボタンの的を選ぶときに先にする（`nearestSpot`）
   */
  let goal: { id: string; x: number; y: number } | null = null;
  /** 「自動で歩く」で行き方の道を歩いている途中か。ジョイスティック・矢印・着いた・見わたすで止まる（G-128） */
  await cut(2503);
  let autoRoute = false;
  const emitRoute = () => ev.onRoute?.(route ? { id: route.id, auto: autoRoute } : null);
  function setRoute(id: string | null, opt?: { pin?: boolean }) {
    pin = null;
    const s = id ? spotOf(id) : null;
    route = s && id ? { id, x: s.x, y: s.y, fx: NaN, fy: NaN, side: besideKeeper(s.x, s.y, me.x, me.y), pin: opt?.pin !== false } : null;
    /* 自動で歩いている途中に行き先が替わった・消えたら、前の行き先へは歩き続けない */
    if (autoRoute) {
      me.target = null;
      me.path = [];
    }
    autoRoute = false;
    goal = route ? { id: route.id, x: route.x, y: route.y } : null;
    if (!route) {
      clearFeet();
      routeDots.visible = false;
      routeArrow.visible = false;
      routeMark.visible = false;
    }
    emitRoute();
  }
  /** 行き方の道を、あやとが歩いて行く（「自動で歩く」。見わたしのあいだは歩かない。着いても板は開かない） */
  function walkRoute() {
    if (!route || looking || show || mode !== "near") return;
    route.side = besideKeeper(route.x, route.y, me.x, me.y);
    route.fx = NaN;
    walkTo(route.id);
    autoRoute = !!me.target;
    emitRoute();
  }
  /**
   * 画面の外の行き先を指す矢印を置く枠の、画面のふちからの余白（画面の px。上・右・下・左）。島の画面が CSS の長さ
   * `--route-safe-*` で HUD の置き場を空けさせる（`v4/isle4.css`）。前はどのふちからも 34 に置いていて、左上では帯と
   * 「島をながめる」の丸の裏に隠れた（受入の撮影の審査 2026-12-16 `c1-folk-stand`）。読めない値は 34（前と同じ）。
   * 毎フレームは読まない（1秒に1回）
   */
  const ROUTE_EDGE = 34;
  let routeSafeAt = -Infinity;
  let routeSafe = [ROUTE_EDGE, ROUTE_EDGE, ROUTE_EDGE, ROUTE_EDGE];
  function routeInsets(now: number): number[] {
    if (now - routeSafeAt < 1000) return routeSafe;
    routeSafeAt = now;
    const cs = getComputedStyle(canvas);
    routeSafe = ["top", "right", "bottom", "left"].map((k) => {
      const n = parseFloat(cs.getPropertyValue(`--route-safe-${k}`));
      return Number.isFinite(n) && n >= 0 ? n : ROUTE_EDGE;
    });
    return routeSafe;
  }
  /** 行き先の印を、行き先が画面の中なら頭の上に出す（出せたら true） */
  function markAt(t: number, v: View, at: { id: string; x: number; y: number }) {
    const inView = at.x > v.x0 && at.x < v.x0 + v.w && at.y - 120 > v.y0 && at.y < v.y0 + v.h;
    if (!inView) return false;
    const fx = fixtureAt(at.x, at.y);
    const top = fx?.top ?? markY.get(at.id) ?? at.y - ROUTE_MARK_UP;
    const mx = fx?.g.x ?? at.x;
    /* 主人公がその真下に立ったら、印を頭の上まで上げる（髪に重なっていた） */
    const head = me.y - ROUTE_HEAD;
    const over = Math.abs(mx - me.x) < 34 && top > head && top < me.y;
    routeMark.position.set(mx, (over ? head : top) + Math.sin(t * 4) * 5);
    routeMark.scale.set(MARK_K / lastS);
    if (core) routeMark.alpha = core.dimmed();
    routeMark.visible = true;
    return true;
  }
  /** 矢印の半径（画面の px）と、人の足元から顔のまん中までの高さ（単位）。矢印が顔に重ならないようにずらすのに使う */
  const ROUTE_CLEAR = 24;
  const ROUTE_FACE = 46;
  /** 足元から頭のてっぺんの上（印の下の角が髪に掛からない高さ）まで */
  const ROUTE_HEAD = 96;
  let hudOn = true;
  function drawRoute(t: number, v: View) {
    if (!route || !hudOn || mode !== "near" || tr || show) {
      routeDots.visible = false;
      routeArrow.visible = false;
      /* 着いたあとも、物語が次の行き先を出すか消すまで、相手の頭の上の印は残す（近くに別の決めるボタンが
         先に出ていても、誰と話すのかが見える。2026-12-14 の通しで、印も足あとも無い所で止まった） */
      if (!(pin && hudOn && mode === "near" && !tr && !show && markAt(t, v, pin))) routeMark.visible = false;
      return;
    }
    /* 着いたら足あとは消える（`ARRIVE_STOP`。話す・着くの近さ `ARRIVE` の内側。島の画面が同じ定数から引く）。
       自動で歩いているときは、立つ所（話す相手ならその横 `side`）まで歩き切ってから消す。前は手前 48 で止まり、来た向きによって
       窯の中・立っている人の頭の上・香辛料の袋の上に立った。レシピ屋のとなりのトマトの畑では、手前で止まるとレシピ屋のほうが
       近く、決めるボタンが「レシピ屋に入る」のまま進めなかった（レビュー 2026-12-23・記録 #425） */
    const going = autoRoute && !!me.target;
    if (!going && Math.hypot(me.x - route.x, (me.y - route.y) * 1.4) < ARRIVE_STOP) {
      const was = route.pin ? { id: route.id, x: route.x, y: route.y } : null;
      const to = goal;
      setRoute(null);
      pin = was;
      goal = to;
      return;
    }
    if (!(Math.hypot(me.x - route.fx, me.y - route.fy) < ROUTE_REDRAW)) {
      route.fx = me.x;
      route.fy = me.y;
      const end = route.side ?? route;
      const pts = [{ x: me.x, y: me.y }, ...plan(end.x, end.y)];
      clearFeet();
      /* 足元のすぐ前は空ける。左右の足を交互に（進む向きの横へ 5 単位ずらす） */
      let at = 40;
      let foot = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const L = Math.hypot(b.x - a.x, b.y - a.y);
        if (L < 0.01) continue;
        const ux = (b.x - a.x) / L;
        const uy = (b.y - a.y) / L;
        for (; at < L; at += ROUTE_STEP) {
          const side = foot++ % 2 ? 5 : -5;
          const px = a.x + ux * at - uy * side;
          const py = a.y + uy * at + ux * side;
          routeFoot(px, py, ux, uy, side > 0);
        }
        at -= L;
      }
    }
    routeDots.visible = true;
    routeDots.alpha = (0.9 + 0.1 * Math.sin(t * 3)) * (core?.dimmed() ?? 1);
    /* 行き先（戸口の上の高さまで）が画面の中なら矢印は出さず、相手の頭の上に印を出す（VS-3・VU-43）。
       印の高さは、遊び場なら案内の矢印と同じ高さ、点（NPC の立ち位置・採集ポイント）なら人の背の上 */
    if (markAt(t, v, route)) {
      routeArrow.visible = false;
      return;
    }
    routeMark.visible = false;
    /* HUD を空けた枠（狭すぎて矢印が置けない画面では、どのふちからも 34）。行き先へ向かう線が枠のふちと交わる所に置く */
    const ins = routeInsets(performance.now());
    const fits = v.w * lastS - ins[1] - ins[3] > 80 && v.h * lastS - ins[0] - ins[2] > 80;
    const [mt, mr, mb, ml] = (fits ? ins : [ROUTE_EDGE, ROUTE_EDGE, ROUTE_EDGE, ROUTE_EDGE]).map((p) => p / lastS);
    const hw = (v.w - ml - mr) / 2;
    const hh = (v.h - mt - mb) / 2;
    const cx = v.x0 + ml + hw;
    const cy = v.y0 + mt + hh;
    const dx = route.x - cx;
    const dy = route.y - cy;
    const k = Math.min(Math.abs(hw / (dx || 1e-6)), Math.abs(hh / (dy || 1e-6)));
    routeArrow.position.set(cx + dx * k, cy + dy * k);
    /* 話す相手の顔に重なるときは、枠のふちに沿ってずらす（スマホの乗り場で、相手の髪に矢印が乗った。レビュー 2026-12-22） */
    const onSide = Math.abs(dx) * k > hw - 1;
    const r = ROUTE_CLEAR / lastS;
    for (const f of [me, ...folk]) {
      const gx = routeArrow.x - f.x;
      const gy = routeArrow.y - (f.y - ROUTE_FACE);
      const nx = r + 20;
      const ny = r + 26;
      if ((f !== me && !(f as (typeof folk)[number]).box.visible) || Math.abs(gx) >= nx || Math.abs(gy) >= ny) continue;
      if (onSide) routeArrow.y = clamp(routeArrow.y + (gy < 0 ? -ny : ny) - gy, cy - hh, cy + hh);
      else routeArrow.x = clamp(routeArrow.x + (gx < 0 ? -nx : nx) - gx, cx - hw, cx + hw);
    }
    routeArrow.rotation = Math.atan2(dy, dx);
    /* 透けさせると、木や屋台の上で向きが読めなくなる。目を引くのは大きさの脈で */
    routeArrow.scale.set(((1 + 0.07 * Math.sin(t * 4)) * MARK_K) / lastS);
    if (core) routeArrow.alpha = core.dimmed();
    routeArrow.visible = true;
  }
  await cut(2581);
  const ripple = markSprite(72, 72, 36, 36, (c) => {
    c.strokeStyle = "#fff";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 0, 32, 0, Math.PI * 2);
    c.stroke();
  });
  await cut(2583);
  ripple.visible = false;
  await cut(2585);
  under.addChild(ripple);
  await cut(2587);
  let rippleT = 1;

  /* ------------------------------------------------------------ 見た目の状態 */

  await cut(2592);
  let view: SceneView | null = null;
  await cut(2594);
  let viewReady = false;
  await cut(2596);
  let lookReady = false;
  const serverNow = () => Date.now() + (view?.skew ?? 0);

  /**
   * 渡れる橋を替える。建った予定地の橋は、**建つ動きが終わってから**開く（工事の最中・まだ見ていない工事は渡れない）。
   * 開いた橋が替わったら、道さがしの升を引き直す
   */
  await cut(2604);
  let openKey = "";
  function openBridges() {
    const open: Record<string, boolean> = {};
    for (const [id, pl] of plots) open[id] = !!pl.built && pl.anim === -1;
    geo.setOpen(open);
    const key = def.bridges
      .filter((b) => b.plot && open[b.plot])
      .map((b) => b.id)
      .join(",");
    if (key !== openKey) {
      openKey = key;
      gridDirty = true;
    }
  }
  /** 建った名所を出す（橋の予定地は、渡る人が橋板の上に描かれるように2枚に分ける） */
  /** 名所の絵の外形（単位）。左上と大きさ */
  function outline(pl: PlotV) {
    const b = plotSize(pl.site.id);
    const art = plotArt(pl.site.id, true, pl.site.h);
    const w = b ? b.w * art.k : pl.site.w;
    const h = b ? b.h * art.k : pl.site.h;
    return { x: pl.site.x - w * art.foot[0], y: pl.site.y - h * art.foot[1], w, h };
  }
  /**
   * 名所を、布と足場で**名所の外形いっぱいに**包む。足場の絵は四角に近いので、横に長い名所は、元の縦横に近い枚数を並べる。
   * 前は名所の半分の背の足場を淡い完成図に重ねていて、布を外す前から何が建つかが見え、引いた画では小さい足場の後ろに
   * 名所が浮いて見えた（レビュー 2026-12-23・記録 #425）
   */
  function dressPlot(pl: PlotV, t: Texture) {
    undress(pl);
    const o = outline(pl);
    const n = Math.max(1, Math.round(o.w / o.h / (t.width / t.height)));
    const each = (o.w * 1.04) / n;
    for (let i = 0; i < n; i++) {
      const s = new Sprite(new Texture({ source: t.source, frame: t.frame.clone(), dynamic: true }));
      s.anchor.set(0.5, 1);
      s.width = each * 1.06;
      s.height = o.h * 1.03;
      s.position.set(o.x + o.w / 2 + (i - (n - 1) / 2) * each, o.y + o.h);
      s.zIndex = pl.site.y + 0.01 + i * 0.001;
      things.addChild(s);
      pl.wrap.push(s);
    }
    /* 包んだら、途中の姿と足場は隠す（布の後ろに残ると、布の上から先に見える。記録 #425） */
    pl.s.visible = false;
    pl.kit.visible = false;
  }
  function undress(pl: PlotV) {
    for (const s of pl.wrap) {
      s.texture.destroy(false);
      s.destroy();
    }
    pl.wrap = [];
  }
  /** 絵の上 `cut`（0〜1）を切り落とす（足元は動かさない） */
  function dropTop(s: Sprite, full: Texture, cut: number) {
    const c = Math.min(full.frame.height - 1, Math.round(full.frame.height * cut));
    s.texture.frame.y = full.frame.y + c;
    s.texture.frame.height = full.frame.height - c;
    s.texture.updateUvs();
    /* 絵の大きさも測り直させる（切り口だけ替えると、残りの絵が元の高さに引き伸ばされる） */
    s.texture.update();
  }
  function showBuilt(pl: PlotV, art: Art, t: Texture) {
    undress(pl);
    pl.s.texture = t;
    fit(pl.s, art);
    pl.s.position.set(pl.site.x, pl.site.y);
    pl.s.zIndex = pl.site.y;
    pl.s.visible = true;
    pl.kit.visible = false;
    if (pl.site.bridge && !pl.front) pl.front = splitBridge(pl.s, art, pl.site.d, `plot:${pl.site.id}`);
  }

  /**
   * **V3 のかまどの輪を島から外す**（`stoves: null`。Ver.4 の島）。絵と吹き出しと煙を隠し（隠した絵は押しても当たらない）、
   * 通れない円を外して道さがしの升を引き直す。1回だけ
   */
  function dropStoves() {
    if (stovesGone) return;
    stovesGone = true;
    for (const st of stoves.values()) {
      st.s.visible = false;
      st.bubble.visible = false;
      st.smoke.visible = false;
      st.open = null;
      st.endsAt = null;
    }
    for (const ob of stoveObs) {
      const i = obstacles.indexOf(ob);
      if (i >= 0) obstacles.splice(i, 1);
    }
    gridDirty = true;
  }

  function applyView(v: SceneView) {
    view = v;
    const waits: Promise<unknown>[] = [];
    courtOpen = typeof v.court === "number" ? v.court : null;
    paintCourt();
    /* 布をかぶせて見せるのは、次に開く1口だけ。残りの閉じた口は、地面に塗った石の台座だけにする
       （布の袋が5つ並んで、ゲームの中心の場所が物置に見えていた。第3周・デザインの高。台座は ground.ts） */
    if (v.stoves === null) dropStoves();
    const vs = v.stoves ?? {};
    const nextShut = v.stoves === null ? null : (STOVES.find((u) => !vs[u.id]?.open)?.id ?? null);
    for (const [id, st] of v.stoves === null ? [] : stoves) {
      const s = vs[id];
      const open = !!s?.open;
      const shown = open || id === nextShut;
      st.s.visible = shown;
      st.endsAt = s?.endsAt ?? null;
      st.dish = s?.slug ?? null;
      if (st.open !== open) {
        /* 閉じていた口が開いた（はじめの1回ではない）: かぶせた布が舞い上がって消える（第3周・デザインの高） */
        if (st.open === false && open && !poster) clothFly(stoveAt[id].x, stoveAt[id].y);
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
    /* 島の畑: 区画の見せ方（島で共有）と、自分の区画の育ち。前に見たとき閉じていた区画が開いたら、雪が滑り落ちる */
    if (v.farm && beds.size) {
      const looks = bedLooks(v.farm.open);
      const sn = serverNow();
      for (const b of beds.values()) {
        const look = looks[b.id] ?? "ridge";
        if (b.look !== null && b.look !== "open" && look === "open" && !poster) snowSlide(b.x, b.y, farmDef?.bed.w ?? FARM_BED_W);
        b.look = look;
        b.job = look === "open" ? (v.farm.jobs[b.id] ?? null) : null;
        drawBed(b, sn);
      }
    }
    for (const [id, pl] of plots) {
      const b = !!v.built[id];
      const here = b || (v.placed?.[id] ?? true);
      /* Ver.4 の島の置かれていない予定地は、何も置かない（雪のまま）。置き物の当たりも、区画の足元の歩けない矩形も外す */
      const bare = !here && bareYet;
      const wasPlan = pl.stage === "plan";
      pl.veil = here && !b && !!v.veiled?.[id];
      /* 空き区画の飾りは、何も置いていない予定地のあいだだけ */
      for (const o of lotDecor.get(id) ?? []) o.visible = bare;
      for (const o of lotObs.get(id) ?? []) {
        if (o.ob.r === (bare ? o.r : 0)) continue;
        o.ob.r = bare ? o.r : 0;
        gridDirty = true;
      }
      if (pl.ob && pl.ob.r !== (here ? pl.obR : 0)) {
        pl.ob.r = here ? pl.obR : 0;
        gridDirty = true;
      }
      if (pl.kitOb && pl.kitOb.r !== (here || bare ? 0 : 26)) {
        pl.kitOb.r = here || bare ? 0 : 26;
        gridDirty = true;
      }
      if (freeFoot(id, bare)) gridDirty = true;
      if (bare) {
        /* 描かない（決めるボタンの的にもしない。`nearestSpot` は姿の無い予定地を数えない） */
        pl.stage = null;
        pl.built = null;
        pl.s.visible = false;
        pl.hit.visible = false;
        pl.kit.visible = false;
        if (pl.yard) pl.yard.visible = false;
        if (pl.lot) pl.lot.visible = false;
        if (pl.sign) pl.sign.want = false;
        continue;
      }
      if (!here) {
        /*
         * まだ島に置かれていない（工事まえ）。建つ物の姿は出さず、区画に建設前の置き物（縄と杭の区画・布をかけた足場）を置き、
         * 押せば何が建つ予定か・どうすれば建つかの板が開く（G-154。前は雪原のまま押せず、足元だけ見えない壁だった。記録 #372）
         */
        pl.stage = "yet";
        pl.built = null;
        pl.s.visible = false;
        /* 押せるのは描いた物（区画と置き物）だけ。建つ物の背の高さの押せる面は、まだ何も無い空を押せる面にするので隠す */
        pl.hit.visible = false;
        if (pl.yard) pl.yard.visible = false;
        if (pl.sign) pl.sign.want = false;
        if (pl.lot) pl.lot.visible = true;
        /* 引き用の小さい写しが入っていたら（途中から置き直した名所）、近景の細かさに替える */
        if (pl.kit.texture !== (tex.get(pl.kitArt.src) ?? null)) {
          const kit = pl.kit;
          waits.push(
            needArt(pl.kitArt).then((t) => {
              if (!t || pl.stage !== "yet") return;
              kit.texture = t;
              fit(kit, pl.kitArt, pl.kitFlip);
              kit.visible = true;
            }),
          );
        } else pl.kit.visible = true;
        continue;
      }
      pl.stage = b ? "built" : "plan";
      /* 布・建った姿に替わるときの足場は、替わりの絵が届くまで残す（`dressPlot`・`showBuilt`・`stepBuild` が隠す） */
      if (pl.onWater || !wasPlan || (!b && !pl.veil)) pl.kit.visible = false;
      /* 布をかぶった名所: 建つ姿は出さず、布で包む。外す見せ場（`stepShow`）が布を落とし切るまで包んだまま */
      if (pl.veil) {
        pl.built = b;
        pl.anim = -1;
        /* 途中の姿を見せていたら、布の絵が届くまではそのまま（足場の絵は小さい写しでしか持たないので、布はすぐには巻けない） */
        if (!wasPlan) pl.s.visible = false;
        pl.hit.visible = true;
        if (pl.lot) pl.lot.visible = false;
        if (pl.yard) pl.yard.visible = true;
        if (pl.sign) pl.sign.want = false;
        waits.push(
          needArt(pl.kitArt).then((t) => {
            if (t && pl.veil && !pl.wrap.length) dressPlot(pl, t);
          }),
        );
        continue;
      }
      if (!b) undress(pl);
      /* 建てている途中の淡い姿は、隣の家と木より奥に敷く（手前にあると、家の壁に灰色の膜がかかって見えた。レビュー 2026-12-22）。
         建ったら `showBuilt` が元の並びに戻す */
      pl.s.zIndex = pl.site.y - (b ? 0 : PLAN_BACK);
      if (!b && !pl.onWater) {
        /* 途中の名所の足場は、引きでだけ見せる（`planFar`） */
        const kit = pl.kit;
        const art = farArt(pl.kitArt);
        waits.push(
          needArt(art).then((t) => {
            if (!t || pl.stage !== "plan") return;
            kit.texture = t;
            fit(kit, art, pl.kitFlip);
          }),
        );
      }
      if (pl.lot) pl.lot.visible = false;
      pl.hit.visible = true;
      if (pl.yard) pl.yard.visible = !b;
      if (pl.built === b) continue;
      pl.built = b;
      if (pl.sign) pl.sign.want = !b;
      if (!b) {
        /* 建つ前の姿（名所ごと。切り石・足場・縄の渡し板）。いまの杭と縄の格子はやめた（interaction.md 6.4） */
        const real = plotArt(id, false, pl.site.h);
        pl.anim = -1;
        pl.fine = false;
        if (!poster) warmPlan(real);
        /* 近景の細かさの絵は、近づいたら入れる（`stepPlanArt`）。陸の名所は、引きでは足場を見せるので、ここでは読まない */
        if (!poster && !pl.onWater) {
          pl.s.texture = Texture.EMPTY;
          continue;
        }
        const art = farArt(real);
        waits.push(
          needArt(art).then((t) => {
            if (!t || pl.built !== false || pl.fine) return;
            pl.s.texture = t;
            fit(pl.s, art);
            pl.s.visible = !planFar(pl) && !pl.veil;
          }),
        );
        continue;
      }
      const art = plotArt(id, true, pl.site.h);
      /* 初めて見る人には、工事のあとに出す（見えたときに始める。`stepBuild`）。それまでは建つ前の姿のまま */
      const fresh = !poster && (show?.id === id || (!seenBuilt.has(id) && (viewReady || !opts.v4?.shown?.includes(id))));
      if (fresh) {
        pl.anim = 0;
        const before = plotArt(id, false, pl.site.h);
        /* 布で包んでいた名所は、包みがそのまま「まえ」の姿（淡い完成図は見せない） */
        if (!pl.wrap.length) void needArt(before).then((t) => {
          if (t && pl.anim === 0) {
            pl.fine = true;
            pl.s.texture = t;
            fit(pl.s, before);
          }
        });
      }
      waits.push(
        needArt(art).then((t) => {
          if (!t || pl.built !== true) return;
          if (!fresh) {
            pl.anim = -1;
            showBuilt(pl, art, t);
            openBridges();
          }
        }),
      );
    }
    openBridges();
    stepAside();
    const w = v.wear;
    /* 料理は slug、料理のほかの品は絵の道（`/` で始まるので slug と重ならない）で、持ち替えを見分ける */
    const want = w?.dish ? { key: w.dish, src: heldSrc(w.dish), photo: false } : w?.item ? { key: w.item.src, src: w.item.src, photo: w.item.photo } : null;
    if ((want?.key ?? null) !== heldSlug) {
      heldSlug = want?.key ?? null;
      held.visible = false;
      if (want) {
        const slug = want.key;
        void (want.photo ? needPhoto(want.src) : need(want.src, 0.5)).then((t) => {
          if (t && heldSlug === slug) {
            held.texture = t;
            layoutHeld();
            held.visible = true;
          }
        });
      }
    }
    layoutHeld();
    setPet(w?.pet ?? null);
    if (!viewReady) void Promise.all(waits).then(() => (viewReady = true));
  }

  /** 持たせた品の、返していないときの左端と横の倍率（あやとの姿が右を向くと、絵ごと返す） */
  await cut(2763);
  let heldAt = { x: 0, sx: 1, r: 0 };
  await cut(2765);
  let heldFlip = false;
  /**
   * 持たせた料理を、姿の絵の枠に対する割合で置く（`lib/held.ts`。島・図鑑・アラートと同じ決まり）。
   * 枠の左上が (0, 0)。料理は正方形の中に縦横比のまま収める
   */
  function layoutHeld() {
    if (!view || held.texture === Texture.EMPTY) return;
    /* あやとの姿は、着せ替えの画面の見本（`AYATO_SRC`）と同じ枠に置く。背は島の姿の背、足元が枠の下の真ん中 */
    const box = figure ?? (isAyato ? { w: AVATAR_H * AYATO_ASPECT, h: AVATAR_H, foot: [0.5, 1] as const } : null);
    if (!box) return;
    const wear = view.wear;
    if (!wear || !holding(wear)) return;
    const sq = heldRect({ dish: wear.dish ?? "", x: wear.x, y: wear.y, s: wear.s }, box.w, box.h);
    const r = containIn(sq, held.texture.width / held.texture.height);
    const ox = -box.foot[0] * box.w;
    const oy = -box.foot[1] * box.h;
    seatHeld(held, { ...r, x: ox + r.x, y: oy + r.y }, wear);
    heldAt = { x: held.position.x, sx: held.scale.x, r: held.rotation };
    heldFlip = false;
  }
  /** 後ろを向いているあいだは、持ち物を体の奥に描く（手前のままだと、背中に料理が貼り付いて見えた。レビュー 2026-12-23） */
  let heldIn = false;
  function tuckHeld(back: boolean) {
    if (back === heldIn) return;
    heldIn = back;
    body.setChildIndex(held, back ? 0 : body.children.length - 1);
    xbody.setChildIndex(xheld, back ? 0 : xbody.children.length - 1);
  }
  /** あやとの姿の横の段は左向きの絵なので、右へ歩くときは持ち物も一緒に返す（手から離れて見えないように） */
  function flipHeld(flip: boolean) {
    if (flip === heldFlip) return;
    heldFlip = flip;
    held.position.x = flip ? -heldAt.x : heldAt.x;
    held.scale.x = flip ? -heldAt.sx : heldAt.sx;
    held.rotation = flip ? -heldAt.r : heldAt.r;
  }

  /* ------------------------------------------------------------ カメラ（interaction.md 1.3〜1.5・4.7） */

  await cut(2798);
  let mode: Mode = "far";
  /** 島の枠が解いて渡した引きの解。まだ無いあいだは、ここで同じ関数を解いて使う */
  await cut(2801);
  let far: FarOut | null = null;
  await cut(2803);
  let farAuto: { W: number; H: number; out: FarOut } | null = null;
  await cut(2805);
  let farInput: ReturnType<typeof farIn> | null = null;
  function farOut(): FarOut {
    if (far) return far;
    const W = vw();
    const H = vh();
    if (!farAuto || farAuto.W !== W || farAuto.H !== H) {
      farInput ??= farIn(def);
      farAuto = { W, H, out: farLayout(farInput, W, H) };
    }
    return farAuto.out;
  }
  /** 近景のカメラ（主人公を追う点）と、足元の縦の割合（持ち上げ・会話で動く） */
  await cut(2818);
  const cam = { x: me.x, y: me.y };
  await cut(2820);
  let foot: number = FOOT;
  /** 確かめる道具の `peek` の倍率（次の `setMode` まで） */
  await cut(2823);
  let peekS: number | null = null;
  /** 切り替えの途中（見えている矩形を from から行き先の段へ補間する） */
  await cut(2826);
  let tr: { from: View; target: Mode; t0: number; T: number } | null = null;
  /** 近景の大・小の切り替えの途中（見えている矩形を from からいまの近景へ補間する） */
  await cut(2829);
  let zt: { from: View; t0: number; T: number } | null = null;
  /** 最後に描いた矩形と倍率 */
  await cut(2832);
  let lastView: View = { x0: 0, y0: 0, w: 1, h: 1 };
  await cut(2834);
  let lastS = 1;
  /** 動きを減らす設定（途中で替わっても効くように、生きたまま見る。interaction.md 1.9） */
  await cut(2837);
  const reduced = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  function farView(): View {
    const f = farOut();
    const W = vw();
    const H = vh();
    return { x0: f.cx - W / 2 / f.s, y0: f.cy - H / 2 / f.s, w: W / f.s, h: H / f.s };
  }
  /** 近景のカメラを世界の端で止める（全景は止めない） */
  function clampCam(s: number) {
    const w = vw() / s;
    const h = vh() / s;
    const top = h * foot;
    const bottom = h - top;
    cam.x = w >= WORLD.w ? WORLD.w / 2 : clamp(cam.x, w / 2, WORLD.w - w / 2);
    cam.y = h >= WORLD.h ? WORLD.h / 2 : clamp(cam.y, top, WORLD.h - bottom);
  }
  function nearView(): View {
    const s = peekS ?? sN();
    clampCam(s);
    const W = vw();
    const H = vh();
    return { x0: cam.x - W / 2 / s, y0: cam.y - (H * foot) / s, w: W / s, h: H / s };
  }
  function viewNow(now: number): View {
    if (poster) return { x0: poster.x0, y0: poster.y0, w: poster.w, h: poster.h };
    if (peekS !== null) return nearView();
    if (tr) {
      const p = tr.T > 0 ? clamp((now - tr.t0) / tr.T, 0, 1) : 1;
      return lerpView(tr.from, tr.target === "far" ? farView() : nearView(), ease(p));
    }
    if (zt && mode === "near") {
      const p = zt.T > 0 ? clamp((now - zt.t0) / zt.T, 0, 1) : 1;
      if (p < 1) return lerpView(zt.from, nearView(), ease(p));
      zt = null;
    }
    if (show && mode === "near") return lerpView(nearView(), showView(show.pl.site), ease(show.k));
    if (core && mode === "near") return core.view(nearView(), now);
    return mode === "far" ? farView() : nearView();
  }
  /** 布を外す見せ場の途中（`unveil`）。`k` はカメラの寄り（0 はいつもの近景・1 は名所の全体）、`d` は布が落ち始めてからの秒 */
  let show: { id: string; pl: PlotV; k: number; t: number; d: number; peek: Sprite | null; front: { s: Sprite; a: number }[]; done: () => void } | null = null;
  /** 名所の全体が入る近景（いつもの近景より大きくはしない。世界の端で止める） */
  function showView(p: PlotSite): View {
    const W = vw();
    const H = vh();
    const s = Math.min(sN(), (H * 0.56) / p.h, (W * 0.9) / p.w);
    const w = W / s;
    const h = H / s;
    return {
      x0: w >= WORLD.w ? (WORLD.w - w) / 2 : clamp(p.x - w / 2, 0, WORLD.w - w),
      y0: h >= WORLD.h ? (WORLD.h - h) / 2 : clamp(p.y - p.h / 2 - h * 0.52, 0, WORLD.h - h),
      w,
      h,
    };
  }
  /**
   * 近景の段を替える（G-131 の2段・G-144）。小は見わたし（歩かずカメラだけ動く）。ちかくへ戻すとカメラはあやとへ戻る。
   * 近景にいれば、いまの矩形から `TRANSITION_MS` でなめらかに寄せ・引く（動きを減らす設定では一度に）
   */
  function setZoom(z: NearZoom, opt?: { instant?: boolean }) {
    const k = z === "small" ? NEAR_SMALL_K : 1;
    if (poster || k === nearK) return;
    const from = lastView;
    nearK = k;
    looking = z === "small";
    core?.cut();
    /* 見わたしに入ったら、歩いている途中・押した先・案内の歩きを捨てる（あやとはその場に立つ） */
    stopInput();
    if (!looking) {
      cam.x = me.x;
      cam.y = me.y;
    }
    zt = mode === "near" && !tr && !opt?.instant && !reduced?.matches ? { from, t0: performance.now(), T: TRANSITION_MS } : null;
    foot = footGoal();
  }
  /**
   * 見わたしのカメラを動かす（単位）。カメラのまん中は島の外形（砂浜のふち）の内に止める:
   * 外へ出たら、島の中心から見た同じ向きの、ふちの上まで戻す
   */
  function panCam(dx: number, dy: number) {
    let x = cam.x + dx;
    let y = cam.y + dy;
    if (!onLand(x, y)) {
      const cx = def.shore.cx;
      const cy = def.shore.cy;
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 14; i++) {
        const m = (lo + hi) / 2;
        if (onLand(cx + (x - cx) * m, cy + (y - cy) * m)) lo = m;
        else hi = m;
      }
      x = cx + (x - cx) * lo;
      y = cy + (y - cy) * lo;
    }
    cam.x = x;
    cam.y = y;
  }
  const toWorld = (sx: number, sy: number) => ({ x: lastView.x0 + sx / lastS, y: lastView.y0 + sy / lastS });

  /** 遊び場の鍵 → その物の足元と背（持ち上げ・向き） */
  function placeOf(id: string): { x: number; y: number; h: number } | null {
    if (id.startsWith("town:")) {
      const h = def.town[id.slice(5) as SpotId];
      return h ? { x: h.x, y: h.y, h: h.h } : null;
    }
    if (id === "recipe") return { x: def.recipe.x, y: def.recipe.y, h: def.recipe.h };
    if (id === "wardrobe") return wardrobe ? { x: wardrobe.x, y: wardrobe.y, h: wardrobe.h } : null;
    if (id === "petshop") return def.petShop ? { x: def.petShop.x, y: def.petShop.y, h: def.petShop.h } : null;
    if (id === STORE_AT) return def.store ? { x: def.store.x, y: def.store.y, h: def.store.h } : null;
    if (id.startsWith("plot:")) {
      const p = geo.sites.find((q) => q.id === id.slice(5));
      return p ? { x: p.x, y: p.y, h: p.h } : null;
    }
    if (id === "kitchen") return { x: def.kitchen.x, y: def.kitchen.y, h: 0 };
    if (id === "market") return { x: M.x, y: M.y, h: 0 };
    if (id === "errand") return { x: E.x, y: E.y, h: 0 };
    if (id === "farm") return farmDef ? { x: (farmDef.box[0] + farmDef.box[2]) / 2, y: farmDef.box[3], h: 0 } : null;
    if (id === "square") return cp ? { x: cp.x, y: cp.y, h: cp.h } : { x: SQUARE.x, y: SQUARE.y, h: 0 };
    return null;
  }
  /**
   * 足元の行き先（interaction.md 1.5・4.7）。**どこでも `FOOT` で動かさない。** 歩くあいだ主人公は画面の決まった所に居て、
   * 動くのは世界のほう（island-design 3章「歩く島の4原則」の1）。昔は家の前で屋根を入れるために 0.80 まで下げていて、
   * 戸口に来るたび主人公が 150px ほど沈んだ。屋根が切れるのは、`FOOT` を選び直して受ける。
   * 例外は会話中だけ（板が下3割を覆うので 0.50）
   */
  function footGoal(): number {
    /* 横向きのスマホは、会話の板が画面の下半分を占める。2人とも板の上に出る高さへ上げる */
    return talkF ? (vh() < LOW_H ? FOOT_TALK_LOW : FOOT_TALK) : FOOT;
  }
  /** 横向きのスマホとみなす枠の縦（px）と、そのときの会話中の足元の割合 */
  const LOW_H = 520;
  const FOOT_TALK_LOW = 0.36;

  /** 近景に降りた（1回目は降り立つ点、2回目からは最後に居た所） */
  await cut(2954);
  let landed = false;
  /** 作り直し・続きからの立つ所。物の上（置き物が増えた・台所のかまどの脇）なら、いちばん近い歩ける升。無ければ降り立つ点 */
  function startAt(): { x: number; y: number } | null {
    const p = poster ? null : opts.start;
    if (!p) return null;
    /* その場の作り直しは、いま立っている所そのもの。続きからは、物の縁に押し出されて立っていることがあり（`resolve`）、控えは
       丸めた数なので、縁の 4 は許す */
    if (p.near || clearOf(p.x, p.y, -4)) return { x: p.x, y: p.y };
    freshGrid();
    const [i, j] = cellOf(p.x, p.y);
    const c = nearestFree(i, j);
    return c === null ? null : { x: ((c % GW) + 0.5) * CELL, y: (Math.floor(c / GW) + 0.5) * CELL };
  }
  /**
   * 立っている所が、いま置かれた物（予定地の区画・足場・建った名所）の中になったら、いちばん近い歩ける所へ出す。
   * 予定地は島で1つの答えなので、歩いているあいだにも足元に建つ。前は中に取り残されて、どの向きへも歩けなかった
   */
  function stepAside() {
    if (poster || !landed || clearOf(me.x, me.y, -4)) return;
    freshGrid();
    const [i, j] = cellOf(me.x, me.y);
    const c = nearestFree(i, j);
    const to = c === null ? spawnPoint() : { x: ((c % GW) + 0.5) * CELL, y: (Math.floor(c / GW) + 0.5) * CELL };
    me.x = to.x;
    me.y = to.y;
    me.target = null;
    me.path = [];
    me.arrive = null;
    releaseApproach();
    /* 行き方の道は、出た所から引き直す */
    if (route) route.fx = NaN;
    if (autoRoute) {
      autoRoute = false;
      emitRoute();
    }
  }
  function face(dx: number, dy: number) {
    if (Math.abs(dx) > Math.abs(dy) * 1.3) {
      me.dir = "side";
      me.left = dx < 0;
    } else me.dir = dy > 0 ? "front" : "back";
  }
  /**
   * 降り立つ点。ページごとに小さくずらす（同時に入った人が同じ点に重なっていた。第3周・リアルタイムの中）。
   * ずらした先が歩けない・物に当たるときは、降り立つ点そのもの
   */
  await cut(2969);
  let spawnAt: { x: number; y: number } | null = null;
  function spawnPoint(): { x: number; y: number } {
    if (spawnAt) return spawnAt;
    const a = Math.random() * Math.PI * 2;
    const r = 14 + Math.random() * 26;
    const x = def.spawn.x + Math.cos(a) * r;
    const y = def.spawn.y + Math.sin(a) * r * 0.5;
    spawnAt = !poster && clearOf(x, y, 4) ? { x, y } : { x: def.spawn.x, y: def.spawn.y };
    return spawnAt;
  }
  /** その遊び場の立つ所へ移して（歩かせない）、場所の方を向く（interaction.md 1.2） */
  function landAt(at: string) {
    if (at === "square") {
      const p0 = spawnPoint();
      me.x = p0.x;
      me.y = p0.y;
      me.dir = "back";
      return;
    }
    const p = spotOf(at);
    if (!p) return;
    me.x = p.x;
    me.y = p.y;
    const o = placeOf(at);
    if (o) face(o.x - me.x, o.y - me.y);
  }
  /**
   * 歩く入力を捨てる。**ジョイスティックに載ったままの指は捨てない**（板が閉じた・会話が終わったら、置き直さなくても歩き出す。
   * 止めているあいだ歩かないことは `canWalk` が守る）。島から引くとき（`setMode`）だけは、指も離したことにする
   */
  function stopInput() {
    keys.clear();
    if (stick.id < 0) stickOff();
    me.target = null;
    me.path = [];
    me.arrive = null;
    releaseApproach();
  }
  function setMode(m: Mode, opt?: { at?: string; instant?: boolean }) {
    if (poster || m === mode) return;
    endShow();
    core?.cut();
    const now = performance.now();
    const from = lastView;
    mode = m;
    peekS = null;
    stopInput();
    if (m === "far") stickOff();
    if (m === "near") {
      if (opt?.at) landAt(opt.at);
      else if (!landed) {
        const again = startAt();
        const p0 = again ?? spawnPoint();
        me.x = p0.x;
        me.y = p0.y;
        me.dir = again ? "front" : "back";
      }
      landed = true;
      /* 行き先の近景を先に決めておく（降りた所の焦点と持ち上げまで。降りてから足元が動かない） */
      avatar.position.set(me.x, me.y);
      avatar.zIndex = me.y + 0.5;
      shadow.position.set(me.x, me.y);
      cam.x = me.x;
      cam.y = me.y;
      foot = footGoal();
    } else {
      talkEnd();
      setFocus(null, null);
    }
    tr = { from, target: m, t0: now, T: opt?.instant || reduced?.matches ? 0 : TRANSITION_MS };
    ev.onMode(m, "start");
  }

  /** 島をながめるボタンの点へ、動いたときだけ 4Hz まで知らせる */
  await cut(3036);
  let moveAt = 0;
  await cut(3038);
  let movedX = NaN;
  await cut(3040);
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

  await cut(3053);
  const stick = { x: 0, y: 0, active: false, id: -1 };
  await cut(3055);
  const pointers = new Map<number, { x: number; y: number; t: number; x0: number; y0: number }>();
  await cut(3057);
  let paused = false;
  await cut(3059);
  const keys = new Set<string>();
  /** いま話している住人 */
  await cut(3062);
  let talkF: FolkV | null = null;
  /** 話しに近づいている住人 */
  await cut(3065);
  let approaching: FolkV | null = null;

  /** 歩く入力（ジョイスティック・キー）を受けるか: 近景で、板・切り替え・会話の外 */
  const canWalk = () => mode === "near" && !tr && !paused && !talkF && !show && !core?.still();

  function stickOff() {
    stick.active = false;
    stick.id = -1;
    stick.x = stick.y = 0;
    stickEls.knob.style.transform = "";
    stickEls.base.classList.remove("is-on");
  }
  function releaseApproach() {
    if (approaching) approaching.hold = false;
    approaching = null;
  }

  /** 押した点のいちばん手前の物（足元の線が下のもの）。住人も入れるかは近景だけ */
  /** 最後に当たった物（畑のどの区画を押したかを見る） */
  await cut(3090);
  let hitObj: Container | null = null;
  function topHit(sx: number, sy: number, withFolk: boolean): string | null {
    let hit: string | null = null;
    let best = -Infinity;
    hitObj = null;
    const test = (spot: string, s: Container) => {
      if (!s.visible || !s.parent) return;
      const b = s.getBounds();
      const padX = b.width * 0.08;
      if (sx >= b.x + padX && sx <= b.x + b.width - padX && sy >= b.y && sy <= b.y + b.height && s.zIndex > best) {
        best = s.zIndex;
        hit = spot;
        hitObj = s;
      }
    };
    for (const h of hitSprites) test(h.spot, h.s);
    if (withFolk) for (const f of folk) test(`folk:${f.icon}`, f.box);
    return hit;
  }

  function tapAt(sx: number, sy: number) {
    if (poster || paused || tr) return;
    /* 見わたしのあいだは、押しても歩かない・話しかけない（G-144） */
    if (looking) return;
    /* 近景で島を押しても、歩かない・話しかけない（G-149）。歩くのはジョイスティックと矢印、話す・入るは決めるボタンだけ。
       押して歩く口があると、ジョイスティックを離した指や置き直した指が「押した」に取られ、行き先が勝手に替わっていた（あやと 2026-12-09） */
    if (mode === "near") return;
    /* 引きで押しても降りない・歩かない（遊びの場所へ降りるワープを置かない。G-128・G-129）。押した建物・区画・遊びの場所は
       受け手へ渡し、板（区画）かお知らせ（施設の名前）を出してもらう（G-155。前は街の入口のほかは何も起きなかった。記録 #372） */
    if (peekS === null && mode === "far") {
      const hit = topHit(sx, sy, false);
      if (hit) ev.onFarTap?.(hit);
      return;
    }
    /* 会話中に島を押したら、閉じるのは会話の板の持ち主（描き手は歩かない） */
    if (talkF) return;
    /* 建物を押したら、その入口の前まで歩き、着いたら知らせる（街の入口なら、その面へ）。住人なら話しに行く */
    const hit = topHit(sx, sy, true);
    releaseApproach();
    if (hit?.startsWith("folk:")) {
      const f = folk.find((v) => `folk:${v.icon}` === hit);
      if (f) {
        const d = Math.hypot(me.x - f.x, me.y - f.y) || 1;
        f.hold = true;
        approaching = f;
        /* NPC は横へ（真南に止まって相手を隠さない）。住人は主人公の側の手前へ */
        const b = f.keeper ? besideKeeper(f.x, f.y, me.x, me.y) : null;
        if (b) goTo(b.x, b.y);
        else goTo(f.x + ((me.x - f.x) / d) * TALK_GAP, f.y + ((me.y - f.y) / d) * TALK_GAP);
        me.arrive = hit;
      }
    } else if (hit) {
      /* 畑は押した区画を覚えておく（決めるボタンはその区画に効く。柵・門・かかしは区画なし） */
      if (hit === "farm") ev.onFarmBed?.(hitObj ? (bedOfHit.get(hitObj) ?? null) : null);
      walkTo(hit, true);
    } else {
      const p = toWorld(sx, sy);
      goTo(p.x, p.y);
      me.arrive = null;
    }
    const p = toWorld(sx, sy);
    ripple.position.set(p.x, p.y);
    rippleT = 0;
  }

  /* 島の面: 押した（指が動かずに離れた）だけを受ける。払えばページが動く */
  function down(e: PointerEvent) {
    if (e.button > 0) return;
    /* 島の中の遊びが指を受けているあいだ（名所を狙う輪など）は、そちらへ */
    if (core?.press("down", e, surface.getBoundingClientRect())) {
      surface.setPointerCapture?.(e.pointerId);
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), x0: e.clientX, y0: e.clientY });
    /* 見わたしのドラッグは、島の面の外（決めるボタン・枠の外）で離しても終わりが分かるように、指とマウスを取る */
    if (looking && mode === "near") surface.setPointerCapture?.(e.pointerId);
    /* 近景で島を押したら、キーボードは島が受ける（矢印で歩ける）。全景の島は焦点を持たない（interaction.md 1.8） */
    if (mode === "near" && document.activeElement !== keyEl) keyEl.focus({ preventScroll: true });
  }
  function move(e: PointerEvent) {
    if (core?.press("move", e, surface.getBoundingClientRect())) return;
    const p = pointers.get(e.pointerId);
    if (!p) return;
    /* 押していないマウスが来た（枠の外で離した）。ドラッグは終わっている */
    if (e.pointerType === "mouse" && e.buttons === 0) {
      pointers.delete(e.pointerId);
      return;
    }
    /* 見わたしのあいだは、1本指のドラッグでカメラを動かす（地図・街づくりの遊びの標準。指の下の地面が指について動く） */
    if (looking && mode === "near" && !tr && pointers.size === 1) {
      const s = sN();
      panCam(-(e.clientX - p.x) / s, -(e.clientY - p.y) / s);
    }
    p.x = e.clientX;
    p.y = e.clientY;
  }
  function up(e: PointerEvent) {
    if (core?.press(e.type === "pointerup" ? "up" : "cancel", e, surface.getBoundingClientRect())) return;
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!p || e.type !== "pointerup") return;
    const quick = performance.now() - p.t < TAP_MS && Math.hypot(p.x - p.x0, p.y - p.y0) < TAP_SLOP;
    if (!quick) return;
    const r = surface.getBoundingClientRect();
    tapAt(p.x - r.left, p.y - r.top);
  }

  /*
   * ジョイスティック: 台を押しているあいだだけ指を取る（台は `touch-action: none`）。**歩けないあいだ（会話・板・段の切り替え）に
   * 載せた指も取る**: 歩けるようになった時にそのまま歩き出す（前は捨てていて、会話を閉じた指・板が閉じる途中に載せた指は、
   * 置いたままでは何も起きず、離して置き直すまで歩けなかった）。歩くかどうかは毎コマ `canWalk` が見る
   */
  function stickDown(e: PointerEvent) {
    if (e.button > 0 || mode !== "near") return;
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
      releaseApproach();
    }
  }
  function stickUp(e: PointerEvent) {
    if (e.pointerId === stick.id) stickOff();
  }

  await cut(3213);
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
  /**
   * 島の枠が、**いま本当の画面に**入っているか（`components/isle/walkKeys.ts` と同じ物差し）。
   * 描くのを止める見張り（下の IntersectionObserver）は描き始めを早めるために 60px 手前から「見えている」と
   * 言うので、キーには使わない（使うと、島をページ送りで外へ出しても 60px 以内なら矢印とスペースを取る）
   */
  function hostOnScreen() {
    const r = host.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  }
  /**
   * そのキーを、板（メニュー・施設・会話）に任せるか。押した先が板の中なら任せる。ただし、開いていても歩ける物語の板
   * （`data-walk`）では、矢印は島が取る
   */
  function boardKey(e: KeyboardEvent, arrow: boolean): boolean {
    if (document.querySelector('[aria-modal="true"]')) return true;
    const t = e.target instanceof Element ? e.target : null;
    const box = t?.closest('[role="dialog"]');
    return !!box && !(arrow && box.hasAttribute("data-walk"));
  }
  /**
   * キーは窓で受ける。前は島の枠（`keyEl`）だけで受けていて、焦点が枠から外れる（板を閉じた・見わたすを押した・ボタンが
   * 消えた）と、島をもう一度押すまで矢印も決めるキーも効かなかった
   */
  function keydown(e: KeyboardEvent) {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || editable(e.target)) return;
    /* 全景はキーを取らない（矢印でページが動く。interaction.md 1.8） */
    if (mode !== "near") {
      keys.clear();
      return;
    }
    /* **島を画面の外へ送ったら、キーはページに返す**（G-80）。ホイールで送っても焦点は島に残るので、
       押されたその時の枠を本当の画面と比べる。押しっぱなしの向きも捨てる（画面の外で歩き続けない） */
    if (!hostOnScreen()) {
      keys.clear();
      return;
    }
    const k = KEYMAP[e.code];
    if (boardKey(e, !!k)) return;
    if (k) {
      e.preventDefault();
      if (!canWalk()) return;
      keys.add(k);
      me.target = null;
      me.path = [];
      me.arrive = null;
      releaseApproach();
      return;
    }
    if (e.code === "Enter" || e.code === "Space") {
      /* 決めるボタン（いま出ている札・話す）を押す。押せるものにフォーカスがあるときはそちらに任せる */
      const t = e.target as HTMLElement | null;
      if (t && t !== keyEl && t.closest("button, a, summary, [role=button]")) return;
      e.preventDefault();
      /* 押しっぱなしの繰り返しは数えない（1回押したら1回）。押すものがあるかは受け手が決める: 前はここで、向いている遊び場か
         住人が居るときだけ渡していて、物語の相手と話す・思い出を見るなど、受け手だけが知る決めるボタンがキーで押せなかった */
      if (core?.still()) return;
      if (!e.repeat && !paused && !tr && !talkF && !looking && !show) ev.onAction();
    }
  }
  function keyup(e: KeyboardEvent) {
    const k = KEYMAP[e.code];
    if (k) keys.delete(k);
  }
  const blur = () => keys.clear();
  const noMenu = (e: Event) => e.preventDefault();
  /** 島の面とジョイスティックの台の touch を、ブラウザの身ぶりに渡さない（記録 #362） */
  const noTouch = (e: TouchEvent) => {
    if (e.cancelable) e.preventDefault();
  };
  await cut(3275);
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
    /* 台が隠れた・指が取り上げられたときは、台に離したことが届かない。窓でも聞く */
    window.addEventListener("pointerup", stickUp);
    window.addEventListener("pointercancel", stickUp);
    stickEls.base.addEventListener("contextmenu", noMenu);
    /* 島の面とジョイスティックの台で始まった指は、ブラウザの身ぶり（端からのスワイプで戻る・引っ張り）に渡さない
       （オーナー 2026-12-09「サファリなどのモバイルブラウザでジョイスティックとスワイプバックが競合する」。記録 #362）。
       `touch-action: none` だけでは iOS の戻るの身ぶりは止まらない。指の動きは pointer の側で読むので、touch は捨ててよい。
       板（メニュー・趣味の板）の中の送りは止めないよう、枠全体ではなくこの2つにだけ付ける */
    for (const el of [surface, stickEls.base]) {
      el.addEventListener("touchstart", noTouch, { passive: false });
      el.addEventListener("touchmove", noTouch, { passive: false });
    }
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
  }

  /* ------------------------------------------------------------ 歩く */

  function walkTo(id: string, arrive = false) {
    /* 見わたしのあいだは歩かない（G-144） */
    if (looking) return;
    const s = spotOf(id);
    if (!s) return;
    releaseApproach();
    /* NPC の立ち位置へは、相手の横で止まる（真南に止まって相手を隠さない） */
    const b = besideKeeper(s.x, s.y, me.x, me.y);
    goTo(b ? b.x : s.x, b ? b.y : s.y);
    me.arrive = arrive ? id : null;
  }

  /* 道さがし。島を `CELL` 単位の升に切り、歩ける升だけをつないで最短を探す（A*）。
     まっすぐ行けるところは升を飛ばす（見通しの効く点まで一直線）。
     押したところ・案内の行き先が木や建物の向こうでも、回りこんで着く。
     升は石の橋が開いたときに引き直す（`openBridges`） */
  const grid = await makeGrid(geo, WORLD, CELL, def.sand * 0.45, cut);
  const { GW, GH, free } = grid;
  /*
   * 歩ける升の決まり（建物の足元のまわりの余白・川と橋と崖のふちの余白）は `grid.ts`。理由は `site/selftest/walk_grid_selftest.mjs`
   * の頭。**引き直すのは、道を探すとき**: 予定地・橋・かまどの当たりは続けて替わるので、替わるたびに引き直さず印だけ付ける
   */
  let gridDirty = true;
  function freshGrid() {
    if (!gridDirty) return;
    gridDirty = false;
    grid.build(obstacles);
  }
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
  /** 見通しの両端の1升で、歩けるかを見る刻み */
  const SEE_FINE = 2;
  /** a から b が升の上で見通せるか。両端の1升ぶんは見ない（入口の前は建物に近い） */
  const sees = (ax: number, ay: number, bx: number, by: number) => {
    freshGrid();
    const d = Math.hypot(bx - ax, by - ay);
    /* 両端の1升は、`SEE_FINE` 刻みで歩けるかを見る。8 刻みでは、川の岸と橋のふちが作る幅 1〜3 の切れ込みを飛び越え、
       そこに立った人に「見通せる」と返して、3回引き直してあきらめた（市場の石の橋の北西の角 (1632,1465)。2026-12-16） */
    for (let s = SEE_FINE; s < Math.min(d, CELL); s += SEE_FINE) {
      if (!walkable(ax + ((bx - ax) * s) / d, ay + ((by - ay) * s) / d)) return false;
      if (!walkable(bx - ((bx - ax) * s) / d, by - ((by - ay) * s) / d)) return false;
    }
    const n = Math.ceil(d / 8);
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const px = ax + (bx - ax) * t;
      const py = ay + (by - ay) * t;
      /* 両端の1升は升では見ない（入口の前は建物に近い）が、歩けるかは見る。見ないと橋のたもとの角を切った一直線を返し、詰まる */
      if (t * d < CELL || (1 - t) * d < CELL) {
        if (!walkable(px, py)) return false;
        continue;
      }
      const i = Math.floor(px / CELL);
      const j = Math.floor(py / CELL);
      if (i < 0 || j < 0 || i >= GW || j >= GH || !free[j * GW + i]) return false;
    }
    return true;
  };
  /**
   * **立つと、体の半分より多くが手前の絵（家・木・名所）に隠れる升**。歩けるが、自動で歩く道はできるだけ通らない
   * （近道が建物の裏を通り、主人公が屋根の中を歩いて見失った。レビュー 2026-12-23・記録 #425）。
   * 絵はあとから届く（建った名所・足した飾り）ので、道を引くときに、前から 2 秒たっていれば作り直す
   */
  const shade = new Uint8Array(GW * GH);
  /** 隠れる升を1つ通る長さを、見える升の何倍に数えるか */
  const SHADE_COST = 4;
  let shadeAt = -Infinity;
  function freshShade() {
    const now = performance.now();
    if (now - shadeAt < 2000) return;
    shadeAt = now;
    shade.fill(0);
    for (const c of things.children) {
      const b = coreOf(c);
      if (!b) continue;
      const i0 = Math.max(0, Math.ceil(b.x0 / CELL - 0.5));
      const i1 = Math.min(GW - 1, Math.floor(b.x1 / CELL - 0.5));
      const j0 = Math.max(0, Math.ceil((b.y0 + BODY_MID) / CELL - 0.5));
      const j1 = Math.min(GH - 1, Math.floor(Math.min(b.y1 + BODY_MID, c.zIndex - 2) / CELL - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) shade[j * GW + i] = 1;
    }
  }
  /** a から b の線が通る、隠れる升の数（升の一辺ごとに見る） */
  const shadeOn = (ax: number, ay: number, bx: number, by: number): number => {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / CELL);
    let s = 0;
    for (let k = 1; k < n; k++) {
      const [i, j] = cellOf(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
      s += shade[j * GW + i];
    }
    return s;
  };
  function plan(tx: number, ty: number): { x: number; y: number }[] {
    freshGrid();
    freshShade();
    if (sees(me.x, me.y, tx, ty) && !shadeOn(me.x, me.y, tx, ty)) return [{ x: tx, y: ty }];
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
          const ng = g[c] + (di && dj ? Math.SQRT2 : 1) * (shade[nc] ? SHADE_COST : 1);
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
    /* 升を飛ばして一直線にするのは、いまの道より多く隠れないときだけ */
    const hid = [0];
    for (const c of cells) {
      const [i, j] = cellOf(c.x, c.y);
      hid.push(hid[hid.length - 1] + shade[j * GW + i]);
    }
    while (k < cells.length) {
      let far = k;
      for (let m = cells.length - 1; m > k; m--) {
        if (sees(ax, ay, cells[m].x, cells[m].y) && shadeOn(ax, ay, cells[m].x, cells[m].y) <= hid[m + 1] - hid[k]) {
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
    me.replan = 0;
  }

  function stepMe(dt: number) {
    let dx = 0;
    let dy = 0;
    let speed = WALK_SPEED;
    /* 見わたし（G-144）: ジョイスティックと矢印はカメラだけを動かし、あやとはその場に立つ。速さは見えている横幅の 1.1 倍/秒 */
    if (looking && canWalk()) {
      let px = 0;
      let py = 0;
      if (stick.active && (stick.x || stick.y)) {
        px = stick.x;
        py = stick.y;
      } else if (keys.size) {
        px = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
        py = (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0);
        const m = Math.hypot(px, py);
        if (m) {
          px /= m;
          py /= m;
        }
      }
      if (px || py) {
        const span = (vw() / sN()) * LOOK_PAN * dt;
        panCam(px * span, py * span);
      }
    }
    const walkIn = canWalk() && !looking;
    /* 押した先・案内の行き先へは、板・切り替え・会話の外なら全景でも歩く（確かめる道具の walkTo）。見わたしのあいだは立ったまま */
    const follow = !paused && !tr && !talkF && !looking;
    if (walkIn && stick.active && (stick.x || stick.y)) {
      const m = Math.hypot(stick.x, stick.y);
      dx = stick.x / m;
      dy = stick.y / m;
      speed = WALK_SPEED * Math.min(1, 0.35 + m * 0.8);
    } else if (walkIn && keys.size) {
      dx = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
      dy = (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0);
      const m = Math.hypot(dx, dy);
      if (m) {
        dx /= m;
        dy /= m;
      }
    } else if (follow && me.target) {
      const tx = me.target.x - me.x;
      const ty = me.target.y - me.y;
      const d = Math.hypot(tx, ty);
      /* 次の点へ 14 手前で切り替えるのは、いまの位置から次の点を見通せるときだけ。見通せないのに切り替えると、
         橋のふちの角を切って川の角に挟まり、3回引き直してあきらめた（市場の石の橋の南東の角 (1709,1552)。2026-12-16） */
      if (d < 6 || (me.path.length && d < 14 && sees(me.x, me.y, me.path[0].x, me.path[0].y))) me.target = me.path.shift() ?? null;
      else {
        dx = tx / d;
        dy = ty / d;
        speed = me.path.length ? WALK_SPEED : Math.min(WALK_SPEED, d / dt);
      }
    }
    const moving = !!(dx || dy);
    if (moving) {
      const step = speed * dt;
      const p = walkStep(me.x, me.y, dx, dy, step, obstacles, walkable, !me.target);
      const gone = Math.hypot(p.x - me.x, p.y - me.y);
      if (me.target && gone < step * 0.2) {
        me.stuck += dt;
        if (me.stuck > 0.35) {
          /* 詰まったら、捨てずにいまの位置から道を引き直す（3回まで）。それでも着かず、押した建物へ向かう途中なら、
             その前へ降ろす（着いたときと同じく `onArrive` が開く）。黙って止まると「押したのに何も起きない」に見える（レビュー第2周） */
          const goal = me.path.length ? me.path[me.path.length - 1] : me.target;
          me.stuck = 0;
          if (me.replan < 3) {
            const n = me.replan + 1;
            me.path = plan(goal.x, goal.y);
            me.target = me.path.shift() ?? null;
            me.replan = n;
          } else {
            const s = me.arrive && !me.arrive.startsWith("folk:") ? spotOf(me.arrive) : null;
            if (s) {
              p.x = s.x;
              p.y = s.y;
            }
            me.target = null;
            me.path = [];
          }
        }
      } else me.stuck = 0;
      me.x = p.x;
      me.y = p.y;
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      /* **斜めは横向きを優先する**（オーナー 2026-12-09「ジョイスティックを斜めにすると歩くアニメーションがピクピクする」。記録 #362）。
         前は 45° の両側に 1.3 倍の幅しか無く、指が斜めで少し揺れるだけで横と前後の絵が入れ替わっていた。
         横でないときは ax ≥ ay×0.7（水平から約55°まで）で横へ、横のあいだは ax ≥ ay×0.45（約66°まで）なら横のまま。
         左右の向きは、横の成分がはっきりあるとき（|dx| ≥ 0.15）だけ替える（真上・真下の近くで左右がパタパタしない） */
      const want: Dir = ax >= ay * (me.dir === "side" ? FACE_SIDE_KEEP : FACE_SIDE_ENTER) ? "side" : dy > 0 ? "front" : "back";
      me.dir = want;
      if (want === "side" && ax >= FACE_FLIP_MIN) me.left = dx < 0;
    }
    me.walking = moving;
    me.walkT = moving ? me.walkT + dt : 0;
    /* 足が着いた瞬間（歩く絵の0と2のコマ・弾む姿の底）。歩き出しの1歩目も鳴らす */
    const beat = moving ? Math.floor(isAyato && ayatoFrames ? me.walkT / 0.3 : (me.walkT * 10) / Math.PI) : -1;
    if (beat !== me.beat && beat >= 0) emit({ id: "step", who: "me", ground: groundAt(geo, me.x, me.y) });
    me.beat = beat;
    /* 自動で歩く道が終わった・止められた（着いた・ジョイスティック・矢印・見わたす）ら、ボタンを戻す */
    if (autoRoute && !me.target) {
      autoRoute = false;
      emitRoute();
    }
    avatar.position.set(me.x, me.y);
    avatar.zIndex = me.y + 0.5;
    shadow.position.set(me.x, me.y);
    if (isAyato && ayatoFrames) {
      /* あやとの姿は歩く絵（4コマ）。横の段は左向きの絵なので、右へは反転する */
      const i = moving ? Math.floor(me.walkT / 0.15) % AYATO_WALK_FRAMES : AYATO_WALK_REST;
      fig.texture = ayatoFrames[me.dir][i];
      fig.scale.set(me.dir === "side" && !me.left ? -AYATO_K : AYATO_K, AYATO_K);
      flipHeld(me.dir === "side" && !me.left);
      tuckHeld(me.dir === "back");
      body.y = moving && (i === 1 || i === 3) ? -AYATO_WALK_LIFT * AYATO_K : 0;
      body.rotation = 0;
    } else {
      /* 姿は1枚の絵なので、歩くあいだは弾ませて、進む向きへ少し傾ける。
         左右は返さない——キャラクターの絵には、字や持ち物が描かれていることがある */
      const hop = moving ? Math.abs(Math.sin(me.walkT * 10)) : 0;
      body.y = -hop * 4.5;
      body.rotation = moving && me.dir === "side" ? (me.left ? -0.06 : 0.06) : 0;
    }
    /* 拾う・揺する・掘る: かがんで手を伸ばし、拾えたら小さく跳ぶ（`gatherFx`） */
    const pose = reachPose(dt, moving);
    body.scale.set(1 + pose.dip * 0.05, 1 - pose.dip * 0.13);
    body.y -= pose.hop;
    if (pose.dip) body.rotation = me.dir === "side" ? (me.left ? -0.13 : 0.13) * pose.dip : 0;
    /* 島の中の遊びの体の動き（`v4/world/motion.ts`）。使っていなければ何も足さない */
    const act = core?.body(dt, moving) ?? null;
    stepPoses(!!act);
    body.x = act ? act.x * act.side : 0;
    if (act) {
      body.y += act.y;
      body.rotation += act.rot * act.side;
      body.scale.set(body.scale.x * act.sx, body.scale.y * act.sy);
      if (act.art && poses) {
        const t = poses[POSES4.indexOf(act.art)];
        const k = ((AVATAR_H / POSE_CELL4.tall) * POSE_CELL4.w) / t.width;
        fig.texture = t;
        /* 姿の絵はどれも左向き */
        fig.scale.set(act.side > 0 ? -k : k, k);
      }
    }
    stepPet(dt, moving);
  }

  function stepFolk(dt: number, t: number) {
    const r = rng(Math.floor(t * 10));
    for (const f of folk) {
      if (!f.box.visible) continue;
      /* 材料選びと遊びの場面で寄っているあいだ、手前に立つ主は透かす（2台目のコンロで、材料の札が宿の人の顔に重なった） */
      if (f.keeper) {
        const thin = !f.talk && !!core?.shooting() && f.y > me.y - 6 && f.y - me.y < 130 && Math.abs(f.x - me.x) < 150;
        f.box.alpha += ((thin ? 0.22 : 1) - f.box.alpha) * Math.min(1, dt * 8);
      }
      if (f.talk) {
        /* 話し始めに横へよける一歩（`talk` が行き先に置く）。着いてから手を振る */
        const sx = f.tx - f.x;
        const sy = f.ty - f.y;
        const sd = Math.hypot(sx, sy);
        if (sd > 1) {
          const step = Math.min(sd, FOLK_ASIDE_SPEED * dt);
          f.x += (sx / sd) * step;
          f.y += (sy / sd) * step;
          f.box.position.set(f.x, f.y);
          f.box.zIndex = f.y;
          f.t += dt;
          f.body.y = -Math.abs(Math.sin(f.t * 9)) * 4;
          f.body.rotation = 0;
          continue;
        }
        /* 話している相手は止まって、こちらに手を振る（絵1枚なので、弾んで小さく揺れる。interaction.md 4.3 mood: wave） */
        f.t += dt;
        f.body.y = -Math.abs(Math.sin(f.t * 5)) * 3;
        f.body.rotation = Math.sin(f.t * 5) * 0.05;
        continue;
      }
      if (f.hold) {
        f.body.y = 0;
        f.body.rotation = 0;
        continue;
      }
      /* いま決めるボタンの的の住人（話そうとして主人公が近づいた人）は、空ける距離に縛らない */
      const free = f.keeper || f === folkNear;
      /*
       * 的の住人は、話しかけられるまでその場に残る（`FOLK_STAY` 秒まで）。前は縛りを外しただけで、次の行き先を選んで歩いて
       * 行ってしまい、そばに立っても早い人で1秒、遅くても8秒で「話す」が消えた（記録 #432）。横へよける一歩は続ける
       */
      if (f === folkNear && !f.keeper && !talkF && folkStay > 0) {
        folkStay -= dt;
        if (f.wait > 0) f.wait = Math.max(f.wait, FOLK_MAKE_ROOM);
        else if (footDist(f.tx, f.ty, me.x, me.y) >= TALK_REACH) {
          f.tx = f.x;
          f.ty = f.y;
        }
      }
      if (f.wait > 0) {
        f.wait -= dt;
        f.body.y = 0;
        f.body.rotation = 0;
        /*
         * 話す相手（決めるボタンの的）でも、立ち止まった主人公の体1つ分（`BODY_GAP`）の内には立たない。横へ一歩よける
         * （空ける距離に縛らない的の住人が主人公の上に来て、同じ位置に重なった。受入の審査 2026-12-16。よけた先も話す近さの内）
         */
        if (free && !f.keeper && !me.walking) {
          const a = asideOf(f.x, f.y, me.x, me.y, (x, y) => clearOf(x, y, 8) && !onCarriage(def, x, y));
          if (a) {
            f.tx = a.x;
            f.ty = a.y;
            f.wait = 0;
            continue;
          }
        }
        /* 立ち止まった主人公・NPC の近くで待っているなら、早めに歩き出して場所を空ける（Q1-4。歩いている主人公には道を譲らない） */
        if (!free && f.wait > FOLK_MAKE_ROOM) {
          const c = crowd(f.x, f.y, me.x, me.y);
          if (c && (c.gap === FOLK_GAP_KEEPER || !me.walking)) f.wait = FOLK_MAKE_ROOM;
        }
        if (f.wait <= 0) {
          /* 自分の楕円の中で、次に歩いていく点を選ぶ（主人公・NPC から空けた所だけ） */
          const a = r() * Math.PI * 2;
          const d = Math.sqrt(r());
          let nx = f.hx + Math.cos(a) * f.rx * d;
          let ny = f.hy + Math.sin(a) * f.ry * d;
          const near = free ? null : crowd(f.x, f.y, me.x, me.y);
          if (near && !roomy(nx, ny, me.x, me.y)) {
            /* 楕円の中がふさがっていて、自分も近すぎる: いちばん近い相手（主人公か NPC）から離れる向きへ、空ける距離の外まで歩く */
            const ax = f.x - near.x;
            const ay = (f.y - near.y) * 1.4;
            const al = Math.hypot(ax, ay) || 1;
            const a2 = al < 1e-3 ? r() * Math.PI * 2 : null;
            const ux = a2 === null ? ax / al : Math.cos(a2);
            const uy = a2 === null ? ay / al : Math.sin(a2);
            nx = near.x + ux * (near.gap + 12);
            ny = near.y + (uy * (near.gap + 12)) / 1.4;
            /* 離れる先が車道なら向きを散らす（同じ向きを選び直し続けて、主人公のそばで止まらない） */
            if (onCarriage(def, nx, ny)) {
              const a3 = r() * Math.PI * 2;
              nx = near.x + Math.cos(a3) * (near.gap + 12);
              ny = near.y + (Math.sin(a3) * (near.gap + 12)) / 1.4;
            }
          }
          const ok = (free || roomy(nx, ny, me.x, me.y)) && (!talkF || footDist(nx, ny, talkF.x, talkF.y) >= TALK_ROOM);
          /* 的の住人も、主人公の体1つ分の内は行き先にしない。だれも車道は行き先にしない（受入の審査 2026-12-16） */
          const room = footDist(nx, ny, me.x, me.y) >= BODY_GAP && !onCarriage(def, nx, ny);
          if (ok && room && walkable(nx, ny) && obstacles.every((o) => Math.hypot(nx - o.x, (ny - o.y) * 2) > o.r + 10)) {
            f.tx = nx;
            f.ty = ny;
          } else f.wait = 0.5;
        }
        continue;
      }
      /* 歩いている先に主人公が来て立ち止まったら、そこへは行かずに選び直す */
      if (!free && !me.walking && !roomy(f.tx, f.ty, me.x, me.y)) {
        f.tx = f.x;
        f.ty = f.y;
        f.wait = FOLK_MAKE_ROOM;
        continue;
      }
      /* 的の住人は、立ち止まった主人公の体1つ分の内へは歩いて入らない（行き先を主人公の横へ替える） */
      if (free && !f.keeper && !me.walking && footDist(f.tx, f.ty, me.x, me.y) < BODY_GAP) {
        const a = asideOf(f.tx, f.ty, me.x, me.y, (x, y) => clearOf(x, y, 8) && !onCarriage(def, x, y));
        if (!a) {
          f.tx = f.x;
          f.ty = f.y;
          f.wait = FOLK_MAKE_ROOM;
          continue;
        }
        f.tx = a.x;
        f.ty = a.y;
      }
      const dx = f.tx - f.x;
      const dy = f.ty - f.y;
      const d = Math.hypot(dx, dy);
      if (d < 3) {
        f.wait = 1.5 + r() * 3.5;
        continue;
      }
      const step = Math.min(d, (talkF ? FOLK_ASIDE_SPEED : 50) * dt);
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
      a.s.zIndex = a.y;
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
    a.legacyZ = a.y;
    a.s.scale.x = a.dir === "side" && !a.left ? -AYATO_K : AYATO_K;
  }

  /* ------------------------------------------------------------ 近づいた遊び場・住人・着いた */

  let focus: string | null = null;
  let folkNear: FolkV | null = null;
  /** 的の住人が、話しかけられるのを待って残る残り（秒） */
  let folkStay = 0;
  /** いちばん近い遊び場と、近さ ÷ その届く距離（1 未満なら届いている） */
  function nearestSpot(): { spot: string | null; ratio: number; led: boolean; shop?: boolean } {
    const shop = extra.reduce<{ id: string; q: number } | null>((b, e) => {
      if (!e.shop || !e.focus || hushed.has(e.id)) return b;
      const q = shopReach4(e.shop, [e.x, e.y], me);
      return q < 1 && (!b || q < b.q) ? { id: e.id, q } : b;
    }, null);
    if (shop) return { spot: shop.id, ratio: shop.q, led: false, shop: true };
    const all: SpotNear[] = [];
    const add = (id: string, x: number, y: number, q: number) => {
      if (q < 1) all.push({ id, q, led: !!goal && (id === goal.id || Math.hypot(x - goal.x, y - goal.y) < 6) });
    };
    for (const s of spots) {
      if (dropSpot.has(s.id) || hushed.has(s.id)) continue;
      /* 描いていない予定地は数えない（雪原の前で決めるボタンが出ていた。第3周・デザインの高）。工事まえは建設前の置き物を描くので数える（G-154） */
      if (s.id.startsWith("plot:") && plots.get(s.id.slice(5))?.stage == null) continue;
      /* 畑は柵の外形から測る（柵の西の端の区画は門の前から 217 離れている。決定の記録 0066 段3） */
      const reach = s.kind === "kitchen" ? REACH_KITCHEN : REACH;
      add(s.id, s.x, s.y, s.kind === "farm" ? geo.farmDist(me.x, me.y) / REACH_FARM : Math.hypot(me.x - s.x, (me.y - s.y) * 1.4) / reach);
    }
    if (wardrobe && !dropSpot.has("wardrobe")) {
      add("wardrobe", wardrobe.stand[0], wardrobe.stand[1], Math.hypot(me.x - wardrobe.stand[0], (me.y - wardrobe.stand[1]) * 1.4) / REACH);
    }
    for (const [id, h] of drawnFacilities) {
      if (dropSpot.has(id)) continue;
      add(id, h.stand[0], h.stand[1], Math.hypot(me.x - h.stand[0], (me.y - h.stand[1]) * 1.4) / REACH);
    }
    for (const e of extra) {
      if (!e.focus) continue;
      add(e.id, e.x, e.y, Math.hypot(me.x - e.x, (me.y - e.y) * 1.4) / REACH);
    }
    const best = pickSpot(all);
    return best ? { spot: best.id, ratio: best.q, led: best.led } : { spot: null, ratio: 1, led: false };
  }
  /** 決めるボタンの的を替える。遊び場と住人は同時に出さない（近さ ÷ 届く距離の小さいほう。interaction.md 4.2） */
  function setFocus(spot: string | null, f: FolkV | null) {
    if (spot !== focus) {
      focus = spot;
      for (const [id, v] of spotBadge) v.box.alpha = id === spot ? 0 : 1;
      ev.onFocus(spot);
    }
    if (f !== folkNear) {
      folkNear = f;
      folkStay = f ? FOLK_STAY : 0;
      ev.onFolk(f ? { icon: f.icon } : null);
    }
  }
  /** いま決めるボタンが効く畑の区画（柵の中で、足元から区画のまん中まで `BED_REACH` 以内のいちばん近いもの） */
  let bedFocus: string | null = null;
  const BED_REACH = 70;
  function bedUnderfoot(): string | null {
    if (!farmDef || geo.farmDist(me.x, me.y) > 0) return null;
    let best: string | null = null;
    let bd = BED_REACH;
    for (const b of beds.values()) {
      const d = Math.hypot(me.x - b.x, (me.y - (b.y - farmDef.bed.d / 2)) * 1.4);
      if (d < bd) {
        bd = d;
        best = b.id;
      }
    }
    return best;
  }
  function stepFocus() {
    if (mode !== "near" || tr) return;
    if (talkF) return;
    if (core?.locked()) return setFocus(null, null);
    const near = nearestSpot();
    let fBest: FolkV | null = null;
    let fRatio = 1;
    for (const f of folk) {
      if (!f.box.visible) continue;
      const q = Math.hypot(me.x - f.x, (me.y - f.y) * 1.4) / TALK_REACH;
      if (q < fRatio) {
        fRatio = q;
        fBest = f;
      }
    }
    /* 乗り場・台所の戸口に立つ人（`keepers.ts` の `yields`）は、遊び場と一緒に渡す（受け手がボタンを2つ出す。どちらもふさがない） */
    if (near.shop) setFocus(near.spot, null);
    else if (fBest?.keeper && near.spot && keeperOf(fBest.icon)?.yields) setFocus(near.spot, fBest);
    else if (fBest && fRatio < near.ratio && !(near.led && !fBest.keeper)) setFocus(null, fBest);
    else setFocus(near.spot, null);
    /* 畑の柵の中では、足元にいちばん近い区画に決めるボタンが効く（G-150。押して区画を選ぶ口は無くした。G-149） */
    const bedNow = focus === "farm" ? bedUnderfoot() : null;
    if (bedNow !== bedFocus) {
      bedFocus = bedNow;
      ev.onFarmBed?.(bedNow);
    }

    /* 押した建物・住人の前に着いた（歩き終わった・届く所に居る） */
    if (me.arrive && !me.target && !paused) {
      const id = me.arrive;
      me.arrive = null;
      if (id.startsWith("folk:")) {
        const f = approaching;
        releaseApproach();
        if (f && Math.hypot(me.x - f.x, (me.y - f.y) * 1.4) < TALK_REACH + 24) {
          /* 話し出すまで、相手は少し待つ */
          f.wait = Math.max(f.wait, 1.5);
          ev.onArrive(id);
        }
      } else {
        const s = spotOf(id);
        const reach = s?.kind === "kitchen" ? REACH_KITCHEN : REACH;
        if (s?.kind === "farm" ? geo.farmDist(me.x, me.y) < REACH_FARM + 30 : s && Math.hypot(me.x - s.x, (me.y - s.y) * 1.4) < reach + 30) ev.onArrive(id);
      }
    }

    /* 住人の側からは話しかけない（G-89。オーナー 2026-12-11「住人が話しかけてくる仕様がある？あれば消して欲しい」）。
       会話が始まるのは、こちらが決めるボタンの「話す」を押したときだけ（近づいた・待った・降りただけでは開かない） */
  }

  /* ------------------------------------------------------------ 会話（interaction.md 4.3・4.7） */

  function talkEnd() {
    if (talkF) {
      talkF.talk = false;
      talkF.body.y = 0;
      talkF.body.rotation = 0;
      talkF.wait = FOLK_RESUME;
    }
    /* 話し終えた人は、待たせずに歩かせる */
    folkStay = 0;
    talkF = null;
    /* 話しているあいだ隠さなかった同じ人の住人を、話し終わったら隠す */
    showFolk();
  }
  /** 話し始めた2人のそばの住人を、外へ歩かせる（通りがかりの住人が、話す相手の顔に重なった。記録 #425） */
  function clearTalk(f: FolkV) {
    for (const o of folk) {
      if (o === f || o.keeper || o.hold || !o.box.visible) continue;
      const away = (x: number, y: number) => Math.min(footDist(x, y, me.x, me.y), footDist(x, y, f.x, f.y));
      if (away(o.x, o.y) >= TALK_ROOM) continue;
      let best: { x: number; y: number; d: number } | null = null;
      for (const r of [TALK_ROOM + 12, TALK_ROOM + 60]) {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const x = o.x + Math.cos(a) * r;
          const y = o.y + (Math.sin(a) * r) / 1.4;
          const d = Math.hypot(x - o.x, y - o.y);
          if ((!best || d < best.d) && away(x, y) >= TALK_ROOM && roomy(x, y, me.x, me.y) && walkable(x, y) && clearOf(x, y, 8) && !onCarriage(def, x, y)) best = { x, y, d };
        }
        if (best) break;
      }
      if (!best) continue;
      o.tx = best.x;
      o.ty = best.y;
      o.wait = 0;
    }
  }
  function talk(icon: string | null) {
    if (poster) return;
    if (icon === null) {
      talkEnd();
      return;
    }
    if (mode !== "near") return;
    const f = folk.find((v) => v.icon === icon && v.box.visible);
    if (!f) return;
    if (talkF && talkF !== f) talkEnd();
    stopInput();
    talkF = f;
    clearTalk(f);
    f.talk = true;
    f.hold = false;
    /*
     * 主人公の体1つ分の内に居れば、横へ一歩よけてから話す（ジョイスティックで相手の上まで歩いて「話す」を押すと、
     * 同じ位置に重なって2人が1人に見えた。受入の審査 2026-12-16。島に立つ NPC は動かさない）
     */
    const aside = f.keeper ? null : asideOf(f.x, f.y, me.x, me.y, (x, y) => clearOf(x, y, 8) && !onCarriage(def, x, y));
    f.tx = aside ? aside.x : f.x;
    f.ty = aside ? aside.y : f.y;
    /* あやとも相手を向く（よける先を） */
    face(f.tx - me.x, f.ty - me.y);
    setFocus(null, folkNear);
  }

  /* ------------------------------------------------------------ 工事の動き（G-35） */

  /**
   * 建つ物が画面に見えているか。上の側は、足元が画面の内に入っていればよい（前は足元より 80 上まで入るのを待っていて、
   * 横長の画面では、名所の前に立っても足元が上のふちに近く、工事の動きがいつまでも始まらなかった）
   */
  function inView(x: number, y: number) {
    const v = lastView;
    return x > v.x0 + 20 && x < v.x0 + v.w - 20 && y - 8 > v.y0 && y < v.y0 + v.h;
  }
  /* ---- 名所の布を外す見せ場（`Scene.unveil`） */
  function unveil(id: string, done: () => void) {
    const pl = plots.get(id);
    endShow();
    if (!pl || poster || mode !== "near" || tr || reduced?.matches) return done();
    stopInput();
    core?.cut();
    /* 見せ場のあいだは、帯・元気・メニュー・決めるボタンを引っ込める（`gameisle.css`）。名所を隠して、次の手順が先に読めた */
    host.dataset.show = id;
    /* 足場の絵は、引きでは小さい写ししか持たない。まだ包んでいなければ、ここで読む */
    void needArt(pl.kitArt);
    show = { id, pl, k: 0, t: 0, d: 0, peek: null, front: coversOf(pl), done };
  }
  /** 見せ場のあいだ薄くする、名所の手前の家と木（`v4/unveil4.ts`） */
  function coversOf(pl: PlotV): { s: Sprite; a: number }[] {
    const own = new Set<Container>([pl.s, pl.kit, ...pl.wrap, ...(pl.front ? [pl.front] : [])]);
    return things.children.flatMap((c) => {
      const at = c instanceof Sprite && !own.has(c) ? boxOf(c) : null;
      return at && hidesPlot4(pl.site, { ...at, z: c.zIndex }) ? [{ s: c as Sprite, a: c.alpha }] : [];
    });
  }
  /** 見せ場を終える（途中で終えたときも、布を残さず、受け手に1回だけ知らせる） */
  function endShow() {
    const x = show;
    if (!x) return;
    show = null;
    delete host.dataset.show;
    for (const f of x.front) if (!f.s.destroyed) f.s.alpha = f.a;
    if (x.peek) {
      dropPeek(x);
      settleBuilt(x.id, x.pl);
    }
    x.done();
  }
  /** 建った姿に落ち着かせて、見たことを覚える */
  function settleBuilt(id: string, pl: PlotV) {
    const art = plotArt(id, true, pl.site.h);
    const bt = tex.get(art.src);
    pl.anim = -1;
    if (bt) showBuilt(pl, art, bt);
    seenBuilt.add(id);
    saveSeenBuilt(def.key, seenBuilt);
    /* 建ち終わってから橋を開く（interaction.md 6.4） */
    openBridges();
  }
  function dropPeek(x: { peek: Sprite | null }) {
    if (!x.peek) return;
    x.peek.texture.destroy(false);
    x.peek.destroy();
    x.peek = null;
  }
  function stepShow(dt: number) {
    if (!show) return;
    const { id, pl } = show;
    show.t += dt;
    for (const f of show.front) if (!f.s.destroyed) f.s.alpha = f.a * (1 - (1 - FRONT_A4) * ease(show.k));
    const bArt = plotArt(id, true, pl.site.h);
    const bt = tex.get(bArt.src);
    const vt = tex.get(pl.kitArt.src);
    const fallen = show.d >= UNVEIL_SEC.drop;
    /* 寄る（絵が届かなければ、上限まで待って戻る） */
    if (!show.d) {
      show.k = Math.min(1, show.k + dt / UNVEIL_SEC.in);
      if (pl.built && bt && vt) {
        if (show.k >= 1) show.d = 1e-6;
      } else if (show.t > UNVEIL_WAIT_SEC) return endShow();
      if (!show.d) return;
    }
    show.d += dt;
    const d = show.d;
    const { x, w } = pl.site;
    const o = outline(pl);
    const y = pl.site.y;
    const h = o.h;
    if (!fallen && bt && vt) {
      if (!show.peek) {
        /* 布の後ろに名所を置き、布のふちが下がったぶんだけ、上から見せる（布のすき間から先に見えない） */
        if (!pl.wrap.length) dressPlot(pl, vt);
        pl.s.visible = false;
        pl.anim = 0;
        /* 切り口を動かす絵。`dynamic` でないと、はじめの1段の高さのまま描かれ、布の後ろが空の雪に見えた */
        const peek = new Sprite(new Texture({ source: bt.source, frame: bt.frame.clone(), dynamic: true }));
        fit(peek, bArt);
        peek.anchor.set(0, 0);
        peek.position.set(o.x, o.y);
        peek.zIndex = y;
        things.addChild(peek);
        show.peek = peek;
      }
      const p = clamp(d / UNVEIL_SEC.drop, 0, 1);
      const cut = p * p;
      for (const s of pl.wrap) dropTop(s, vt, cut);
      show.peek.visible = cut > 0.01;
      show.peek.texture.frame.height = Math.max(1, Math.round(bt.frame.height * cut));
      show.peek.texture.update();
      /* 落ちていく布のふちに沿って、光の粒 */
      const edge = o.y + h * cut;
      for (let i = 0; i < 9; i++) {
        const a = Math.sin(i * 12.9 + d * 21);
        dust.star(o.x + (i / 8) * o.w, edge + a * 9, 4, 9 + a * 4, 3).fill({ color: i % 2 ? 0xffd34d : 0xffffff, alpha: 0.9 });
      }
    } else if (show.peek) {
      dropPeek(show);
      settleBuilt(id, pl);
    }
    /* 落ちたあと: 紙吹雪と、両わきの雪けむり */
    const a = d - UNVEIL_SEC.drop;
    if (a > 0 && a < 1.8) {
      const COLORS = [0xffd34d, 0xf2746b, 0x6fc3e8, 0x8fd06a, 0xffffff];
      for (let i = 0; i < 34; i++) {
        const seed = ((i * 73) % 97) / 97;
        const side = (((i * 41) % 89) / 89 - 0.5) * 2;
        const cx = x + side * (w * 0.35 + a * w * 0.3) + Math.sin(a * 5 + i) * 7;
        const cy = y - h * (0.55 + seed * 0.5) - h * 0.5 * a + h * 0.62 * a * a;
        dust.rect(cx, cy, 7, 4 + 4 * Math.abs(Math.sin(a * 9 + i))).fill({ color: COLORS[i % COLORS.length], alpha: clamp((1.8 - a) * 2, 0, 1) });
      }
      if (a < 0.6) {
        for (let i = 0; i < 10; i++) {
          const side = i % 2 ? 1 : -1;
          dust.circle(x + side * (w * 0.3 + a * w * 0.5 * (0.5 + i / 10)), y - 8 - i * 2, 10 + a * 26).fill({ color: 0xffffff, alpha: 0.6 * (1 - a / 0.6) });
        }
      }
    }
    if (d > UNVEIL_SEC.drop + UNVEIL_SEC.stay) {
      show.k = Math.max(0, show.k - dt / UNVEIL_SEC.out);
      if (show.k <= 0) endShow();
    }
  }
  function stepBuild(dt: number, t: number) {
    dust.clear();
    for (const [id, pl] of plots) {
      if (pl.anim < 0 || !pl.built || show?.id === id) continue;
      const at = pl.site;
      /* 布で包んでいた名所は、工事の動きでなく見せ場（`stepShow`）で現れる。見せ場が始まらないとき（動きを減らす設定・
         別の端末で外した）は、少し待って建った姿にする */
      if (pl.wrap.length) {
        pl.anim += dt;
        if (pl.anim > 1 && tex.get(plotArt(id, true, at.h).src)) settleBuilt(id, pl);
        continue;
      }
      if (pl.anim === 0 && !inView(at.x, at.y)) continue;
      const scaffold = tex.get(plotArt(id, false, pl.site.h).src);
      if (pl.anim === 0) {
        if (!scaffold) continue;
        pl.anim = 1e-6;
        pl.kit.visible = false;
      }
      pl.anim += dt;
      const a = pl.anim;
      const sArt = plotArt(id, false, pl.site.h);
      const bArt = plotArt(id, true, pl.site.h);
      if (a < BUILD_SEC) {
        /* 足場が揺れ、金づちの火花と土ぼこり（ガチャンガチャン） */
        if (scaffold && pl.s.texture !== scaffold) {
          pl.s.texture = scaffold;
          fit(pl.s, sArt);
        }
        pl.s.visible = true;
        const hit = Math.floor(a / 0.28);
        const ph = (a % 0.28) / 0.28;
        pl.s.x = at.x + (ph < 0.25 ? Math.sin(ph * 40) * 2.5 : 0);
        pl.s.y = at.y + (ph < 0.2 ? -2 : 0);
        pl.s.zIndex = at.y;
        for (let i = 0; i < 6; i++) {
          const k = (a * 0.9 + i / 6) % 1;
          const side = i % 2 ? 1 : -1;
          dust.circle(at.x + side * (30 + k * 46), at.y - 6 - k * 22, 9 + k * 14).fill({ color: 0xf3e6c8, alpha: 0.55 * (1 - k) });
        }
        if (ph < 0.35) {
          const hx = at.x + ((hit * 37) % 90) - 45;
          const hy = at.y - 60 - ((hit * 53) % 70);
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
        pl.s.x = at.x;
        pl.s.y = at.y;
        const k = bArt.k / (shrink.get(bArt.src) ?? 1);
        const pop = p < 0.6 ? 0.55 + (p / 0.6) * 0.53 : 1.08 - ((p - 0.6) / 0.4) * 0.08;
        pl.s.scale.set(k * pop, k * pop);
        if (p < 0.5) {
          for (let i = 0; i < 8; i++) {
            const an = (i / 8) * Math.PI * 2 + t;
            dust.circle(at.x + Math.cos(an) * (40 + p * 120), at.y - 70 + Math.sin(an) * (26 + p * 70), 4).fill({ color: 0xffffff, alpha: 1 - p * 2 });
          }
        }
        if (p >= 1) {
          settleBuilt(id, pl);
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
  /** 近景の札の濃さ（全景 0・近景 1。切り替えの端の 150ms で出し入れする） */
  function signAlphaNow(now: number): number {
    if (poster) return 0;
    if (peekS !== null) return 1;
    if (tr) {
      if (tr.T === 0) return tr.target === "near" ? 1 : 0;
      const el = now - tr.t0;
      return tr.target === "near" ? clamp((el - (tr.T - FADE_MS)) / FADE_MS, 0, 1) : clamp(1 - el / FADE_MS, 0, 1);
    }
    return mode === "near" ? 1 : 0;
  }

  /** かまどの口が開いたときに舞う布（白い布が回りながら上がって薄れる）。動きを減らす設定では出さない */
  const cloths: { g: Graphics; t: number }[] = [];
  function clothFly(x: number, y: number) {
    if (reduced?.matches) return;
    const g = new Graphics();
    g.moveTo(-16, -4).quadraticCurveTo(0, -14, 16, -4).lineTo(12, 8).quadraticCurveTo(0, 2, -12, 8).closePath().fill(0xf6f1e4).stroke({ color: 0xc8bfae, width: 1.2 });
    g.moveTo(-10, 0).lineTo(10, 0).stroke({ color: 0xb08a5a, width: 1.4, alpha: 0.8 });
    g.position.set(x, y - 40);
    over.addChild(g);
    cloths.push({ g, t: 0 });
  }
  function stepCloth(dt: number) {
    for (let i = cloths.length - 1; i >= 0; i--) {
      const c = cloths[i];
      c.t += dt;
      const k = Math.min(1, c.t / 1.1);
      c.g.y -= dt * 70 * (1 - k * 0.5);
      c.g.x += Math.sin(c.t * 7) * dt * 30;
      c.g.rotation = Math.sin(c.t * 5) * 0.5 + k * 0.8;
      c.g.alpha = 1 - k;
      if (k >= 1) {
        c.g.destroy();
        cloths.splice(i, 1);
      }
    }
  }
  /** 近景の上の丸（`GameLive.tsx`）。3つそろうまでは探し直す（あとから出る丸がある） */
  let hudCache: HTMLElement[] = [];
  function hudEls(): HTMLElement[] {
    if (hudCache.length >= 4 && hudCache.every((e) => e.isConnected)) return hudCache;
    const fr = host.parentElement;
    hudCache = fr ? [...fr.querySelectorAll<HTMLElement>(".gi-look, .gm-watch, .gi-atlas, .gi-zoom")] : [];
    return hudCache;
  }
  /* ------------------------------------------------------------ 建物の絵の細かさ（近景の周りだけ元の絵） */

  /**
   * 建物の絵を差し替える。その絵の画素の置き場を使っている置き物を全部、映る大きさを変えずに付け替える
   * （橋の予定地は手前と奥の2枚に切ってあるので、切り口も同じ割合で付け替える）
   */
  function swapTex(url: string, to: { t: Texture; f: number }) {
    const from = tex.get(url);
    if (!from || from === to.t) return;
    const r = to.f / (shrink.get(url) ?? 1);
    tex.set(url, to.t);
    shrink.set(url, to.f);
    const W = to.t.source.width;
    const H = to.t.source.height;
    const walk = (c: Container) => {
      for (const ch of c.children) {
        if (ch instanceof Sprite && ch.texture.source === from.source) {
          const fr = ch.texture.frame;
          if (ch.texture === from) ch.texture = to.t;
          else {
            const x = Math.min(fr.x * r, W - 1);
            const y = Math.min(fr.y * r, H - 1);
            ch.texture = new Texture({ source: to.t.source, frame: new Rectangle(x, y, Math.min(fr.width * r, W - x), Math.min(fr.height * r, H - y)) });
          }
          ch.scale.set(ch.scale.x / r, ch.scale.y / r);
        }
        if (ch.children.length) walk(ch);
      }
    };
    walk(stage);
  }
  /** 細かい絵を読んでいる数（一度に読むのは1枚。開いた画素が同時に積み上がらないように） */
  let sharping = 0;
  /**
   * 細かい絵を読んで差し替える（読み終わる前に要らなくなったら捨てる）。近景の細かさが中くらいの写しで足りる端末
   * （スマホ）はそれを、足りない端末は元の絵を読む。元の絵は開くと1枚 31〜42MB で、縮めた写しを作るとさらに
   * 15MB・絵の置き場に 20MB を握り、スマホで近景を歩くと描くプロセスが落ちた（#375・G-156）。
   * 近景でしか使わないので、縮めた段（ミップマップ）は作らない。縮めて写すと、描き手のキャンバスが1枚 7〜9MB 残る
   * （段1の予算は 15MB）。`asIs` まで縮めなくて済む絵は、そのまま送って画素を閉じる
   */
  function sharpen(url: string) {
    if (hiTex.has(url)) return;
    hiTex.set(url, null);
    const k = kOf.get(url) ?? 1;
    /* 近景の細かさに足りる、いちばん小さい写し（軽くした端末は小さい写し・スマホは中くらいの写し）。無ければ元の絵 */
    const base = [loOf(url), mdOf(url)].find((c) => c && k * pxMax <= c.f * MD_SLACK) ?? null;
    sharping++;
    void openOnce(base ? base.src : url).then((img) => {
      sharping--;
      /* 読めなかったら、少しおいてからまた試す（前は二度と読まず、その建物だけぼけたままだった） */
      if (alive && !img && hiTex.get(url) === null) setTimeout(() => hiTex.get(url) === null && hiTex.delete(url), 10_000);
      if (!alive || !img || hiTex.get(url) !== null) return closeImg(img);
      const f0 = base ? base.f : 1;
      const by = Math.min(1, (k * pxMax * SPARE) / f0);
      /* 縮めずに使う絵は、送って画素を閉じる（中くらいの写しでも開くと1枚 5〜15MB ある）。縮めた絵は、写したら閉じる */
      const got = by >= asIs() ? { t: sendOnce(img), f: 1 } : texOf(img, by, false);
      if (by < asIs()) closeImg(img);
      const hi = { t: got.t, f: f0 * got.f };
      owned.push(hi.t);
      srcUrl.set(hi.t.source, url);
      hiTex.set(url, hi);
      const low = tex.get(url);
      swapTex(url, hi);
      /* 差し替えたあいだ、写しは描かない。絵の置き場からだけ降ろす（画素は手元に在り、写しに戻すときに送り直す） */
      if (low && low !== hi.t && !spec.canvas) low.source.unload();
    });
  }
  /** 小さい写しに戻して、細かい絵の画素を捨てる */
  function blunt(url: string) {
    const hi = hiTex.get(url);
    if (hi === undefined) return;
    hiTex.delete(url);
    const lo = loTex.get(url);
    if (!hi || !lo) return;
    swapTex(url, lo);
    srcUrl.delete(hi.t.source);
    const i = owned.indexOf(hi.t);
    if (i >= 0) owned.splice(i, 1);
    const img = hi.t.source.resource as unknown;
    hi.t.destroy(true);
    closeImg(img);
  }
  let sharpAt = -1e9;
  /** 細かい絵に差し替える近さ・持っておく近さ（画面の外の、画面の幅・高さの何倍まで） */
  const SHARP_IN = 0.35;
  const SHARP_KEEP = 1;
  /**
   * 近景のカメラの周り（画面の外の 0.35画面ぶんまで）に入った建物だけ、小さい写しを細かい絵に差し替える。一度に読むのは
   * 1枚で、近い順。1画面ぶんより離れた建物・近い順で段の上限（`tier.ts` の `sharp`）を越えた建物・引きの建物は小さい写しに戻す。
   * 映る細かさが小さい写しで足りるとき（見わたす・画素比 1）は差し替えない（#375・G-156）
   */
  function stepSharp(now: number) {
    if (poster || !loTex.size || now - sharpAt < 250) return;
    sharpAt = now;
    const near = mode === "near" ? !tr || tr.target === "near" : !!tr && tr.target === "near";
    /** 道 → 画面からの離れ（画面の幅・高さの何倍か。画面に掛かっていれば 0） */
    const dist = new Map<string, number>();
    if (near) {
      const v = nearView();
      const ppuNow = sN() * res;
      for (const c of things.children) {
        if (!(c instanceof Sprite) || !c.visible) continue;
        const url = srcUrl.get(c.texture.source);
        if (!url) continue;
        const lo = loTex.get(url);
        if (lo && (lo.f / (kOf.get(url) ?? 1)) * MD_SLACK >= ppuNow) continue;
        const tw = c.texture.width * Math.abs(c.scale.x);
        const th = c.texture.height * Math.abs(c.scale.y);
        const x0 = c.x - tw * (c.scale.x < 0 ? 1 - c.anchor.x : c.anchor.x);
        const y0 = c.y - th * c.anchor.y;
        const dx = Math.max(v.x0 - (x0 + tw), x0 - (v.x0 + v.w), 0) / v.w;
        const dy = Math.max(v.y0 - (y0 + th), y0 - (v.y0 + v.h), 0) / v.h;
        const d = Math.max(dx, dy);
        if (d <= SHARP_KEEP && d < (dist.get(url) ?? Infinity)) dist.set(url, d);
      }
    }
    /* 差し替え済みの建物を少し近く数える（上限の境で、読んでは捨てるのをくり返さない） */
    for (const [u, d] of dist) if (hiTex.has(u)) dist.set(u, d - 0.2);
    /* 枚数と、開いた大きさの合計の両方で止める（建物は大きいもので1枚 22MB あり、枚数だけでは記憶の予算を超える） */
    let room = spec.sharpBytes;
    const order: [string, number][] = [];
    for (const e of [...dist.entries()].sort((a, b) => a[1] - b[1])) {
      room -= mdOf(e[0])?.bytes ?? 0;
      if (order.length >= spec.sharp || (room < 0 && order.length)) break;
      order.push(e);
    }
    const keep = new Set(order.map(([u]) => u));
    for (const url of [...hiTex.keys()]) if (!keep.has(url)) blunt(url);
    if (sharping) return;
    const next = order.find(([u, d]) => d <= SHARP_IN && !hiTex.has(u));
    if (next) sharpen(next[0]);
  }

  /*
   * **手前の木・家に隠れた主人公は、透けた写しを上に重ねて見せる**（建物は透かさない）。
   * 前は、足元の線が主人公より手前で背の高い絵の矩形が主人公の矩形に掛かるものを、みな 0.45 へ透かしていた（銅像の橋の前で
   * イトスギの陰に主人公がほぼ隠れていた。第3周・デザインの中）。建物の後ろの路地に入ると、手前の家・屋根・窓が何枚も
   * 半透明で重なって崩れ、主人公に掛からない木の矩形まで透けた（受入の審査 2026-12-16 `phone-story-c3-cook-band`・
   * `-near`・`phone-existing-cross`）。いまは絵の濃さを動かさず、主人公と同じ姿の写し（`xray`。物より上・印より下）を
   * `XRAY_A` の濃さで重ね、まわりに明るい輪郭を出す。見えている所では写しが本体とぴったり重なるので変わらず、隠れた所だけが透けて見える。
   * 近景だけ。掛かるかは、足元の線が手前・背 48 以上・濃さが半分以上の物の、絵の濃い所が、主人公の姿の点に掛かるかで見る（`hiddenBehind`）。
   * 濃さだけで見せると、0.55 では屋根や葉の模様に溶け、0.82 では壁の表に貼り付いて、建物の前に居るように見えた。奥に居ると分かる
   * 薄さにして、どこに居るかは輪郭で見せる（レビュー 2026-12-23。自動で歩く道は、そもそも隠れる所を避ける。`freshShade`）
   */
  const XRAY_A = 0.34;
  /** 隠れているときに姿のまわりへ出す、明るい輪郭の濃さと太さ（ワールド単位） */
  const RIM_A = 0.9;
  const RIM_W = 1.7;
  /**
   * 姿の絵の1コマ → 輪郭だけの絵（姿の外へ `RIM_W` ふくらませて、姿の形を抜いた白）。隠れた時に要るコマだけ作る。前は歩く絵・
   * 遊びの姿の台紙1枚ぶんをまとめて作り、キャンバスと絵の置き場を台紙と同じだけ（遊びの姿で 5〜7MB）もう1つ使っていた
   */
  const rims = new Map<Texture, Texture | null>();
  function rimOf(t: Texture, k: number): Texture | null {
    let rim = rims.get(t);
    if (rim === undefined) {
      rim = null;
      const src = t.source;
      const img = src.resource as CanvasImageSource | undefined;
      const r = src.resolution;
      const w = Math.round(t.frame.width * r);
      const h = Math.round(t.frame.height * r);
      if (img && w && h) {
        try {
          const cv = document.createElement("canvas");
          cv.width = w;
          cv.height = h;
          const c = cv.getContext("2d")!;
          const d = Math.max(1, RIM_W / k);
          const put = (x: number, y: number) => c.drawImage(img, t.frame.x * r, t.frame.y * r, w, h, x, y, w, h);
          for (let i = 0; i < 12; i++) put(Math.cos((i / 6) * Math.PI) * d, Math.sin((i / 6) * Math.PI) * d);
          c.globalCompositeOperation = "source-in";
          c.fillStyle = "#fff6e0";
          c.fillRect(0, 0, w, h);
          c.globalCompositeOperation = "destination-out";
          put(0, 0);
          /* 近景でだけ、姿の絵とほぼ同じ大きさか大きく映す。縮めた段は要らない */
          rim = new Texture({ source: new CanvasSource({ resource: cv, resolution: r }) });
          sendOnly(rim, cv);
        } catch {
          /* 描けない絵（画素を手放したもの）は、輪郭なしで透けた写しだけ */
        }
      }
      rims.set(t, rim);
    }
    return rim;
  }
  /** 輪郭の絵を手放す（`src` を渡せば、その台紙のコマの分だけ）。次に隠れたときに作り直す */
  function dropRims(src?: Texture["source"]) {
    for (const [t, rim] of [...rims]) {
      if (src && t.source !== src) continue;
      if (rim && xrim.texture === rim) {
        xrim.texture = Texture.EMPTY;
        xrim.visible = false;
        rimFor = null;
      }
      rims.delete(t);
      rim?.destroy(true);
    }
  }
  /** 主人公の体のまん中の高さ（足元から） */
  const BODY_MID = 32;
  /**
   * 手前に来たら主人公を隠す絵（背のある家・木・名所）の、透けたふちを除いた芯。隠さない物は null。
   * 絵のふちは透けている（木の枝・屋根のわき）ので、箱のままで見ると、見えているのに隠れたことになる
   */
  function coreOf(c: Container): { x0: number; y0: number; x1: number; y1: number } | null {
    const b = c instanceof Sprite ? boxOf(c) : null;
    if (!b) return null;
    const tw = b.x1 - b.x0;
    return { x0: b.x0 + tw * 0.14, y0: b.y0 + (b.y1 - b.y0) * 0.1, x1: b.x0 + tw * 0.86, y1: b.y1 };
  }
  /** 絵の箱（背のある、見えている絵だけ） */
  function boxOf(c: Sprite): { x0: number; y0: number; x1: number; y1: number } | null {
    if (!c.visible || c.alpha < 0.5) return null;
    const tw = c.texture.width * Math.abs(c.scale.x);
    const th = c.texture.height * Math.abs(c.scale.y);
    if (th < 70 || tw < 30) return null;
    const x0 = c.x - tw * (c.scale.x < 0 ? 1 - c.anchor.x : c.anchor.x);
    const y0 = c.y - th * c.anchor.y;
    return { x0, y0, x1: x0 + tw, y1: y0 + th };
  }
  /**
   * 絵の濃い所の升（横縦 `COVER_N` 等分。1＝向こうが見えない）。絵ごとに1回だけ作る。
   * 絵の矩形で見ると、屋根の肩や枝の外の透けた角に掛かっただけで「隠れた」になり、見えている主人公に輪郭が付いた
   */
  const COVER_N = 32;
  const covers = new Map<string, Uint8Array>();
  function coverOf(t: Texture): Uint8Array | null {
    /* 橋は1枚の絵を手前と奥に切って置くので、切り口も鍵に入れる（細かい絵に替わっても割合は同じ） */
    const key = `${srcUrl.get(t.source) ?? t.source.uid}:${(t.frame.x / t.source.width).toFixed(2)}:${(t.frame.y / t.source.height).toFixed(2)}`;
    const had = covers.get(key);
    if (had) return had;
    try {
      const cv = document.createElement("canvas");
      cv.width = cv.height = COVER_N;
      const c = cv.getContext("2d", { willReadFrequently: true })!;
      c.drawImage(t.source.resource as CanvasImageSource, t.frame.x * t.source.resolution, t.frame.y * t.source.resolution, t.frame.width * t.source.resolution, t.frame.height * t.source.resolution, 0, 0, COVER_N, COVER_N);
      const d = c.getImageData(0, 0, COVER_N, COVER_N).data;
      const out = new Uint8Array(COVER_N * COVER_N).map((_, i) => (d[i * 4 + 3] > 128 ? 1 : 0));
      cv.width = cv.height = 0;
      covers.set(key, out);
      return out;
    } catch {
      /* 細かい絵は、送ったあとに画素を手放している。次に写しへ戻ったときに作る */
      return null;
    }
  }
  /** 主人公の姿の中で見る点（足元から）。このうち `HIDE_AT` 点より多く、手前の絵の濃い所に隠れたら「隠れた」 */
  const BODY_PTS: [number, number][] = [-10, 0, 10].flatMap((x) => [-12, -22, -32, -42, -52].map((y): [number, number] => [x, y]));
  const HIDE_AT = 3;
  function hiddenBehind(): boolean {
    const ax0 = me.x - 16;
    const ax1 = me.x + 16;
    const ay0 = me.y - 62;
    const ay1 = me.y - 6;
    const under = new Set<number>();
    for (const c of things.children) {
      if (!(c instanceof Sprite) || !c.visible || c.alpha < 0.5 || c.zIndex <= me.y + 2) continue;
      const tw = c.texture.width * Math.abs(c.scale.x);
      const th = c.texture.height * Math.abs(c.scale.y);
      if (th < 48) continue;
      const x0 = c.x - tw * (c.scale.x < 0 ? 1 - c.anchor.x : c.anchor.x);
      const y0 = c.y - th * c.anchor.y;
      if (!(x0 < ax1 && x0 + tw > ax0 && y0 < ay1 && y0 + th > ay0)) continue;
      const cover = coverOf(c.texture);
      BODY_PTS.forEach(([px, py], i) => {
        const across = (me.x + px - x0) / tw;
        const u = c.scale.x < 0 ? 1 - across : across;
        const v = (me.y + py - y0) / th;
        if (u < 0 || v < 0 || u >= 1 || v >= 1) return;
        /* 濃さを測れない絵は、透けたふちを除いた芯で見る（`coreOf` と同じ割合） */
        if (cover ? cover[Math.floor(v * COVER_N) * COVER_N + Math.floor(u * COVER_N)] : u > 0.14 && u < 0.86 && v > 0.1) under.add(i);
      });
      if (under.size > HIDE_AT) return true;
    }
    return false;
  }
  xfig.alpha = xheld.alpha = XRAY_A;
  xrim.alpha = RIM_A;
  const RIM_KEEP_MS = 3000;
  let xrayAt = 0;
  function stepXray(dt: number) {
    const k = Math.min(1, dt * 10);
    /* 写しは体だけなので、手に物を持つ・腰かけているあいだは重ねない（手元の皿が、写しの体に覆われて見えなかった。立つ所は、体の見える
       所に決めてある） */
    const want = mode === "near" && !tr && avatar.visible && !core?.laden() && hiddenBehind() ? 1 : 0;
    xray.alpha += (want - xray.alpha) * k;
    if (want === 0 && (xray.alpha < 0.02 || core?.laden())) xray.alpha = 0;
    xray.visible = xray.alpha > 0;
    if (!xray.visible) {
      /* 物かげから出てしばらくたったら、輪郭の絵を手放す（次に隠れたとき、要るコマだけ作り直す） */
      if (rims.size && performance.now() - xrayAt > RIM_KEEP_MS) dropRims();
      return;
    }
    xrayAt = performance.now();
    xray.position.copyFrom(avatar.position);
    xbody.position.copyFrom(body.position);
    xbody.rotation = body.rotation;
    xbody.scale.copyFrom(body.scale);
    for (const [from, to] of [
      [fig, xfig],
      [held, xheld],
    ] as const) {
      to.visible = from.visible;
      if (!from.visible) continue;
      if (to.texture !== from.texture) to.texture = from.texture;
      to.anchor.copyFrom(from.anchor);
      to.scale.copyFrom(from.scale);
      to.position.copyFrom(from.position);
      to.rotation = from.rotation;
    }
    /* 輪郭（歩く絵は1枚の中の切り口が替わるので、切り口が替わったときだけ作る） */
    if (rimFor !== fig.texture) {
      rimFor = fig.texture;
      const rim = fig.texture === Texture.EMPTY ? null : rimOf(fig.texture, Math.abs(fig.scale.x));
      xrim.visible = !!rim;
      if (rim) xrim.texture = rim;
    }
    xrim.anchor.copyFrom(fig.anchor);
    xrim.scale.copyFrom(fig.scale);
    xrim.position.copyFrom(fig.position);
    xrim.rotation = fig.rotation;
  }

  /*
   * ---- 描く置き場（WebGL）を失ったとき ----
   * 失っているあいだに描くと、Pixi が無い置き場でシェーダを作ろうとして投げる（2026-12-22 の記録
   * `Argument 1 ('shader') to WebGL2RenderingContext.shaderSource must be an instance of WebGLShader`）。描かずに待ち、
   * 戻ったら描き直す。戻らなければ `guard.ts` の `watchLost` が呼び手に知らせ、呼び手が軽い段で作り直す（`begin.ts`）
   */
  let glDown = false;
  let threw = 0;
  const glLost = (e: Event) => {
    e.preventDefault();
    glDown = true;
  };
  const glBack = () => {
    glDown = false;
    /* 送ったあとに閉じた絵は、中身が無い。地面は読み直し、細かい建物は小さい写しへ戻す（`stepSharp` がまた読む） */
    for (const u of [...hiTex.keys()]) blunt(u);
    dropRims();
    groundBack();
  };
  canvas.addEventListener("webglcontextlost", glLost);
  canvas.addEventListener("webglcontextrestored", glBack);
  function draw() {
    if (glDown) return;
    try {
      renderer.render(stage);
      threw = 0;
    } catch (e) {
      const gl = (renderer as unknown as { gl?: WebGLRenderingContext }).gl;
      if (gl?.isContextLost?.()) {
        glDown = true;
        return;
      }
      /* 1回だけなら次のフレームで描けることがある。続けて投げたら、作り直してもらう */
      if (++threw < 3) return;
      if (threw === 3 && opts.onStuck) opts.onStuck();
      else throw e;
    }
  }

  /** 遊びながら段を上げ下げする係（`tier.ts`）。ふつうのキャンバスの段・段を決め打ちした確かめでは使わない */
  const governor = poster || spec.canvas || opts.pinned ? null : makeGovernor(tier);
  /**
   * 画布の大きさ・細かさを替えることになっているか。**画布は寸法を書き換えると、次に描くまで真っ黒になる**ので、
   * 替える所（枠の大きさ・段）は印だけ付け、`fitCanvas` を描く直前に呼んで、同じコマの中で必ず描く
   * （前は枠の変わり目と段の上げ下げでその場で替えていて、「島を歩く」を押すたびに島が 0.2〜0.4 秒、混んだ端末では
   * 1 秒近く真っ黒になった。記録 #425）
   */
  let refit = false;
  /** いまの画布の寸法 */
  let fitW = vw();
  let fitH = vh();
  function fitCanvas() {
    if (!refit || glDown) return;
    refit = false;
    fitW = vw();
    fitH = vh();
    renderer.resize(fitW, fitH, res);
  }
  /** 確かめの道具が頼んだ段（見わたす・もどるの途中で必ず1回替えて、途中のコマを撮る。`tools/sprites/game_flip.mjs`） */
  let askTier: Tier | null = null;
  function setTier(t: Tier) {
    if (t === tier) return;
    tier = t;
    spec = TIERS[t];
    res = resOf();
    refit = true;
    showFolk();
    opts.onTier?.(t);
  }

  /** `force` は、枠の大きさが替わったコマ（下の `ResizeObserver`）。描くのを飛ばさない */
  function frame(now: number, force?: unknown) {
    if (!alive || !running) return;
    const must = force === true;
    /* 「島を歩く」を押した直後は、押した見た目を先に出すため、島の描き直しを飛ばす（`hold.ts`） */
    if (!poster && !must && hold.until > now) {
      last = now;
      raf = requestAnimationFrame(frame);
      return;
    }
    /* 段の描く回数の上限（30 回/秒の段は、1つおきに飛ばす） */
    if (!poster && !must && spec.fps && now - last < 1000 / spec.fps - 6) {
      raf = requestAnimationFrame(frame);
      return;
    }
    frameNo++;
    const began = performance.now();
    const gap = now - last;
    /* 描く間が空いても、歩く速さは変えない（前は 0.05 秒で頭打ちで、毎秒 10 回しか描けない端末では半分の速さでしか歩けなかった）。
       当たりは小さい歩みで見るので、歩くのと住人は 0.05 秒ずつに割って進める */
    const dt = Math.max(0, Math.min(0.25, gap / 1000));
    const parts = Math.max(1, Math.ceil(dt / 0.05));
    last = now;
    const t = now / 1000;
    if (!poster) {
      for (let i = 0; i < parts; i++) {
        stepMe(dt / parts);
        stepFolk(dt / parts, t);
        stepFolkPets(dt / parts);
      }
      stepWalkers(dt);
      stepNpc(dt);
      stepFocus();
      stepBuild(dt, t);
      stepShow(dt);
      stepRide(dt);
      stepCloth(dt);
      stepSnowSlide(dt);
      stepFlies(dt);
      stepShake(dt);
      stepCatches(dt);
      stepXray(dt);
      tellMove(now);
      /* 押しっぱなしの向きは、島が画面の外へ出たら捨てる（ホイールで送った・キーの押し上げを画面の外で離した） */
      if (keys.size && (tick & 7) === 0 && !hostOnScreen()) keys.clear();
    } else {
      stepMe(0);
    }

    /* 近景のカメラ: 主人公（会話中は2人のまん中）を追い、足元は持ち上げ・会話の割合へ。見わたしのあいだは追わない（G-144） */
    if (!poster && mode === "near" && !tr && !looking) {
      const k = 1 - Math.exp(-dt * 12);
      const gx = talkF ? (me.x + talkF.x) / 2 : me.x;
      const gy = talkF ? (me.y + talkF.y) / 2 : me.y;
      /* 相手が離れて立っているとき（続きから始めた所で、案内鳥の最初の話が始まった）は、相手が画面から出ない所まで寄せる */
      const within = (v: number, at: number, r: number) => Math.max(at - r, Math.min(at + r, v));
      const ax = talkF ? within(gx, talkF.x, (vw() / sN()) * 0.3) : gx;
      const ay = talkF ? within(gy, talkF.y, (vh() / sN()) * 0.2) : gy;
      cam.x += (ax - cam.x) * k;
      cam.y += (ay - cam.y) * k;
      if (Math.abs(ax - cam.x) < 0.3 && Math.abs(ay - cam.y) < 0.3) {
        cam.x = ax;
        cam.y = ay;
      }
      const goal = footGoal();
      foot += (goal - foot) * (1 - Math.exp(-dt * 6));
      if (Math.abs(goal - foot) < 1e-4) foot = goal;
    }
    stepPlans();
    const v = viewNow(now);
    const W = vw();
    const s = W / v.w;
    lastView = v;
    lastS = s;
    stepFine(v, now);
    stepSharp(now);
    stepSnow(dt, W, vh());
    world.scale.set(s);
    /* 近景で止まっているときだけ画素にそろえる（絵がにじまない）。全景と切り替えの途中はそろえない
       （引きの解の中心と ±0.5 単位で合わせるため。0.4px/単位では 1px が 2.5 単位になる） */
    const snap = !poster && mode === "near" && !tr && !show && !core?.shooting() && peekS === null;
    const px = -v.x0 * s;
    const py = -v.y0 * s;
    world.position.set(snap ? Math.round(px * res) / res : px, snap ? Math.round(py * res) / res : py);

    /* 用事の印（半秒に1回見れば足りる） */
    if ((tick++ & 15) === 0 && view) {
      const sn = serverNow();
      for (const st of stoves.values()) {
        const busy = !!st.open && st.endsAt !== null;
        const done = busy && st.endsAt! <= sn;
        st.bubble.visible = done && st.bubbleDish.texture !== Texture.EMPTY;
        st.smoke.visible = busy && !done;
      }
      /* 畑の育ちは時刻で進む（口は書かない。G-91）。段が替わった区画だけ描き直す */
      for (const b of beds.values()) if (b.look === "open" && b.job && farmStage(b.job, sn) !== b.stage) drawBed(b, sn);
      const cur = view.errand;
      const back = !!cur && cur.endsAt <= sn;
      /* 出かけた・帰ってきたの変わり目で、乗り物を動かす（はじめに見たときは動かさない） */
      if (lastErrand !== undefined && !reduced?.matches) {
        if (cur && !lastErrand && !back) startRide("depart", cur.tier ?? "s");
        else if (cur && back && lastErrand && !lastBack) startRide("arrive", cur.tier ?? "s");
      }
      lastErrand = cur;
      lastBack = back;
      /* 乗るまでは止まり木に、降りるまでは帰ってきた小鳥を出さない */
      const boarding = ride?.kind === "depart" && ride.t < RIDE_BOARD;
      const riding = ride?.kind === "arrive" && ride.t < RIDE_BOARD;
      if (birdHome) birdHome.visible = !cur || boarding;
      if (birdBack) birdBack.visible = back && !riding;
      birdBubble.visible = back && !riding;
    }
    for (const b of beds.values()) if (b.bubble.visible) b.bubble.pivot.y = Math.sin(t * 3 + b.x * 0.05) * 3;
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

    /* 案内の矢印（近景だけ。全景では HTML の輪が出す。札は島の上に貼らない） */
    const sa = signAlphaNow(now);
    const g = view?.guide ? spotOf(view.guide) : null;
    guideMark.visible = !!g && focus !== g.id && sa > 0;
    guideMark.alpha = sa;
    if (g) guideMark.position.set(g.x, (markY.get(g.id) ?? g.y - 150) + Math.sin(t * 4) * 6);
    drawRoute(t, lastView);
    /* 島の中の遊び（窓と倍率が決まったあと、描く前。上に重ねる部品も、同じコマの位置で動く） */
    core?.frame(dt, now);

    /* 押した印 */
    if (rippleT < 1) {
      rippleT = Math.min(1, rippleT + dt * 2.2);
      ripple.visible = true;
      ripple.alpha = 0.85 * (1 - rippleT);
      ripple.scale.set(((10 + rippleT * 22) / 32) * MARK_K, ((4 + rippleT * 9) / 32) * MARK_K);
    } else ripple.visible = false;

    /* 別の面へ出ていくあいだは絵だけ描かない（動き・選ばれた物は上で進めてある。`hold.ts` の `paint`） */
    if (poster || !(paint.until > now)) {
      fitCanvas();
      draw();
    }
    /* 描けなくて作り直してもらった（この描き手はもう片づいている） */
    if (!alive) return;

    /* 切り替えの終わり（描いたあとで知らせる。動きを減らす設定では、頼まれた次の1フレームで終わる） */
    if (tr && (tr.T === 0 || now - tr.t0 >= tr.T)) {
      const m = tr.target;
      tr = null;
      ev.onMode(m, "end");
    }

    if (poster) {
      if (!ready && lookReady && viewReady) {
        posterUrl = canvas.toDataURL("image/png");
        ready = true;
        ev.onReady();
      }
    } else if (!ready && !glDown && ((viewReady && lookReady) || now - born > (lookReady ? READY_MAX_MS : HERO_MAX_MS))) {
      /* 描き終わり＝かまど・予定地・遊ぶ人の姿まで届いたところ。届かなくても、待つのは上限まで。描く置き場を失っているあいだは、
         1枚も描けていないので「描けた」にしない（表紙の1枚が先に消えて、何も無い画面になる） */
      ready = true;
      ev.onReady();
    }
    if (askTier !== null) {
      setTier(askTier);
      askTier = null;
    } else if (governor && ready && !tr) {
      const t2 = governor.frame(now, gap, performance.now() - began);
      if (t2 !== null) setTier(t2);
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
  /* 描き始めを早めるため、60px 手前から「見えている」とする（キーはこれで決めない。`hostOnScreen`） */
  const io = new IntersectionObserver(
    ([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) run();
      else stop();
    },
    { rootMargin: "60px" },
  );
  if (!poster) io.observe(host);
  /**
   * 裏へ回ったら、いま映っている分のほかの地面の板と、細かい建物の絵を手放す（裏のページは、記憶を多く持つものから
   * 端末に片づけられる。戻ったときに読み直されて表紙に戻るのを減らす）。戻れば、映る分から読み直す
   */
  function trim() {
    for (const [k, f] of [...fineTiles.entries()]) if (f.used < last) fineDrop(k);
    for (const url of [...hiTex.keys()]) blunt(url);
  }
  const vis = () => {
    if (!document.hidden) return run();
    stop();
    if (!poster) trim();
  };
  document.addEventListener("visibilitychange", vis);
  /* 電波が戻った・画面に戻った: 読めなかった絵と地面を、待たずに読み直す */
  const again = () => {
    if (gone || document.hidden) return;
    late.now();
    tileFail.clear();
    if (groundLost) groundRead();
  };
  if (!poster) {
    window.addEventListener("online", again);
    document.addEventListener("visibilitychange", again);
  }

  /* 大きさが変わったら描き直す（向き・アドレスバー・キーボード）。 */
  const ro = new ResizeObserver(() => {
    if (poster) return;
    refit = true;
    /* 端末を回した・枠が全画面になったコマの中で描き直す。次のコマまで待つと、前の寸法の絵が左上に残り、残りが海の色だけになる
       （この受け手は、画面に出る直前に呼ばれる） */
    if (!running || glDown || (vw() === fitW && vh() === fitH)) return;
    cancelAnimationFrame(raf);
    frame(performance.now(), true);
  });
  ro.observe(host);
  lastView = viewNow(performance.now());
  lastS = vw() / lastView.w;
  if (poster) setLook({ kind: "ayato" });

  /* 確かめる道具の口（モックサーバーのときだけ。interaction.md 7.2 の受け入れを測る） */
  if (probe) {
    (window as unknown as { __gameCam?: unknown }).__gameCam = {
      /** いま描いている視野・倍率・段・足元の割合 */
      get: () => ({
        ...lastView,
        s: lastS,
        cx: lastView.x0 + lastView.w / 2,
        cy: lastView.y0 + lastView.h / 2,
        foot,
        mode,
        moving: !!tr,
        zooming: !!zt,
        tier,
        W: vw(),
        H: vh(),
        far: farOut(),
        given: !!far,
        focus,
        talking: !!talkF,
      }),
      /** 描く段を替える（遊びながら替わるのと同じ所＝1コマ描いたあとで替わる） */
      tier: (t: Tier) => (askTier = t),
      /** 引きの解を渡す（島の枠が渡すのと同じ口） */
      setFar: (out: FarOut) => (far = out),
      /** 島の外形だけを差し替えて引きを解く（並びの正本 layout.json の外形で、倍率と中心を確かめるため） */
      solveFar: (box?: Rect) => {
        farInput ??= farIn(def);
        return farLayout(box ? { ...farInput, box } : farInput, vw(), vh());
      },
      trail: () => trail.map((x) => ({ ...x })),
      /** 遊び場の鍵 → その物の足元と背（ワールド単位） */
      place: (id: string) => placeOf(id),
      /** 世界の点 → 枠の中の px */
      toScreen: (x: number, y: number) => ({ x: (x - lastView.x0) * lastS, y: (y - lastView.y0) * lastS }),
      folk: () => folk.filter((f) => f.box.visible).map((f) => ({ icon: f.icon, x: f.x, y: f.y, talk: f.talk })),
      /** いま描いているほかの人（近景だけ。足元のワールド座標。`walkers.ts` の印から作った姿） */
      others: () => [...walkers.values()].filter((v) => v.box.visible).map((v) => ({ icon: v.icon, x: v.box.x, y: v.box.y })),
      /** ほかの人が連れて描いているペット（Ver.4 の島だけ。足元のワールド座標と、連れている人の足元） */
      otherPets: () =>
        [...walkers.values()]
          .filter((v) => v.pet?.box.visible && v.pet.walk.length)
          .map((v) => ({ icon: v.icon, pet: v.pet!.id, x: v.pet!.x, y: v.pet!.y, by: { x: v.x, y: v.y } })),
      /** いまの行き方の行き先（足あとの先。引いていなければ null） */
      route: () => (route ? { id: route.id, x: route.x, y: route.y } : null),
      /** 連れているペットの足元（ワールド単位）。連れていなければ null */
      pet: () => (pet.id && petBox.visible ? { id: pet.id, x: pet.x, y: pet.y } : null),
      /** 建物の絵の細かさ: 細かい絵（中くらいの写しか元の絵）に差し替えた道・読んでいる数・写しで描いている数（`stepSharp`） */
      sharp: () => ({
        hi: [...hiTex.entries()].filter(([, v]) => v).map(([k]) => k),
        loading: [...hiTex.values()].filter((v) => !v).length,
        lo: loTex.size,
      }),
      /** 予定地のいまの姿（null は描いていない。Ver.4 の島の置かれていない予定地は雪のまま。Q1-2） */
      plots: () => [...plots.entries()].map(([id, pl]) => ({ id, stage: pl.stage, kit: pl.kit.visible })),
      /** 置き物の前後（物ごとの足元の線・いまの zIndex・作り直す前の zIndex・枠の中の矩形） */
      things: () => {
        const out: { label: string; kind: string; z: number; sort: number; legacy: number | null; b: number[] }[] = [];
        for (const c of things.children) {
          const m = metas.get(c);
          if (!m || !c.visible || c.alpha < 0.05) continue;
          const b = c.getBounds();
          if (b.width < 1 || b.height < 1) continue;
          out.push({ label: m.label, kind: m.kind, z: c.zIndex, sort: m.sort(), legacy: m.legacy ? m.legacy() : null, b: [b.x, b.y, b.x + b.width, b.y + b.height] });
        }
        return out;
      },
    };
  }
  /* 島の中の遊びの差し込み口（Ver.4 の島だけ。誰も使わないあいだは何もしない） */
  const openCore = () => {
    if (!opts.v4 || poster) return;
    core = makeCore4({
      under,
      things,
      over,
      avatar,
      body,
      held,
      posed: () => isAyato && !!poses,
      me,
      folk: () => folk.filter((f) => f.box.visible && !f.keeper && !f.talk).map((f) => ({ id: f.icon, x: f.x, y: f.y })),
      rect: () => ({ ...lastView, s: lastS }),
      size: () => ({ w: vw(), h: vh() }),
      world: WORLD,
      near: sN,
      free: () => mode === "near" && !tr && !looking && !show && peekS === null,
      busy: () => paused || !!talkF,
      lite: () => tier >= 2,
      calm: () => !!reduced?.matches,
      insets: routeInsets,
      plan,
      goTo,
      halt: stopInput,
      face,
      figure: () => (figure ? { w: figure.w, h: figure.h } : { w: AVATAR_H * AYATO_ASPECT, h: AVATAR_H }),
      load: need,
      el: host,
      canvas,
      walkSpeed: WALK_SPEED,
    });
  };
  openCore();
  /* 作り直したときは、近景のまま始める（全景から降り直さない） */
  if (opts.start?.near) setMode("near", { instant: true });
  run();
  /* 作り終えた。待たせていた絵の続きを、割れ目が無かった頃と同じ順で動かす */
  buildGate = null;
  openGate();

  return {
    setView: applyView,
    setLook,
    setSelf(icon) {
      selfIcon = icon;
      showFolk();
    },
    setHeld(m, pets) {
      for (const f of folk) {
        if (f.keeper) continue;
        const pet = walkerPets ? (pets?.get(f.icon) ?? null) : null;
        if (pet !== (f.pet?.id ?? null)) setWalkerPet(f, pet, 1);
        const h = m.get(f.icon) ?? null;
        if (sameHeld(h, f.heldData)) continue;
        f.heldData = h;
        layoutFolkHeld(f);
      }
    },
    setPaused(p) {
      paused = p;
      if (p) stopInput();
    },
    walkTo,
    setRoute,
    hud(on) {
      hudOn = on;
    },
    walkRoute,
    tapAt,
    setMode,
    setFar(out) {
      far = out;
    },
    setZoom,
    talk,
    harvestFx,
    unveil,
    where: () => ({ x: me.x, y: me.y, mode, ready, s: lastS, look: lookSrc, cam: { x: cam.x, y: cam.y }, looking }),
    setWalkers,
    pose: () => ({ x: me.x, y: me.y, dir: me.dir, left: me.left, walking: me.walking, mode: tr ? (tr.target as Mode) : mode }),
    setSpots,
    setHush: (ids) => void (hushed = new Set(ids)),
    gatherFx,
    stage: () => core?.open() ?? null,
    peek(x, y, s) {
      me.x = x;
      me.y = y;
      me.target = null;
      me.path = [];
      me.arrive = null;
      cam.x = x;
      cam.y = y;
      peekS = s;
    },
    posterPng: () => posterUrl,
    destroy() {
      alive = false;
      gone = true;
      stop();
      core?.destroy();
      core = null;
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("online", again);
      document.removeEventListener("visibilitychange", again);
      if (groundTry) clearTimeout(groundTry);
      late.stop();
      canvas.removeEventListener("webglcontextlost", glLost);
      canvas.removeEventListener("webglcontextrestored", glBack);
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
      for (const el of [surface, stickEls.base]) {
        el.removeEventListener("touchstart", noTouch);
        el.removeEventListener("touchmove", noTouch);
      }
      window.removeEventListener("pointerup", stickUp);
      window.removeEventListener("pointercancel", stickUp);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      if (probe) delete (window as unknown as { __gameCam?: unknown }).__gameCam;
      /* 失った置き場の片づけは投げることがある。何が投げても、画布は外し、記憶は返す */
      canvas.remove();
      for (const f of [() => stage.destroy({ children: true }), ...[...fineTiles.values()].map((f) => () => f.t.destroy(true)), ...owned.map((t) => () => t.destroy(true)), () => dropRims(), () => renderer.destroy()]) {
        try {
          f();
        } catch {
          /* 次の片づけへ */
        }
      }
      canvas.width = canvas.height = 0;
    },
  };
}
