/**
 * **島のくらし Ver.4 の口（`/island-api/game/v4/*`）と話す。**（#1763）
 *
 * 口は `functions/src/game/v4/http4.ts`。読み出し（`GET /game/v4/me`）と操作（`POST /game/v4/act`）の2つだけで、
 * あとの段の遊び（採集・旅歩き・クッキング・美食家・名所写真家）も、操作の `type` を足すだけでこの2つに乗る。
 * 切り替えの目印（`gameConfig/switch`）が立つまでは、運営とテスターだけが通れて、書く先は試しの書類（`gameTrial`）。
 *
 * 画面は「何をしたいか」と操作の番号（`op`）だけを送る。届かなかったときのやり直しは同じ番号で送る
 * （口は同じ番号の2度目に前の答えを返す。G-92）。合言葉はほかの口と同じ `authorization: Bearer <ID トークン>`。
 */

import { API_BASE } from "@/lib/api";
import { newOp } from "../api";
import { syncClock4 } from "./clock4";
import { makeLost4, seeks4, type Settled4 } from "./lost4";
import type { PlaceId4 } from "./district";
import type { Why4 as ServerWhy4 } from "../../../../functions/src/game/v4/why4";

/** 趣味（Ver.4 の5つ） */
export type Hobby4 = "travel" | "cook" | "gourmet" | "photo" | "pet";

/** 口が返す形（`engine.ts` の `view4`） */
export type View4 = {
  place: "trial" | "live";
  /** 口の時計の、いま（画面の時計を合わせる。`clock4.ts`。前の口は返さない） */
  now?: number;
  day: string;
  coins: number;
  /** `nextAt` は次の1つが戻る時刻（満タンなら null）。`restAt` は島の休む場所で休み始めた時刻（休んでいなければ null） */
  stamina: { v: number; max: number; nextAt: number | null; restAt?: number | null };
  resident: { level: number; xp: number; into: number; need: number; nextCoins: number };
  next: { what: Hobby4 | "choice"; level: number; xpLeft: number } | null;
  hobbies: { id: Hobby4; open: boolean; by: string | null; level: number }[];
  choice: Hobby4[];
  intro: {
    done: number;
    total: number;
    step: { ev: string; label: string; xp: number; stage: number; reachable: boolean; n: number; need: number } | null;
  };
  /** 名指しできるもの（`daily.ts` の `asks4`。前の口は返さない） */
  asks?: Asks4;
  daily: {
    day: string;
    reward: { coins: number; xp: number };
    tasks: Task4[];
  };
  /** 島の発展（`coop.ts` の `coopView4`。画面は `screens/hobby/tidy4.ts` でそろえてから読む） */
  coop?: Coop4;
  /** 基本採集（`gather.ts` の `gatherView`。段3） */
  gather: Gather4;
  /** 旅歩き（`travel.ts` の `travelView`。段4） */
  travel: Travel4;
  /** キャラクターを持つか（書類があるかだけ。書類の道や名前は返さない。`engine.ts` の `view4`。#1810） */
  card?: boolean;
  /** 試しの書類のときだけ（押せる行動の並び） */
  trial?: { events: string[] } | null;
  /** 物語（`story.ts` の `storyView`。物語の部品が入る前の口は返さない） */
  story?: Story4;
  /** レシピ屋の3つの棚（`shelf.ts` の `shelfView4`。決定の記録 0092。閉じた趣味の棚は空） */
  shelf?: Shelf4;
  /** 島民レベルの表（1 から、いまのレベルの5つ先まで。`level.ts` の `levelRows4`。VU-27） */
  levels?: LevelRow4[];
  /** 持ち物（全種類を1つの欄で。新しく手に入れた順。`bagview.ts` の `bagView4`。VU-31） */
  bag?: { items: BagItem4[] };
  /**
   * 施設が使えるか（`functions/src/game/v4/places4.ts`）。画面は自分で判定せず、`places4.ts` の `openOf4` で読む。
   * 前の口は返さない（「まだ分からない」として扱い、錠も「使える」も出さない）
   */
  places?: Record<PlaceId4, PlaceOpen4>;
  /**
   * くらしの中身が次に替わる時刻（口の時計。`engine.ts` の `Part4.next` のいちばん早いもの。待っているものが無ければ null）。
   * この時刻に読み直す。前の口は返さない
   */
  nextAt?: number | null;
};

