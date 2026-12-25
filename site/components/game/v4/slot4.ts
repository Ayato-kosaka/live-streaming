/**
 * **Ver.4 の島の画面に、物語の層を差し込む1か所。**（#1810。物語の PR 4 がここに載る）
 *
 * 島の画面（`Isle4.tsx`）は、下の `StoryLayer4` が在れば、島の上に1つだけ描き、`StoryHost4` を渡す。
 * 物語の PR 4 は、**`StoryLayer4` の1行を自分の部品に差し替えるだけ**でよい（島の画面のほかのファイルは触らない）。
 * 物語の層が無いあいだ（`null`）も、島は動く。
 *
 * - 物語の層は受け止め（`Isle4.tsx` の `Quiet`）の中で描く。物語の層が投げても、島と板はそのまま動き、
 *   口の答え（`view`）が替わったら描き直しにいく（V-X08-6）
 * - 島の画面が受け持つのは、歩く・決めるボタン・板・メニュー。会話の板・上の帯の1行・目的地の印・思い出の場面は
 *   物語の層が受け持つ（`site/components/game/v4/story/`）
 * - 渡す値・呼ぶ関数を変えるときは、先に #1810 に書く
 */

import type { ComponentType } from "react";
import GameWear from "@/components/wardrobe/GameWear";
import type { Body4, Hobby4, Res4, View4 } from "./api4";
import type { DistrictId4, Place4 } from "./district";
import type { Mode } from "../scene";
import type { Goal4 } from "./goal4";
import type { Who } from "./story/script";
import type { Lead4 } from "./story/lead4";
import HobbyScreen from "./screens/hobby/Hobby4";

/** 島の画面が開ける板（`open` に渡す名前） */
export type Board4 =
  /** 島民レベル（全画面。VU-25） */
  | "level"
  /** デイリー依頼（全画面。VU-28） */
  | "daily"
  /** 持ち物（世界を残す板。VU-31） */
  | "bag"
  /** 着せ替え（全画面。VU-34。中身は `WearScreen4`） */
  | "wear"
  /** 行き方（世界を残す板。VU-38） */
  | "route"
  /** 売店（アプリの棚を含む） */
  | "store"
  /** 市場 */
  | "market"
  /** 宿の台所（クッキングの施設） */
  | "cook"
  /** レシピ屋（クッキングの施設。台所とは別の戸口・別の画面） */
  | "recipe"
  /** 乗り場（旅歩きの施設） */
  | "travel"
  /** 飲食店街（美食家の施設） */
  | "gourmet"
  /** 展望台（名所写真家の施設） */
  | "photo"
  /** ペットの家 */
  | "pet"
  /** ショート編集所（全画面。島の施設だけから開く。メニューには無い。VU-16） */
  | "edit"
  /** アルバム（世界を残す板。物語の仕様 VS-4-1。`story/Album4.tsx`） */
  | "album"
  /** 趣味の画面（全画面。VU-20。中身は `HobbyScreen4`） */
  | HobbyBoard4;

/** 趣味の画面の札（VU-20 の順。ペットだけ3つ目が「お世話」） */
export type HobbyTab4 = "mastery" | "book" | "quest" | "care";

/** 趣味の画面の板の名前（`hobby:<趣味>` は習熟度から。`hobby:<趣味>:<札>` はその札から） */
export type HobbyBoard4 = `hobby:${Hobby4}` | `hobby:${Hobby4}:${HobbyTab4}`;
/** 趣味の画面のほかの板（施設と、島の画面） */
export type OtherBoard4 = Exclude<Board4, HobbyBoard4>;

/**
 * 趣味の画面の板の名前を作る。
 * @param id 趣味
 * @param tab 札（無ければ習熟度）
 * @return 板の名前
 */
export const hobbyBoard4 = (id: Hobby4, tab?: HobbyTab4): HobbyBoard4 => (tab ? `hobby:${id}:${tab}` : `hobby:${id}`);

