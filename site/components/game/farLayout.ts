/**
 * **全景の並べかた（カメラ・札・HUD の箱）。**（interaction.md 1.4・1.6・1.11・2章、`docs/island-game.md` G-82・G-83）
 *
 * 全景は島の上に据えたカメラで、9つの入口の家と札がぜんぶ入る大きさ。札は画面に固定した HTML。
 * ここは「枠の大きさと HUD の箱から、カメラの中心・倍率と、札の矩形を解く」だけの純関数で、
 * 3か所が同じ答えを読む——描画の前の小さな `<script>`（`farBoot`）・起きたあとの島の枠
 * （`GameLive.tsx`。実測の HUD で解き直す）・描き手（`scene.ts` の `setFar`）。
 *
 * ## `farLayout`・`farCss`・`bootMain` は外の名前を1つも読まない
 *
 * 描画の前の `<script>` は、この3つの関数の字（`toString()`）をそのまま焼く。関数の中から import した名前・
 * このモジュールの定数・ほかの関数を読むと、焼いた字の中で名前が無くなって壊れる（本番の圧縮で名前が替わっても同じ）。
 * 数は全部 `FarIn.k`（`layout.ts` の1か所の定数を `farIn()` が詰める）で受け取り、補助の関数は本体の中に書く。
 * ビルドが外の補助を差し込む書きかた（展開 `...`・配列の分割代入・`for…of`）と、古い端末が読めない `?.` `??` も使わない。
 * 閉じているかは `tools/sprites/gamecheck-C.mjs` が、書き出した HTML の字を `new Function` で起こして毎回確かめる。
 *
 * ## 2つだけ、型に無い数を字で持つ
 *
 * 広い枠で島の左端を看板の右から 60px 戻す量（看板の絵は右に透けた余白を持つ）と、札の引き出し線の色。
 * 前者は `FarK` に欄が無い（契約の型）ので、`layout.json` の決め（camera.far.rules.wide）の数をここに置いた。
 */

import { PLACES } from "@/components/island/layout";
import {
  FAR_EDGE,
  FAR_MARGIN,
  FAR_MIN,
  FAR_MIN_PHONE,
  FAR_NUDGE,
  FAR_PLATE,
  FAR_WEST_LEAN,
  PHONE_MAX,
  PLATE_H,
  SIGN_PX_FAR,
} from "./layout";
import type { HouseDef, IslandDef, PosterDef, Rect } from "./islands/types";

/** HUD の箱の名前（interaction.md 1.6 の表の行） */
export type HudKey = "logo" | "say" | "today" | "menu" | "islandMap" | "walk" | "tonight";
/** HUD の箱（枠の左上からの px の [左, 上, 右, 下]）。出していない箱は無い */
export type Hud = Partial<Record<HudKey, Rect>>;

/** `farLayout` が読む数。`layout.ts` の定数を `farIn()` が名前のまま詰める */
export type FarK = {
  PHONE_MAX: number;
  FAR_MIN: number;
  /** 街がスマホの横幅に入らない島で、入るまで引く下限（無ければ `FAR_MIN` より引かない） */
  FAR_MIN_PHONE?: number;
  FAR_MARGIN: number;
  FAR_WEST_LEAN: number;
  FAR_EDGE: number;
  SIGN_PX_FAR: { phone: number; wide: number; floor: number };
  PLATE_H: { phone: number; wide: number };
  FAR_PLATE: {
    minW: number;
    pad: number;
    tapH: number;
    gap: number;
    hudGap: number;
    edge: number;
    artGap: number;
    lift: number;
    maxLead: number;
    /** 札が、どの絵にも掛からない所を探してよい長さ（px）。これより遠くへは逃がさず、札の無い建物の屋根に掛ける */
    nearLead: number;
    /** 近くに空きが無いとき、ほかの札の付いた家の絵に掛けてよい深さ（px） */
    artLap: number;
    /** 札と、指す家の絵の間がこれより開いたら、字を小さくして置き直す（px） */
    stray: number;
    leadLine: number;
    placePx: number;
    placeH: number;
  };
  FAR_NUDGE: { step: number; max: number };
};

/**
 * 入口の家1軒（R-20 の順）。art は家の絵の矩形（ワールド単位）。`mute` は名前の札を出さない軒（看板の無い軒。家の絵が押せる面）で、
 * 札の置き場を取らない（見えない札のために、見える札の字を小さくしたり、遠くへ逃がしたりしない）
 */
export type FarHouse = { id: string; label: string; x: number; y: number; h: number; art: Rect; anchor: "roof" | "below"; mute?: boolean };
/**
 * 札の当たりの相手（遊びの場所・予定地・ツリー・初日から在る橋）。art はワールド単位。
 * 絵が届いたら art.json の w・h・anchor から出す（layout の仮の矩形と違うことがある。例: 町の木の橋は
 * layout_check.py が背 76 単位（artW+14）で数え、目録 assets.json は背 92）
 *
 * 読みかたの決め（型は契約のまま、id と label で分ける）:
 * - `kind: "play"` で `label` の在るもの = 遊びの場所（小さい札を出す・押せば近景でその前に降りる）
 * - `kind: "plot"` で id が `reserved:` で始まるもの = 空き地。まだ描かないので札は避けないが、
 *   広い枠のカメラでは HUD の下に入れない（`layout.json` の検査と同じ相手）
 */
export type FarOther = { id: string; kind: "play" | "plot" | "tree" | "bridge"; art: Rect; label?: string };

export type FarIn = {
  k: FarK;
  /** 島の外形（ワールド単位） */
  box: Rect;
  /** スマホで西へ寄せる上限（単位。`IslandDef.far.westLean`） */
  lean: number;
  houses: FarHouse[];
  others: FarOther[];
};

/** 解いた札1枚。rect は枠の左上からの px。lead は札のまん中から家の札の点までの長さ（px） */
export type FarPlate = { id: string; kind: "door" | "place" | "edge"; rect: Rect; lead: number; forced?: boolean; mute?: boolean };

export type FarOut = {
  /** カメラの中心（ワールド単位）と倍率（px/単位）。世界→画面は sx = (x − cx)·s + W/2、sy = (y − cy)·s + H/2 */
  cx: number;
  cy: number;
  s: number;
  /** 入口の札の字（px） */
  font: number;
  /** 解くのに使った HUD の箱（実測を渡したときはそれ、無ければ 1.6 の表） */
  hud: Hud;
  plates: FarPlate[];
};

/** 最初の1枚が写しているワールドの窓（`PosterDef` の数だけ。CSS で置く） */
export type PosterBox = { x0: number; y0: number; w: number; h: number };
/** 描画の前の `<script>` に焼く、`FarIn` のほかの数 */
export type FarBootX = {
  /** スマホ（幅 430 まで）と、それより広い画面の1枚 */
  posters: { phone: PosterBox; wide: PosterBox } | null;
  /**
   * 1.6 の表のうち、この面に無い HUD の箱。章の島の面は看板の一言の板と今日の島が無い
   * （ロゴの箱には章の名前の札が座る。interaction.md 1.6）。表紙では「島を歩く」が「今夜の配信」の箱の中に座るので `walk` を、
   * 章の島では `tonight` を落とす
   */
  drop: HudKey[];
};