/** デイリー依頼の種類（`daily.ts` の `DailyType`。数値の表 K-07 の鍵） */
export type DailyType4 = "gather" | "trip" | "cook" | "dine" | "photo" | "edit" | "pet";
/** 名指しの種類（売る・食べるは、物語の手順だけにある。`daily.ts` の `StepAsk4`） */
export type AskType4 = DailyType4 | "sell" | "eat";

/** 名指しの依頼1つ（`daily.ts` の `Ask4`・`StepAsk4`。対象の鍵 `on` は `name4.ts` が名前と絵にする） */
export type Ask4 = { type: AskType4; on: string; verb?: "pick" | "shake" | "dig"; care?: string };

/** いま名指しできるもの: 種類ごとの対象の鍵と、物語の手順の行動ごとの対象 */
export type Asks4 = { can: Partial<Record<AskKind4, string[]>>; ev: Record<string, Ask4> };
export type AskKind4 = "pick" | "shake" | "trip" | "cook" | "dine" | "photo" | "edit" | "pet";

/** デイリーの依頼1件（前の口は `on` を返さない。`target` は前の画面のための種類の別） */
export type Task4 = Partial<Ask4> & { id: string; type: DailyType4; target: string | null; need: number; n: number; done: boolean };

/** 建設中の名所1軒（`coop.ts` の `CoopPlot4`。`likes` は、いちばん進む遊びの対象の鍵。`shot` は撮るとよく進む名所） */
export type Plot4 = { id: string; name: string; have: number; need: number; likes: string[]; shot: string | null };

/** 数えの種類（`shape.ts` の `Count4`） */
export type Count4 = "cook" | "trip" | "dine" | "shot" | "gather" | "edit";

/** 島の発展の1行（`coop.ts` の `CoopRow4`） */
export type CoopRow4 = {
  kind: "landmark" | "tripSlot" | "stove" | "editSlot";
  hobby?: Hobby4;
  now: number;
  next: number | null;
  max?: number;
  ratio: number;
  have?: number;
  need?: number;
  by: Count4[];
  /** 名所の行の、いちばん進んだ1軒（`plots` を返さない前の口だけのために読む） */
  plot?: { id: string; name: string } | null;
};

/** 島の発展の欄（`plots` は建設中の名所。前の口は返さない） */
export type Coop4 = { rows: CoopRow4[]; plots?: Plot4[] };

/** 操作1回で、建設中の名所がどれだけ進んだか（`coop.ts` の `questGains4`。`got.quest`。並びは板と同じ） */
export type Quest4 = { id: string; add: number; hot: boolean };

/** 施設1つの答え。使えないときは、始めれば使える趣味と、それが開く島民レベル */
export type PlaceOpen4 = { open: true } | { open: false; hobby: Hobby4; level: number };

/** レシピ屋の棚（`shelf.ts` の `ShelfView4`）。買うと中身の物語が始まる */
export type Shelf4 = {
  cook: { id: string; level: number; price: number }[];
  travel: { id: string; name: string; level: number; price: number }[];
  /** 美食家の料理（`photo` は料理の写真。料理の記録に絵の無い料理も、これで棚に並ぶ） */
  gourmet: { id: string; name: string; city: string; rarity: string; level: number; price: number; photo?: string; street?: string; /** 通りの店で見かけた料理か（V-C04-13。前の口は返さない） */ met?: boolean }[];
  /** 買って、まだ受け取っていない料理（準備中の行の名前と絵。前の口は返さない） */
  gourmetBought?: { id: string; name: string; photo: string; street?: string }[];
};

/** 島民レベルの画面の「使えるようになる機能」の鍵（`level.ts` の `Feature4`） */
export type Feature4 =
  | "gather" | "book" | "wear" | "store" | "recipe" | "market"
  | "rest" | "edit" | "daily" | "buffs" | "pet-wear";