/**
 * 板の名前が趣味の画面なら、趣味と札を読む。
 * @param b 板の名前
 * @return 趣味と札（趣味の画面でなければ null）
 */
export function hobbyOfBoard4(b: Board4): { id: Hobby4; tab: HobbyTab4 } | null {
  const m = /^hobby:(travel|cook|gourmet|photo|pet)(?::(mastery|book|quest|care))?$/.exec(b);
  return m ? { id: m[1] as Hobby4, tab: (m[2] as HobbyTab4 | undefined) ?? "mastery" } : null;
}

/** 趣味の画面に渡すもの（次の段の担当がこの形で作る） */
export type HobbyScreenProps4 = {
  view: View4;
  id: Hobby4;
  tab: HobbyTab4;
  busy: boolean;
  send: (body: Body4) => Promise<Res4>;
  /** 板の部品が口を直に呼ぶとき（答えは島の画面に映す） */
  api: { me: () => Promise<Res4>; act: (body: Body4) => Promise<Res4> };
  close: () => void;
  open: (board: Board4) => void;
  /** 行き方（画面を閉じて、施設・採集の場所・人・名所への道を引く） */
  onRoute: (to: Goal4) => void;
};

/**
 * 着せ替えの画面に渡すもの（`item` は持ち物の「手に持つ」で選んだ品。無ければ null）。
 * `view` はログインしていない・まだ読めていないとき null（板はログインの1押しか、読み込み中を出す。VU-35）
 */
export type WearScreenProps4 = {
  view: View4 | null;
  item: string | null;
  /** 物語の手順（料理を手に持つ）で、見本に映しておく品。本人が決めるまで着せない。無ければ null */
  suggest?: string | null;
  busy: boolean;
  api: { me: () => Promise<Res4>; act: (body: Body4) => Promise<Res4> };
  close: () => void;
  /**
   * 島を歩く姿（キャラクターの id。あやとの姿なら null）。着せ替えの対象は、この値と同じものにする
   * （歩いているのは自分のキャラクターなのに、着せ替えがあやとの姿、を起こさない。`components/wardrobe/self.ts`）
   */
  self?: string | null;
  /** 歩く姿がまだ決まっていないか（決まるまで、着せ替えはあやとの姿を見せない） */
  selfWait?: boolean;
};

/** 趣味の画面（VU-20〜VU-24。`screens/hobby/Hobby4.tsx`） */
export const HobbyScreen4: ComponentType<HobbyScreenProps4> = HobbyScreen;
/** 着せ替え（VU-34。`/me`・`/tip` と同じ部品。`components/wardrobe/`） */
export const WearScreen4: ComponentType<WearScreenProps4> = GameWear;

