"use client";

/**
 * **Ver.4 の島を歩く層。**（#1713・#1810 の A-2。V4 仕様 21章・V-X02-1・V-X08-6）
 *
 * 島の枠（`../GameLive.tsx`）と分かれ道（`../PlayPick.tsx`）から、切り替えの目印で Ver.4 の島を描く人にだけ
 * 読み込まれる。いまの版の遊ぶ層（`../PlayLayer.tsx`）と同じ枠の約束（`PlayProps`）で動き、描き手（`../scene.ts`）に
 * Ver.4 の島の定義（`district.ts` の `ISLAND4`）を渡して、Ver.4 の口（`api4.ts`）だけを読む。
 *
 * ## 島の上
 *
 * - 3つの地区（バザール・新市街・旧市街）・建物・名所の予定地・基本採集の場所・休む場所・展望台・乗り場・飲食店街を、
 *   歩いて行ける形で置く。採集の場所は、口の答えで出ているものだけ食材の絵を足元に置き、近づくと決めるボタンが
 *   「拾う」「揺する」「掘る」になる。地区に入ったら、帯に地区の名前を1回出す
 * - 休む場所に入ると `rest.start`、出ると `rest.stop` を送る（V-D03-4。`district.ts` の `restIntent`）
 * - 施設に着いて決めるボタンを押すと、Ver.4 の板がシートで開く。板は確かめ台の部品（`*Bench.tsx`）を**中身を直さずに**
 *   包み、**1枚ずつ受け止め（`Guard`）の中に置く。** 描けなかった板には「いま開けませんでした」とだけ出し、
 *   口の答えが替わったら描き直す（V-X08-6）。島とほかの板は、そのまま動く
 * - Ver.4 に無い遊びの建物（畑・冒険・動物病院・野鳥の巣箱）は、決めるボタンの的にしない（撤去は #1776）
 *
 * ## メニュー（V-X02-1。`Menu4.tsx`）
 *
 * 持ち物・島民レベル（デイリーを含む）・図鑑・着せ替え・5つの趣味・ショート編集所・島の発展・行き方・遊び方。
 * 趣味のタイルは、その趣味のレベルと遊ぶ場所を出し、行き方を引ける（遊ぶのは、その場所まで歩いてから。V-D05-7）。
 *
 * ## 物語の層（#1810 の PR 4。`slot4.ts`）
 *
 * `StoryLayer4` が在れば、島の上に1つだけ描き、`StoryHost4` を渡す。物語の層が無いあいだも島は動く。
 * 物語の層が決めるボタンを隠しているあいだ（`hideAction`）は、ボタンも決めるキーも無い。物語の操作の断りは、島の画面の
 * 字を出さない（`host4.ts` の `storyOp4`）。点を行き先にした印は、点を描き手に渡したあとで引く（`routeAfterSpots4`）
 *
 * ## いまの版の島から持ってきたもの（読み方は移行の文書 表8-13）
 *
 * - **ほかの人の歩く姿**（いまの G-102〜G-104。`walk4.ts`）。いまの版の道具（`../walkers.ts`）で、印の置き場だけ
 *   Ver.4 の島の名前に分ける。本人と結び付いた住人は出さない（`setSelf`）・住人の持たせた料理（`setHeld`）も同じ
 * - **連れたペット**（着せ替えの `book.wear.pet`。V-A02-1）。足元について歩く。歩いた距離は送らない（満腹度は時間でだけ
 *   減る。V-C08-6。いまの G-125 の距離の送りは置き換えた）
 * - **ほかの人の連れたペット**（V-A03-1）。自分が連れている子（島に絵の在る子）を印の `pet` に書き（`walk4.ts`）、
 *   読んだ印に `pet` があれば、その人のうしろについて歩く（描き手が Ver.4 の島だけで描く。表8-15）
 * - **コインとジュエルの +N**（`purse4.tsx`）・**メニューの赤い点**（`fresh4.ts`・`useFresh4.ts`）
 * - **自動で歩く**（いまの G-128）・くらしが読めなかったときの読み直し・低い広い枠のメニューの一言
 */

import "../game.css";
import "./level4.css";
import "./isle4.css";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useHeld, useResidentShow } from "@/lib/liveStats";
import Icon from "@/components/ui/IconCore";
import Say from "@/components/ui/Say";
import { HERO, UI } from "@/content/voice";
import { PLACES } from "@/components/island/layout";
import { rosterOf } from "@/components/island/roster";
import { PETS, PLOTS, STOVES, isPlaced, type IslandState, type MaterialId } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { RESIDENTS } from "@/content/residents";
import { realApi } from "../api";
import { liteLevel, markRunning, watchLost } from "../guard";
import { holdBack, markDoor } from "../backStack";
import { holdForLeave, releasePaint } from "../hold";
import { materialArt } from "../art";
import { figureOf, type Look } from "../look";
import { makeGeo } from "../layout";
import { FOLK_MAX, createScene, type ExtraSpot, type Scene, type SceneView, type WalkerIn } from "../scene";
import { mockWalk, restWalk, startWalk, type WalkLink } from "../walkers";
import { keeperOf } from "../keepers";
import { NAMES } from "../words";
import { Sheet } from "../ui";
import Talk, { type TalkNow } from "../Talk";
import { talkLines } from "../talk";
import { LandmarkSheet } from "../IslandSheet";
import type { PlayProps } from "../PlayLayer";
import { realApi4, type Body4, type Gathered4, type Hobby4, type Res4, type View4 } from "./api4";
import { DECK4, DISTRICTS4, EATS4, GATHER4, ISLAND4, PLACES4, districtAt, placeOf, restIntent, restNear, type DistrictId4 } from "./district";
import { foodName } from "./GatherBench";
import { WHY, HeadCard, QuestCards, gatheredLine, nextChange, progressLine } from "./LevelBench";
import { travelLine } from "./TravelBench";
import { shopLine } from "./ShopBench";
import { marketLine } from "./MarketBench";
import { studioLine } from "./StudioBench";
import { boostLine, boostOf } from "./Boost";
import TravelBench from "./TravelBench";
import CookBench from "./CookBench";
import GourmetBench from "./GourmetBench";
import PhotoBench from "./PhotoBench";
import ShopBench from "./ShopBench";
import StudioBench from "./StudioBench";
import MarketBench from "./MarketBench";
import PetBench from "./PetBench";
import BookBench from "./BookBench";
import CoopBench from "./CoopBench";
import { V4Defs } from "./ui";
import Guard from "./Guard";
import Menu4, { HOBBY4_NAME, type Tile4 } from "./Menu4";
import { StoryLayer4, type Board4, type StoryHost4 } from "./slot4";
import { GOAL4, routeAfterSpots4, storyOp4 } from "./host4";
import Quiet from "./Quiet";
import { PurseBand4, usePurse4 } from "./purse4";
import { useFresh4 } from "./useFresh4";
import { WALK_ISLAND4, walkMark4, wearOf4, type WearIn4 } from "./walk4";