/** 島民レベルの表の1行（`level.ts` の `LevelRow4`）。端末で式を組み直さない */
export type LevelRow4 = {
  level: number;
  /** そのレベルで開く趣味 */
  hobbies: Hobby4[];
  /** 選ぶ段なら "one"（選んだ1つ・選ぶ前は候補）・残りの1つなら "other" */
  pick: "one" | "other" | null;
  /** 使えるようになる機能（`level.ts` の `FEATURES4`。物語の順。VU-65） */
  features: Feature4[];
  /** スタミナの上限（前 → 後） */
  stamina: { from: number; to: number };
  /** 上がったときのコイン */
  coins: number;
  /** そのレベルへ上がるのに要る経験値 */
  need: number;
};

/** 持ち物の種類の札（すべては端末が足す） */
export type BagTab4 = "food" | "dish" | "media" | "rare" | "tool";

/** 持ち物の1つ（`bagview.ts` の `BagItem4`） */
export type BagItem4 = {
  key: string;
  tab: BagTab4;
  id: string;
  star: number;
  n: number;
  /** 手に入れた時刻（並びの順） */
  at: number;
  name?: string;
  /** 動画・写真の素材の絵と配信 */
  media?: { photo: string; card: boolean; v: string; date: string; mark: "video" | "camera" };
  /** 珍品の絵の鍵（絵の表に無い新しい珍品） */
  rareArt?: string | null;
  /** どこで手に入れたか（都市・配信の日付。珍品は、配信でそこであったことの1行 `line` も。V-E04-3） */
  from?: { city?: string; src?: { date: string; v: string }; line?: string };
  /** 手に持てる品なら、着せ替えの品の鍵 */
  hold?: string;
};

/** 物語の章のいまの手順（`story.ts` の `StoryStep4`） */
export type StoryStep4 = {
  chapter: string;
  step: string;
  /** 待つ手順なら、待ちの締め切りの時刻（サーバーの時計） */
  until: number | null;
  /** 導入クエストの手順なら、その進み（料理を40回作るの「12/40」） */
  progress?: { n: number; need: number };
  /** 3択の問いなら、選択肢（正解は返らない） */
  choices?: string[];
  /** 品をそろえる手順なら、要る食材ごとの数・持っている数・手に入れ方（`story.ts` の `OwnNeed4`。古い口は返さない） */
  needs?: { food: string; n: number; have: number; at: string[]; city?: string; level?: number; trip?: string }[];
  /** 買った中身の物語なら、終えるまでに残っている手順の数（いまの手順を含む。古い口は返さない） */
  left?: number;
  /** 名所の物語で、終えてもまだ撮れないなら、その訳（名所写真家を始めていない・レベルが届いていない。`story.ts` の `later`） */
  later?: "start" | "level";
};

/** 物語の欄（`story.ts` の `StoryView4`） */
export type Story4 = {
  /** いまのメインの章（最後の話まで終えていれば null） */
  chapter: string | null;
  /** その章が始まっているか（段の趣味が開いていなければ false） */
  ready: boolean;
  /** 始まっていなければ、段の趣味が開く島民レベル */
  level: number | null;
  /** いまのメインの章のいまの手順 */
  step: StoryStep4 | null;
  /** 「つぎの趣味を選ぶ」が島民レベルを待っているなら、選べるようになる島民レベル（決定の記録 0102。古い口は返さない） */
  chooseAt?: number | null;
  /** 島民レベルを待っているなら、届くまでにあといくつの島民経験値が要るか（古い口は返さない） */
  left?: number | null;
  /** 始まっていて、まだ終えていない章（パンを含む）と、それぞれのいまの手順 */
  open: StoryStep4[];
  /** 終えた章 */
  done: string[];
  /** 始めた中身の物語（`<種類>:<中身の id>`。始めた順。決定の記録 0092） */
  items?: string[];
  /**
   * 出した「初めて起きたときの1行」の名前（VS-26。`story.ts` の `TIP_NAMES` のうち記録のあるもの）。
   * 1行を出したら `{type: "story.tip", tip}` を1回送る（1人1回。端末をまたいで守る）
   */
  tips: string[];
  /**
   * **追う物語**（端末に保存した選び。口は返さない。`story/follow.ts` の `withFollow` が島の画面で足す）。
   * 始まっている物語のうち、帯・印・決めるボタンが指す1つ
   */
  follow?: string | null;
};