/**
 * 描画の前の `<script>` が残す、閉じた関数と数（`window.__giFar`）。`GameLive` は起きたあとの解き直しにこれを使う。
 * 島の枠から `farLayout.ts` を import すると、`farIn` の読む島の定義と料理の表まで最初の読み込みに乗るため
 */
export type FarBoot = { F: typeof farLayout; C: typeof farCss; I: FarIn; X: FarBootX };

/**
 * 全景を解く。**外の名前を読まない閉じた関数**（頭のコメント）。
 * hud を渡さなければ 1.6 の表の箱で解く（眠りの1回）。guide は案内の行き先（遊びの場所の鍵。ふちの札に使う）
 */
export function farLayout(inp: FarIn, W: number, H: number, hud?: Hud | null, guide?: string | null): FarOut {
  var k = inp.k;
  var P = k.FAR_PLATE;
  var phone = W < k.PHONE_MAX;

  /* 1.6 の表（CSS と同じ数）。実測が届くまでの箱 */
  function table(): Hud {
    var t: Hud = {};
    if (phone) {
      t.logo = H < 560 ? [0, 0, 140, 74] : H < 700 ? [0, 0, 200, 98] : [0, 0, 250, 122];
      if (H >= 700) t.say = [0, 122, 284, 178];
      else if (H >= 560) t.say = [0, 98, 276, 132];
      /* 全景には時計（メニュー）も今日の島も無い（G-129・記録 #362）。ほかの島は右上の角、島を歩くは下のまん中 */
      t.islandMap = [W - 72, 0, W, 85];
      t.walk = [W / 2 - 116, H - 100, W / 2 + 116, H - 36];
      /* 表紙だけの「今夜の配信」の板（`hero.css` の `.hero-tn`。中の左下に「島を歩く」が座る。決定の記録 0146） */
      t.tonight = H < 560 ? [8, H - 186, W - 8, H - 18] : H < 700 ? [8, H - 228, W - 8, H - 26] : [8, H - 262, W - 8, H - 36];
    } else {
      t.logo = H < 640 ? [0, 0, 156, 82] : [0, 0, 300, 146];
      if (H >= 640) t.say = [0, 146, 334, 218];
      t.islandMap = [W - 88, 0, W, 87];
      /* 島を歩くは広い枠でも下のまん中（記録 #362）。`gameisle.css` の広い枠の `.gi-walk` と同じ箱 */
      t.walk = [W / 2 - 130, H - 96, W / 2 + 130, H - 32];
      if (H < 520 || (W < 1024 && H < 640)) t.tonight = [W / 2 - 300, H - 74, W / 2 + 300, H - 14];
      else if (W < 1024) t.tonight = [W / 2 - 230, H - 256, W / 2 + 230, H - 30];
      else t.tonight = [W / 2 - 490, H - 144, W / 2 + 490, H - 32];
    }
    return t;
  }
  var box: Hud = hud || table();
  var huds: Rect[] = [];
  var hk: HudKey[] = ["logo", "say", "today", "menu", "islandMap", "walk", "tonight"];
  for (var hi = 0; hi < hk.length; hi++) {
    var hb = box[hk[hi]];
    if (hb) huds.push(hb);
  }

  /** 2つの矩形の間（重なっていれば負。layout_check.py の gap と同じ） */
  function gap(a: Rect, b: Rect): number {
    return Math.max(Math.max(b[0] - a[2], a[0] - b[2]), Math.max(b[1] - a[3], a[1] - b[3]));
  }
  function plateW(label: string, f: number): number {
    return Math.max(P.minW, label.length * f + P.pad);
  }

  /* 名前の札を出す軒が先、出さない軒（mute）があと。札を解くのは前の `houses` だけ */
  var houses: FarHouse[] = [];
  var muted: FarHouse[] = [];
  for (var qi = 0; qi < inp.houses.length; qi++) (inp.houses[qi].mute ? muted : houses).push(inp.houses[qi]);
  var others = inp.others;
  var bx = inp.box;
  var bw = bx[2] - bx[0];
  var bh = bx[3] - bx[1];
  var font = phone ? k.SIGN_PX_FAR.phone : k.SIGN_PX_FAR.wide;
  var ph = phone ? k.PLATE_H.phone : k.PLATE_H.wide;
  var s = k.FAR_MIN;
  var cx = 0;
  var cy = 0;

  function scr(r: Rect, x: number, y: number): Rect {
    return [(r[0] - x) * s + W / 2, (r[1] - y) * s + H / 2, (r[2] - x) * s + W / 2, (r[3] - y) * s + H / 2];
  }
  /** 札の既定の位置（2.1。屋根の 4px 上・足元の 4px 下）。画面の px */
  function home(h: FarHouse, x: number, y: number, f: number): Rect {
    var w = plateW(h.label, f);
    var mx = (h.x - x) * s + W / 2;
    var top = h.anchor === "roof" ? (h.y - h.h - y) * s + H / 2 - P.lift - ph : (h.y - y) * s + H / 2 + P.lift;
    return [mx - w / 2, top, mx + w / 2, top + ph];
  }
  /** 街の帯（1.4）: 見える札の既定の位置と、9軒＋ツリーの絵の外接矩形（ワールド単位）。bare は絵だけ */
  function town(bare?: boolean): Rect {
    var r: Rect = [Infinity, Infinity, -Infinity, -Infinity];
    function add(q: Rect) {
      r[0] = Math.min(r[0], q[0]);
      r[1] = Math.min(r[1], q[1]);
      r[2] = Math.max(r[2], q[2]);
      r[3] = Math.max(r[3], q[3]);
    }
    for (var i = 0; i < houses.length; i++) {
      var h = houses[i];
      var w = plateW(h.label, font) / s;
      var top = h.anchor === "roof" ? h.y - h.h - (P.lift + ph) / s : h.y + P.lift / s;
      if (!bare) add([h.x - w / 2, top, h.x + w / 2, top + ph / s]);
      add(h.art);
    }
    for (var mi = 0; mi < muted.length; mi++) add(muted[mi].art);
    for (var j = 0; j < others.length; j++) if (others[j].kind === "tree") add(others[j].art);
    return r;
  }

  /* ---- カメラ（1.4） ---- */
  var tb: Rect;
  if (phone) {
    tb = town(true);
    /* 街が横幅に入らない島（Ver.4 の島は東西 2,080 単位）は、9軒の絵がぜんぶ入るまで引く（G-82）。札は枠の中へずらせるので数えない */
    var fit = (W - k.FAR_EDGE) / (tb[2] - tb[0]);
    if (fit < s) s = Math.max(k.FAR_MIN_PHONE || k.FAR_MIN, fit);
    var plain = tb;
    tb = town();
    if ((tb[2] - tb[0]) * s > W - k.FAR_EDGE) tb = [plain[0], tb[1], plain[2], tb[3]];
    var topFree = 0;
    var botFree = H;
    for (var a = 0; a < huds.length; a++) {
      if (huds[a][1] < H / 2) topFree = Math.max(topFree, huds[a][3]);
      else if (huds[a][1] > H / 2) botFree = Math.min(botFree, huds[a][1]);
    }
    cy = (tb[1] + tb[3]) / 2 - ((topFree + botFree) / 2 - H / 2) / s;
    var slack = ((W - k.FAR_EDGE) / s - (tb[2] - tb[0])) / 2;
    cx = (tb[0] + tb[2]) / 2 - Math.min(inp.lean, Math.max(0, slack - 1));
  } else {
    s = Math.max(Math.min(W / (bw * k.FAR_MARGIN), H / (bh * k.FAR_MARGIN)), k.FAR_MIN);
    if (bw * s > W - k.FAR_EDGE) {
      /* 島の幅が入らない枠（タブレットの縦）は、街のまん中に据える（島の外の海までは行かない） */
      tb = town();
      cx = Math.min(Math.max((tb[0] + tb[2]) / 2, bx[0] + W / 2 / s), bx[2] - W / 2 / s);
    } else {
      /* 島の左端を、看板の右から 60px 戻した所へ（看板の絵の右は透けた余白。layout.json camera.far.rules.wide） */
      var logoR = box.logo ? box.logo[2] : 0;
      var left = Math.min(Math.max(logoR - 60, (W - bw * s) / 2), W - k.FAR_EDGE - bw * s);
      cx = bx[0] + (W / 2 - left) / s;
    }
    if (bh * s > H) {
      /* 縦が切れるときは、街の帯を左上の HUD の下と下の HUD の上のあいだにまん中寄せ */
      tb = town();
      var topL = 0;
      var botL = H;
      for (var b = 0; b < huds.length; b++) {
        if (huds[b][1] < H / 2 && huds[b][0] < W / 2) topL = Math.max(topL, huds[b][3]);
        else if (huds[b][1] > H / 2) botL = Math.min(botL, huds[b][1]);
      }
      cy = (tb[1] + tb[3]) / 2 - ((topL + botL) / 2 - H / 2) / s;
    } else cy = (bx[1] + bx[3]) / 2;
  }

  /* ---- よけ（1.4 nudge）: 札・家の絵（広い枠は遊びの場所・予定地・空き地の絵も）が HUD に掛かるなら、いちばん小さく動かす ---- */
  var playArt: Rect[] = [];
  for (var c = 0; c < others.length; c++) if (others[c].kind === "play" || others[c].kind === "plot") playArt.push(others[c].art);
  function inFrame(r: Rect, x: number, y: number): boolean {
    var q = scr(r, x, y);
    return q[0] >= 0 && q[1] >= 0 && q[2] <= W && q[3] <= H;
  }
  var keep: Rect[] = [];
  if (!phone) for (var d = 0; d < playArt.length; d++) if (inFrame(playArt[d], cx, cy)) keep.push(playArt[d]);
  function bad(x: number, y: number): boolean {
    var i;
    var j;
    if (!phone) {
      for (i = 0; i < keep.length; i++) if (!inFrame(keep[i], x, y)) return true;
      for (i = 0; i < playArt.length; i++) {
        var q = scr(playArt[i], x, y);
        for (j = 0; j < huds.length; j++) if (gap(q, huds[j]) < 0) return true;
      }
    }
    for (i = 0; i < houses.length; i++) {
      var sr = home(houses[i], x, y, font);
      var ar = scr(houses[i].art, x, y);
      /* 札は横へずらして枠に収められる（スマホで街の端の家の札） */
      if (phone && sr[0] < P.edge) sr = [P.edge, sr[1], P.edge + sr[2] - sr[0], sr[3]];
      if (phone && sr[2] > W - P.edge) sr = [W - P.edge - (sr[2] - sr[0]), sr[1], W - P.edge, sr[3]];
      if (sr[0] < P.edge || sr[2] > W - P.edge || sr[1] < P.edge || sr[3] > H - P.edge) return true;
      for (j = 0; j < huds.length; j++) if (gap(sr, huds[j]) < P.hudGap || gap(ar, huds[j]) < 0) return true;
    }
    for (i = 0; i < muted.length; i++) for (j = 0; j < huds.length; j++) if (gap(scr(muted[i].art, x, y), huds[j]) < 0) return true;
    return false;
  }
  if (houses.length && bad(cx, cy)) {
    var done = false;
    for (var rr = k.FAR_NUDGE.step; rr <= k.FAR_NUDGE.max && !done; rr += k.FAR_NUDGE.step) {
      var tries = [0, rr, rr, 0, -rr, 0, 0, -rr, rr, rr, -rr, rr];
      for (var t = 0; t < tries.length; t += 2) {
        if (!bad(cx - tries[t] / s, cy - tries[t + 1] / s)) {
          cx -= tries[t] / s;
          cy -= tries[t + 1] / s;
          done = true;
          break;
        }
      }
    }
  }

  /* ---- 札（2.2。plates.ts と IsleStage.tsx placePlates の考え） ---- */
  var arts: Rect[] = [];
  var artOf: string[] = [];
  for (var e = 0; e < houses.length; e++) {
    arts.push(scr(houses[e].art, cx, cy));
    artOf.push("house:" + houses[e].id);
  }
  for (var me = 0; me < muted.length; me++) {
    arts.push(scr(muted[me].art, cx, cy));
    artOf.push("house:" + muted[me].id);
  }
  for (var g = 0; g < others.length; g++) {
    if (others[g].id.indexOf("reserved:") === 0) continue;
    arts.push(scr(others[g].art, cx, cy));
    artOf.push(others[g].id);
  }
  var edge = P.edge;
  /** いま札を置いている家（`houses` の番目） */
  var mine = -1;
  /**
   * 当たり（2.2-2）。own はよけない絵（遊びの場所の札は自分の絵の上に乗ってよい）。
   * withArt: 2 は絵を全部よける・1 は札の付いた家の絵だけよける（軒先に artLap px まで掛かるのは許す。いま置いている札が指す家 mine の絵は隠さない）・0 は絵をよけない
   */
  function hits(r: Rect, placed: Rect[], withArt: number, own: string): boolean {
    var i;
    if (r[0] < edge || r[1] < edge || r[2] > W - edge || r[3] > H - edge) return true;
    for (i = 0; i < huds.length; i++) if (gap(r, huds[i]) < P.hudGap) return true;
    for (i = 0; i < placed.length; i++) if (gap(r, placed[i]) < P.gap) return true;
    var many = withArt === 2 ? arts.length : withArt === 1 ? houses.length : 0;
    for (i = 0; i < many; i++) if (artOf[i] !== own && gap(r, arts[i]) < (withArt === 2 ? P.artGap : i === mine ? -4 : -P.artLap)) return true;
    return false;
  }
  /** 札の置き場の候補（plates.ts の around の8つ＋nooks の隙間の縁）。ax, ay は家の札の点 */
  function candidates(rect: Rect, fx: number, fy: number, artW: number, mh: number, ax: number, ay: number, placed: Rect[]): Rect[] {
    var w = rect[2] - rect[0];
    var h = rect[3] - rect[1];
    var out: Rect[] = [];
    function at(x: number, y: number) {
      out.push([x, y, x + w, y + h]);
    }
    var gapX = Math.max(artW / 2, 24) + 10;
    var midY = fy - mh / 2 - h / 2;
    var below = fy + 10;
    var sx = w / 2 + 6;
    at(rect[0], rect[1]);
    at(rect[0] - sx, rect[1]);
    at(rect[0] + sx, rect[1]);
    at(rect[0], below);
    at(rect[0] - sx, below);
    at(rect[0] + sx, below);
    at(fx + gapX, midY);
    at(fx - gapX - w, midY);
    /* 隙間の縁（nooks）: 避ける相手の縁・枠の縁・届く端から作る。届く範囲（maxLead）の外の相手は見ない */
    var M = P.maxLead;
    var xLo = Math.max(edge, ax - M - w / 2);
    var xHi = Math.min(W - edge - w, ax + M - w / 2);
    var yLo = Math.max(edge, ay - M - h / 2);
    var yHi = Math.min(H - edge - h, ay + M - h / 2);
    if (xLo > xHi || yLo > yHi) return out;
    var xs = [rect[0], xLo, xHi];
    var ys = [rect[1], yLo, yHi];
    var keepOut = placed.concat(huds, arts);
    for (var i = 0; i < keepOut.length; i++) {
      var q = keepOut[i];
      if (q[2] < xLo - w || q[0] > xHi + w + 2 || q[3] < yLo - h || q[1] > yHi + h + 2) continue;
      xs.push(q[0] - w - 2, q[2] + 2);
      ys.push(q[1] - h - 2, q[3] + 2);
    }
    function axis(v: number[], lo: number, hi: number): number[] {
      var seen: Record<string, boolean> = {};
      var r: number[] = [];
      for (var n = 0; n < v.length; n++) {
        var f = Math.round(Math.min(Math.max(v[n], lo), hi) * 10) / 10;
        if (seen[f]) continue;
        seen[f] = true;
        r.push(f);
      }
      return r;
    }
    var X = axis(xs, xLo, xHi);
    var Y = axis(ys, yLo, yHi);
    for (var yi = 0; yi < Y.length; yi++) for (var xi = 0; xi < X.length; xi++) at(X[xi], Y[yi]);
    return out;
  }
  function leadOf(r: Rect, ax: number, ay: number): number {
    return Math.hypot((r[0] + r[2]) / 2 - ax, (r[1] + r[3]) / 2 - ay);
  }
  /** 札のふちから、点まで。点が札の中なら 0 */
  function awayOf(r: Rect, p: number[]): number {
    return Math.hypot(Math.max(r[0] - p[0], p[0] - r[2], 0), Math.max(r[1] - p[1], p[1] - r[3], 0));
  }
  /** 候補のうち当たらず、lead が reach 以内でいちばん短いもの */
  function best(cands: Rect[], ax: number, ay: number, placed: Rect[], withArt: number, own: string, reach: number): Rect | null {
    var pick: Rect | null = null;
    var pl = Infinity;
    for (var i = 0; i < cands.length; i++) {
      var l = leadOf(cands[i], ax, ay);
      if (l > reach || l >= pl) continue;
      if (hits(cands[i], placed, withArt, own)) continue;
      pick = cands[i];
      pl = l;
    }
    return pick;
  }
  /** 家の札の点（屋根のてっぺん・足元）。画面の px */
  function anchorOf(h: FarHouse): number[] {
    var mx = (h.x - cx) * s + W / 2;
    return [mx, h.anchor === "roof" ? (h.y - h.h - cy) * s + H / 2 : (h.y - cy) * s + H / 2];
  }

  var plates: FarPlate[] = [];
  var placed: Rect[] = [];
  var f = font;
  /* ---- 隣りあう2軒の札が並びきれず、片方が上の段へ逃げたとき ----
     **2枚とも自分の家を指したまま（札の点のすぐ脇までの範囲で）左右へ分けて、1段に並べ直す。** 札の名前が長くなった日
     （「配信」→「どんな配信？」）に、右の札が2段上の家並みに乗って、どの家の札か読めなかった（決定の記録 0146） */
  function split(iu: number, ju: number): void {
    if (plates[iu].forced || plates[ju].forced) return;
    var ai = anchorOf(houses[iu]);
    var aj = anchorOf(houses[ju]);
    var L = aj[0] < ai[0] ? ju : iu;
    var R = L === ju ? iu : ju;
    var aL = L === ju ? aj : ai;
    var aR = R === ju ? aj : ai;
    var hL = home(houses[L], cx, cy, f);
    var hR = home(houses[R], cx, cy, f);
    var wL = hL[2] - hL[0];
    var wR = hR[2] - hR[0];
    var keep = -16;
    /* 左の札の左ふち・右の札の左ふち。動ける幅は、家の札の点が札のすぐ脇（16px）に残るまで。要るぶんしか動かさないので、
       ふつうは点が札の中に残り、しっぽが出る。外へ出たときは短い引き出し線 */
    var xL = Math.max(hL[0], edge);
    var xR = Math.min(hR[0], W - edge - wR);
    var minL = Math.max(edge, aL[0] + keep - wL);
    var maxR = Math.min(W - edge - wR, aR[0] - keep);
    var need = xL + wL + P.gap + 0.1 - xR;
    if (need > 0) {
      var a = Math.min(need / 2, Math.max(0, maxR - xR));
      var b = Math.min(need - a, Math.max(0, xL - minL));
      a = Math.min(need - b, Math.max(0, maxR - xR));
      if (a + b < need - 0.01) return;
      xL -= b;
      xR += a;
    }
    var rL: Rect = [xL, hL[1], xL + wL, hL[3]];
    var rR: Rect = [xR, hR[1], xR + wR, hR[3]];
    var rest = placed.filter(function (_q, n) {
      return n !== L && n !== R;
    });
    mine = L;
    if (hits(rL, rest.concat([rR]), 1, "")) return;
    mine = R;
    if (hits(rR, rest.concat([rL]), 1, "")) return;
    var lL = Math.round(leadOf(rL, aL[0], aL[1]) * 10) / 10;
    var lR = Math.round(leadOf(rR, aR[0], aR[1]) * 10) / 10;
    /* 近くなるのは、札のふちから家の札の点まで。まん中どうしで比べると、広い札を横へずらしただけで「遠くなった」に読める */
    if (Math.max(awayOf(rL, aL), awayOf(rR, aR)) >= Math.max(awayOf(plates[L].rect, aL), awayOf(plates[R].rect, aR))) return;
    placed[L] = plates[L].rect = rL;
    placed[R] = plates[R].rect = rR;
    plates[L].lead = lL;
    plates[R].lead = lR;
  }
  for (;;) {
    plates = [];
    placed = [];
    var lost: number[] = [];
    var stray = false;
    for (var i = 0; i < houses.length; i++) {
      var h = houses[i];
      var d0 = home(h, cx, cy, f);
      var an = anchorOf(h);
      var ar = arts[i];
      mine = i;
      /* 札は、指す家のそばに置く。どの絵にも掛からない所が近く（nearLead）に在ればそこ、無ければ、札の無い建物の屋根には掛けてよい
         （家並みの詰まった島で、札が 100px 離れた通りまで逃げ、どの家の札か読めなかった） */
      var got: Rect | null = d0;
      if (hits(d0, placed, 2, "")) {
        var cs = candidates(d0, an[0], (h.y - cy) * s + H / 2, ar[2] - ar[0], ar[3] - ar[1], an[0], an[1], placed);
        /* いつもの所（屋根のすぐ上・足元のすぐ下）から、枠に収まるだけ横へずらした置きかた。家並みの中では、まずここ */
        var dw = d0[2] - d0[0];
        var dx0 = Math.min(Math.max(d0[0], edge), W - edge - dw);
        var side: Rect = [dx0, d0[1], dx0 + dw, d0[3]];
        got = best(cs, an[0], an[1], placed, 2, "", P.nearLead) || (hits(side, placed, 1, "") ? best(cs, an[0], an[1], placed, 1, "", P.maxLead) : side);
      }
      if (!got) {
        lost.push(i);
        got = d0;
      }
      if (gap(got, ar) > P.stray) stray = true;
      placed.push(got);
      plates.push({ id: h.id, kind: "door", rect: got, lead: Math.round(leadOf(got, an[0], an[1]) * 10) / 10 });
    }
    /* 置けても、家から離れた札があるうちは、字を1段ずつ下げて近くに置き直す（幅 320 で、札が1つ上の段の家並みまで逃げた） */
    if (!lost.length) {
      for (var iu = 0; iu < houses.length; iu++)
        for (var ju = 0; ju < houses.length; ju++) if (iu !== ju && plates[iu].lead > P.leadLine) split(iu, ju);
      /* 分けたあとも遠い札が在るうちは、字を1段下げて置き直す（低いスマホで、札がとなりの家の上に来た） */
      for (var fa = 0; fa < plates.length; fa++) if (plates[fa].lead > P.nearLead) stray = true;
    }
    if (!lost.length && (!stray || f <= k.SIGN_PX_FAR.floor)) break;
    if (f > k.SIGN_PX_FAR.floor) {
      f -= 1;
      continue;
    }
    /* 下限の字でも置けない札: 絵との当たりだけ許して置き、それでも駄目なら枠の中へ押し込む（9つは落とさない） */
    for (var m = 0; m < lost.length; m++) {
      var li = lost[m];
      var hh = houses[li];
      var others9 = placed.slice(0, li).concat(placed.slice(li + 1));
      var d1 = home(hh, cx, cy, f);
      var a1 = anchorOf(hh);
      var r1 = arts[li];
      var g1 = best(candidates(d1, a1[0], (hh.y - cy) * s + H / 2, r1[2] - r1[0], r1[3] - r1[1], a1[0], a1[1], others9), a1[0], a1[1], others9, 0, "", P.maxLead);
      if (!g1) {
        var pw = d1[2] - d1[0];
        var px = Math.min(Math.max(d1[0], edge), W - edge - pw);
        var py = Math.min(Math.max(d1[1], edge), H - edge - ph);
        g1 = [px, py, px + pw, py + ph];
      }
      placed[li] = g1;
      plates[li] = { id: hh.id, kind: "door", rect: g1, lead: Math.round(leadOf(g1, a1[0], a1[1]) * 10) / 10, forced: true };
    }
    break;
  }

  for (var mu = 0; mu < muted.length; mu++) plates.push({ id: muted[mu].id, kind: "door", rect: home(muted[mu], cx, cy, f), lead: 0, mute: true });

  /* ---- 遊びの場所の小さい札（2.3）: 案内の行き先だけ（広い枠も）。置けなければ落とす ----
     引きで名前を出すのは看板の軒＋案内の行き先1つまで（island-design 3章4・6章。r4 で 1280 に札が15枚並んだ） */
  var doorsPlaced = placed.slice();
  for (var o = 0; o < others.length; o++) {
    var ot = others[o];
    if (ot.kind !== "play" || !ot.label) continue;
    var guided = guide === ot.id;
    if (!guided) continue;
    var art = scr(ot.art, cx, cy);
    var mx2 = (art[0] + art[2]) / 2;
    var my2 = (art[1] + art[3]) / 2;
    var w2 = plateW(ot.label, P.placePx);
    var inside = mx2 >= 0 && mx2 <= W && my2 >= 0 && my2 <= H;
    var put: Rect | null = null;
    if (inside) {
      var d2: Rect = [mx2 - w2 / 2, art[1] - P.lift - P.placeH, mx2 + w2 / 2, art[1] - P.lift];
      put = hits(d2, doorsPlaced, 2, ot.id) ? best(candidates(d2, mx2, art[3], art[2] - art[0], art[3] - art[1], mx2, art[1], doorsPlaced), mx2, art[1], doorsPlaced, 2, ot.id, P.maxLead) : d2;
      if (put) {
        doorsPlaced.push(put);
        plates.push({ id: ot.id, kind: "place", rect: put, lead: Math.round(leadOf(put, mx2, art[1]) * 10) / 10 });
      }
    }
    if (!put && guided) {
      /* 行き先が枠の外（か置けない）なら、近いほうの左右のふちに矢印つきの札（矢印のぶん 16px 広い） */
      var w3 = w2 + 16;
      var x3 = mx2 < W / 2 ? edge : W - edge - w3;
      var y3 = Math.min(Math.max(my2 - P.placeH / 2, edge), H - edge - P.placeH);
      var r3: Rect = [x3, y3, x3 + w3, y3 + P.placeH];
      for (var dy = 0; dy < H && hits(r3, doorsPlaced, 0, ""); dy += 2) {
        var up = y3 - dy;
        var dn = y3 + dy;
        if (dn <= H - edge - P.placeH && !hits([x3, dn, x3 + w3, dn + P.placeH], doorsPlaced, 0, "")) r3 = [x3, dn, x3 + w3, dn + P.placeH];
        else if (up >= edge && !hits([x3, up, x3 + w3, up + P.placeH], doorsPlaced, 0, "")) r3 = [x3, up, x3 + w3, up + P.placeH];
      }
      doorsPlaced.push(r3);
      plates.push({ id: ot.id, kind: "edge", rect: r3, lead: 0 });
    }
  }
  return { cx: cx, cy: cy, s: s, font: f, hud: box, plates: plates };
}

