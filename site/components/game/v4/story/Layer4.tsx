"use client";

/**
 * **Ver.4 の島の上の物語の層**（物語の仕様 `docs/island-game-v4-story.md` VS-2・VS-3・VS-4・VS-5・表7-1。#1810 の物語の PR 4）。
 * 島の画面（`Isle4.tsx`）が `slot4.ts` の `StoryLayer4` として1つだけ描き、`StoryHost4` を渡す。
 *
 * - **上の帯の1行と目的地の印**（VS-3）: 近景だけ。板・会話・思い出の場面が開いているあいだは帯を出さない。
 *   何を出すか・どこへ印を出すかは `aim.ts`（純粋な判断。自己テストが tsc に通して見る）
 * - **会話の板**（VS-2）: NPC に近づくと「（名前）と話す」を借り、押すと1行ずつ出す（3行まで）。最後の行で手順を送る。
 *   物語の先生（タカシおじさん・シェフおじ・案内鳥）は、自分の手順でなくても、終えた会話の最後の1行を出す
 * - **思い出の場面**（VS-4）: どこでも「思い出を見る」を借りる。読み終えても読み飛ばしても手順を送る
 * - **歩く手順**: 行き先に着いたら1回だけ送る。歩く手順の一言（台本の `lead`・`by`。表7-1 の市場・休む場所の一言）は
 *   1回だけ出す。層の板で手前の手順を進めた続き（着いて次の歩く手順になったときを含む）は板に、読み直した・島の行動で
 *   手前が済んだときは、まだ着いていなければ島の帯の知らせに出す（`aim.ts` の `leadToSay`）。着いたときには出さない
 * - **物語の中だけの操作**（VS-5）: 押す・3択・待つ・品をそろえる・レシピは板に `Steps.tsx` の部品を出す。
 *   画面を開く手順は、台本の一言（`lead`。表7-1 の教える一言）を1回出してから島の板を開くだけで、**層からは送らない**
 *   （板の部品が送る。`open4.ts`）。身に付ける手順も一言を出してから着せ替えを開き、着せ替えが替わったら送る
 *   （手順が来たときにもう付いていれば、その場で送る）
 * - 島の遊び場の動きをふさがない: 品をそろえる・待つ・画面を開く・身に付ける手順と、物語の先生の一言は、遊び場の前
 *   （`focus` がある所）では決めるボタンを借りない（`aim.ts` の `wantOf`）
 * - **物語の板を開いているあいだは、決めるボタンを隠す**（`hideAction`。表8-15）。板は板の中のボタンで送る・閉じる。
 *   開いた・中身が替わったら、板の金のボタン（送る・閉じる。無ければ板そのもの）にフォーカスを移すので、Enter・Space
 *   でも送れる。フォーカスが板の外に出ていても、Enter・Space は板の金のボタンを押す。Esc は板を閉じる（思い出の場面は
 *   読み飛ばし＝送る）
 * - 決めるボタン（`claim`）・印（`route`）・歩かせない（`hold`）・決めるボタンを隠す（`hideAction`）は、effect の中だけで
 *   呼ぶ（描くたびに呼ばない）
 *
 * Ver.4 の画面の仕様（`docs/island-game-v4-screens.md` VU-40〜VU-44）で足したもの:
 * - **会話の板**（VU-40）: 下の板・名前の札・顔（人物の表から）・1字ずつ・押すと全文／次へ・右上の「スキップ」。
 *   会話のあいだは HUD・帯・印を消す（`story4.css` の `.is-talk`）
 * - **最初の会話は自動で始まる**（VU-42。物語の進みが無い人が島を開いたとき、案内鳥が飛んで来て話しかける。この1回・
 *   案内鳥だけ）。ログインしていない人にも案内鳥のあいさつを出し、最後は「閉じる」で終える（ログインのボタンは置かない）
 * - **手で1回やらせる**（VU-43）: 物語の第1話の「乗り場の近くで、落ちているものを拾う」がその1回（拾う所は宿の台所と乗り場のあいだ）。
 *   物語の手順と別の「近くの食材を拾う」を帯に出していたが、帯は「近くの食材」・物語は「宿へ行く」・決めるボタンは
 *   「トマトを拾う」と3つが食い違い、手順どおりに進む人が宿へ行けずに止まった（受入の巡回 2026-12-15）。
 *   帯・印は、いつも物語のいまの手順の1つだけを指す。島のボタンは手順でふさがない（VU-43 の注。物語の求める操作を
 *   先に出すだけ。`aim.ts` の `storyAsks`）
 * - **目的地をいつも示す**（VU-43）: 印は手順の「着いた」を見る点そのもの（`aim.at`）へ引く（足あとの止まる所と、
 *   着いた・話せるの近さが同じ点・同じ定数 `ARRIVE` になる）。足あとが消えた（着いて離れた）ら、手順が変わらなくても
 *   引き直す。帯を押しても引き直す
 * - **開き直したとき**（VU-44）: 帯が次の1つを出し、話す手順なら案内鳥が1行で言い直す
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { ARRIVE } from "../../scene";
import type { Res4, View4 } from "../api4";
import type { StoryHost4 } from "../slot4";
import { V4Defs } from "../ui";
import MemoryCard from "./MemoryCard";
import { OpenStep, Quiz3, TapStep, WaitStep } from "./Steps";
import { Say, TalkPage } from "./Talk";
import { GREET, ISLE_WORDS, NPCS, hadLine, resumeLine, talkAct, waitHint, type Line, type Who } from "./script";
import { stepOf } from "./items";
import {
  aimKey,
  aimOf,
  arrivedGo,
  bandOf,
  actOf,
  bandStep,
  chainable,
  doneLine,
  enteredGo,
  ownReady,
  goLeadOf,
  bandStarts,
  besideCook,
  settles4,
  kindOf,
  layerSends,
  levelWait,
  leadSay,
  leadToSay,
  npcOf,
  openBoardOf,
  stepKey,
  wantLabel,
  wantOf,
  wearFilled,
  whyLine,
  type Aim,
  type Band,
  type Here,
  type StepNow,
  type SteppedNow,
  type StoryNow,
  type Want,
  type WearNow,
} from "./aim";
import { foodName4 } from "../screens/place/look4";
import { cookOf4 } from "../world/cook/useStoves4";
import { boardStepOf, eatFull, FULL_HINT, gatherLead, landmarkWait, LANDMARK_WAIT, LANDMARK_WAIT_BAND, leadBand, leadHint, ledStory, needFoods, petLead, pointDist, reachable, shortNow, TRIP_HINT, tripAim, tripBack, tripBand, tripLead, VEIL_HINT, veilAim, veilBand, veilLead, wantOff } from "./now";
import { petHouseOf, towerOf } from "../screens/place/fields4";
import "./story4.css";
import Tips4 from "./Tips4";
import { holdBack } from "../../backStack";
import { now4 } from "../clock4";
import { again4, useAuto4, type AutoEnd } from "./again4";
import { usePress4 } from "../ui/press4";
import { followChoices, mergeSame4, writeFollow, type FollowChoice } from "./follow";
import { ANYWHERE, hintOf } from "./hint";
import { Ph4 } from "../ui/phrase4";
import { redraws4, yields4 } from "../host4";
import { storyLabel } from "./items";
import MomentCard, { MomentChip } from "./Moment4";
import { useMoments, type Shown4 } from "./useMoments";

/** 開いている板 */
type Panel =
  /** 自分の手順の会話（`i` は出している行。`auto` は島を開いたときに自動で始めた最初の会話。VU-42） */
  | { kind: "talk"; st: StepNow; who: Who; lines: readonly Line[]; i: number; auto?: boolean }
  /** ログインしていない人への、案内鳥のあいさつ（VU-42。最後は「閉じる」。ログインのボタンは置かない） */
  | { kind: "greet"; i: number }
  /** 物語の先生の、終えた会話の最後の1行 */
  | { kind: "recall"; line: Line }
  /** 歩く手順の一言 */
  | { kind: "lines"; lines: readonly Line[] }
  /** 思い出の場面 */
  | { kind: "memory"; st: StepNow }
  /** 押す・3択・待つ・品をそろえる・レシピ */
  | { kind: "step"; st: StepNow }
  /** 画面を開く手順の一言（押すと板を開く） */
  | { kind: "open"; st: StepNow }
  /** 身に付ける手順の一言（押すと着せ替えを開く） */
  | { kind: "wear"; st: StepNow }
  /** 追う物語を選ぶ一覧（帯を押すと開く。`follow.ts`。VU-66） */
  | { kind: "follow" }
  /** 済んだ手順の思い出（物語の板より先に出す。VS-4-1） */
  | { kind: "moment"; now: Shown4 };

