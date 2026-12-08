"use client";

/**
 * **遊ぶ層（島のくらし）。** 表紙の島そのものの上で動く（G-80。扉・重ね・出るボタンは無い）。
 *
 * 表紙はまず止まった1枚（`GameIsland.tsx` の絵と入口のリンク）を出し、島に触れたときに
 * この束（描き手・絵の表・板・口）を取りにくる（G-83）。ここは島の枠（`GameLive.tsx`）の中に
 * 道具（コイン・メニュー・決めるボタン・帯）を置き、板だけをページの上（`body`）に出す。
 *
 * ## 画面の決まり
 *
 * - 字は**帯1本**にだけ出す（案内鳥のことば・受け取ったもの・断られた理由）。島の上に字を置かない
 * - **決めるボタンは1つ。** 近づいた遊び場の札だけが下に大きく出る
 * - 建物を押すと、入口の前まで歩いて、着いたら入る（街の9軒はその面へ。遊び場は板が開く）
 * - 板が開いているあいだは歩かない
 * - 結果は口が決める（G-90）。ここは送って、返ってきた `me` を映すだけ。時計は口の時計に合わせて数える
 *
 * ## 誰が何をできるか（決定の記録 0051）
 *
 * | 人 | 歩く姿 | 持たせる | 遊び場 |
 * | --- | --- | --- | --- |
 * | ログインしていない | あやとの決まった姿 | 出さない | 「ログインすると遊べます」の1行（ボタンは置かない。G-86） |
 * | ログインしている | あやとの決まった姿 | 出さない | 遊べる |
 * | 描いたキャラクターを持っている | その絵 | 出す | 遊べる |
 */

import "./game.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useHeld } from "@/lib/liveStats";
import Icon from "@/components/ui/IconCore";
import { PLACES } from "@/components/island/layout";
import { rosterOf } from "@/components/island/roster";
import { RESIDENTS } from "@/content/residents";
import { PLOTS, STOVES, WEAR_DEFAULT, type ActResult, type IslandState, type MarketBoard, type Me, type Why } from "@/content/game";
import { realApi, type ActBody, type GameApi, type MarketBody } from "./api";
import { mockFlagOf } from "./local";
import { ART, sceneDish } from "./art";
import { figureOf, lookKey, type Look } from "./look";
import { makeGeo } from "./layout";
import { FOLK_MAX, createScene, type Mode, type Scene, type SceneView } from "./scene";
import type { FarOut } from "./farLayout";
import { markSeen, readSeen, stepOf } from "./tutorial";
import { WHY, listingWord } from "./words";
import { Sheet, Coin, Jewel, type Play, type SheetId } from "./ui";
import { gameIslandOf } from "./islands";
import KitchenSheet from "./KitchenSheet";
import ErrandSheet from "./ErrandSheet";
import ShopSheet from "./ShopSheet";
import MarketSheet from "./MarketSheet";
import { BagSheet, BookSheet } from "./BagSheet";
import WearSheet from "./WearSheet";
import IslandSheet, { LandmarkSheet } from "./IslandSheet";

/** メニュー（右の縦1列）。「持たせる」の絵は、いま歩いている姿 */
const MENU: { id: SheetId; label: string; img: string | null }[] = [
  { id: "bag", label: "持ち物", img: "/tip/satchel.webp" },
  { id: "book", label: "図鑑", img: sceneDish("hottarakashi-bread") },
  { id: "wear", label: "持たせる", img: null },
  { id: "island", label: "島のみんな", img: ART["villager-a"].src },
];

/** 島の上の帯に、受け取ったもの・断られた理由を出しておく長さ */
const SAY_MS = 3600;
/** 持ち物（`GET /game/me`）が読めなかったときに読み直すまでの間（ミリ秒）。最後の間をくり返す */
const ME_RETRY_MS = [2000, 5000, 15000, 30000, 60000];

/** 日本時間で数えた通算日数（住人の顔ぶれの日替わりの種。`components/island/roster.ts` と同じ数え方） */
const jstDay = (d: Date) => Math.floor((d.getTime() + 9 * 3600000) / 86400000);

