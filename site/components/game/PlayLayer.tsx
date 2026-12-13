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
 * - **決めるボタンは1つ。** 近づいた遊び場・住人の1つだけが下に大きく出る（住人なら「話す」）
 * - 建物を押すと、入口の前まで歩いて、着いたら入る（街の9軒はその面へ。遊び場は板が開く）
 * - 板が開いているあいだ・住人と話しているあいだは歩かない
 * - 結果は口が決める（G-90）。ここは送って、返ってきた `me` を映すだけ。時計は口の時計に合わせて数える
 * - 画面の道具（持ち物・料理図鑑・建設クエスト）は右上の時計（メニュー）のパネルに入れる（0053 決定4。`Menu.tsx`）。
 *   いつも出ているコインの丸は置かず、増減したときだけ時計の左下に「+12」を出す
 * - 住人と話すのは近景だけ（0053 決定5。`Talk.tsx`・`talk.ts`）
 *
 * ## 誰が何をできるか（決定の記録 0051・オーナーの指摘 2026-12-08 22:35 の決定 1-7）
 *
 * | 人 | 歩く姿 | 料理を手に持つ（きせかえ小屋） | 遊び場 |
 * | --- | --- | --- | --- |
 * | ログインしていない | あやとの決まった姿 | 入れない | 「ログインすると遊べます」の1行（ボタンは置かない。G-86） |
 * | ログインしている | あやとの決まった姿 | 「この姿では持てない」の1行 | 遊べる |
 * | 描いたキャラクターを持っている | その絵 | 入れる | 遊べる |
 */

import "./game.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useHeld, useResidentShow } from "@/lib/liveStats";
import Icon from "@/components/ui/IconCore";
import Say from "@/components/ui/Say";
import { HERO, UI } from "@/content/voice";
import { PLACES } from "@/components/island/layout";
import { rosterOf } from "@/components/island/roster";
import { RESIDENTS } from "@/content/residents";
import { greetOf, linesOf } from "@/content/chatter";
import { GAME_ISLAND, PET, PETS, PLOTS, SKIP, STOVES, WALK_SPEED, WEAR_DEFAULT, findCrop, isPlaced, plotOrder, type ActResult, type HobbyId, type IslandState, type MarketBoard, type Me, type Why } from "@/content/game";
import { realApi, type ActBody, type GameApi, type MarketBody } from "./api";
import { liteLevel, markRunning, watchLost } from "./guard";
import { mockFlagOf } from "./local";
import { holdBack, markDoor } from "./backStack";
import { holdForLeave, releasePaint } from "./hold";
import { UI_ART, hasGameArt } from "./art";
import { figureOf, lookKey, type Look } from "./look";
import { makeGeo, newFacilities, type NearZoom } from "./layout";
import { FARM_ACTION_LABEL, farmAction, openFields } from "./farm";
import { FOLK_MAX, createScene, type Mode, type Scene, type SceneView, type WalkerIn } from "./scene";
import { mockWalk, restWalk, startWalk, type WalkLink } from "./walkers";
import type { FarOut } from "./farLayout";
import { GUIDE_END, WARDROBE_AT, henJob, markSeen, readSeen, stepOf, type SeenKey } from "./tutorial";
import { STORE_AT, STORE_LABEL, keeperOf } from "./keepers";
import { NAMES, WHY, listingWord, materialName } from "./words";
import { Sheet, type Play, type SheetId } from "./ui";
import Menu, { useMenuFresh, type MenuLink, type TileId } from "./Menu";
import Talk, { type TalkNow } from "./Talk";
import { allSayings, sayable, talkLines } from "./talk";
import { gameIslandOf } from "./islands";
import KitchenSheet from "./KitchenSheet";
import FarmSheet from "./FarmSheet";
import ErrandSheet from "./ErrandSheet";
import ShopSheet from "./ShopSheet";
import PetShopSheet from "./PetShopSheet";
import MarketSheet from "./MarketSheet";
import StoreSheet from "./StoreSheet";
import { BagSheet } from "./BagSheet";
import WearSheet from "./WearSheet";
import IslandSheet, { LandmarkSheet } from "./IslandSheet";
import HobbySheet, { LevelUp } from "./Hobby";
import SeedSheet from "./SeedSheet";
import VetSheet from "./VetSheet";
import RouteSheet, { type RouteGroup } from "./RouteSheet";

/** 島の上の帯に、受け取ったもの・断られた理由を出しておく長さ */
const SAY_MS = 3600;
/** コインとジュエルの増減（+N）を1つにまとめる間と、出しておく長さ（interaction.md 3.6） */
const PURSE_GATHER_MS = 600;
const PURSE_SHOW_MS = 1600;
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
  /** 寄りへ降ろす遊び場の鍵（戻るで帰ってきた扉の前）。描き手が起きたら、ここへ降ろす */
  pendingAt: string | null;
  /** 描き手の段の切り替えの始めと終わり（島の枠が段と HUD を合わせる） */
  onMode: (m: Mode, phase: "start" | "end") => void;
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
  /** 描き手へ渡した、ほかの人（近い順。`walkers.ts`） */
  walkers?: () => { icon: string; x: number; y: number; walking: boolean }[];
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
  /*
   * ---- 遊ぶ層（包み D）の確かめのための口。描き手の住人の近さ（`onFolk`）・着いた（`onArrive`）を、
   * 描き手を通さずに同じ受け口へ渡す（描き手の会話の口が入るまでと、板の形を確かめるため） ----
   */
  /** 話せる近さの住人が替わったことにする（描き手の `onFolk` と同じ受け口） */
  folk?: (icon: string | null) => void;
  /** その遊び場・住人（`folk:<icon>`）に着いたことにする（描き手の `onArrive` と同じ受け口） */
  arrive?: (id: string) => void;
  /** いまの会話（話していなければ null） */
  talking?: () => TalkNow | null;
  /** 今日島を歩いている住人の icon（本人と結び付いた住人は出さないので除く） */
  folkIcons?: () => string[];
  /**
   * 住人の言葉（絵文字0・名前0の確かめ）。raw は元の字ぜんぶ、live は名簿の全員がいま言いうるもの、
   * shown は live のうち板に出すもの（`sayable` を通ったもの）
   */
  sayings?: () => { raw: string[]; live: string[]; shown: string[] };
};

