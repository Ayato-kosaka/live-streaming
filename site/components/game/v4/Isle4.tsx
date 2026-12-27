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
 *   「拾う」「揺する」「掘る」になる。地区の名前は帯に出さない（案内鳥が話すのは物語の案内だけ。オーナー 2026-12-16 #384）
 * - 休む場所で立ち止まると `rest.start`、出ると `rest.stop` を送る（V-D03-4。`rest4.ts` の `restNext4`）
 * - 施設に着いて決めるボタンを押すと、Ver.4 の板が開く。乗り場・宿の台所・レシピ屋・売店・市場は施設の画面
 *   （`screens/place/`。全画面）、まだ画面の無い施設は確かめ台の部品（`*Bench.tsx`）を**中身を直さずに**シートで包む。
 *   どれも**1枚ずつ受け止め（`Guard`）の中に置く。** 描けなかった板には「いま開けませんでした」とだけ出し、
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

import Phrase from "@/components/ui/Phrase";
import "../game.css";
import "./level4.css";
import { Ph4 } from "./ui/phrase4";
import "./isle4.css";

import { withFollow } from "./story/follow";
import { useFollow } from "./story/useFollow";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useResidentShow, useWorn } from "@/lib/liveStats";
import Icon from "@/components/ui/IconCore";
import Say from "@/components/ui/Say";
import { HERO, UI } from "@/content/voice";
import { PLACES, goLabel } from "@/components/island/layout";
import { rosterOf } from "@/components/island/roster";
import { MATERIALS, PETS, PLOTS, isPlaced, type IslandState, type MaterialId } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { charImg } from "@/lib/charImg";
import { useSelfChar } from "@/components/wardrobe/useSelfChar";
import { realApi } from "../api";
import { runScene } from "../begin";
import { holdBack, markDoor } from "../backStack";
import { holdForLeave, releasePaint } from "../hold";
import { gameSize, materialArt } from "../art";
import { figureOf, type Look } from "../look";
import { REACH as SPOT_REACH, REACH_KITCHEN, makeGeo } from "../layout";
import { ARRIVE, FOLK_MAX, createScene, type ExtraSpot, type Scene, type SceneView, type WalkerIn } from "../scene";
import { mockWalk, restWalk, startWalk, type WalkLink } from "../walkers";
import { keeperOf } from "../keepers";
import { Sheet } from "../ui";
import Talk, { type TalkNow } from "../Talk";
import { sayable, talkLines } from "../talk";
import { LandmarkSheet } from "../IslandSheet";
import type { PlayProps } from "../PlayLayer";
import { now4 } from "./clock4";
import { makeOrder4 } from "./order4";
import { restNext4 } from "./rest4";
import { usePress4 } from "./ui/press4";
import { SignInGo4 } from "./ui/SignInGo4";
import { LockMark4 } from "./ui/state";
import { guardTaps4 } from "./ui/tap4";
import { Sending4, beginSend4 } from "./ui/sending4";
import { reach4, usePics4, useWarmPics4 } from "./ui/net4";
import AlbumDoor4 from "./story/AlbumDoor4";
import { dishPic4, foodPic4 } from "./pics";
import { ICONS4, iconSrc4, placeArt4, personOf } from "./screens/table4";
import { cityArt4, rideArt4 } from "./screens/place/look4";
import { faceOf } from "./story/Talk";
import { NPCS, type Who } from "./story/script";
import type { Settled4 } from "./lost4";
import { realApi4, type Body4, type Hobby4, type Received4, type Res4, type View4 } from "./api4";
import { COVER_ART } from "../cover.gen";
import { COVER_ISLE, DROP4, GROUND4, court4, shape4 } from "./shape4";
import { DECK4, EATS4, GATHER4, ISLAND4, PLACES4, districtAt, eatOf4, placeOf, restIntent, restNear, type DistrictId4, type PlaceId4 } from "./district";
import { boostLine, boostOf } from "./Boost";
import Station4 from "./screens/place/Station4";
import { useDepart } from "./depart/useDepart";
import RecipeShop4 from "./screens/place/RecipeShop4";
import Store4 from "./screens/place/Store4";
import MarketPlace4 from "./screens/place/MarketPlace4";
import Guard from "./Guard";
import Menu4, { MenuSignIn4, HOBBY4_NAME, lockLine4, type Tile4 } from "./Menu4";
import { HobbyScreen4, StoryLayer4, WearScreen4, hobbyBoard4, hobbyOfBoard4, type Board4, type OtherBoard4 } from "./slot4";
import type { StoryHostFace4 } from "./story/Layer4";
import { isleOrder, storyAsks } from "./story/aim";
import { goOf4, leadOf4, leadWay4, tileOf4, type Lead4 } from "./story/lead4";
import { withNames } from "./story/named";
import { dishName4, foodName4 } from "./screens/place/look4";
import { closeAfter, wearStart, withLack } from "./story/now";
import { cookOf4, type Cooked4 } from "./world/cook/useStoves4";
import { deskNow, useDesk4 } from "./world/cook/desk";
import { useShops4 } from "./world/gourmet/store";
import { holdsOf } from "@/components/wardrobe/model";
import { hudVars4 } from "./hud4";
import Hud4 from "./screens/Hud4";
import { artOfKey4, nameOfKey4, SIGNIN_PARTS4 } from "./name4";
import { SAY4, shortName4 } from "./say4";
import { addQuest4 } from "./quest4";
import { TERMS4 } from "./terms4";
import { ISLE_STATE4, LINKING4, NO_RETRY4, PLACE_BOARD4, PLACE_SPOT4, PLOT_DO4, SPOT_ACT4, TRIP_WAIT_ACT4, guestEat4, farLine4, isleState4 } from "./signs4";
import { askClaim4, NO_DUE4, dueAct4, dueAgain4, dueCount4, dueHome4, dueLine4, dueNews4, dueTaken4, dueTimes4, dueWord4, sameDue4, type Due4, type DueCount4 } from "./due4";
import Level4 from "./screens/Level4";
import Daily4 from "./screens/Daily4";
import Bag4 from "./screens/Bag4";
import Route4 from "./screens/Route4";
import { towerOf } from "./screens/place/fields4";
import PetHouse4 from "./screens/place/PetHouse4";
import EditRoom4 from "./screens/place/EditRoom4";
import { LANDED4, MISSED4, NEW_DAY4, questOf4, replyOf4 } from "./screens/reply4";
import { why4, whyLoad4, type Op4 } from "./why4";
import { useNext4 } from "./next4";
import { keptSeat4, openOf4, openStreet4 } from "./places4";
import { useNotices4 } from "./ui/notice";
import { useLayer4, useStage4 } from "./ui/layer4";
import { Lines4 } from "./ui/line4";
import { emit } from "./act/bus";
import { useIsleSound } from "./sound/useIsleSound";
import { landWords4, words4 } from "./words/later4";
import { goalWay4, SPOT4, wayOf4, type Goal4 } from "./goal4";
import { builtLine4, builtNews4, readBuilt4, veiledOf4, writeBuilt4 } from "./built4";
import { errandBand4, errandNow4, holds4, shutDoor4, type Aimed4, type Errand4 } from "./errand4";
import { GOAL4, plot4, routeAfterSpots4, routing4, storyOp4 } from "./host4";
import Quiet from "./Quiet";
import dynamic from "next/dynamic";
import { PurseBand4, usePurse4 } from "./purse4";
import { useFresh4 } from "./useFresh4";
import { WALK_ISLAND4, walkMark4, wearOf4, type WearIn4 } from "./walk4";
import { carryOf } from "@/lib/held";
import { BoardView4 } from "./screens/place/buffs4";
import { Cost4 } from "./screens/place/facility4";
import World4, { useWorld4 } from "./world/World4";
import { PLACE_OF4, hush4, ownerOf4, playOf4, withPlays4 } from "./world/plays";
import { allowScene4, front4, seen4, worldNow4 } from "./world/tier4";

/** 名所の布を外す見せ場（`scene.ts` の `unveil`）の終わりを待つ上限 */
const UNVEIL_MAX_MS = 9000;
/** 帯に1行を出しておく長さ */
const SAY_MS = 3600;
/** 「◯◯、おしまい。」の長さ。すぐ下の帯に次の話の題が出るので、短くして譲る（題を見る前に、次の会話を始めていた） */
const SAY_END_MS = 2000;
/** 押す所のある1枚（名所の完成と「行き方」）の長さ。歩いている手を止めて押すまでを見込む */
const SAY_GO_MS = 9000;
/** 帯の字1つを読む長さ（これで数えて `SAY_MS` より長ければ、そちらまで出しておく） */
const SAY_CHAR_MS = 130;
/** 島に降りてから、くらしが届くのを黙って待つ長さ。過ぎたら、待っていることと「もう一度」を帯の所に出す */
const WAIT_ME_MS = 4000;
/** 島の開き（名所の予定地）を読み直す間 */
const ISLAND_MS = 60_000;
/**
 * 遊び場・物語の行き先に着いたか・話せるかの近さ（縦は 1.4 倍に縮めて測る）。**描き手の `ARRIVE` から引く**
 * （足あと・自動の歩きが止まる近さ `ARRIVE_STOP` も同じ定数から出る。VU-43）
 */
const REACH = ARRIVE;

/** 住人が話せる近さから出たあと、「話す」を残す長さ（ミリ秒） */
const FOLK_HOLD_MS = 1500;

/**
 * 島の「話す」で話せる人か（言葉を1つも持たない人に「話す」を出すと、押しても会話が出ない。受入の巡回 npc-folk 2026-12-16）
 * @param icon 住人の絵の鍵
 * @return 話せるか
 */
function hasWords(icon: string): boolean {
  const k = keeperOf(icon);
  return !k || k.lines.some(sayable);
}
/** くらしが読めなかったときに読み直すまでの間（ミリ秒。最後の間をくり返す。いまの版の層と同じ） */
const ME_RETRY_MS = [2000, 5000, 15000, 30000, 60000];
/** 表紙の絵を押してから描けるまでがこれより空いたら、板もページも開かず、名前だけ言う（忘れたころに飛ばされない） */
const TAP_LATE_MS = 2000;
/** いる所と休んでいるかを突き合わせる間（`rest4.ts`） */
const REST_TICK_MS = 500;
/** つないでいるあいだに押したときの1行 */
/** 入ると扉の音がする遊び場（島の中の遊びの持ち場は、その遊びが自分で鳴らす。`v4/act/bus.ts` の `door`） */
const DOOR4: Readonly<Record<string, "wood" | "bell">> = { recipe: "wood", seedShed: "wood", store: "bell", petshop: "bell" };

/** 日本時間で数えた通算日数（住人の顔ぶれの日替わりの種。いまの版の層と同じ数え方） */
const jstDay = (d: Date) => Math.floor((d.getTime() + 9 * 3600000) / 86400000);

/** 描き手が島に描ける着せ替え（迎えた子の絵・料理の絵が島に在るか。料理のほかの品の絵は、アラートと同じ `carryOf` で決める） */
const WEAR_OK = { pet: (id: string) => PETS.some((p) => p.id === id), dish: (slug: string) => !!recipeBySlug(slug), carry: carryOf };

/** 撮影の台（`?v4mock=1`）で、見本の歩く人のうち2人に連れさせるペット（ほかの人の画面のペット。V-A03-1） */
const MOCK_PETS4 = mockWalk.petsOf(PETS, new Date());



/** 食材の名前（決まりの表に無い都市の素材は、口の `travel.names`） */
/** 物語で話す人（顔の絵の先読み） */
const WHO4 = Object.keys(NPCS) as Who[];

/** 描き手の遊び場の鍵 → 行き先（使えない施設の入口に、錠と始まるレベルを出す） */
const SPOT_PLACE: ReadonlyMap<string, PlaceId4> = new Map(Object.entries(PLACE_SPOT4).map(([id, spot]) => [spot, id as PlaceId4]));

/** 描き手の遊び場の鍵 → 開く画面（`signs4.ts` の2つの表をつないだもの。宿の戸口は中庭の台所から入るので持たない） */
const SPOT_BOARD: Readonly<Record<string, Board4>> = Object.fromEntries(Object.entries(PLACE_SPOT4).flatMap(([id, spot]) => (PLACE_BOARD4[id as PlaceId4] ? [[spot, PLACE_BOARD4[id as PlaceId4]!]] : [])));

/** いまの1つが島民レベルの画面なら、開く頁（趣味を選ぶ段を通り過ぎてから選ぶ人にも、選べる頁を出す） */
const levelPage = (at: Lead4["at"]): number | null => (at.kind === "board" ? (at.page ?? null) : null);

/** 布をかぶった名所の立つ点に「着いた」とみる近さ（縦は 1.4 倍に縮めて測る。遊び場の近さ `REACH` に、立つ点が区画の際にあって届き切らない分を足す） */
const VEIL_NEAR = REACH * 1.4;
/** 遊びの場面が終わって、寄っていた画がもとに戻るまで（ミリ秒。知らせを、まだ下寄りに居る主人公に重ねない） */
const SETTLE_MS = 700;


/** `key` は、その遊び場を口へ送っている途中かを見分ける鍵（`flightOf4`）。口を使わないボタン（店に入る・話す）には無い */
/** 決めるボタンの中身が替わってから、押しを読むまで（ミリ秒。人が替わったのに気づくまで） */
const SWAP_MS = 300;
type Action = {
  label: string;
  run: () => void;
  tone: "main" | "go";
  key?: string;
  lock?: boolean;
  /** 押すと使うスタミナ（ボタンに数を添え、続けて押した指では始めない。`ui/tap4.ts` の `data-spend4`） */
  cost?: number;
};

/**
 * 送っているあいだ、何を押せなくするか。前は島に1つで、実を拾う答えを待つあいだ、店に入る・別の実を拾うまで全部止まっていた
 * @param b 送る操作
 * @return 採集・布を外すはその遊び場だけ（遊び場の鍵）・物語は物語の層が持つ（null）・ほかは板のボタン（`board`）
 */
