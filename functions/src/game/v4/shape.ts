/**
 * 島のくらし Ver.4 の**データの形**（`docs/island-game-v4-migration.md` 1章）。
 *
 * - 型は表1-3（人ごとの書類）・表1-6（島の書類）・表1-7（ミニゲームの途中）・
 *   表1-8（デイリー）のまま。置き場の名前は表1-2
 * - 口から辿れるのは Ver.4 の口（`/game/v4/*`。`http.ts` が道の頭だけを見て `http4.ts` へ
 *   渡す。段2）だけ。**切り替えまで、Ver.4 の口はいまの遊ぶ人の書類に書かない**（試しの書類
 *   `gameTrial` にだけ書く）。いまの遊びの口の動きは1つも変えない
 * - 新しい入れ物は3つだけ: 切り替えの目印 `gameConfig/switch`（VM-8）と、
 *   移行の実行の記録 `gameMigration/{実行の番号}`（VM-7）と、切り替えの前の試しの書類
 *   `gameTrial/{接頭辞}_{uid}`（VM-38。段2）
 *
 * 数は `k.gen.ts`（K の写し）だけを使う。ここに書いてある数は版の番号だけ。
 *
 * **firebase の部品を読まない**（`ledger.ts`・`store.ts` を import しない）。移行の下見を、
 * 資格情報も firebase の部品も無いところで回せるようにするため。名前がいまの口と同じことは
 * 見張り（`game_v4_migrate_selftest.mjs` の「名前」）が確かめる
 */

/** データの版（VM-4）。`v` がこれの書類だけが Ver.4 の形 */
export const DATA_VERSION = 4;
/** 前の版（`legacy.from`） */
export const PREV_VERSION = 3;

/**
 * 台帳の接頭辞（VM-1）。**章の島（`GAME_ISLAND`）から切り離して固定する。**
 * 章が変わっても、新しく始める人も、この字で人ごとの書類を引く
 */
export const LEDGER_PREFIX = "balkans";

/** 置き場の名前（表1-2）。いまの口（`store.ts`・`ledger.ts`）と同じ名前 */
export const NAMES = {
  players: "gamePlayers",
  jewels: "jewels",
  islands: "gameIsland",
  shards: "shards",
  listings: "gameListings",
  /** 新: 切り替えの目印の入れ物（書類は `switch` の1件だけ） */
  config: "gameConfig",
  switchDoc: "switch",
  /** 新: 移行の実行の記録。**人を指す字を持たない** */
  migrations: "gameMigration",
  /**
   * 新（段2）: **切り替えの前の試しの書類**（`gameTrial/{接頭辞}_{uid}`。形は人ごとの書類と同じ）。
   * 切り替えの目印が立つまで、Ver.4 の口はあやとと `GAME_TESTERS` の分をここにだけ書く
   * （いまの遊ぶ人の書類 `gamePlayers` に1つも書かない）。移行は読まない・写さない
   */
  trial: "gameTrial",
  /**
   * 新（段12）: **切り替えの前の試しの市場の出品**は `gameTrial/market/gameListings/{id}`
   * （試しの入れ物の下。人ごとの書類 ID は `{接頭辞}_{uid}` なので重ならない）。入れ物の名前を
   * 本番と同じ `gameListings` にして、本番の出品の索引（`firestore.indexes.json`）をそのまま使う。
   * いまの市場の口（`gameListings` を読む）からは見えない
   */
  trialMarket: "market",
  /**
   * 新（段13）: **切り替えの前の試しの島の書類**は `gameTrial/island/gameIsland/{島}`（数え札は
   * その下の `shards/{n}`）。試しの共同クエストの数えと開いたものを、本番の島の書類（いまの共同
   * クエストが読む `gameIsland`）に1つも書かずに試す。目印が `v4` になったあとは口から辿らない
   */
  trialIsland: "island",
} as const;

/**
 * 人ごとの書類の ID（VM-1）。
 * @param {string} uid その人
 * @return {string} `balkans_{uid}`
 */