/**
 * 解いた全景を CSS の字にする。**閉じた関数**（描画の前の `<script>` と `GameLive` が同じ字を書く）。
 *
 * - 枠: `--fs`（札の字）・`--fh`（札の高さ）・`--fsc`（倍率）・`--fcx --fcy`（カメラ）・最初の1枚の置き場
 *   `--pl --pt --pw --ph`（スマホの1枚）と `--wl --wt --ww --wh`（431px からの1枚。`<picture>` と同じ切り替え）
 * - 入口1つ: 家の絵の箱 `--hx --hy --hw --hh`、札（家の箱からの相対）`--px --py --pw`、
 *   押せる面の広げ `--ht --hb --hl --hr`（縦 48px まで、ほかの札と家に重なる所は切る。札そのものが掛かった家の側へは広げない）、
 *   引き出し線 `--lx --ly --ll --la`（lead が leadLine を越えた札だけ。2.2-6）
 */
export function farCss(o: FarOut, W: number, H: number, inp: FarIn, post: { phone: PosterBox; wide: PosterBox } | null): string {
  var k = inp.k;
  var P = k.FAR_PLATE;
  var s = o.s;
  function n(v: number): string {
    return Math.round(v * 10) / 10 + "px";
  }
  function scr(r: Rect): Rect {
    return [(r[0] - o.cx) * s + W / 2, (r[1] - o.cy) * s + H / 2, (r[2] - o.cx) * s + W / 2, (r[3] - o.cy) * s + H / 2];
  }
  var ph = W < k.PHONE_MAX ? k.PLATE_H.phone : k.PLATE_H.wide;
  var css = ".gi-frame{--fs:" + n(o.font) + ";--fh:" + n(ph) + ";--fsc:" + Math.round(s * 10000) / 10000 + ";--fcx:" + Math.round(o.cx * 10) / 10 + ";--fcy:" + Math.round(o.cy * 10) / 10;
  if (post) {
    var p = scr([post.phone.x0, post.phone.y0, post.phone.x0 + post.phone.w, post.phone.y0 + post.phone.h]);
    var q = scr([post.wide.x0, post.wide.y0, post.wide.x0 + post.wide.w, post.wide.y0 + post.wide.h]);
    css += ";--pl:" + n(p[0]) + ";--pt:" + n(p[1]) + ";--pw:" + n(p[2] - p[0]) + ";--ph:" + n(p[3] - p[1]);
    css += ";--wl:" + n(q[0]) + ";--wt:" + n(q[1]) + ";--ww:" + n(q[2] - q[0]) + ";--wh:" + n(q[3] - q[1]);
  }
  css += "}";
  var boxes: Record<string, Rect> = {};
  for (var i = 0; i < inp.houses.length; i++) boxes[inp.houses[i].id] = scr(inp.houses[i].art);
  var doors: FarPlate[] = [];
  for (var j = 0; j < o.plates.length; j++) if (o.plates[j].kind === "door") doors.push(o.plates[j]);
  for (var a = 0; a < doors.length; a++) {
    var d = doors[a];
    var r = d.rect;
    var hb = boxes[d.id];
    if (!hb) continue;
    /* 押せる面: 札を縦 tapH・横 max(tapH, 幅) に広げ、ほかの札と家の箱に重なる所を切る（plates.ts の cuts の考え） */
    var ev = Math.max(0, (P.tapH - (r[3] - r[1])) / 2);
    var eh = Math.max(0, (P.tapH - (r[2] - r[0])) / 2);
    var want: Rect = [r[0] - eh, r[1] - ev, r[2] + eh, r[3] + ev];
    var block: Rect[] = [];
    if (d.mute) {
      /* 札の無い軒は、家の絵の箱だけ（家の絵が押せる面） */
      css += '.gi-frame [data-door="' + d.id + '"]{--hx:' + n(hb[0]) + ";--hy:" + n(hb[1]) + ";--hw:" + n(hb[2] - hb[0]) + ";--hh:" + n(hb[3] - hb[1]);
      /* 隣の札に下（上）を隠された軒は、見えている縦が tapH に足りない分だけ、反対側の空いている所へ押せる面を伸ばす（`--mt` `--mb`）。
         ほかの札・家と枠の外へは出ない。名札の無い「住んでる人」が、390 で縦44・360 で37 しか押せなかった（reachwatch。2026-12-23） */
      var mid = (hb[0] + hb[2]) / 2;
      var bx0 = Math.min(hb[0], mid - P.tapH / 2);
      var bx1 = Math.max(hb[2], mid + P.tapH / 2);
      /* 押せる面は、家の箱が低ければ中心から tapH まで広がっている（CSS の ::before）。札の押せる面は、家の箱の手前で止まる */
      var midY = (hb[1] + hb[3]) / 2;
      var top0 = Math.min(hb[1], midY - P.tapH / 2);
      var bot0 = Math.max(hb[3], midY + P.tapH / 2);
      var y0 = top0;
      var y1 = bot0;
      for (var u = 0; u < doors.length; u++) {
        var pr = doors[u].rect;
        if (doors[u].mute || pr[0] >= bx1 || pr[2] <= bx0) continue;
        var pe = Math.max(0, (P.tapH - (pr[3] - pr[1])) / 2);
        var pt = pr[1] >= hb[3] ? Math.max(pr[1] - pe, hb[3]) : pr[1];
        var pb = pr[3] <= hb[1] ? Math.min(pr[3] + pe, hb[1]) : pr[3];
        if (pt >= bot0 || pb <= top0) continue;
        if (pt > hb[1]) y1 = Math.min(y1, pt);
        else y0 = Math.max(y0, pb);
      }
      var lack = P.tapH - (y1 - y0);
      if (lack > 0) {
        var upTo = 0;
        var downTo = H;
        var near: Rect[] = [];
        for (var u2 = 0; u2 < doors.length; u2++) if (!doors[u2].mute) near.push(doors[u2].rect);
        for (var bi in boxes) if (bi !== d.id) near.push(boxes[bi]);
        for (var u3 = 0; u3 < near.length; u3++) {
          if (near[u3][0] >= bx1 || near[u3][2] <= bx0) continue;
          if (near[u3][3] <= hb[1]) upTo = Math.max(upTo, near[u3][3]);
          if (near[u3][1] >= hb[3]) downTo = Math.min(downTo, near[u3][1]);
        }
        if (y0 === top0) css += ";--mt:" + n(Math.max(0, Math.min(hb[1] - y1 + P.tapH, hb[1] - upTo)));
        else if (y1 === bot0) css += ";--mb:" + n(Math.max(0, Math.min(y0 + P.tapH - hb[3], downTo - hb[3])));
      }
      css += "}";
      continue;
    }
    for (var b = 0; b < doors.length; b++) if (b !== a && !doors[b].mute) block.push(doors[b].rect);
    for (var id in boxes) if (id !== d.id) block.push(boxes[id]);
    for (var c = 0; c < block.length; c++) {
      var q2 = block[c];
      if (q2[0] >= want[2] || q2[2] <= want[0] || q2[1] >= want[3] || q2[3] <= want[1]) continue;
      var dx = Math.max(q2[0] - r[2], r[0] - q2[2]);
      var dy = Math.max(q2[1] - r[3], r[1] - q2[3]);
      if (dx < 0 && dy < 0) {
        /* 札そのものが掛かっている家（家並みの詰まった所）。広げた分までその家の上へ出すと、家を押したのに隣の札の面が開くので、見えている札だけにする */
        if (q2[1] < r[1]) want[1] = r[1];
        if (q2[3] > r[3]) want[3] = r[3];
      } else if (dy >= dx) {
        if (q2[3] <= r[1]) want[1] = Math.max(want[1], q2[3]);
        else if (q2[1] >= r[3]) want[3] = Math.min(want[3], q2[1]);
      } else if (q2[2] <= r[0]) want[0] = Math.max(want[0], q2[2]);
      else if (q2[0] >= r[2]) want[2] = Math.min(want[2], q2[0]);
    }
    css += '.gi-frame [data-door="' + d.id + '"]{--hx:' + n(hb[0]) + ";--hy:" + n(hb[1]) + ";--hw:" + n(hb[2] - hb[0]) + ";--hh:" + n(hb[3] - hb[1]);
    css += ";--px:" + n(r[0] - hb[0]) + ";--py:" + n(r[1] - hb[1]) + ";--pw:" + n(r[2] - r[0]);
    css += ";--ht:" + n(r[1] - want[1]) + ";--hb:" + n(want[3] - r[3]) + ";--hl:" + n(r[0] - want[0]) + ";--hr:" + n(want[2] - r[2]);
    /* しっぽ（立て札の三角）: 札のすぐ下（足元に出す札はすぐ上）に家の札の点があるとき、その点へ向けて出す（`.gi-tail`）。
       枠に収めるために横へずらした札も、点の真上なら出す。遠くへ逃げた札は引き出し線が指す */
    var tail = false;
    for (var t = 0; t < inp.houses.length; t++) {
      var th = inp.houses[t];
      if (th.id !== d.id) continue;
      var tx = (th.x - o.cx) * s + W / 2;
      var ty = (th.anchor === "roof" ? th.y - th.h - o.cy : th.y - o.cy) * s + H / 2;
      if (tx <= r[0] + 6 || tx >= r[2] - 6) continue;
      var dn = ty - r[3];
      var up = r[1] - ty;
      if (dn >= -1 && (d.lead <= P.leadLine || dn <= 10)) {
        tail = true;
        css += ";--tx:" + n(tx - r[0]) + ";--to:1";
      } else if (up >= -1 && up <= 10) {
        tail = true;
        css += ";--tx:" + n(tx - r[0]) + ";--to:1;--tt:-9px;--tr:180deg";
      }
    }
    if (d.lead > P.leadLine && !tail) {
      /* 引き出し線: 札のふちから家の札の点（屋根のてっぺん・足元）へ */
      var hs = inp.houses;
      for (var e = 0; e < hs.length; e++) {
        if (hs[e].id !== d.id) continue;
        var ax = (hs[e].x - o.cx) * s + W / 2;
        var ay = (hs[e].anchor === "roof" ? hs[e].y - hs[e].h - o.cy : hs[e].y - o.cy) * s + H / 2;
        var sx = Math.min(Math.max(ax, r[0]), r[2]);
        var sy = Math.min(Math.max(ay, r[1]), r[3]);
        var ll = Math.hypot(ax - sx, ay - sy);
        if (ll > 1)
          css += ";--lx:" + n(sx - r[0]) + ";--ly:" + n(sy - r[1]) + ";--ll:" + n(ll) + ";--la:" + Math.round((Math.atan2(ay - sy, ax - sx) * 1800) / Math.PI) / 10 + "deg";
      }
    }
    css += "}";
  }
  return css;
}