const flightOf4 = (b: Body4): string | null =>
  b.type === "gather" ? `g:${String(b.point)}` : b.type === "landmark.unveil" ? `plot:${String(b.landmark)}` : storyOp4(b.type) ? null : "board";
/**
 * 開いているシート。板か、ログインの1行か、建った名所か
 */
 /* signin の `lost` は、遊んでいる途中でログインが切れたとき。`then` は、ログインが確かめられたら開くもの（つないでいるあいだに押した板を、押し直させない） */
type Sheet4 = { kind: "board"; id: Board4 } | { kind: "signin"; then?: Board4; lost?: boolean } | { kind: "landmark"; id: string };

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
  /** 依頼のカードの「行き方」を押したのと同じ（着くまで続く用事。着いた所で押すものが、そばの店や人より先に出る） */
  errand: (goal: Goal4) => void;
  /** 物語の層の決めるボタンを隠す（`StoryHost4.hideAction` と同じ口） */
  hideAction: (on: boolean) => void;
  /** 着いたことにする（描き手の `onArrive` と同じ口。`folk:<住人>` で立ち話が始まる。歩ける島の見張り `islewalk.mjs` が使う） */
  arrive: (id: string) => void;
  /** 島にいる住人のうち、「話す」で話せる人の絵の鍵（`hasWords`） */
  folkIcons: () => string[];
  /** 主人公の姿を替えて見る（住人の絵の鍵。null であやと）。着せ替えた姿でも体の動きが読めるかを撮る（`world_film.mjs`） */
  look: (icon: string | null) => void;
};