/** 「初めて起きたときの1行」を出したと書いた結果（`story.ts` の `Tipped4`。`got.tip`） */
export type Tipped4 = {
  tip: string;
  at: number;
  /** この操作で初めて書いたか（前に書いてあれば false で、何も変わらない） */
  first: boolean;
};

/** 物語の手順を1つ進めた結果（`story.ts` の `Stepped4`。`got.story`） */
export type Stepped4 = {
  chapter: string;
  step: string;
  recipe?: string;
  finished: boolean;
  sealed: string[];
};

/** 採集ポイントの種類（拾う・揺する。揺するの中に掘るがある） */
export type PointKind4 = "pick" | "shake";

/** 基本採集の欄（出ているポイントだけ。戻るのを待っているものは数と時刻だけ） */
export type Gather4 = {
  points: { id: string; kind: PointKind4; spot: number; food: string; verb: "pick" | "shake" | "dig"; cost: number }[];
  spots: Record<PointKind4, number>;
  waiting: Record<PointKind4, { n: number; nextAt: number | null }>;
  canShake: boolean;
  have: Record<string, number>;
};

/** 乗り物の4段（K-21。短い順） */
export type Ride4 = "walk" | "bus" | "mini" | "flix";

/** 旅歩きの欄（都市・乗り物・かかる時間と、出ている旅の帰る時刻だけ。持ち帰る数・確率・山札の種は返らない） */
export type Travel4 = {
  level: number;
  slots: number;
  trips: { slot: string; city: string | null; ride: string | null; startedAt: number; endsAt: number; ready: boolean; old: boolean }[];
  /** `open` は行けるか（習熟度が届き、持っている）。`owned` は持っているか（レシピ屋で買って物語を終えた。決定の記録 0092） */
  cities: { id: string; name: string; lv: number; open: boolean; owned?: boolean; rares: { have: number; of: number } }[];
  rides: { id: Ride4; name: string; min: number; lv: number; open: boolean }[];
  /** 決まりの表（`content/game.ts`）に無い、都市でしか出ない素材と新しい珍品の名前（珍品の絵が無ければ `art` は null） */
  names?: { foods: Record<string, string>; rares: Record<string, { name: string; art: string | null }> };
};

/** 受け取ったもの（`travel.ts` の `Received`。珍品が先） */
export type Received4 = {
  rare: string | null;
  slot: string;
  city: string | null;
  ride: string | null;
  items: Record<string, number>;
  coins: number;
  xp: number;
  firstCity: boolean;
  level: { from: number; to: number };
  opened: { cities: string[]; rides: Ride4[] };
};

/** 採れたもの（`gather.ts` の `Gathered`） */
export type Gathered4 = {
  point: string;
  kind: PointKind4;
  food: string;
  verb: "pick" | "shake" | "dig";
  n: number;
  stamina: number;
};

/** 1つの操作で進んだもの（`engine.ts` の `Progress4`） */
export type Progress4 = {
  intro: string[];
  daily: string[];
  xp: number;
  levels: number[];
  coins: number;
  unlocked: Hobby4[];
  /** 終えた話の報酬（第8話から先。VS-27） */
  chapter?: { id: string; xp: number; coins: number };
};

/**
 * 断られた理由。綴りは口の表（`functions/src/game/v4/why4.ts`）が正で、写さずに型だけ読む。`sending` は画面だけの理由
 * （前の操作をまだ送っているので、送らなかった）
 */
export type Why4 = ServerWhy4 | "sending";

/** 操作の結果 */
export type Got4 = { progress?: Progress4 } & Record<string, unknown>;

export type Res4 =
  | { ok: true; me: View4; got?: Got4; landed?: Record<string, Got4>; /** 返事が消えていた操作の、分かったこと（`me` のときだけ。`lost4.ts`） */ settled?: Settled4<Body4>[] }
  | { ok: false; why: Why4; me?: View4 };