/**
 * 描画の前の `<script>` の本体。**閉じた関数**（`farBoot` がこの字に `farLayout`・`farCss`・数を渡して焼く）。
 * 枠を測って1回解き、`#gi-far` に CSS を書く。何かで落ちても、CSS の既定（390×800 と 1280×688 の解）が残る
 */
export function bootMain(F: typeof farLayout, C: typeof farCss, I: FarIn, X: FarBootX): void {
  try {
    (window as unknown as { __giFar?: FarBoot }).__giFar = { F: F, C: C, I: I, X: X };
    var fr = document.querySelector(".gi-frame");
    var st = document.getElementById("gi-far");
    if (!fr || !st) return;
    var r = fr.getBoundingClientRect();
    var W = r.width;
    var H = r.height;
    var hud: Hud | null = null;
    if (X.drop.length) {
      hud = F(I, W, H).hud;
      for (var i = 0; i < X.drop.length; i++) delete hud[X.drop[i]];
      /* 章の名前の札は字の数で大きさが替わるので、表のロゴの箱ではなく、ここで測った箱で解く。
         表の箱で解くと、描いたあと（`GameLive` の `measure`）と街の縦の寄せが食い違い、島が 18px 動いた */
      var sg = fr.querySelector(".gi-sign") as HTMLElement | null;
      if (sg && sg.offsetWidth) hud.logo = [sg.offsetLeft, sg.offsetTop, sg.offsetLeft + sg.offsetWidth, sg.offsetTop + sg.offsetHeight];
    }
    st.textContent = C(F(I, W, H, hud), W, H, I, X.posters);
  } catch (e) {
    /* 既定の CSS のまま出す（JS の無い読み手と同じ画） */
  }
}