export default function Isle4(props: PlayProps & { first: unknown; mock: boolean }) {
  const { els, folk, firstTap, onReady, mode, pendingAt, far, mock } = props;
  const def = ISLAND4;
  const geo = useMemo(() => makeGeo(def), [def]);
  const auth = useAuth();
  const router = useRouter();
  /* 別の面へ出ていく。移り先が出るまで島の絵を描き直さない（いまの版の島と同じ。`../hold.ts`）。電波が切れていたら、島に残って
     1行で言う（移ると、ブラウザの誤りの画面になって島に戻れない。記録 #425） */
  const leaving = useRef(false);
  const leave = useCallback(
    async (href: string, door?: string) => {
      if (leaving.current) return;
      leaving.current = true;
      const wait = beginSend4();
      const ok = await reach4(href);
      wait();
      leaving.current = false;
      if (!ok) {
        /* メニューから押した人にも、島の上の1行が見えるように、閉じてから言う */
        up.current.setMenuOpen(false);
        return tellRef.current("電波が弱いようです。つながったら、もういちど押してね");
      }
      /* 端末の戻るで、表紙でなく、いまいた所へ帰る（`backStack.ts` の `markDoor`）。街の入口のほか（遊び方・名所の記事）は、
         いちばん近い遊び場の前 */
      const at = door ?? doorNear.current();
      if (at) markDoor(at);
      holdForLeave();
      router.push(href);
    },
    [router],
  );
  const tellRef = useRef<(text: string) => void>(() => {});
  useEffect(() => releasePaint, []);
  usePics4();
  /** いまいる所にいちばん近い遊び場の鍵（採集の点は、戻るころには消えているので数えない） */
  const doorNear = useRef<() => string | null>(() => null);
  const scene = useRef<Scene | null>(null);
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  const [focus, setFocus] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet4 | null>(null);
  /** 島に降りきっているか（近景へ降りる途中は、知らせを出しても見えない） */
  const [down, setDown] = useState(false);
  /** 案内鳥の1行（`img` は鳥の代わりに出す姿。一般住宅の住人。VU-56） */
  const [toast, setToast] = useState<{ text: string; img?: string; due?: boolean; go?: Goal4 } | null>(null);
  /** まだ言っていない受け取り（`due4.ts`）と、いま言っているもの */
  const [news, setNews] = useState<readonly Due4[]>([]);
  const saying = useRef<{ ids: readonly Due4[]; at: number }>({ ids: [], at: 0 });
  /** 送っている途中の操作（`flightOf4` の鍵）。押せなくするのは、その操作のボタンだけ */
  const flights = useRef(new Set<string>());
  const [flying, setFlying] = useState<ReadonlySet<string>>(() => new Set());
  const busy = flying.has("board");
  const [island, setIsland] = useState<IslandState | null>(null);
  const [pos, setPos] = useState<StoryHostFace4["pos"]>(null);
  const [claimed, setClaimed] = useState<{ label: string; run: () => void; here?: boolean; soon?: boolean; who?: Who } | null>(null);
  /** 名所の布が落ちる見せ場の途中か */
  const [unveiling, setUnveiling] = useState(false);
  /** 物語の層が決めるボタンを隠しているか（物語の板を開いているあいだ。`StoryHost4.hideAction`） */
  const [actionHidden, setActionHidden] = useState(false);
  const show = useResidentShow();
  /** 住人（キャラクター）の着せ替え（手に持つ品と、連れて歩く子。V-A03-1・決定の記録 0139） */
  const worn = useWorn();
  /** 行き方の行き先と、「自動で歩く」でその道を歩いている途中か（G-128。描き手が知らせる） */
  const [route, setRouteNow] = useState<{ id: string; auto: boolean; byMenu: boolean } | null>(null);
  /** 島民レベルの画面を開くレベル（メニューの影絵から来たとき。無ければ現在） */
  const [levelAt, setLevelAt] = useState<number | null>(null);
  /** 着せ替えの画面で選んでおく品（持ち物の「手に持つ」） */
  const [wearItem, setWearItem] = useState<string | null>(null);
  /** 行動への返事（VU-45。知らせ・祝い） */
  /* 名所の進みの「+25」を押すと、建てている名所の板（`needIn` はこの下で作るので、控えから呼ぶ） */
  const toQuest = useRef<() => void>(() => {});
  const notices = useNotices4(useCallback(() => toQuest.current(), []));
  /** HUD のメニューのボタン（メニューを閉じたら焦点を返す） */
  const menuBtn = useRef<HTMLButtonElement>(null);

  /* ------------------------------------------------------------ 口 */

  /**
   * 撮影の台で、ログインしていない人の島を写す（`?v4mock=guest`。手元の配りの撮影だけ。`tools/sprites/game_tour.mjs` の状態
   * `guest`）。くらしを読まず、メニューはログインしていない人の形にする
   */
  const guestMock = useMemo(() => mock && new URLSearchParams(window.location.search).get("v4mock") === "guest", [mock]);
  const signedIn = (mock && !guestMock) || !!auth.user;
  /** ログインしていない人（読み込み中の `undefined` は含めない。メニューにログインの入口を出す） */
  const signedOut = guestMock || (!mock && auth.user === null);
  /** ログインを確かめている途中（まだ、ログインしていない人とは言えない） */
  const linking = !mock && auth.user === undefined;
  /* ログインしている人の合言葉が取れないのは、電波のせい。合言葉なしで聞くと「ログインしていない」と断られるので、届かなかった
     のと同じにやり直す（`api4.ts`） */
  const token = useCallback(async () => {
    if (mock) return "mock";
    const t = await auth.token();
    if (!t && auth.user) throw new Error("no-token");
    return t;
  }, [mock, auth]);
  const whoNow = useRef("");
  whoNow.current = auth.user?.uid ?? "";
  const api = useMemo(() => realApi4(token, () => whoNow.current), [token]);
  const [view0, setView] = useState<View4 | null>(() => (guestMock ? null : ((props.first as View4 | null) ?? null)));
  /* 追う物語（端末に保存した選び。帯・印・決めるボタン・「いまやること」が同じ1つを指す。`story/follow.ts`。VU-66） */
  const follow = useFollow();
  /* 口の欄を受け取った時刻（火にかけた料理のでき上がりは、口の調理の時計とこの時刻から見積もる。`story/now.ts` の `potsAt`） */
  const seenAt = useMemo(() => now4(), [view0]); // eslint-disable-line react-hooks/exhaustive-deps -- 受け取るたびに取り直す
  /* 島で待っている受け取りの数（`due4.ts` の表の種類ごと）と、いまの分（下の数え直しが入れる） */
  const [due, setDue] = useState<DueCount4>(NO_DUE4);
  const [minute, setMinute] = useState(0);
  const view = useMemo(() => {
    /* 物が無くてできない手順は、先にすることに替える（`story/now.ts` の `withLack`。VU-67）。手順の対象は名前で言う（`story/named.ts`。VS-12-1）。旅の荷物と料理は待つと済むので、
       届いた・できた数が変わったときと、分が替わったとき（帯の「あと7分」）も組み直す */
    const story = withNames(withLack(withFollow(view0?.story, follow), view0, now4(), seenAt), view0);
    return view0 && story && story !== view0.story ? { ...view0, story } : view0;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- due・minute は、時刻が過ぎたことの合図として読む
  }, [view0, follow, seenAt, due, minute]);
  const [why, setWhy] = useState<string | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  /**
   * 帯に1行（3.6 秒）。`img` を渡さなければ案内鳥の顔（物語の層の案内。`StoryHost4.say`）。島の画面の知らせ（休む・施設の断り・
   * 遠くの建物）は `note` で、案内鳥の顔を付けない（案内鳥が話すのは物語の案内だけ。オーナー 2026-12-16 #384）
   */
  const lateSay = useRef<{ text: string; img?: string } | null>(null);
  const say = useCallback((text: string, img?: string) => {
    /* 島の中の遊びの場面・見せ場のあいだは、終わるまで待つ（最後の1行だけ。帯そのものが引っ込んでいて、出しても読めない） */
    if (worldNow4().scene || worldNow4().show) return void (lateSay.current = { text, img });
    setToast({ text, img });
    /* 受け取りの知らせを、読む前に置き換えた。このあと、もう一度言う */
    const again = dueAgain4(saying.current.ids, performance.now() - saying.current.at);
    saying.current = { ids: [], at: 0 };
    if (again.length) setNews((w) => [...again, ...w]);
  }, []);
  const { bare: bareNow } = useStage4();
  /* 押す所のある1枚（「行き方」）だけは、板が重なっているあいだ数えない（閉じたら、まだ押せる）。ほかの1枚まで板の開け閉めで数え直すと、
     台所に出入りするあいだ消えず、下の帯（いまの手順）を隠し続けた */
  const toastHeld = !!toast?.go && !bareNow;
  /* 消すまでの長さは、**見えてから**数える（描き手を待つあいだに出した知らせが、見える前に消えていた）。字の長い1枚は長めに */
  useEffect(() => {
    if (!toast || !ready || toastHeld) return;
    const id = window.setTimeout(() => setToast(null), toast.go ? SAY_GO_MS : /おしまい。$/.test(toast.text) ? SAY_END_MS : Math.max(SAY_MS, toast.text.length * SAY_CHAR_MS));
    return () => window.clearTimeout(id);
  }, [toast, ready, toastHeld]);
  /** 島の画面の知らせ（案内鳥の顔を付けない） */
  const tell = useCallback((text: string) => say(text, ""), [say]);
  tellRef.current = tell;

  /* くらしの答えを映すのは、ここの2つだけ（古い答えで上書きしない。`order4.ts`） */
  const [order] = useState(makeOrder4);
  /** 最後に映したくらし（描き直しを待たない。操作の返事は、これと比べて出す） */
  const seenView = useRef(view0);
  /** 返事が消えていた操作の、分かったこと（下の `settle`） */
  const settledRef = useRef<(prev: View4 | null, me: View4, x: Settled4<Body4>) => void>(() => {});
  const readMe = useCallback(async (): Promise<Res4> => {
    const n = order.start("me");
    const r = await api.me();
    const prev = seenView.current;
    const fresh = !!r.me && order.me(n);
    if (r.me && fresh) setView((seenView.current = r.me));
    /* 映さなかった答え（別の操作を送っている途中）では、増えた数を言わない。その操作の答えが、同じ増えた分を言う */
    if (r.ok) for (const x of r.settled ?? []) settledRef.current(fresh ? prev : r.me, r.me, x);
    return r;
  }, [api, order]);
  const reload = useCallback(async () => {
    if (!signedIn) return;
    const r = await readMe();
    setWhy(r.ok ? null : r.why);
  }, [readMe, signedIn]);
  /* よく使う小さい絵は、降りたあとの手の空いた時間に読んでおく（電波の切れた所でも、板の絵が欠けない） */
  useWarmPics4(
    () => [
      /* メニューのアイコンがいちばん先（降りてすぐ押す。丸だけのメニューが見えていた） */
      ...ICONS4.map(iconSrc4),
      ...WHO4.map((w) => faceOf(w)?.src),
      ...["coin", "jewel"].map((x) => `/game/ui/${x}.webp`),
      /* 施設の板の頭の絵と、乗り場の行き先・乗り物（入った瞬間に空の枠で出ない） */
      ...Object.keys(SPOT4).map(placeArt4),
      ...(viewRef.current?.travel?.cities ?? []).map((c) => cityArt4(c.id)),
      ...(viewRef.current?.travel?.rides ?? []).map((r) => rideArt4(r.id)),
      ...MATERIALS.map((m) => foodPic4(m.id)),
      ...(cookOf4(viewRef.current ?? ({} as View4))?.recipes ?? []).map((r) => dishPic4(r.id)),
    ],
    ready && mode === "near",
  );
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const lostIn = useRef<() => void>(() => {});
  /** 操作を1つ送り、答えを映す。`prev` は映す直前のくらし（返事で増えた数を比べる。並んで送った操作の分を二重に数えない） */
  const runAct = useCallback(
    async (body: Body4, before?: (r: Res4) => Promise<void> | void): Promise<{ r: Res4; prev: View4 | null }> => {
      const n = order.start("act");
      const r = await api.act(body);
      /* 遊んでいる途中でログインが切れた: 断りの1行で終わらせず、ログインの1枚を出し、済んだら同じ画面へ戻す */
      if (!r.ok && r.why === "signin" && !storyOp4(body.type)) lostIn.current();
      const prev = seenView.current;
      /* 答えを映す前に見せるもの（旅に発つ場面・届いた荷物の板）。答えはもう届いているので、閉じてもやり直しにならない */
      if (before) await before(r);
      if (r.me && order.act(n)) {
        setView((seenView.current = r.me));
        return { r, prev };
      }
      /* 届いたか分からない・あとから始めた操作をもう映していた: いまのくらしを読み直す */
      if (!r.me) order.miss(n);
      void reloadRef.current();
      return { r, prev: before ? prev : (r.me ?? null) };
    },
    [api, order],
  );

  useEffect(() => {
    if (!signedIn || viewRef.current) return;
    void reload();
  }, [signedIn, reload]);

  /*
   * **くらしが読めなかったら、押されるまで待たない**（いまの版の層と同じ）。口の目覚めの遅さ・電波の谷・保守の窓は、
   * 待てば抜ける。2秒・5秒・15秒・30秒、そのあとは1分おきに読み直し、電波が戻った・画面に戻ってきたときはすぐ読む。
   * ログインしていない・切り替えの前でテスターではない（`closed`）は、待っても替わらないので読み直さない
   */
  const retry = !!why && !NO_RETRY4.has(why);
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

  /* 何かが替わる時刻と、画面に戻ってきたときに読み直す（口の `view.nextAt`） */
  useNext4(view, reload, sheet);

  /**
   * 行動への返事（VU-45）。品を手に入れた・経験値・デイリー依頼の達成・レベルが上がった。操作の答えを受け取った所
   * （`send`・板の部品の口）で、前の答えと比べて出す
   */
  const { push: pushNotice, celebrate } = notices;
  const reply = useCallback(
    (prev: View4 | null, r: Res4, lost = false) => {
      if (!r.ok) return;
      /* 自分の分を、名所の板に先に重ねる（島のまとめは1分に1回。`quest4.ts`） */
      addQuest4(prev?.coop?.plots, questOf4(r.got));
      const out = replyOf4(prev, r.me, r.got, lost);
      out.gains.forEach(celebrate);
      out.notices.forEach(pushNotice);
      /* 自分がしたことを、あとで住人が話す（`words/`。旅から帰った・初めての料理・こがした） */
      const got = r.got as { trip?: Received4; cooked?: Cooked4 } | undefined;
      const { trip, cooked } = got ?? {};
      const city = trip?.city && (r.me ?? prev)?.travel?.cities.find((c) => c.id === trip.city)?.name;
      const dish = cooked && dishName4(cooked.dish);
      if (city) words4()?.did4(whoNow.current || null, "trip", city);
      if (dish && (cooked.failed || cooked.first)) words4()?.did4(whoNow.current || null, cooked.failed ? "burned" : "dish", dish);
    },
    [pushNotice, celebrate],
  );

  /* 遊んでいる途中で日が替わった: 新しいデイリー依頼を知らせる（開いた最初の答えでは出さない） */
  const dayWas = useRef<string | null>(null);
  useEffect(() => {
    if (!view) return;
    if (dayWas.current && dayWas.current !== view.day && view.daily?.tasks.length) pushNotice({ text: NEW_DAY4, art: iconSrc4("daily") });
    dayWas.current = view.day;
  }, [view, pushNotice]);

  /**
   * 送った答えを映す。島の上の操作の1行を出す（画面を開いているあいだは、その画面が自分の知らせで返す。`screens/place/facility4.tsx` の `useAct4`）。
   * `quiet` のときは断りの字を出さない（物語の操作の断りは物語の層が自分の言い方で出す。`slot4.ts` の `send`）
   */
  const take = useCallback(
    (r: Res4, op: Op4, quiet = false) => {
      let line: string | null;
      if (r.ok) {
        /* 旅・売店・市場・クッキングの結果は、施設の画面が自分の知らせで返す（`screens/place/`） */
        line = boostLine(r.got);
      } else {
        if (quiet || r.why === "signin") return;
        line = why4(op, r.why);
        emit({ id: "deny" });
      }
      if (line && !sheetRef.current) tell(line);
    },
    [tell],
  );

  /**
   * 板の中の操作で物語の手順が進み、次の手順がその板の外にあるときは、板を閉じて島に戻す（VU-43・VU-45「物語の手順を
   * 終えた → 帯が次の手順に替わる」）。旅に出た直後の思い出の場面（第2話）が、乗り場の板を閉じるまで出なかった。
   * 食べ終えた持ち物の板も閉じる（次の「図鑑を開く」の帯と決めるボタンが見える）。判断は `story/now.ts` の `closeAfter`
   */
  /* 返事が消えていた操作: 済んでいれば、ふつうに成功したときと同じ返事を出す（`lost4.ts`） */
  settledRef.current = (prev, me, x) => {
    if (!x.got) return pushNotice({ text: MISSED4 });
    const r: Res4 = { ok: true, me, got: x.got };
    pushNotice({ text: LANDED4 });
    take(r, x.body.type as Op4);
    reply(prev, r, true);
  };
  const leaveFor = useCallback((prev: View4 | null, r: Res4) => {
    if (!r.ok || sheetRef.current?.kind !== "board") return;
    if (closeAfter(prev?.story ?? null, r.me?.story ?? null)) closeRef.current();
  }, []);

  const send = useCallback(
    async (body: Body4, before?: (r: Res4) => Promise<void> | void): Promise<Res4> => {
      if (!signedIn) return { ok: false, why: "signin" };
      const key = flightOf4(body);
      /* 同じ実・同じ名所を、答えの前にもう1回送らない（2回目は断られるだけ） */
      if (key && key !== "board" && flights.current.has(key)) return { ok: false, why: "sending" };
      if (key) setFlying(new Set(flights.current.add(key)));
      /* 物語の「1行を出した」の控えは、本人が押していない */
      const sent = body.type === "story.tip" ? null : beginSend4();
      try {
        const was = viewRef.current;
        const { r, prev } = await runAct(
          body,
          before &&
            ((a) => {
              /* 口はもう答えた（「送っています」を残さない） */
              sent?.();
              return before(a);
            }),
        );
        take(r, body.type as Op4, storyOp4(body.type));
        reply(prev, r);
        leaveFor(was, r);
        return r;
      } finally {
        sent?.();
        if (key && flights.current.delete(key)) setFlying(new Set(flights.current));
      }
    },
    [runAct, signedIn, take, reply, leaveFor],
  );
  /* 板の部品が口を直に呼んで受け取った答え（クッキング・美食家ほか）も、島の状態に映す。
   * 物語の「開く」手順（`open4.ts`）もここから送る（知らせの行と押せない間を出さない。進んだ手順は物語の欄に出る） */
  const boardApi = useMemo(
    () => ({
      me: readMe,
      act: async (body: Body4) => {
        /* 物語の「開く」手順は、板を開いただけで送る（押していない） */
        const sent = storyOp4(body.type) ? null : beginSend4();
        try {
          const was = viewRef.current;
          const { r, prev } = await runAct(body);
          reply(prev, r);
          leaveFor(was, r);
          return r;
        } finally {
          sent?.();
        }
      },
    }),
    [readMe, runAct, reply, leaveFor],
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
  /**
   * 住人が話せる近さから出ても、「話す」を少しのあいだ残す（`FOLK_HOLD_MS`）。住人は立っている主人公から空けて歩くので、
   * 押そうとした指の下で「話す」が消え、押しても会話が出なかった（受入の巡回 npc-folk 2026-12-16）。押せば、そのとき
   * 近かった住人と話す（会話のあいだ、住人は立ち止まる）
   */
  const folkLeave = useRef(0);
  const folkSeen = useCallback((near: { icon: string } | null) => {
    window.clearTimeout(folkLeave.current);
    if (near) setFolkNear(near);
    else folkLeave.current = window.setTimeout(() => setFolkNear(null), FOLK_HOLD_MS);
  }, []);
  const up = useRef(props);
  up.current = props;
  const readyRef = useRef(onReady);
  /**
   * 物語の層が渡した会話の相手（`face`）。降りた直後の最初の会話は、描き手が近景に切り替わる前（物語の層の効き目は、
   * 島の画面の近景への切り替えより先に走る）か、相手の絵が届く前に渡されて、描き手が受け取らなかった（撮影 2026-12-16）。
   * 近景に入りかけた時・入りきった時と、描き手ができた時にもう一度渡す
   */
  const talkTo = useRef<string | null>(null);
  readyRef.current = onReady;
  const roster = useMemo(() => rosterOf(folk.filter((f) => f.icon), FOLK_MAX, jstDay(new Date())), [folk]);
  /**
   * 一般住宅の番号 → 住人の絵の鍵（VU-56）。誰が家を持つかは焼くときに決まる（`content/residents.ts` の `home`）。
   * **家の番号は絵の鍵の順で配る**（家の並びから、選ぶときの順番を読めないように。決定の記録 0149）。
   * 章の島の住人のように `home` の無い名簿なら、出席の多い順。住人より家が多ければ残りは null
   */
  const homeFolk = useMemo(() => {
    const own = folk.filter((f) => f.icon && f.home).sort((a, b) => (a.icon < b.icon ? -1 : 1));
    const who = own.length ? own : folk.filter((f) => f.icon).sort((a, b) => b.days - a.days);
    const ids = (ISLAND4.homes ?? []).filter((h) => h.role === "home").map((h) => h.id);
    return new Map(ids.map((id, i) => [id, who[i]?.icon ?? null]));
  }, [folk]);

  useEffect(() => {
    let made: Scene | null = null;
    return runScene<Scene>({
      host: els.host,
      island: def.key,
      make: (b) =>
        createScene({
          def,
          host: els.host,
          surface: els.surface,
          keys: els.keys,
          stick: { base: els.stickBase, knob: els.stickKnob },
          folk: roster.map((f) => ({ icon: f.icon, held: null })),
          ...b,
          v4: { drop: DROP4, ground: GROUND4, shown: COVER_ART.built },
          ev: {
            onFocus: (id) => setFocus(id),
            onReady: () => {
              if (talkTo.current) made?.talk(talkTo.current);
              setReady(true);
              readyRef.current();
            },
            onAction: () => runAction.current(),
            onArrive: (id) => arrive.current(id),
            onMode: (m, phase) => {
              up.current.onMode(m, phase);
              setDown(m === "near" && phase === "end");
              if (m === "near" && talkTo.current) scene.current?.talk(talkTo.current);
            },
            onFolk: (near) => folkSeen(near && up.current.mode === "near" && hasWords(near.icon) ? near : null),
            onMove: (x, y) => {
              moved.current(x, y);
              up.current.onMove(x, y);
            },
            onFarTap: (id) => farTap.current(id),
            onRoute: (r) => {
              /* 着いた。行き方の一覧から引いた道は、これで終わり（物語の道は、印を残すので覚えておく） */
              if (!r && routeByMenu.current) routeKeep.current = null;
              setRouteNow(r && { ...r, byMenu: routeByMenu.current });
            },
          },
        }),
      put: (s) => {
        made = s;
        scene.current = s;
        if (!s) return setReady(false);
        if (talkTo.current) s.talk(talkTo.current);
        /* 描き手は、作り直されると前の描き手に渡したものを1つも知らない。点・姿・見た目・歩けるか・見わたしは `tick` の effect が
           渡し直し、行き方の道はここで待ちに戻して、点を渡したあとに引き直す（前は道だけ渡し直さず、「自動で歩く」が
           出ているのに、押しても動かなかった） */
        if (routeKeep.current) routeWant.current = routeKeep.current;
        setTick((n) => n + 1);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 描き手は1回だけ作る
  }, []);

  const farTap = useRef<(id: string) => void>(() => {});

  /* 描き手を呼んだ「押した」を渡す（そのあと「島を歩く」を押していれば、島の枠がもう捨てている） */
  const tapLate = useRef(false);
  const tapped = useRef(false);
  useEffect(() => {
    if (!ready || tapped.current || !firstTap) return;
    tapped.current = true;
    tapLate.current = performance.now() - (firstTap.t ?? 0) > TAP_LATE_MS;
    scene.current?.tapAt(firstTap.x, firstTap.y);
    tapLate.current = false;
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

  /* 姿: 描いたキャラクターを持つ人は、その姿で歩く。持たない人・ログインしていない人・撮影の台は、あやとの決まった姿。
     引き方と、届かなかったときの聞き直しは着せ替えと同じ1つ（`components/wardrobe/useSelfChar.ts`） */
  const uid = mock ? null : (auth.user?.uid ?? null);
  const selfChar = useSelfChar(uid, auth.me?.channelId ?? auth.user?.channelId, auth.me?.icon, () => realApi(auth.token).character());
  const charId = selfChar.id;
  /** 旅に発つ場面（乗り場の画面が始める。板が閉じても続くので、ここに置く。決定の記録 0122） */
  /* 続けて押した指が、押した場所に新しく出たボタンまで押さない（島のどの画面にも掛かる） */
  useEffect(guardTaps4, []);
  const depart = useDepart(charId);
  const look: Look = useMemo(() => (charId ? { kind: "char", id: charId } : { kind: "ayato" }), [charId]);
  useEffect(() => {
    scene.current?.setLook(figureOf(look));
  }, [look, tick]);
  /* 本人と結び付いた住人は、本人が島にいるあいだ出さない（いまの G-102・決定の記録 0073）。住人の着せ替えも描く */
  useEffect(() => {
    scene.current?.setSelf(charId);
  }, [charId, tick]);
  useEffect(() => {
    scene.current?.setHeld(worn.held, worn.pets);
  }, [worn, tick]);

  /* 描き手の見た目（名所の建ち具合・持った料理）。**V3 のかまどの輪は描かない**（`stoves: null`。Ver.4 のコンロは宿の
     台所の中にある。輪の4台目がシェフおじの真ん前に布をかぶって描かれ、絵の 99% を隠して物語が進まなかった。VU-43） */
  const hold = (view as (View4 & { book?: { wear?: WearIn4 } }) | null)?.book?.wear;
  /* 宿の中庭のコンロの開いている台数（口の `cook.stoves`。K-70）。描き手が島の定義の並びの前からこの台数を開いた姿で描く。
     クッキングがまだ開いていない人は欄が無いので、島の定義の姿（はじめの1台）のまま */
  const courtOpen = (view as (View4 & { cook?: { stoves?: number } }) | null)?.cook?.stoves ?? null;
  /**
   * **建った名所のうち、本人がまだ布を外していない・物語の途中のもの**（`photo.ts` の `veilsOf4`。V-F01-1・決定の記録 0092）。
   * 布のあいだは、名所の大きさの布と足場で包む（`scene.ts` の `dressPlot`）。**布を外したら、物語の途中でも建った姿で描く**
   * （前は物語を終えるまで足場のままで、「布を外す」を押しても何も外れなかった）。撮れる名所と決めるボタンは、物語を終えてから
   */
  const veils = useMemo(() => new Map((view ? towerOf(view)?.veils ?? [] : []).map((v) => [v.id, v.state])), [view]);
  /* 布をかぶった名所は建っている（島の開きがまだ読めていなくても、建てている途中の1つに数えない。`plot4`） */
  /**
   * **降りるまでは、みんなの島の姿で描く**（表紙の止まった1枚と同じもの）。島の開きの答えが届くまで・届かないときは、表紙の1枚を
   * 焼いたときの建ち具合（`COVER_ISLE`）。本人の布（`veils`）と開いているコンロの数は、降りるときに映す（バスの場面の下で替わる）。
   * 前は、答えの前は何も建っていない島・答えのあとは建った島・くらしが読めたら本人の布、と描いたあとに名所が2回入れ替わった
   */
  const [landed, setLanded] = useState(mode === "near");
  useEffect(() => {
    if (mode === "near") setLanded(true);
  }, [mode]);
  const isleNow = island ?? COVER_ISLE;
  const shape = useMemo(() => shape4(isleNow, landed ? veils : undefined), [isleNow, landed, veils]);
  const sceneView = useMemo<SceneView>(
    () => ({
      stoves: null,
      errand: null,
      built: shape.built,
      placed: shape.placed,
      veiled: shape.veiled,
      wear: wearOf4(hold, WEAR_OK),
      skew: 0,
      guide: null,
      court: landed ? courtOpen : court4(isleNow),
    }),
    [isleNow, shape, hold, courtOpen, landed],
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
  /* 島に降りたら、来た日を書いて、言葉の表を読み始める（`words/later4.ts`） */
  useEffect(() => {
    if (down) landWords4(authUid);
  }, [down, authUid]);
  useIsleSound(scene, ready && mode === "near");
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
      now: now4,
      host: els.host,
    });
  }, [walkLink, ready, els.host]);

  /* 足した点（乗り場・展望台・ショート編集所・飲食店街・採集の場所に出ている食材・行き方の行き先） */
  const [goal, setGoal] = useState<{ x: number; y: number } | null>(null);
  const points = view?.gather?.points;
  /** ログインしていない人（くらしの書類が無く、島の中の遊びが動かない）。店・台所・塔の前では、いままでの決めるボタンを出し、押すとログインの1行を出す */
  const guest4 = !signedIn && !view;
  /* 店の扉の上に、いま食べられる料理の写真の吹き出しは出さない（どの店が開いているかは、匂い・灯り・行列で、歩いて見つける。
     決定の記録 0135・VU-103）。遊びが島の中に来た店・台所・塔の点は、その遊びが持つ（`world/plays.ts`） */
  /* 通りの店は、くらしの読み直しを待たずに、時刻で開いて閉まる。替わるたびに、点と決めるボタンを引き直す */
  const shops = useShops4();
  const spots = useMemo<ExtraSpot[]>(() => {
    void shops;
    const out: ExtraSpot[] = [
      { id: "busstop", x: PLACES4.busstop.at[0], y: PLACES4.busstop.at[1], focus: true },
      { id: "tower", x: DECK4[0], y: DECK4[1], focus: true },
      /* ショート編集所の戸口（島の施設からだけ開く全画面。VU-16。島の定義の遊び場に入っていないので、ここで足す） */
      { id: "seedShed", x: PLACES4.edit.at[0], y: PLACES4.edit.at[1], focus: true },
      ...EATS4.flatMap((e) => e.doors.map((d) => ({ id: d.id, x: d.at[0], y: d.at[1], focus: true }))),
    ];
    for (const p of points ?? []) {
      const at = GATHER4[p.kind]?.[p.spot];
      if (!at) continue;
      out.push({ id: `g:${p.id}`, x: at[0], y: at[1], focus: true, art: materialArt(p.food as MaterialId) });
    }
    if (goal) out.push({ id: GOAL4, x: goal.x, y: goal.y, focus: false });
    return guest4 ? out : withPlays4(out, view);
  }, [points, goal, view, guest4, shops]);
  /** いまの道を、物語の層の外（行き方の一覧・いまやること）から引いたか（`host4.ts` の `routing4`）。その道は、着いたら印も残さない */
  const routeByMenu = useRef(false);
  /** 「行き方」で頼まれた用事と、その的（下の `goRoute`）。`came` は、的に着いたか */
  const [errand, setErrand] = useState<Errand4 | null>(null);
  const errandRef = useRef<Errand4 | null>(null);
  const [aimed, setAimed] = useState<Aimed4 | null>(null);
  const came = useRef(false);
  /** いま案内している行き先（描き手が作り直されたら、同じ道を引き直す） */
  const routeKeep = useRef<string | null>(null);
  /** 描き手に引くのを待っている行き先（遊び場の鍵か `goal`。`routeTo` が置き、下の effect が引く） */
  const routeWant = useRef<string | null>(null);
  /** `goal` で頼んだ所（いちばん新しい頼み。点に入るのは次の描き直しから） */
  const goalAt = useRef<{ x: number; y: number } | null>(null);
  /** 引いたら、そのまま歩き出す（名所の「お話の続きを見る」。「自動で歩く」を押したのと同じ） */
  const routeWalk = useRef(false);
  const walkIfAsked = useCallback(() => {
    if (!routeWalk.current || routeWant.current) return;
    routeWalk.current = false;
    scene.current?.walkRoute();
  }, []);
  useEffect(() => {
    scene.current?.setSpots(spots);
    /* 行き先は、点を描き手に渡したあとに引く（点を行き先にしたとき、前の点や点の無い `goal` へ引かない。#1810） */
    routeWant.current = routeAfterSpots4(scene.current, spots, routeWant.current, !routeByMenu.current, goalAt.current);
    walkIfAsked();
  }, [spots, tick, walkIfAsked]);
  /* 島の定義の遊び場のうち、島の中の遊びが自分の点を出しているもの（台所）は、的にしない。まだ始まっていない人には、錠と始まる
     レベルを言う点として残す */
  const courtShut = openOf4(view, "kitchen").open === false;
  useEffect(() => void scene.current?.setHush(courtShut || guest4 ? [] : hush4()), [courtShut, guest4, tick]);

  doorNear.current = () => {
    const at = up.current.mode === "near" ? scene.current?.where() : null;
    if (!at) return null;
    let best: { id: string; d: number } | null = null;
    for (const s of [...geo.spots, ...spots]) {
      const d = Math.hypot(s.x - at.x, s.y - at.y);
      if (s.id !== GOAL4 && !s.id.startsWith("g:") && (!best || d < best.d)) best = { id: s.id, d };
    }
    return best?.id ?? null;
  };

  const talkingRef = useRef<TalkNow | null>(null);
  const [talk, setTalk] = useState<TalkNow | null>(null);
  /** いま前に出ているものと、それを合わせた「いましてよいこと」（`ui/layer4.ts`）。板は自分で載り、板でないものはここで載せる */
  const { may, bare, board: frontBoard, card: frontCard, over, kinds } = useStage4();
  /** 島の中の遊びの、いまの場面・気配・選び口（`world/tier4.ts`） */
  const world = useWorld4();
  const playing = !!world.scene || world.pick;
  /* 場面・見せ場が終わってから画がもとに戻るまで（`SETTLE_MS`）は、見せ場の続きに数える */
  const busyPlay = !!world.scene || world.show;
  const [settled, setSettled] = useState(true);
  useEffect(() => {
    if (busyPlay) return setSettled(false);
    const id = window.setTimeout(() => setSettled(true), SETTLE_MS);
    return () => window.clearTimeout(id);
  }, [busyPlay]);
  useLayer4(world.scene ? "play" : null);
  useLayer4(world.pick ? "pick" : null);
  useLayer4(!world.scene && (world.show || !settled) ? "show" : null);
  useLayer4(mode === "far" ? "far" : null);
  useLayer4(talk ? "chat" : null);
  useLayer4(unveiling ? "unveil" : null);
  useLayer4(sheet && !frontBoard ? "opening" : null);
  useEffect(() => {
    scene.current?.setPaused(over);
  }, [over, tick]);
  /* 話しているあいだ・思い出のあいだは、帯やボタンと一緒に、行き先の足あと・矢印・印も消す（矢印だけが会話の画に残っていた） */
  useEffect(() => {
    scene.current?.hud(may.hud);
  }, [may.hud, tick]);

  /* ------------------------------------------------------------ 歩いた先（地区・休む場所） */

  const district = useRef<DistrictId4 | null>(null);
  /** 休む所の突き合わせに使う控え（最後に動いた時刻・送っている途中か・続けて失敗した数と時刻・この滞在でもう言ったか） */
  const rest = useRef({ moved: 0, sending: false, miss: 0, at: 0, said: false });
  moved.current = (x, y) => {
    const d = districtAt([x, y]);
    /* 地区の名前は帯に出さない（案内鳥が話すのは物語の案内だけ。オーナー 2026-12-16 #384 の6） */
    if (up.current.mode === "near") district.current = d;
    setPos((p) => (p && Math.abs(p.x - x) < 8 && Math.abs(p.y - y) < 8 && p.district === d ? p : { x, y, district: d }));
    rest.current.moved = performance.now();
  };
  /*
   * 休む場所（近づいて休む・離れると立つ。V-D03-4）。いる所と、口の言う「休んでいるか」を突き合わせ続け、食い違っていれば送る
   * （`rest4.ts`）。通り抜けただけでは休まず、休みながらほかの操作をして立ったら座り直す
   */
  useEffect(() => {
    if (!signedIn || mode !== "near") return;
    const here = () => {
      const p = scene.current?.where();
      return !!p && !!restNear([p.x, p.y]);
    };
    const tick = async () => {
      const st = viewRef.current?.stamina;
      const m = rest.current;
      if (!st || document.visibilityState === "hidden") return;
      const near = here();
      if (!near) m.said = false;
      const now = performance.now();
      const op = restNext4({ want: restIntent(near, !!st.restAt, st.v >= st.max), still: now - m.moved, sending: m.sending || order.sending(), miss: m.miss, since: now - m.at });
      if (!op) return;
      m.sending = true;
      const { r } = await runAct({ type: op });
      m.sending = false;
      m.miss = r.ok ? 0 : m.miss + 1;
      m.at = performance.now();
      if (!r.ok || op !== "rest.start" || m.said || !here()) return;
      m.said = true;
      tell("ベンチでひと休み");
    };
    const id = window.setInterval(() => void tick(), REST_TICK_MS);
    return () => window.clearInterval(id);
  }, [signedIn, mode, order, runAct, tell]);

  /* ------------------------------------------------------------ シート */

  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;
  /** 持ち物を開く札（スタミナから開いたときだけ料理の札。閉じたら忘れる） */
  const bagTab = useRef<"dish" | "eat" | null>(null);
  useEffect(() => {
    if (sheet) return;
    bagTab.current = null;
  }, [sheet]);
  /** 島の中へ来た遊びの場所への道を出す（下の `goRoute` を入れる。板を開く代わり） */
  const goPlay = useRef<(place: string) => void>(() => {});
  const openBoard = useCallback((id: Board4) => {
    /* 島の中で遊ぶもの（美食家・料理・名所写真家）は、板を開かずに、その場所への道を出す（決定の記録 0135） */
    const play = playOf4(id);
    if (play) {
      up.current.setMenuOpen(false);
      return goPlay.current(PLACE_OF4[play.id]);
    }
    setSheet({ kind: "board", id });
    up.current.setMenuOpen(false);
  }, []);
  const closeSheet = useCallback(() => {
    setSheet(null);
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

  /** 遊ぶにはログインが要る板。ログインしていなければ、ログインの1枚（済んだら、押した板をそのまま開く。VU-35・G-86） */
  const needIn = useCallback(
    (id: Board4) => {
      if (signedIn) openBoard(id);
      else setSheet({ kind: "signin", then: id });
    },
    [signedIn, openBoard],
  );
  /** 建てている名所の板（名所写真家の画面の島クエストの札。VU-23） */
  const openQuest = useCallback(() => needIn(hobbyBoard4("photo", "quest")), [needIn]);
  useEffect(() => {
    toQuest.current = openQuest;
  }, [openQuest]);
  const goThen = useCallback(() => {
    const s = sheetRef.current;
    if (s?.kind !== "signin") return;
    if (s.then) openBoard(s.then);
    else setSheet(null);
  }, [openBoard]);
  /* ログインが確かめられたら、その1枚を閉じて、押した板をそのまま開く（ログインしている人に「ログインすると遊べます」を残さない） */
  useEffect(() => {
    if (signedIn && !(sheetRef.current?.kind === "signin" && sheetRef.current.lost)) goThen();
  }, [signedIn, goThen]);
  lostIn.current = () => {
    const s = sheetRef.current;
    if (s?.kind === "signin") return;
    setSheet({ kind: "signin", lost: true, then: s?.kind === "board" ? s.id : undefined });
  };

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
    (icon: string): boolean => {
      if (up.current.mode !== "near" || sheetRef.current || talkingRef.current) return false;
      /* ふだんの言葉（VS-8）。表がまだ届いていないとき・この人の言葉が無いときは、前の表で話す */
      const open = island?.open ?? {};
      const said = words4()?.say4(icon, { uid: authUid, built: PLOTS.filter((p) => isle.built.includes(p.id)).map((p) => ({ id: p.id, name: p.name, at: open[p.id] })), lv: viewRef.current?.resident?.level ?? 1 });
      const lines = said?.length ? said : talkLines(icon, new Date(), Math.random, isle, false);
      if (!lines.length) return false;
      up.current.setMenuOpen(false);
      const t: TalkNow = { icon, name: nameOf(icon), lines, i: 0 };
      talkingRef.current = t;
      setTalk(t);
      scene.current?.talk(icon);
      up.current.onTalk(true);
      return true;
    },
    [isle, island, authUid, nameOf],
  );
  const nextTalk = useCallback(() => {
    const t = talkingRef.current;
    if (!t) return;
    if (t.i + 1 >= t.lines.length) return closeTalk(true);
    const n = { ...t, i: t.i + 1 };
    talkingRef.current = n;
    setTalk(n);
  }, [closeTalk]);
  /* 会話も戻るの1段を持つ（戻るで会話だけを閉じ、島から出ない） */
  const talking = talk !== null;
  useEffect(() => {
    if (!talking) return;
    return holdBack(() => closeTalk(false), "talk");
  }, [talking, closeTalk]);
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
    window.clearTimeout(folkLeave.current);
    setFolkNear(null);
    closeTalk(false);
  }, [mode, closeTalk]);

  /* ------------------------------------------------------------ 遊び場で何をするか */

  const gatherAt = useCallback(
    (spot: string) => {
      const id = spot.slice(2);
      const p = viewRef.current?.gather?.points?.find((q) => q.id === id);
      if (!p) return;
      if (!signedIn) return linking ? tell(LINKING4) : setSheet({ kind: "signin" });
      if (flights.current.has(spot)) return;
      /* 押した瞬間に実を揺らす（答えは待たない。拾えたら跳ね、断られたら止まる） */
      scene.current?.gatherFx?.(spot, "wait", p.verb);
      void send({ type: "gather", point: p.id }).then((r) => scene.current?.gatherFx?.(spot, r.ok ? "done" : "stop"));
    },
    [send, signedIn, linking, tell],
  );

  /** 島の物から物語の層へ頼む物語（`StoryHost4.ask`） */
  const [ask, setAsk] = useState<{ chapter: string } | null>(null);
  const playStory = useCallback((chapter: string) => setAsk({ chapter }), []);
  /** 布を外す（V-F01-1・決定の記録 0092）。送るのは、近景で決めるボタンを押したときだけ */
  const unveil = (plot: string, name: string) => {
    if (!signedIn) return setSheet({ kind: "signin" });
    /* 布が外れたら、島の中で布が落ちて名所が姿を現すところを見せてから、名前を添えて祝う（前は札が先に開いて、その裏で
       終わっていた）。描き手が作り直されて終わりを知らせないことがあるので、時間でも祝う */
    void send({ type: "landmark.unveil", landmark: plot }).then((r) => {
      const art = artOfKey4(`l:${plot}`, "");
      if (!r.ok) return;
      let shown = false;
      setUnveiling(true);
      /* 札の絵は、見せ場のあいだに読んでおく（前は札が先に開き、絵の所が空のまま名前だけ出た） */
      const pic = new Image();
      if (art) pic.src = art;
      const cheer = () => {
        if (shown) return;
        shown = true;
        setUnveiling(false);
        const late = new Promise((r) => window.setTimeout(r, 1500));
        void Promise.race([art ? pic.decode().catch(() => null) : null, late]).then(() => celebrate({ quick: true, title: "名所が、姿を見せた！", rows: art ? [{ art, label: <span className="p4-unveil">{name}</span> }] : [] }));
      };
      window.setTimeout(cheer, UNVEIL_MAX_MS);
      if (scene.current) scene.current.unveil(plot, cheer);
      else cheer();
    });
  };
  /** 名所の区画を押した（様子ごとにどうするかは `signs4.ts` の `PLOT_DO4`） */
  const plotDo = useRef<(plot: string, zoom: "near" | "far") => void>(() => {});
  plotDo.current = (plot, zoom) => {
    const pl = PLOTS.find((p) => p.id === plot);
    if (!pl) return;
    const to = PLOT_DO4[plot4(plot, island?.open, veils)][zoom];
    switch (to.then) {
      case "quest":
        return openQuest();
      case "landmark":
        return setSheet({ kind: "landmark", id: plot });
      case "unveil":
        return unveil(plot, nameOfKey4(`l:${plot}`));
      case "story":
        return setAsk({ chapter: `landmark:${plot}` });
      case "walk": {
        tell(to.line(nameOfKey4(`l:${plot}`)));
        scene.current?.setMode("near");
        if (errandRef.current) endErrand();
        const at = ISLAND4.plotSites.find((p) => p.id === plot)?.stand;
        return at && routeTo(at);
      }
      default:
        return to satisfies never;
    }
  };

  /** 遊び場1つで何をするか（決めるボタンと、押して着いたときで同じ） */
  const doSpot = useCallback(
    (id: string) => {
      if (DOOR4[id] && signedIn) emit({ id: "open", door: DOOR4[id] });
      if (id.startsWith("g:")) return gatherAt(id);
      /* 島の中へ来た遊びの点は、その遊びが受ける（板を開かない） */
      const play = ownerOf4(id);
      if (play) {
        if (!signedIn) return linking ? tell(LINKING4) : setSheet({ kind: "signin" });
        const v = viewRef.current;
        return v ? play.act(id, v)?.run() : undefined;
      }
      if (id.startsWith("town:")) {
        const place = PLACES.find((p) => `town:${p.id}` === id);
        if (!place) return;
        void leave(place.href, id);
        return;
      }
      if (id.startsWith("plot:")) {
        plotDo.current(id.slice(5), "near");
        return;
      }
      if (SPOT_BOARD[id]) needIn(SPOT_BOARD[id]);
    },
    [gatherAt, needIn, leave, signedIn, linking, tell],
  );
  /**
   * 一般住宅を押したとき（VU-56）。その家の住人（`homeFolk`）の名前と姿を出す。
   * 住人のいない家（住人より家が多いとき・名前がまだ読めないとき）は「だれかが暮らしている」の1行
   */
  const homeTap = (id: string) => {
    const icon = homeFolk.get(id) ?? null;
    const name = icon ? nameOf(icon) : null;
    if (icon && name) say(`${name}さんの家`, charImg(icon, 128));
    else tell("だれかが暮らしている");
  };
  arrive.current = (id) => (id.startsWith("folk:") ? openTalk(id.slice(5)) : id.startsWith("home:") ? homeTap(id) : doSpot(id));
  farTap.current = (id) => {
    if (id.startsWith("home:")) return homeTap(id);
    /* 表紙で押してから、描けるまで間が空いた。いまさらページを移らない・板を開かない。押した物の名前だけ言う */
    if (tapLate.current && (id.startsWith("plot:") || id.startsWith("town:"))) {
      const n = PLACES.find((p) => `town:${p.id}` === id)?.label ?? (id.startsWith("plot:") ? nameOfKey4(`l:${id.slice(5)}`, "") : "");
      return n ? tell(n) : undefined;
    }
    if (id.startsWith("plot:")) return plotDo.current(id.slice(5), "far");
    if (id.startsWith("town:")) return doSpot(id);
    /* 名前は島の看板の字の表から（`signs4.ts` の `farLine4`。休む場所・3つの地区の飲食店も返事をする。G-155） */
    const line = farLine4(id);
    if (line) tell(line);
  };

  /* ------------------------------------------------------------ 行き方（いまの G-128。物語の目的地の印もこれを使う） */

  /*
   * 点（NPC の立ち位置など）を行き先にするときは、点を足して（`setGoal`）、引くのは点を描き手に渡す effect に任せる
   * （`routeWant`。描き手がまだ無いときも、できてから引く）。遊び場の鍵はその場で引き、前に足した点は外す
   */
  const routeTo = useCallback((to: string | readonly [number, number] | null, byMenu = true, walk = false) => {
    routeByMenu.current = byMenu;
    routeWalk.current = walk;
    routeWant.current = null;
    routeKeep.current = null;
    if (to === null) {
      setGoal(null);
      scene.current?.setRoute(null);
      return;
    }
    if (typeof to === "string") {
      const way = wayOf4(to);
      if (!way) {
        /* 引けない行き先。黙って前の道を残すと、押した人は違う所へ案内される。試しの島と開発では落として見つける */
        if (mock || process.env.NODE_ENV !== "production") throw new Error(`行き先が引けない: ${to}`);
        setGoal(null);
        scene.current?.setRoute(null);
        return;
      }
      if ("spot" in way) {
        setGoal(null);
        routeKeep.current = way.spot;
        if (scene.current) scene.current.setRoute(way.spot, { pin: !byMenu });
        else routeWant.current = way.spot;
        walkIfAsked();
        return;
      }
      to = way.at;
    }
    routeWant.current = routeKeep.current = GOAL4;
    goalAt.current = { x: to[0], y: to[1] };
    setGoal(goalAt.current);
  }, [mock, walkIfAsked]);
  const goRouteRef = useRef<(goal: Goal4) => void>(() => {});
  /** 島の中の遊びが頼む行き方（場所・用事は着くまで続く道。点・null はその場の道） */
  const playRoute = useCallback((to: string | readonly [number, number] | Goal4 | null) => {
    if (to === null || typeof to !== "object" || !("place" in to)) return typeof to === "string" ? goRouteRef.current({ place: to }) : routeTo(to);
    goRouteRef.current(to);
  }, [routeTo]);
  const nearTo = useCallback(
    (to: string | readonly [number, number]) => {
      const at = typeof to === "string" ? placeOf(to)?.at : to;
      if (!at || !pos) return false;
      return Math.hypot(pos.x - at[0], (pos.y - at[1]) * 1.4) < REACH;
    },
    [pos],
  );

  /*
   * **用事**（「行き方」で頼まれた1つ。`errand4.ts`）。着くまで・数がそろうまで・依頼を達成するまで、同じ所を指し続ける。あいだ、
   * 帯は用事を出し、物語の層の道は引かない（`host.route`）。終わると `routing` が null に戻り、物語の層が自分の道を引き直す
   */
  const endErrand = useCallback(() => {
    errandRef.current = null;
    setErrand(null);
    setAimed(null);
    routeTo(null, false);
  }, [routeTo]);
  const goRoute = useCallback(
    (goal: Goal4, ask?: string) => {
      closeRef.current();
      came.current = false;
      /* 料理通りは、いま食べられる席のある通りの店の前 */
      errandRef.current = { goal: goal.place === "diner" ? { ...goal, place: openStreet4(viewRef.current) } : goal, ask };
      setAimed(null);
      setErrand(errandRef.current);
    },
    [],
  );
  goPlay.current = (place) => goRoute({ place });
  goRouteRef.current = goRoute;
  const job = useMemo(() => (errand ? errandNow4(errand, view) : null), [errand, view]);
  const jobBand = useMemo(() => errandBand4(job, view, aimed), [job, view, aimed]);
  const posRef = useRef(pos);
  posRef.current = pos;
  /* 指す所が替わったら（1こ拾った・材料がそろった・的の実が無くなった）、道を引き直す。替わっていなければ、歩いている道に触らない */
  useEffect(() => {
    if (!errand) return;
    if (!job) return endErrand();
    if (holds4(aimed, job.goal, points ?? [])) return;
    /* 行き先だけの用事は、着いた所で1回（着いて実を採ったら、次の実までは追わない） */
    if (aimed && came.current && !job.stay && aimed.place === job.goal.place) return endErrand();
    const way = goalWay4(job.goal, viewRef.current, posRef.current);
    if (!way) return endErrand();
    const at = "at" in way ? way.at : [...geo.spots, ...spots].flatMap((s) => (s.id === way.spot ? [[s.x, s.y] as const] : []))[0];
    if (!at) return endErrand();
    const hit = "spot" in way ? way.spot : job.goal.place.startsWith("plot:") ? job.goal.place : (spots.find((s) => s.id.startsWith("g:") && s.x === at[0] && s.y === at[1])?.id ?? null);
    came.current = false;
    setAimed({ place: job.goal.place, spot: hit, at });
    routeTo("at" in way ? way.at : job.goal.place);
  }, [errand, job, aimed, points, spots, geo, routeTo, endErrand]);
  /** 用事の的までの近さ（1 未満で、そこの決めるボタンに届く） */
  const jobNear = aimed && pos ? Math.hypot(pos.x - aimed.at[0], (pos.y - aimed.at[1]) * 1.4) / (aimed.spot === "kitchen" ? REACH_KITCHEN : SPOT_REACH) : Infinity;
  const jobHere = jobNear < 1;
  const jobGone = jobNear > 1.6;
  useEffect(() => {
    if (jobHere) came.current = true;
    if (!jobGone || !came.current || !errandRef.current) return;
    /* 着いてから離れた: 数がそろっていなければ引き直す。行き先だけの用事は、着いた所で終わり */
    came.current = false;
    if (job?.stay) setAimed(null);
    else endErrand();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 着いた・離れたの替わり目だけ
  }, [jobHere, jobGone]);
  /* 着いた施設の画面（島の中の遊びは、場面・選び口）を開いて閉じたら、行き先だけの用事は終わり（頼まれた料理を火にかけたままなら、続きが要るので残す） */
  const jobUsed = useRef(false);
  const inPlay = !!sheet || playing;
  useEffect(() => {
    if (inPlay) jobUsed.current = came.current && !!errandRef.current;
    else if (jobUsed.current) {
      jobUsed.current = false;
      if (came.current && errandRef.current && !job?.stay && !job?.mid) endErrand();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 板・遊びの場面の開け閉めだけ
  }, [inPlay]);

  /*
   * **物語の手順は「案内」であって「ふさぎ」ではない**（VU-43 の注。オーナー 2026-12-20「チュートリアル中であっても、
   * そのゲームの操作は何でもできるようにしてほしい」）。どの手順のあいだも、施設・乗り場・採集ポイント・住人・島の外へ出る
   * ボタンは、手順が無いときと同じに出す。物語が求める操作を先に出す（`askedId`・`claimed.here`）だけで、出さない判断は置かない。
   * 前は `isleActFits`・`onlyPlace` が施設をふさぎ、料理の回数の手順のあいだレシピ屋に入れなかった
   */
  const story = view?.story ?? null;
  /** いまの1つ（帯・目的地の印・メニューの印・決めるボタンの優先・「いまやること」が、同じこれを読む。`story/lead4.ts`） */
  const led = leadOf4(view, { pos: pos ? [pos.x, pos.y] : null, district: pos?.district ?? null, points: view?.gather?.points ?? [] }, now4());
  const ledRef = useRef(led);
  ledRef.current = led;
  /* 着せ替えの手順のあいだは、メニューからでも物語からでも、作った料理を選んだ形で開く（持ち物の「手に持つ」と同じ。VU-32・VU-43） */
  const wearFirst = useMemo(() => wearStart(story, holdsOf(view).map((h) => h.key)), [story, view]);
  /*
   * **島で待っている受け取り**（種類・数え方・字は `due4.ts` の1つの表）。
   * 前は届いたことを島の画面で言うところが無く、本番で遊んだ10人中6人に受け取っていない旅が7件残っていた（2026-12-21。
   * 読むだけの道具 `python/admin/game_v4_coop_check.py`）。時刻は口を読み直さなくても過ぎるので、15秒ごとと、その時刻に数え直す。
   * 増えたとき（島に来たときに待っていたものを含む）に、**島に降りきって何も重なっていないときを待って**知らせを1枚出し、
   * 施設の前の決めるボタンを受け取りに替える
   */
  const dueSeen = useRef<DueCount4 | null>(null);
  /** この来島で、「おかえり」をもう言ったか */
  const greeted = useRef(false);
  /** 島に来たときに待っていたもの（「おかえり」は、これを言うときだけ。`dueHome4`） */
  const home = useRef<DueCount4 | null>(null);
  /** 島に来たときの、食べかけの席（1回だけ知らせる。はじめて読めるまで undefined） */
  const seatWas = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const count = () => {
      const now = now4();
      const next = dueCount4(view0, now);
      if (view0 && !home.current) home.current = next;
      setDue((d) => (sameDue4(d, next) ? d : next));
      setMinute(Math.floor(now / 60_000));
    };
    count();
    /* できあがりは1分ほどなので、その時刻に合わせて数える（15秒おきでは、立ちつくして待つ） */
    const soon = dueTimes4(view0, now4()).filter((t) => t - now4() < 24 * 3600_000).map((t) => window.setTimeout(count, t - now4() + 100));
    const id = window.setInterval(count, 15_000);
    return () => {
      soon.forEach((t) => window.clearTimeout(t));
      window.clearInterval(id);
    };
  }, [view0]);
  const openNow = sheet?.kind === "board" ? sheet.id : (sheet?.kind ?? null);
  useEffect(() => {
    if (!view0) return;
    const was = dueSeen.current;
    dueSeen.current = due;
    /* 中庭が見えているあいだにできた料理は、台の上の皿と泡が見せている（`world/cook/`）。台所の板を開いているのと同じに数える */
    setNews((w) => dueNews4(w, was, due, openNow ?? (was && deskNow()?.seen() ? "cook" : null)));
    /* 受け取ったら、知らせはすぐ消す（受け取ったあとも「受け取れます」と言い続けない） */
    if (dueTaken4(was, due)) {
      saying.current = { ids: [], at: 0 };
      setToast((t) => (t?.due ? null : t));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 数が変わったときだけ
  }, [due, !view0]);
  /** 島に降りきって、知らせを隠すものが何も重なっていない（`ui/layer4.ts`） */
  const clear = down && ready && bare;
  useEffect(() => {
    if (!clear || !news.length || toast) return;
    const back = !greeted.current && dueHome4(news, home.current);
    const text = dueLine4(news, back);
    if (back) greeted.current = true;
    setNews([]);
    saying.current = { ids: news, at: performance.now() };
    if (text) setToast({ text, img: "", due: true, ...(news.length === 1 && news[0] === "dish" ? { go: { place: "kitchen" } } : {}) });
  }, [clear, news, toast]);
  /* 建った名所（布をかぶったまま）を、1回だけ知らせる。押すと、その名所への行き方（`built4.ts`） */
  const veiled = useMemo(() => veiledOf4(view0), [view0]);
  useEffect(() => {
    /*
     * 食べかけの席があるまま島を閉じた人に、来たときに1回だけ、席へ戻る道を出す（席は待っているのに、島のどこにも手がかりが
     * 無かった）。居続けているあいだに自分で席を立った人には言わない
     */
    const kept = keptSeat4(view0);
    if (view0 && seatWas.current === undefined) seatWas.current = kept?.spot ?? null;
    if (!clear || !view0 || toast || news.length) return;
    const seat = seatWas.current && kept?.spot === seatWas.current ? kept : null;
    seatWas.current = null;
    if (seat) {
      /* 短く言う（幅 360 の帯で4行になり、スタミナの札の下に隠れた） */
      return setToast({ text: `${shortName4(nameOfKey4(`o:${seat.dish}`))}が食べかけです`, img: artOfKey4(`o:${seat.dish}`, "") || "", go: { place: seat.spot } });
    }
    const was = readBuilt4();
    const say = builtNews4(was, veiled, !!view0.story?.done.includes("c7"));
    if (!was || say) writeBuilt4(veiled);
    if (say) setToast({ text: builtLine4(say), img: artOfKey4(`l:${say.ids[0]}`, "") || undefined, go: { place: `plot:${say.ids[0]}` } });
  }, [clear, view0, veiled, news, toast]);
  const toastPress = usePress4(() => {
    if (!toast?.go) return;
    setToast(null);
    goRoute(toast.go);
  }, undefined);
  /** 遊び場1つの決めるボタン（字の無い遊び場は null。物語の手順では変えない） */
  const spotAction = (id: string): Action | null => {
    const run = () => doSpot(id);
    const play = ownerOf4(id);
    /* まだ始まっていない趣味の施設: 入る前に、錠と始まるレベルを言う（前は「料理する」と出し、入ると1行だけの空の部屋だった） */
    const at = SPOT_PLACE.get(id) ?? (play ? (PLACE_OF4[play.id] as PlaceId4) : undefined);
    const shut = at ? openOf4(view, at) : null;
    if (at && view && shut?.open === false && !view.choice?.includes(shut.hobby) && shut.level > view.resident.level)
      /* 島の中の遊びには開く画面が無いので、押したら同じことを1行で言う。ログインしていない人には、先にログインの1行を出す */
      return { label: `${PLACES4[at].name}は島民レベル${shut.level}から`, run: play && signedIn ? () => tell(lockLine4(view, shut.hobby)) : run, tone: "main", lock: true };
    /* 島の中の遊びの持ち場は、その遊びが字とすることを決める（受け取る・片づけるも、台ごとに） */
    if (play && !guest4) {
      const a = view && play.act(id, view);
      return a ? { label: a.label, run, tone: "main", cost: a.cost } : null;
    }
    if (id.startsWith("eat:")) return { label: guestEat4(eatOf4(id)?.name ?? PLACES4.diner.name), run, tone: "main" };
    const got = dueAct4(id, due);
    if (got) return { label: got, run: () => (askClaim4(id, due), run()), tone: "main" };
    if (id.startsWith("g:")) {
      const p = view?.gather?.points?.find((q) => `g:${q.id}` === id);
      if (!p) return null;
      /* 帯（「オリーブの木を揺する」）と同じ字（VU-43） */
      return { label: SAY4[p.verb]({ name: foodName4(p.food, view?.travel?.names?.foods) }), run, tone: "main", key: id };
    }
    if (id.startsWith("town:")) {
      const place = PLACES.find((p) => `town:${p.id}` === id);
      return place ? { label: goLabel(place), run, tone: "go" } : null;
    }
    if (id.startsWith("plot:")) {
      const pl = PLOTS.find((p) => `plot:${p.id}` === id);
      if (!pl) return null;
      /* いちばん長い名前でも、折れる所で2行に収まる（工事中の長い名前は「の工事」を省く） */
      const at = plot4(pl.id, island?.open, veils);
      const name = shortName4(nameOfKey4(`l:${pl.id}`));
      return { label: PLOT_DO4[at].near.act(name), run, tone: "main", ...(at === "veil" ? { key: id } : {}) };
    }
    /* 途中のもの: 荷物を待つ旅 */
    if (id === "busstop" && view?.travel && view.travel.trips.length > 0 && view.travel.trips.length >= view.travel.slots) return { label: TRIP_WAIT_ACT4, run, tone: "main" };
    /* 施設の決めるボタンの字は、行き方の行き先の名前と同じ表から（`screens/place/signs4.ts`。島の看板の字） */
    return SPOT_ACT4[id] ? { label: SPOT_ACT4[id], run, tone: "main" } : null;
  };
  /* 通りに着いたが、店がまだ開いていない: 行き先だけの用事は、ここで終わり（帯は物語に戻る） */
  const jobSpot = jobHere ? (aimed?.spot ?? null) : null;
  const jobShut = shutDoor4(errand, jobSpot, !!jobSpot && !!spotAction(jobSpot));
  useEffect(() => {
    if (jobShut) endErrand();
  }, [jobShut, endErrand]);
  /**
   * **物語の手順が求める島の操作のうち、いま届くもの**（`aim.ts` の `storyAsks`。揺する・拾う・行動の場所の施設に入る）。
   * 描き手は遊び場と住人の近いほうの1つだけを向くので（`scene.ts` の `setFocus`）、住人が遊び場より近いと遊び場の決めるボタンが
   * 消えていた（第3話「オリーブを揺する」・乗り場の「旅に出る」）。ここは描き手の向きによらず、描き手と同じ届く近さ
   * （遊び場 `REACH`・台所 `REACH_KITCHEN`）で、求める遊び場のいちばん近いものを引く
   */
  const askedId: string | null = (() => {
    if (mode !== "near" || !pos || !story) return null;
    const here4 = { district: pos.district ?? null, points: view?.gather?.points ?? [] };
    const to = leadWay4(led.at);
    let best: { id: string; q: number } | null = null;
    /** 遊び場1つを、届く近さの割合 `q`（1 未満で届く）で候補にする */
    const take = (id: string, q: number) => {
      if (q >= 1 || (best && q >= best.q)) return;
      const p = id.startsWith("g:") ? view?.gather?.points?.find((x) => `g:${x.id}` === id) : null;
      const act = p ? { kind: "gather" as const, point: p.kind } : id.startsWith("g:") ? null : { kind: "spot" as const, id };
      if (act && storyAsks(story, act, here4, (pl) => SPOT4[pl], to)) best = { id, q };
    };
    const q = (x: number, y: number, reach: number) => Math.hypot(pos.x - x, (pos.y - y) * 1.4) / reach;
    /* 撮れる名所が0で、帯・印が布をかぶった名所を指しているあいだは、その名所の立つ点に着けば、その名所の区画が求める遊び場
       （「布を外す」）。そばの住人や、ほかの遊び場のほうを向いていても出す */
    if (led.at.kind === "plot" && Math.hypot(pos.x - led.at.at[0], (pos.y - led.at.at[1]) * 1.4) < VEIL_NEAR) return `plot:${led.at.plot}`;
    /* 描き手が向いている遊び場が求めるものなら、それ（描き手と同じ1つ） */
    if (focus) take(focus, 0);
    for (const sp of [...geo.spots, ...spots]) {
      if (sp.id === GOAL4) continue;
      take(sp.id, q(sp.x, sp.y, sp.id === "kitchen" ? REACH_KITCHEN : SPOT_REACH));
    }
    return (best as { id: string } | null)?.id ?? null;
  })();
  /** コンロの段が替わった回数（決めるボタンの「料理する」「料理を受け取る」が替わる） */
  const desk = useDesk4();
  const action: Action | null = useMemo(() => {
    /* 遊びの場面と選び口のあいだは、決めるボタンも決めるキーも無い */
    if (playing) return null;
    /*
     * 決めるボタンの順は `aim.ts` の `isleOrder`（VU-43 の注。オーナー 2026-12-16 #384・2026-12-20）:
     * その場でしかできない物語の手順（物語の相手と話す・台所で押す。`claimed.here`。相手が物語の先生でも出す）→
     * 物語の手順が求める島の操作（`asked`。向いている遊び場と別の遊び場なら、向いている遊び場を先に）→ 近くの住人の「話す」→
     * 向いている遊び場（物語の手順では消さない）→
     * 物語の層が借りた、どこでもできる手順（思い出・3択・待つ・画面を開く…）
     */
    const claim = claimed ? { label: claimed.label, run: claimed.run, tone: "main" as const } : null;
    return isleOrder<Action>({
      /* 「行き方」で来た所に着いていれば、そこで押すものを先に（住人・物語の相手の「話す」は、小さいボタンで隣に出す。下の `side`） */
      errand: jobHere && aimed?.spot ? spotAction(aimed.spot) : null,
      here: claimed?.here ? claim : null,
      soon: claimed?.soon ? claim : null,
      asked: askedId ? spotAction(askedId) : null,
      /* 布を外す名所（区画）と、向いている隣の予定地（区画）が違うときは、布を外す名所を先に（上の `askedId`） */
      askedIsSpot: !!askedId && (askedId === focus || (askedId.startsWith("plot:") && !!focus?.startsWith("plot:"))),
      /* 乗り場・台所の戸口に立つ人は、遊び場に届いているあいだは譲る（`keepers.ts` の `yields`。下の `side`） */
      folk: folkNear && mode === "near" && !(focus && keeperOf(folkNear.icon)?.yields) ? { label: "話す", run: () => openTalk(folkNear.icon), tone: "main" } : null,
      /* 開いている店だけ（まだ始まっていない美食家の錠は、ふつうの遊び場の順） */
      shop: focus && ownerOf4(focus)?.id === "gourmet" && !spotAction(focus)?.lock ? spotAction(focus) : null,
      spot: focus ? spotAction(focus) : null,
      anywhere: claim,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- spotAction は view・island（遊び場の様子）だけで決まる
  }, [playing, claimed, folkNear, mode, focus, doSpot, openTalk, view, island, askedId, due, jobHere, aimed, desk, shops]);
  /** 島の中の遊びから見て、いま何が前か（重なりは `ui/layer4.ts` の列1つから引く。`world/tier4.ts`） */
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    const f = () => setAwake(!document.hidden);
    f();
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  /** 見わたしているか（遊びの気配を止める。値は下の `zoomBtn`） */
  const [lookOut, setLookOut] = useState(false);
  const front = front4({ ...seen4(kinds), near: mode === "near" && awake && !lookOut, scene: !!world.scene, air: world.air, route: !!route });
  allowScene4(front.mayStart || !!world.scene);
  /* 場面が終わったら、待たせた1行を出す */
  useEffect(() => {
    if (busyPlay || !settled || !lateSay.current) return;
    const l = lateSay.current;
    lateSay.current = null;
    say(l.text, l.img);
  }, [busyPlay, settled, say]);
  /** 出す決めるボタン（物語の層が隠しているあいだは、ボタンも決めるキーも無い） */
  /* 自動で歩いているあいだは、まだ入れない所の札を出さない（目的と違うボタンを、通りがかりに押させない） */
  const shownAction = actionHidden || (action?.lock && route?.auto) ? null : action;
  /* 歩いているあいだに中身が替わったボタンは、替わった直後の押しを読まない（「あまいものを拾う」を押した指で、台所に入った） */
  const actSeen = useRef({ label: "", at: 0 });
  useLayoutEffect(() => {
    const label = shownAction?.label ?? "";
    if (label !== actSeen.current.label) actSeen.current = { label, at: label && actSeen.current.label ? performance.now() : 0 };
  }, [shownAction?.label]);
  /** 押した操作の答えを待っているか（そのボタンだけを押せなくする） */
  const waiting = !!shownAction?.key && flying.has(shownAction.key);
  /* 決めるキー: 画面に出ているボタンと同じものを、同じ条件で押す */
  runAction.current = () => {
    if (!shownAction || sheetRef.current || talkingRef.current || waiting) return;
    if (performance.now() - actSeen.current.at < SWAP_MS) return;
    /* 採集は、体が届いた瞬間に鳴る（`scene.ts`）。押す音を重ねない */
    const g = signedIn ? view?.gather?.points?.find((p) => `g:${p.id}` === shownAction.key) : undefined;
    emit({ id: "press", verb: g?.verb });
    shownAction.run();
  };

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

  /* ------------------------------------------------------------ +N と赤い点 */

  /** コインとジュエルの増減。板が開いている・話しているあいだは貯めて、閉じたあとに出す（`purse4.tsx`） */
  const purse = usePurse4(view);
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
      if (id === "me") return leave("/me");
      up.current.setMenuOpen(false);
      if (id === "route") return openBoard("route");
      if (id === "album") return needIn("album");
      /* まだ開いていない趣味の影絵は、メニューの中で「島民レベル N で始められます」の1行を出す（ここへ来ない。`Menu4.tsx`・VU-17） */
      if (id in HOBBY4_NAME) return needIn(hobbyBoard4(id as Hobby4));
      /* 着せ替えは、ログインしていなくても開く（板がログインの1押しを出す。VU-35）。島のきせかえ小屋からは開かない（VU-37） */
      if (id === "wear") {
        setWearItem(null);
        return openBoard("wear");
      }
      if (id === "level") setLevelAt(levelPage(ledRef.current.at));
      needIn(id);
    },
    [leave, needIn, markTile, openBoard],
  );

  /**
   * 「いまやること」: 島民レベルの画面の1行（`lead4.ts` の `todo`）の所へ行く（島の上なら道を引き、画面でするならその画面を開く。その場で始める・
   * 待つものは、島の帯へ戻る。VU-26）。頼まれていた用事は終える（押したのは物語のほう）
   */
  const doNow = useCallback(() => {
    const { at } = ledRef.current.todo;
    setLevelAt(levelPage(at));
    const go = goOf4(at);
    if (go && "board" in go) return openBoard(go.board);
    closeSheet();
    if (errandRef.current) endErrand();
    if (go) routeTo(go.route);
  }, [closeSheet, openBoard, routeTo, endErrand]);
  /* シートを開いたら、パネルを閉じる（重ねない） */
  useEffect(() => {
    if (sheet) up.current.setMenuOpen(false);
  }, [sheet]);

  /**
   * 焦点を島へ返す（矢印と決めるキーが、すぐ効く）。キーボードでボタンへ来ている人の焦点は動かさない（`:focus-visible`）。マウスや
   * 指で押したボタンに焦点が残ると、決めるキーがそのボタンをもう1回押していた
   */
  const backToIsle = useCallback(() => {
    if (up.current.mode !== "near") return;
    const at = document.activeElement;
    let keyed = false;
    try {
      keyed = !!at && at !== document.body && at.matches(":focus-visible");
    } catch {
      keyed = false;
    }
    if (!keyed) els.keys.focus({ preventScroll: true });
  }, [els.keys]);
  /*
   * **くらしが届かないあいだ、島の上で言う。** 届かないと物語の帯もスタミナも描けず、黙って消えていた（理由は板を開いて初めて出た）。
   * 読み直しは裏で続いていて（上の `retry`）、届けば帯に替わる
   */
  const lacking = signedIn && !view && ready && down;
  const [waitMe, setWaitMe] = useState(false);
  useEffect(() => {
    setWaitMe(false);
    if (!lacking) return;
    const id = window.setTimeout(() => setWaitMe(true), WAIT_ME_MS);
    return () => window.clearTimeout(id);
  }, [lacking]);
  const [asking, setAsking] = useState(false);
  const askMe = useCallback(async () => {
    setAsking(true);
    /* 押した返事が、早すぎて見えないことのないように（すぐ断られても、いちど「つないでいます」と言う） */
    await Promise.all([reload(), new Promise((r) => window.setTimeout(r, 700))]);
    setAsking(false);
  }, [reload]);
  /** くらしの様子（島の上で言うこと。`signs4.ts` の `ISLE_STATE4`） */
  const wait4 = ISLE_STATE4[isleState4({ read: !!view, why, asking, restAt: view?.stamina.restAt })];
  /** くらしが読めていないときの板の中身（ひとりでに読み直しているので、つながればそのまま開く） */
  const waitBody = why && !asking ? (
    <>
      <p className="lv4-msg">{NO_RETRY4.has(why) ? whyLoad4(why) : "電波が弱いようです。つながったら、このまま開きます。"}</p>
      {NO_RETRY4.has(why) ? null : (
        <button type="button" className="u4-btn p4-again" onClick={() => void askMe()}>
          もう一度
        </button>
      )}
    </>
  ) : (
    <p className="lv4-msg" role="status">読み込んでいます…</p>
  );
  /* 島の上に何も重なっていなければ、キーを島へ返す */
  useEffect(() => {
    if (!bare) return;
    const id = requestAnimationFrame(backToIsle);
    return () => cancelAnimationFrame(id);
  }, [bare, backToIsle]);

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
      errand: (goal) => goRouteRef.current(goal),
      hideAction: (on) => setActionHidden(on),
      arrive: (id) => arrive.current(id),
      folkIcons: () => roster.map((f) => f.icon).filter(hasWords),
      look: (icon) => scene.current?.setLook(figureOf(icon ? { kind: "char", id: icon } : { kind: "ayato" })),
    };
    return () => {
      delete w.__game4;
    };
  }, [mock, openBoard, geo, routeTo, roster]);
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const spotsRef = useRef(spots);
  spotsRef.current = spots;
  const petRef = useRef<string | null>(null);
  petRef.current = sceneView.wear?.pet ?? null;
  const freshRef = useRef(dots.fresh);
  freshRef.current = dots.fresh;

  /* ------------------------------------------------------------ 物語の層に渡すもの（`slot4.ts`） */

  const host: StoryHostFace4 = {
    view,
    lead: led,
    ask,
    pos,
    mode,
    /* 遊び場の前は、物語の層にも「遊び場の前」と見せる（長く続く手順・画面を開く手順は、遊び場の前では借りない） */
    focus,
    /* 島の中の遊びの場面のあいだは、その遊びの板が開いているのと同じに見せる（「料理通りへ行く」などの手順は、板を開いたときと
       同じに進む。`story/aim.ts` の `BOARD_GO`） */
    board: sheet?.kind === "board" ? sheet.id : world.scene,
    placeOf,
    near: nearTo,
    open: needIn,
    close: closeSheet,
    send,
    /* 用事のあいだは、物語の層の道を引かない・消さない */
    route: (to, walk) => (errandRef.current ? undefined : routeTo(to, false, walk)),
    walking: !!route?.auto,
    routing: errand ? routing4({ id: "errand" }, true) : routing4(route, !!route?.byMenu),
    errand: jobBand,
    drop: endErrand,
    signIn: () => setSheet({ kind: "signin" }),
    say,
    claim: setClaimed,
    hideAction: setActionHidden,
    /* 物語の会話の板のあいだ、カメラを主人公と相手のまん中へ寄せ、足元を会話の割合にする（住人との立ち話と同じ描き手の
       会話のカメラ。相手の全身を板の上に見せる。VU-40。`Layer4.tsx` の `facePartner`） */
    chat: (npc) => !!npc && openTalk(npc),
    face: (npc) => {
      talkTo.current = npc;
      scene.current?.talk(npc);
    },
  };

  /* ------------------------------------------------------------ 画面 */

  const boost = view ? boostOf(view) : undefined;
  const jewels = boost?.jewels?.n ?? null;
  /** 持ち物を、いちばん上の料理を選んだ形で開く（スタミナが足りない店・塔から。ボタンがその料理の名前を言う） */
  const eatNow = () => {
    openBoard("bag");
    bagTab.current = "eat";
  };
  const holdItem = (item: string) => {
    setWearItem(item);
    openBoard("wear");
  };
  const boardOf = (id: Board4, v: View4): ReactNode => {
    /** 施設の画面へ渡すもの（どの施設にも同じ。前は行き方を3つの施設にしか渡さず、ほかの施設の案内は押しても道を引けなかった） */
    const at = { view: v, busy, send, api: boardApi, notice: pushNotice, onBack: closeSheet, onRoute: goRoute };
    const hb = hobbyOfBoard4(id);
    if (hb) {
      return (
        <Guard name="趣味" reset={v}>
          <HobbyScreen4 view={v} id={hb.id} tab={hb.tab} busy={busy} send={send} api={boardApi} close={closeSheet} open={needIn} onRoute={goRoute} />
        </Guard>
      );
    }
    /* 趣味の画面は上で返した。ここに残るのは施設と島の画面だけ */
    const own = id as OtherBoard4;
    switch (own) {
      case "level":
        return (
          <Guard name="島民レベル" reset={v}>
            <Level4 key={levelAt ?? 0} view={v} at={levelAt} onBack={closeSheet} onNow={doNow} now={led.todo} opened={boardApi.act} choose={(hobby) => boardApi.act({ type: "choose", hobby })} onQuest={openQuest} />
          </Guard>
        );
      case "daily":
        return (
          <Guard name="デイリー依頼" reset={v}>
            <Daily4 view={v} onBack={closeSheet} opened={boardApi.act} onRoute={goRoute} />
          </Guard>
        );
      case "bag":
        return (
          <Guard name="持ち物" reset={v}>
            <Bag4 view={v} jewels={jewels} busy={busy} onClose={closeSheet} send={send} onHold={holdItem} onRoute={goRoute} tab={bagTab.current} />
          </Guard>
        );
      case "album":
        return (
          <Guard name="アルバム" reset={v}>
            <AlbumDoor4 view={v} onClose={closeSheet} />
          </Guard>
        );
      case "route":
        return (
          <Guard name="行き方" reset={v}>
            <Route4 view={v} due={due} onClose={closeSheet} onGo={goRoute} />
          </Guard>
        );
      case "wear":
        return (
          <Guard name="着せ替え" reset={v}>
            <WearScreen4 view={v} item={wearItem} suggest={wearItem ? null : wearFirst} busy={busy} api={boardApi} close={closeSheet} self={charId} selfWait={selfChar.wait} />
          </Guard>
        );
      case "store":
        return (
          <Guard name="売店" reset={v}>
            <Store4 {...at} />
          </Guard>
        );
      case "market":
        return (
          <Guard name="市場" reset={v}>
            <MarketPlace4 {...at} />
          </Guard>
        );
      case "recipe":
        return (
          <Guard name="レシピ屋" reset={v}>
            <RecipeShop4 {...at} />
          </Guard>
        );
      case "cook":
      case "gourmet":
      case "photo":
        /* 板は無い。`openBoard` がその場所への道を出し、島の中（`world/`）で遊ぶ（決定の記録 0135） */
        return null;
      case "travel":
        return (
          <Guard name="乗り場" reset={v}>
            <Station4 {...at} depart={depart.start} />
          </Guard>
        );
      case "edit":
        return (
          <Guard name="ショート編集所" reset={v}>
            <EditRoom4 {...at} />
          </Guard>
        );
      case "pet":
        return (
          <Guard name="ペットの家" reset={v}>
            <PetHouse4 {...at} />
          </Guard>
        );
      default:
        /* 画面を足したら、ここに書くまで型検査で落ちる（開いても空の画面を作らない） */
        return (own satisfies never, null);
    }
  };

  const boardId = sheet?.kind === "board" ? sheet.id : null;
  /** 開いている画面を、いま描けるか（くらしが読めていないあいだは、行き方と着せ替えだけ） */
  const ownNow = !!boardId && (!!view || boardId === "route" || boardId === "wear");
  const sheets = sheet && !ownNow && (
    <div className="play-sheets p4-sheets">
      {sheet.kind === "board" && (
        <Sheet title="あやと島" onClose={closeSheet}>
          {waitBody}
        </Sheet>
      )}
      {sheet.kind === "signin" && (
        <Sheet title={linking ? "あやと島" : sheet.lost ? "ログインが切れました" : "ログインすると遊べます"} onClose={closeSheet}>
          <div className="g-signin">
            <img className="g-bird" src="/tip/bird-deliver.webp" alt="" width={110} height={110} />
            {linking ? (
              <p className="g-lead" role="status">{LINKING4}</p>
            ) : sheet.lost ? (
              /* 途中で切れた人は、まだログインしているように見えてメニューに入口が出ない。その場で入り直せるようにする */
              <MenuSignIn4
                lead={["もう一度ログインすると、", "続きから遊べます。"]}
                onIn={() => {
                  void reload();
                  goThen();
                }}
              />
            ) : (
              <>
                <p className="g-lead"><Phrase parts={[...SIGNIN_PARTS4]} /></p>
                <SignInGo4 />
              </>
            )}
          </div>
        </Sheet>
      )}
      {sheet.kind === "landmark" && <LandmarkSheet id={sheet.id} close={closeSheet} leave={leave} />}
    </div>
  );

  /* 自分で枠を持つ画面は、シートの箱（`.play-sheets`。押す面を覆う）の外に出す */
  const own =
    ownNow && boardId
      ? view
        ? <BoardView4.Provider value={view}>{boardOf(boardId, view)}</BoardView4.Provider>
        : boardId === "wear"
          ? <WearScreen4 view={null} item={null} busy={busy} api={boardApi} close={closeSheet} self={charId} selfWait={selfChar.wait} />
          : <Route4 view={null} onClose={closeSheet} onGo={goRoute} />
      : null;

  /* HUD の置き場を、島の枠へ渡す（枠の「島をながめる」を左上の帯の下へ移す。`isle4.css`） */
  useEffect(() => {
    const frame = els.host.closest<HTMLElement>(".gi-frame");
    if (!frame) return;
    const vars = hudVars4();
    for (const [k, v] of Object.entries(vars)) frame.style.setProperty(k, v);
    frame.setAttribute("data-v4", "1");
    return () => {
      for (const k of Object.keys(vars)) frame.style.removeProperty(k);
      frame.removeAttribute("data-v4");
    };
  }, [els.host]);
  /** 物語の目的地の印（メニューのボタン。島に行き先を持たない手順。VS-3-1） */
  const markTile4 = mode === "near" && !sheet && !actionHidden ? tileOf4(led.at) : null;
  const zoomBtn = useLookAround(scene, mode, tick, els, backToIsle, errand);
  useEffect(() => setLookOut(zoomBtn.zoom === "small"), [zoomBtn.zoom]);
  /* 案内の帯は歩きながら押せる所に出るので、2本目の指でも効かせる */
  const askPress = usePress4(() => void askMe(), undefined);
  const actPress = usePress4(() => runAction.current(), backToIsle);
  const autoPress = usePress4(() => scene.current?.walkRoute(), backToIsle);
  /*
   * **決めるボタンの隣の、もう1つ**（顔か施設の絵と、短い字）。決めるボタンは1つなので、届いているのに出せなかったほうをここに出す:
   * - 遊び場に譲った人の「話す」（乗り場のタカシおじさん・台所のシェフおじ）
   * - 「行き方」で着いた施設を先に出したときの、物語の相手・そばの住人の「話す」
   * - 物語の相手の「話す」を先に出したときの、目の前の施設（台所の前のネクストレベルニキの「話す」だけが出て、台所に入れなかった）
   */
  const side: { key: string; img: string | undefined; word: string; label: string; run: () => void } | null = (() => {
    if (!shownAction) return null;
    const folkTalk = folkNear ? { key: folkNear.icon, img: gameSize(folkNear.icon)?.src, word: "話す", label: `${nameOf(folkNear.icon)}と話す`, run: () => void openTalk(folkNear.icon) } : null;
    const mine = jobHere && !!aimed?.spot && shownAction.label === spotAction(aimed.spot)?.label;
    if (mine && claimed?.here && claimed.who) return { key: claimed.who, img: personOf(claimed.who).art, word: "話す", label: claimed.label, run: claimed.run };
    if (folkTalk && !claimed?.here && (mine || (focus && keeperOf(folkNear!.icon)?.yields))) return folkTalk;
    /* 描き手は、住人が近いと遊び場の向きを渡さない。届く施設を、ここで引く */
    const reach = (s: { id: string; x: number; y: number }) => (pos ? Math.hypot(pos.x - s.x, (pos.y - s.y) * 1.4) / (s.id === "kitchen" ? REACH_KITCHEN : SPOT_REACH) : Infinity);
    const door = claimed?.here && !mine && shownAction.label === claimed.label ? [...geo.spots, ...spots].filter((s) => SPOT_ACT4[s.id] && reach(s) < 1).sort((a, b) => reach(a) - reach(b))[0]?.id : undefined;
    const place = door && Object.keys(SPOT4).find((k) => SPOT4[k] === door);
    const go = door ? spotAction(door) : null;
    if (door && place && go && !go.lock) return { key: door, img: placeArt4(place) ?? undefined, word: dueWord4(door, due) ?? PLACES4[place as keyof typeof PLACES4].name, label: go.label, run: go.run };
    return null;
  })();
  const sidePress = usePress4(() => side?.run(), undefined);


  return (
    <div className="gi-play p4" data-ready={ready ? "1" : undefined} data-sheet={sheet ? "1" : undefined}>
      {toast && ready && (
        <div className={toast.go ? "play-band is-say is-go" : "play-band is-say"} data-under={frontBoard || frontCard ? "1" : undefined} role="status" aria-live="polite">
          {toast.img === "" ? null : <img src={toast.img ?? "/tip/bird-s.webp"} alt="" width={34} height={34} />}
          <p><Ph4 t={toast.text} /></p>
          {toast.go ? (
            <button type="button" className="play-band-go" {...toastPress}>
              {TERMS4.route}
            </button>
          ) : null}
        </div>
      )}
      {waitMe && !toast && bare && wait4.at === "band" && (
        <div className="play-band is-say is-wait" role="status">
          <p>{typeof wait4.line === "string" ? wait4.line : whyLoad4(why ?? "down")}</p>
          {wait4.again ? (
            <button type="button" className="play-band-go" disabled={asking} {...askPress}>
              もう一度
            </button>
          ) : null}
        </div>
      )}

      <PurseBand4 purse={purse} />

      {/* 島の中の遊び（美食家・料理・名所写真家。`world/`）。近景のあいだだけ置く */}
      {ready && mode === "near" && view && (
        <World4 key={tick} scene={scene.current} view={view} call={boardApi.act} send={send} mock={mock} away={front.away} open={needIn} route={playRoute} story={playStory} eat={eatNow} />
      )}

      {shownAction && may.walk && !sheet && zoomBtn.zoom === "big" && (
        <button type="button" className={shownAction.lock ? "play-act is-lock" : `play-act is-${shownAction.tone}`} {...actPress} disabled={waiting} aria-busy={waiting || undefined} data-own-busy="" data-spend4={shownAction.cost ? "" : undefined}>
          {shownAction.lock && <LockMark4 size={18} />}
          <span>
            <Ph4 t={shownAction.label} />
          </span>
          <Cost4 n={shownAction.cost} />
          {waiting && <i className="play-act-wait" aria-hidden="true" />}
          {shownAction.tone === "go" && <Icon name="right" size={18} />}
        </button>
      )}

      {side && mode === "near" && may.walk && !sheet && zoomBtn.zoom === "big" && (
        <button type="button" className="play-side" data-side-talk={side.key} aria-label={side.label} {...sidePress}>
          <img src={side.img} alt="" width={38} height={38} draggable={false} />
          <span>{side.word}</span>
        </button>
      )}

      {/* 自動で歩く（いまの G-128）。歩き始めるだけなので、いつでも読む（`data-quick4`。「行き方」を押した指の近くに出て、すぐ押しても
          歩き出さなかった）。行き方の足あとが出ているあいだ、決めるボタンの上に出る。歩いている途中・見わたしの
          あいだ・板・会話・メニュー・物語が歩くのを止めているあいだは出さない */}
      {route && !route.auto && mode === "near" && may.walk && !sheet && zoomBtn.zoom === "big" && (
        <button type="button" className={shownAction ? "play-auto is-up" : "play-auto"} data-quick4="" aria-label="自動で歩く" {...autoPress}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <ellipse cx="8" cy="15" rx="3.2" ry="4.6" fill="currentColor" transform="rotate(-12 8 15)" />
            <ellipse cx="16" cy="8" rx="3.2" ry="4.6" fill="currentColor" transform="rotate(12 16 8)" />
          </svg>
          <span>自動で歩く</span>
        </button>
      )}

      {talk && <Talk t={talk} onNext={nextTalk} onClose={() => closeTalk(true)} />}

      {/* 見わたす ↔ もどる（G-131・G-144。望遠鏡。右上のメニューの下。8d156adf で外したのを戻した。オーナー 2026-12-16 #384・記録 #386） */}
      {zoomBtn.node}

      <Hud4
        ref={menuBtn}
        view={view}
        hidden={!may.hud}
        near={mode === "near"}
        dot={dots.any}
        menuOpen={props.menuOpen}
        aim={markTile4 ? "menu" : null}
        here={signedOut}
        onButton={() => props.setMenuOpen(!props.menuOpen)}
        onStamina={() => {
          props.setMenuOpen(false);
          bagTab.current = "dish";
          needIn("bag");
        }}
      />

      <Menu4
        watch={menuBtn.current}
        open={props.menuOpen}
        setOpen={props.setMenuOpen}
        view={view}
        jewels={jewels}
        name={signedIn ? (auth.user?.name ?? null) : null}
        look={look}
        fresh={dots.fresh}
        onTile={onTile}
        aim={markTile4}
        extra={tagline}
        signedOut={signedOut}
      />

      {StoryLayer4 ? (
        <Quiet reset={view}>
          <StoryLayer4 {...host} />
        </Quiet>
      ) : null}

      {own}
      {sheets && createPortal(sheets, document.body)}
      {notices.node}
      {depart.node}
      <Sending4 />
      <Lines4 />
    </div>
  );
}