export function playerDocId(uid: string): string {
  return `${LEDGER_PREFIX}_${uid}`;
}

/* ------------------------------------------------------- 切り替えの目印 */

/** 目印の段（VM-8） */
export type SwitchMode = "v3" | "stop" | "check" | "v4";
const MODES: readonly SwitchMode[] = ["v3", "stop", "check", "v4"];

/** 切り替えの目印 `gameConfig/switch`（VM-8） */
export type SwitchDoc = {
  mode: SwitchMode;
  /** 保守の窓が始まる時刻 T */
  cutoverAt: number | null;
  /** 市場の新しい出品（と種と肥料の販売）を止める時刻 */
  marketStopAt: number | null;
  /** 目印を読めたか。**読めなければ開けない**（表1-9） */
  readable: boolean;
};

/**
 * 目印を読む。**無い・形が違うときは `stop`（保守中）として読む**（表1-9:
 * 目印が読めないときは開けない）。
 * @param {unknown} raw 書類の中身（無ければ undefined）
 * @return {SwitchDoc} 目印
 */
export function switchOf(raw: unknown): SwitchDoc {
  const o = isObj(raw) ? raw : null;
  const mode = o && MODES.includes(o.mode as SwitchMode) ?
    o.mode as SwitchMode : null;
  const at = (x: unknown) =>
    typeof x === "number" && Number.isFinite(x) ? x : null;
  if (!o || !mode) {
    return {mode: "stop", cutoverAt: null, marketStopAt: null,
      readable: false};
  }
  return {mode, cutoverAt: at(o.cutoverAt), marketStopAt: at(o.marketStopAt),
    readable: true};
}

/**
 * Ver.4 の口が、その取引を通してよいか（VM-4・VM-8）。
 * - `v4`: 通す。ただし `v` が 4 でない始めた人の書類は、書かずに保守中
 * - `check`: 運営の操作だけ通す
 * - `v3`・`stop`・読めない: 保守中
 * @param {SwitchDoc} sw 目印
 * @param {boolean} operator 運営の操作か
 * @param {Record<string, unknown> | null} doc 人ごとの書類（読む前なら null）
 * @return {boolean} 通してよいか
 */
export function v4Open(
  sw: SwitchDoc,
  operator: boolean,
  doc: Record<string, unknown> | null,
): boolean {
  if (!sw.readable) return false;
  const modeOk = sw.mode === "v4" || (sw.mode === "check" && operator);
  if (!modeOk) return false;
  if (!doc) return true;
  return typeof doc.made !== "number" || doc.v === DATA_VERSION;
}

/* ------------------------------------------------------- 人ごとの書類 */

/** Ver.4 の趣味（`xp` の鍵。V-C10-1） */
export const HOBBIES4 = ["travel", "cook", "gourmet", "photo", "pet"] as const;
export type Hobby4 = typeof HOBBIES4[number];

/** 趣味を開いた理由（VM-15） */
export type HobbyBy = "switch" | "level" | "choice";

/** 持ち物の鍵（表1-4）: `m:<食材>`・`d:<料理>:<星>`・`v:`・`f:`・`b:` */
export type ItemKey4 = string;
/** 図鑑の鍵（表1-5）: `d:`・`o:`・`l:`・`t:`・`m:`・`r:`・`p:`・`k:` */
export type DexKey4 = string;

/** 旅の持ち帰り（出発のときに決める。V-C01-3） */
export type Haul4 = {items: Record<ItemKey4, number>; coins: number};

/** 出ている旅1件（表1-3 の `trips`） */
export type Trip4 = {
  /** 都市（前の冒険から移した旅は null） */
  city: string | null;
  /** 乗り物の段（前の冒険から移した旅は null） */
  ride: string | null;
  startedAt: number;
  endsAt: number;
  haul: Haul4;
  /**
   * 珍品。前の冒険から移した旅は、移行で決めた品（無ければ null）。新しい旅は null で、当たりは `hit`
   */
  rare: string | null;
  /**
   * 珍品の当たり（新しい旅だけ。段4で足した欄）。出発のときに K-24 で引き、**どの珍品かは受け取るときに**
   * 図鑑に無い品 → 手元に無い品の順で決める（V-E04-1。`travel.ts` の `raresLeft`）。前の冒険から移した旅には無い
   */
  hit?: boolean;
  /**
   * 受け取ったときの旅歩きの経験値。前の冒険から移した旅は、図鑑に初めて載った
   * 上乗せも含めて移行のときに決めた差（VM-16）。**受け取りで上乗せを足し直さない**
   */
  xp: number;
  buff: string | null;
  /** 前の冒険から移した旅（VM-16） */
  old: boolean;
};