type Action = { label: string; run: () => void; tone: "main" | "go" };

/** 島の枠（`GameLive.tsx`）が持っている要素。描き手はここに描き、ここで指とキーを聞く */
export type PlayEls = {
  host: HTMLElement;
  surface: HTMLElement;
  keys: HTMLElement;
  stickBase: HTMLElement;
  stickKnob: HTMLElement;
  /** メニューのパネルを portal する所（`.gm-slot`。時計は島の枠が出し、パネルはここが出す。interaction.md 3.1） */
  menuSlot: HTMLElement;
  /** メニューの時計（`.gm-watch`）。パネルを閉じたら焦点をここへ戻す */
  watch: HTMLElement;
};

export type PlayProps = {
  /** 島の定義の鍵（`islands/index.ts`） */
  island: string;
  els: PlayEls;
  /** 住人の候補（その章の名簿）。今日の顔ぶれはここで選ぶ */
  folk: { icon: string; days: number; score?: number }[];
  /** 描き手を呼んだきっかけの「押した」（島の枠の中の位置）。描けたら、そこへ歩く */
  firstTap?: { x: number; y: number } | null;
  /** 最初の1枚を作るとき（`tools/sprites/gameposter.mjs`） */
  poster?: "phone" | "wide" | null;
  onReady: () => void;
  /** @deprecated 寄せ引きのボタンを、描き手につなぐ。+/− を無くすときに消す（interaction.md 5章） */
  bindZoom?: (fn: ((d: 1 | -1) => void) | null) => void;
  /** @deprecated 寄せ引きの段が替わった。+/− を無くすときに消す */
  onZoom?: (i: number, n: number) => void;

  /* ---- 0053 の契約（interaction.md 7.0）。持ち主は島の枠（GameLive）、ここは描き手と板へ渡す ---- */
  /** 島の枠が持つ段（いつも引きで始める）。描き手の `setMode` へ渡す */
  mode: Mode;
  /** 寄りへ降ろす遊び場の鍵（眠りで押された・引きの札・描き手の `onFarPick`）。描き手が起きたら、ここへ降ろす */
  pendingAt: string | null;
  /** 描き手の段の切り替えの始めと終わり（島の枠が段と HUD を合わせる） */
  onMode: (m: Mode, phase: "start" | "end") => void;
  /** 引きで遊びの場所・予定地・ツリーを押した（島の枠が寄りにして `pendingAt` を持つ） */
  onFarPick: (spot: string) => void;
  /** 引きの解（島の枠が解く）。描き手の `setFar` と確かめる道具へ。解く前は null */
  far: FarOut | null;
  /** メニューのパネルが開いているか（時計は島の枠。開け閉めの持ち主も島の枠） */
  menuOpen: boolean;
  setMenuOpen: (o: boolean) => void;
  /** どれかのタイルに新しいものがある（時計の赤い点 `data-fresh`） */
  onFresh: (f: boolean) => void;
  /** 住人と話している（枠の `data-talk`。HUD を隠す） */
  onTalk: (open: boolean) => void;
  /** 主人公の足元（ワールド単位。島をながめるボタンの点） */
  onMove: (x: number, y: number) => void;
  /** 表紙か（メニューの中の「今日の島」と一言は表紙だけ）。契約で足した口 */
  cover: boolean;
  /**
   * 案内の行き先（`tutorial.ts` の `at`。"menu:*" も含む。案内が無ければ null）。
   * 島の枠が時計の輪と引きの札の輪（ふちの札）に使う。契約で足した口
   */
  onGuide: (at: string | null) => void;
};

/**
 * 確かめる道具の口（`window.__gameScene`。モックサーバーのときだけ出す）。包み B・C・D の検査が同じ形で読む
 * （interaction.md 5章: 寄せ引きの段の代わりに `peek(x, y, s)`・`mode`・`talk`・`far`）
 */
