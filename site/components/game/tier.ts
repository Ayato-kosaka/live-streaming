/**
 * **歩く画面を、端末に合わせる段。**（決定の記録 0108。`docs/island-game.md` G-158）
 *
 * どの端末でも歩けるようにするための1枚の表と、段の決めかた。決めるのは3つの時:
 *
 * 1. **始める前**（`deviceTier`）: ブラウザから読める手がかり（記憶の量・CPU の数・画面の大きさ・アプリの中の窓か）で、
 *    はじめの段を決める。iPhone の Safari は記憶の量を出さないので、画面の大きさから世代を読む
 * 2. **遊びながら**（`makeGovernor`）: フレームの間が続けて長ければ1つ軽くし、余裕が続けば1つ戻す。戻すのは始めた段まで。
 *    戻してすぐまた重くなったら、その回はもう戻さない（行き来をくり返さない）
 * 3. **落ちたとき**（`guard.ts`）: ページごと落ちた・描く置き場を失ったら1つ上げ、1日覚える
 *
 * **いちばん下の段でも歩ける**（3 は WebGL を使わず、ふつうのキャンバスに描く）。段の中身は `TIERS` の1か所。
 * 画面には何も出さない（`docs/island-standards.md` §6）。
 *
 * このファイルは import を持たない（見張り `site/selftest/game_tier_selftest.mjs` がこの1枚だけを読む）。
 */

/** 段。小さいほどきれい、大きいほど軽い */
export type Tier = 0 | 1 | 2 | 3;
export const TIER_MAX: Tier = 3;

export type TierSpec = {
  /** 描く細かさ（画素比）の上限 */
  res: number;
  /** 1秒に描く回数の上限（0 は画面の書き換えごと） */
  fps: number;
  /** 地面の板の細かさ（`groundbake.mjs` の `hi`・`lo`） */
  ground: "hi" | "lo";
  /** 地面の板を持っておく量の上限（バイト） */
  groundBytes: number;
  /** 近景の周りの建物を細かい絵に差し替える枚数（0 は差し替えず、小さい写しのまま） */
  sharp: number;
  /** 差し替えた絵の、開いた大きさの合計の上限（バイト。中くらいの写し `md` で数える） */
  sharpBytes: number;
  /** 舞う雪の数の割合（0 は出さない） */
  snow: number;
  /** 島を歩く住人・ほかの人の数の上限 */
  folk: number;
  walkers: number;
  /** 表紙を見ているあいだに、歩く画面を先に作っておくか（作らない段も、絵と束の先読みはする） */
  prebuild: boolean;
  /** WebGL を使わず、ふつうのキャンバスに描くか */
  canvas: boolean;
};

export const TIERS: Readonly<Record<Tier, TierSpec>> = {
  0: { res: 2, fps: 0, ground: "hi", groundBytes: 28e6, sharp: 6, sharpBytes: 36e6, snow: 1, folk: 10, walkers: 12, prebuild: true, canvas: false },
  1: { res: 1.5, fps: 0, ground: "hi", groundBytes: 20e6, sharp: 3, sharpBytes: 36e6, snow: 0.7, folk: 8, walkers: 8, prebuild: true, canvas: false },
  2: { res: 1, fps: 30, ground: "lo", groundBytes: 8e6, sharp: 0, sharpBytes: 0, snow: 0.4, folk: 5, walkers: 5, prebuild: false, canvas: false },
  3: { res: 1, fps: 30, ground: "lo", groundBytes: 8e6, sharp: 0, sharpBytes: 0, snow: 0, folk: 3, walkers: 3, prebuild: false, canvas: true },
};

/** はじめの段を決める手がかり。読めないものは null（iPhone の Safari は `memory` を出さない） */
export type Signals = {
  /** `navigator.deviceMemory`（GB。8 が上限のおおよその値） */
  memory: number | null;
  /** `navigator.hardwareConcurrency` */
  cores: number | null;
  /** 画面の短い辺・長い辺（CSS px）と画素比 */
  short: number;
  long: number;
  dpr: number;
  /** 指で触る端末か */
  touch: boolean;
  ua: string;
  /** 「データを節約」 */
  save: boolean;
};

/** アプリの中の窓（YouTube・LINE・X・Instagram・Facebook・TikTok から開いた面）。ページが使える記憶の上限が低い */
const IN_APP = /YouTube|Line\/|Twitter|Instagram|FBA[NV]|FB_IAB|TikTok|musical_ly|BytedanceWebview|; wv\)/i;

const isApple = (s: Signals) => /iPhone|iPod|iPad/.test(s.ua) || (/Macintosh/.test(s.ua) && s.touch);

/**
 * 端末のはじめの段（0〜2。3 は落ちた端末と WebGL の無い端末だけ）。
 * **迷ったら軽いほうから始める。** 軽くて見劣りするより、落ちて遊べないほうが悪い
 */