/**
 * 見わたす ↔ もどる（いまの版の層と同じボタン。G-131・G-144。見わたしているあいだ、ジョイスティックはカメラだけを動かす）。
 * 8d156adf（2026-12-15）で「鳥見の名残に見える」として外したが、仕様の決まりの無い外しだった。オーナー 2026-12-16 #384
 * 「望遠鏡機能がなくなった。戻して欲しい。ぜんたいがみえない」で戻した。絵は双眼鏡でなく望遠鏡（`TelescopeArt`）
 */
function useLookAround(scene: { current: Scene | null }, mode: PlayProps["mode"], tick: number, els: PlayProps["els"], after: () => void, going: unknown) {
  const [zoom, setZoom] = useState<"big" | "small">("big");
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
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
  /* 見わたしたまま「行き方」を頼んだら、歩く画面に戻す（引いたままだと「自動で歩く」が出ない） */
  useEffect(() => {
    if (!going || zoomRef.current === "big") return;
    setZoom("big");
    scene.current?.setZoom("big");
  }, [going, scene]);
  /* 見わたしているあいだに描き手が作り直されたら、同じ引きに戻す（ボタンは「もどる」のまま、画面だけ寄りに戻っていた） */
  useEffect(() => {
    if (zoomRef.current === "small") scene.current?.setZoom("small", { instant: true });
  }, [tick, scene]);
  useEffect(() => {
    els.stickBase.toggleAttribute("data-look", zoom === "small");
  }, [zoom, els]);
  const press = usePress4(flip, after);
  const node = (
    <button type="button" className="gi-zoom" data-zoom={zoom} {...press} aria-label={zoom === "big" ? UI.peek : UI.peekBack}>
      <TelescopeArt back={zoom === "small"} />
      <span className="gi-zoom-cap" aria-hidden="true">
        {zoom === "big" ? UI.peekCap : UI.peekBackCap}
      </span>
    </button>
  );
  return { zoom, node };
}

/** 見わたすの絵（メニューのアイコンと同じ画風の望遠鏡。`site/public/game/ui/menu4/look.webp`） */
const LOOK_ART4 = "/game/ui/menu4/look.webp";

/**
 * 見わたすのボタンの絵: 紙の丸の地（`isle4.css` の `.z4-art`）に、望遠鏡の絵。見わたしているあいだ（`back`）は、丸の地を
 * 空の青にして、もどるボタンだと分かるようにする（いまの版と同じ）。双眼鏡にしない（鳥見の名残に見えた。#384）
 */
function TelescopeArt({ back }: { back: boolean }) {
  return (
    <span className="gi-zoom-art z4-art" data-art="telescope" data-back={back ? "" : undefined} aria-hidden="true">
      <img src={LOOK_ART4} alt="" width={42} height={42} draggable={false} />
    </span>
  );
}