/** ペットの様子（表1-3 の `petState`。満腹と病気は U-04 の答えで決まる） */
export type PetState4 = {
  bond: number;
  energy: number;
  energyAt: number;
  care: Record<string, number>;
  tricks: Record<string, number>;
  /** 満腹度（ある時点の値と、その時刻 `fullAt`。時間で減る。K-72。病気の欄は置かない。U-04 のご回答） */
  full?: number;
  fullAt?: number;
};

/** 霧の中の影1つ（V-C06-2。`lm` は画面に返さない） */
export type Shade4 = {
  /** 何の名所か */
  lm: string;
  /** その枠で何回目の影か */
  n: number;
};

/** 人×島の待ち（表1-3 の `local.{島}`） */
export type Local4 = {
  /** 採集ポイント → 使った時刻 */
  points: Record<string, number>;
  /**
   * 採集ポイント → 出る場所の番号（段3で足した欄）。採ったときに、戻ったあと出る場所を決めて書く。
   * 一度も採っていないポイントは書かず、本人と島から決まる始めの場所に出る（`gather.ts`）
   */
  spots?: Record<string, number>;
  /**
   * 美食家で、もう食べた出現（`timetable.ts` の番号）→ いつまで覚えておくか。その店じまいまでで、過ぎた分は次に
   * 食べたときに捨てる（V-C04-12。足した欄。無ければ、まだ食べていない）
   */
  ate?: Record<string, number>;
  /**
   * 【前の版の欄】美食家の席を使った時刻と、席に出ていた料理。いまの版は読まず、前からの書類の中身をそのまま残す
   * （前の版の口へ戻したときに読めるように。決定の記録 0150）。新しい書類には空の入れ物だけを置く
   */
  seats: Record<string, number[]>;
  seatDish?: Record<string, string[]>;
  shots: Record<string, number>;
  /**
   * 影の枠の番号 → 霧の中の影。撮り終えるまで変えない（`photo.ts` の `shadesOf4`。足した欄。無い書類の影は、
   * 本人と島から決まり、次に撮り始めた取引で入る）
   */
  shade?: Record<string, Shade4>;
};

/** ミニゲームの途中（表1-7） */
export type Play4 = {
  id: string;
  startedAt: number;
  /** 乱数のもと。**画面に返さない** */
  seed: number;
  /** 始めたときに決めた中身。正しい項目と対象の正体は返さない */
  plan: Record<string, unknown>;
  steps: {i: number; input: unknown; judge: string; at: number}[];
  shownAt: number | null;
  /** いちど出した段の番号（引っ込めたあとに遅れて届いた入力を見分ける。足した欄。無い書類は、まだ出していない） */
  called?: number;
  /** 始めたときに使ったものの控え。返さない */
  paid: Record<string, unknown>;
};

/** デイリー1件（表1-8） */
export type DailyTask4 = {
  id: string;
  type: string;
  /**
   * 種類の別（採集は `pick`・`shake`、ほかは null）。**対象はここに書かない**（`on` に書く）。前の版の口は
   * この欄で進みを数えるので、前の版へ戻した日も、作った依頼がそのまま進む（V-F01-6）
   */
  target: string | null;
  /**
   * 名指しした対象の鍵（`m:tomato`・`t:skopje`・`d:…`・`o:…`・`l:…`。ペットは
   * `p:<子>:<世話>`）。2026-12-23 より前に作った依頼には無い（決定の記録 0126。
   * 読むのは `daily.ts` の `askOf4` だけ）
   */
  on?: string;
  /**
   * 食事の依頼が名指しする通り（`STREETS4` の id か、どの通りでもよい `any`。V-G02-6・
   * V-G02-9）。`on` に書かないのは、前の画面と前の版の口が `on` を料理の鍵として読むため（無ければ、種類だけの依頼として進む）
   */
  street?: string;
  need: number;
  n: number;
  done: number | null;
  op: string | null;
};