/** 物語の層に渡すもの（`Isle4.tsx` が描くたびに作る） */
export type StoryHost4 = {
  /** 遊ぶ人の Ver.4 のくらし（口の `me`。読めていない・ログインしていなければ null）。物語の欄は `view.story` */
  view: View4 | null;
  /** いまの1つ（帯・印・決めるボタン・「いまやること」が読む同じ答え。`story/lead4.ts`） */
  lead: Lead4;
  /** 島の物から頼まれた物語（布を外した名所の「お話の続きを見る」）。替わるたびに、その物語を追い、押したことが必ず画面に出るように動く（`lead4.ts` の `pressOf4`） */
  ask?: { chapter: string } | null;
  /** 主人公の足元（ワールド座標）といる地区。描き手が動き出す前は null */
  pos: { x: number; y: number; district: DistrictId4 } | null;
  /** 全景（引き）か近景（歩く画面）か。会話・帯・印は近景だけで出す */
  mode: Mode;
  /** 決めるボタンが向いている遊び場の鍵（`kitchen`・`inn`・`busstop` など。無ければ null） */
  focus: string | null;
  /** 開いている板（開いていなければ null）。**どの板か**を見るときだけ使う。「前に何か出ているか」は `ui/layer4.ts` の `useStage4` */
  board: Board4 | null;
  /** 場所の ID から場所を引く（`district.ts` の `placeOf`。台本の `go:<ID>` の ID） */
  placeOf: (id: string) => Place4 | null;
  /** 場所の ID か、点（ワールド座標）に、いま主人公が着いているか（遊び場の届く近さ） */
  near: (to: string | readonly [number, number]) => boolean;
  /** 板を開く・閉じる */
  open: (board: Board4) => void;
  close: () => void;
  /**
   * 口へ1操作を送り、返ってきた `me` を島の画面に映す（`story.step` など）。答えをそのまま返す。
   * **物語の操作（`type` が `story.` で始まるもの）が断られたときは、島の画面は断りの字を出さない**（板の頭にも帯にも。
   * 物語の層が自分の言い方で出す。`host4.ts` の `storyOp4`）。ほかの操作の断りは、いままでどおり島の画面が出す
   */
  send: (body: Body4) => Promise<Res4>;
  /**
   * 行き方の足あと（目的地の印に使う）。場所の ID か点（NPC の立ち位置は `keeperStand(def, id)` の点）。
   * null で消す。着いたら消える（いまの G-128 と同じ）。`walk` は、引いたらそのまま歩き出す（「自動で歩く」を押したのと同じ）
   */
  route: (to: string | readonly [number, number] | null, walk?: boolean) => void;
  /**
   * いま島に引いてある行き方の行き先（`host4.ts` の `routing4`。だれが引いた道かを含む。無ければ null）。物語の層は、行き方の一覧から引いた別の道が
   * 着いて消えたとき、帯の手順の印を引き直すのに使う（#1934。台所へ行き方で歩いて着くと、帯「あまいものを拾う」の印も
   * 「自動で歩く」も戻らず、字だけでは進めなかった）
   */
  routing?: string | null;
  /**
   * 「行き方」で頼まれている用事（`errand4.ts`）。あるあいだ、帯は物語でなくこれを出し、押すと `drop` で用事をやめて物語の案内に
   * 戻る。物語の層の引いた道は捨てられ、用事が終わったときに `routing` が null になって引き直す
   */
  errand?: { title: string; text: string; n: string | null; hint: string | null } | null;
  /** いま、道の上を自動で歩いている途中か（「自動で歩く」） */
  walking?: boolean;
  /** 用事をやめる */
  drop?: () => void;
  /** ログインの1枚を開く（ログインしていない人の帯。決定の記録 0139） */
  signIn?: () => void;
  /** 島の上の帯に1行出す（3秒ほどで消える） */
  say: (text: string) => void;
  /**
   * 決めるボタンを借りる（会話を始める「話す」など）。null で島の画面に返す。`here` はその場でしかできない手順（NPC と話す・
   * 行き先で押す）で、近くの住人の「話す」より先に出す（`who` は話す相手。行き方の行き先を先に出すあいだ、顔の小さいボタンにする）。ほか（どこでもできる手順）は、住人のそばでは住人の「話す」が先（#384）。
   * `soon` はその場で1度で済む手順（思い出・受け取る）で、遊び場の外なら「話す」より先
   */
  claim: (action: { label: string; run: () => void; here?: boolean; soon?: boolean; who?: Who } | null) => void;
  /**
   * 物語の板を開いているあいだ、決めるボタンを隠す（true で隠す・false で戻す）。隠しているあいだは、決めるキー
   * （スペース・Enter）でも決めるボタンを走らせない。借りた中身（`claim`）は消さない。effect の片づけで false に戻す
   */
  hideAction: (on: boolean) => void;
};

/* 物語の PR 4 が、この1行を `export { default as StoryLayer4 } from "./story/…";` などに差し替える */
export { default as StoryLayer4 } from "./story/Layer4";