/** 1.6 の表の HUD の箱（実測が無いときの値）。`farLayout` の中の表をそのまま返す */
export function hudRects(W: number, H: number): Hud {
  return farLayout({ k: farK(), box: [0, 0, 1, 1], lean: 0, houses: [], others: [] }, W, H).hud;
}

/** `layout.ts` の定数を `FarIn.k` に詰める */
function farK(): FarK {
  return { PHONE_MAX, FAR_MIN, FAR_MIN_PHONE, FAR_MARGIN, FAR_WEST_LEAN, FAR_EDGE, SIGN_PX_FAR, PLATE_H, FAR_PLATE, FAR_NUDGE };
}

/*
 * 遊びの場所の絵の矩形（ワールド単位）。**絵が届くまでの仮の箱**で、`layout_check.py` が数える相手と同じ形
 * （かまどの広場は広場の楕円の外形、市場は屋台3つ、冒険の入口は門の柱2本と桟橋）。絵が届いたら art.json の箱に替える
 */
/** 市場の屋台1つの幅と背 */
const STALL = { w: 50, h: 70 } as const;
/** 冒険の入口の門の幅の半分と背 */
const GATE = { half: 60, h: 122 } as const;
/** 町の橋の手すりの背（板の帯の上） */
const RAIL_H = 14;