/** 帯に1行を出しておく長さ */
const SAY_MS = 3600;
/** 島の開き（名所の予定地）を読み直す間 */
const ISLAND_MS = 60_000;
/** 遊び場の届く近さ（描き手の `REACH` と同じ物差し。縦は 1.4 倍に縮めて測る） */
const REACH = 64;
/** くらしが読めなかったときに読み直すまでの間（ミリ秒。最後の間をくり返す。いまの版の層と同じ） */
const ME_RETRY_MS = [2000, 5000, 15000, 30000, 60000];
/** 読み直さない断り（ログインしていない・切り替えの前でテスターではない） */
const NO_RETRY = new Set(["signin", "closed"]);

/** 日本時間で数えた通算日数（住人の顔ぶれの日替わりの種。いまの版の層と同じ数え方） */
const jstDay = (d: Date) => Math.floor((d.getTime() + 9 * 3600000) / 86400000);

/** 描き手が島に描ける着せ替え（迎えた子の絵・料理の絵が島に在るか） */
const WEAR_OK = { pet: (id: string) => PETS.some((p) => p.id === id), dish: (slug: string) => !!recipeBySlug(slug) };

/** 撮影の台（`?v4mock=1`）で、見本の歩く人のうち2人に連れさせるペット（ほかの人の画面のペット。V-A03-1） */
const MOCK_PETS4 = PETS.slice(1, 3).map((p) => p.id);

/** Ver.4 に無い遊びの建物（決めるボタンの的にしない。撤去は #1776） */
const DROP = ["farm", "errand", "vet", "coop"] as const;

/** 板の見出し */
const TITLE: Record<Board4, string> = {
  level: "島民レベル",
  book: "図鑑",
  wear: "着せ替え",
  bag: "持ち物",
  store: "売店",
  market: "市場",
  cook: "クッキング",
  travel: "旅歩き",
  gourmet: "美食家",
  photo: "名所写真家",
  pet: "ペット",
  studio: "ショート編集所",
  coop: "島の発展",
};

/** 趣味の遊ぶ場所（場所の ID。`district.ts` の `PLACES4`） */
const HOBBY_PLACE: Record<Hobby4, string> = {
  travel: "busstop",
  cook: "kitchen",
  gourmet: "diner",
  photo: "tower",
  pet: "petshop",
};

/** 場所の ID → 描き手の遊び場の鍵（行き方の行き先） */
const PLACE_SPOT: Record<string, string> = {
  busstop: "busstop",
  hostel: "inn",
  kitchen: "kitchen",
  store: "store",
  market: "market",
  diner: "eat:bazaar",
  tower: "tower",
  recipe: "recipe",
  edit: "seedShed",
  petshop: "petshop",
};

/** 島の画面だけが言い分ける断りの理由（確かめ台の字は台の言い方なので、島の上では置き換える） */
const WHY_ISLE: Record<string, string> = {
  signin: "ログインすると遊べます。",
  closed: "いまは遊べません。少し待ってから開き直してください。",
};
const whyOf = (why: string) => WHY_ISLE[why] ?? WHY[why] ?? "うまくいきませんでした。もう一度押してください。";

type Action = { label: string; run: () => void; tone: "main" | "go" };
/** 開いているシート。板か、趣味の1枚か、行き方か、ログインの1行か */
type Sheet4 = { kind: "board"; id: Board4 } | { kind: "hobby"; id: Hobby4 } | { kind: "route" } | { kind: "signin" } | { kind: "landmark"; id: string };

/** 確かめる道具の口（手元の配りで `?v4mock=1` のときだけ。撮影の台が読む） */
export type Game4Hook = {
  where: () => ReturnType<Scene["where"]> | null;
  peek: (x: number, y: number, s: number) => void;
  near: (at: string) => void;
  open: (b: Board4) => void;
  menu: (o: boolean) => void;
  focus: () => string | null;
  spots: () => { id: string; x: number; y: number }[];
  /** 描き手へ渡した、ほかの人（近い順。`walkers.ts`）と、その人が連れているペット */
  walkers: () => { icon: string; x: number; y: number; walking: boolean; pet: string | null }[];
  /** 描き手へ渡した、連れているペット（連れていなければ null） */
  pet: () => string | null;
  /** メニューのタイルごとの赤い点 */
  fresh: () => Record<string, boolean>;
  /** 行き方の道を引く（`StoryHost4.route` と同じ口。場所の ID か点） */
  route: (to: string | readonly [number, number] | null) => void;
  /** 物語の層の決めるボタンを隠す（`StoryHost4.hideAction` と同じ口） */
  hideAction: (on: boolean) => void;
};