export function deviceTier(s: Signals): Tier {
  let t = 0;
  if (isApple(s)) {
    if (s.short >= 700) {
      /* iPad。画面が広く、同じ記憶で描く画素が多い。いちばん大きい型（1024×1366）だけを上の段にする */
      t = s.short >= 1000 ? 0 : 1;
    } else if (s.short <= 330) t = 2; /* 幅 320 の型（初代 SE・5s・拡大表示の小さい型。記憶 1〜2GB） */
    else if (s.long <= 740) t = 1; /* 375×667・414×736（6s〜8・SE2・SE3。2〜4GB） */
    else if (s.long <= 844 || s.long === 896) t = 1; /* X〜11・12・13・各 mini（3〜4GB。14 も同じ寸法で見分けられない） */
  } else {
    if (s.memory !== null) t = s.memory <= 2 ? 2 : s.memory <= 4 ? 1 : 0;
    /* 記憶の量を出さない端末（Firefox など）は、触る端末なら1つ軽く */ else if (s.touch) t = 1;
    if (s.cores !== null) {
      if (s.cores <= 2) t = Math.max(t, s.touch ? 2 : 1);
      else if (s.cores <= 4 && s.touch) t = Math.max(t, 1);
    }
  }
  if (IN_APP.test(s.ua)) t = Math.max(t, 1);
  if (s.save) t = Math.max(t, 1);
  return Math.min(2, t) as Tier;
}

/** いまの端末の手がかりを読む */
export function readSignals(): Signals {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const w = window.screen?.width || window.innerWidth;
  const h = window.screen?.height || window.innerHeight;
  return {
    memory: typeof n.deviceMemory === "number" ? n.deviceMemory : null,
    cores: typeof n.hardwareConcurrency === "number" && n.hardwareConcurrency > 0 ? n.hardwareConcurrency : null,
    short: Math.min(w, h),
    long: Math.max(w, h),
    dpr: window.devicePixelRatio || 1,
    touch: (n.maxTouchPoints ?? 0) > 1,
    ua: n.userAgent ?? "",
    save: !!n.connection?.saveData,
  };
}

/* ------------------------------------------------------------ 遊びながら */

/** 1回の見きわめに要るフレームの長さの合計（ミリ秒）と数 */
export const WINDOW_MS = 2500;
const WINDOW_MIN = 12;
/**
 * 見きわめの間の平均がこれを越えたら「重い」（毎秒 25 回を下回る）。目当ての何倍かでは見ない: 省電力の iPhone は、
 * 軽くても毎秒 30 回しか描かせてもらえず、それを重いと読むと、きれいに動く端末まで軽くしてしまう
 */
const SLOW_MS = 40;
/** 「重い」が続けて何回で1つ軽くするか */
const SLOW_RUNS = 2;
/** 見きわめの間の平均が目当ての何倍に収まり、描く仕事が1フレームの何割に収まれば「余裕」か */
const FAST = 1.15;
const FAST_BUSY = 0.35;
/** 「余裕」が続けて何回で1つ戻すか（約 30 秒） */
const FAST_RUNS = 12;
/** 戻してからこの長さのうちにまた重くなったら、その回はもう戻さない */
const REGRET_MS = 90_000;
/** 段を替えた直後は見ない（作り直しの引っかかりを、重さに数えない） */
const REST_MS = 3000;
/** これより空いたフレームは数えない（裏へ回した・板を開いた・指で送った） */
const GAP_MS = 700;

export type Governor = {
  /** 1フレーム描いた。`gap` は前のフレームからの間、`busy` はそのフレームの描く仕事（ミリ秒）。段を替えるなら次の段を返す */
  frame: (now: number, gap: number, busy: number) => Tier | null;
  /** 段が外から替わった（描く置き場を失って軽くした） */
  set: (t: Tier, now: number) => void;
};

/**
 * フレームの間を見て段を上げ下げする係。
 * @param start 始めた段（これより上へは戻さない。端末の手がかりと、落ちた印で決めた段）
 * @param floor いちばん軽くしてよい段（描き手を作り直さずに替えられる段まで）
 */
export function makeGovernor(start: Tier, floor: Tier = 2): Governor {
  let tier: number = start;
  let sum = 0;
  let work = 0;
  let n = 0;
  let slow = 0;
  let fast = 0;
  let restUntil = 0;
  let raisedAt = -Infinity;
  let locked = false;
  const clear = () => {
    sum = work = n = 0;
  };
  return {
    set(t, now) {
      tier = t;
      slow = fast = 0;
      restUntil = now + REST_MS;
      locked = true;
      clear();
    },
    frame(now, gap, busy) {
      if (now < restUntil || gap <= 0 || gap > GAP_MS) return null;
      sum += gap;
      work += busy;
      n++;
      if (sum < WINDOW_MS || n < WINDOW_MIN) return null;
      const want = 1000 / (TIERS[tier as Tier].fps || 60);
      const avg = sum / n;
      const load = work / n;
      clear();
      if (avg > SLOW_MS) {
        fast = 0;
        if (++slow < SLOW_RUNS || tier >= floor) return null;
        if (now - raisedAt < REGRET_MS) locked = true;
        tier++;
      } else {
        slow = 0;
        if (tier <= start || locked || avg > want * FAST || load > want * FAST_BUSY) {
          fast = 0;
          return null;
        }
        if (++fast < FAST_RUNS) return null;
        raisedAt = now;
        tier--;
      }
      slow = fast = 0;
      restUntil = now + REST_MS;
      return tier as Tier;
    },
  };
}