/**
 * 島の定義から、全景を解く入力を作る（家の絵の矩形・ツリー・遊びの場所・予定地・空き地・初日の橋）。
 * 家の名前と並びは `PLACES`（R-20 の順）。遊びの場所は**札を持たない**（引きでは遊びの場所の札を出さず、押しても
 * 何も起きない。G-129）。絵の矩形だけを渡し、家の札がその上に重ならないようにする
 */
export function farIn(def: IslandDef): FarIn {
  const houses: FarHouse[] = [];
  for (const p of PLACES) {
    const h = def.town[p.id];
    if (!h) continue;
    houses.push({ id: p.id, label: p.label, x: h.x, y: h.y, h: h.h, art: houseArt(h), anchor: def.far.below?.includes(p.id) ? "below" : h.signAnchor, ...(p.sign ? {} : { mute: true }) });
  }
  const k = def.kitchen;
  const m = def.market;
  const sx = m.stalls.map((q) => q[0]);
  const sy = m.stalls.map((q) => q[1]);
  const e = def.errand;
  const others: FarOther[] = [
    {
      id: "kitchen",
      kind: "play",
      art: [k.x - k.rx, k.y - k.ry, k.x + k.rx, k.y + k.ry],
    },
    {
      id: "market",
      kind: "play",
      art: [Math.min(...sx) - STALL.w / 2, Math.min(...sy) - STALL.h, Math.max(...sx) + STALL.w / 2, Math.max(...sy)],
    },
    { id: "recipe", kind: "play", art: houseArt(def.recipe) },
    /* 冒険の入口を持たない島（Ver.4。VU-59）では、欄は型のために在るだけで何も建っていない */
    ...(def.noErrand ? [] : [{ id: "errand", kind: "play" as const, art: [e.x - GATE.half, e.y - GATE.h, e.x + GATE.half, Math.max(e.y, e.pier.to[1])] as Rect }]),
  ];
  /*
   * 着せ替えの家（decisions2 1-7）。置き場は包み A が島の定義に足す（欄の名前は `wardrobe`、形は家1軒と同じ）。
   * 型に入るまでは、在れば読む
   */
  const wardrobe = (def as IslandDef & { wardrobe?: HouseDef | null }).wardrobe;
  if (wardrobe) others.push({ id: "wear", kind: "play", art: houseArt(wardrobe) });
  /* ペット屋（決定の記録 0061）。札の id は遊び場の id のまま */
  if (def.petShop) others.push({ id: "petshop", kind: "play", art: houseArt(def.petShop) });
  /*
   * 売店（決定 6-2）。市場の屋台の奥の建物に、市場とは別の札を付ける（前は札が無く、建物に「市場」の札が付いて見えた。
   * 第3周・要望の高）。札の id は遊び場の id（`store`）のまま
   */
  if (def.store) others.push({ id: "store", kind: "play", art: houseArt(def.store) });
  /*
   * 島の畑（決定の記録 0066 段6）。畑は絵で見せ、名前の札は案内の行き先になったときだけ（遊びの場所の札の決まりのまま）。
   * 看板の6つ（G-82）には入れない。絵の矩形は柵の外形（かかしの背 40 のぶん上へ）
   */
  if (def.farm) {
    const b = def.farm.box;
    others.push({ id: "farm", kind: "play", art: [b[0], b[1] - 40, b[2], b[3]] });
  }
  for (const p of def.plotSites) others.push({ id: `plot:${p.id}`, kind: "plot", art: [p.x - p.w / 2, p.y - p.h, p.x + p.w / 2, p.y] });
  for (const r of def.reservedSites) others.push({ id: `reserved:${r.id}`, kind: "plot", art: [r.x - r.w / 2, r.y - r.hMax, r.x + r.w / 2, r.y] });
  for (const b of def.bridges) {
    if (!b.dayOne) continue;
    let x0 = Math.min(b.ends[0][0], b.ends[1][0]);
    let x1 = Math.max(b.ends[0][0], b.ends[1][0]);
    if (x1 - x0 < b.artW) {
      x0 = b.x - b.artW / 2;
      x1 = b.x + b.artW / 2;
    }
    const y0 = Math.min(b.ends[0][1], b.ends[1][1], b.y - b.artW / 2) - RAIL_H;
    const y1 = Math.max(b.ends[0][1], b.ends[1][1], b.y + b.artW / 2);
    others.push({ id: `bridge:${b.id}`, kind: "bridge", art: [x0, y0, x1, y1] });
  }
  if (def.centerpiece) {
    const c = def.centerpiece;
    others.push({ id: "square", kind: "tree", art: [c.x - c.w / 2, c.y - c.h, c.x + c.w / 2, c.y] });
  }
  return { k: farK(), box: def.far.box, lean: def.far.westLean, houses, others };
}