/** 決めるボタンに貸すもの */
/**
 * 歩かせない板（会話の板と思い出の場面。台本の一言の板・開く前の一言の板も会話の板）。押す・3択・待つ・品をそろえる・レシピの
 * 板（`step`）のあいだは歩ける（#384）
 */
const STOPS_WALK: ReadonlySet<Panel["kind"]> = new Set<Panel["kind"]>(["talk", "greet", "recall", "lines", "memory", "open", "wear", "moment"]);

/** 借りる決めるボタン（`here` はその場でしかできない手順: 物語の相手と話す・行き先で押す。住人の「話す」より先。`Isle4.tsx`） */
type Act = { key: string; label: string; run: () => void; here?: boolean; soon?: boolean };

/** 着せ替えの欄（口の `book.wear`） */
type WithWear = { book?: { wear?: WearNow } };

/**
 * 物語の層に島の画面が渡すもの（`slot4.ts` の `StoryHost4`）に、会話の相手へカメラを寄せる口を足したもの。
 * `face` は島に立つ主の id（`npc-guide` など）か null。島の画面は描き手の会話のカメラ（主人公と相手のまん中・足元は
 * `layout.ts` の `FOOT_TALK`。住人との立ち話と同じ）に渡す
 */
export type StoryHostFace4 = StoryHost4 & { face?: (npc: string | null) => void };

/**
 * **会話の板の相手**（島に立つ主の id。無ければ null）。会話の板が開いているあいだ、カメラを主人公と相手のまん中へ寄せ、
 * 足元を会話の割合にする（相手の頭から足までを板の上に見せる。VU-40・VU-42）。前は主人公を足元 0.62 に置いたままで、
 * 降り立つ点の 61 南に立つ案内鳥の下半分が、最初の会話の板に隠れた（受入の審査 2026-12-16）。
 * 会話（自分の手順の相手）・あいさつ（案内鳥）・物語の先生の一言（その先生）。子猫は島に立つ主ではないので寄せない
 * @param p 開いている板
 * @return 主の id
 */
export function facePartner(p: Panel | null): string | null {
  if (!p) return null;
  if (p.kind === "talk") return npcOf(p.who);
  if (p.kind === "greet") return npcOf("bird");
  if (p.kind === "recall") return npcOf(p.line.who);
  return null;
}

/** 最初の会話の手順（第1話の頭。物語の進みが無い人の、いまの手順） */
const FIRST_TALK = "talk:bird.c1";
/** 案内鳥が飛んで来るあいだ（ミリ秒。動きを減らす設定では 0） */
const FLY_MS = 900;

/** スマホの帯の「すること」が1行に入る字の数（幅 360・15px。これより長いと2行になり、補足は帯を押したときに出す） */
const BAND_EM = 13.6;
const bandEm = (t: string) => [...t].reduce((a, c) => a + (/[\x20-\x7e]/.test(c) ? 0.6 : 1), 0);
/** 読み終えた思い出の板を、答えを待たずに閉じるまで（ミリ秒。速い回線では、この前に次の板へ続く） */
const MEM_WAIT_MS = 700;

/** 画面が自分から送る手順が届かなかったときの1行（押すものが無いので「もう一度押して」と言わない） */
const AUTO_WAIT = "電波が弱いようです。つながったら、続きが進みます。";

/** 動きを減らす設定か */
const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * 採集ポイントのうち、その点にいちばん近いもの（島の上の置き場は `district.ts` の `GATHER4`）。
 * @param points ポイント（1つ以上）
 * @param x 点
 * @param y 点
 * @return いちばん近いポイント
 */
function nearestPoint<P extends { kind: string; spot: number }>(points: readonly P[], x: number, y: number): P {
  return points.reduce((a, b) => (pointDist(b, x, y) < pointDist(a, x, y) ? b : a));
}