/** 操作の控え（VM-25: 前の版の操作は `old` を付けて `got` を持たない） */
export type OpRecord4 = {op: string; got?: unknown; old?: boolean};

/** 人ごとの書類 `gamePlayers/{接頭辞}_{uid}`（表1-3） */
export type Life4 = {
  island: string;
  uid: string;
  made: number;
  v: number;
  rev: number;
  updatedAt: number;
  ops: OpRecord4[];
  jewelDebt?: number;
  starterAt: number;
  legacy?: Record<string, unknown>;
  pre?: Record<string, unknown>;
  residentXp: number;
  xp: Record<Hobby4, number>;
  hobbies: Partial<Record<Hobby4, {at: number; by: HobbyBy}>>;
  recipes: string[];
  dex: Record<DexKey4, number>;
  best: Record<DexKey4, number>;
  fails: Record<string, number>;
  seen: DexKey4[];
  cooked: Record<string, number>;
  /** `r` は傾き（度）、`f` は左右の反転。前からの書類には無い（無ければ 0・返さない） */
  wear: {item: DexKey4 | null; x: number; y: number; s: number;
    r?: number; f?: boolean;
    pet: string | null};
  pets: string[];
  petState: Record<string, PetState4>;
  /** 珍品の手元の数（売る・出すと減る。見つけた記録は `dex` の `r:`。V-E04-2） */
  rares: Record<string, number>;
  decks: Record<string, {seed: number; drawn: number; count: number}>;
  /**
   * 【暫定】導入クエスト（V-G01-2）。`done` は終えた手順 → 時刻、`seen` は手順の行動を
   * した回数（先にやってあった手順を、出たときにすぐ済みにするため。段2で足した欄）
   */
  intro: {done: Record<string, number>; seen?: Record<string, number>};
  /**
   * 物語の記録（VS-23）。`done` は手順・章を終えた時刻。`items` は、始めた中身の物語の id（レシピ屋で買った・
   * 迎えた・布を外した順。`items.ts`。決定の記録 0092 で足した欄。無ければ空）
   */
  story: {done: Record<string, number>; items?: string[]};
  coins: number;
  bag: Record<ItemKey4, number>;
  bagAt: Record<ItemKey4, number>;
  stamina: {v: number; at: number};
  /**
   * 島の休む場所で休み始めた時刻（V-D03-4・K-75。休んでいなければ欄を置かない）。休んでいるあいだは、
   * スタミナを読むときに休む速さを足す（`stamina.ts`。表8-2 で読み方を決めた欄）
   */
  rest?: {at: number};
  trips: Record<string, Trip4>;
  edit: {queue: {key: ItemKey4; at: number}[];
    lanes: Record<string, {key: ItemKey4; startedAt: number; endsAt: number}>;
    done: {key: ItemKey4; at: number}[];
    /**
     * 進める分の残り（ms。時間短縮。処理中の枠が無いあいだだけ残る。段8で足した欄。無ければ 0）
     */
    boost?: number;
    /** 付せんの特典を付けた日と、その日に付けた回数（K-73。段8で足した欄） */
    tip?: {day: string; n: number};
    /**
     * まだ使っていない付せんの特典（貼ったゲームの日）。決定の記録 0138 の前の版が、編集所が空のときに
     * 取り置いた1回分。いまは新しく書かないが、持っている人の分は、次に入れた素材の全部に使う（V-A06-4）
     */
    sweep?: string;
    /** 付せんの特典で仕上がり、まだ受け取っていない分の時刻と本数（受け取ると消える） */
    swept?: {at: number; n: number};
    /**
     * 決定の記録 0138 の前の版の付せんの口が書いた印（ゲームの日 → その日に貼った数）。いまは書かない。
     * 残っている分は取引の頭で特典に換え、過ぎた日の分は消す（段8で足した欄）
     */
    tips?: Record<string, number>};
  /** 効いているバフ。`early` は、なに食べよで早く来た1軒（`gourmet.ts` の `callEat4`） */
  buffs: Record<string, {at: number; left: number; trip: string | null;
    early?: {id: string; street: string; openAt: number; closeAt: number}}>;
  /** ミニゲームの途中。クッキングはコンロの番号ごと（`play.cook.<コンロの番号>`。表1-7・V-C03-8） */
  play: {cook?: Record<string, Play4>; gourmet?: Play4; photo?: Play4};
  local: Record<string, Local4>;
  /**
   * 訪ねている前の章の島（V-G04-5。`chapter.ts` の `pastIslands4` に在る島だけを読む。いまの章の
   * 島に居るあいだは欄を置かない）。訪ねているあいだの店・名所・採集・数えはその島、施設はいまの
   * 章の島（`serve.ts` の `awayWorld4`。表8-10 で足した欄）
   */
  away?: string;
  daily?: {
    day: string;
    at: number;
    tasks: DailyTask4[];
    /** 最後に別の依頼へ替えた時刻（V-G02-9。`swapDaily4`） */
    swapped?: number;
    /** 出した対象と、出した日（新しい順。同じ対象を続けて出さない。V-G02-6。`daily.ts`） */
    recent?: {on: string; day: string}[];
  };
  /**
   * 美食家で、のぞいて見かけた料理 → はじめて見かけた時刻（V-C04-13・V-E03-1。足した欄。無ければ空）。図鑑の
   * 「載った数」には入れない
   */
  met?: Record<string, number>;
  /** 美食家で、料理ごとに直近に解いた問題（古い順。K-36 の `avoidRecent` 件まで。段6で足した欄） */
  quizRecent?: Record<string, string[]>;
  /** 名所写真家で、名所ごとに、もう撮った光（朝・雪・夕やけ・夜・昼。`photo.ts` の `LIGHTS4`。V-C06-2。無ければ空） */
  lights?: Record<string, string[]>;
  playDay?: {day: string; n: number};
  stall: {day: string; n: number; sold: number; coins: number};
  ads?: unknown;
  adTicket?: unknown;
};