export default function Isle4(props: PlayProps & { first: unknown; mock: boolean }) {
  const { els, folk, firstTap, onReady, mode, pendingAt, far, mock } = props;
  const def = ISLAND4;
  const geo = useMemo(() => makeGeo(def), [def]);
  const auth = useAuth();
  const router = useRouter();
  /* 別の面へ出ていく。移り先が出るまで島の絵を描き直さない（いまの版の島と同じ。`../hold.ts`） */
  const leave = useCallback(
    (href: string) => {
      holdForLeave();
      router.push(href);
    },
    [router],
  );
  useEffect(() => releasePaint, []);
  const scene = useRef<Scene | null>(null);
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  const [focus, setFocus] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet4 | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef(0);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [island, setIsland] = useState<IslandState | null>(null);
  const [pos, setPos] = useState<StoryHost4["pos"]>(null);
  const [claimed, setClaimed] = useState<{ label: string; run: () => void } | null>(null);
  const [held, setHeld] = useState(false);
  /** 物語の層が決めるボタンを隠しているか（物語の板を開いているあいだ。`StoryHost4.hideAction`） */
  const [actionHidden, setActionHidden] = useState(false);
  const show = useResidentShow();
  /** 住人（キャラクター）の持たせている料理（いまの版の層と同じ。決定の記録 0057） */
  const heldDishes = useHeld();
  /** 行き方の行き先と、「自動で歩く」でその道を歩いている途中か（G-128。描き手が知らせる） */
  const [route, setRouteNow] = useState<{ id: string; auto: boolean } | null>(null);

  /* ------------------------------------------------------------ 口 */

  const signedIn = mock || !!auth.user;
  const token = useCallback(async () => (mock ? "mock" : auth.token()), [mock, auth]);
  const api = useMemo(() => realApi4(token), [token]);
  const [view, setView] = useState<View4 | null>(() => (props.first as View4 | null) ?? null);
  const [why, setWhy] = useState<string | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  const say = useCallback((text: string) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), SAY_MS);
  }, []);

  const reload = useCallback(async () => {
    if (!signedIn) return;
    const r = await api.me();
    if (r.ok) {
      setView(r.me);
      setWhy(null);
    } else setWhy(r.why);
  }, [api, signedIn]);

  useEffect(() => {
    if (!signedIn || viewRef.current) return;
    void reload();
  }, [signedIn, reload]);

  /*
   * **くらしが読めなかったら、押されるまで待たない**（いまの版の層と同じ）。口の目覚めの遅さ・電波の谷・保守の窓は、
   * 待てば抜ける。2秒・5秒・15秒・30秒、そのあとは1分おきに読み直し、電波が戻った・画面に戻ってきたときはすぐ読む。
   * ログインしていない・切り替えの前でテスターではない（`closed`）は、待っても替わらないので読み直さない
   */
  const retry = !!why && !NO_RETRY.has(why);
  useEffect(() => {
    if (!retry) return;
    let gone = false;
    let miss = 0;
    let timer = 0;
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void read(), ME_RETRY_MS[Math.min(miss++, ME_RETRY_MS.length - 1)]);
    };
    const read = async () => {
      if (gone) return;
      window.clearTimeout(timer);
      await reload();
      if (!gone) later();
    };
    later();
    const wake = () => {
      miss = 0;
      void read();
    };
    window.addEventListener("online", wake);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      window.removeEventListener("online", wake);
    };
  }, [retry, reload]);

  /* ポイントやスタミナが戻る時刻に読み直す（確かめ台と同じ。欄が無くても投げない） */
  const due = view ? nextChange(view) : null;
  useEffect(() => {
    if (!due) return;
    const timer = window.setTimeout(() => void reload(), Math.min(30 * 60_000, Math.max(1000, due - Date.now() + 500)));
    return () => window.clearTimeout(timer);
  }, [due, reload]);
  /* 画面に戻ってきたら読み直す */
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === "visible") void reload();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reload]);

  /**
   * 送った答えを映す。結果の1行は、板が開いていれば板の頭に、閉じていれば帯に出す。
   * `quiet` のときは断りの字を出さない（物語の操作の断りは物語の層が自分の言い方で出す。`slot4.ts` の `send`）
   */
  const take = useCallback(
    (r: Res4, quiet = false) => {
      if (r.me) setView(r.me);
      let line: string | null;
      let bad = false;
      if (r.ok) {
        const got = gatheredLine(r.got?.gathered as Gathered4 | undefined) ?? travelLine(r.got) ?? shopLine(r.got, r.me.travel?.names?.foods)
          ?? marketLine(r.got) ?? studioLine(r.got) ?? boostLine(r.got);
        line = [got, progressLine(r.got?.progress)].filter(Boolean).join("・") || null;
      } else {
        if (quiet) return;
        line = whyOf(r.why);
        bad = true;
      }
      if (!line) return;
      if (sheetRef.current) setNote({ text: line, bad });
      else say(line);
    },
    [say],
  );

  const send = useCallback(
    async (body: Body4): Promise<Res4> => {
      if (!signedIn) return { ok: false, why: "signin" };
      setBusy(true);
      try {
        const r = await api.act(body);
        take(r, storyOp4(body.type));
        return r;
      } finally {
        setBusy(false);
      }
    },
    [api, signedIn, take],
  );
  /* 板の部品が口を直に呼んで受け取った答え（クッキング・美食家ほか）も、島の状態に映す。
   * 物語の「開く」手順（`open4.ts`）もここから送る（知らせの行と押せない間を出さない。進んだ手順は物語の欄に出る） */
  const setViewFromBoard = useCallback((v: View4) => setView(v), []);
  const boardApi = useMemo(
    () => ({
      me: async () => {
        const r = await api.me();
        if (r.me) setView(r.me);
        return r;
      },
      act: async (body: Body4) => {
        const r = await api.act(body);
        if (r.me) setView(r.me);
        return r;
      },
    }),
    [api],
  );

  /* 名所の予定地の建ち具合（島で共有。ログインしていなくても読める） */
  useEffect(() => {
    let alive = true;
    const read = () =>
      void realApi(async () => null)
        .island()
        .then((s) => {
          if (alive && s) setIsland(s);
        });
    read();
    const id = window.setInterval(read, ISLAND_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  /* ------------------------------------------------------------ 描き手 */

  const runAction = useRef<() => void>(() => {});
  const arrive = useRef<(spot: string) => void>(() => {});
  const moved = useRef<(x: number, y: number) => void>(() => {});
  const [folkNear, setFolkNear] = useState<{ icon: string } | null>(null);
  const up = useRef(props);
  up.current = props;
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const roster = useMemo(() => rosterOf(folk.filter((f) => f.icon), FOLK_MAX, jstDay(new Date())), [folk]);

  useEffect(() => {
    let dead = false;
    let made: Scene | null = null;
    const lite = liteLevel();
    const unmark = markRunning();
    const unlost = watchLost(els.host, () => window.location.reload());
    createScene({
      def,
      host: els.host,
      surface: els.surface,
      keys: els.keys,
      stick: { base: els.stickBase, knob: els.stickKnob },
      folk: roster.map((f) => ({ icon: f.icon, held: null })),
      lite,
      v4: { drop: DROP },
      ev: {
        onFocus: (id) => setFocus(id),
        onReady: () => {
          setReady(true);
          readyRef.current();
        },
        onAction: () => runAction.current(),
        onArrive: (id) => arrive.current(id),
        onMode: (m, phase) => up.current.onMode(m, phase),
        onFolk: (near) => setFolkNear(near && up.current.mode === "near" ? near : null),
        onMove: (x, y) => {
          moved.current(x, y);
          up.current.onMove(x, y);
        },
        onFarTap: (id) => farTap.current(id),
        onRoute: (r) => setRouteNow(r),
      },
    })
      .then((s) => {
        if (dead) s.destroy();
        else {
          made = s;
          scene.current = s;
          setTick((n) => n + 1);
        }
      })
      .catch(() => {
        /* 描けない端末（WebGL が無い）。表紙の絵と入口のリンクがそのまま残る */
      });
    return () => {
      dead = true;
      made?.destroy();
      scene.current = null;
      unlost();
      unmark();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 描き手は1回だけ作る
  }, []);

  const farTap = useRef<(id: string) => void>(() => {});

  /* 描き手を呼んだ「押した」を渡す */
  const tapped = useRef(false);
  useEffect(() => {
    if (!ready || tapped.current || !firstTap) return;
    tapped.current = true;
    scene.current?.tapAt(firstTap.x, firstTap.y);
  }, [ready, firstTap]);

  /* 段（島の枠が持つ）を描き手へ */
  useEffect(() => {
    if (!ready) return;
    scene.current?.setMode(mode, pendingAt ? { at: pendingAt } : undefined);
  }, [ready, mode, pendingAt]);
  useEffect(() => {
    if (far) scene.current?.setFar(far);
  }, [far, tick]);
  /* Ver.4 の島には、いまの版の案内（時計の輪・引きの札の輪）を出さない（時計の赤い点は下の `useFresh4` が持つ） */
  useEffect(() => {
    up.current.onGuide(null);
  }, []);

  /* 姿: 描いたキャラクターを持つ人は、その姿で歩く（いまの版の層と同じ引き方。口で引けなければ住人の名簿をチャンネルで）。
     持たない人・ログインしていない人・撮影の台は、あやとの決まった姿 */
  const [charId, setCharId] = useState<string | null>(null);
  const uid = mock ? null : (auth.user?.uid ?? null);
  useEffect(() => {
    if (!uid) return setCharId(null);
    let alive = true;
    void realApi(auth.token)
      .character()
      .then((id) => {
        const known = auth.user?.channelId ? RESIDENTS.find((r) => r.channel === auth.user?.channelId)?.icon : undefined;
        if (alive) setCharId(id ?? known ?? null);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 引き直すのは人が替わったときだけ
  }, [uid]);
  const look: Look = useMemo(() => (charId ? { kind: "char", id: charId } : { kind: "ayato" }), [charId]);
  useEffect(() => {
    scene.current?.setLook(figureOf(look));
  }, [look, tick]);
  /* 本人と結び付いた住人は、本人が島にいるあいだ出さない（いまの G-102・決定の記録 0073）。住人の持たせた料理も描く */
  useEffect(() => {
    scene.current?.setSelf(charId);
  }, [charId, tick]);
  useEffect(() => {
    scene.current?.setHeld(heldDishes);
  }, [heldDishes, tick]);

  /* 描き手の見た目（コンロの開いた数・名所の建ち具合・持った料理） */
  const nStoves = (view as (View4 & { cook?: { stoves?: number } }) | null)?.cook?.stoves ?? 0;
  const hold = (view as (View4 & { book?: { wear?: WearIn4 } }) | null)?.book?.wear;
  const sceneView = useMemo<SceneView>(
    () => ({
      stoves: Object.fromEntries(STOVES.map((s, i) => [s.id, { open: i < nStoves, slug: null, endsAt: null }])),
      errand: null,
      built: Object.fromEntries(PLOTS.map((p) => [p.id, !!island?.open[p.id]])),
      placed: Object.fromEntries(PLOTS.map((p) => [p.id, isPlaced(island ?? { open: {} }, p.id)])),
      wear: wearOf4(hold, WEAR_OK),
      skew: 0,
      guide: null,
    }),
    [nStoves, island, hold],
  );
  useEffect(() => {
    scene.current?.setView(sceneView);
  }, [sceneView, tick]);

  /*
   * いまログインしているほかの人（近景だけ。いまの G-102〜G-104。`walk4.ts`）。読むのはくらしが読めた人、書くのは
   * 描いたキャラクターの姿で歩く人だけ。印の置き場は Ver.4 の島の名前（いまの版の島の人には見えない）。
   * 撮影の台（`?v4mock=1`）では、同じ箱の別のタブと、島の住人の絵の見本の3人が歩く（いまの版の見本と同じ）
   */
  const authUid = auth.user?.uid ?? null;
  const hasView = !!view;
  const walkLink = useMemo<WalkLink | null>(() => {
    if (!hasView) return null;
    if (mock) return mockWalk(`mock:${charId ?? "ayato"}`, { bots: 3, at: () => scene.current?.pose() ?? null, pets: MOCK_PETS4 });
    return authUid ? restWalk(WALK_ISLAND4, authUid, auth.token) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 鍵は人が替わったときだけ作り直す
  }, [hasView, mock, authUid, charId]);
  const markRef = useRef<ReturnType<typeof walkMark4>>(null);
  markRef.current = walkMark4(look, sceneView.wear);
  const walkShown = useRef<WalkerIn[]>([]);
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
      /* Ver.4 の板と同じく手元の時計（Ver.4 の口はサーバーの時計を返さない） */
      now: () => Date.now(),
      host: els.host,
    });
  }, [walkLink, ready, els.host]);

  /* 足した点（乗り場・展望台・飲食店街・採集の場所に出ている食材・行き方の行き先） */
  const [goal, setGoal] = useState<{ x: number; y: number } | null>(null);
  const points = view?.gather?.points;
  const spots = useMemo<ExtraSpot[]>(() => {
    const out: ExtraSpot[] = [
      { id: "busstop", x: PLACES4.busstop.at[0], y: PLACES4.busstop.at[1], focus: true },
      { id: "tower", x: DECK4[0], y: DECK4[1], focus: true },
      ...EATS4.map((e) => ({ id: `eat:${e.district}`, x: e.area.x, y: e.area.y, focus: true })),
    ];
    for (const p of points ?? []) {
      const at = GATHER4[p.kind]?.[p.spot];
      if (!at) continue;
      out.push({ id: `g:${p.id}`, x: at[0], y: at[1], focus: true, art: materialArt(p.food as MaterialId) });
    }
    if (goal) out.push({ id: GOAL4, x: goal.x, y: goal.y, focus: false });
    return out;
  }, [points, goal]);
  /** 描き手に引くのを待っている行き先（遊び場の鍵か `goal`。`routeTo` が置き、下の effect が引く） */
  const routeWant = useRef<string | null>(null);
  useEffect(() => {
    scene.current?.setSpots(spots);
    /* 行き先は、点を描き手に渡したあとに引く（点を行き先にしたとき、前の点や点の無い `goal` へ引かない。#1810） */
    routeWant.current = routeAfterSpots4(scene.current, spots, routeWant.current);
  }, [spots, tick]);

  /* 板が開いている・物語が止めているあいだは歩かない */
  const talkingRef = useRef<TalkNow | null>(null);
  const [talk, setTalk] = useState<TalkNow | null>(null);
  useEffect(() => {
    scene.current?.setPaused(!!sheet || !!talk || held);
  }, [sheet, talk, held, tick]);

  /* ------------------------------------------------------------ 歩いた先（地区・休む場所） */

  const district = useRef<DistrictId4 | null>(null);
  /** いま中にいる休む場所（外は ""。まだ測っていなければ null）。入った・出たの1回だけ送る（歩くたびに送らない） */
  const restAt = useRef<string | null>(null);
  moved.current = (x, y) => {
    const d = districtAt([x, y]);
    if (up.current.mode === "near") {
      if (district.current && district.current !== d) say(DISTRICTS4.find((q) => q.id === d)?.name ?? "");
      district.current = d;
    }
    setPos((p) => (p && Math.abs(p.x - x) < 8 && Math.abs(p.y - y) < 8 && p.district === d ? p : { x, y, district: d }));
    /* 休む場所（近づいて休む・離れると立つ。V-D03-4） */
    const v = viewRef.current;
    if (!v || !signedIn || up.current.mode !== "near") return;
    const near = restNear([x, y])?.id ?? "";
    if (restAt.current === near) return;
    restAt.current = near;
    const st = v.stamina;
    const want = restIntent(near !== "", !!st?.restAt, !!st && st.v >= st.max);
    if (!want) return;
    void api.act({ type: want }).then((r) => {
      if (r.me) setView(r.me);
      if (r.ok && want === "rest.start") say("ベンチでひと休み");
    });
  };

  /* ------------------------------------------------------------ シート */

  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;
  const openBoard = useCallback((id: Board4) => {
    setNote(null);
    setSheet({ kind: "board", id });
    up.current.setMenuOpen(false);
  }, []);
  const closeSheet = useCallback(() => {
    setSheet(null);
    setNote(null);
    els.keys.focus({ preventScroll: true });
  }, [els.keys]);
  const sheetOpen = sheet !== null;
  const closeRef = useRef(closeSheet);
  closeRef.current = closeSheet;
  useEffect(() => {
    if (!sheetOpen) return;
    return holdBack(() => closeRef.current());
  }, [sheetOpen]);
  useEffect(() => {
    if (!sheet) return;
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = was;
    };
  }, [sheet]);

  /** 遊ぶにはログインが要る板。ログインしていなければ1行の板（ログインのボタンは置かない。いまの G-86） */
  const needIn = useCallback(
    (id: Board4) => {
      if (signedIn) openBoard(id);
      else setSheet({ kind: "signin" });
    },
    [signedIn, openBoard],
  );

  /* ------------------------------------------------------------ 住人と話す（いまの版の層と同じ。近景だけ） */

  const nameOf = useCallback(
    (icon: string): string | null => keeperOf(icon)?.name ?? show.get(icon)?.name ?? null,
    [show],
  );
  const isle = useMemo(
    () => ({
      built: island ? PLOTS.filter((pl) => !!island.open[pl.id]).map((pl) => pl.id) : [],
      building: !!island && PLOTS.some((pl) => !island.open[pl.id] && isPlaced(island, pl.id)),
    }),
    [island],
  );
  const closeTalk = useCallback(
    (refocus: boolean) => {
      if (!talkingRef.current) return;
      talkingRef.current = null;
      setTalk(null);
      scene.current?.talk(null);
      up.current.onTalk(false);
      if (refocus) els.keys.focus({ preventScroll: true });
    },
    [els.keys],
  );
  const openTalk = useCallback(
    (icon: string) => {
      if (up.current.mode !== "near" || sheetRef.current || talkingRef.current) return;
      const lines = talkLines(icon, new Date(), Math.random, isle, false);
      if (!lines.length) return;
      up.current.setMenuOpen(false);
      const t: TalkNow = { icon, name: nameOf(icon), lines, i: 0 };
      talkingRef.current = t;
      setTalk(t);
      scene.current?.talk(icon);
      up.current.onTalk(true);
    },
    [isle, nameOf],
  );
  const nextTalk = useCallback(() => {
    const t = talkingRef.current;
    if (!t) return;
    if (t.i + 1 >= t.lines.length) return closeTalk(true);
    const n = { ...t, i: t.i + 1 };
    talkingRef.current = n;
    setTalk(n);
  }, [closeTalk]);
  useEffect(() => {
    if (!talk) return;
    const off = () => closeTalk(false);
    els.surface.addEventListener("pointerdown", off);
    els.stickBase.addEventListener("pointerdown", off);
    return () => {
      els.surface.removeEventListener("pointerdown", off);
      els.stickBase.removeEventListener("pointerdown", off);
    };
  }, [talk, closeTalk, els]);
  useEffect(() => {
    if (mode === "near") return;
    setFolkNear(null);
    closeTalk(false);
  }, [mode, closeTalk]);

  /* ------------------------------------------------------------ 遊び場で何をするか */

  const gatherAt = useCallback(
    (spot: string) => {
      const id = spot.slice(2);
      const p = viewRef.current?.gather?.points?.find((q) => q.id === id);
      if (!p) return;
      if (!signedIn) return setSheet({ kind: "signin" });
      void send({ type: "gather", point: p.id });
    },
    [send, signedIn],
  );

  /** 遊び場1つで何をするか（決めるボタンと、押して着いたときで同じ） */
  const doSpot = useCallback(
    (id: string) => {
      if (id.startsWith("g:")) return gatherAt(id);
      if (id.startsWith("eat:")) return needIn("gourmet");
      if (id.startsWith("town:")) {
        const place = PLACES.find((p) => `town:${p.id}` === id);
        if (!place) return;
        markDoor(id);
        leave(place.href);
        return;
      }
      if (id.startsWith("plot:")) {
        const plot = id.slice(5);
        if (island?.open[plot]) setSheet({ kind: "landmark", id: plot });
        else openBoard("coop");
        return;
      }
      const board: Record<string, Board4> = {
        kitchen: "cook",
        recipe: "cook",
        store: "store",
        market: "market",
        petshop: "pet",
        seedShed: "studio",
        busstop: "travel",
        tower: "photo",
        wardrobe: "wear",
      };
      if (board[id]) needIn(board[id]);
    },
    [gatherAt, needIn, leave, island, openBoard],
  );
  arrive.current = (id) => (id.startsWith("folk:") ? openTalk(id.slice(5)) : doSpot(id));
  farTap.current = (id) => {
    if (id.startsWith("plot:") || id.startsWith("town:")) return doSpot(id);
    const name = id === "wardrobe" ? NAMES.wear : Object.values(PLACES4).find((p) => PLACE_SPOT[p.id] === id)?.name;
    if (name) say(`${name}。島を歩いて、戸口から入ってね`);
  };

  const action: Action | null = useMemo(() => {
    if (claimed) return { label: claimed.label, run: claimed.run, tone: "main" };
    if (folkNear && mode === "near") return { label: "話す", run: () => openTalk(folkNear.icon), tone: "main" };
    if (!focus) return null;
    const run = () => doSpot(focus);
    if (focus.startsWith("g:")) {
      const p = view?.gather?.points?.find((q) => `g:${q.id}` === focus);
      if (!p) return null;
      const verb = p.verb === "pick" ? "拾う" : p.verb === "dig" ? "掘る" : "揺する";
      return { label: `${foodName(p.food, view?.travel?.names?.foods)}を${verb}`, run, tone: "main" };
    }
    if (focus.startsWith("eat:")) return { label: "店に入る", run, tone: "main" };
    if (focus.startsWith("town:")) {
      const place = PLACES.find((p) => `town:${p.id}` === focus);
      return place ? { label: `${place.label}へ`, run, tone: "go" } : null;
    }
    if (focus.startsWith("plot:")) {
      const pl = PLOTS.find((p) => `plot:${p.id}` === focus);
      if (!pl) return null;
      const built = !!island?.open[pl.id];
      if (!built) return { label: "島の発展を見る", run, tone: "main" };
      return { label: pl.name.length > 8 ? "建物を見る" : `${pl.name}を見る`, run, tone: "main" };
    }
    const LABEL: Record<string, string> = {
      kitchen: "宿の台所で料理する",
      recipe: "レシピ屋に入る",
      store: "売店に入る",
      market: "市場をのぞく",
      petshop: "ペットの家に入る",
      seedShed: "ショート編集所に入る",
      busstop: "旅に出る",
      tower: "展望台にのぼる",
      wardrobe: "着せ替えをする",
    };
    return LABEL[focus] ? { label: LABEL[focus], run, tone: "main" } : null;
  }, [claimed, folkNear, mode, focus, doSpot, openTalk, view, island]);
  /** 出す決めるボタン（物語の層が隠しているあいだは、ボタンも決めるキーも無い） */
  const shownAction = actionHidden ? null : action;
  runAction.current = () => shownAction?.run();

  /* Esc: 会話がいちばん先、次にシート（メニューの Esc は `Menu4.tsx`） */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      if (talkingRef.current) {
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

  /* ------------------------------------------------------------ 行き方（いまの G-128。物語の目的地の印もこれを使う） */

  /*
   * 点（NPC の立ち位置など）を行き先にするときは、点を足して（`setGoal`）、引くのは点を描き手に渡す effect に任せる
   * （`routeWant`。描き手がまだ無いときも、できてから引く）。遊び場の鍵はその場で引き、前に足した点は外す
   */
  const routeTo = useCallback((to: string | readonly [number, number] | null) => {
    routeWant.current = null;
    if (to === null) {
      setGoal(null);
      scene.current?.setRoute(null);
      return;
    }
    if (typeof to === "string") {
      const spot = PLACE_SPOT[to];
      if (spot) {
        setGoal(null);
        if (scene.current) scene.current.setRoute(spot);
        else routeWant.current = spot;
        return;
      }
      const p = placeOf(to);
      if (!p) return;
      to = p.at;
    }
    routeWant.current = GOAL4;
    setGoal({ x: to[0], y: to[1] });
  }, []);
  const nearTo = useCallback(
    (to: string | readonly [number, number]) => {
      const at = typeof to === "string" ? placeOf(to)?.at : to;
      if (!at || !pos) return false;
      return Math.hypot(pos.x - at[0], (pos.y - at[1]) * 1.4) < REACH;
    },
    [pos],
  );

  /* ------------------------------------------------------------ +N と赤い点 */

  /** コインとジュエルの増減。板が開いている・話しているあいだは貯めて、閉じたあとに出す（`purse4.tsx`） */
  const purse = usePurse4(view, !!sheet || !!talk);
  /** メニューのタイルの赤い点と、時計の赤い点（`fresh4.ts`） */
  const dots = useFresh4(view, mock);
  const markTile = dots.mark;
  useEffect(() => {
    up.current.onFresh(dots.any);
  }, [dots.any]);

  /* 枠の大きさ（低い広い枠だけ、メニューの下に一言を出す。いまの版の層と同じ） */
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = els.host;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [els.host]);
  const tagline =
    props.cover && box && box.w >= 640 && box.h < 640 ? (
      <p className="gm-tagline">
        <Say t={HERO.tagline} />
      </p>
    ) : null;

  /* ------------------------------------------------------------ メニュー */

  const onTile = useCallback(
    (id: Tile4) => {
      markTile(id);
      if (id === "howto") return leave("/play");
      up.current.setMenuOpen(false);
      if (id === "route") return setSheet({ kind: "route" });
      if (id in HOBBY4_NAME) return setSheet({ kind: "hobby", id: id as Hobby4 });
      needIn(id as Board4);
    },
    [leave, needIn, markTile],
  );
  /* シートを開いたら、パネルを閉じる（重ねない） */
  useEffect(() => {
    if (sheet) up.current.setMenuOpen(false);
  }, [sheet]);

  /* ------------------------------------------------------------ 確かめる道具の口（撮影の台だけ） */

  useEffect(() => {
    if (!mock) return;
    const w = window as unknown as { __game4?: Game4Hook };
    w.__game4 = {
      where: () => scene.current?.where() ?? null,
      peek: (x, y, s) => scene.current?.peek(x, y, s),
      near: (at) => {
        /* 同じ段へは描き手が動かないので、いったん引いてから降ろす（いまの版の道具と同じ） */
        scene.current?.setMode("far", { instant: true });
        scene.current?.setMode("near", { at, instant: true });
      },
      open: (b) => openBoard(b),
      menu: (o) => up.current.setMenuOpen(o),
      focus: () => focusRef.current,
      spots: () => [...geo.spots.map((s) => ({ id: s.id, x: s.x, y: s.y })), ...spotsRef.current.map((s) => ({ id: s.id, x: s.x, y: s.y }))],
      walkers: () => walkShown.current.map((x) => ({ icon: x.icon, x: x.x, y: x.y, walking: x.walking, pet: x.pet ?? null })),
      pet: () => petRef.current,
      fresh: () => ({ ...freshRef.current }),
      route: (to) => routeTo(to),
      hideAction: (on) => setActionHidden(on),
    };
    return () => {
      delete w.__game4;
    };
  }, [mock, openBoard, geo, routeTo]);
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const spotsRef = useRef(spots);
  spotsRef.current = spots;
  const petRef = useRef<string | null>(null);
  petRef.current = sceneView.wear?.pet ?? null;
  const freshRef = useRef(dots.fresh);
  freshRef.current = dots.fresh;

  /* ------------------------------------------------------------ 物語の層に渡すもの（`slot4.ts`） */

  const host: StoryHost4 = {
    view,
    pos,
    mode,
    focus,
    board: sheet?.kind === "board" ? sheet.id : null,
    placeOf,
    near: nearTo,
    open: needIn,
    close: closeSheet,
    send,
    route: routeTo,
    say,
    claim: setClaimed,
    hideAction: setActionHidden,
    hold: setHeld,
  };

  /* ------------------------------------------------------------ 画面 */

  const boost = view ? boostOf(view) : undefined;
  const boardOf = (id: Board4, v: View4): ReactNode => {
    switch (id) {
      case "level":
        return (
          <>
            <Guard name="島民レベル" reset={v}>
              <HeadCard view={v} jewels={boost?.jewels?.n ?? null} opened={boardApi.act} />
            </Guard>
            <Guard name="デイリー" reset={v}>
              <QuestCards view={v} busy={busy} send={send} opened={boardApi.act} />
            </Guard>
          </>
        );
      case "book":
        return (
          <Guard name="図鑑" reset={v}>
            <BookBench v={v} busy={busy} setBusy={setBusy} api={boardApi} setView={setViewFromBoard} />
          </Guard>
        );
      case "wear":
        return (
          <Guard name="着せ替え" reset={v}>
            <BookBench v={v} busy={busy} setBusy={setBusy} api={boardApi} setView={setViewFromBoard} />
          </Guard>
        );
      case "bag":
        return (
          <Guard name="持ち物" reset={v}>
            <Bag4 v={v} />
          </Guard>
        );
      case "store":
        return (
          <Guard name="売店" reset={v}>
            <ShopBench v={v} busy={busy} onSend={send} />
          </Guard>
        );
      case "market":
        return (
          <Guard name="市場" reset={v}>
            <MarketBench v={v} busy={busy} onSend={send} />
          </Guard>
        );
      case "cook":
        return (
          <Guard name="クッキング" reset={v}>
            <CookBench view={v} api={boardApi} onView={setViewFromBoard} />
          </Guard>
        );
      case "travel":
        return (
          <Guard name="旅歩き" reset={v}>
            <TravelBench t={v.travel} boost={boost} busy={busy} onSend={send} />
          </Guard>
        );
      case "gourmet":
        return (
          <Guard name="美食家" reset={v}>
            <GourmetBench v={v} busy={busy} setBusy={setBusy} api={boardApi} setView={setViewFromBoard} />
          </Guard>
        );
      case "photo":
        return (
          <Guard name="名所写真家" reset={v}>
            <PhotoBench v={v} busy={busy} setBusy={setBusy} api={boardApi} setView={setViewFromBoard} />
          </Guard>
        );
      case "pet":
        return (
          <Guard name="ペット" reset={v}>
            <PetBench v={v} busy={busy} setBusy={setBusy} api={boardApi} setView={setViewFromBoard} />
          </Guard>
        );
      case "studio":
        return (
          <Guard name="ショート編集所" reset={v}>
            <StudioBench v={v} busy={busy} onSend={send} />
          </Guard>
        );
      case "coop":
        return (
          <Guard name="島の発展" reset={v}>
            <CoopBench v={v} />
          </Guard>
        );
    }
  };

  const sheets = sheet && (
    <div className="play-sheets p4-sheets">
      {sheet.kind === "board" && (
        <Sheet title={TITLE[sheet.id]} onClose={closeSheet} wide>
          <div className="lv4 p4-board">
            <V4Defs />
            {note ? <p className={`lv4-note${note.bad ? " is-why" : ""}`} role="status">{note.text}</p> : null}
            {view ? boardOf(sheet.id, view) : <p className="lv4-msg">{why ? whyOf(why) : "読み込んでいます…"}</p>}
          </div>
        </Sheet>
      )}
      {sheet.kind === "hobby" && (
        <Sheet title={HOBBY4_NAME[sheet.id]} onClose={closeSheet}>
          <Hobby4Card
            id={sheet.id}
            v={view}
            go={() => {
              closeSheet();
              routeTo(HOBBY_PLACE[sheet.id]);
            }}
          />
        </Sheet>
      )}
      {sheet.kind === "route" && (
        <Sheet title="行き方" onClose={closeSheet}>
          <ul className="p4-route">
            {Object.values(PLACES4).map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="lv4-btn"
                  onClick={() => {
                    closeSheet();
                    routeTo(p.id);
                  }}
                >
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
      {sheet.kind === "signin" && (
        <Sheet title="ログインすると遊べます" onClose={closeSheet}>
          <div className="g-signin">
            <img className="g-bird" src="/tip/bird-deliver.webp" alt="" width={110} height={110} />
            <p className="g-lead">ログインすると、料理を作ったり、旅に出たりできます。</p>
          </div>
        </Sheet>
      )}
      {sheet.kind === "landmark" && <LandmarkSheet id={sheet.id} close={closeSheet} leave={leave} />}
    </div>
  );

  const zoomBtn = useLookAround(scene, mode, els);

  return (
    <div className="gi-play p4" data-ready={ready ? "1" : undefined} data-sheet={sheet ? "1" : undefined}>
      {toast && ready && (
        <div className="play-band is-say" role="status" aria-live="polite">
          <img src="/tip/bird-s.webp" alt="" width={34} height={34} />
          <p>{toast}</p>
        </div>
      )}

      <PurseBand4 purse={purse} />

      {shownAction && !sheet && !talk && zoomBtn.zoom === "big" && (
        <button className={`play-act is-${shownAction.tone}`} onClick={shownAction.run} disabled={busy}>
          <span>{shownAction.label}</span>
          {shownAction.tone === "go" && <Icon name="right" size={18} />}
        </button>
      )}

      {/* 自動で歩く（いまの G-128）。行き方の足あとが出ているあいだ、決めるボタンの上に出る。歩いている途中・見わたしの
          あいだ・板・会話・メニュー・物語が歩くのを止めているあいだは出さない */}
      {route && !route.auto && mode === "near" && !sheet && !talk && !held && !props.menuOpen && zoomBtn.zoom === "big" && (
        <button type="button" className={shownAction ? "play-auto is-up" : "play-auto"} onClick={() => scene.current?.walkRoute()}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <ellipse cx="8" cy="15" rx="3.2" ry="4.6" fill="currentColor" transform="rotate(-12 8 15)" />
            <ellipse cx="16" cy="8" rx="3.2" ry="4.6" fill="currentColor" transform="rotate(12 16 8)" />
          </svg>
          <span>自動で歩く</span>
        </button>
      )}

      {talk && <Talk t={talk} onNext={nextTalk} onClose={() => closeTalk(true)} />}

      {zoomBtn.node}

      <Menu4
        slot={els.menuSlot}
        watch={els.watch}
        open={props.menuOpen}
        setOpen={props.setMenuOpen}
        view={view}
        jewels={boost?.jewels?.n ?? null}
        name={signedIn ? (auth.user?.name ?? null) : null}
        look={look}
        fresh={dots.fresh}
        onTile={onTile}
        extra={tagline}
      />

      {StoryLayer4 ? (
        <Quiet reset={view}>
          <StoryLayer4 {...host} />
        </Quiet>
      ) : null}

      {sheets && createPortal(sheets, document.body)}
    </div>
  );
}

/* ------------------------------------------------------------ 包む側の小さな板 */

/** 趣味の1枚（メニューの趣味のタイル）。レベルと遊ぶ場所。遊ぶのは、その場所まで歩いてから */
function Hobby4Card({ id, v, go }: { id: Hobby4; v: View4 | null; go: () => void }) {
  const h = v?.hobbies?.find((x) => x.id === id);
  const place = placeOf(HOBBY_PLACE[id]);
  const next = v?.next && v.next.what === id ? v.next.level : null;
  return (
    <div className="lv4 p4-hobby">
      <p className="p4-hobby-lv">{h?.open ? `Lv.${h.level}` : next ? `島民レベル ${next} で始められます` : "まだ始めていません"}</p>
      {place ? <p className="lv4-sub">遊ぶ場所: {place.name}</p> : null}
      <button type="button" className="lv4-btn is-gold" onClick={go}>
        行き方を見る
      </button>
    </div>
  );
}

/** 持ち物（食材と料理。数だけ） */
function Bag4({ v }: { v: View4 }) {
  const cook = (v as View4 & { cook?: { foods?: { key: string; food: string; n: number }[]; dishes?: { key: string; dish: string; star: number; n: number }[] } }).cook;
  const foods = cook?.foods ?? Object.entries(v.gather?.have ?? {}).map(([food, n]) => ({ key: food, food, n }));
  const dishes = cook?.dishes ?? [];
  const more = v.travel?.names?.foods;
  return (
    <section className="lv4-card" aria-label="持ち物">
      <h3 className="lv4-h">食材</h3>
      {foods.filter((f) => f.n > 0).length ? (
        <ul className="lv4-list">
          {foods
            .filter((f) => f.n > 0)
            .map((f) => (
              <li key={f.key}>
                <span className="lv4-grow">{foodName(f.food, more)}</span>
                <span className="lv4-n">{f.n}</span>
              </li>
            ))}
        </ul>
      ) : (
        <p className="lv4-sub">まだありません。</p>
      )}
      <h3 className="lv4-h">料理</h3>
      {dishes.filter((d) => d.n > 0).length ? (
        <ul className="lv4-list">
          {dishes
            .filter((d) => d.n > 0)
            .map((d) => (
              <li key={d.key}>
                <span className="lv4-grow">
                  {recipeBySlug(d.dish)?.name ?? d.dish}
                  {d.star ? ` ${"★".repeat(d.star)}` : ""}
                </span>
                <span className="lv4-n">{d.n}</span>
              </li>
            ))}
        </ul>
      ) : (
        <p className="lv4-sub">まだありません。</p>
      )}
    </section>
  );
}

/** 見わたす ↔ もどる（いまの版の層と同じボタン。G-131・G-144） */
function useLookAround(scene: { current: Scene | null }, mode: PlayProps["mode"], els: PlayProps["els"]) {
  const [zoom, setZoom] = useState<"big" | "small">("big");
  const flip = useCallback(() => {
    const next = zoom === "big" ? "small" : "big";
    setZoom(next);
    scene.current?.setZoom(next);
  }, [zoom, scene]);
  useEffect(() => {
    if (mode === "near") return;
    setZoom("big");
    scene.current?.setZoom("big", { instant: true });
  }, [mode, scene]);
  useEffect(() => {
    els.stickBase.toggleAttribute("data-look", zoom === "small");
  }, [zoom, els]);
  const back = zoom === "small";
  const node = (
    <button type="button" className="gi-zoom" data-zoom={zoom} onClick={flip} aria-label={zoom === "big" ? UI.peek : UI.peekBack}>
      <svg className="gi-zoom-art" viewBox="0 0 48 48" width={52} height={52} aria-hidden="true">
        <circle cx="24" cy="24" r="21.5" fill={back ? "#d9efff" : "#fff8ea"} stroke="#a86115" strokeWidth="2.5" />
        <path d="M17 15.5h4.4v6.2H17zM26.6 15.5H31v6.2h-4.4z" fill="#8f5524" stroke="#5b3a15" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M21.4 19.5h5.2v4.2h-5.2z" fill="#6b4220" stroke="#5b3a15" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="17.6" cy="28.4" r="6.6" fill="#b8763a" stroke="#5b3a15" strokeWidth="2.2" />
        <circle cx="30.4" cy="28.4" r="6.6" fill="#b8763a" stroke="#5b3a15" strokeWidth="2.2" />
        <circle cx="17.6" cy="28.4" r="3.6" fill="#bfe3fb" stroke="#5b3a15" strokeWidth="1.4" />
        <circle cx="30.4" cy="28.4" r="3.6" fill="#bfe3fb" stroke="#5b3a15" strokeWidth="1.4" />
      </svg>
      <span className="gi-zoom-cap" aria-hidden="true">
        {zoom === "big" ? UI.peekCap : UI.peekBackCap}
      </span>
    </button>
  );
  return { zoom, node };
}