export default function Layer4(host: StoryHostFace4) {
  const hostRef = useRef(host);
  hostRef.current = host;
  const { view, pos, mode, focus, board } = host;
  const story: StoryNow | null = view?.story ?? null;

  const auth = useAuth();
  const [panel, setPanel] = useState<Panel | null>(null);
  /** いま開いている板（答えが来たときに見る） */
  const panelRef = useRef(panel);
  panelRef.current = panel;
  /** 読み終えたが、まだ届いていない思い出の手順（`memRead`） */
  const [read, setRead] = useState<StepNow | null>(null);
  /** それが、1度は届かなかった（帯の「思い出を見る」を出し直す） */
  const [readLate, setReadLate] = useState(false);
  const [busy, setBusy] = useState(false);
  /** 案内鳥が飛んで来ている（最初の会話・あいさつの前。VU-42） */
  const [flying, setFlying] = useState(false);
  /** 目的地を引き直した回数（足あとが消えた・帯を押したときに増やす。VU-43） */
  const [routeN, setRouteN] = useState(0);
  /* 帯の補足・題を全文で出しているか（帯を押すと開く。帯の手順が替わると閉じる。VU-66 の注） */
  const [bandOpen, setBandOpen] = useState("");
  /*
   * 帯の下の端を枠に渡す（`--st4-band-low`）。帯の字が2行に折れると帯が背を伸ばし、帯の下の段の「島をながめる」と元気の札が
   * 補足の行に重なって読めなかった（「乗り場の近くで、落ちているものを拾う」の補足「…（印のところ）」。字だけのプレイ 2026-12-21）。
   * 下の段は、この値より下へ下がる（`isle4.css`・`screens4.css`）
   */
  const [bandEl, setBandEl] = useState<HTMLButtonElement | null>(null);
  useEffect(() => {
    const el = bandEl;
    const frame = el?.closest<HTMLElement>(".gi-frame") ?? null;
    if (!el || !frame) return;
    const put = () => frame.style.setProperty("--st4-band-low", `${Math.round(el.getBoundingClientRect().bottom - frame.getBoundingClientRect().top)}px`);
    put();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(put);
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      frame.style.removeProperty("--st4-band-low");
    };
  }, [bandEl]);
  const [wrong, setWrong] = useState(false);
  const sending = useRef(false);
  /** 出した歩く手順の一言・画面を開く手順の一言（同じ一言を2回出さない） */
  const seen = useRef(new Set<string>());
  /** 身に付ける手順の断りの一言を出した手順（1回だけ） */
  const lackSaid = useRef(new Set<string>());
  /** 「つながったら、続きが進みます」と言った手順（1回だけ） */
  const waitSaid = useRef(new Set<string>());

  const near = mode === "near";
  /** 板は、近景で、島の板が閉じていて、物語の欄が読めているときだけ出す（ログインしていない人のあいさつは物語の欄なし） */
  /** 案内鳥の1行が出ているか（小さい写真と重ねない） */
  const [tipOn, setTipOn] = useState(false);
  /* 手順を1つ済ませた直後は、その行動の思い出を先に出す（次の会話・次の手順の板は、閉じたあとに出る。VS-4-1） */
  const { card: moment, chip, done: momentDone } = useMoments(story, near, board, tipOn, panel !== null || !!host.covered);
  const shown: Panel | null = moment
    ? { kind: "moment", now: moment }
    : (story || panel?.kind === "greet") && near && board === null
      ? panel
      : null;
  /*
   * いまの手順の料理の材料が足りない（第3話のパスタ・第4話の料理の課題（回数は K-77））: 帯・印は、足りない食材の採集の場所を指す（物語の手順で
   * 売店の品を買わせない。`now.ts` の `dishShort`・`gatherLead`）。島の画面の「いまやること」・行き方の「採集の場所」も
   * 同じ答え（`shortNow`）を使う
   */
  /* いま採れるポイント（元気が足りないあいだは揺する・掘るを数えない） */
  const reach = reachable(view?.gather);
  const short = view ? shortNow(view, cookOf4(view)) : null;
  const here: Here = {
    near: (at) => host.near(at),
    focus,
    pos: pos ? [pos.x, pos.y] : null,
    district: pos?.district ?? null,
    points: view?.gather?.points ?? [],
    /* 採集の行き先は、いま要る食材のポイントへ（`aim.ts` の `aimOf`。決まらなければ食材を問わず近いもの） */
    need: needFoods(short),
  };
  /* 足りない食材のポイントのうち、いま立っている所にいちばん近いもの（宿から測ると、行ったり来たりになる）。足りない食材の
     ポイントがどれも出ていなければ、出ているポイントのうちいちばん近いもの（待たせない。`now.ts` の `gatherLead`） */
  const lead0 = gatherLead(short, reach, pos ? (p) => pointDist(p, pos.x, pos.y) : undefined);
  const lead = lead0 && pos && lead0.points.length > 1 ? { ...lead0, points: [nearestPoint(lead0.points, pos.x, pos.y)] } : lead0;
  /* 食べる手順で元気が満タン（食べる操作は断られる。V-D03-6）: 帯・印は、元気を使う採集（揺する・掘る）を指す（`now.ts` の `eatFull`） */
  const full = eatFull(story, view?.stamina);
  /* 撮る手順で、撮れる名所が0（本人がまだ布を外して物語を終えていない）: 展望台では撮れないので、帯・印は布をかぶった名所か、
     布を外した名所の物語の続きを指す（`now.ts` の `veilLead`。口の `pool` を読む） */
  const veil = veilLead(story, view ? towerOf(view) : null);
  /* 名所が1つも建っていない島で撮る手順を待つあいだ（VS-14）。帯は待つことを言い、展望台を指さない（`now.ts` の `landmarkWait`） */
  const lmWait = landmarkWait(story, view ? towerOf(view) : null);
  /* 2つ目の街へ旅に出る手順で、行ける街が1つ（ほかの街はレシピ屋で買って物語を終えると行ける）: 乗り場では出せないので、帯・印は
     レシピ屋か、買った行き先の物語の続きを指す（`now.ts` の `tripLead`。口の旅歩きの欄を読む） */
  const trip = tripLead(story, view?.travel ?? null);
  /* なでる手順で、迎えた子がまだ家に来ていない: 帯・印はその子の物語の続きを指す（`now.ts` の `petLead`） */
  const pet = petLead(story, view ? petHouseOf(view) : null);
  /* 帯・印が帯の手順の代わりに物語の続きの手順を指している（布を外した名所の物語・買った行き先の物語・迎えた子の物語）あいだは、決めるボタンを借りる
     判断もその手順を帯の手順として見る。帯の手順ではない会話として返すと、帯が「タカシおじさんと話す」なのに、そばに着いても
     決めるボタンが出なかった（`now.ts` の `wantOff`） */
  const nextSt = veil?.kind === "step" ? veil.st : trip?.kind === "step" ? trip.st : pet;
  const storyLed: StoryNow | null = ledStory(story, nextSt);

  /* ------------------------------------------------------------ 送る */

  const say = (text: string) => hostRef.current.say(text);

  const open = (p: Panel | null) => {
    setWrong(false);
    setPanel(p);
  };

  /** 物語の手順を1つ送る（送っている最中は二重に送らない。画面を開く手順と導入クエストは送らない） */
  const sendStep = async (st: StepNow, pick?: string): Promise<Res4 | null> => {
    if (!layerSends(st.step) || sending.current) return null;
    sending.current = true;
    setBusy(true);
    try {
      return await hostRef.current.send({ type: "story.step", step: st.step, ...(pick === undefined ? {} : { pick }) });
    } catch {
      /* 届かなかった。板は開いたままなので、読み込み直さずにもう一度押せる（VU-44） */
      return { ok: false, why: "down" };
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  /** 断られた。島の画面の一言を、物語の言い方で置き換える */
  const refused = (r: Res4 & { ok: false }, st: StepNow) => {
    if (r.why === "wrong") setWrong(true);
    say(whyLine(r.why, st, r.me?.story ?? story, now4()));
  };

  /**
   * 画面が自分から送る手順（着いた・建物に入った・品がそろった・身に付けた）。届かなかったら、間を空けて送り直す（`again4.ts`）。
   * 押すものが無いので「もう一度押して」とは言わず、1回だけ「つながったら続きが進む」と言う
   */
  const auto = async (st: StepNow, ok: (r: Res4 & { ok: true }) => void, no: (r: Res4 & { ok: false }) => void = (r) => refused(r, st)): Promise<AutoEnd> => {
    if (!layerSends(st.step)) return "done";
    const r = await sendStep(st);
    if (!r) return "busy";
    if (r.ok) ok(r);
    else if (again4(r.why)) {
      const k = stepKey(st);
      if (!waitSaid.current.has(k)) say(AUTO_WAIT);
      waitSaid.current.add(k);
      return "later";
    } else no(r);
    return "done";
  };

  /** 受け取るだけで、言うことの無い手順か（板をはさまず、その場で送る） */
  const plainReward = (st: StepNow): boolean => {
    const s = stepOf(st.step);
    return s?.kind === "reward" && !s.lead;
  };

  /** 歩く手順の一言を、まだ出していなければ返す */
  const unseenLead = (st: StepNow | null): Line | null => {
    if (!st || kindOf(st.step) !== "go") return null;
    const line = goLeadOf(st);
    const k = stepKey(st);
    if (!line || seen.current.has(k)) return null;
    seen.current.add(k);
    return line;
  };

  /**
   * 進めたあと: レシピが開いた・章を読み終えたら一言。次の手順が歩く手順なら、その一言を板に出す（着いて送った歩く手順
   * そのものの一言は出さない。着いたあとに「まずは宿へ行こう」と出ていた）。続けて出せる手順は板にそのまま出す
   * （層の板から進めたときだけ）
   */
  const after = (st: StepNow, r: Res4 & { ok: true }, fromBoard: boolean) => {
    /* もう持っていたレシピ（移行者のほったらかしパン）は「もう作れるね」で終える（VU-47）。ほかは開いた・読み終えたの一言 */
    const got = r.got?.story as (SteppedNow & { had?: string }) | undefined;
    const line = got?.had ? hadLine(got.had) : doneLine(got);
    if (line) say(line);
    const next = r.me.story?.open.find((x) => x.chapter === st.chapter) ?? null;
    /* 自分から送った手順の答えを待つあいだに、別の板を開いていたら、その板をかぶせ直さない（一言は、板を閉じたあとに島の帯で出る） */
    if (!fromBoard && panelRef.current) return;
    const lead = unseenLead(next);
    if (lead) return open({ kind: "lines", lines: [lead] });
    /* 着いて送ったときは、板を開いていない（その間に開いた板を閉じない） */
    if (!fromBoard) return;
    /* 受け取るだけの手順は、続きの板を出さずにその場で受け取る（中身の無い白い板に、同じ字のボタンだけが出ていた） */
    if (next && plainReward(next)) {
      void sendStep(next).then((x) => {
        if (x?.ok) return after(next, x, true);
        open(null);
        if (x) refused(x, next);
      });
      return;
    }
    if (next && chainable(next, hereNow(), r.me.story?.done ?? [])) {
      return open(kindOf(next.step) === "memory" ? { kind: "memory", st: next } : { kind: "step", st: next });
    }
    open(null);
  };

  /** 送ったときのいまのようす（`near` は送り終えた時点の足元で見る） */
  const hereNow = (): Here => {
    const h = hostRef.current;
    return {
      near: (at) => h.near(at),
      focus: h.focus,
      pos: h.pos ? [h.pos.x, h.pos.y] : null,
      district: h.pos?.district ?? null,
      points: h.view?.gather?.points ?? [],
    };
  };

  /** 板の中で手順を送る（会話の最後の行・思い出の場面・物語の操作） */
  const step = async (st: StepNow, pick?: string) => {
    const r = await sendStep(st, pick);
    if (!r) return;
    if (!r.ok) return refused(r, st);
    after(st, r, true);
  };

  /**
   * 思い出の場面を読み終えた（「とじる」・Esc・端末の戻る）。**閉じるのに、通信を待たせない。** すぐ答えが来れば次の板へそのまま
   * 続け、`MEM_WAIT_MS` を過ぎたら板だけ先に閉じ、読み終えたことはあとから届ける（下の `useAuto4`）。もう一度押したら、その場で
   * 閉じる。前は答えが来るまで閉じず、電波が切れると「とじる」も戻るも効かないまま、思い出の板から出られなかった
   */
  const memRead = (st: StepNow) => {
    if (read && stepKey(read) === stepKey(st)) return open(null);
    setReadLate(false);
    setRead(st);
  };

  /** 画面を開く（層からは送らない。板の部品が開いたときに送る） */
  const openBoard = (st: StepNow) => {
    const b = openBoardOf(st.step);
    seen.current.add(stepKey(st));
    open(null);
    if (b) hostRef.current.open(b);
  };

  /** 着せ替えを開く（付けたら、下の見張りが送る） */
  const openWear = (st: StepNow) => {
    seen.current.add(stepKey(st));
    open(null);
    hostRef.current.open("wear");
  };

  /** 借りたボタンを押した */
  const begin = (w: Want) => {
    if (w.kind === "talk") {
      const s = stepOf(w.st.step)!;
      if (s.kind === "talk") open({ kind: "talk", st: w.st, who: w.who, lines: s.lines, i: 0 });
      return;
    }
    if (w.kind === "recall") return open({ kind: "recall", line: w.line });
    const s = stepOf(w.st.step)!;
    if (s.kind === "memory") return open({ kind: "memory", st: w.st });
    if (s.kind === "open") return s.lead && !seen.current.has(stepKey(w.st)) ? open({ kind: "open", st: w.st }) : openBoard(w.st);
    /* 受け取るだけの手順は、板をはさまない（中身の無い白い板に、同じ字のボタンがもう1つ出ていた） */
    if (plainReward(w.st)) return void step(w.st);
    if (s.kind === "wear") return s.lead && !seen.current.has(stepKey(w.st)) ? open({ kind: "wear", st: w.st }) : openWear(w.st);
    open({ kind: "step", st: w.st });
  };

  /** 会話の板の「つぎへ」（最後のページでは手順を送る） */
  const talkNext = (p: Extract<Panel, { kind: "talk" }>) => {
    if (p.i < p.lines.length - 1) return open({ ...p, i: p.i + 1 });
    void talkDone(p);
  };
  /** 会話の板の「スキップ」（最後まで飛ばして手順を送る。物語の進みは失わない。VU-40） */
  const talkSkip = (p: Extract<Panel, { kind: "talk" }>) => void talkDone(p);
  /** 会話を終えて手順を送る */
  const talkDone = async (p: Extract<Panel, { kind: "talk" }>) => {
    await step(p.st);
  };
  /** あいさつの「つぎへ」（最後のページは「閉じる」なので、ここには来ない） */
  const greetNext = (i: number) => open({ kind: "greet", i: Math.min(i + 1, GREET.length - 1) });

  /* ------------------------------------------------------------ 目的地の印（帯の手順の行き先。替わったときだけ出し直す） */

  /* 帯の手順の行き先（帯・印・決めるボタンは同じ1つの手順を指す。VU-43） */
  /* 板でする手順（食べる）は島に行き先を持たない（`now.ts` の `BOARD_STEP`。台所へ印を引くと、台所の画面に食べるが無く止まった）。
     手順の料理の材料が足りないあいだは、足りない食材の採集ポイントのうち宿にいちばん近いものへ引く（また実るのを待つあいだは
     引かない）。食べる手順で満タンのあいだは、揺する・掘るのポイントへ引く（`now.ts` の `gatherLead`・`eatFull`） */
  const gatherTo = (kind: string, points: Here["points"]): Aim | null =>
    story ? aimOf({ ...(bandStep(story) ?? { chapter: "", until: null }), step: `k77:${kind}` }, { ...here, points }, story.done) : null;
  const aim: Aim | null = !story
    ? null
    : full
      ? gatherTo("shake", here.points.filter((p) => p.kind === "shake"))
      : boardStepOf(story)
        ? null
        : lead
          ? lead.points.length
            ? gatherTo(lead.points[0].kind, lead.points)
            : null
          : lmWait
            ? null
            : veil
            ? veilAim(veil, here, story.done)
            : trip
              ? tripAim(trip, here, story.done)
              : aimOf(pet ?? bandStep(story), here, story.done);
  /* 描き手が動き出す（`pos` が来る）までは頼まない。描き手より先に頼んだ印は島の画面に捨てられ、行き先が替わるまで
     出し直さないので、開いた直後の手順に印も矢印も出なかった。物語の板を開いているあいだも出さない（VS-3-1）。
     引き直した回数（`routeN`）も鍵に入れる（足あとが消えたら、手順が変わらなくても出し直す。VU-43） */
  /* 着いた（`ARRIVE` の内に入った）ら、足あとと「自動で歩く」を消す（ネクストレベルニキのそばに着いても「自動で歩く」が
     決めるボタン「ネクストレベルニキと話す」と並んで残っていた。通しのプレイ 2026-12-16。立ち位置が歩けない所の際にあると、
     描き手の止まる近さに届かず、足あとが消えなかった）。離れたら（`ARRIVE` から十分に離れたら）引き直す。
     消すのは話す手順の行き先（人の立ち位置）だけ。施設・採集ポイントは、描き手が戸口・ポイントまで歩き切って
     着いた（`onArrive`）にするので、手前で消すと遊び場の前に届かず、料理の課題の段の採集が遅くなった */
  const aimAt = aim ? aim.at : null;
  const dist = aimAt && pos ? Math.hypot(pos.x - aimAt[0], (pos.y - aimAt[1]) * 1.4) : null;
  const awayKey = dist === null ? "" : dist < ARRIVE ? "in" : dist > ARRIVE + 24 ? "out" : "mid";
  const [inAt, setInAt] = useState("");
  const here0 = aim ? aimKey(aim) : "";
  useEffect(() => {
    if (awayKey === "in") setInAt(here0);
    else if (awayKey === "out" || awayKey === "") setInAt("");
  }, [awayKey, here0]);
  const talkAim = !!storyLed && !lead && !full && kindOf(bandStep(storyLed)?.step ?? "") === "talk";
  const atAim = talkAim && !!here0 && inAt === here0;

  /* ------------------------------------------------------------ 決めるボタン（effect の中だけで借りる・返す）

     借りるのは板を開く前（「（名前）と話す」など）だけ。板を開いているあいだは借りず、決めるボタンごと隠す（下）。
     板の「つぎへ」「とじる」は板の中のボタンが受ける（決めるボタンと板のボタンを重ねて出さない。表8-15） */

  /* 板でする手順・島に行き先を持つ手順のあいだは、帯の手順ではない会話（ほかの章の会話・先生の一言）を借りない（`now.ts` の `wantOff`） */
  /* 話す手順の相手のそばに着いた（足あとと「自動で歩く」を消した。`atAim`）あいだは、`ARRIVE` から少し出ても
     （`ARRIVE` ＋ 24 まで。離れたと見るまで）その相手と話せる。着いたあとに住人に押されて `ARRIVE` の外へ出ると、足あとも
     「（名前）と話す」も出ず、帯だけが残った（続きからの通しのプレイ 2026-12-16。タカシおじさんの立ち位置から 66） */
  /* 読み終えた思い出の答えを待つあいだは、もう一度「思い出を見る」と言わない（届かなかったと分かったら、開き直せるように出す） */
  const readKey = read && story?.open.some((x) => stepKey(x) === stepKey(read)) ? stepKey(read) : "";
  const reading = !!readKey && !readLate;
  const hereTalk: Here = (atAim || (talkAim && besideCook(here.focus, dist))) && aimAt ? { ...here, near: (at) => here.near(at) || (at[0] === aimAt[0] && at[1] === aimAt[1]) } : here;
  const want0 = !shown && storyLed && near && !reading && board === null ? wantOf(storyLed, hereTalk) : null;
  const want = wantOff(storyLed, here, want0) ? null : want0;
  let act: Act | null = null;
  if (want) {
    const w = want;
    const key = w.kind === "recall" ? `recall:${w.who}` : `${w.kind}:${stepKey(w.st)}`;
    /* その場でしかできない手順（物語の相手と話す・行き先で押す）だけ。物語の先生の一言（`recall`）は手順が求めていないので、
       住人の「話す」より先にしない */
    const here = w.kind === "talk" || (w.kind === "step" && kindOf(w.st.step) === "tap");
    /* 帯の「ここを押すと、受け取れます」のように、その場で済む手順は、遊び場の外では住人の「話す」より先（帯と決めるボタンが別の事を
       言い、「話す」が同じ会話をくり返していた） */
    const soon = w.kind === "step" && settles4(w.st);
    act = { key, label: wantLabel(w), run: () => begin(w), here, soon };
  } else if (!shown && near && board === null && !full) {
    /* 板でする手順（食べるは持ち物の板。VU-32）: 決めるボタンでその板を開く（帯・決めるボタンが同じ1つを指す。VU-43。`now.ts`）。
       満タンで食べられないあいだは借りない（島の採集のボタンを出す） */
    const b = boardStepOf(story);
    if (b) act = { key: `board:${stepKey(b.st)}`, label: b.act, run: () => hostRef.current.open(b.board) };
  }
  const runRef = useRef<() => void>(() => {});
  runRef.current = act?.run ?? (() => {});
  const actKey = act ? `${act.key}|${act.label}` : "";
  const actLabel = act?.label ?? "";
  const actHere = !!act?.here;
  const actSoon = !!act?.soon;
  useEffect(() => {
    if (!actKey) return;
    hostRef.current.claim({ label: actLabel, run: () => runRef.current(), here: actHere, soon: actSoon });
    return () => hostRef.current.claim(null);
  }, [actKey, actLabel, actHere, actSoon]);

  /* ------------------------------------------------------------ 歩かせない・決めるボタンを隠す（板を開いているあいだ）

     開いたときに1回ずつ呼び、閉じた・層が外れた（受け止めが投げた層を外したときも）片付けで戻す。
     **歩かせないのは会話の板と思い出の場面のあいだだけ**（`STOPS_WALK`）。押す・3択・待つ・品をそろえる・レシピの板のあいだは
     歩ける（決めるボタンだけ隠す）。前は物語の板のどれでも歩かせず、待つ手順の板を開いたままだと島を歩けなかった
     （オーナー 2026-12-16 #384「チュートリアル中に住人と話せない・歩けない」） */

  const holding = shown !== null;
  const stopsWalk = shown !== null && STOPS_WALK.has(shown.kind);
  useEffect(() => {
    if (!holding) return;
    hostRef.current.hideAction(true);
    return () => hostRef.current.hideAction(false);
  }, [holding]);
  useEffect(() => {
    if (!stopsWalk) return;
    hostRef.current.hold(true);
    return () => hostRef.current.hold(false);
  }, [stopsWalk]);
  /* 会話の板のあいだは、カメラを相手と主人公のまん中へ寄せる（相手の全身を板の上に見せる。`facePartner`） */
  const partner = near ? facePartner(shown) : null;
  useEffect(() => {
    if (!partner) return;
    hostRef.current.face?.(partner);
    return () => hostRef.current.face?.(null);
  }, [partner]);

  /* ------------------------------------------------------------ 板の中のボタンにフォーカス（キーボードでも送る）

     板を開いた・中身が替わった・送り終えたときに、フォーカスが板の中に無ければ、板の金のボタン（送る・閉じる）へ移す。
     金のボタンが無い・押せない（3択・待っている途中）ときは板そのものへ移す（3択の1つ目を Enter で選ばせない） */

  const boxRef = useRef<HTMLDivElement | null>(null);
  const panelKey = shown ? `${shown.kind}:${"st" in shown ? stepKey(shown.st) : "now" in shown ? shown.now.key : ""}` : "";
  useEffect(() => {
    const box = boxRef.current;
    if (!panelKey || busy || !box) return;
    const at = document.activeElement;
    if (at && at !== box && box.contains(at)) return;
    (primaryOf(box) ?? box).focus({ preventScroll: true });
  }, [panelKey, busy]);

  const routeKey = pos && !shown && !flying && aim && !atAim ? `${aimKey(aim)}#${routeN}` : "";
  const aimRef = useRef(aim);
  aimRef.current = aim;
  const routed = useRef(false);
  const routing = host.routing ?? null;
  const routingRef = useRef(routing);
  routingRef.current = routing;
  /** 帯の手順（道に手を出すかの見分け。`yields4`） */
  const aimStep = story ? bandStep(story) : null;
  const aimStepRef = useRef("");
  aimStepRef.current = aimStep ? stepKey(aimStep) : "";
  /** 前に帯の道を扱ったときの手順 */
  const drawnStep = useRef("");
  /** 帯を押して、帯の道を頼んだ（行き方で引いた道があっても、帯の道に替える） */
  const asked = useRef(false);
  useEffect(() => {
    const a = aimRef.current;
    /* 行き方の一覧から引いた道を歩いているあいだは、同じ手順の道で上書きしない・消さない（記録 #408。`host4.ts` の `yields4`）。
       着いて消えたら、下の `redraws4` が引き直す */
    const waits = yields4(routingRef.current, drawnStep.current, aimStepRef.current, asked.current);
    asked.current = false;
    if (waits) {
      routed.current = !!routeKey && !!a;
      return;
    }
    drawnStep.current = aimStepRef.current;
    if (!routeKey || !a) {
      if (routed.current) hostRef.current.route(null);
      routed.current = false;
      return;
    }
    /* 印は「着いた」を見る点そのものへ引く（遊び場の鍵の点と、手順の着く点がずれていると、足あとの消えた所で
       着いたにならなかった。宿の台所は 60 ずれていた。調査 2026-12-14） */
    hostRef.current.route(a.at);
    routed.current = true;
    /* 着いた手順を送った直後は、自動の歩きがまだ前の行き先へ進んでいて、新しい行き先が描き手に届く前に前の行き先へ
       「着いた」になり、印も足あとも消えることがある（2026-12-14 の通しで、宿に着いたあとネクストレベルニキへの道が
       出なかった）。少し待ってもう1回だけ同じ行き先を頼む */
    const again = window.setTimeout(() => {
      const now = aimRef.current;
      if (yields4(routingRef.current, drawnStep.current, aimStepRef.current, false)) return;
      if (now && aimKey(now) === aimKey(a)) hostRef.current.route(now.at);
    }, 450);
    return () => window.clearTimeout(again);
  }, [routeKey]);

  /* **行き方の一覧から引いた別の道が着いて消えたら、帯の手順の印を引き直す**（#1934）。行き方で引いた道は帯の印を上書きし、
     着くと消える。前は印の鍵（`routeKey`）が替わらないので引き直さず、台所へ行き方で歩いて着いたあと、帯「あまいものを拾う」の
     印も「自動で歩く」も出ないまま、字だけでは進めなかった（料理の選び口の「あまいものを拾いに行く」で戻っても同じ）。
     自分で引いた道が着いて消えたときは引き直さない（離れたら下の `gone` が引き直す）。前は描き手の行き先の鍵で自分の道かを
     見分けていて、点への道はどれも鍵が同じなので、「タカシおじさんと話す」の途中で行き方から採集の場所へ寄り道すると、
     印も「自動で歩く」も戻らなかった（記録 #405）。だれが引いたかは島の画面が知らせる（`host4.ts` の `redraws4`） */
  const routingWas = useRef<string | null>(null);
  useEffect(() => {
    const was = routingWas.current;
    routingWas.current = routing;
    if (!redraws4(was, routing) || !routed.current || !aimRef.current) return;
    setRouteN((n) => n + 1);
  }, [routing]);

  /* 足あとが消えた（着いた所まで寄ってから離れた）ら、引き直す。描き手は `ARRIVE_STOP` で足あとを消すので、
     `ARRIVE` の内に入ったら「消えた」と見て、`ARRIVE` から十分に離れたら出し直す（VU-43） */
  const gone = useRef(false);
  useEffect(() => {
    if (awayKey === "in") gone.current = true;
    else if (awayKey === "out" && gone.current) {
      gone.current = false;
      setRouteN((n) => n + 1);
    } else if (awayKey === "") gone.current = false;
  }, [awayKey]);
  useEffect(() => {
    gone.current = false;
  }, [routeKey]);
  useEffect(
    () => () => {
      if (routed.current) hostRef.current.route(null);
    },
    [],
  );

  /* ------------------------------------------------------------ 板の操作のあとの思い出の場面（VU-43）

     帯の手順が、導入クエストの行動（旅に出る・食べ歩き…）から思い出の場面に替わったら、その場で場面を開く（板は島の画面が
     閉じる。`now.ts` の `closeAfter`）。旅に出た直後の第2話の場面が、乗り場の板を閉じて決めるボタンを押すまで出なかった。
     開き直したとき（前の帯が無い）は開かない */

  const bandNow = story ? bandStep(story) : null;
  const bandKey = bandNow ? stepKey(bandNow) : "";
  const lastBand = useRef("");
  const bandRef = useRef(bandNow);
  bandRef.current = bandNow;
  useEffect(() => {
    const was = lastBand.current;
    lastBand.current = bandKey;
    const st = bandRef.current;
    if (!was || !st || kindOf(st.step) !== "memory") return;
    if (kindOf(was.slice(was.indexOf(":") + 1)) !== "guide") return;
    setPanel((p) => p ?? { kind: "memory", st });
  }, [bandKey]);

  /* ------------------------------------------------------------ 最初の会話・あいさつ（VU-42）

     物語の進みが無い人（いまの手順が第1話の頭の「案内鳥と話す」で、終えた章が無い）が島を開いたら、案内鳥が飛んで来て、
     最初の会話が自動で始まる（VS-2「NPC からは話しかけない」の例外は、この1回・案内鳥だけ）。ログインしていない人
     （物語の欄が無い）には、案内鳥のあいさつを出し、最後は「閉じる」で終える。どちらもこのページで1回だけ */

  const signedOut = auth.user === null && !view;
  const fresh = !!story && story.step?.step === FIRST_TALK && story.done.length === 0;
  const startKey = near && board === null && !shown && pos ? (fresh ? "talk" : signedOut ? "greet" : "") : "";
  /* 始めた種類ごとに1回（あいさつを出したあとにログインが確かめられた人にも、物語の最初の会話は出す） */
  const started = useRef("");
  const storyRef = useRef(story);
  storyRef.current = story;
  useEffect(() => {
    if (!startKey || started.current === startKey || started.current === "talk") return;
    const fly = reduced() ? 0 : FLY_MS;
    setFlying(true);
    const t = window.setTimeout(() => {
      setFlying(false);
      started.current = startKey;
      if (startKey === "greet") return open({ kind: "greet", i: 0 });
      const st = storyRef.current?.step;
      const s = stepOf(FIRST_TALK)!;
      if (st && st.step === FIRST_TALK && s.kind === "talk") open({ kind: "talk", st, who: s.who, lines: s.lines, i: 0, auto: true });
    }, fly);
    return () => {
      window.clearTimeout(t);
      setFlying(false);
    };
    // 開くのは鍵（始める種類）が立ったときだけ。開く関数は描くたびに作り直す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startKey]);

  /* ログインが確かめられたら、ログインしていない人へのあいさつは閉じる */
  const greeting = panel?.kind === "greet" && (!!auth.user || !!view);
  useEffect(() => {
    if (greeting) setPanel(null);
  }, [greeting]);

  /* ------------------------------------------------------------ 開き直したとき（VU-44）

     島を開いたときの帯の手順が「話す」なら、案内鳥が1行で言い直す（島の帯の知らせ。板は開かない）。このページで1回。
     最初の会話（自動で始まる）のときは言わない */

  const resumeReady = !!story && !!pos && near && board === null && !shown && !flying;
  const resumeRef = useRef<Who | null>(null);
  {
    const st = story && !fresh ? bandStep(story) : null;
    const s = st ? stepOf(st.step)! : null;
    resumeRef.current = s && s.kind === "talk" ? s.who : null;
  }
  const resumed = useRef(false);
  useEffect(() => {
    if (!resumeReady || resumed.current) return;
    resumed.current = true;
    const who = resumeRef.current;
    if (who) say(resumeLine(who).text);
    // 1回だけ。島を開いて、近景で物語の欄と足元がそろったときに見る
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeReady]);

  /* ------------------------------------------------------------ 歩く手順（着いたら1回送る） */

  const arrived = story && near && board === null && !shown && pos ? arrivedGo(story, here) : null;
  const arrivedKey = arrived ? stepKey(arrived) : "";
  /* 同じ所にいるあいだは送り直さない。離れたら忘れる */
  useAuto4(arrivedKey, busy, () => auto(arrived!, (r) => after(arrived!, r, false)));

  /* ------------------------------------------------------------ 思い出を読み終えた（板は閉じて、あとから届ける。`memRead`） */

  const onRead = () => {
    const p = panelRef.current;
    return p?.kind === "memory" && stepKey(p.st) === readKey;
  };
  useAuto4(readKey, busy, async () => {
    const st = read!;
    const end = await auto(
      st,
      (r) => {
        setRead(null);
        after(st, r, onRead());
      },
      (r) => {
        setRead(null);
        if (onRead()) open(null);
        refused(r, st);
      },
    );
    if (end === "later") {
      setReadLate(true);
      if (onRead()) open(null);
    }
    return end;
  });
  useEffect(() => {
    if (!readKey) return;
    const t = window.setTimeout(() => onRead() && open(null), MEM_WAIT_MS);
    return () => window.clearTimeout(t);
    // 閉じるのは、読み終えた思い出の鍵が立ったときに1回だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readKey]);

  /* ------------------------------------------------------------ 歩く手順の一言（層の板から進めた続きでないとき）

     読み直した・島の行動で手前の手順が済んで、歩く手順が今の手順になったときは、まだ着いていなければ、その一言を
     島の帯の知らせで1回だけ出す（板は開かない。VS-2）。層の板から進めたときは `after` が先に板へ出して覚えるので、
     ここでは出さない。近景で、板・会話・思い出を開いていないときだけ */

  const leadSt = story && near && board === null && !shown && pos ? leadToSay(story, here) : null;
  const leadKey = leadSt ? stepKey(leadSt) : "";
  const leadRef = useRef(leadSt);
  leadRef.current = leadSt;
  useEffect(() => {
    const st = leadRef.current;
    if (!leadKey || !st) return;
    const line = unseenLead(st);
    if (line) say(leadSay(line));
    // 一言を引く関数は描くたびに作り直すので、鍵（今の歩く手順）だけで見る
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadKey]);

  /* ------------------------------------------------------------ 身に付ける手順（着せ替えが替わったら送る） */

  /* ------------------------------------------------------------ 建物に入った（歩く手順を済ませる）

     島の画面で建物を押すと、戸口まで歩いてすぐ板が開く。板のあいだは着いたかを見ないので、入った建物が行き先の歩く手順は
     ここで送る（「売店に寄る」で売店に入っても進まなかった。オーナー 2026-12-20。記録 #398。`aim.ts` の `enteredGo`）。
     板は閉じない（`now.ts` の `closeAfter`）。次の手順の一言は板を閉じたあとに出る */

  const entered = story && board !== null ? enteredGo(story, board) : null;
  useAuto4(entered ? `${board}:${stepKey(entered)}` : "", busy, () => auto(entered!, (r) => after(entered!, r, false)));

  /* ------------------------------------------------------------ 品がそろった（品をそろえる手順を済ませる）

     要る食材が全部そろったら、押さなくても送る（売店で小麦を買っても何も起きなかった。記録 #398。`aim.ts` の `ownReady`）。
     板を閉じて島に戻ったときに送る（買い物の途中で一言を重ねない） */

  const ownSt = story && near && board === null && !shown ? ownReady(story) : null;
  useAuto4(ownSt ? stepKey(ownSt) : "", busy, () =>
    auto(ownSt!, (r) => {
      say("材料がそろいました。");
      after(ownSt!, r, false);
    }),
  );

  const wearSt = story?.open.find((x) => kindOf(x.step) === "wear") ?? null;
  const wearKey = wearSt ? stepKey(wearSt) : "";
  const worn = (view as (View4 & WithWear) | null)?.book?.wear;
  const wearSig = `${worn?.item ?? ""}|${worn?.pet ?? ""}`;
  const filled = wearSt ? wearFilled(wearSt.step, worn) : false;
  /* 手順が来たとき（もう付いていれば、その場で）と、付け替えたときに送る */
  useAuto4(wearKey && filled ? `${wearKey}|${wearSig}` : "", busy, () =>
    auto(
      wearSt!,
      () => {},
      (r) => {
        if (r.why !== "not-worn") return refused(r, wearSt!);
        if (lackSaid.current.has(wearKey)) return;
        lackSaid.current.add(wearKey);
        say(whyLine(r.why, wearSt!, r.me?.story ?? null, now4()));
      },
    ),
  );

  /* ------------------------------------------------------------ キー（板を開いているあいだ）

     Esc は板を閉じる（思い出の場面は読み飛ばし＝送る）。Enter・Space は、押せるもの（ボタン・リンク・入力）に
     フォーカスがあればそちらに任せ、無ければ板の金のボタンを押す（決めるボタンを隠しているので、島の決めるキーは効かない） */

  const escRef = useRef<() => void>(() => {});
  escRef.current = () => {
    if (shown?.kind === "memory") memRead(shown.st);
    /* 済んだ手順の思い出は、`Moment4.tsx` が先に Esc を受ける。ここへ来るのは端末の戻る */
    else if (shown?.kind === "moment") momentDone();
    else open(null);
  };
  /*
   * 端末の戻るも、Esc と同じくこの1枚だけを閉じる（VU-90。前は段を持たず、会話や思い出の写真を閉じようとすると島から表紙へ
   * 出て、降り直すと同じ会話がまた始まった）。段は板が続くあいだ持ち続ける（`false`。思い出を送ったあとに次の板が続くとき、
   * 段の無い板を出さない）
   */
  useEffect(() => {
    if (!holding) return;
    return holdBack(() => {
      escRef.current();
      return false;
    }, "story");
  }, [holding]);
  useEffect(() => {
    if (!holding) return;
    const key = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        escRef.current();
        return;
      }
      if ((e.key !== "Enter" && e.key !== " ") || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest("button, a, input, textarea, select, [contenteditable]")) return;
      const b = primaryOf(boxRef.current);
      if (!b) return;
      e.preventDefault();
      b.click();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [holding]);

  /* ------------------------------------------------------------ 描く */

  /* 帯も、歩きながらもう片方の指で押せる（VU-90）。押したときにすることは、下で帯の中身を決めてから入れる */
  const bandRun = useRef<() => void>(() => {});
  const bandPress = usePress4(() => bandRun.current());

  /* 初めて起きたときの1行（VS-26）は、前の view と比べて起きたことを拾うので、物語の欄が無いときも描き続ける */
  const tips = <Tips4 {...host} talking={shown !== null} quiet={chip !== null} onShown={setTipOn} />;
  const bird = flying ? <img className="st4-fly" src="/tip/bird-fly.webp" alt="" width={120} height={120} aria-hidden="true" /> : null;
  if (!story && !shown) return (
    <>
      {tips}
      {bird}
    </>
  );
  /* 帯（VU-43。背 44px 以上・字 16px 以上。押すと目的地を引き直す） */
  const band0 = story && near && board === null && !shown && !reading && !flying ? bandOf(story) : null;
  /* 足りない食材を採る（出ていなければ、いちばん近いポイントを採って空いた所に実りを出す）・満タンなら揺すっておなかをすかせる、の1行（帯は印と同じ1つを指す。VU-43） */
  const names = view?.travel?.names?.foods;
  const shake0 = full ? (view?.gather?.points ?? []).find((p) => p.kind === "shake") : undefined;
  const isTalk = shown?.kind === "talk" || shown?.kind === "greet";
  /* 帯の題と補足（どの物語の・どこで・いくつ。VU-66） */
  const bandSt = story ? bandStep(story) : null;
  const cityName = (id: string) => view?.travel?.cities.find((c) => c.id === id)?.name ?? null;
  const hintOpt = { name: (f: string) => foodName4(f, names), now: now4(), done: story?.done, city: cityName, back: tripBack(view?.travel ?? null, now4()) };
  /* 帯（一覧の行）を押せば始まる手順: 補足が「ここを押すと」と言っているものだけ（`aim.ts` の `bandStarts`）。画面を開く・品の数を
     言う補足の手順は、押すと補足の全文を出す（今までどおり。補足が1行で切れていても読める） */
  const startsHere = (st: StepNow | null | undefined): st is StepNow => !!st && bandStarts(st) && (hintOf(st, hintOpt) ?? "").startsWith(ANYWHERE);
  /* 帯の手順の代わりに指している、物語の手順（無ければ null）。補足はこの手順のものを出すので、押して始めるのもこの手順にする
     （前は補足だけが替わり、押すと帯の手順の側を見ていた。「ここを押すと、受け取れます」の行を押しても何も起きなかった） */
  const subSt: StepNow | null = !story || lead || full || lmWait ? null : veil ? (veil.kind === "step" ? veil.st : null) : trip ? (trip.kind === "step" ? trip.st : null) : pet ? pet : (story.lack?.st ?? null);
  /* 帯の手順の代わりに出す案内（採集・満腹・名所・旅）の字と補足。補足にも、どこで・何を・いくつを出す（#1934。§36.19）。
     物語の続きの手順を指すときは、その手順の補足。板（一覧）を開いて帯が隠れているあいだも同じものを一覧の行に出すので、帯とは別に組む */
  const sub: { text: string; hint: string | null; n?: string | null; wait?: boolean; one?: boolean } | null = !story
    ? null
    : lead
      ? { text: leadBand(lead, hintOpt.name), hint: leadHint(lead, short, hintOpt.name), n: band0?.n ?? null, wait: !lead.verb, one: true }
      : full
        ? { text: shake0?.food ? `${foodName4(shake0.food, names)}を${shake0.verb === "dig" ? "掘って" : "揺すって"}、おなかをすかせる` : "おなかがすくまで、島を歩く", hint: FULL_HINT }
        : lmWait
          ? { text: LANDMARK_WAIT_BAND, hint: LANDMARK_WAIT }
          : veil
            ? { text: veilBand(veil), hint: veil.kind === "step" ? hintOf(veil.st, hintOpt) : VEIL_HINT }
            : trip
              ? { text: tripBand(trip), hint: trip.kind === "step" ? hintOf(trip.st, hintOpt) : TRIP_HINT }
              : pet
                ? { text: actOf(pet) ?? "", hint: hintOf(pet, hintOpt) }
                : story.lack
                  ? /* 物が無くて先にすることを指しているあいだは、足りないものを先に言う（VU-67） */
                    { text: actOf(story.lack.st) ?? "", hint: [story.lack.why, hintOf(story.lack.st, hintOpt)].filter(Boolean).join("。") }
                  : null;
  const band: (Band & { wait?: boolean; one?: boolean }) | null = !band0 ? null : sub ? { text: sub.text, n: sub.n ?? null, wait: sub.wait, one: sub.one } : band0;
  const plain = band !== null && band === band0;
  /* つぎの話・つぎの趣味が島民レベルを待っているあいだ: あといくつ・何でたまるかを補足に出し、押すとデイリー依頼を開く（VU-43・VS-3） */
  const leveling = plain && levelWait(story);
  const bandHint = plain && bandSt ? hintOf(bandSt, hintOpt) : band && sub ? sub.hint : null;
  const bandSub = leveling ? waitHint(story?.left) : bandHint;
  const bandTitle = band && bandSt ? storyLabel(bandSt.chapter) : null;
  /* 帯を押すと、追う物語の一覧（2つ以上あるとき）。1つなら目的地を引き直す（VU-43） */
  /* 帯を採集・満腹・名所・旅の案内に替えているあいだは、一覧のその物語の行も帯と同じ字・補足にする（#1934。一覧の行が台本の
     「宿のみんなに、料理をふるまう／宿の台所でできます」のままで、帯「あまいものを拾う」と食い違い、台所へ行って止まった） */
  const subbed = sub && bandSt ? bandSt.chapter : null;
  /* 一覧の行にも補足を全文で添える（帯の補足は1行で「…」になることがある。押せば全部読める。記録 #398 のあと 2026-12-21） */
  const stepOfChoice = (id: string): StepNow | null => (sub && id === subbed ? subSt : (story?.open.find((x) => x.chapter === id) ?? null));
  const hintOfChoice = (c: FollowChoice) => {
    if (sub && c.id === subbed) return sub.hint;
    const st = stepOfChoice(c.id);
    return st ? hintOf(st, hintOpt) : null;
  };
  const choices = story && bandSt ? mergeSame4(followChoices(story, bandSt).map((c) => (sub && c.id === subbed ? { ...c, act: sub.text } : c)), hintOfChoice) : [];
  const bandKeyNow = bandSt ? `${bandSt.chapter}|${bandSt.step}|${band?.text ?? ""}` : "";
  bandRun.current = () => {
    if (choices.length > 1) return open({ kind: "follow" });
    if (leveling) return hostRef.current.open("daily");
    /* どこでもできる手順（思い出・受け取る・品をそろえる…）は、帯を押せば始まる（補足「ここを押すと、…」。
       決めるボタンは遊び場・住人のそばでは遊び場・「話す」のものになる。`aim.ts` の `bandStarts`） */
    const go = plain ? bandSt : subSt;
    if (startsHere(go)) return begin({ kind: "step", st: go });
    /* 1つなら目的地を引き直し、切れていた補足・題を全文で出す（もう一度押すと1行に戻す） */
    setBandOpen((k) => (k === bandKeyNow ? "" : bandKeyNow));
    asked.current = true;
    setRouteN((n) => n + 1);
  };

  return (
    <>
      {tips}
      {bird}
      {chip ? <MomentChip key={chip.key} shown={chip} /> : null}
      {band ? (
        <button
          type="button"
          ref={setBandEl}
          className="play-band st4-band"
          aria-live="polite"
          data-wait={band.wait ? "gather" : undefined}
          data-one={band.one ? "1" : undefined}
          data-two={bandEm(band.text) > BAND_EM ? "1" : undefined}
          aria-haspopup={choices.length > 1 ? "dialog" : undefined}
          data-open={bandOpen === bandKeyNow && bandKeyNow ? "1" : undefined}
          {...bandPress}
        >
          <img src="/tip/bird-s.webp" alt="" width={34} height={34} />
          <span className="st4-band-col">
            {bandTitle || band.n ? (
              <small className="st4-band-t">
                <span>{bandTitle}</span>
                {choices.length > 1 ? <span className="st4-band-more">ほか{choices.length - 1}つ ›</span> : null}
                {band.n ? <b className="st4-band-n">{band.n}</b> : null}
              </small>
            ) : null}
            <p>
              <Ph4 t={band.text} />
            </p>
            {bandSub ? <small className="st4-band-h">{bandSub}</small> : null}
          </span>
        </button>
      ) : null}
      {shown?.kind === "moment" ? (
        <MomentCard key={shown.now.key} shown={shown.now} onDone={momentDone} box={boxRef} />
      ) : shown ? (
        <div ref={boxRef} className={isTalk ? "lv4 st4-isle is-talk" : "lv4 st4-isle"} role="dialog" aria-label={titleOf(shown)} tabIndex={-1}>
          <V4Defs />
          <PanelBody
            p={shown}
            busy={busy}
            wrong={wrong}
            onTalk={talkNext}
            onSkip={talkSkip}
            onGreet={greetNext}
            onStep={(st, pick) => (kindOf(st.step) === "memory" ? memRead(st) : void step(st, pick))}
            onOpen={openBoard}
            onWear={openWear}
            onClose={() => open(null)}
            choices={choices}
            choiceHint={hintOfChoice}
            hint={(st) => {
              /* 板の中では「ここを押すと」は言わない（板の金のボタンがそれ） */
              const h = hintOf(st, { name: (f) => foodName4(f, names), now: now4(), city: cityName });
              return h?.startsWith(ANYWHERE) ? null : h;
            }}
            onFollow={(id) => {
              writeFollow(id);
              /* 選んだ物語の次が、どこでもできる手順なら、そのまま始める（一覧の行の補足「ここを押すと、どこでもできます」） */
              const st = stepOfChoice(id);
              if (startsHere(st)) return begin({ kind: "step", st });
              open(null);
              asked.current = true;
              setRouteN((n) => n + 1);
            }}
          />
        </div>
      ) : null}
    </>
  );
}

/**
 * 板の金のボタン（送る・閉じる）のうち、押せるもの（無ければ null）。
 * @param box 板
 * @return ボタン
 */
function primaryOf(box: HTMLElement | null): HTMLButtonElement | null {
  return box?.querySelector<HTMLButtonElement>("button.is-gold:not(:disabled)") ?? null;
}

/** 板の見出し（読み上げ用） */
function titleOf(p: Panel): string {
  switch (p.kind) {
    case "talk":
      return talkAct(p.who);
    case "greet":
      return talkAct("bird");
    case "follow":
      return "どれを進める？";
    case "recall":
      return talkAct(p.line.who);
    case "lines":
      return NPCS[p.lines[0].who].name;
    case "moment":
      return p.now.m.title;
    case "memory": {
      const s = stepOf(p.st.step)!;
      return s.kind === "memory" ? s.memory.title : ISLE_WORDS.memory;
    }
    default: {
      const s = stepOf(p.st.step)!;
      return s.kind === "quiz" ? talkAct(s.who) : s.kind === "memory" || s.kind === "talk" ? "" : s.act;
    }
  }
}

/** 板の中身 */
function PanelBody({ p, busy, wrong, onTalk, onSkip, onGreet, onStep, onOpen, onWear, onClose, choices, choiceHint, onFollow, hint }: {
  p: Panel;
  busy: boolean;
  wrong: boolean;
  onTalk: (p: Extract<Panel, { kind: "talk" }>) => void;
  onSkip: (p: Extract<Panel, { kind: "talk" }>) => void;
  onGreet: (i: number) => void;
  onStep: (st: StepNow, pick?: string) => void;
  onOpen: (st: StepNow) => void;
  onWear: (st: StepNow) => void;
  onClose: () => void;
  choices: readonly FollowChoice[];
  choiceHint?: (c: FollowChoice) => string | null;
  onFollow: (id: string) => void;
  hint: (st: StepNow) => string | null;
}) {
  const shut = <button type="button" className="lv4-btn is-sub" onClick={onClose}>{ISLE_WORDS.close}</button>;
  const close = <div className="lv4-row st4-end">{shut}</div>;
  switch (p.kind) {
    case "moment":
      return null;
    case "follow":
      /* 追う物語の一覧（VU-66）。選ぶと帯・印・決めるボタンがその物語の次にすることへ向く */
      return (
        <>
          <p className="st4-act">どれを進める？</p>
          <ul className="st4-follow">
            {choices.map((c) => (
              <li key={c.id}>
                <button type="button" className={c.on ? "lv4-btn is-gold" : "lv4-btn is-sub"} aria-pressed={c.on} data-follow={c.id} onClick={() => onFollow(c.id)}>
                  <b>{c.label}</b>
                  <span>{c.act}</span>
                  {choiceHint?.(c) ? <small className="st4-follow-h">{choiceHint(c)}</small> : null}
                </button>
              </li>
            ))}
          </ul>
          {close}
        </>
      );
    case "talk":
      /* 下の板（VU-40）。押すと全文／次へ、右上の「スキップ」で最後まで飛ばして手順を送る */
      return <TalkPage key={p.i} line={p.lines[p.i]} busy={busy} onNext={() => onTalk(p)} onSkip={() => onSkip(p)} />;
    case "greet": {
      /* ログインしていない人へのあいさつ（VU-42）。最後のページは「閉じる」だけで終える（ログインのボタンは置かない。
         ADR 0051 決定3。#147 が通るまで）。「スキップ」は最後のページへ */
      const last = p.i >= GREET.length - 1;
      return (
        <TalkPage
          key={p.i}
          line={GREET[p.i]}
          busy={busy}
          onNext={() => onGreet(p.i)}
          onSkip={last ? null : () => onGreet(GREET.length - 2)}
          end={
            last ? (
              <div className="lv4-row st4-end">
                <button type="button" className="lv4-btn is-gold" onClick={onClose}>{ISLE_WORDS.close}</button>
              </div>
            ) : undefined
          }
        />
      );
    }
    case "recall":
      return (
        <>
          <Say line={p.line} />
          <div className="lv4-row st4-end">
            <button type="button" className="lv4-btn is-gold" onClick={onClose}>{ISLE_WORDS.close}</button>
          </div>
        </>
      );
    case "lines":
      return (
        <>
          {p.lines.map((l, i) => <Say key={i} line={l} />)}
          <div className="lv4-row st4-end">
            <button type="button" className="lv4-btn is-gold" onClick={onClose}>{ISLE_WORDS.close}</button>
          </div>
        </>
      );
    case "memory": {
      const s = stepOf(p.st.step)!;
      return s.kind === "memory" ? <MemoryCard key={p.st.step} m={s.memory} busy={false} onDone={() => onStep(p.st)} /> : null;
    }
    case "open": {
      const s = stepOf(p.st.step)!;
      return s.kind === "open" ? (
        <>
          <OpenStep s={s} busy={busy} onDone={() => onOpen(p.st)} />
          {close}
        </>
      ) : null;
    }
    case "wear": {
      const s = stepOf(p.st.step)!;
      return s.kind === "wear" ? (
        <>
          {s.lead ? <Say line={s.lead} /> : null}
          <p className="st4-act">{s.act}</p>
          <div className="lv4-row st4-end">
            <button type="button" className="lv4-btn is-sub" onClick={onClose}>{ISLE_WORDS.close}</button>
            <button type="button" className="lv4-btn is-gold" onClick={() => onWear(p.st)}>{ISLE_WORDS.wear}</button>
          </div>
        </>
      ) : null;
    }
    case "step": {
      const st = p.st;
      const s = stepOf(st.step)!;
      const done = () => onStep(st);
      let body: ReactNode = null;
      switch (s.kind) {
        case "tap":
          return <TapStep key={st.step} s={s} busy={busy} onDone={done} close={shut} />;
        case "quiz":
          body = <Quiz3 s={s} choices={st.choices ?? []} busy={busy} wrong={wrong} onPick={(pick) => onStep(st, pick)} />;
          break;
        case "wait":
          body = <WaitStep key={st.step} s={s} until={st.until} busy={busy} onDone={done} />;
          break;
        case "own":
        case "reward":
          /* 押す所は1段に並べる（板が高くなると、受け取っている2人の顔が隠れる。記録 #425） */
          return (
            <>
              {s.lead ? <Say line={s.lead} /> : null}
              {s.kind === "own" && hint(st) ? <p className="st4-need">{hint(st)}</p> : null}
              <div className="st4-do">
                {shut}
                <button type="button" className="lv4-btn is-gold st4-go" disabled={busy} onClick={done}><Ph4 t={s.act} /></button>
              </div>
            </>
          );
        default:
          body = null;
      }
      return (
        <>
          {body}
          {close}
        </>
      );
    }
  }
}