export default function PlayLayer(props: PlayProps) {
  const { island: islandKey, els, folk, firstTap, poster, onReady, bindZoom, onZoom, mode, pendingAt, far } = props;
  const def = gameIslandOf(islandKey)!;
  const geo = useMemo(() => makeGeo(def), [def]);
  const auth = useAuth();
  const router = useRouter();
  /* 別の面へ出ていく。移り先が出るまで島の絵を描き直さない（描き直しの重い端末で、移り先の読み込みが待たされないように。`hold.ts`） */
  const leave = useCallback(
    (href: string) => {
      holdForLeave();
      router.push(href);
    },
    [router],
  );
  /* 島の層が外れるとき（移り先が出た）に止めを解く。戻ってきた島に持ち越さない */
  useEffect(() => releasePaint, []);
  const scene = useRef<Scene | null>(null);
  /**
   * 近景の段（G-131・G-144。記録 #362）。big = ちかく（歩く）、small = 見わたす（歩かずカメラだけ動く）。
   * 覚えない: 歩く画面に入るときは毎回ちかくで始める（オーナー 2026-12-09「寄りで歩きたい」）
   */
  const [zoom, setZoom] = useState<NearZoom>("big");
  const flipZoom = useCallback(() => {
    const next: NearZoom = zoom === "big" ? "small" : "big";
    setZoom(next);
    scene.current?.setZoom(next);
  }, [zoom]);
  /* 近景を離れたら（島をながめる・ページの外）、ちかくへ戻しておく。次に歩く画面へ入るときは、いつもちかくから */
  useEffect(() => {
    if (mode === "near") return;
    setZoom("big");
    scene.current?.setZoom("big", { instant: true });
  }, [mode]);
  /* 見わたしのあいだは、ジョイスティックの台の見た目を替える（いま歩けないことが分かるように。`gameisle.css` の `[data-look]`） */
  useEffect(() => {
    els.stickBase.toggleAttribute("data-look", zoom === "small");
  }, [zoom, els]);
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
  /** 名前を出すと決めた住人（D-9。ここに名前がある人だけ、会話の札に名前を出す） */
  const show = useResidentShow();
  /** 話せる近さの住人（描き手の `onFolk`。近景だけ） */
  const [folkNear, setFolkNear] = useState<{ icon: string } | null>(null);
  /** 住人との会話（開いていなければ null） */
  const [talk, setTalk] = useState<TalkNow | null>(null);
  /** 行き方の行き先と、「自動で歩く」でその道を歩いている途中か（G-128。描き手が知らせる） */
  const [route, setRouteNow] = useState<{ id: string; auto: boolean } | null>(null);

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
   * 料理を手に持つ・ペットを連れる（きせかえ小屋）は、**キャラクターの有無で分けない**（G-28 を改めた。あやと 2026-12-09
   * 「着せ替えとペットは、キャラクターを持ってなくてもできるようにして欲しい」）。無い人はあやとの決まった姿に持つ。
   * 姿が決まっていることだけが要る（きせかえの板は、その姿の絵の上で場所を決める）
   */
  const canWear = look !== null;
  /**
   * 島にきせかえ小屋があるか（決定 1-7。置き場は島の定義の `wardrobe`、描き手は遊び場の鍵 `wardrobe`）。
   * 無い島で「きせかえ小屋で手に持ってみよう」を出すと、行き先が無いまま案内が止まる
   */
  const hasWardrobe = !!geo.spotById(WARDROBE_AT) || !!def.wardrobe;

  /** 上がった趣味のレベル（見せる順。G-108） */
  const [ups, setUps] = useState<{ hobby: HobbyId; level: number }[]>([]);

  /** 送って、返ってきた `me` を映す。断られたら帯に1行 */
  const handle = useCallback(
    (r: ActResult) => {
      if (r.me) take(r.me);
      /* 趣味のレベルが上がったら、その場で1枚ずつ見せる（G-108） */
      const ups = r.ok ? r.got?.up : undefined;
      if (ups?.length) setUps((q) => [...q, ...ups]);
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
        /* 受け取った料理・おつかい・収穫は島の数えを動かす（島クエストの進みを読み直す。G-117） */
        if (r.ok && (body.type === "cook.collect" || body.type === "errand.collect" || body.type === "farm.harvest")) void loadIsland();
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

  /*
   * 用事が終わる時刻に1回だけ描き直す（案内の段・吹き出しが「待つ」から「受け取る」に変わる）。
   * 持っているジュエルで払いきれるようになる時刻にも描き直す（案内の「すすめる」が、その時に出る）
   */
  useEffect(() => {
    if (!me) return;
    const t = now();
    const jobEnds = [...Object.values(me.hens ?? {}), ...Object.values(me.stoves)].map((j) => j?.endsAt).filter((e): e is number => !!e && e > t);
    const payAt = me.jewels.n > 0 && me.jewels.debt === 0 ? jobEnds.map((e) => e - me.jewels.n * SKIP.jewelMinutes * 60_000) : [];
    const ends = [...jobEnds, ...payAt].filter((e) => e > t);
    if (!ends.length) return;
    const id = window.setTimeout(() => setTick((n) => n + 1), Math.min(...ends) - t + 60);
    return () => window.clearTimeout(id);
  }, [me, now, tick]);

  /* 料理をとどける段は第2版で無くなった（島クエストは、作って受け取るだけで進む。G-117・決定の記録 0068） */
  const step = useMemo(
    () => (me && look ? stepOf(me, seenFlags, now(), canWear && hasWardrobe) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 時刻が進んだら tick で出し直す
    [me, look?.kind, canWear, hasWardrobe, seenFlags, now, tick],
  );
  const stepId = step?.id;
  const stepRef = useRef(stepId);
  stepRef.current = stepId;

  /*
   * **案内の最後の段**（運営の決定 6-5）。建設クエストを開いたあと（市場の注文の段から先）に、はじめのジュエルが
   * 残っていれば、口が `tutorialSkip` の用事を終わらせて残りを0にそろえる。案内が終わった画面と、口の数を合わせる
   * （メニューに「何に使うか分からない石」を残さない）。1回だけ送る
   */
  const tutorialEnded = useRef(false);
  useEffect(() => {
    if (!me || !api || tutorialEnded.current) return;
    if (!seenFlags.quest || !(me.jewels.starter > 0)) return;
    tutorialEnded.current = true;
    void act({ type: "tutorial.end" });
  }, [me, api, seenFlags.quest, act]);

  const seen = useCallback(
    (k: SeenKey) => {
      const first = !readSeen()[k];
      markSeen(k);
      setSeenFlags(readSeen());
      /* 案内の最後（市場の注文）まで来た人には、黙って終わらせず締めの1行を1回だけ（レビュー r5 words） */
      if (first && k === "market" && stepRef.current === "goal") say(GUIDE_END);
    },
    [say],
  );

  /* ------------------------------------------------------------ 描き手 */

  const runAction = useRef<() => void>(() => {});
  const arrive = useRef<(spot: string) => void>(() => {});
  /** 畑で押した区画（決めるボタンはその区画に効く。柵・門・かかし・決めるボタンだけで来たときは null。決定の記録 0066 段4） */
  const farmBed = useRef<string | null>(null);
  /* 話せる近さの住人（描き手の `onFolk`）。全景では話せないので受けない（interaction.md 4.2） */
  const folkSeen = useRef<(near: { icon: string } | null) => void>(() => {});
  folkSeen.current = (near) => setFolkNear(near && up.current.mode === "near" ? near : null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const zoomRef = useRef(onZoom);
  zoomRef.current = onZoom;
  /* 描き手は1回だけ作るので、島の枠へ返す口はいちばん新しいものを持つ */
  const up = useRef(props);
  up.current = props;

  /* ------------------------------------------------------------ ペットの散歩（G-125） */

  /**
   * 連れているペットと近景で歩いた距離を数え、30 秒ごとと近景を離れるときにまとめて口へ送る（口が満腹度を減らす）。
   * 足元の知らせ（毎秒4回まで）の間の距離を足す。1回の間に足すのは歩く速さの分まで（扉の前へ降ろしたときの跳びを数えない）
   */
  const walked = useRef<{ x: number; y: number; t: number; d: number } | null>(null);
  const walkStep = useRef<(x: number, y: number) => void>(() => {});
  walkStep.current = (x, y) => {
    const t = performance.now();
    const m = meNow.current;
    const pet = m?.wear.pet ?? null;
    const prev = walked.current;
    const d = prev ? prev.d : 0;
    if (up.current.mode !== "near" || !pet || m?.petState[pet]?.sick) {
      walked.current = { x, y, t, d };
      return;
    }
    const step = prev ? Math.hypot(x - prev.x, y - prev.y) : 0;
    const most = prev ? WALK_SPEED * Math.min((t - prev.t) / 1000, 0.5) * 1.2 : 0;
    walked.current = { x, y, t, d: d + Math.min(step, most) };
  };
  const walkSending = useRef(false);
  const sendWalk = useCallback(async () => {
    const w = walked.current;
    const m = meNow.current;
    const petId = m?.wear.pet ?? null;
    const d = w ? Math.floor(w.d) : 0;
    if (!api || !w || !m || !petId || d < 1 || walkSending.current) return;
    w.d -= d;
    const before = m.petState[petId]?.full ?? PET.full;
    walkSending.current = true;
    try {
      const r = await api.act({ type: "pet.walk", d });
      if (!r.ok) return;
      if (r.me) take(r.me);
      /* 帯の字の長さの確かめ（tutorial_words_selftest）が名前を読めるよう、変数は `pet` の名で */
      const pet = PETS.find((x) => x.id === petId)?.name ?? "ペット";
      const after = r.got?.full ?? before;
      /* 満腹度が 30% と 10% を切ったとき、1回だけ知らせる。0 になったら病院へ（G-125・G-127） */
      if (r.got?.sick) say(`${pet}が元気をなくしたみたい。動物病院でみてもらおう`);
      else if (before > PET.warn[1] && after <= PET.warn[1]) say(`${pet}が、おなかぺこぺこみたい`);
      else if (before > PET.warn[0] && after <= PET.warn[0]) say(`${pet}が、おなかがすいてきたみたい`);
    } catch {
      /* 届かなかった分は捨てる（減らないほうへ倒す。G-1） */
    } finally {
      walkSending.current = false;
    }
  }, [api, take, say]);
  const sendWalkRef = useRef(sendWalk);
  sendWalkRef.current = sendWalk;
  useEffect(() => {
    if (mode !== "near") {
      void sendWalkRef.current();
      return;
    }
    const id = window.setInterval(() => void sendWalkRef.current(), 30_000);
    const hide = () => {
      if (document.visibilityState === "hidden") void sendWalkRef.current();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", hide);
      void sendWalkRef.current();
    };
  }, [mode]);

  /* 住人のうわさに使う島のいま（建った名所と、工事中の建物があるか） */
  const isleRef = useRef<{ built: string[]; building: boolean }>({ built: [], building: false });
  isleRef.current = {
    built: island ? PLOTS.filter((pl) => !!island.open[pl.id]).map((pl) => pl.id) : [],
    building: !!island && PLOTS.some((pl) => !island.open[pl.id] && isPlaced(island, pl.id)),
  };

  /* 今日の顔ぶれ（日替わり。人数は描き手の上限まで） */
  const roster = useMemo(() => rosterOf(folk.filter((f) => f.icon), FOLK_MAX, jstDay(new Date())), [folk]);

  useEffect(() => {
    let dead = false;
    let made: Scene | null = null;
    /* 歩く画面が動いているあいだの印（端末の中で落ちたら、次に開いたとき軽くして始める。`guard.ts`・0076）。
       段は印を置く前に読む（置いた印を、前に落ちた印と読まない） */
    const lite = poster ? 0 : liteLevel();
    const unmark = poster ? null : markRunning();
    /* 描く置き場（WebGL）を失って戻らなければ、段を上げて読み直す（島の絵が消えて札だけ残るのを止める。`guard.ts`） */
    const unlost = poster ? null : watchLost(els.host, () => window.location.reload());
    createScene({
      def,
      host: els.host,
      surface: els.surface,
      keys: els.keys,
      stick: { base: els.stickBase, knob: els.stickKnob },
      folk: roster.map((f) => ({ icon: f.icon, held: null })),
      poster: poster ? def.poster[poster] : undefined,
      lite,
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
        onFolk: (near) => folkSeen.current(near),
        onMove: (x, y) => {
          walkStep.current(x, y);
          up.current.onMove(x, y);
        },
        onFarmBed: (field) => {
          farmBed.current = field;
        },
        onRoute: (r) => setRouteNow(r),
        onFarTap: (id) => farTap.current(id),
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
      unlost?.();
      unmark?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 描き手は1回だけ作る
  }, []);

  /** 全景で押した建物・区画（G-155）。中身は遊び場の動き（`doSpot`）と行き方の名前が揃ってから入れる */
  const farTap = useRef<(id: string) => void>(() => {});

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
  const talkRef = useRef(talk);
  talkRef.current = talk;
  const rosterRef = useRef(roster);
  rosterRef.current = roster;
  const selfRef = useRef(charId);
  selfRef.current = charId;
  /* 見本の口のときだけ、確かめる道具に主人公の居場所と読み直しを渡す（本物の口では出さない） */
  useEffect(() => {
    if (mockFlag === null) return;
    const w = window as unknown as { __gameScene?: GameSceneHook };
    w.__gameScene = {
      where: () => scene.current?.where() ?? null,
      walkers: () => walkShown.current.map((w) => ({ icon: w.icon, x: w.x, y: w.y, walking: w.walking })),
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
      folk: (icon) => folkSeen.current(icon ? { icon } : null),
      arrive: (id) => arrive.current(id),
      talking: () => talkRef.current,
      /* 本人と結び付いた住人は出さないので、話しかけられる顔ぶれから外す（G-102・決定の記録 0073） */
      folkIcons: () => rosterRef.current.map((f) => f.icon).filter((i) => i !== selfRef.current),
      sayings: () => {
        const live: string[] = [];
        for (const r of RESIDENTS) {
          if (!r.icon) continue;
          live.push(...linesOf(r.icon), greetOf(r.icon, "first"), greetOf(r.icon, "back"));
        }
        return { raw: allSayings(), live, shown: live.filter(sayable) };
      },
    };
    return () => {
      delete w.__gameScene;
    };
  }, [mockFlag, loadMe, geo]);

  const builtOf = useCallback((id: string) => !!island?.open[id] || forceBuilt.includes(id), [island, forceBuilt]);

  const hen = useMemo(() => (me ? henJob(me) : null), [me]);
  const view = useMemo<SceneView>(
    () => ({
      stoves: Object.fromEntries(
        STOVES.map((s) => {
          const job = me?.stoves[s.id] ?? null;
          const open = me ? s.id in me.stoves : !s.needs || !!island?.open[s.id];
          return [s.id, { open, slug: job?.slug ?? null, endsAt: job?.endsAt ?? null }];
        }),
      ),
      /* 島の鶏小屋の吹き出しは、いちばん早く帰る鶏（鶏ごとの札は板の中。互換の `Me.errand` は読まない） */
      errand: hen ? { endsAt: hen.endsAt, tier: hen.tier } : null,
      built: Object.fromEntries(PLOTS.map((p) => [p.id, builtOf(p.id)])),
      /* 島のいまが読めるまでは、置かれた時を持たない画面と同じ数だけ出す（全部は出さない: 一斉に置かない G-35。
         読めない間に名所が全部消えても見えない。表紙の最初の1枚も同じ見方で焼く） */
      placed: Object.fromEntries(PLOTS.map((p) => [p.id, isPlaced(island ?? { open: {} }, p.id)])),
      wear: canWear ? (me?.wear ?? WEAR_DEFAULT) : null,
      skew: skew.current,
      guide: step && !step.at.startsWith("menu:") ? step.at : null,
      /*
       * 島の畑（決定の記録 0066 段3・5・7）。開いた区画は島で共有、育ちは自分の区画だけ（ほかの人の作物は描かない・読まない）。
       * ログインしていない人は、島クエストで開いた区画を耕した土だけで見せる（G-36・G-121）
       */
      farm: {
        open: openFields(me ? (me.farm ?? {}) : null, island?.open ?? {}),
        jobs: Object.fromEntries(
          Object.entries(me?.farm ?? {}).map(([id, job]) => [
            id,
            job ? { art: findCrop(job.crop)?.art ?? job.crop, fert: job.fert, startedAt: job.startedAt, endsAt: job.endsAt } : null,
          ]),
        ),
      },
    }),
    [me, hen, island, step, canWear, builtOf],
  );
  useEffect(() => {
    scene.current?.setView(view);
  }, [view, tick]);
  const talking = !!talk;
  useEffect(() => {
    scene.current?.setPaused(!!sheet || talking);
  }, [sheet, talking, tick]);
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
  /* 本人と結び付いた住人は、本人が島にいるあいだ出さない（G-102・決定の記録 0073）。結び付けは姿と同じ引き当て。
     描いた姿の無い人（あやとの姿で歩く）でも、結び付いていれば本人が島にいるので出さない */
  useEffect(() => {
    scene.current?.setSelf(charId ?? null);
  }, [charId, tick]);

  /*
   * いまログインしているほかの人（近景だけ。`walkers.ts`・G-102〜G-104）。読むのはログインした人、
   * 書くのは描いたキャラクターを持つ人だけ。見本の口では、同じ箱の別のタブどうしで行き来する（`?walkas=`）
   */
  const uid = auth.user?.uid ?? null;
  const walkLink = useMemo<WalkLink | null>(() => {
    if (poster || !me) return null;
    if (mockFlag !== null) return mockWalk(`mock:${charId ?? "ayato"}`, { bots: 3, at: () => scene.current?.pose() ?? null });
    return uid ? restWalk(GAME_ISLAND, uid, auth.token) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 鍵は人が替わったときだけ作り直す
  }, [poster, !!me, mockFlag, uid, charId]);
  const markRef = useRef<{ icon: string; wear: SceneView["wear"] } | null>(null);
  const walkShown = useRef<WalkerIn[]>([]);
  markRef.current = canWear && look?.kind === "char" ? { icon: look.id, wear: view.wear } : null;
  useEffect(() => {
    if (!walkLink || !ready) return;
    return startWalk({
      link: walkLink,
      pose: () => scene.current?.pose() ?? null,
      mark: () => markRef.current,
      show: (list) => {
        walkShown.current = list;
        scene.current?.setWalkers(list);
      },
      now: mockFlag !== null ? () => Date.now() : now,
      host: els.host,
    });
  }, [walkLink, ready, mockFlag, now, els.host]);

  /* ------------------------------------------------------------ 板と決めるボタン */

  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;
  const openSheet = useCallback((id: SheetId, arg?: string) => setSheet({ id, arg }), []);
  const closeSheet = useCallback(() => {
    wanted.current = null;
    setSheet(null);
    els.keys.focus({ preventScroll: true });
  }, [els.keys]);
  /* 板が開いているあいだ、端末の「戻る」の1段を持つ（戻るで板だけ閉じる。板どうしの切り替えでは
     積まない。メニューと同じ1段を分け合う。backStack.ts） */
  const sheetOpen = sheet !== null;
  const closeRef = useRef(closeSheet);
  closeRef.current = closeSheet;
  useEffect(() => {
    if (!sheetOpen) return;
    return holdBack(() => closeRef.current());
  }, [sheetOpen]);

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

  /**
   * きせかえ小屋（決定 1-7）。キャラクターの無い人も、あやとの決まった姿に持たせられる（G-28 を改めた。
   * あやと 2026-12-09）。板は姿が決まってから出る（`canWear`）
   */
  const openWardrobe = useCallback(() => {
    needMe("wear");
  }, [needMe]);

  /* ------------------------------------------------------------ 住人と話す（近景だけ。interaction.md 4章） */

  /**
   * 会話の札の名前。**本人が出してよいと決めた人だけ**（D-9。`useResidentShow` に名前が在る人）。
   * それ以外は null（札は「島の住人」）。モックサーバーのときだけ、確かめる道具が入れた名前も読む
   * （`__gameMock.names`。本物の口では読まない）
   */
  const nameOf = useCallback(
    (icon: string): string | null => {
      /* 施設の主は、オーナーが付けた呼び名をそのまま（`keepers.ts`） */
      const keeper = keeperOf(icon);
      if (keeper) return keeper.name;
      const n = show.get(icon)?.name;
      if (n) return n;
      if (mockFlag === null) return null;
      return (window as unknown as { __gameNames?: Record<string, string> }).__gameNames?.[icon] || null;
    },
    [show, mockFlag],
  );

  const closeTalk = useCallback(
    (refocus: boolean) => {
      if (!talkRef.current) return;
      talkRef.current = null;
      setTalk(null);
      scene.current?.talk(null);
      up.current.onTalk(false);
      /* 島（`.gi-surface`）へ焦点を戻す。枠が画面の外へ出て閉じたときは戻さない（ページが跳ねる） */
      if (refocus) els.keys.focus({ preventScroll: true });
    },
    [els.keys],
  );

  const openTalk = useCallback(
    (icon: string) => {
      /* 全景では話さない。板が開いているあいだ・もう話しているあいだも開かない */
      if (up.current.mode !== "near" || sheetRef.current || talkRef.current) return;
      const lines = talkLines(icon, new Date(), Math.random, isleRef.current, !!stepRef.current);
      if (!lines.length) return;
      up.current.setMenuOpen(false);
      const t: TalkNow = { icon, name: nameOf(icon), lines, i: 0 };
      talkRef.current = t;
      setTalk(t);
      scene.current?.talk(icon);
      up.current.onTalk(true);
    },
    [nameOf],
  );

  /** 板を押す・Enter・Space。3言のあとの押しで閉じる */
  const nextTalk = useCallback(() => {
    const t = talkRef.current;
    if (!t) return;
    if (t.i + 1 >= t.lines.length) {
      closeTalk(true);
      return;
    }
    const n = { ...t, i: t.i + 1 };
    talkRef.current = n;
    setTalk(n);
  }, [closeTalk]);

  /* 閉じる道: ジョイスティックに触れた・島（板の外）を押した・枠が画面から出た */
  useEffect(() => {
    if (!talking) return;
    const off = () => closeTalk(false);
    els.surface.addEventListener("pointerdown", off);
    els.stickBase.addEventListener("pointerdown", off);
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => !e.isIntersecting)) off();
    });
    io.observe(els.host);
    return () => {
      els.surface.removeEventListener("pointerdown", off);
      els.stickBase.removeEventListener("pointerdown", off);
      io.disconnect();
    };
  }, [talking, closeTalk, els]);

  /* 全景へ戻ったら、近さも会話も消す（全景では話せない） */
  useEffect(() => {
    if (mode === "near") return;
    setFolkNear(null);
    closeTalk(false);
  }, [mode, closeTalk]);

  /**
   * 畑の「収穫する」（決定の記録 0066 段4）。板を開かずに、実った区画を全部その場で収穫する。区画ごとに `farm.harvest` を
   * 1つずつ送り（1つの操作は1つの取引。G-92）、口の答えが返ってから作物を跳ねさせる（G-90）。豊作の区画だけ跳ねが大きく、
   * 豊作が1つでもあれば「豊作！」と1言（確率は出さない。G-38）
   */
  const harvesting = useRef(false);
  const harvestAll = useCallback(
    async (fields: string[]) => {
      if (harvesting.current) return;
      harvesting.current = true;
      const got: string[] = [];
      let bumper = false;
      try {
        for (const field of fields) {
          const had = meNow.current?.farm?.[field]?.crop;
          const r = await act({ type: "farm.harvest", field });
          if (!r.ok) break;
          const crop = r.got?.crop ?? had;
          if (!crop) continue;
          if (!got.includes(materialName(crop))) got.push(materialName(crop));
          if (r.got?.bumper) bumper = true;
          scene.current?.harvestFx(field, findCrop(crop)?.art ?? crop, !!r.got?.bumper);
        }
      } finally {
        harvesting.current = false;
      }
      if (got.length) say(`${bumper ? "豊作！ " : ""}${got.join("・")}がとれたよ`);
    },
    [act, say],
  );

  /** 遊び場1つで何をするか（決めるボタンと、押して着いたときで同じ） */
  const doSpot = useCallback(
    (id: string) => {
      if (id === WARDROBE_AT) return openWardrobe();
      /* 第2版の新しい施設（種の小屋・動物病院・鶏小屋。G-136）。絵が届いて島に描いたものだけ、ここへ来る */
      if (id === "seedShed") return needMe("seed");
      if (id === "vet") return needMe("vet");
      if (id === "coop") return needMe("errand");
      const s = geo.spotById(id);
      if (!s) return;
      switch (s.kind) {
        case "town": {
          const place = PLACES.find((p) => p.id === s.town);
          if (!place) return;
          /* 戻るで、この扉の前の歩く画面へ帰れるように（`backStack.ts` の `markDoor`） */
          markDoor(id);
          leave(place.href);
          return;
        }
        case "market":
          /* 案内の最後（市場の注文）から来たときは、「注文」のタブで開く（レビュー r2 bugs・words） */
          return needMe("market", stepId === "goal" ? "back" : undefined);
        case "store":
          /* 売店は、素材の棚だけの別の板（運営の決定 6-2。市場の板とは別。主はネクストレベルニキ） */
          return needMe("market", "store");
        case "recipe":
          return needMe("recipe");
        case "kitchen":
          return needMe("kitchen");
        case "errand":
          return needMe("errand");
        case "petshop":
          return needMe("petshop");
        case "farm": {
          /* 島の畑（決定の記録 0066 段4）。ログインしていなければ「ログインすると遊べます」（G-86） */
          /* 柵の中で足元にいちばん近い区画（G-150）。柵の外からなら null で、門にいちばん近い空いた区画に植える */
          const pressed = farmBed.current;
          if (!me) return needMe("farm");
          const a = farmAction(me.farm ?? {}, pressed, now());
          if (a.kind === "harvest") return void harvestAll(a.fields);
          return needMe("farm", a.kind === "plant" ? a.field : undefined);
        }
        case "plot":
          if (s.plot && builtOf(s.plot)) openSheet("landmark", s.plot);
          else openSheet("island", s.plot);
          return;
      }
    },
    [geo, leave, needMe, openSheet, builtOf, openWardrobe, stepId, me, now, harvestAll],
  );
  /* 着いた先が住人（`folk:<icon>`）なら話す。描き手は住人の 40 単位手前で止まって、これを返す */
  arrive.current = (id) => (id.startsWith("folk:") ? openTalk(id.slice(5)) : doSpot(id));

  /* 畑の前に立っているあいだ、次に実る時刻に決めるボタンの字を「収穫する」へ替える（時刻で進む。口は書かない。G-91） */
  const [farmWake, setFarmWake] = useState(0);
  useEffect(() => {
    if (focus !== "farm" || !me?.farm) return;
    const t = now();
    const next = Math.min(...Object.values(me.farm).map((j) => (j && j.endsAt > t ? j.endsAt : Infinity)));
    if (!Number.isFinite(next)) return;
    const id = window.setTimeout(() => setFarmWake((n) => n + 1), Math.min(next - t + 50, 2 ** 31 - 1));
    return () => window.clearTimeout(id);
  }, [focus, me, now, farmWake]);

  const action: Action | null = useMemo(() => {
    /* 住人が選ばれていれば「話す」（描き手が遊び場の近さと比べて、住人を選んだときだけ `onFolk` が来る） */
    if (folkNear && mode === "near") return { label: "話す", run: () => openTalk(folkNear.icon), tone: "main" };
    if (focus === WARDROBE_AT) return { label: `${NAMES.wear}に入る`, run: openWardrobe, tone: "main" };
    if (focus === "seedShed" || focus === "vet" || focus === "coop") {
      const id = focus;
      const label = id === "coop" ? "冒険をたのむ" : `${id === "seedShed" ? NAMES.seed : NAMES.vet}に入る`;
      return { label, run: () => doSpot(id), tone: "main" };
    }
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
      case "store":
        return { label: `${STORE_LABEL}に入る`, run, tone: "main" };
      case "recipe":
        return { label: "レシピ屋に入る", run, tone: "main" };
      case "kitchen":
        return { label: "かまどで料理する", run, tone: "main" };
      case "errand":
        /* 札・見出し・案内と同じ「冒険」で言う（レビュー r2・r5 words。「おつかい」から改めた。G-153） */
        return { label: "冒険をたのむ", run, tone: "main" };
      case "petshop":
        return { label: "ペット屋に入る", run, tone: "main" };
      case "farm": {
        /* 実った区画があれば「収穫する」、空いた区画があれば「植える」、それ以外は「畑を見る」（決定の記録 0066 段4） */
        const a = me ? farmAction(me.farm ?? {}, null, now()) : null;
        return { label: FARM_ACTION_LABEL[a?.kind ?? "look"], run, tone: "main" };
      }
      case "plot": {
        const pl = PLOTS.find((p) => p.id === s.plot);
        if (!pl) return null;
        /* 決めるボタンは2行まで。長い名前（「スケート場のクリスマスマーケット…」）は『…』で切れるので、
           名前を外して動詞だけにする（名前は建物の看板と、開いた板の見出しに出る。§33.3） */
        const built = builtOf(pl.id);
        /* 工事まえ（縄で囲った区画と、布をかけた足場。G-154）は、何が建つ予定かを見る */
        if (!built && !isPlaced(island ?? { open: {} }, pl.id)) return { label: "工事の予定を見る", run, tone: "main" };
        if (pl.name.length > 8) return { label: built ? "建物を見る" : "工事を見る", run, tone: "main" };
        return { label: built ? `${pl.name}を見る` : `${pl.name}の工事を見る`, run, tone: "main" };
      }
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- farmWake は畑の作物が実った時刻に字を替えるためだけ
  }, [focus, folkNear, mode, geo, doSpot, openTalk, openWardrobe, builtOf, me, now, farmWake, island]);
  runAction.current = () => action?.run();

  /* Esc: 会話がいちばん先、次に板（島そのものは閉じない。出るボタンも無い）。メニューの Esc は `Menu.tsx` */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      if (talkRef.current) {
        e.preventDefault();
        closeTalk(true);
      } else if (sheetRef.current) {
        e.preventDefault();
        closeSheet();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [closeSheet, closeTalk]);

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

  /* ------------------------------------------------------------ メニュー（時計のパネル。interaction.md 3章） */

  const { fresh, any: anyFresh, mark } = useMenuFresh(me, island);
  useEffect(() => {
    up.current.onFresh(anyFresh);
  }, [anyFresh]);

  /* 板を開いたら: パネルを閉じる（板とパネルを重ねない）・そのタイルの点を消す・建設クエストを見た */
  const sheetId = sheet?.id ?? null;
  useEffect(() => {
    if (!sheetId) return;
    up.current.setMenuOpen(false);
    if (sheetId === "bag") mark("bag");
    if (sheetId === "island") mark("build");
    if (sheetId === "hobby" && sheet?.arg) mark(sheet.arg as TileId);
    if (sheetId === "island" && me) seen("quest");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 板が開いたときだけ
  }, [sheetId]);

  const onTile = useCallback(
    (id: TileId | MenuLink) => {
      /* 遊び方は島の外の面へ出る。**メニューを閉じてから出ない**（記録 #362）: 閉じると、メニューが持っていた
         戻るの1段を `backStack.ts` が1拍あとに `history.go(-1)` で戻し、その戻るが `/play` への移動を打ち消して
         `/` に残っていた。開いたまま出れば、島の枠が外れたときに段は数えずに捨てられる（移った先の履歴に段の印が無い） */
      if (id === "howto") return leave("/play");
      up.current.setMenuOpen(false);
      /* 持ち物はログインが要る。趣味の板・建築観察・行き方は、ログインしていなくても見られる */
      if (id === "bag") needMe("bag");
      else if (id === "route") openSheet("route");
      else if (id === "build") openSheet("island");
      else openSheet("hobby", id);
    },
    [needMe, openSheet, leave],
  );

  /* 行き方（G-128）。板を閉じて、足元から行き先の戸口まで足あとを出す。歩くのは本人（自動では歩かない・ワープしない） */
  const guideTo = useCallback(
    (spot: string) => {
      closeSheet();
      scene.current?.setRoute(spot);
    },
    [closeSheet],
  );
  /** 島に描いた第2版の新しい施設（絵の届いたものだけ。描き手と同じ見方） */
  const drawn = useMemo(() => newFacilities(def).filter(([, h]) => hasGameArt(h.art)).map(([k]) => k), [def]);
  const has = useCallback((spot: string) => !!geo.spotById(spot) || drawn.includes(spot), [geo, drawn]);
  /** 行き方の行き先。地区ごとに、島に在る遊び場だけ（G-136） */
  const routes = useMemo<RouteGroup[]>(() => {
    const pick = (xs: [string, string][]) => xs.filter(([id]) => has(id)).map(([id, name]) => ({ id, name }));
    const placed = plotOrder().filter((x) => isPlaced(island ?? { open: {} }, x.id));
    return [
      { name: "趣味の場所", items: pick([["kitchen", NAMES.kitchen], ["farm", NAMES.farm], ["coop", NAMES.coop], ["errand", NAMES.errand]]) },
      {
        name: "お店",
        items: pick([
          ["market", NAMES.market],
          ["store", STORE_LABEL],
          ["recipe", NAMES.recipe],
          ["seedShed", NAMES.seed],
          ["petshop", NAMES.petshop],
          ["vet", NAMES.vet],
          [WARDROBE_AT, NAMES.wear],
        ]),
      },
      { name: "名所", items: pick(placed.map((x) => [`plot:${x.id}`, x.name])) },
    ];
  }, [has, island]);
  /*
   * 全景で押した建物・区画（G-155。記録 #372）。区画は板（工事まえ・工事中・建った名所）、街の入口はその面へ（札のリンクと同じ）。
   * 店と遊びの場所は降りずに、名前と入りかたをお知らせで返す（ワープを置かない。G-128・G-129）
   */
  farTap.current = (id) => {
    const s = geo.spotById(id);
    if (s?.kind === "plot" || s?.kind === "town") return doSpot(id);
    const name = routes.flatMap((g) => g.items).find((x) => x.id === id)?.name;
    if (name) say(`${name}。島を歩いて、戸口から入ってね`);
  };

  /* 枠の大きさ（パネルの中の「今日の島」と一言を、近景と低い広い枠でだけ出す） */
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = els.host;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [els.host]);

  /* ------------------------------------------------------------ +N（コインとジュエルの増減。interaction.md 3.6） */

  /** 出している +N（無ければ null）。k は出し直すたびに替え、浮く動きを最初からにする */
  const [purse, setPurse] = useState<{ coins: number; jewels: number; k: number } | null>(null);
  const purseLast = useRef<{ coins: number; jewels: number } | null>(null);
  const purseSum = useRef({ coins: 0, jewels: 0 });
  const purseGather = useRef(0);
  const purseHide = useRef(0);
  /** 板が開いている・話しているあいだは貯めて、閉じたあとに出す */
  const purseHold = !!sheet || talking;
  const purseHoldRef = useRef(purseHold);
  purseHoldRef.current = purseHold;
  const flushPurse = useCallback(() => {
    purseGather.current = 0;
    if (purseHoldRef.current) return;
    const { coins, jewels } = purseSum.current;
    if (!coins && !jewels) return;
    purseSum.current = { coins: 0, jewels: 0 };
    setPurse({ coins, jewels, k: Date.now() });
    window.clearTimeout(purseHide.current);
    purseHide.current = window.setTimeout(() => setPurse(null), PURSE_SHOW_MS);
  }, []);
  useEffect(() => {
    if (!me) {
      purseLast.current = null;
      return;
    }
    const was = purseLast.current;
    purseLast.current = { coins: me.coins, jewels: me.jewels.n };
    /* はじめて読めたときは出さない（増えたのではなく、知っただけ） */
    if (!was) return;
    const dc = me.coins - was.coins;
    const dj = me.jewels.n - was.jewels;
    if (!dc && !dj) return;
    purseSum.current = { coins: purseSum.current.coins + dc, jewels: purseSum.current.jewels + dj };
    /* 600ms のあいだの増減は足して1つにする（受け取りと買いが続いたときに、+N を何枚も重ねない） */
    if (!purseGather.current) purseGather.current = window.setTimeout(flushPurse, PURSE_GATHER_MS);
  }, [me, flushPurse]);
  useEffect(() => {
    if (!purseHold && !purseGather.current) flushPurse();
  }, [purseHold, flushPurse]);
  useEffect(
    () => () => {
      window.clearTimeout(purseGather.current);
      window.clearTimeout(purseHide.current);
    },
    [],
  );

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
        folk: roster.map((f) => f.icon),
        guideTo,
        has,
      }
    : null;

  if (poster) return null;

  /* ------------------------------------------------------------ 画面 */

  /* 案内の字は近景の帯にだけ出す（interaction.md 3.8）。全景では札の輪で指し、帯は島の一言の場所と
     ぶつかるので出さない。お知らせ（toast）と、遊べない理由は全景でも出す（押した結果なので） */
  const line = toast ?? (down ? WHY[down] : mode === "near" ? (step?.say ?? null) : null);
  const guideSpot = !toast && step && !step.at.startsWith("menu:") ? step.at : null;
  /* 案内がメニューのタイルを指しているとき、パネルが開いていればそのタイルに輪（閉じていれば時計に輪。島の枠） */
  const guideTile = step?.at.startsWith("menu:") ? step.at.slice(5) : null;
  const wide = !!box && box.w >= 640;
  const low = !!box && box.h < 640;
  /* 今日の島（「1年前の今日は…」）はメニューに置かない。トップページの「これまで」の章の下へ移した
     （オーナー 2026-12-09「寄せた時のメニューには要らない」。記録 #362）。一言は低い広い枠だけ */
  const extra =
    props.cover && box && wide && low ? (
      <p className="gm-tagline">
        <Say t={HERO.tagline} />
      </p>
    ) : null;

  const sheets = sheet && (
    <div className="play-sheets">
      {sheet.id === "needlogin" && (
        /* 見出しで問いを立てず、答え（ログインすると何ができるか）と、ログインなしでできることを言う（レビュー r5 words）。
           ログインのボタンは置かない: Google の審査（#147）が通るまで遊びの中に置かない（G-86・決定の記録 0051 決定3。
           いま押すと「未確認アプリ」の警告が出る） */
        <Sheet title={down ? "少し待ってね" : "ログインすると遊べます"} onClose={closeSheet}>
          <div className="g-signin">
            <img className="g-bird" src="/tip/bird-deliver.webp" alt="" width={110} height={110} />
            {down ? (
              <p className="g-lead">{WHY[down]}</p>
            ) : (
              /* G-86 の「1行だけ」。ログインなしでできること（歩く・図鑑）は、画面で仕様として言わない（§6。決定 6-22） */
              <p className="g-lead">ログインすると、料理を作ったり、配信で見た建物を建てたりできます。</p>
            )}
          </div>
        </Sheet>
      )}
      {sheet.id === "island" && <IslandSheet p={play ?? { island, close: closeSheet, leave }} focus={sheet.arg} />}
      {sheet.id === "landmark" && sheet.arg && <LandmarkSheet id={sheet.arg} close={closeSheet} leave={leave} />}
      {sheet.id === "hobby" && sheet.arg && (
        <HobbySheet
          id={sheet.arg as HobbyId}
          p={{ me, island, close: closeSheet, leave, guideTo, play, seen: me ? seen : undefined }}
        />
      )}
      {sheet.id === "route" && <RouteSheet groups={routes} go={guideTo} close={closeSheet} />}
      {play && sheet.id === "seed" && <SeedSheet p={play} />}
      {play && sheet.id === "vet" && <VetSheet p={play} />}
      {play && sheet.id === "kitchen" && <KitchenSheet p={play} />}
      {play && sheet.id === "farm" && <FarmSheet p={play} field={sheet.arg} />}
      {play && sheet.id === "errand" && <ErrandSheet p={play} />}
      {play && sheet.id === "recipe" && <ShopSheet p={play} />}
      {play && sheet.id === "petshop" && <PetShopSheet p={play} />}
      {play && sheet.id === "market" && sheet.arg !== "store" && <MarketSheet p={play} />}
      {play && sheet.id === "market" && sheet.arg === "store" && <StoreSheet p={play} />}
      {play && sheet.id === "bag" && <BagSheet p={play} />}
      {play && canWear && sheet.id === "wear" && <WearSheet p={play} />}
    </div>
  );

  return (
    <div className="gi-play" data-ready={ready ? "1" : undefined} data-sheet={sheet ? "1" : undefined}>
      {line && ready && (
        <div className={toast ? "play-band is-say" : "play-band"} role="status" aria-live="polite">
          <img src="/tip/bird-s.webp" alt="" width={34} height={34} />
          <p>{line}</p>
          {guideSpot && focus !== guideSpot && !sheet && (
            <button className="play-band-go" onClick={() => scene.current?.setRoute(guideSpot)}>
              行き方
            </button>
          )}
        </div>
      )}

      {/* +N。いつも置いておき（読み上げの場所を先に作る）、増減したときだけ中身を入れる */}
      <div className="gm-toast" role="status" aria-live="polite">
        {purse && (
          <span className="gm-toast-in" key={purse.k}>
            {/* 並びはジュエル、コイン（G-152） */}
            {purse.jewels !== 0 && <PurseDiff kind="jewel" n={purse.jewels} />}
            {purse.coins !== 0 && <PurseDiff kind="coin" n={purse.coins} />}
          </span>
        )}
      </div>

      {action && !sheet && !talk && zoom === "big" && (
        <button className={`play-act is-${action.tone}${guideSpot === focus ? " is-guide" : ""}`} onClick={action.run}>
          <span>{action.label}</span>
          {action.tone === "go" && <Icon name="right" size={18} />}
        </button>
      )}

      {/* 自動で歩く（G-128。オーナー 2026-12-09「行き方を押すと矢印で表示されるが、自動歩きボタン欲しい」）。
          行き方の足あとが出ているあいだ、決めるボタンの上に出る。歩いている途中・見わたしのあいだ・板・会話・メニューのあいだは出さない */}
      {route && !route.auto && mode === "near" && !sheet && !talk && !props.menuOpen && zoom === "big" && (
        <button type="button" className={action ? "play-auto is-up" : "play-auto"} onClick={() => scene.current?.walkRoute()}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <ellipse cx="8" cy="15" rx="3.2" ry="4.6" fill="currentColor" transform="rotate(-12 8 15)" />
            <ellipse cx="16" cy="8" rx="3.2" ry="4.6" fill="currentColor" transform="rotate(12 16 8)" />
          </svg>
          <span>自動で歩く</span>
        </button>
      )}

      {talk && <Talk t={talk} onNext={nextTalk} onClose={() => closeTalk(true)} />}

      {/* 見わたす ↔ もどる（G-131 の2段・G-144。オーナー 2026-12-09「寄りの場合に二段階ズーム切り替えボタン欲しい」
          「ひろくの時はジョイスティックで動けはせず、カメラだけ動くようにしたい」。記録 #362）。
          右上の時計の下。いつも置いておき、近景のときだけ見せる（`gameisle.css`。札をもぐらせる箱にも数える） */}
      <button
        type="button"
        className="gi-zoom"
        data-zoom={zoom}
        onClick={flipZoom}
        aria-label={zoom === "big" ? UI.peek : UI.peekBack}
      >
        <LookAroundArt back={zoom === "small"} />
        <span className="gi-zoom-cap" aria-hidden="true">
          {zoom === "big" ? UI.peekCap : UI.peekBackCap}
        </span>
      </button>

      <Menu
        slot={els.menuSlot}
        watch={els.watch}
        open={props.menuOpen}
        setOpen={props.setMenuOpen}
        me={me}
        name={me ? (auth.user?.name ?? null) : null}
        look={look}
        fresh={fresh}
        guide={guideTile}
        onTile={onTile}
        extra={extra}
      />

      {sheets && createPortal(sheets, document.body)}
      {ups[0] &&
        createPortal(
          <div className="play-sheets gh-up-layer">
            <LevelUp key={`${ups[0].hobby}-${ups[0].level}`} hobby={ups[0].hobby} level={ups[0].level} onClose={() => setUps((q) => q.slice(1))} />
          </div>,
          document.body,
        )}
    </div>
  );
}