/** 送る中身（`op` は付けて送る） */
export type Body4 = { type: string } & Record<string, unknown>;

type Token = () => Promise<string | null>;

/** 返事の消えた操作の控え（面を移っても残す。人ごとに分ける） */
const LOST = makeLost4();

const WAIT_MS = 12000;
const RETRY_MS = [700, 2000];

/** 合言葉を待つ上限を付ける（電波の谷では、合言葉の取り直しも返ってこない。待ち続けると、やり直しにも進めない） */
function within<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((ok, no) => {
    const timer = setTimeout(() => no(new Error("timeout")), ms);
    p.then(ok, no).finally(() => clearTimeout(timer));
  });
}

async function call(path: string, init: RequestInit, token: Token): Promise<{ status: number; body: Res4 | null }> {
  const t = await within(token(), WAIT_MS);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), WAIT_MS);
  const sent = Date.now();
  try {
    const res = await fetch(`${API_BASE}/game/v4${path}`, {
      ...init,
      signal: ctl.signal,
      headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) },
    });
    let body: Res4 | null = null;
    try {
      body = (await res.json()) as Res4;
      syncClock4(body?.me?.now, sent, Date.now());
    } catch {
      body = null;
    }
    return { status: res.status, body };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 答えを読む。5xx と届かなかったときは、同じ中身（同じ操作の番号）でやり直す。
 * @param send 送る
 * @return 答え
 */
async function withRetry(send: () => Promise<{ status: number; body: Res4 | null }>): Promise<Res4> {
  for (let i = 0; ; i++) {
    try {
      const r = await send();
      /* 理由つきで断られた（保守中の 503 を含む）か、答えた。中身の無い 5xx だけやり直す */
      if (r.body && (r.status < 500 || r.body.ok === false)) return r.body;
    } catch {
      /* 届かなかった。やり直す */
    }
    if (i >= RETRY_MS.length) return { ok: false, why: "down" };
    await new Promise((ok) => setTimeout(ok, RETRY_MS[i]));
  }
}

/** Ver.4 の口 */
export type Api4 = {
  me(): Promise<Res4>;
  act(body: Body4): Promise<Res4>;
};

/**
 * 本物の口。
 * @param token 合言葉（押すたびに取り直す）。取れなかったときは投げる（届かなかったのと同じにやり直す。null は合言葉なしで聞く）
 * @param who いまログインしている人（返事の消えた操作の控えを、人ごとに分ける。`lost4.ts`）
 * @return 口
 */
export function realApi4(token: Token, who: () => string = () => ""): Api4 {
  return {
    me: async () => {
      const id = who();
      const ops = LOST.ask(id);
      const r = await withRetry(() => call(ops.length ? `/me?ops=${ops.join(",")}` : "/me", { method: "GET" }, token));
      if (!r.ok || !ops.length) return r;
      return { ...r, settled: LOST.heard(id, ops, r.landed, Date.now()) as Settled4<Body4>[] };
    },
    act: async (body) => {
      const id = who();
      const op = LOST.op(id, body, newOp, Date.now());
      /* `named`: 依頼を対象の名前で見せている画面の印。無い操作（前の画面）は、口がデイリーを種類だけで数える（`engine.ts` の `NAMED_MARK4`） */
      const send = () => withRetry(() => call("/act", { method: "POST", body: JSON.stringify({ ...body, op, named: 1 }) }, token));
      let r = await send();
      /* 押した人は、まだこの画面で待っている。つながっていれば、済んだかを聞いて中身をいつもの画面へ返し、届いていなければ
         同じ番号で1回だけ送り直す（`lost4.ts` の `seeks4`） */
      if (!r.ok && r.why === "down" && seeks4(body.type)) {
        const m = await call(`/me?ops=${op}`, { method: "GET" }, token).then((x) => x.body, () => null);
        if (m?.ok) r = m.landed?.[op] ? { ok: true, me: m.me, got: m.landed[op] } : await send();
      }
      LOST.sent(id, body, op, !r.ok && r.why === "down", Date.now());
      return r;
    },
  };
}