/** 家の絵の矩形 [x − w/2, y − h, x + w/2, y]（w は足元の広さ。interaction.md 1.4） */
function houseArt(h: HouseDef): Rect {
  return [h.x - h.footprint.w / 2, h.y - h.h, h.x + h.footprint.w / 2, h.y];
}

/** 最初の1枚の窓（`PosterDef` から、CSS で置くのに要る数だけ） */
export function posterBoxes(p: { phone: PosterDef; wide: PosterDef }): { phone: PosterBox; wide: PosterBox } {
  const one = (d: PosterDef): PosterBox => ({ x0: d.x0, y0: d.y0, w: d.w, h: d.h });
  return { phone: one(p.phone), wide: one(p.wide) };
}

/**
 * 眠りの1回に焼く字（interaction.md 1.11）。`farLayout` の本体そのもの。
 * 圧縮のあとも閉じた関数のまま（`new Function` で起こせる）ことを `tools/sprites/gamecheck-C.mjs` が確かめる
 */
export const FAR_BOOT: string = String(farLayout);

/** 描画の前の `<script>` の字（`GameIsland.tsx` が `.gi-frame` と `#gi-far` の直後に出す） */
export function farBoot(inp: FarIn, x: FarBootX): string {
  /* `</script>` を字に含めない（数だけなので含まないが、JSON の `<` を念のため逃がす） */
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");
  return `(${String(bootMain)})(${FAR_BOOT},${String(farCss)},${json(roundIn(inp))},${json(x)})`;
}

/** 焼く数を 0.1 単位に丸める（`<script>` を軽くする。答えは ±0.05 単位しか動かない） */
function roundIn(inp: FarIn): FarIn {
  const r = (q: Rect): Rect => [q[0], q[1], q[2], q[3]].map((v) => Math.round(v * 10) / 10) as Rect;
  return {
    k: inp.k,
    box: r(inp.box),
    lean: inp.lean,
    houses: inp.houses.map((h) => ({ id: h.id, label: h.label, x: h.x, y: h.y, h: h.h, art: r(h.art), anchor: h.anchor, ...(h.mute ? { mute: true } : {}) })),
    others: inp.others.map((o) => (o.label ? { id: o.id, kind: o.kind, art: r(o.art), label: o.label } : { id: o.id, kind: o.kind, art: r(o.art) })),
  };
}