/** +N の1つ（コインかジュエル）。見た目は「+12」、読み上げは「コイン 12 ふえた」 */
function PurseDiff({ kind, n }: { kind: "coin" | "jewel"; n: number }) {
  const label = kind === "coin" ? "コイン" : "ジュエル";
  return (
    <span className={`gm-toast-n is-${kind}`}>
      <img src={UI_ART[kind]} alt="" width={20} height={20} draggable={false} />
      <b aria-hidden="true">{n > 0 ? `+${n}` : `−${-n}`}</b>
      <span className="g-sr">{`${label} ${Math.abs(n)} ${n > 0 ? "ふえた" : "へった"}`}</span>
    </span>
  );
}

/**
 * 見わたすのボタンの絵: 紙の丸に、茶の縁の双眼鏡（Apple マップの Look Around と同じ「その場から見わたす」の記号）。
 * 見わたしているあいだ（`back`）は、丸の地を空の青にして、もどるボタンだと分かるようにする
 */
function LookAroundArt({ back }: { back: boolean }) {
  return (
    <svg className="gi-zoom-art" viewBox="0 0 48 48" width={52} height={52} aria-hidden="true">
      <circle cx="24" cy="24" r="21.5" fill={back ? "#d9efff" : "#fff8ea"} stroke="#a86115" strokeWidth="2.5" />
      <path d="M17 15.5h4.4v6.2H17zM26.6 15.5H31v6.2h-4.4z" fill="#8f5524" stroke="#5b3a15" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M21.4 19.5h5.2v4.2h-5.2z" fill="#6b4220" stroke="#5b3a15" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="17.6" cy="28.4" r="6.6" fill="#b8763a" stroke="#5b3a15" strokeWidth="2.2" />
      <circle cx="30.4" cy="28.4" r="6.6" fill="#b8763a" stroke="#5b3a15" strokeWidth="2.2" />
      <circle cx="17.6" cy="28.4" r="3.6" fill="#bfe3fb" stroke="#5b3a15" strokeWidth="1.4" />
      <circle cx="30.4" cy="28.4" r="3.6" fill="#bfe3fb" stroke="#5b3a15" strokeWidth="1.4" />
      <path d="M15.8 26.9a2 2 0 0 1 1.6-1.2M28.6 26.9a2 2 0 0 1 1.6-1.2" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <path d="M10.5 12.5A17 17 0 0 1 20 6.6" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.9" />
    </svg>
  );
}
