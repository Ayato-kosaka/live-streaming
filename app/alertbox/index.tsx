// AlertBox コンポーネント
// - 視聴者情報(GAS)の取得と名前正規化
// - WebSocket からの通知受信とキュー処理
// - 通知の表示/非表示アニメーション、画像プリフェッチ
// - 寄付金額に応じた表示時間の調整、TTS 読み上げ
// - 視聴者設定に応じた絵文字エフェクト表示

import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import {
  View,
  Text,
  Image,
  TextStyle,
  Platform,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { settings } from "./config";
import { styles } from "./styles";
import { EmojiEffects } from "./components";
import {
  NotificationData,
  AlertViewer,
  GoalState,
} from "./types";
import { PiggyGauge } from "./components/PiggyGauge";
import { DeadMark } from "./components/DeadMark";
import { copyAlertLogs, sendLog as sendLogRaw } from "@/lib/log";
import { useSeason } from "./season/useSeason";
import { useSettledBoxSize } from "./season/useBoxSize";
import { SeasonEffects } from "./season/SeasonEffects";
import { stageFor, plateTiming, revealedStage, withoutVideo, PLAIN_HEADROOM, PLAIN_CHAR_BOTTOM, type AlertStage } from "./season/show/stage";
import { TierShow } from "./season/show/TierShow";
import { VideoShow } from "./season/show/VideoShow";
import { newVideo, onShowable, VIDEO_ATTRS } from "./videoGuard";
import { useTierVideo, type FxPrep } from "./season/show/useTierVideo";
import { RichText } from "./season/plate/RichText";
import type { PlateStyle } from "./themes";
import { CharBox } from "./season/plate/CharBox";
import { CharFit } from "./components/CharFit";
import { amountUnit, splitPlateText } from "./season/plate/plateText";
import {
  describeNickname,
  matchViewerByNickname,
  toViewers,
} from "./matching.utils";
import { heldOf, wearOf } from "@/site/lib/held";
import { changedIconUrl, createCharRefetch, shownCharUrl } from "./charRefetch";
import { speak } from "./tts.utils";
import { getMainTextStyle, getSubMessageStyle } from "./styles.utils";
import { DoneruConnector, IslandTipConnector, YouTubeConnector } from "./connectors";
import { toIslandNotification } from "./connectors/IslandTipConnector";
import { toReplayNotification } from "./connectors/replay";
/* 出どころの読み方（既定は どねる・YouTube・島 の3つ。`connectors/sources.ts`） */
import { parseSourceParam } from "./connectors/sources";
import {
  getAlertboxWss,
  getAlertboxCharacters,
  getAlertboxFund,
  getAlertboxReplay,
  goalAfterRefresh,
  postAlertboxSuperchat,
} from "./api.utils";
/* 島の応援の配信エフェクト（決定の記録 0036・0038）。島の応援の通知にだけ重ねる */
import { TipFx } from "./tipfx/TipFx";

// 受け付け可能な通知タイプのリスト（ガードに利用）
const NOTIFICATION_TYPES = [
  "donation",
  "superchat",
  "youtubeSubscriber",
  "membership",
] as const satisfies readonly NotificationData["type"][];

// SuperChat 金額を currentAmount に加算する際の換算レート
// 仕様: JPY 金額の 1/2 を目標金額に加算
const SUPERCHAT_CONVERSION_RATE = 0.5;

/* 名簿を取り直す間隔（10分）。
   OBS のブラウザソースは配信のあいだ開きっぱなしなので、これが無いと
   **名簿を直してもブラウザソースを開き直すまで効かない。** 配信中の
   あやとに「開き直して」と言わせないための下限がここ。
   配信4時間でも24回しか叩かないので、口の負担にはならない。 */
const CHARACTERS_REFRESH_MS = 10 * 60 * 1000;

/* その人の絵が読めなかったとき（着替えで URL が変わった。決定の記録 0040 の決定8）、名簿を読み直す答えを
   アラートを出す前に待つ上限。過ぎたら既定の絵で出す（読み直しは裏で続き、次の投げ銭から効く）。
   動画が動き出すのを待つ上限（`VIDEO_START_TIMEOUT_MS`）と同じ長さ。60秒の守りと2本目を出さない守りは `charRefetch.ts` */
const CHAR_RECOVER_WAIT_MS = 3000;

/* 「もう一度出して」を聞きにいく間隔（2026-09-25。あやとの要件）。
   あやとが机で押してから配信に出るまでの遅れが、だいたいこの半分（いちばん遅くてこの長さ）になる。
   2026-09-25 は 3 秒（配信4時間で 4,800回）にしていた。**面が待機中に叩く口の8割がこれ**だった
   （#1175 の alert-perf。待機中 1,202回/時。ほかは名簿 6・ログ 6。YouTube の 1,440回/時は API の
   pollingIntervalMillis どおりで、こちらでは決めない）。面はスマホの PRISM で配信の上りと同居しているので、
   12 秒（300回/時）に下げた。押してから出るまで、ならして 6 秒・いちばん遅くて 12 秒（と、口の往復）。
   二度押しは口が1分のあいだ印を進めないので、待ちきれずに押し直しても二度は出ない（`functions/src/fundDesk.ts`） */
const REPLAY_POLL_MS = 12000;
/** 貯金箱の目標が替わっていないかを見る間隔。替わった月の頭に、開いたままの画面を1分ほどで追いつかせる */
const GOAL_REFRESH_MS = 60 * 1000;

/* アラートの面を出し入れするフェード（ms）。WAAPI で面の要素の opacity だけを動かす（`fadeAlert`）。

   前は react-native-web 0.19 の `Animated.View` と、面に1つの `Animated.Value` だった。0.19 の `AnimatedProps` は
   作られたとき（constructor）と描かれたとき（useAnimatedProps の layout effect）の**2回**値に繋がり、外れるのは
   1回だけなので、**描くたびに、その回の props ごと値に残った。** props はその回の子（段の動画の段取り
   `stage.video.kit` ＝ `<video>` 最大6本と、それぞれの再生器の影の DOM 約170節）まで握る。値は面と同じだけ
   生きるので、4時間・投げ銭20件で DOM の節 3,801 → 16,251、生きている video 21 → 93 本になっていた
   （#1175 の alert-perf の表。ヒープの写しで、値の `_children` に 投げ銭1件あたり2つずつ残っていた）。
   WAAPI なら値も子も持たない。JS が1コマごとに opacity を書くことも無くなる（アラートの頭のコマを取り合わない） */
const FADE_MS = 500;

/** 面の要素の opacity を `from` → `to` へ。試験の画面（react-test-renderer）の ref は DOM ではないので何もしない */
function fadeAlert(el: unknown, from: number, to: number, hold: boolean): Animation | null {
  const a = el as { animate?: HTMLElement["animate"] } | null;
  if (typeof a?.animate !== "function") return null;
  try {
    return a.animate([{ opacity: from }, { opacity: to }], {
      duration: FADE_MS,
      easing: "ease-in-out",
      // 消すほうだけ、外すまで 0 を握る（出すほうは終わったら素の 1 に戻す。fill を残すと値を握り続ける）
      ...(hold ? { fill: "forwards" as const } : {}),
    });
  } catch {
    return null;
  }
}

/* 動画が**動き出すのを待つ上限**。ここを過ぎたら絵のままにする。
   - 投げ銭のアラートは 30 秒出ている（`config.ts` の `alertDuration`）ので、
     3秒待っても残り 27 秒は絵が出る。
   - 温め（`preloadVideo`）が諦めるのと同じ長さにしてある。温めが3秒で
     届かないものは、本物の `<video>` でも3秒では届かない。
   **待っているあいだ、画面はその人の絵。** 何も出ない時間は作らない。 */
const VIDEO_START_TIMEOUT_MS = 3000;

/* 試し表示（`?preview=`）のあいだは、ログを口へ1行も送らない。
   ログの口は本番の台帳と同じ所へ行くので、見た目を撮るたびに
   「投げ銭が来た」が残ると、あとで本物と見分けられない。
   ここで止めれば、下の呼び出しを1つずつ書き換えずに済む。
   **字だけは本物と同じ形で console に出す**（道具が演出の判断 `fxPlan` を読む。送り先が違うだけで、組み立ては同じ） */
let quiet = false;
const sendLog: typeof sendLogRaw = (...args) => {
  if (!quiet) return sendLogRaw(...args);
  try {
    const [screen, sid, event, data] = args;
    console.log(JSON.stringify({ timestamp: new Date().toISOString(), sessionId: sid?.current, screen, event, preview: true, data: data ?? {} }));
  } catch {
    // 出せなくても止めない
  }
  return Promise.resolve();
};

/** 端末が言う回線の様子（Android の WebView は Network Information API を持つ）。ログに添える。読めなければ null */
function netInfo(): Record<string, unknown> | null {
  try {
    const c = (typeof navigator !== "undefined" ? (navigator as unknown as { connection?: Record<string, unknown> }).connection : undefined) ?? null;
    const online = typeof navigator !== "undefined" ? navigator.onLine : null;
    if (!c) return { online };
    return { online, type: c.effectiveType ?? null, down: c.downlink ?? null, rtt: c.rtt ?? null, save: c.saveData ?? null };
  } catch {
    return null;
  }
}

/** `?preview=` の読み方。`1` は偽の投げ銭を1件、`bank` は貯金箱だけ */
/**
 * 季節の外の字（飾り無し）。色は設定（config.ts）の色、大きさと縁取りは季節の段と同じ読みやすさ
 * （前は 20px 固定で、明るい地・キャラ絵の柄の上で読めなかった）
 */
function plainPlate(type: NotificationData["type"]): PlateStyle {
  const s = settings[type] as { fontColor?: string; fontHighlightColor?: string };
  const hi = s.fontHighlightColor ?? "#37a9fd";
  return {
    frame: "round",
    edge: hi,
    ink: "#06101C",
    stroke: 0.2,
    glow: 0,
    nameColor: hi,
    textColor: s.fontColor ?? "#FFFFFF",
    amountColor: hi,
  };
}

/**
 * 投げ銭が来てから、その段の絵の展開と段の動画の用意を待つ上限（ms）。**試し表示も本物の通知も同じ値。**
 * 過ぎたら台本・動画に乗せない（小物の演出・動画なしで出す。理由はログの `fxPlan` に残る）。アラートの頭がこのぶん遅れる。
 *
 * 2026-11-08 までは本物の通知が 1.5 秒、試し表示だけ 8 秒だった。CI の道具はどれも試し表示で開くので、
 * 配信で通る 1.5 秒の道は一度も測っていなかった。その日の配信（PRISM・山の上のモバイル回線）では、
 * 動画の用意が 1.5 秒に間に合わず、7段とも黙って動画なしで出た（`docs/island-misses.md`）。
 * **試し表示でしか通らない待ち方を作らない。** 試し表示と本物で違うのは、投げ銭がどこから来るかだけ。
 *
 * ふつうは数百 ms で済む: 絵の展開は1段ぶん（数枚）、動画は手元（Blob。`season/show/fxHold.ts`）から読む。
 * 8 秒まで効くのは、手元に持ち終える前の段に投げ銭が来たとき（開き直した直後・遅い回線）で、その場で取り寄せる。
 * 待たずに字とキャラ絵を先に出して動画を途中から重ねる形にしないのは、登場（主役が出る瞬間）を飛ばして
 * 滞在から出すことになり、キャラ絵の箱も動画の段の高さ（〜999円は箱の底 0.72）といつもの高さ（0.98）のあいだで跳ぶから
 */
const HEAD_WAIT_MS = 8000;

function previewMode(raw: string | string[] | undefined): "alert" | "bank" | null {
  const v = String((Array.isArray(raw) ? raw[0] : raw) ?? "").trim().toLowerCase();
  if (v === "1" || v === "true" || v === "alert") return "alert";
  if (v === "bank") return "bank";
  return null;
}

/**
 * 試し表示の投げ銭1件。`from` で出どころを選ぶ（額の後ろの字の分かれを撮るため。決定の記録 0033）:
 * `island` は島の投げ銭（つなぎ口と同じ `toIslandNotification` で組む）、`youtube` はスパチャ（JPY のときの形。
 * `YouTubeConnector.ts`）、ほかは Doneru の投げ銭。どれも `test: true`（台帳へ書き戻させない）
 */
function previewTip(from: string, amount: number, nickname: string, message: string, effect: string): NotificationData {
  if (from === "island")
    return { ...toIslandNotification({ seq: 1, who: nickname, yen: amount, text: message, at: 0, effect }), test: true };
  if (from === "youtube")
    return { id: `preview-${amount}`, type: "superchat", amount, currency: "円", jpy: amount, message, nickname, test: true };
  return { id: `preview-${amount}`, type: "donation", amount, assetID: null, message, messageType: 1, nickname, test: true };
}

/** URL の数。読めなければ既定値 */
function numParam(raw: string | string[] | undefined, fallback: number): number {
  const v = Number(Array.isArray(raw) ? raw[0] : raw);
  return raw != null && raw !== "" && Number.isFinite(v) ? v : fallback;
}

export default function AlertBox() {
  // Parse URL parameters for source selection
  /* `k` は OBS の URL に載せる 32 桁の合言葉（#180）。
     **鍵ではない。** これを見せた相手にサーバーが鍵を使ってくれる、
     という引換券。漏れたら /me から作り直せる（Doneru の鍵は作り直せない）。 */
  const params = useLocalSearchParams<{
    source?: string;
    k?: string;
    still?: string;
    /** 季節テーマを固定する（`halloween` / `none`）。無ければ日付で決まる */
    theme?: string;
    /** 試し表示。外の口・ログ・WebSocket には繋がない */
    preview?: string;
    /** 試し表示の貯金箱の溜まり具合（%）と、偽の投げ銭の額 */
    fill?: string;
    amount?: string;
    /** 試し表示で、貯金箱を 0 から `fill` まで何秒かけて溜めるか（溜まる様子を録るため） */
    rise?: string;
    /**
     * 試し表示の貯金箱の目標額（円）と、旅の名前。無ければ 50,000円・「おためし表示」。
     * オーナーに見せる録画を、その月の本物の目標（1月は「インドを旅したい！ / 目標 80,000円」）で撮るため（運営 2026-12-22）
     */
    goal?: string;
    label?: string;
    /**
     * 試し表示（`preview=bank`）で、貯金箱の溜まり具合（%）をこの順に `stepSec` 秒おきに進める（`0,25,50,75,100,120`）。
     * 進めるたびに貯金箱を `gapSec` 秒だけ消して出し直す＝**アラートが明けて貯金箱が出直す**のと同じ道を通る
     * （12月の貯金箱が、アラート明けに金貨を入れてから前の額→今の額へ上げるのを、アラートを待たずに続けて録るため）
     */
    steps?: string;
    stepSec?: string;
    gapSec?: string;
    /** 試し表示の名前とメッセージ（長い名前・3行のメッセージで並べ方を確かめるため） */
    name?: string;
    msg?: string;
    /** 試し表示で、その名前の人が動画（URL）・絵文字を持っていることにする */
    video?: string;
    emoji?: string;
    /** 試し表示で、その名前の人がこの絵（URL）を持っていることにする（キャラの絵の上の重なりを撮るため） */
    char?: string;
    /**
     * 試し表示で、その人が料理を持っていることにする（`料理,x,y,s`。例 `biryani,0.72,0.58,0.32`。決定の記録 0057）。
     * 幅の外・絵の無い料理は、本番と同じく `heldOf` が落とす
     */
    held?: string;
    /**
     * 試し表示で、その人が Ver.4 の品を手に持っていることにする（`種類:値,x,y,s`。VU-36）。種類は `dish`（料理の id）・
     * `rare`（珍品の絵の鍵）・`media`（写真の道）。例 `rare:rare-gear,0.72,0.58,0.32`。幅の外・絵の無い品は、本番と同じく
     * `wearOf` が落とす。`item` か `pet` を渡すと、その人は Ver.4 が写した人になる（`held` は描かない）
     */
    item?: string;
    /** 試し表示で、その人が連れて歩く子（`content/game.ts` の `PETS` の id。例 `pipo-castle`） */
    pet?: string;
    /** 試し表示の投げ銭の出どころ（`island`・`youtube`。無ければ Doneru）。額の後ろの字の分かれを撮るため（`previewTip`） */
    from?: string;
    /** 試し表示の島の応援で、応援した人が選んだことにする配信エフェクトの id（`site/content/tip.ts`）。島の応援のときだけ運ぶ */
    effect?: string;
    /** 試し表示で、面を開いてから偽の投げ銭を出すまでの秒（段の絵を落とし終えたあとを測るため） */
    at?: string;
  }>();

  const preview = previewMode(params.preview);
  quiet = preview !== null;

  /* 今日の季節テーマと、その絵。貯金箱とアラートの後ろの小物の両方に渡す。
     テーマが無い日は何も足さない（いつもの豚のまま）。 */
  const season = useSeason(params.theme);
  /* 通知を出す関数は、キューが変わったときにしか作り直されない。季節はその外で
     変わる（絵を読み終わる）ので、出す瞬間の季節を ref で読む */
  const seasonRef = useRef(season);
  seasonRef.current = season;

  /* 出している通知の「段と出し方」（台本・札・その人の絵を出す秒）。
     通知1件のあいだは決めたままにする（途中で絵が読み終わっても組み直さない） */
  const [stage, setStage] = useState<AlertStage | null>(null);
  /* 出している段（動画が止まったときのログに、どの段だったかを添える） */
  const stageNow = useRef<AlertStage | null>(null);
  stageNow.current = stage;
  /* 面の大きさ（季節の演出・札・その人の絵の箱に渡す）。変わったときだけ描き直す。
     useWindowDimensions だと、PRISM が絶えず送ってくる resize のたびにアラート全体
     （豚も）が描き直された（`season/useBoxSize.ts`）。
     箱を手で広げているあいだは並べ直さず、アラートの面（alertRef）を transform で拡げる。
     止まってから並べ直す（並べ直すたびに字を描き直すと重い。#1079） */
  const alertRef = useRef<HTMLElement | null>(null);
  const { width: winW, height: winH } = useSettledBoxSize(alertRef);
  /* その人のキャラ絵は面いっぱいに（中身の外接矩形で contain・真ん中）。字（名前・額・メッセージ）は
     キャラ絵の上下中央に重ねる（オーナーの元の仕様。2026-10-24 に戻した）。
     台本のある段は、主役が滞在中にいる帯（面の上の端）を空けて、その下にキャラ絵を置く。主役が
     キャラ絵の顔の前を通らないように（主役の居場所は字のブロックとキャラ絵の顔を避けた上の端・角） */
  const charTop = Math.round(winH * (stage?.headroom ?? PLAIN_HEADROOM));
  /* 下に空ける高さ（px）。動画の段が箱の下の端を上げていれば（〜999円。下の隅の猫の家族を隠さない）そこまで。
     字はキャラ絵の真ん中なので、一緒に動く。いつもの段は前と同じ式（1 − 0.98 は浮動小数で 0.02 と揃わない） */
  const bottomAt = stage?.charBottom ?? PLAIN_CHAR_BOTTOM;
  const charBottom = Math.round(winH * (bottomAt === PLAIN_CHAR_BOTTOM ? 0.02 : 1 - bottomAt));
  const charAreaH = Math.max(0, winH - charTop - charBottom);
  /** 字のブロックの真ん中の高さ。キャラ絵は四角の真ん中に置くので、中身の真ん中もここ */
  const textCenterY = charTop + charAreaH / 2;

  /* 名前ごとに1つ。**1人が名前を何個も持つ**（チャンネル名 + 他の呼び名）
     ので、当てる相手はここで開いて並べ直したもの。 */
  const [normViewers, setNormViewers] = useState<AlertViewer[]>([]);

  /* 同じ名簿を ref にも持つ。**通知を受け取る関数は初期化のときに1度しか
     作られない**ので、そこから state をそのまま読むと、取り直したあとも
     最初の空の名簿を見続ける。当てるのは画面側（`matchedViewer`）の仕事で、
     こちらは「当たったかどうか」をログに残すためだけに読む。 */
  const normViewersRef = useRef<AlertViewer[]>([]);

  /* 名簿の読み直しを1本に束ねる（起動時・10分ごと・絵が読めなかったとき）。絵が読めなかったときだけ
     60秒の守りを通る（`charRefetch.ts`）。中身（`fetchCharacters`）は合言葉を見る effect の中で決まる */
  const loadRosterRef = useRef<(() => Promise<boolean>) | null>(null);
  const charRefetch = useMemo(
    () => createCharRefetch(() => loadRosterRef.current?.() ?? Promise.resolve(false)),
    []
  );

  /* このアラートのあいだに読めなかった絵の URL → 出し直す URL（決まるまでは null＝何も出さない）。
     アラートごとに空にする（一度こけた URL を、次のアラートで二度と試さない、にはしない）。
     ref は同じ URL の知らせを二度受けないため（本絵の測りと `<Image>` の両方が気づく） */
  const [charFix, setCharFix] = useState<ReadonlyMap<string, string | null>>(() => new Map());
  const charFixRef = useRef<Map<string, string | null>>(new Map());
  const putCharFix = useCallback((from: string | null, to: string | null) => {
    const m = from === null ? new Map<string, string | null>() : new Map(charFixRef.current).set(from, to);
    charFixRef.current = m;
    setCharFix(m);
  }, []);

  // Goals 情報（起動時に取得し currentAmount を算出して保持）
  const [goal, setGoal] = useState<GoalState | null>(null);
  /** 試し表示の `steps` で、アラートのあいだ貯金箱が消えるのを真似ているか */
  const [bankGap, setBankGap] = useState(false);

  // 現在表示中の通知（なければ null）
  const [notification, setNotification] = useState<NotificationData | null>(
    null
  );
  /* いま出ている通知。絵の読み直しの答えが返ったとき、まだ同じアラートかを見る */
  const notificationRef = useRef<NotificationData | null>(null);
  notificationRef.current = notification;

  // 現在表示中メディア（画像/動画）
  const [displaySource, setDisplaySource] = useState<{
    type: "image" | "video";
    url: string | null;
  }>({
    type: "image",
    url: null,
  });

  /* 動画が**実際に動き出したか。** 動き出すまで `<video>` は見せない。
     置かないのではなく、置いたまま透明にしておく（`display:none` にすると
     自動再生そのものが始まらないブラウザがある）。
     見えているあいだは、その人の絵が上に乗っている。 */
  const [videoStarted, setVideoStarted] = useState(false);

  /* 最初のコマ待ちをやめる関数（`onPlaying` で始める。#1133） */
  const frameWaitRef = useRef<(() => void) | null>(null);
  useEffect(() => () => frameWaitRef.current?.(), []);

  /* 出すものを差し替える。**必ずここを通す。**
     `setDisplaySource` を直に呼ぶと、前の動画の「もう動き出している」が
     残ったまま次の動画が透明でなくなって、また ▶ の板が出る。 */
  const showSource = useCallback(
    (next: { type: "image" | "video"; url: string | null }) => {
      // 前の動画の「最初のコマ待ち」が、次の動画を見せてしまわないように
      frameWaitRef.current?.();
      frameWaitRef.current = null;
      setVideoStarted(false);
      setDisplaySource(next);
    },
    []
  );

  // 未処理の通知キュー（受信順に積まれて処理される）
  const [notificationQueue, setNotificationQueue] = useState<
    NotificationData[]
  >([]);
  /* キューの先頭を処理しているあいだ立てる（取り出してから、明けて slice するまで）。
     `notification` は用意（絵の温め・段の動画を最大 HEAD_WAIT_MS 待つ）が済むまで null のままなので、
     それだけを見ていると、用意のあいだに次が届いたとき effect がもう一度走り、**同じ先頭をもう一度出していた**
     （2026-12-09 の配信。2回目は段の動画を取れずに1回目の段を上書きして動画が消え、終わりのタイマーも2本立つので
     3件目が並んでいれば一度も出ずに消える）。
     **下ろし漏れは「配信のあいだアラートが二度と出ない」になる。** 下ろすのは `processNotificationQueue` の
     `finishHead` 1か所だけにして、途中で投げてもそこを通す */
  const headBusyRef = useRef(false);

  // メインメッセージのスタイル（通知タイプに応じて切り替え）
  const mainTextStyle: TextStyle = useMemo(
    () => getMainTextStyle(notification ?? undefined),
    [notification]
  );

  // サブメッセージ（本文）のスタイル（寄付系のみ表示）
  const messageStyle: TextStyle = useMemo(
    () => getSubMessageStyle(notification ?? undefined),
    [notification]
  );

  /* 面が出たらフェードイン（通知1件につき1回）。面の要素の ref は子のほうが先に付くので、ここでは付いている。
     描く前に始めるので、最初のコマから 0 で出る */
  useLayoutEffect(() => {
    if (!notification) return;
    const a = fadeAlert(alertRef.current, 0, 1, false);
    return () => a?.cancel();
  }, [notification]);

  // セッション識別子（ログ相関用）
  const sessionId = useRef(new Date().getTime());

  const videoRef = useRef<HTMLVideoElement | null>(null);

  /* **ここが死んだ、という印だけを持つ。**
     入るのは理由の符丁（"init" / "no-k" / "wss"）で、画面には出さない。
     出すのは隅の小さな点1つ（`DeadMark`）。なぜ字をやめたかは
     `components/DeadMark.tsx` に書いてある。
     **理由はログにだけ残す**（`sendLog`）。 */
  const [dead, setDead] = useState<"init" | "no-k" | "wss" | null>(null);

  const enabledSources = useMemo(
    () => parseSourceParam(params.source),
    [params.source]
  );

  /** OBS の URL の `?k=`。無ければ空。 */
  const alertboxId = String(params.k ?? "");

  /* OBS の URL の `?still=1`。**動画を1回も出さない。**
     iPhone の WebView は動画を別のレイヤに描くので、**画面キャプチャに
     動画が写らない**（黒く抜ける）。iPhone から配信する日は、動画を
     持っている人も絵にする。
     既定は今までどおり（付けなければ動画が出る）。 */
  const stillOnly = useMemo(() => {
    const raw = Array.isArray(params.still) ? params.still[0] : params.still;
    const v = String(raw ?? "").trim().toLowerCase();
    return v === "1" || v === "true";
  }, [params.still]);

  /* 段の演出の動画（11月から。#1095）。旗（`?fx=full` / `?fx=light`）か、配信に出すと決めた日だけ、
     段を動画の段に差し替える。`still=1` の日は動画を出さず、1バイトも落とさない */
  const tierVideo = useTierVideo(season.theme, {
    still: stillOnly,
    bankReady: season.rigsSettled,
    log: (event, data) => sendLog("AlertBox", sessionId, event, data),
  });
  const tierVideoRef = useRef(tierVideo);
  tierVideoRef.current = tierVideo;
  /* 動画の段は、動画が revealAt に来た知らせ（`VideoShow` の onReveal）で、その通知のキャラ絵と札を組む。
     壁の時計で出していたころは、動画が遅れた日に主役が出きる前に札が出て、主役の上に「0円」が乗った（#1117）。
     動画が止まれば runFxShow が 3 秒で層を消し、全部消えたら withoutVideo がすぐ出す。それでも知らせが来ないまま
     revealAt を 10 秒過ぎたら出す（下の setTimeout。名前が最後まで出ない、を作らない） */
  const [revealedFor, setRevealedFor] = useState<NotificationData | null>(null);
  /* 動画が動かなかった（3 秒動かない・止められた）。その段は動画なしの見せ方に落とす（アラートは出したまま） */
  const onVideoFail = useCallback((sec: number, why: string) => {
    sendLog("AlertBox", sessionId, "fxVideoFailed", { sec, why, tier: stageNow.current?.video?.key ?? null });
    setStage((st) => (st ? withoutVideo(st, sec) : st));
  }, []);

  useEffect(() => {
    /* 試し表示。**外へは1本も繋がない**（名簿・額の口、どねる・YouTube、
       もう一度出しての聞き取り、ログ）。貯金箱は `fill`（%）で、
       投げ銭は `amount`（円）で、配信に出さずに見た目だけを撮れる。 */
    if (preview) {
      const target = Math.max(1, Math.round(numParam(params.goal, 50000)));
      const goalLabel = typeof params.label === "string" && params.label ? params.label.slice(0, 40) : "おためし表示";
      // 100 を超えた「あふれ」も撮れるように、150% まで受ける
      const fill = Math.max(0, Math.min(150, numParam(params.fill, 60)));
      const goalAt = (ratio: number) => ({
        currentAmount: Math.round((target * fill * ratio) / 100),
        targetAmount: target,
        label: goalLabel,
      });
      /* `rise` 秒かけて額を上げていく。本番の溜まり方（2.2秒で今の額まで）は
         一瞬で終わって録画では見えないので、試し表示のときだけ額のほうを動かす */
      const rise = Math.max(0, numParam(params.rise, 0));
      const steps = String(params.steps ?? "")
        .split(",")
        .map((v) => Number(v))
        .filter((v) => Number.isFinite(v) && v >= 0 && v <= 150);
      if (steps.length > 1 && preview === "bank") {
        const atPct = (pct: number) => ({ currentAmount: Math.round((target * pct) / 100), targetAmount: target, label: goalLabel });
        const every = Math.max(2, numParam(params.stepSec, 8)) * 1000;
        const gap = Math.max(0.2, numParam(params.gapSec, 0.9)) * 1000;
        setGoal(atPct(steps[0]));
        const timers: ReturnType<typeof setTimeout>[] = [];
        steps.slice(1).forEach((pct, i) => {
          const t = (i + 1) * every;
          // 本番と同じ順: 額を足す → アラート（貯金箱は消える）→ 明けて出直す
          timers.push(setTimeout(() => setBankGap(true), t - gap));
          timers.push(setTimeout(() => setGoal(atPct(pct)), t - gap + 50));
          timers.push(setTimeout(() => setBankGap(false), t));
        });
        return () => timers.forEach(clearTimeout);
      }
      if (rise > 0 && preview === "bank") {
        const started = Date.now();
        setGoal(goalAt(0));
        const tick = setInterval(() => {
          const r = Math.min(1, (Date.now() - started) / (rise * 1000));
          setGoal(goalAt(r));
          if (r >= 1) clearInterval(tick);
        }, 100);
        return () => clearInterval(tick);
      }
      setGoal(goalAt(1));
      if (preview !== "alert") return;
      const amount = Math.max(0, Math.round(numParam(params.amount, 500)));
      const nickname = typeof params.name === "string" && params.name ? params.name : "おためし";
      /* `video`（動画の URL）・`emoji`・`char`（絵の URL）を渡すと、その名前の人が名簿に1人だけいることにする。
         動画の人・絵文字の花火と雨の人・料理を持った人（`held`）の並び方を、外へ繋がずに撮るため */
      const pv = (v: unknown) => (typeof v === "string" && v ? v : null);
      if (pv(params.video) || pv(params.emoji) || pv(params.char)) {
        const char = pv(params.char);
        const [dish, x, y, s] = (pv(params.held) ?? "").split(",");
        /* Ver.4 の品（`種類:値,x,y,s`）と子。どちらかを渡すと、Ver.4 が写した人として名簿に載る */
        const [what, ix, iy, is] = (pv(params.item) ?? "").split(",");
        const cut = what ? what.indexOf(":") : -1;
        const kind = cut > 0 ? what.slice(0, cut) : "";
        const val = cut > 0 ? what.slice(cut + 1) : "";
        const hold = kind === "dish" ? { kind, recipe: val } : kind === "rare" ? { kind, art: val } : kind === "media" ? { kind, photo: val } : null;
        const wear4 =
          pv(params.item) || pv(params.pet)
            ? { item: hold ? { hold, x: Number(ix), y: Number(iy), s: Number(is) } : null, pet: pv(params.pet) }
            : null;
        const v = toViewers([
          {
            id: "preview",
            emoji: pv(params.emoji) ?? "",
            channelName: nickname,
            aliases: [],
            plain: char ? { full: char, sizes: {}, w: null, h: null } : null,
            scene: null,
            videoUrl: pv(params.video),
            held: dish ? { dish, x: Number(x), y: Number(y), s: Number(s) } : null,
            wear4,
          },
        ], heldOf, wearOf);
        normViewersRef.current = v;
        setNormViewers(v);
      }
      /* 季節の部品が読み終わるまで待ってから出す（最長 8 秒）。読み終わる前に出すと、その段は
         台本の無い小物の演出に落ちて、撮りたいものが撮れない。本番は面を開いてから投げ銭が
         来るまで間があるので、待たない */
      const startedAt = Date.now();
      /* `at`（秒）を渡すと、面を開いてからその秒まで待って出す。段の絵を落とし終わったあとに
         投げ銭が来る本番の順（貯金箱 → 4 秒後に落とす → 投げ銭で展開）を、そのまま測るため */
      const at = Math.max(0, numParam(params.at, 0)) * 1000;
      let timer: ReturnType<typeof setTimeout>;
      const fire = () => {
        const sn = seasonRef.current;
        if (sn.theme && !sn.rigsSettled && Date.now() - startedAt < 8000) {
          timer = setTimeout(fire, 100);
          return;
        }
        /* 本番と同じく、投げ銭を受けた時点で貯金箱の額に足す（`handleNotification`）。アラートが明けて
           貯金箱が出直すと、前の額から今の額まで上がる（ちゅ～るが飛んでピポが受け取る。#1478）のを、試し表示でも撮れるように */
        setGoal((g) => (g ? { ...g, currentAmount: g.currentAmount + amount } : g));
        const from = String((Array.isArray(params.from) ? params.from[0] : params.from) ?? "");
        setNotificationQueue((q) => [
          ...q,
          previewTip(
            from,
            amount,
            nickname,
            typeof params.msg === "string" ? params.msg : "これは試し表示です",
            typeof params.effect === "string" ? params.effect : ""
          ),
        ]);
      };
      timer = setTimeout(fire, Math.max(800, at));
      return () => clearTimeout(timer);
    }

    /* ログの写しを BigQuery へも送り始める（#1160。`lib/log.ts`）。**試し表示はここまで来ない**
       （上の `if (preview)` で返る）ので、本物の通知の道だけが写る。合言葉が無ければ何もしない */
    copyAlertLogs(alertboxId);
    // 画面起動ログ
    sendLog("AlertBox", sessionId, "mount", { enabledSources });

    /* キャラクターの名簿。**スプレッドシートではない**（#284）。
       原本は Firestore で、合言葉(`k`)を持っている人だけが読める。

       **名前ごとに1つへ開く。** 1人がチャンネル名と他の呼び名を持って
       いるので、表が141行あったのと同じ形に戻してから当てる
       （`matching.utils.ts` はこの形を待っている）。

       **落ちても、ここで止めない。** 名簿はアラートの飾りで、前提ではない。
       取れなければ通知タイプごとの既定の絵が出るだけで、通知そのものは
       ちゃんと出る。ひとつの口が落ちた日に、ブタの貯金箱まで消さない
       （前は Viewers がこけると Goals も doneruAmount も止まっていた）。 */
    const fetchCharacters = async (): Promise<boolean> => {
      try {
        const characters = await getAlertboxCharacters(alertboxId);
        const normViewers = toViewers(characters, heldOf, wearOf);
        /* **差し替えるのは取れたときだけ。** 下の catch で空にしない。
           取り直しがこけた回に名簿を捨てると、それまで出ていた人まで
           既定の絵に落ちる。いちばん悪い壊れ方なので、こけた回は
           「前の名簿のまま」で通す。 */
        normViewersRef.current = normViewers;
        setNormViewers(normViewers);
        sendLog("AlertBox", sessionId, "fetchCharactersSuccess", {
          characters: characters.length,
          names: normViewers.length,
          /* **絵の無い人は当たっても既定の絵になる。** 数だけ見えるように
             しておく（名前は出さない。ログは誰でも読める） */
          withIcon: normViewers.filter((v) => v.iconUrl).length,
          withVideo: normViewers.filter((v) => v.videoUrl).length,
        });
        return true;
      } catch (error) {
        /* **絵が出ないだけ。** 画面には出さない（配信に映るので）。
           **ここで名簿を空にしない。** 取り直しがこけただけで、
           前に取れていたものは今も正しい。 */
        sendLog("AlertBox", sessionId, "fetchCharactersError", {
          error: String(error),
          // 何人ぶん抱えたまま続けるのか。0 なら一度も取れていない
          kept: normViewersRef.current.length,
        });
        return false;
      }
    };
    loadRosterRef.current = fetchCharacters;

    /* 豚の貯金箱に出す額を取ってくる（#305）。

       前は GAS の `Goals` を読んで、そこに入っていた Doneru の鍵で
       Doneru の累計を自分で足していた。**鍵をブラウザに渡す形**だったのと、
       **表が正でなくなった**のとで、両方ともサーバー側へ寄せた。

       式（起点 + スパチャの半分 + Doneru）は `functions/src/islandApi.ts` に
       1本だけある。ここで組み直さない——2か所にあると、いつか2つが
       違う額を言う（`python/fund_box.py` の頭に同じことが書いてある）。 */
    const fetchInitialData = async () => {
      try {
        const fund = await getAlertboxFund(alertboxId);
        setGoal({
          currentAmount: fund.currentAmount,
          targetAmount: fund.targetAmount,
          label: fund.label,
        });
        sendLog("AlertBox", sessionId, "initSuccess", { goal: fund });
      } catch (error) {
        /* **貯金箱が出せないだけ。** 通知そのものは別の口から来るので、
           ここで画面を差し替えない（前は差し替えていたので、この口が
           落ちた晩は投げ銭が来てもお礼が1つも出なかった）。 */
        sendLog("AlertBox", sessionId, "initError", { error });
        setDead("init");
      }
    };
    /* 起動時と10分ごとの読み直しも、絵が読めなかったときの読み直しと同じ1本に束ねる（同時に2本走らせない） */
    charRefetch.run({ timer: true });
    fetchInitialData();

    // Initialize connectors based on URL parameter
    const cleanupFunctions: (() => void)[] = [];

    const handleNotification = (notification: NotificationData) => {
      // Check if notification type is in accepted types and enabled
      if (
        !NOTIFICATION_TYPES.includes(notification.type) ||
        settings[notification.type].enable !== 1
      ) {
        sendLog("AlertBox", sessionId, "notificationDisabled", notification);
        return;
      }

      // donation / superchat の場合、ローカル currentAmount を更新
      if (
        notification.type === "donation" ||
        notification.type === "superchat"
      ) {
        setGoal((prev) => {
          if (!prev) return prev;

          let amountToAdd = 0;
          if (notification.type === "donation") {
            amountToAdd = notification.amount;
          } else if (notification.type === "superchat") {
            amountToAdd = Math.floor(
              notification.jpy * SUPERCHAT_CONVERSION_RATE
            );
          }

          return {
            ...prev,
            currentAmount: prev.currentAmount + amountToAdd,
          };
        });

        sendLog("AlertBox", sessionId, "currentAmountUpdated", {
          type: notification.type,
          amount:
            notification.type === "donation"
              ? notification.amount
              : Math.floor(notification.jpy * SUPERCHAT_CONVERSION_RATE),
        });
      }

      /* superchat のときだけ、豚の貯金箱の台帳に1件入れてもらう（#305）。

         前はスプレッドシートの `SuperChats` へ足していた。表を消すと
         貯金箱が止まるので、あやと島の台帳へ移してある。

         **書き込みがこけても、アラートの表示は1ミリも止めない。**
         キュー追加は下で続く。こぼれても毎晩の掃除（`python/fund_daily.py`）が
         BigQuery から拾い直すので、**消えはしない。**
         止めるほうが害が大きい——配信に映るのはアラートで、台帳は映らない。 */
      if (notification.type === "superchat" && !notification.test) {
        postAlertboxSuperchat(alertboxId, notification)
          .then((id) => {
            sendLog("AlertBox", sessionId, "superChatInsertSuccess", { id });
          })
          .catch((error) => {
            sendLog("AlertBox", sessionId, "superChatInsertError", {
              id: notification.id,
              error: String(error),
            });
          });
      }

      // Add to queue
      sendLog("AlertBox", sessionId, "notificationReceived", notification);

      /* **当たらなかったことを1行残す。**
         当たらなくても画面には何も出ない（配信に映るので既定の絵に
         落ちるだけ）。なので、あやとから見えるのは「あの人のキャラクターが
         出なくなった」だけで、原因の見当がつかない。次に起きたとき、
         ここ1行で **名簿が0人（取り直しがこけた）** なのか
         **名簿は居るのに字が違う** のかが分かれる。
         **生の名前は足さない。** すぐ上の `notificationReceived` が通知
         まるごとを出しているので、増やす理由がない（`island-misses.md` #96）。 */
      const roster = normViewersRef.current;
      if (!matchViewerByNickname(roster, notification.nickname)) {
        sendLog("AlertBox", sessionId, "viewerNotMatched", {
          // 何人の名簿に当てにいって当たらなかったのか（分母。`island-standards.md` §15）
          roster: roster.length,
          /* 0人なら、当たらないのは名前のせいではない。
             取り直しが一度も通っていない、ということ */
          rosterEmpty: roster.length === 0,
          ...describeNickname(notification.nickname),
        });
      }

      setNotificationQueue((prevQueue) => [...prevQueue, notification]);
    };

    const handleError = (error: Error) => {
      sendLog("AlertBox", sessionId, "connectorError", {
        error: error.message,
      });
    };

    /* 合言葉が無ければ、どちらのつなぎ先も持てない。**黙って止まらない。**
       前の形（環境変数に焼き込む）から替わったので、OBS の URL を
       貼り替えていないと必ずここに来る（#180）。
       **ただし配信の画面に手順を書かない。** 印だけ出して、
       何をすればよいかはログに残す。 */
    if (!/^[0-9a-f]{32}$/.test(alertboxId)) {
      sendLog("AlertBox", sessionId, "noAlertboxId");
      setDead("no-k");
      return () => {
        sendLog("AlertBox", sessionId, "unmount");
      };
    }

    /* 名簿を、ときどき取り直す（合言葉があるときだけ。無ければ口が
       404 を返すので、叩いても意味がない）。
       **こけても今の名簿は捨てない** — `fetchCharacters` は取れたときしか
       差し替えない作りにしてある。 */
    const charactersTimer = setInterval(() => charRefetch.run({ timer: true }), CHARACTERS_REFRESH_MS);
    cleanupFunctions.push(() => clearInterval(charactersTimer));

    /* 目標が替わったら、開いたままの画面にも出す（#1936）。

       目標と額は開いたときに1回しか読んでいなかった。2027-01-01 0:00 の切り替えは
       年越しの配信の最中で、貯金箱の絵だけがだるまに替わり、字は前の目標のまま残った。

       **差し替えるのは、目標の額か名前が替わったときだけ**（`goalAfterRefresh`）。
       こけた回は何もしない。1分後にまた聞く */
    const goalTimer = setInterval(() => {
      getAlertboxFund(alertboxId)
        .then((fund) => setGoal((prev) => goalAfterRefresh(prev, fund)))
        .catch(() => {});
    }, GOAL_REFRESH_MS);
    cleanupFunctions.push(() => clearInterval(goalTimer));

    /* あやとが机から「もう一度出して」と押したものを拾う（2026-09-25）。

       あやとの言葉「たまに配信中見逃すので。…本当は即時で再アラートできる
       機能ほしい」。押すのは `/me/desk`、置き場は Firestore、ここは聞くだけ。

       ## 変なものを出さないための3つ

       1. **出す中身は、口が台帳から組んだもの**。押した人が送った字は
          1文字も通らない（`functions/src/fundDesk.ts`）
       2. **起き上がって最初に受け取った印は、控えるだけで出さない。**
          OBS を開き直した瞬間に、さっき押された指示が流れるのを止める
       3. **同じ印は2回出さない。** 口のほうも1分のあいだ印を進めない
          （二度押しで二度出さない）。どちらか片方でも守りになるが、
          **配信に出るものなので2重にしてある**

       **`test: true` を立てて渡す。** そうしないと `handleNotification` が
       台帳へもう1件書き込んで（`postAlertboxSuperchat`）、**もう一度出す
       たびに貯金箱が伸びる。** 書類IDは中身から決まるので実際には増えない
       が、口を叩く理由が無い。額も、もう一度足してはいけない。 */
    let lastReplaySeq = 0;
    let firstReplay = true;
    const replayTick = async () => {
      try {
        const got = await getAlertboxReplay(alertboxId);
        if (!got.seq || !got.show) return;
        if (firstReplay) {
          // 起き上がった1回目。**控えるだけ**
          firstReplay = false;
          lastReplaySeq = got.seq;
          sendLog("AlertBox", sessionId, "replayBaseline", { seq: got.seq });
          return;
        }
        if (got.seq <= lastReplaySeq) return;
        lastReplaySeq = got.seq;
        sendLog("AlertBox", sessionId, "replayPlay", {
          seq: got.seq,
          kind: got.show.kind,
        });
        /* ふつうに届いたときと同じ形で組む（島の1件は `island-` の頭で、額が呼び名になる。#1516）。
           **どれも `test: true`**（台帳へ書き戻させないための印。上の説明） */
        setNotificationQueue((prev) => [...prev, toReplayNotification(got.seq, got.show!)]);
      } catch (error) {
        /* 聞けなかっただけ。**配信には何も出さない**（印は進めない）。
           1回こけても次の回（REPLAY_POLL_MS）で聞き直すので、ここでは止めない。 */
        sendLog("AlertBox", sessionId, "replayError", {
          error: String(error),
        });
      }
    };
    const replayTimer = setInterval(replayTick, REPLAY_POLL_MS);
    cleanupFunctions.push(() => clearInterval(replayTimer));

    // Initialize Doneru connector if enabled
    if (enabledSources.includes("doneru")) {
      /* **つなぎ先はサーバーに聞く。** 鍵を書き出しに焼くのをやめたので、
         ここで初めて分かる。聞けるまでは繋がない。 */
      let stopped = false;
      let inner: (() => void) | null = null;
      getAlertboxWss(alertboxId)
        .then((wss) => {
          if (stopped) return;
          const doneruConnector = new DoneruConnector(wss);
          inner = doneruConnector.start(handleNotification, handleError);
          sendLog("AlertBox", sessionId, "doneruConnectorStarted");
        })
        .catch((e) => {
          sendLog("AlertBox", sessionId, "doneruWssError", {
            error: String(e),
          });
          /* **原因は2つあるが、口はどちらも 404 を返す。** 合言葉が
             当たったことだけを外から確かめられないようにするため。
             どちらなのかは画面では分けられないし、分けたところで
             配信に映してよい話ではない。印だけ出して、詳しくはログに残す
             （実際 2026-09-09 に止まったのは鍵のほうだった）。 */
          setDead("wss");
        });
      cleanupFunctions.push(() => {
        stopped = true;
        inner?.();
      });
    }

    // Initialize YouTube connector if enabled
    if (enabledSources.includes("youtube")) {
      const youtubeConnector = new YouTubeConnector(alertboxId);
      const cleanup = youtubeConnector.start(handleNotification, handleError);
      cleanupFunctions.push(cleanup);
      sendLog("AlertBox", sessionId, "youtubeConnectorStarted");
    }

    /* 島で受けた投げ銭（決定の記録 0017・#1405）。`islandAlertFeed/{合言葉}` を Firestore のリアルタイム購読で読む（約1秒）。
       **ほかの口（`/alertbox/{k}/*`）には頼らない。** 合言葉が `islandUsers` に無い（テスト用の合言葉）晩は、名簿・額・
       どねるの口が 404 でも、1枚さえあれば出る。出しかたは Doneru の donation と同じ（同じ7段・豚に全額）。
       こけた理由は `islandFeedError` に残す（SDK が購読を終わらせたときだけ鳴る。付け直しは 5 秒から倍で、上限 5 分） */
    if (enabledSources.includes("island")) {
      const island = new IslandTipConnector(alertboxId);
      cleanupFunctions.push(
        island.start(handleNotification, (error) =>
          sendLog("AlertBox", sessionId, "islandFeedError", { error: error.message })
        )
      );
      sendLog("AlertBox", sessionId, "islandConnectorStarted");
    }

    // 通知画像のプリフェッチ（体感を滑らかに）
    Promise.all(NOTIFICATION_TYPES.map((v) => Image.prefetch(imageUrl(v))));

    // アンマウント時のクリーンアップ
    return () => {
      // Stop all connectors
      cleanupFunctions.forEach((cleanup) => cleanup());
      // 画面離脱ログ
      sendLog("AlertBox", sessionId, "unmount");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabledSources, alertboxId, preview, charRefetch]);

  /**
   * 金額に応じてアラート時間を調整
   * donation/superchat のみ延長対象
   * - 10,000 以上: +30 秒
   * - 1,000 以上: +15 秒
   */
  const calculateAdjustedAlertDuration = (
    notification: NotificationData
  ): number => {
    const baseDuration = settings[notification.type]?.alertDuration || 3;

    // donation と superchat のみ金額による延長を適用
    if (notification.type === "donation" || notification.type === "superchat") {
      const amount = notification.amount || 0;

      if (amount >= 10000) {
        return baseDuration + 30; // +30秒
      } else if (amount >= 1000) {
        return baseDuration + 15; // +15秒
      }
    }

    return baseDuration; // 元の時間
  };

  // 視聴者ニックネームから表示用の視聴者情報（絵文字/アイコン）を検索
  const matchedViewer = useCallback(
    (notification: NotificationData | null) => {
      return notification
        ? matchViewerByNickname(normViewers, notification.nickname)
        : null;
    },
    [normViewers]
  );

  // エフェクト用絵文字
  const emoji = useMemo(() => {
    const viewer = matchedViewer(notification);
    return viewer?.emoji || null;
  }, [matchedViewer, notification]);

  /* 視聴者のキャラクターの絵（当たった人だけ差し替える）。
     **URL は名簿がそのまま持っている。** 前はドライブの画像IDから
     `lh3.googleusercontent.com/d/…` を組み立てていたが、絵は置き場へ
     移したので（#284）、組み立てる相手がもういない。 */
  const iconUrl = useCallback(
    (n: NotificationData | null) => (n ? matchedViewer(n)?.iconUrl ?? null : null),
    [matchedViewer]
  );

  /* 一度温めた動画の URL。**名簿は10分ごとに取り直す**ので、これが無いと
     同じ動画を配信4時間で24回落とすことになる。
     しくじった（`error`）ぶんだけ外して、次の取り直しでもう一度試す。 */
  const warmedVideosRef = useRef<Set<string>>(new Set());

  const preloadVideo = useCallback((url: string) => {
    if (Platform.OS !== "web") return;
    // 同じ URL は二度落とさない（取り直しのたびに温め直さない）
    if (warmedVideosRef.current.has(url)) return;
    warmedVideosRef.current.add(url);

    // 画面には置かないが、守りの付いた要素で温める（`<video>` は全部 newVideo から。#1133）
    const video = newVideo();
    let settled = false;

    const finish = (ok: boolean, reason: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);

      video.onloadeddata = null;
      video.oncanplay = null;
      video.onerror = null;

      /* 取れなかったものだけ、次の取り直しでもう一度試せるようにする。
         `timeout` は「こちらが見るのをやめた」だけで、落とすのは
         ブラウザが続けているので、外さない。 */
      if (reason === "error") warmedVideosRef.current.delete(url);

      sendLog("AlertBox", sessionId, "videoPreloadFinished", {
        url,
        ok,
        reason,
        readyState: video.readyState,
        networkState: video.networkState,
      });
    };

    const timer = window.setTimeout(() => {
      finish(false, "timeout");
    }, VIDEO_START_TIMEOUT_MS);

    video.preload = "auto";
    video.src = url;

    sendLog("AlertBox", sessionId, "videoPreloadStart", { url });

    video.onloadeddata = () => finish(true, "loadeddata");
    video.oncanplay = () => finish(true, "canplay");
    video.onerror = () => finish(false, "error");

    video.load();
  }, []);

  /* **名簿が来た時点で温める。** アラートが出る瞬間に温め始めても間に合わない
     （届くまで `<video>` が ▶ の板を出す。Android で実際にそう見えていた）。
     名簿は起動直後に来るので、最初の投げ銭までに何分もある。
     動画を持っているのは 101 人中1人なので、落とすのは1本。
     取り直しのたびに温め直さないのは `warmedVideosRef` が見ている。 */
  useEffect(() => {
    // `still=1` の日は動画を出さないので、**1バイトも落とさない**
    if (stillOnly) return;
    for (const url of new Set(
      normViewers.map((v) => v.videoUrl).filter((u): u is string => !!u)
    )) {
      preloadVideo(url);
    }
  }, [normViewers, preloadVideo, stillOnly]);

  useEffect(() => {
    // 表示中の通知がない場合のみ、次の通知を処理開始（用意のあいだは `notification` が null でも処理中。headBusyRef）
    if (!notification && notificationQueue.length > 0) {
      processNotificationQueue();
    }
  }, [notificationQueue, notification]);

  /* キューの先頭1件を出して、出し終えたら `finishHead` を呼ぶ終わりのタイマーを立てる（立てたら `ending.set`）。
     呼ぶのは下の `processNotificationQueue` だけ（1件ずつ・1回だけ・必ず明ける、はあちらが持つ） */
  const showHead = useCallback(async (
    currentNotification: NotificationData,
    finishHead: () => void,
    ending: { set: boolean }
  ) => {
    // 前のアラートで読めなかった絵の置き換えは持ち越さない
    putCharFix(null, null);
    // 表示ログ
    sendLog(
      "AlertBox",
      sessionId,
      "notificationDisplayed",
      currentNotification
    );

    /* 表示ソースを決定（画像/動画）し、表示前に preload。
       **ここで投げさせない。** 投げると下の `setNotification` に届かず、
       アラートが出ないままキューの先頭も減らない。そのあとの投げ銭が
       全部そこで詰まって、**配信のあいだアラートが二度と出なくなる。**
       `calculateAdjustedSource` の中は投げないようにしてあるが、
       ここでも受けておく（絵は飾りで、アラートの前提ではない）。 */
    let source: { type: "image" | "video"; url: string | null } = {
      type: "image",
      url: imageUrl(currentNotification.type),
    };
    try {
      source = await calculateAdjustedSource(currentNotification);
    } catch (error) {
      sendLog("AlertBox", sessionId, "sourceError", { error: String(error) });
    }
    showSource(source);

    // 金額に応じて調整された表示時間
    const adjustedAlertDuration =
      calculateAdjustedAlertDuration(currentNotification);

    /* 段と出し方。季節が無い日は null（今までどおり）。
       その段の絵（台本の切り絵・ポーズ絵か小物）を、ここで展開してから出す（上限つきで待つ）。
       展開が間に合わなかった・読めなかった台本は、その段は前の小物の演出に落ちる（欠けた絵を出さない） */
    const sn = seasonRef.current;
    const tv = tierVideoRef.current;
    const isMoney =
      currentNotification.type === "donation" ||
      currentNotification.type === "superchat";
    const yen =
      currentNotification.type === "superchat"
        ? currentNotification.jpy
        : currentNotification.type === "donation"
          ? currentNotification.amount
          : 0;
    /* 段の動画の用意の答え（待ちが明けるまでに来なければ null。そのときは「間に合わなかった」） */
    let prep: FxPrep | null = null;
    let rigsOk: boolean | null = null;
    const t0 = typeof performance !== "undefined" ? performance.now() : 0;
    let ensured: Promise<boolean> | null = null;
    if (isMoney && sn.theme) {
      /* 展開にかかった時間を User Timing に残す（`season:ensure`。tools/sprites/alert-decode.mjs が
         CPU を絞って読む）。待ちの上限を超えたかどうかは、ここを見ないと分からない */
      ensured = Promise.all([
        sn.ensureFor(yen).catch(() => false),
        tv.ensureFor(yen).catch(
          (): FxPrep => ({ ok: false, tier: null, from: null, why: "error", ms: 0, fetched: 0, bytes: 0 })
        ),
      ]).then(([ok, video]) => {
        prep = video;
        rigsOk = ok;
        try {
          performance.measure("season:ensure", {
            start: t0,
            detail: { yen, ok, video: video.ok, tier: video.tier, from: video.from, why: video.why },
          });
        } catch {
          // 測れない環境では何もしない
        }
        return ok;
      });
      await Promise.race([ensured, new Promise((r) => setTimeout(r, HEAD_WAIT_MS))]);
    }
    const nextStage = isMoney
      ? stageFor(
          // 動画の段に差し替えた日は、差し替えたテーマ（差し替えない日は sn.theme そのもの）
          tv.theme,
          currentNotification.type === "superchat"
            ? currentNotification.jpy
            : currentNotification.amount,
          adjustedAlertDuration,
          (name, kind) => (kind === "rig" ? sn.rigs : kind === "pose" ? sn.poses : sn.items).has(name),
          tv.planFor
        )
      : null;
    setStage(nextStage);
    /* 演出の判断を毎回1行残す（2026-11-08 の配信は、動画が出なかったのにログに何も無く、原因を数で追えなかった）。
       段・動画で出したか・待った ms・用意の答え（手元か取り寄せか・外した理由）・手元に持っているもの・回線・開いてからの秒 */
    if (isMoney && sn.theme) {
      const p = prep as FxPrep | null;
      const waited = Math.round((typeof performance !== "undefined" ? performance.now() : 0) - t0);
      sendLog("AlertBox", sessionId, "fxPlan", {
        id: currentNotification.id,
        yen,
        theme: tv.theme?.id ?? sn.theme.id,
        tier: p?.tier ?? nextStage?.tier.video?.tier ?? null,
        video: !!nextStage?.video,
        show: !!nextStage?.show,
        waitMs: waited,
        limitMs: HEAD_WAIT_MS,
        from: p?.from ?? null,
        why: nextStage?.video ? null : p ? (p.why ?? (p.ok ? "unused" : "unknown")) : "timeout",
        prepMs: p?.ms ?? null,
        fetched: p?.fetched ?? null,
        bytes: p?.bytes ?? null,
        rigs: rigsOk,
        held: tv.held(),
        net: netInfo(),
        openSec: Math.round((Date.now() - sessionId.current) / 1000),
      });
      /* 待ちが明けても用意が終わっていなければ、終わったときにもう1行（実際に何 ms かかったか・どこで外れたか） */
      if (!p && ensured)
        ensured.then(() => {
          const late = prep as FxPrep | null;
          sendLog("AlertBox", sessionId, "fxPrepLate", {
            id: currentNotification.id,
            tier: late?.tier ?? null,
            ok: late?.ok ?? null,
            from: late?.from ?? null,
            why: late?.why ?? null,
            ms: late?.ms ?? null,
            fetched: late?.fetched ?? null,
            bytes: late?.bytes ?? null,
          });
        });
    }
    /* その人の絵と読み上げを出す秒。0 なら今どおり（すぐ） */
    const revealSec = nextStage?.revealSec ?? 0;
    if (nextStage?.video) setTimeout(() => setRevealedFor(currentNotification), (revealSec + 10) * 1000);

    // 表示開始（フェードインは面が出たときに。上の useLayoutEffect）
    setNotification(currentNotification);

    /* 指定時間後にフェードアウト→完了後に通知をクリア＆キュー先頭を削除（finishHead）。
       出したらすぐ立てる（このあとの読み上げで投げても、出した字は出し切ってから明ける） */
    setTimeout(() => {
      fadeAlert(alertRef.current, 1, 0, true);
      setTimeout(finishHead, FADE_MS);
    }, adjustedAlertDuration * 1000);
    ending.set = true;

    // 読み上げ（設定が有効な donation/superchat のみ）。台本があれば、その人の絵が出る秒から
    if (
      currentNotification.type === "donation" ||
      currentNotification.type === "superchat"
    )
      if (settings[currentNotification.type]?.tts.enable === 1) {
        const say = () =>
          speak(currentNotification.message, (e) =>
            sendLog("AlertBox", sessionId, "ttsError", { message: e.message })
          );
        if (revealSec > 0) setTimeout(say, revealSec * 1000);
        else say();
      }
    // キューが変わるたびに作り直す（中で読む名簿や旗を、出す瞬間の描画のものにする。前からこの形）
  }, [notificationQueue, showSource]);

  // 通知キューの先頭を取り出して表示→一定時間後に非表示→キューから削除
  const processNotificationQueue = useCallback(async () => {
    if (notificationQueue.length === 0) return;
    // 先頭は1件ずつ、1回だけ（headBusyRef）
    if (headBusyRef.current) return;
    headBusyRef.current = true;

    /* 先頭を明ける。**札を下ろすのはここだけ。** 2回呼ばれても1回しか効かない（slice も1回） */
    let finished = false;
    const finishHead = () => {
      if (finished) return;
      finished = true;
      setNotification(null);
      setStage(null);
      headBusyRef.current = false;
      setNotificationQueue((prevQueue) => prevQueue.slice(1)); // キューから通知を削除
    };
    const ending = { set: false };
    try {
      await showHead(notificationQueue[0], finishHead, ending);
    } catch (error) {
      /* 途中で投げた。終わりのタイマーを立てる前なら、ここで明ける（同じ先頭を投げ直させず、次へ流す）。
         立てたあとなら、出ている字は出し切って、明けるのはタイマーに任せる */
      sendLog("AlertBox", sessionId, "notificationError", { error: String(error), ended: ending.set });
      if (!ending.set) finishHead();
    }
  }, [notificationQueue, showHead]);

  // テンプレート本文（通知タイプに紐づくテンプレートを取得）
  const mainTextTemplate = useMemo(
    () => (notification ? settings[notification.type].messageTemplate : ""),
    [notification]
  );

  // 通知タイプごとの画像 URL を生成
  const imageUrl = useCallback(
    (notificationType: NotificationData["type"] | null) =>
      notificationType
        ? `https://d1ewxqdha2zjcd.cloudfront.net/assets/images/${settings[notificationType].imageSource.hash}`
        : "",
    []
  );

  /**
   * 温めておく。**取れなくても投げない。**
   *
   * `Image.prefetch` は 404 や電波切れで reject する。ここで投げると
   * 呼んだ側（`processNotificationQueue`）が `setNotification` まで
   * 辿り着かず、**アラートが1つも出ないまま、キューの先頭も減らない。**
   * そのあとの投げ銭も全部そこで詰まる。**配信中に、あやとが直せない。**
   *
   * 絵が1枚取れないのは「絵が出ない」で済ませてよい話で、
   * 「アラートが止まる」にしてよい話ではない。
   */
  const warm = useCallback(async (url: string | null): Promise<boolean> => {
    if (!url) return false;
    try {
      await Image.prefetch(url);
      return true;
    } catch (error) {
      sendLog("AlertBox", sessionId, "imagePrefetchFailed", {
        error: String(error),
      });
      return false;
    }
  }, []);

  /**
   * その人の絵（`failedUrl`）が読めなかった。名簿を読み直して（60秒に1回・同時に1本。`charRefetch.ts`）、
   * 同じ人の URL が変わっていれば、読めるのを確かめてから返す。変わっていない・読み直しもこけた・新しいのも
   * 読めない → null（呼んだ側が既定の絵に落とす）。
   * **ログに名前も URL も出さない**（ログは誰でも読める。URL は合言葉つき）
   */
  const recoverCharUrl = useCallback(
    async (n: NotificationData, failedUrl: string, where: "prefetch" | "main" | "under"): Promise<string | null> => {
      const r = await charRefetch.run();
      const next = changedIconUrl(normViewersRef.current, n.nickname, failedUrl);
      const used = next ? await warm(next) : false;
      sendLog("AlertBox", sessionId, "charRefetch", {
        where,
        // go: 読み直した / inFlight: 走っていた1本の答えを待った / tooSoon: 60秒たっていないので手元の名簿で見た
        decision: r.decision,
        fetched: r.ok,
        changed: !!next,
        used,
        roster: normViewersRef.current.length,
      });
      return used ? next : null;
    },
    [charRefetch, warm]
  );

  /**
   * 出す前に、その人の絵を選ぶ。読めればそのまま。読めなければ名簿を読み直して出し直す
   * （待つのは `CHAR_RECOVER_WAIT_MS` まで）。それでもだめなら既定の絵。
   * 既定の絵まで取れないこともある（電波が切れている）。**それでも url を返す。** `<Image>` は出ないが、
   * 名前と金額と本文は出る。**何も出ないより、字だけでも出るほうがよい。**
   */
  const pickCharImage = useCallback(
    async (n: NotificationData, icon: string | null): Promise<string> => {
      if (icon && (await warm(icon))) return icon;
      const fallback = imageUrl(n.type);
      if (icon) {
        sendLog("AlertBox", sessionId, "charImageError", { where: "prefetch", isDefault: false });
        const next = await Promise.race([
          recoverCharUrl(n, icon, "prefetch"),
          new Promise<null>((r) => setTimeout(() => r(null), CHAR_RECOVER_WAIT_MS)),
        ]);
        if (next) return next;
      }
      await warm(fallback);
      return fallback;
    },
    [imageUrl, recoverCharUrl, warm]
  );

  /**
   * 出したあとで絵が読めなかった（`CharFit` の知らせ。本絵と、動画の人の下敷き）。
   * 読み直しが決まるまでその URL は出さず（空の枠を出さない）、決まったら新しい URL か既定の絵で出し直す。
   */
  const onCharError = useCallback(
    (url: string, where: "main" | "under") => {
      const n = notificationRef.current;
      if (!n) return;
      const fallback = imageUrl(n.type);
      const isDefault = url === fallback;
      if (charFixRef.current.has(url)) return;
      sendLog("AlertBox", sessionId, "charImageError", { where, isDefault });
      // 既定の絵が読めないのは名簿のせいではない（`CharFit` が出さないので、字だけになる）
      if (isDefault) return;
      putCharFix(url, null);
      recoverCharUrl(n, url, where).then((next) => {
        if (notificationRef.current !== n) return;
        putCharFix(url, next ?? fallback);
      });
    },
    [imageUrl, putCharFix, recoverCharUrl]
  );

  async function calculateAdjustedSource(
    n: NotificationData
  ): Promise<{ type: "image" | "video"; url: string | null }> {
    const viewer = matchedViewer(n);
    const fallbackIconUrl = iconUrl(n);
    const fallbackImageUrl = imageUrl(n.type);

    if (
      (n.type === "donation" || n.type === "superchat") &&
      n.amount >= 0 &&
      viewer?.videoUrl &&
      Platform.OS === "web" &&
      // `still=1` の日は、動画を持っている人でも絵にする
      !stillOnly
    ) {
      // preload は事前ウォームアップだけにする
      preloadVideo(viewer.videoUrl);

      // フォールバック用画像も先に温めておく（待たない）
      warm(fallbackIconUrl ?? fallbackImageUrl);

      return { type: "video", url: viewer.videoUrl };
    }

    // その人の絵。読めなければ名簿を読み直し、それでもだめなら通知タイプごとの既定の絵に落とす
    return { type: "image", url: await pickCharImage(n, fallbackIconUrl) };
  }

  const fallbackToImageSource = useCallback(async () => {
    if (!notification) return;
    showSource({ type: "image", url: await pickCharImage(notification, iconUrl(notification)) });
  }, [iconUrl, notification, pickCharImage, showSource]);

  // play() の失敗を拾う useEffect
  useEffect(() => {
    if (Platform.OS !== "web") return;
    if (displaySource.type !== "video" || !displaySource.url) return;
    if (!videoRef.current) return;

    const el = videoRef.current;

    sendLog("AlertBox", sessionId, "videoPlayAttempt", {
      url: displaySource.url,
      readyState: el.readyState,
      networkState: el.networkState,
    });

    const playPromise = el.play();

    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch((error) => {
        sendLog("AlertBox", sessionId, "videoPlayRejected", {
          url: displaySource.url,
          message: error instanceof Error ? error.message : String(error),
          name:
            typeof error === "object" && error && "name" in error
              ? String((error as { name?: string }).name)
              : undefined,
        });
        fallbackToImageSource();
      });
    }
    // 動画の段はキャラ絵の箱を revealAt に組むので、組んだときにもう一度（revealedFor）
  }, [displaySource, fallbackToImageSource, revealedFor]);

  /* 動き出さないまま待たせない。
     `videoPlayRejected` も `videoError` も来ないのに、中身だけ届かない
     ことがある（電波が細い・置き場が遅い）。そのときは `<video>` が
     透明のまま黙って居座るので、**絵のまま止める。**
     ここで絵に落としても、アラートそのものは出たままで、次の通知も流れる
     （`processNotificationQueue` の外なので、キューには触らない）。 */
  useEffect(() => {
    if (displaySource.type !== "video" || !displaySource.url) return;
    if (videoStarted) return;

    const url = displaySource.url;
    const timer = setTimeout(() => {
      sendLog("AlertBox", sessionId, "videoStartTimeout", {
        url,
        waitedMs: VIDEO_START_TIMEOUT_MS,
      });
      fallbackToImageSource();
    }, VIDEO_START_TIMEOUT_MS);

    return () => clearTimeout(timer);
  }, [displaySource, videoStarted, fallbackToImageSource]);

  // 金額に比例したエフェクト回数（花火/雨）を算出
  const effectCounts = useMemo(
    () =>
      notification?.type === "donation" || notification?.type === "superchat"
        ? {
            fireworksCount: Math.floor(notification.amount / 10000),
            rainsCount: Math.floor((notification.amount % 10000) / 100),
          }
        : null,
    [notification]
  );

  return (
    <>
      {/* 画面ヘッダーを非表示 */}
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.container}>
        {/* 死んでいるときの印。**アラートの上に重ねるだけで、
            アラートを止めない**（口が1つ落ちても、生きている口から
            来た通知はそのまま出す） */}
        {dead && <DeadMark />}

        {notification && (
          <View ref={alertRef as never} style={styles.alertBox}>
            {/* 寄付（donation）とスーパーチャット（superchat）の統合表示 */}
            {(notification.type === "donation" ||
              notification.type === "superchat") && (
              <View style={styles.alertContainer}>
                {/* 季節の小物。**キャラの絵より後ろ**（いちばん奥の飾り） */}
                {season.theme && stage?.show && (
                  <TierShow
                    key={notification.id}
                    show={stage.show}
                    rigs={season.rigs}
                    poses={season.poses}
                    items={season.items}
                    durationSec={calculateAdjustedAlertDuration(notification)}
                    W={winW}
                    H={winH}
                  />
                )}
                {/* 段の演出の動画（11月から）。back はキャラ絵の後ろ、front はキャラ絵と字のあいだ */}
                {season.theme && stage?.video && (
                  <VideoShow
                    key={`fxv-${notification.id}`}
                    plan={stage.video}
                    durationSec={calculateAdjustedAlertDuration(notification)}
                    onFail={onVideoFail}
                    onReveal={() => setRevealedFor(notification)}
                  />
                )}
                {season.theme && !stage?.show && !stage?.video && (
                  <SeasonEffects
                    theme={season.theme}
                    fx={season.fx}
                    durationSec={calculateAdjustedAlertDuration(notification)}
                    yen={
                      notification.type === "superchat"
                        ? notification.jpy
                        : notification.amount
                    }
                    seed={notification.id}
                    W={winW}
                    H={winH}
                  />
                )}

                {/* 島の応援の配信エフェクト（決定の記録 0036・0038。tipfx/）。島の応援でなければ何も組まない。
                    季節の段の後ろの板より後に置く（同じ zIndex の中で上）。季節の段が出ていれば、キャラ絵の箱の外には描かない */}
                <TipFx
                  key={`tipfx-${notification.id}`}
                  notification={notification}
                  durationSec={calculateAdjustedAlertDuration(notification)}
                  W={winW}
                  H={winH}
                  band={season.theme && (stage?.show || stage?.video) ? [charTop, winH - charBottom] : null}
                />

                {/* 動画の段は、動画が revealAt に来るまで組まない（来たら「いま」出す。revealedStage） */}
                {!(stage?.video && revealedFor !== notification) && (
                <CharBox
                  /* 動画が動かずに落ちたとき（`withoutVideo`）は、出す秒が変わるので組み直す */
                  key={`char-${notification.id}-${stage?.revealSec ?? 0}`}
                  top={charTop}
                  bottom={charBottom}
                  revealAt={(stage?.video ? revealedStage(stage) : stage)?.revealSec ?? 0}
                  /* 台本のある段は、キャラ絵の真ん中（字・魔法陣・あやとの着地と同じ中心。season/show/common.ts）からふくらむ */
                  originY={stage?.show || stage?.video ? textCenterY : undefined}
                >
                {displaySource.type === "video" && displaySource.url ? (
                  <video
                    ref={videoRef}
                    /* poster は透明・コントロールも窓も出させない・音なし・インライン（#1133。`videoGuard.ts`） */
                    {...VIDEO_ATTRS}
                    autoPlay
                    /* **ループする。** アラートは 30 秒出ているのに動画は
                       数秒しかない。止めると、残りは最後のコマの静止画。 */
                    loop
                    /* **音は付けない**（VIDEO_ATTRS の muted）。音付きの自動再生はブラウザが
                       止めるので、外すと再生そのものが始まらない。 */
                    preload="auto"
                    src={displaySource.url}
                    /* **動き出すまで透明。** 中身が届く前の `<video>` は、
                       Android の WebView が ▶ の板を画面いっぱいに描く。
                       あやとが撮った絵がそれ。透明にしておけば、下に置いた
                       その人の絵がそのまま見えている。 */
                    /* 動画は中身を測れないので、枠ごと箱に収める（真ん中） */
                    style={{
                      ...styles.image,
                      objectFit: "contain",
                      objectPosition: "50% 50%",
                      opacity: videoStarted ? 1 : 0,
                    }}
                    onLoadStart={() =>
                      sendLog("AlertBox", sessionId, "videoLoadStart", {
                        url: displaySource.url,
                      })
                    }
                    onLoadedMetadata={(e) =>
                      sendLog("AlertBox", sessionId, "videoLoadedMetadata", {
                        url: displaySource.url,
                        duration: e.currentTarget.duration,
                        readyState: e.currentTarget.readyState,
                        networkState: e.currentTarget.networkState,
                      })
                    }
                    onCanPlay={(e) =>
                      sendLog("AlertBox", sessionId, "videoCanPlay", {
                        url: displaySource.url,
                        readyState: e.currentTarget.readyState,
                        networkState: e.currentTarget.networkState,
                      })
                    }
                    /* **再生が始まってから見せる。** `canplay` ではない
                       （「そろそろ出せる」でまだ止まっており、自動再生が許されるかの
                       返事も来ていない）。`playing` から `onShowable` で、読めたところが
                       2 以上・コマの合図・時計が進んだ、のどれか早いもので見せる
                       （1つの合図に頼らない。#1137。poster は透明なので ▶ は出ない）。
                       `videoPlaying` と `videoFirstFrame` の両方をログに残すので、差は本番のログで測れる。 */
                    onPlaying={(e) => {
                      const url = displaySource.url;
                      sendLog("AlertBox", sessionId, "videoPlaying", { url });
                      frameWaitRef.current?.();
                      frameWaitRef.current = onShowable(
                        videoRef.current ?? e.currentTarget,
                        () => {
                          frameWaitRef.current = null;
                          setVideoStarted(true);
                          sendLog("AlertBox", sessionId, "videoFirstFrame", { url });
                        },
                        { playing: true }
                      );
                    }}
                    onError={(e) => {
                      const mediaError = e.currentTarget.error;
                      sendLog("AlertBox", sessionId, "videoError", {
                        url: displaySource.url,
                        code: mediaError?.code,
                        message: mediaError?.message,
                        readyState: e.currentTarget.readyState,
                        networkState: e.currentTarget.networkState,
                      });
                      fallbackToImageSource();
                    }}
                  />
                ) : (
                  (() => {
                    // 読めなかった絵は、読み直しで決まった URL か既定の絵に置き換える（決まるまでは出さない）
                    const url = shownCharUrl(displaySource.url, imageUrl(notification.type), charFix);
                    /* 手に持つ品（いまの版の料理も。決定の記録 0057）と連れて歩く子（Ver.4。VU-36）は、**その人の絵のときだけ**
                       重ねる。既定の絵には重ねない。スパチャ・Doneru・島の投げ銭・もう一度出す、のどれもここを通る */
                    const mine = url && url !== imageUrl(notification.type) ? matchedViewer(notification) : null;
                    return url ? (
                      <CharFit
                        url={url}
                        width={winW}
                        height={charAreaH}
                        onError={(u) => onCharError(u, "main")}
                        carry={mine?.carry ?? null}
                        pet={mine?.pet ?? null}
                      />
                    ) : null;
                  })()
                )}

                {/* 動画が動き出すまでの地。**その人の絵**を、透明な
                    `<video>` の上に重ねて出す（既定のアラート画像では
                    ない）。動き出したら消す。その人の絵まで無ければ、
                    通知タイプごとの既定の絵に落ちる。
                    **絵だけの人はここを通らない。** */}
                {displaySource.type === "video" &&
                  !!displaySource.url &&
                  !videoStarted &&
                  (() => {
                    const url = shownCharUrl(iconUrl(notification), imageUrl(notification.type), charFix);
                    return url ? (
                      <CharFit url={url} width={winW} height={charAreaH} onError={(u) => onCharError(u, "under")} />
                    ) : null;
                  })()}
                </CharBox>
                )}

                {/* 視聴者に絵文字設定がある場合の花火・雨。**キャラ絵の後ろ**（zIndex 0）。
                    粒はキャラ絵の顔の前を通さない（オーナーの決まり。前は花火が zIndex 2 で顔の前に出ていた） */}
                {emoji && (
                  <EmojiEffects
                    emoji={emoji}
                    fireworksCount={effectCounts?.fireworksCount || 0}
                    rainsCount={effectCounts?.rainsCount || 0}
                    alertDuration={calculateAdjustedAlertDuration(notification)}
                  />
                )}

                {/* 字（名前・額・メッセージ）。キャラ絵の上下中央に重ねる。背景の箱は無い。
                    季節の段は段の飾り（縁の光・1字ずつ弾む・数え上げ）、季節の外は飾り無しの同じ読みやすい字。
                    動画の段は、キャラ絵と同じく動画が revealAt に来てから組む */}
                {!(stage?.video && revealedFor !== notification) && (
                <div
                  data-plate="slot"
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: textCenterY,
                    transform: "translateY(-50%)",
                    zIndex: 3,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    pointerEvents: "none",
                  }}
                >
                  <RichText
                    key={`text-${notification.id}-${stage?.revealSec ?? 0}`}
                    plate={stage?.plate ?? plainPlate(notification.type)}
                    plain={!stage?.plate}
                    /* 字のブロックはキャラ絵の真ん中に置くので、上下の短いほうの2倍まで（箱の縁で切らない） */
                    maxH={Math.max(0, 2 * Math.min(textCenterY, winH - textCenterY) - winH * 0.03)}
                    lines={splitPlateText(mainTextTemplate, {
                      name: notification.nickname,
                      amount: notification.amount,
                      // 島の投げ銭だけ呼び名（ちゅ～る）。スパチャは通貨、Doneru は円（決定の記録 0033）
                      unit: amountUnit(notification),
                    })}
                    message={notification.message}
                    W={winW}
                    {...(stage?.plate ? plateTiming(stage.video ? revealedStage(stage) : stage) : { appearAt: 0 })}
                  />
                </div>
                )}
              </View>
            )}

            {/* 新規チャンネル登録（YouTube Subscriber）用の表示 */}
            {notification.type === "youtubeSubscriber" && (
              <View style={{ ...styles.alertContainer, flexDirection: "row" }}>
                {/* 左側スペーサー */}
                <View style={{ height: "30%", width: "20%" }}></View>

                {/* 固定画像（YouTube 購読のアイコン） */}
                <Image
                  resizeMode="contain"
                  style={{ height: "30%", width: "30%" }}
                  source={{ uri: imageUrl(notification.type) }}
                />

                <View style={{ width: "40%" }}>
                  <Text style={{ ...styles.message, ...mainTextStyle }}>
                    {mainTextTemplate.split(/(\{.*?\})/).map((part, index) => {
                      if (part === "{名前}") {
                        return (
                          <Text
                            key={index}
                            style={{
                              color:
                                settings[notification.type].fontHighlightColor,
                            }}
                          >
                            {notification.nickname}
                          </Text>
                        );
                      }
                      return part; // 通常のテキスト
                    })}
                  </Text>
                </View>
              </View>
            )}

            {/* membership は未使用。必要になれば上記と同様の方針で実装 */}
            {/* {notification.type === 'membership' && (
              <View>
                <Text>{`New Membership from ${notification.nickname} at level: ${notification.level}`}</Text>
                <Text style={styles.message}>{getMessage()}</Text>
                <Image style={styles.image} source={{ uri: getImageUrl() }} />
              </View>
            )} */}
          </View>
        )}

        {/* 豚の貯金箱ゲージ（アラート非表示時のみ） */}
        {!notification && goal && !bankGap && (
          <View style={styles.piggyGaugeContainer}>
            <PiggyGauge
              currentAmount={goal.currentAmount}
              targetAmount={goal.targetAmount}
              label={goal.label}
              season={season}
              /* 投げ銭は額を足してからアラートを出す。そのすきまに貯金箱が額の増えを受け取らないように、
                 出す前のアラートがあることを渡す（アラート明けに、ちゅ～るが飛んでピポが受け取る。豚も11月の城も） */
              alertPending={notificationQueue.length > 0}
            />
          </View>
        )}
      </View>
    </>
  );
}