export type GameSceneHook = {
  where: () => ReturnType<Scene["where"]> | null;
  walkTo: (id: string, arrive?: boolean) => void;
  tapAt: (x: number, y: number) => void;
  /** その場へ移り、倍率 s（px/単位）で見る */
  peek: (x: number, y: number, s: number) => void;
  /** 段を替える（描き手の `setMode`。島の枠は `onMode` で合わせる） */
  mode: (m: Mode, at?: string) => void;
  talk: (icon: string | null) => void;
  /** いま描き手に渡している引きの解 */
  far: () => FarOut | null;
  look: () => string | null;
  reload: () => Promise<boolean>;
  build: (ids: string[]) => void;
  spots: () => { id: string; x: number; y: number }[];
  /** @deprecated +/− を無くすときに消す */
  zoomBy?: (d: 1 | -1) => void;
};

export default function PlayLayer(props: PlayProps) {
  const { island: islandKey, els, folk, firstTap, poster, onReady, bindZoom, onZoom, mode, pendingAt, far } = props;
  const def = gameIslandOf(islandKey)!;
  const geo = useMemo(() => makeGeo(def), [def]);
  const auth = useAuth();
  const router = useRouter();
  const leave = useCallback((href: string) => router.push(href), [router]);
  const scene = useRef<Scene | null>(null);
  const [ready, setReady] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ id: SheetId; arg?: string } | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [out, setOut] = useState(false);
  /** 持ち物が読めなかった理由（ログインの切れ以外）。読めていれば null */
  const [down, setDown] = useState<Why | null>(null);
  const [island, setIsland] = useState<IslandState | null>(null);
  const [board, setBoard] = useState<MarketBoard | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [seenFlags, setSeenFlags] = useState(readSeen);
  const [tick, setTick] = useState(0);
  const [api, setApi] = useState<GameApi | null>(null);
  /** 確かめる道具だけが使う、建った予定地の上書き（見本の口のときだけ） */
  const [forceBuilt, setForceBuilt] = useState<string[]>([]);
  const skew = useRef(0);
  const toastTimer = useRef(0);
  /** いちばん新しい持ち物。断られた答えには持ち物が付かないので、理由の言い分けはこれで見る */
  const meNow = useRef<Me | null>(null);
  /**
   * 描いたキャラクターを持つ人か（`me.character`）。**`GET /game/me` の答えにだけ付く**ので、
   * ここに持っておき、付いていない答え（act・trade）で消さない。持たせるの出し分けはこれ1つで決める
   * （口が `wear` を断るのと同じ引き当て。結んだチャンネルや住人の名簿では決めない）
   */
  const character = useRef<boolean | undefined>(undefined);
  /** 本人のキャラクター（引いた相手ごとに1つ） */
  const [own, setOwn] = useState<{ who: string; id: string | null } | null>(null);
  const held = useHeld();

  /* 見本の口は手元の配りでだけ開く（本番の面で `?gamemock` を付けても本物の口のまま。`local.ts`） */
  const mockFlag = useMemo(() => mockFlagOf(), []);
  const now = useCallback(() => Date.now() + skew.current, []);

  /* ------------------------------------------------------------ 口 */

  useEffect(() => {
    if (poster) return;
    if (mockFlag !== null) {
      let alive = true;
      void import("./mock").then((m) => {
        if (alive) setApi(m.mockApi(mockFlag));
      });
      return () => {
        alive = false;
      };
    }
    if (auth.user === undefined) return;
    if (!auth.user) {
      setApi(null);
      setMe(null);
      setOut(true);
      setDown(null);
      return;
    }
    setApi(realApi(auth.token));
  }, [poster, mockFlag, auth.user, auth.token]);

  const take = useCallback((m: Me) => {
    if (m.character !== undefined) character.current = m.character;
    const full = m.character === undefined ? { ...m, character: character.current } : m;
    skew.current = full.now - Date.now();
    meNow.current = full;
    setMe(full);
  }, []);

  const say = useCallback((text: string) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), SAY_MS);
  }, []);

  /** 読みに行っている途中の1本（同じ口へは2本目を出さない。読み直しと、遊び場を押したときが重なっても1本） */
  const meLoad = useRef<{ api: GameApi; p: Promise<boolean> } | null>(null);
  /**
   * 読めていないあいだに押された遊び場（最後に押した1つ）。**どの読み直しで読めても**、
   * 理由の板がまだ開いていれば、この板に替える。押した回の読みだけを待つと、裏の読み直しや
   * 画面に戻ったときの読みで読めたとき、理由の板が「ログインすると遊べます」に変わって残る
   */
  const wanted = useRef<{ id: SheetId; arg?: string } | null>(null);
  /** 持ち物を読む。読めたら true */
  const loadMe = useCallback((): Promise<boolean> => {
    if (!api) return Promise.resolve(false);
    if (meLoad.current?.api === api) return meLoad.current.p;
    const p = (async () => {
      const r = await api.me();
      if (r.ok) {
        take(r.me);
        setOut(false);
        setDown(null);
        const w = wanted.current;
        wanted.current = null;
        if (w) setSheet((s) => (s?.id === "needlogin" ? w : s));
      } else if (r.why === "signin") {
        setOut(true);
        setDown(null);
      } else setDown(r.why);
      return r.ok;
    })().finally(() => {
      if (meLoad.current?.p === p) meLoad.current = null;
    });
    meLoad.current = { api, p };
    return p;
  }, [api, take]);

  const loadIsland = useCallback(async () => {
    if (poster) return;
    /* 島の進み具合はログインしていなくても読める（口が公開している） */
    const reader = api ?? (mockFlag === null ? realApi(async () => null) : null);
    if (!reader) return;
    const s = await reader.island();
    if (s) setIsland(s);
  }, [api, mockFlag, poster]);

  const loadBoard = useCallback(() => {
    if (!api) return;
    void api.market().then((b) => b && setBoard(b));
  }, [api]);

  useEffect(() => {
    void loadMe();
    void loadIsland();
    const id = window.setInterval(() => void loadIsland(), 60_000);
    return () => window.clearInterval(id);
  }, [loadMe, loadIsland]);

  /*
   * **持ち物が読めなかったら、押されるまで待たない。** 口の目覚めの遅さ・電波の谷は、待てば抜ける。
   * 2秒・5秒・15秒・30秒、そのあとは1分おきに読み直し、電波が戻った・画面に戻ってきたときは
   * すぐ読む（`lib/auth.tsx` の `/me` と同じ）。読めたら `down` が消えて、ここも止まる
   */
  const isDown = down !== null;
  useEffect(() => {
    if (!isDown) return;
    let gone = false;
    let miss = 0;
    let timer = 0;
    function later() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void read(), ME_RETRY_MS[Math.min(miss++, ME_RETRY_MS.length - 1)]);
    }
    async function read() {
      if (gone) return;
      window.clearTimeout(timer);
      if (!(await loadMe()) && !gone) later();
    }
    later();
    const wake = () => {
      miss = 0;
      void read();
    };
    const onShow = () => {
      if (document.visibilityState === "visible") wake();
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [isDown, loadMe]);

  /* ------------------------------------------------------------ 姿 */

  /** 誰として姿を引くか。ログインの途中（`me` を読む前）は決めない */
  const who = me ? `me:${auth.user?.uid ?? "mock"}` : down ? "down" : out && !(mockFlag === null && auth.user) ? "out" : null;
  useEffect(() => {
    if (!who || who === "out" || own?.who === who) return;
    let alive = true;
    void (async () => {
      const id = api ? await api.character() : null;
      /* 口で引けなかったら、`/me` と同じく住人の名簿をチャンネルで引く */
      const ch = mockFlag === null ? auth.user?.channelId : undefined;
      const known = ch ? RESIDENTS.find((r) => r.channel === ch)?.icon : undefined;
      if (alive) setOwn({ who, id: id ?? known ?? null });
    })();
    return () => {
      alive = false;
    };
  }, [who, own, api, mockFlag, auth.user]);
  /** 本人のキャラクターの絵の id。null は持っていない、undefined はまだ分からない */
  const charId = poster ? null : who === null ? undefined : who === "out" ? null : own?.who === who ? own.id : undefined;
  /* 口が「描いたキャラクターは無い」と言った人は、名簿で絵が引けてもあやとの姿で歩く */
  const look: Look | null =
    charId === undefined ? null : charId && me?.character !== false ? { kind: "char", id: charId } : { kind: "ayato" };
  const lookId = look ? lookKey(look) : null;
  /**
   * 持たせる（料理を手に持つ）は、描いたキャラクターを持っている人だけ（決定の記録 0051 決定2）。
   * 決めるのは `me.character`。姿の絵が引けていることも要る（持たせる板は、その絵の上で場所を決める）
   */
  const canWear = me?.character === true && look?.kind === "char";

  /** 送って、返ってきた `me` を映す。断られたら帯に1行 */
  const handle = useCallback(
    (r: ActResult) => {
      if (r.me) take(r.me);
      if (!r.ok) {
        if (r.why === "signin") {
          setOut(true);
          setSheet({ id: "needlogin" });
        } else {
          const m = r.me ?? meNow.current;
          say(r.why === "listing-limit" && m ? listingWord(m) : WHY[r.why]);
        }
      }
      return r;
    },
    [take, say],
  );

  const act = useCallback(
    async (body: ActBody): Promise<ActResult> => {
      if (!api) return { ok: false, why: "signin" };
      setBusy(true);
      try {
        const r = handle(await api.act(body));
        if (r.ok && body.type === "cook.collect") void loadIsland();
        return r;
      } finally {
        setBusy(false);
      }
    },
    [api, handle, loadIsland],
  );

  const trade = useCallback(
    async (body: MarketBody): Promise<ActResult> => {
      if (!api) return { ok: false, why: "signin" };
      setBusy(true);
      try {
        return handle(await api.trade(body));
      } finally {
        setBusy(false);
      }
    },
    [api, handle],
  );

  /* 用事が終わる時刻に1回だけ描き直す（案内の段・吹き出しが「待つ」から「受け取る」に変わる） */
  useEffect(() => {
    if (!me) return;
    const t = now();
    const ends = [me.errand?.endsAt, ...Object.values(me.stoves).map((j) => j?.endsAt)].filter((e): e is number => !!e && e > t);
    if (!ends.length) return;
    const id = window.setTimeout(() => setTick((n) => n + 1), Math.min(...ends) - t + 60);
    return () => window.clearTimeout(id);
  }, [me, now, tick]);

  const step = useMemo(
    () => (me && look ? stepOf(me, seenFlags, now(), canWear) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 時刻が進んだら tick で出し直す
    [me, look?.kind, canWear, seenFlags, now, tick],
  );

  const seen = useCallback((k: "book" | "shop" | "wore") => {
    markSeen(k);
    setSeenFlags(readSeen());
  }, []);

  /* ------------------------------------------------------------ 描き手 */

  const runAction = useRef<() => void>(() => {});
  const arrive = useRef<(spot: string) => void>(() => {});
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const zoomRef = useRef(onZoom);
  zoomRef.current = onZoom;
  /* 描き手は1回だけ作るので、島の枠へ返す口はいちばん新しいものを持つ */
  const up = useRef(props);
  up.current = props;

  /* 今日の顔ぶれ（日替わり。人数は描き手の上限まで） */
  const roster = useMemo(() => rosterOf(folk.filter((f) => f.icon), FOLK_MAX, jstDay(new Date())), [folk]);

  useEffect(() => {
    let dead = false;
    let made: Scene | null = null;
    createScene({
      def,
      host: els.host,
      surface: els.surface,
      keys: els.keys,
      stick: { base: els.stickBase, knob: els.stickKnob },
      folk: roster.map((f) => ({ icon: f.icon, held: null })),
      poster: poster ? def.poster[poster] : undefined,
      ev: {
        onFocus: (id) => setFocus(id),
        onReady: () => {
          setReady(true);
          readyRef.current();
        },
        onAction: () => runAction.current(),
        onArrive: (id) => arrive.current(id),
        onZoom: (i, n) => zoomRef.current?.(i, n),
        onMode: (m, phase) => up.current.onMode(m, phase),
        onFarPick: (spot) => up.current.onFarPick(spot),
        /* 契約の仮: 話す相手はまだ使わない（包み D が決めるボタンと会話の板につなぐ） */
        onFolk: () => {},
        onMove: (x, y) => up.current.onMove(x, y),
      },
    })
      .then((s) => {
        if (dead) s.destroy();
        else {
          made = s;
          scene.current = s;
          bindZoom?.((d) => s.zoomBy?.(d));
          setTick((n) => n + 1);
        }
      })
      .catch(() => {
        /* 描けない端末（WebGL が無い）。表紙の絵と入口のリンクがそのまま残る */
      });
    return () => {
      dead = true;
      bindZoom?.(null);
      made?.destroy();
      scene.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 描き手は1回だけ作る
  }, []);

  /* 描き手を呼んだ「押した」へ歩く（表紙の絵を押した人を、押したところへ連れていく） */
  const tapped = useRef(false);
  useEffect(() => {
    if (!ready || tapped.current || !firstTap) return;
    tapped.current = true;
    scene.current?.tapAt(firstTap.x, firstTap.y);
  }, [ready, firstTap]);

  /* 最初の1枚を、作る道具に渡す */
  useEffect(() => {
    if (!ready || !poster) return;
    (window as unknown as { __gamePoster?: string | null }).__gamePoster = scene.current?.posterPng() ?? null;
  }, [ready, poster]);

  useEffect(() => {
    scene.current?.setHeld(held);
  }, [held, tick]);

  const lookRef = useRef(lookId);
  lookRef.current = lookId;
  const farRef = useRef(far);
  farRef.current = far;
  /* 見本の口のときだけ、確かめる道具に主人公の居場所と読み直しを渡す（本物の口では出さない） */
  useEffect(() => {
    if (mockFlag === null) return;
    const w = window as unknown as { __gameScene?: GameSceneHook };
    w.__gameScene = {
      where: () => scene.current?.where() ?? null,
      walkTo: (id, arrive) => scene.current?.walkTo(id, arrive),
      tapAt: (x, y) => scene.current?.tapAt(x, y),
      zoomBy: (d) => scene.current?.zoomBy?.(d),
      peek: (x, y, s) => scene.current?.peek(x, y, s),
      mode: (m, at) => scene.current?.setMode(m, at ? { at } : undefined),
      talk: (icon) => scene.current?.talk(icon),
      far: () => farRef.current,
      look: () => lookRef.current,
      reload: () => loadMe(),
      build: (ids) => setForceBuilt(ids),
      spots: () => geo.spots.map((s) => ({ id: s.id, x: s.x, y: s.y })),
    };
    return () => {
      delete w.__gameScene;
    };
  }, [mockFlag, loadMe, geo]);

  const builtOf = useCallback((id: string) => !!island?.open[id] || forceBuilt.includes(id), [island, forceBuilt]);

  const view = useMemo<SceneView>(
    () => ({
      stoves: Object.fromEntries(
        STOVES.map((s) => {
          const job = me?.stoves[s.id] ?? null;
          const open = me ? s.id in me.stoves : !s.goal || !!island?.open[s.id];
          return [s.id, { open, slug: job?.slug ?? null, endsAt: job?.endsAt ?? null }];
        }),
      ),
      errand: me?.errand ? { endsAt: me.errand.endsAt } : null,
      built: Object.fromEntries(PLOTS.map((p) => [p.id, builtOf(p.id)])),
      wear: canWear ? (me?.wear ?? WEAR_DEFAULT) : null,
      skew: skew.current,
      guide: step && !step.at.startsWith("menu:") ? step.at : null,
    }),
    [me, island, step, canWear, builtOf],
  );
  useEffect(() => {
    scene.current?.setView(view);
  }, [view, tick]);
  useEffect(() => {
    scene.current?.setPaused(!!sheet);
  }, [sheet, tick]);
  /*
   * 段（0053）。島の枠が持つ段を描き手へ渡す（描き手は同じ段なら何もしない）。
   * 眠りで押された遊び場（pendingAt）へは、描けてからここで降ろす
   */
  useEffect(() => {
    if (!ready) return;
    scene.current?.setMode(mode, pendingAt ? { at: pendingAt } : undefined);
  }, [ready, mode, pendingAt]);
  useEffect(() => {
    if (far) scene.current?.setFar(far);
  }, [far, tick]);
  /* 案内の行き先を島の枠へ（時計の輪・引きの札の輪） */
  const guideAt = step?.at ?? null;
  useEffect(() => {
    up.current.onGuide(guideAt);
  }, [guideAt]);
  useEffect(() => {
    if (look) scene.current?.setLook(figureOf(look));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 姿が替わったときだけ置き直す
  }, [lookId, tick]);

  /* ------------------------------------------------------------ 板と決めるボタン */

  const openSheet = useCallback((id: SheetId, arg?: string) => setSheet({ id, arg }), []);
  const closeSheet = useCallback(() => {
    wanted.current = null;
    setSheet(null);
    els.keys.focus({ preventScroll: true });
  }, [els.keys]);

  /**
   * 遊ぶにはログインが要る板。ログインしていなければ、1行だけの板を出す（ログインのボタンは置かない）。
   * **ログインしているのに読めていないだけの人には、ログインを言わない。** 理由の1行を出して、
   * 押したこの時にもう一度読み、読めたら、開こうとした板に替える（閉じたあとなら開かない）
   */
  const needMe = useCallback(
    (id: SheetId, arg?: string) => {
      if (me) {
        openSheet(id, arg);
        return;
      }
      if (down) {
        wanted.current = { id, arg };
        openSheet("needlogin");
        void loadMe();
        return;
      }
      if (out) openSheet("needlogin");
    },
    [me, out, down, openSheet, loadMe],
  );

  /** 遊び場1つで何をするか（決めるボタンと、押して着いたときで同じ） */
  const doSpot = useCallback(
    (id: string) => {
      const s = geo.spotById(id);
      if (!s) return;
      switch (s.kind) {
        case "town": {
          const place = PLACES.find((p) => p.id === s.town);
          if (place) leave(place.href);
          return;
        }
        case "market":
          return needMe("market");
        case "recipe":
          return needMe("recipe");
        case "kitchen":
          return needMe("kitchen");
        case "errand":
          return needMe("errand");
        case "plot":
          if (s.plot && builtOf(s.plot)) openSheet("landmark", s.plot);
          else openSheet("island", s.plot);
          return;
      }
    },
    [geo, leave, needMe, openSheet, builtOf],
  );
  arrive.current = doSpot;

  const action: Action | null = useMemo(() => {
    const s = focus ? geo.spotById(focus) : undefined;
    if (!s) return null;
    const run = () => doSpot(s.id);
    switch (s.kind) {
      case "town": {
        const place = PLACES.find((p) => p.id === s.town);
        return place ? { label: `${place.label}へ`, run, tone: "go" } : null;
      }
      case "market":
        return { label: "市場をのぞく", run, tone: "main" };
      case "recipe":
        return { label: "レシピ屋に入る", run, tone: "main" };
      case "kitchen":
        return { label: "かまどを見る", run, tone: "main" };
      case "errand":
        return { label: "小鳥に話しかける", run, tone: "main" };
      case "plot": {
        const pl = PLOTS.find((p) => p.id === s.plot);
        return { label: `${pl?.name ?? ""}を見る`, run, tone: "main" };
      }
    }
    return null;
  }, [focus, geo, doSpot]);
  runAction.current = () => action?.run();

  /* 板は Esc で閉じる（島そのものは閉じない。出るボタンも無い） */
  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing || !sheetRef.current) return;
      e.preventDefault();
      closeSheet();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [closeSheet]);

  /* 板が開いているあいだは、ページを送らない（板の中だけが動く） */
  useEffect(() => {
    if (!sheet) return;
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = was;
    };
  }, [sheet]);

  /* 本物のログインから戻ってきたら、1行の板を閉じる */
  useEffect(() => {
    if (auth.user && sheetRef.current?.id === "needlogin") setSheet(null);
  }, [auth.user]);

  const play: Play | null = me
    ? {
        me,
        island,
        board,
        now,
        busy,
        act,
        trade,
        say,
        open: openSheet,
        close: closeSheet,
        leave,
        loadBoard,
        step,
        seen,
        look: look ?? { kind: "ayato" },
      }
    : null;

  if (poster) return null;

  /* ------------------------------------------------------------ 画面 */

  const line = toast ?? (down ? WHY[down] : (step?.say ?? null));
  const guideSpot = !toast && step && !step.at.startsWith("menu:") ? step.at : null;
  const guideMenu = !toast && step?.at.startsWith("menu:") ? step.at.slice(5) : null;
  /* ログインしていない人は、図鑑と島のみんなだけ。持たせるは描いたキャラクターを持っている人だけ */
  const menu = MENU.filter((m) => (m.id === "wear" ? canWear : m.id === "bag" ? !!me : true));
  const lookSrc = look ? figureOf(look) : null;

  const sheets = sheet && (
    <div className="play-sheets">
      {sheet.id === "needlogin" && (
        <Sheet title="島のくらし" onClose={closeSheet}>
          <div className="g-signin">
            <img className="g-bird" src="/tip/bird-deliver.webp" alt="" width={110} height={110} />
            <p className="g-lead">{down ? WHY[down] : "ログインすると遊べます"}</p>
          </div>
        </Sheet>
      )}
      {sheet.id === "island" && <IslandSheet p={{ island, close: closeSheet, leave }} focus={sheet.arg} />}
      {sheet.id === "landmark" && sheet.arg && <LandmarkSheet id={sheet.arg} close={closeSheet} leave={leave} />}
      {sheet.id === "book" && <BookSheet p={{ me, close: closeSheet, leave, seen: me ? seen : undefined }} />}
      {play && sheet.id === "kitchen" && <KitchenSheet p={play} />}
      {play && sheet.id === "errand" && <ErrandSheet p={play} />}
      {play && sheet.id === "recipe" && <ShopSheet p={play} />}
      {play && sheet.id === "market" && <MarketSheet p={play} />}
      {play && sheet.id === "bag" && <BagSheet p={play} />}
      {play && canWear && sheet.id === "wear" && <WearSheet p={play} />}
    </div>
  );

  return (
    <div className="gi-play" data-ready={ready ? "1" : undefined}>
      {me && (
        <button className="play-purse" onClick={() => openSheet("bag")} aria-label="持ち物">
          <Coin n={me.coins} size={18} />
          {me.jewels.n > 0 && <Jewel n={me.jewels.n} size={16} />}
        </button>
      )}

      {line && ready && (
        <div className={toast ? "play-band is-say" : "play-band"} role="status" aria-live="polite">
          <img src="/tip/bird-s.webp" alt="" width={34} height={34} />
          <p>{line}</p>
          {guideSpot && focus !== guideSpot && !sheet && (
            <button className="play-band-go" onClick={() => scene.current?.walkTo(guideSpot, true)}>
              つれていって
            </button>
          )}
        </div>
      )}

      {ready && (
        <nav className="play-menu" aria-label="メニュー">
          {menu.map((m) => (
            <button
              key={m.id}
              className={guideMenu === m.id ? "play-menu-btn is-guide" : "play-menu-btn"}
              onClick={() => (m.id === "island" || m.id === "book" ? openSheet(m.id) : needMe(m.id))}
            >
              <img
                className={m.id === "wear" ? "play-menu-look" : undefined}
                src={(m.id === "wear" && lookSrc?.kind === "char" ? lookSrc.src : m.img) ?? "/tip/bird-s.webp"}
                alt=""
                width={34}
                height={34}
                draggable={false}
              />
              <span>{m.label}</span>
            </button>
          ))}
        </nav>
      )}

      {action && !sheet && (
        <button className={`play-act is-${action.tone}${guideSpot === focus ? " is-guide" : ""}`} onClick={action.run}>
          <span>{action.label}</span>
          {action.tone === "go" && <Icon name="right" size={18} />}
        </button>
      )}

      {sheets && createPortal(sheets, document.body)}
    </div>
  );
}