/** 島の書類 `gameIsland/{島}`（表1-6） */
export type Island4 = {
  island: string;
  first?: number | null;
  rolledAt?: number;
  /** 数えの種類（V-F01-2）→ 回数 */
  counts: Record<Count4, number>;
  /**
   * 料理 → 皿数。移行が写した記録で、Ver.4 は読まず、書き足さない（料理ごとの数は数え札の `plays`。
   * 決定の記録 0126）
   */
  cooks?: Record<string, number>;
  /** 施設・名所 → 開いた時刻。一度書いたら動かさない */
  open: Record<string, number>;
  base: Record<string, Record<string, number>>;
  people: Record<string, number>;
  /** 計画 → 量を最後に決めた・軽くしたときの人数（`coop.ts` の `ease4`） */
  crowd?: Record<string, number>;
  /** 建設中の名所 → 点と、建つ量（`coop.ts` の `Work4`。0126 で足した欄） */
  works?: Record<string, {n: number; need: number}>;
  /** 名所にどこまで入れたか（遊びの種類と対象の鍵 → 回数。`coop.ts`） */
  seen?: Record<string, number>;
  v: number;
  legacy?: Record<string, unknown>;
  pre?: Record<string, unknown> | null;
};

/** 共同クエストの数えの種類（V-F01-2・表1-6） */
export const COUNTS4 =
  ["cook", "trip", "dine", "shot", "gather", "edit"] as const;
export type Count4 = typeof COUNTS4[number];

/* ------------------------------------------------------- 読み手（VM-5） */

/**
 * 値が素のオブジェクトか。
 * @param {unknown} v 値
 * @return {boolean} そうなら true
 */
export function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
