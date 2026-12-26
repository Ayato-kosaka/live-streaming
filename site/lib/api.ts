/**
 * 島の「動くところ」の読み書き。
 * Firestore へは直接触らず、Cloud Functions(/island-api)経由にしている。
 * こうしておくと Firestore のセキュリティルールを変えずに済むし、
 * 連投制限やモデレーションもサーバー側でまとめて掛けられる。
 */

import type { AskEnv } from "./ask";

export const API_BASE = "/island-api";

export type IslandStats = {
  streams: number;
  streamDays: number;
  comments: number;
  people: number;
  countries: number;
  recipes: number;
  since: string;
  updatedAt: string;
  /**
   * 直近の配信5本（新しい順）。
   *
   * **鍵は `video_id`。** ここは長らく `videoId` と書いてあったが、
   * 入れているのは BigQuery の `SELECT AS STRUCT video_id, ...` を
   * そのまま焼いた形（`python/island_daily_stats.py`）で、**本番は
   * ずっと `video_id` を返している。** 誰も読んでいなかったので気づかれず、
   * 最初に読んだ画面が `undefined` の動画IDでサムネイルを引くところだった。
   */
  latest?: { video_id: string; title: string; date: string }[];
  activeFriends?: number;
};

/**
 * 島に名前を出すと決めた住人。何もしていない人はここに出てこない。
 *
 * **チャンネルIDも uid も返らない**（#133）。この一覧に載る条件は
 * 「名前か顔を出してよい」であって、「チャンネルを教えてよい」でも
 * 「島のどこで何をしたかを突き合わせてよい」でもない。
 *
 * - `icon` … キャラクターの絵。**サーバーが図鑑で引いた答え**。
 *   前はチャンネルIDが返ってきて、こちら側で `content/residents.ts` の
 *   `channel` と突き合わせていた（`lib/liveStats.tsx`）。引き当ての正は
 *   本番の図鑑（`docs/island-db.md` 3.3）なので、引くのは向こうにした
 * - `here` … 「いま島にいる人」（`lib/here.ts`）を突き合わせる鍵。
 *   uid を潰した字で、**逆は引けない**。居場所（`islandHere/{uid}`）の
 *   書類IDを同じように潰して突き合わせる（`lib/hereRest.ts`）
 * - `uid` … **サーバーからは来ない。** `lib/liveStats.tsx` が、
 *   **見ている本人の行にだけ**手元の uid を入れ直す。他人の行には
 *   `here` の字が入る（突き合わせの鍵として使うだけ）
 */
export type ResidentShow = {
  /** 「いま島にいる人」の突き合わせ鍵（uid を潰した16字） */
  here: string;
  /** キャラクターの絵の id。図鑑に結ばれていない人は無い */
  icon?: string | null;
  name?: string | null;
  photo?: string | null;
  /** **サーバーは返さない。** `lib/liveStats.tsx` が入れる（上の説明） */
  uid?: string;
};

/**
 * 北欧旅の、日付で言える事実。
 *
 * **旅の終わりは、旅の途中に起きる。** そのときあやとはヒッチハイクの
 * 途中にいて、Git を編集して commit して Hosting を手で起動する、は回らない
 * （`docs/nordic-depart.md`）。だから着いた日はここから届く。
 */
export type NordicFacts = {
  /** ストックホルムに着いた日(YYYY-MM-DD)。着くまでは無い */
  arrivedOn?: string;
  /**
   * 旅が終わった日(YYYY-MM-DD)。**着いた日とは別。**
   *
   * あやとの言葉（2026-09-06）「ストックホルム出るまでが北欧旅です」。
   * 9月20日に着いて、そこから7泊して27日に発つ。着いた日で終わらせると、
   * いちばん長い滞在がまるごと「もう行ってきた」になる。
   */
  endedOn?: string;
};

export type IslandState = {
  /* `current`（いまどこ・島だより・島の景色）は口が返しても読まない（#1278）。居場所は滞在の表
     （`content/stays.ts`）が持つ。型に置くと、また誰かが読みはじめる */
  stats?: Partial<IslandStats>;
  residents?: ResidentShow[];
  /**
   * 「一緒にいた日数」（#91）。**キャラクターの書類ID -> 日数。**
   *
   * 毎晩 BigQuery から数え直して `islandChannels` に入っているものを、
   * 図鑑の並び（`islandCharacter` の書類ID）へ移し替えて返す。
   * **鍵はチャンネルIDではない。** 図鑑がもともと見せている「この絵の人」
   * より細かいものを、公開の口から出さないため。
   *
   * **読めなかったときは `null`。** 欄が無いのと `{}` は「読めた上で
   * 1人も数が無い」なので、落ちた回と見分けがつかない（#115）。
   * **画面はこれを次に開いたときのために控える。その場では差し替えない**
   * （`lib/residentDays.ts` に理由）。
   */
  residentDays?: Record<string, number> | null;
  nordic?: NordicFacts;
  /**
   * 字の長さの上限。**正はサーバー（`functions/src/islandApi.ts`）。**
   *
   * 画面はここの数字を1つも持たない。長いあいだ `Notes.tsx` が
   * `const MAX = 120;` に「サーバー側の `MAX_NOTE_LEN` と同じ」と
   * 書き添えて持っていたが、**同じ事実が2か所に在って、ずれても
   * 赤くなるものが無い**形だった（島じゅうに15か所。`docs/island-db.md`）。
   *
   * **まだ届いていないあいだは `undefined`。** そのときは入力欄に
   * 上限を付けない——**付ける数字をこちらで決めると、2か所に戻る。**
   * 上限そのものはサーバーが必ずかけるので、ここは親切でしかない。
   */
  limits?: Partial<IslandLimits>;
  /**
   * 持たせている料理（決定の記録 0057）。**キャラクターの書類ID -> 料理と位置。**
   * 絵には焼いていないので、島・図鑑・`/me`・カードはこれを見て絵の上に重ねる。
   * 読むのは `lib/liveStats.tsx` の `useHeld` だけ（`lib/held.ts` の `heldOf` を通す）。
   * 読めなかったときは `null`、持っている人が居なければ `{}`。
   */
  held?: Record<string, unknown> | null;
  /**
   * Ver.4 の着せ替え（手に持つ品と、連れて歩く子。V-A03-1・決定の記録 0139）。**キャラクターの書類ID -> `{item, pet}`。**
   * 品か子のある人だけ。島に立つ住人が見る。読むのは `lib/liveStats.tsx` の `useWorn` だけ（`lib/held.ts` の `wearOf` を通す）。
   * 前の口・読めなかったときは無い
   */
  wear4?: Record<string, unknown> | null;
  /**
   * 応援所の上に出す、いまの目標の名前と使いみち（決定の記録 0050）。
   * 正は貯金箱の目標の行（机で書く）。目標が無い・古い口では無い
   */
  fundGoal?: { label: string; use?: string } | null;
};

/** 字の長さの上限。**この型は欄の名前を決めるだけで、値は持たない。** */
export type IslandLimits = {
  /** 付箋の本文 */
  note: number;
  /** 付箋への返信 */
  reply: number;
  /** 島に出す名前 */
  name: number;
  /** 付箋に貼るリンク */
  link: number;
  /** 島の投げ銭の1回のいちばん小さい額（円）。入力欄の初期値もこれ（#1405） */
  tipYenMin: number;
  /** 島の投げ銭の1回のいちばん大きい額（円）。あやとの決めではなく Stripe の1回の上限 */
  tipYenMax: number;
  /** 島の投げ銭のメッセージの字数 */
  tipMessageMax: number;
  /** 島の投げ銭に添えるキャラクターの希望の字数（決定の記録 0050） */
  tipWishMax: number;
};

/** 端末ごとの ID。1人1票と連投制限のために使う（ログインはしない）。 */
export function clientId(): string {
  if (typeof window === "undefined") return "";
  const KEY = "ayato-island-cid";
  try {
    let v = localStorage.getItem(KEY);
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem(KEY, v);
    }
    return v;
  } catch {
    return "anon";
  }
}

/** ログインしている人の合言葉。付いていればサーバー側が本人として扱う。 */
const auth = (token?: string | null): Record<string, string> =>
  token ? { authorization: `Bearer ${token}` } : {};

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text().catch(() => "")}`);
  return res.json() as Promise<T>;
}

export const getState = () => req<IslandState>("/state");

/** 島での見え方。名前もアイコンも、出すか出さないかは本人が決める。 */
export type MeSettings = {
  /* キャラクター（誰の絵か）は本人に選ばせない。割り当てはあやとの図鑑が決める。
     他人の絵を自分のものにできてしまうため。本人が選べるのは、自分のキャラクターの
     棚の中の「いま着る絵」だけで、それは `getMyWardrobe` の道（決定の記録 0040）。
     ログインで本人が決めるのは、この下の3つと、その1枚。 */
  /** 本名以外で呼ばれたいときの名前 */
  nickname?: string | null;
  showName?: boolean;
  showPhoto?: boolean;
};

/* ---------------- その日の出来事（#202） ----------------
   視聴者さんが企画を出す・育てる・ハートを押す道と、あやとが段を動かす道は、画面（#1277）と口（#1281）の
   両方で畳んだ。**残っているのは机の「配信」（`components/me/PlanVideos.tsx`）だけ**——
   配信を日に結ぶ入れ物（Firestore `islandStreamEvent`）の行を読むのと、動画を結ぶのと。 */

/** 入れ物の1行（机の「配信」が読む形）。**題以外はぜんぶ空でもよい。** */
export type NextPlan = {
  id: string;
  title: string;
  when: string;
  date: string;
  note: string;
  tags: string[];
  place: { name: string; area: string; map: string };
  about: string[];
  links: { label: string; href: string }[];
  photos: { src: string; alt: string; credit: string; creditHref: string }[];
  embeds: { kind: "instagram" | "youtube"; id: string; note: string }[];
  /** ページとして立ったときの、Git 側の企画の id（`content/projects.ts` の slug） */
  planId?: string;
  /**
   * この企画のものだと決めた配信（#202）。**あやとしか足せない。**
   *
   * 配信日の境目は日本時間の0時で、そこをまたいで配信が2本に割れた夜は、
   * 後半が日付では当たらない。**後半の動画IDをここに足さないと、
   * 後半に投げてくれた人にカードが渡らない**（2026-09-06 に実際に起きた）。
   */
  videoIds?: string[];
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
};

/**
 * 運営側の企画も混ぜて読む（#202）。
 *
 * **北欧◯日目もフードワインフェスも、ここから出てくる。**
 * 配信を結ぶ相手はたいていそちらなので、`/me` の道具はここから引く。
 */
export const getStreamEventPlans = (limit = 200) =>
  req<{ plans: NextPlan[]; more: boolean; next: string | null }>(
    `/nextplans?limit=${limit}&events=1`,
  );

/**
 * その企画のものだと決めた配信を入れ替える。**あやとだけ。**
 *
 * **足す・外すではなく、送った一覧でまるごと置き換わる。**
 * だから画面は、いま入っているものを先に出してから送る。
 * 打ち間違えた1本を外す道が要るし、一覧で持つほうが画面が単純になる。
 */
export const setPlanVideos = (id: string, videoIds: string[], token: string) =>
  req<{ plan: NextPlan }>(`/nextplans/${id}/videos`, {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ videoIds }),
  });

/**
 * 打たれた字から YouTube の動画IDを取り出す。
 *
 * **スマホで11文字を打たせない。** 旅の途中に開くのは YouTube Studio か
 * 配信のページで、そこから出てくるのは URL。`watch?v=` も `youtu.be/` も
 * `live/` も `shorts/` も、埋め込みの URL も、同じ形（11文字）で入っている
 * ので、そこだけを拾う。
 *
 * 送る側（`POST /nextplans/{id}/videos`）も同じことをしているが、
 * **打ったその場で「この id になります」と見せたい**のでこちらにも置く。
 * 送ってから返事で気づくのでは、電波の細いところでは遅い。
 */
export function videoIdOf(text: string): string | null {
  const s = text.trim();
  if (!s) return null;
  const hit = /([A-Za-z0-9_-]{11})(?:[^A-Za-z0-9_-]|$)/.exec(s);
  return hit ? hit[1] : null;
}

/** 島での見え方を保存する。ログインしていないと使えない。 */
export const saveMe = (s: MeSettings, token: string) =>
  req<MeSettings & { uid: string }>("/me", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify(s),
  });
/* ---------------- テーマ付きの付箋（#160） ----------------
   宛先（テーマ）を持つ付箋。ハートが押せて、あやとが1つだけ返信できて、
   あやとがしまえる（消えない・戻せる）。

   企画に貼る旧来の付箋の口（`/notes`）は畳んだ（#1281）。入れ物には
   あちらの `planId` を持つ古い行が残っていて、口が読むのは `theme` を持つ行だけ。 */

/**
 * 付箋に貼られた絵1枚（2026-10-08）。
 *
 * **寸法（`w`/`h`・`tw`/`th`）を一緒に持つ。** 無いと `<img>` が読み込む前の
 * 高さを 0 で置いて、絵が入った瞬間に下の付箋がまとめて飛ぶ
 * （`docs/island-standards.md` 7章「出るときにも背が変わる」）。
 */
export type StickyPic = {
  /** 押して開いたときの1枚（長辺1200） */
  url: string;
  w: number;
  h: number;
  /** 閉じているあいだの1枚（長辺480）。**板に並ぶのはこちら** */
  thumb: string;
  tw: number;
  th: number;
};

/** 貼られた付箋1枚。 */
export type Sticky = {
  id: string;
  /** 宛先。`content/themes.ts` の id */
  theme: string;
  text: string;
  /** 名乗った名前。名乗っていなければ無い */
  by?: string;
  /**
   * 貼られたリンク1本。貼っていなければ無い。
   *
   * **`http` / `https` だけ**（サーバー側の `safeLink` が `protocol` を見て
   * 弾く）。画面でそのまま `<a href>` になるので、`javascript:` が通ると
   * 付箋を**読んだ人**のブラウザでその字が走る。
   */
  link?: string;
  /**
   * 貼られた絵1枚。貼っていなければ無い（2026-10-08）。
   *
   * **貼れるのはログインした人だけ**（サーバー側が 401 を返す）。
   * 2枚あるのは、板に並ぶあいだに大きい絵を落とさないため——
   * 閉じているあいだは `thumb`、押して開いたら `url`。
   */
  pic?: StickyPic;
  hearts: number;
  /** 運営者が立てた付箋か。おたずねの選択肢はこれ */
  byOwner: boolean;
  /** あやとからの返信。1枚につき1つ */
  reply?: string;
  repliedAt?: string;
  /**
   * 返信の名義（決定の記録 0104）。`"guide"` は「あやと島案内鳥」。**無ければあやと。**
   * 画面に出す名前は `lib/replyName.ts` の `replyName()` から取る（字を面に直に書かない）
   */
  replyAs?: "guide";
  /** しまってあるか。戻す画面でしか返ってこない */
  archived?: boolean;
  /**
   * 非公開の付箋か（#1480。応援所の問い合わせ）。**公開の一覧には出てこない**ので、
   * これが付いて返るのは、書いた本人の一覧（`getMyStickies`）とあやとの机だけ
   */
  private?: true;
  createdAt: string;
};

/** 非公開の付箋を、あやとの机で読む形。**届け先と手がかりは、ここにしか無い** */
export type PrivateSticky = Sticky & {
  /** 返事の届け先（メール）。書かなかったら無い */
  contact?: string;
  /** 本人が添えた手がかり（`lib/ask.ts` の `AskEnv`）。添えなかったら無い */
  env?: Partial<AskEnv>;
  /** ログインして送ったか（返事が、本人の「じぶんのこと」に届くか） */
  signedIn: boolean;
};

/** 非公開の付箋を読む。**あやとだけ。** 机の「まだ」「ぜんぶ」の棚に混ぜる */
export const getPrivateStickies = (token: string) =>
  req<{ notes: PrivateSticky[] }>("/stickies?private=1", { headers: auth(token) });

/**
 * 付箋を読む。
 *
 * `theme` を渡さないと、テーマ横断の新着になる（掲示板はこちらを1回だけ引いて、
 * テーマごとの札の数も、選んだテーマの中身も、同じ1回から出す）。
 */
export const getStickies = (o?: {
  theme?: string;
  /** ハートの多い順にする。テーマを1つに絞ったときだけ効く */
  byHearts?: boolean;
  limit?: number;
}) => {
  const q = new URLSearchParams();
  if (o?.theme) q.set("theme", o.theme);
  if (o?.byHearts) q.set("sort", "hearts");
  if (o?.limit) q.set("limit", String(o.limit));
  const s = q.toString();
  return req<{ notes: Sticky[]; more: boolean; next: string | null }>(
    `/stickies${s ? `?${s}` : ""}`,
  );
};

/**
 * じぶんが貼った付箋。**ログインして貼ったものだけ。**
 *
 * 一覧の口は誰が貼ったかを返さない（返すと、同じ人の付箋を並べて数えられる）。
 * だから「自分のぶん」はサーバー側で絞る。ログインせずに貼ったものは、
 * こちらから見分けようがないので出てこない。
 */
export const getMyStickies = (token: string) =>
  req<{ notes: Sticky[] }>("/stickies?mine=1", { headers: auth(token) });

/** しまってある付箋を読む。**あやとだけ。** 戻すときにしか使わない。 */
export const getArchivedStickies = (token: string, theme?: string) =>
  req<{ notes: Sticky[] }>(
    `/stickies?archived=1${theme ? `&theme=${encodeURIComponent(theme)}` : ""}`,
    { headers: auth(token) },
  );

/**
 * 貼る。名前は書かなくていい（ログインしていれば島に出す名前が入る）。
 *
 * **絵を付けるときは `token` が要る**（無いと 401）。送るのは2枚で、
 * どちらもブラウザで焼いたもの（`components/live/notePic.ts` の `pickPic`）。
 * 片方だけ送ると 400 になる——板に並ぶほうを省く道は開けていない。
 */
export const postSticky = (
  p: {
    theme: string;
    text: string;
    by?: string;
    /** 1本だけ。空なら「貼らなかった」で、断られない */
    link?: string;
    byOwner?: boolean;
    /** 開いたときの1枚。base64（data URL の頭は付いていてもいい） */
    image?: string;
    /** 板に並ぶ1枚。`image` を送るなら必ず付ける */
    thumb?: string;
    /** 寸法。`<img>` が場所を先に取るために要る */
    w?: number;
    h?: number;
    tw?: number;
    th?: number;
    /**
     * **非公開で送る**（応援所の問い合わせ。`components/live/AskPrivate.tsx`）。
     * 立てたら、リンクと絵は送らない（口が 400 で断る）
     */
    private?: true;
    /** 返事の届け先（メール）。非公開のときだけ。書かなくてよい */
    contact?: string;
    /** 本人が添えると決めた手がかり。非公開のときだけ（`lib/ask.ts` の `envOfThisDevice`） */
    env?: AskEnv;
    /** 罠の欄。人には見えないので、人が送るときはいつも空 */
    hp?: string;
    /** 書く欄を開いてから送るまでのミリ秒。非公開のときだけ */
    t?: number;
  },
  token?: string | null,
) =>
  req<PostedSticky>("/stickies", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ ...p, cid: clientId() }),
  });

/**
 * 貼った答え。ショートのテーマに、島のくらしを遊んでいる人が貼ったときだけ、特典（編集がぜんぶ終わる）の
 * ことが付く（決定の記録 0138）: 付いたら `perk` と仕上がった本数、付かなければ訳。どちらも無いのは、
 * 特典に関わらない1枚か、訳を返さない前の版の口
 */
export type PostedSticky = {
  note: Sticky;
  perk?: true;
  perkN?: number;
  /** 編集所が空・ひとことだけ・きょうの分は済んだ */
  perkWhy?: "empty" | "thin" | "used";
};

/** ハートを押す。**もう一度押すと外れる。** 返るのは押したあとの数と、いまの状態。 */
export const heartSticky = (id: string, token?: string | null) =>
  req<{ hearts: number; on: boolean }>(`/stickies/${id}/heart`, {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ cid: clientId() }),
  });

/** 返信する。**あやとだけ。** 空で送ると取り消し。書き直せば上書き。 */
export const replySticky = (id: string, text: string, token: string) =>
  req<{ reply: string | null; repliedAt: string | null; replyAs?: "guide" | null }>(
    `/stickies/${id}/reply`,
    { method: "POST", headers: auth(token), body: JSON.stringify({ text }) },
  );

/**
 * 貼られた絵だけを外す。**あやとだけ。1タップ。**
 *
 * 付箋の字は残る。置き場の実体もここで消えるので、**戻せない**
 * （付箋ごと下ろすだけなら `archiveSticky`。あちらは消さずにしまう）。
 */
export const dropStickyPic = (id: string, token: string) =>
  req<{ id: string; pic: null }>(`/stickies/${id}/pic`, {
    method: "DELETE",
    headers: auth(token),
  });

/**
 * **まだこちらが何もしていない付箋**の数と、その id。**あやとだけ。**
 *
 * 机の札（`/me/desk` の「付箋」）に出すためだけの軽い1本。
 * 本文も名前も返らないので、道具を開く前に引いても重くない。
 *
 * **数も絞り込みも、サーバーが決めたものをそのまま使う**
 * （`functions/src/islandApi.ts` の `waitingStickies`）。画面の側にも
 * 同じ条件を書くと、片方を直した日に札の数と机の中身がずれる。
 */
export const getWaitingStickies = (token: string) =>
  req<{ waiting: number; ids: string[] }>("/stickies/waiting", {
    headers: auth(token),
  });

/**
 * 既読にした付箋を読む。**あやとだけ。** 戻すときに要る。
 *
 * 既読は「読んだが、返信はしない」。**消していない**ので、
 * ここから見返して戻せる（`seenSticky(id, false, token)`）。
 */
export const getSeenStickies = (token: string) =>
  req<{ notes: Sticky[] }>("/stickies?seen=1", { headers: auth(token) });

/**
 * 既読にする・戻す。**あやとだけ。付箋は1文字も変わらない。**
 *
 * 板からも消えないし、ハートも返信欄も今までどおり。変わるのは
 * 「まだ何もしていない」の数から外れることだけ。
 */
export const seenSticky = (id: string, on: boolean, token: string) =>
  req<{ id: string; seen: boolean }>(`/stickies/${id}/seen`, {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ on }),
  });

/** しまう・戻す。**あやとだけ。消えない。** ハートの数はそのまま残る。 */
export const archiveSticky = (id: string, on: boolean, token: string) =>
  req<{ id: string; archived: boolean }>(`/stickies/${id}/archive`, {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ on }),
  });

/**
 * 自分がハートを押した付箋。
 *
 * **解除できるので、サーバーの数だけでは「自分が押したか」が分からない。**
 * 押したかどうかを毎回サーバーに聞くと、一覧を出すのにもう1往復要るうえ、
 * ログインしていない人のぶんは端末IDを送ることになる。押した瞬間の返事
 * （`heartSticky` の `on`）をここに写して、次に来たときも赤いままにする。
 */
const HEARTED = "ayato-island-hearted";

export function heartedLocally(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return new Set(JSON.parse(localStorage.getItem(HEARTED) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function rememberHeart(id: string, on: boolean) {
  try {
    const s = heartedLocally();
    if (on) s.add(id);
    else s.delete(id);
    localStorage.setItem(HEARTED, JSON.stringify([...s]));
  } catch {
    /* localStorage が使えない環境では諦める。サーバー側には残っている */
  }
}

/* ---------------- 今夜のおたずね ----------------
   参加のいちばん下の段。文章を書かずに、押すだけで数字が動く。
   「さんせい」は誰かが企画を書かないと押すものが無いが、
   こちらはこちらから問いを出しているので、掲示板が空でも押せる。 */

export type PollOption = { id: string; label: string; votes: number };

export type Poll = {
  id: string;
  question: string;
  options: PollOption[];
  /** 全部の票を足した数。棒の長さはこれで割って出す */
  total: number;
  /** 締め切り。過ぎたものはサーバー側が返さない */
  openUntil: string | null;
};

export const getPoll = () => req<{ poll: Poll | null }>("/poll");

/** 押す。1人1票なので、2回目からは押し直しにならず、いまの数だけ返る。 */
export const votePoll = (id: string, option: string, token?: string | null) =>
  req<{ poll: Poll; mine: string }>(`/poll/${id}/vote`, {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ option, cid: clientId() }),
  });

/**
 * どの問いで、どれを押したか。
 *
 * サーバーにも残っているが、それを引くにはもう1往復要る。
 * 次に来たときに棒がすぐ出ているほうが「自分の1票が残っている」と分かるので、
 * ここにも持つ。問いは同時に1つしか出ないので、ひとつぶんだけで足りる。
 */
const POLL_MINE = "ayato-island-poll";

export function pollAnswer(id: string): string | null {
  try {
    const [pid, option] = (localStorage.getItem(POLL_MINE) ?? "").split("\t");
    return pid === id ? option || null : null;
  } catch {
    return null;
  }
}

export function rememberPollAnswer(id: string, option: string) {
  try {
    localStorage.setItem(POLL_MINE, `${id}\t${option}`);
  } catch {
    /* localStorage が使えない環境では諦める。サーバー側には残っている */
  }
}

/* ---------------- 北欧旅のわかれ道 ----------------
   区間ごとの「どっちにしてほしい？」。押すだけで答えられる、参加のいちばん下の段。
   問いの字と選択肢の字は `content/nordic.ts` にあって、ここでやりとりするのは
   id と数だけ（`docs/nordic-fund.md` 提案8）。 */

/** 札ごとに、何人が押したか。押されていない札は入っていない。 */
export type ForkCounts = Record<string, number>;

/**
 * わかれ道の数を、知っている id のぶんだけ読む。
 * 一覧では取らない。知らない id を混ぜ込まれても、画面に出ないようにするため。
 */
export const getForks = (ids: string[]) =>
  req<{ forks: Record<string, ForkCounts> }>(
    `/fork?ids=${encodeURIComponent(ids.join(","))}`,
  );

/** 押す。1人1票なので、2回目からは押し直しにならず、いまの数だけ返る。 */
export const voteFork = (id: string, option: string, token?: string | null) =>
  req<{ id: string; votes: ForkCounts; mine: string }>(`/fork/${id}/vote`, {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ option, cid: clientId() }),
  });

/**
 * どのわかれ道で、どれを押したか。
 *
 * 「今夜のおたずね」（`POLL_MINE`）と分けてある。あちらは同時に1つしか出ないので
 * 1つぶんで足りるが、わかれ道は6つが何か月も並んだままになる。
 * サーバーにも残っているが、引くにはもう1往復要る。次に来たときに
 * 自分の1票がそこにあると分かるほうが、次も押す気になる。
 */
const FORK_MINE = "ayato-nordic-fork";

function forkStore(): Record<string, string> {
  try {
    const raw = localStorage.getItem(FORK_MINE) ?? "";
    return Object.fromEntries(
      raw
        .split("\n")
        .map((line) => line.split("\t"))
        .filter((p) => p.length === 2 && p[0] && p[1]),
    );
  } catch {
    return {};
  }
}

export function forkAnswer(id: string): string | null {
  return forkStore()[id] ?? null;
}

export function rememberForkAnswer(id: string, option: string) {
  try {
    const all = { ...forkStore(), [id]: option };
    // 区間は10しかないので、増え続けることはない。それでも上限は置いておく
    const lines = Object.entries(all)
      .slice(-20)
      .map(([k, v]) => `${k}\t${v}`);
    localStorage.setItem(FORK_MINE, lines.join("\n"));
  } catch {
    /* localStorage が使えない環境では諦める。サーバー側には残っている */
  }
}

/* ---------------- 今日、島に来た人 ----------------
   「誰かがそこにいる」を出す（`docs/island-play.md` 仕掛け16）。
   同時接続は出さない。作れないうえに、たいていの時間帯は「1人」と出て、
   1人と出た瞬間にこの島は寂れて見える。日単位なら数十〜数百になる。 */

/** 数えた日と、そのときの人数。日付はサーバーが決めた「島の1日」。 */
const VISIT_MINE = "ayato-island-visit";

/**
 * 島の「1日」。サーバー側の `today()` と同じで、UTC で切る。
 *
 * 日本時間の朝9時で変わるので、配信の一晩（22時〜25時）が1日の中に収まる。
 * 画面に出す日付は JST（`lib/nightly.ts`）だが、数える側の1日はこちら。
 */
const islandDay = () => new Date().toISOString().slice(0, 10);

/** 前に数えた日と、そのときの人数。今日ぶんが残っていれば、もう叩かない。 */
function visitRemembered(): { day: string; n: number } | null {
  try {
    const [day, n] = (localStorage.getItem(VISIT_MINE) ?? "").split("\t");
    return day && n ? { day, n: Number(n) } : null;
  } catch {
    return null;
  }
}

/**
 * 今日ここに来た人の数。**1日1回しか数えない。**
 *
 * その日2回目からはサーバーに聞かず、最初に来たときの数をそのまま返す。
 * 人数は増える一方なので、少し前の数を出しても嘘にはならない（実際より小さいだけ）。
 * 毎回聞きにいくと、島を開くたびに Functions が1回動くことになる。
 *
 * 数えられなかった日は null。島の中でサーバーの失敗を見せない。
 */
export async function countVisit(token?: string | null): Promise<number | null> {
  const had = visitRemembered();
  if (had && had.day === islandDay() && Number.isFinite(had.n)) return had.n;
  try {
    const r = await req<{ day: string; visits: number }>("/visit", {
      method: "POST",
      headers: auth(token),
      body: JSON.stringify({ cid: clientId() }),
    });
    try {
      localStorage.setItem(VISIT_MINE, `${r.day}\t${r.visits}`);
    } catch {
      /* 覚えられなくても、次に来たときにもう一度数えられるだけ */
    }
    return r.visits;
  } catch {
    return null;
  }
}


/* ---------------- 北欧旅の、その日の写真 ----------------
   その日が終わったら、あやとが写真を貼る。見た人は持って帰れて、
   持って帰るときに、その日いた人のキャラクターを1人だけ入れられる
   （`docs/nordic-photos.md`）。

   **写真のある日しか返ってこない。** 旅は10日あるが、まだ何も起きていない
   日に「まだありません」を並べても、読む人には何も無い。 */

/** 貼ってある1枚。`w` `h` は焼いたあとの寸法（長辺1600px）。 */
export type NordicPhoto = {
  id: string;
  day: string;
  url: string;
  w: number;
  h: number;
  note: string;
  at: number;
};

/**
 * その日の配信でスパチャしてくれた人。
 *
 * **誰かを指す値は返ってこない。** ここに並ぶのは「その日、その配信に投げ銭して
 * くれた人」なので、チャンネルIDを添えると**誰がどの日に投げ銭したかの一覧**に
 * なる（`docs/island-incident-2026-09-14-cards.md` 8-2）。サーバーが落として
 * いる。出るのは絵と、名前を出してよいと言った人の名前だけ。
 */
export type NordicSupporter = {
  icon?: string | null;
  name?: string | null;
};

/** 1日ぶん。写真と、その日いた人。 */
export type NordicPhotoDay = {
  day: string;
  photos: NordicPhoto[];
  people: NordicSupporter[];
};

/**
 * サーバーが覚えている「わたし」。
 *
 * 名前とアイコンは Firebase のログインからも取れるが、**チャンネルと
 * 島での見え方はここにしか無い。** `useAuth` の `channelId` は
 * ログインを押した瞬間にしか入らないので、次に来た人の画面では空になる。
 * じぶんのこと（`/me`）はここを引いて、キャラクターを突き合わせる。
 */
export type Me = {
  uid: string;
  name: string;
  channelId?: string;
  /**
   * 自分のキャラクターの書類ID（図鑑・`content/residents.ts` の `icon` と同じ値）。**結んだチャンネルと図鑑を、サーバーが
   * 突き合わせた答え。** 居ない・決められない人は `null`、読めなかった回は無い
   */
  icon?: string | null;
  /** ログインしたときの写真。**押した瞬間のもので、そのあと古くなる** */
  photo?: string;
  /**
   * YouTube のプロフィール写真。**`islandChannels.photo`（#202）。**
   *
   * 日次のジョブ（`python/island_channel_photos.py`）が入れ直すので、
   * 本人が YouTube でアイコンを替えても翌日には追いつく。上の `photo` は
   * ログインを押した日のまま止まるので、あればこちらを先に使う。
   *
   * **カードに乗るキャラクターの絵とは別物。混ぜない。**
   * あちらはあやとの表が決めた割り当て（`content/residents.ts`）で、
   * YouTube を更新しても変わらないのが正しい。
   */
  channelPhoto?: string | null;
  nickname: string | null;
  showName: boolean;
  showPhoto: boolean;
  /** あやとか。**画面に道具を出すかどうかだけに使う。** */
  admin: boolean;
};

/** 覚えているものを読む。空で送ると、書きかえずに今のものが返る。 */
export const loadMe = (token: string) =>
  req<Me>("/me", { method: "POST", headers: auth(token), body: "{}" });

/**
 * いま入っているのがあやとか。
 *
 * `/me` は「ログインした人を覚えておく」ための口で、返事に `admin` が乗っている。
 * **これは画面に道具を出すかどうかだけに使う。** 実際に貼れるかどうかは
 * 貼る側の口がもう一度見ているので、ここを騙しても写真は貼れない。
 */
export const amIOwner = async (token: string): Promise<boolean> => {
  try {
    return !!(await loadMe(token)).admin;
  } catch {
    return false;
  }
};

/* 「いまどこ」を書く口（`POST /current`）は、机の道具（#1278）と口（#1281）の両方で畳んだ。 */

export const getNordicPhotos = () =>
  req<{ days: NordicPhotoDay[] }>("/nordic/photos");

/**
 * その日に立っている企画（#202）。**写真を貼るときに選ぶための一覧。**
 *
 * **1日に企画は何本でも立つ。** 9月11日は4本で、ジョージアバイバイ・
 * 海外出発二周年・ヒッチハイクで北欧へ・北欧旅の出発が同じ日に乗る。
 * だから1本に決めて返ってこない。決めるのは画面（と、あやと）。
 */
export type StreamEventBrief = { id: string; title: string; date: string };

export const getStreamEvents = (day: string) =>
  req<{ day: string; events: StreamEventBrief[] }>(
    `/streamevents?day=${encodeURIComponent(day)}`,
  );

/**
 * 写真を貼る。**あやとだけ。**
 *
 * 送るのは、ブラウザで長辺1600pxの webp に焼いたあとのもの
 * （`components/nordic/stamp.ts` の `shrink`）。元のままの写真は送らない。
 * 10日ぶん何枚でも貼るので、元のままだと置き場も回線も持たない。
 *
 * `streamEventId` を付けると、その企画の画像になる（#202）。
 * **付けないと、その日のいちばん古い企画に付く。** 1日に企画が何本も
 * 立つ日は、そこで黙って別の企画に付くので、画面から選んで送る。
 */
export const postNordicPhoto = (
  p: {
    day: string;
    image: string;
    w: number;
    h: number;
    note?: string;
    streamEventId?: string;
  },
  token: string,
) =>
  /* 返事にはその日の企画も乗っている。貼ったあとに「どれに付いたか」を
     出せるようにするため（`events`）。 */
  req<{ photo: NordicPhoto; events?: StreamEventBrief[] }>("/nordic/photos", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify(p),
  });

/** 間違えて貼った1枚を消す。**あやとだけ。** 置き場の実体ごと消える。 */
export const deleteNordicPhoto = (id: string, token: string) =>
  req<{ id: string }>(`/nordic/photos/${id}`, {
    method: "DELETE",
    headers: auth(token),
  });


/* ---------------- あやと島カード(#173) ----------------
   その日に投げ銭してくれた人が、その日の写真を1枚もらう。
   焼き込もうがしまいが、もらった扱いになる(あやとの言葉)。

   **配られてはいない。** サーバーは、その日の写真とその日の名簿から
   引くたびに組み立てている（`functions/src/cards.ts` 冒頭）。名簿は
   BigQuery から翌朝に入るので、「貼った瞬間に配る」だと、その日ぶんが
   永久に0枚になる。 */

/**
 * カード1枚。**置き場にこの形では入っていない。組み立てたもの。**
 *
 * **`channelId` が入るのは `getMyCards`（`/cards/mine`）だけ。**
 * 誰でも読める `getCards`（`/cards`）は返さない。カードは投げ銭の台帳からしか
 * 作られないので、`channelId` を全ブラウザへ配ると「どのチャンネルが、
 * どの日に投げ銭したか」の一覧を鍵なしで配ることになる
 * （`docs/island-incident-2026-09-14-cards.md` 8-2）。
 */
export type IslandCard = {
  /**
   * 1枚を見分ける字。**公開の口とじぶんの口で、別のものが入る。**
   *
   * - `/cards`（誰でも）… `<写真のID>__<絵>__<通し番号>`。人を指さない。
   *   使い道は React の key だけ
   * - `/cards/mine`（本人）… 本当のカードID。`moveCard` に渡せるのはこちら
   */
  id: string;
  /** その日(YYYY-MM-DD)。企画はこの日付で引く */
  day: string;
  photoId: string;
  url: string;
  w: number;
  h: number;
  note: string;
  /**
   * もらった人の YouTube チャンネル。**`/cards/mine` にしか入らない。**
   *
   * 公開の `/cards` は欄ごと返さない（上の説明）。Doneru の人は
   * `/cards/mine` でも null で、持ち主が分からない。
   */
  channelId?: string | null;
  /** 名簿が絵まで持っていたときだけ。読めなかった回は null */
  icon: string | null;
  /** 島に名前を出してよいと言った人だけ */
  name: string | null;
  /** 写真の中のどこに立つか。0〜1 の割合。`y` は足元の高さ */
  x: number;
  y: number;
  rot: number;
  scale: number;
  /** 本人が動かしたか。既定のままなら false */
  moved: boolean;
  /** 写真が貼られた時刻。並べ替え済みなので、画面では並べ直さない */
  at: number;
  /**
   * どの企画の写真か（#202）。
   *
   * **札を出すのはこれではなく日付から。** 1枚の写真は1つの企画にしか
   * 付かないが、カードの足に出すのは**その日に立っていた企画ぜんぶ**で、
   * 9月11日はそれが4本ある。ここを札にすると、残りの3本が消える。
   */
  streamEventId?: string | null;
};

/** 配られたカードぜんぶ。**新しい順で返る。** */
export const getCards = () => req<{ cards: IslandCard[] }>("/cards");

/**
 * じぶんのカードだけ。**ログインした人の口。**
 *
 * `/me` は自分の数枚を出すだけの面なのに、全員ぶんを降ろしてから手元で
 * 絞っていた。絞るのはサーバー側にした。
 *
 * **こちらだけが `channelId` と本当のカードIDを返す。** 自分のものを自分が
 * 見るだけなので。公開の `getCards` はどちらも落としている（`IslandCard`）。
 */
export const getMyCards = (token: string) =>
  req<{ cards: IslandCard[] }>("/cards/mine", { headers: auth(token) });

/** カードの置き方。0〜1 の割合と、傾きと、大きさ。 */
export type CardPlace = { x: number; y: number; rot: number; scale: number };

/**
 * カードを動かす。**本人だけ**（あやとは全部動かせる）。
 *
 * 自分のカードかどうかは、送った値ではなく `islandUsers/{uid}.channelId` を
 * サーバーが見て決める。ここを騙しても他人のカードは動かない。
 */
export const moveCard = (id: string, place: CardPlace, token: string) =>
  req<CardPlace & { id: string; moved: boolean }>(`/cards/${id}`, {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify(place),
  });


/**
 * ストックホルムに着いた、を記録する。**あやとだけ。**
 *
 * **これは旅の終わりではない。** 着いてから7泊して、そこから発つ
 * （`postNordicEnded`）。`date` を空にすると取り消せる。
 */
export const postNordicArrived = (date: string, token: string) =>
  req<{ arrivedOn: string }>("/nordic/arrived", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ date }),
  });

/**
 * 旅が終わった（ストックホルムを発った）、を記録する。**あやとだけ。**
 *
 * ここが入ると、企画が「いま行っている」から「行ってきた」に変わる
 * （`content/plans.ts` の `planPhase`）。`date` を空にすると取り消せる。
 */
export const postNordicEnded = (date: string, token: string) =>
  req<{ endedOn: string }>("/nordic/ended", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ date }),
  });

/* ---------------- 配信のルーレット（#164） ----------------
   コントローラー（`/me/roulette`・あやとだけ）と、表示（`/roulette?s=…`・
   スマホ版 OBS）を、Firestore ごしに繋ぐ。

   **当たりはサーバーが決める。** ここから頼むのは「回して」までで、
   どれに決まったかは返ってくるほうにしか無い。ブラウザで決めていたころは、
   OBS を読み込み直すたびに結果が変わっていた。 */

/** ルーレットの選択肢1つ。手で足したものは名前もアイコンも空になる。 */
export type RouletteItem = {
  id: string;
  label: string;
  name: string;
  icon: string;
  /** あやとが手で足したもの。誰かが言ったように見せない印 */
  byHand: boolean;
};

export type RouletteSession = {
  id: string;
  status: "準備中" | "回っている" | "結果が出た";
  items: RouletteItem[];
  /** 結果が出てから配信にコメントするまでの秒（5/10/15） */
  wait: number;
  duration: number;
  turns: number;
  theme: string;
  sound: boolean;
  /** 当たった選択肢の id */
  result: string | null;
  /** 当たった選択肢が何番目か。輪を止める位置はこれで決まる */
  resultIndex: number | null;
  spunAt: number | null;
  postAt: number | null;
  posted: boolean;
  updatedAt: number;
};

/** 配信のチャットの1行。コントローラーに流れてくるもの。 */
export type ChatLine = {
  id: string;
  name: string;
  text: string;
  icon: string;
  channelId: string;
  at: number;
};

/**
 * コントローラーを開く。**あやとだけ。**
 *
 * id は作り直さない（OBS に貼った URL が変わってしまう）。
 * `clear` を付けたときだけ、選んであるものを空にして「はじめから」にする。
 * チャットの栞は開くたびに引き直すので、流れてくるのは**ここから先**のぶん。
 *
 * **`chatDown` が立っていたら `live` を読まない。** 席を開くついでに配信を1回
 * 見にいくが、そこで落ちたときも以前は `live: false` を返していたので、
 * 画面が「いま配信していません」と言い切っていた（#118）。
 * 落ちたのなら、配信の有無も分からない。
 */
export const startRoulette = (token: string, clear = false) =>
  req<{
    session: RouletteSession;
    live: boolean;
    chatDown?: boolean;
    doneru?: DoneruHint;
  }>(
    "/roulette/start",
    {
      method: "POST",
      headers: auth(token),
      body: JSON.stringify({ clear }),
    },
  );

/**
 * Doneru の鍵が入っているか。**鍵そのものは返ってこない。**
 *
 * 入れ直したいときに「いま入っているのはどれか」が分からないと困るので、
 * 末尾4文字だけが来る。
 */
export type DoneruHint = { set: boolean; tail: string };

/**
 * Doneru の鍵をしまう。**あやとだけ。** 空文字を送ると消える。
 *
 * 鍵は Firestore（`islandUsers/{uid}.doneruKey`）に入って、以後ここへは
 * 戻ってこない。**画面に焼かない**のが要点で、焼くと書き出したものから
 * 誰でも読めてしまう（`/roulette` の URL は配信の画面に映る）。
 */
export const putDoneruKey = (key: string, token: string) =>
  req<{ doneru: DoneruHint }>("/roulette/doneru", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ key }),
  });

/**
 * ブラウザから YouTube を直に読むための、寿命の短いトークン。**あやとだけ。**
 *
 * これで読むと、割り当てを食うのは Doneru 側のプロジェクトになる
 * （`lib/youtubeChat.ts` の冒頭）。鍵がまだ入っていなければ 404。
 * @param refresh 401 が出たとき。Doneru 側で取り直させてから返す
 */
export const getRouletteYtToken = (token: string, refresh = false) =>
  req<{ at: string; channel: string; expiresAt: number }>(
    "/roulette/yt-token",
    {
      method: "POST",
      headers: auth(token),
      body: JSON.stringify({ refresh }),
    },
  );

/**
 * アラートボックス（OBS）に貼る URL の合言葉を出す。**あやとだけ。**（#180）
 *
 * 返るのは 32 桁の合言葉であって、**Doneru の鍵ではない。**
 * 鍵はサーバーに置いたままで、この画面にも書き出したものにも入らない。
 *
 * 作り直さないのが既定。毎回変わると、配信のたびに OBS の URL を
 * 貼り替えることになる。`fresh` を付けたときだけ作り直す
 * ——**合言葉が漏れたときの手当てがこれ。** Doneru の鍵のほうは
 * 作り直せない（あやとの言葉 2026-09-08）ので、こちらを替える。
 */
export const startAlertbox = (token: string, fresh = false) =>
  req<{ id: string; doneru: DoneruHint }>("/alertbox/session", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ fresh }),
  });

/** 表示側（OBS）が読むところ。**ログインが要らない唯一の口。** */
export const getRoulette = (id: string) =>
  req<{ session: RouletteSession; now: number }>(`/roulette/${id}`);

/** 新しく来たコメント。**栞が進むので、同じぶんは二度来ない。** */
export const readRouletteChat = (id: string, token: string) =>
  req<{ lines: ChatLine[]; wait: number; live: boolean; down?: boolean }>(
    `/roulette/${id}/comments`,
    { method: "POST", headers: auth(token), body: "{}" },
  );

/** 選択肢を置き換える。押す人は1人なので、丸ごと送るのがいちばん食い違わない。 */
export const putRouletteItems = (
  id: string,
  items: RouletteItem[],
  token: string,
) =>
  req<{ session: RouletteSession }>(`/roulette/${id}/items`, {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ items }),
  });

/** 待ち秒数・回る秒数・周・色。**URL を書き換える代わり。** */
export const putRouletteSettings = (
  id: string,
  s: Partial<Pick<RouletteSession, "wait" | "duration" | "turns" | "theme" | "sound">>,
  token: string,
) =>
  req<{ session: RouletteSession }>(`/roulette/${id}/settings`, {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify(s),
  });

/**
 * 回す。**返事は、結果のコメントを投げ終わってから返る**（最長30秒ほど）。
 *
 * 待っているあいだも表示側は回っているので、押した側はこの返事を待たない。
 * 画面の状態は、表示側と同じように読み直して作る。
 */
export const spinRoulette = (
  id: string,
  wait: number,
  template: string,
  token: string,
) =>
  req<{ session: RouletteSession; posted: boolean }>(`/roulette/${id}/spin`, {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ wait, template }),
  });

/** 結果のコメントを投げ直す。もう投げてあれば、二度は投げない。 */
export const sayRouletteResult = (id: string, token: string) =>
  req<{ posted: boolean; already?: boolean }>(`/roulette/${id}/say`, {
    method: "POST",
    headers: auth(token),
    body: "{}",
  });

/* ---------------------------------------------------------------
   Doneru の投げ銭を、YouTube のアカウントにつなぐ（#190）。**あやとだけ。**

   Doneru はチャンネルIDを持っていない。持っているのは どねID と、
   Doneru に出ていた呼び名だけ。カードは YouTube のアカウントに配るので、
   ここを結ばないと、投げ銭してくれた人に何も渡らない。
   --------------------------------------------------------------- */

/** 対応表の状態。**「あとで引く」は無い。** 打ったその場で決まる。 */
export type DonorState = "new" | "unlinked" | "linked";

/**
 * 近い名前の人。**押すと、その人につながる。**
 *
 * 呼び名（「ゆずたつ」）から YouTube の handle の枝番（`-q3n`）は
 * 思い出せない。**打てないものは、押せるようにする。**
 * サーバーが繋ぐわけではない。決めるのはあやと。
 */
export type DonorHint = {
  channelId: string;
  /** そのチャンネルがいま名乗っている名前 */
  name: string;
  /** 一緒にいた日数。辞書に入っていなければ null */
  days: number | null;
  /** さいごに喋った時刻。辞書に入っていなければ null */
  lastAt: string | null;
};

/** 対応表の1行。 */
export type Donor = {
  /** Doneru の どねID。**書類の id なので、直せない** */
  viewerPk: string;
  /** Doneru に出ていた呼び名 */
  label: string | null;
  /** つないだときに打った字 */
  handle: string | null;
  channelId: string | null;
  /** そのチャンネルがいま名乗っている名前 */
  channelName: string | null;
  state: DonorState;
  /** あやと本人。表には載るが、カードは渡さない */
  isOwner: boolean;
  note: string | null;
  firstSeenAt: string | null;
  editedAt: string | null;
  /** 画面から足した行か。**戻ってこない行だけ、消せる** */
  canDelete: boolean;
  /**
   * 近い名前の人。**紐付け待ちの行にだけ入る。**
   *
   * 古い口が返さないことがあるので、無いものとして扱える形にしておく。
   */
  hints?: DonorHint[];
};

/** 何で引けたか。押した人に「何に繋がったか」を見せるために返る。 */
export type DonorVia = "id" | "dict" | "youtube";

/**
 * つないだ結果。
 *
 * **決まらなかったことを、例外にしない。** 「2人に使われている」も
 * 「見つからない」も、押した人が次にやることが変わるだけの、ふつうの返事。
 */
export type DonorLinked =
  | { ok: true; donor: Donor; via: DonorVia | null }
  | { ok: false; why: "duplicate" | "notfound" | "down" };

/** 対応表をぜんぶ読む。30行ほどなので、並べ替えはサーバー側で済んでいる。 */
export const getDonors = (token: string) =>
  req<{ donors: Donor[] }>("/donors", { headers: auth(token) });

async function postDonor(
  pk: string,
  body: Record<string, unknown>,
  token: string,
): Promise<DonorLinked> {
  try {
    const res = await fetch(`${API_BASE}/donors/${encodeURIComponent(pk)}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...auth(token) },
      body: JSON.stringify(body),
    });
    const j = (await res.json().catch(() => null)) as {
      donor?: Donor;
      via?: DonorVia | null;
      error?: string;
    } | null;
    if (res.ok && j?.donor) return { ok: true, donor: j.donor, via: j.via ?? null };
    const why = j?.error;
    return {
      ok: false,
      why: why === "duplicate" || why === "notfound" ? why : "down",
    };
  } catch {
    return { ok: false, why: "down" };
  }
}

/**
 * つなぐ。**打つのは表示名でも、貼り付けたチャンネルIDでもよい。**
 *
 * 引けたときだけ入る。引けなかったときは何も書かずに、なぜ駄目だったかが返る。
 */
export const linkDonor = (pk: string, handle: string, token: string) =>
  postDonor(pk, { handle }, token);

/**
 * この人は分からない、と決める。
 *
 * **消すのとは違う。** 分からないと決めたことも1つの答えなので、
 * 表に残す（残さないと、翌朝また「新規」として赤くなる）。
 */
export const unlinkDonor = (pk: string, token: string) =>
  postDonor(pk, { clear: true }, token);

/** 手で足した行を消す。**毎朝の取り込みが置いた行は消せない**（戻ってくる）。 */
export const dropDonor = (pk: string, token: string) =>
  req<{ deleted: string }>(`/donors/${encodeURIComponent(pk)}`, {
    method: "DELETE",
    headers: auth(token),
  });


/* ---------------- スパチャの控え(#292) ----------------
   **あやとだけが読める。** 名前と額が並ぶので、合計しか返さない
   `GET /fund` とは別の口（`GET /fund/history`）になっている。
   アラートボックスをスプレッドシートから外した日から、1件ずつを
   見る道がどこにも無くなっていた（あやとの言葉 2026-09-11）。 */

/** 控え1件。 */
export type FundChat = {
  /** 26文字の item id（手で入れたものは `manual-…`） */
  id: string;
  /** JST の日（`2026-09-10`）。**日付の分からない手入力は空文字** */
  day: string;
  /** いつのスパチャか。分からなければ null */
  at: string | null;
  /** 円。**半分にする前の、その人が出した額** */
  yen: number;
  /** 出した人の名前。分からなければ空文字 */
  who: string;
  /**
   * どこから入ったか。**画面には出さない。**
   * 手で入れたぶんは打った日しか分かっていない（`at` に `00:00` が入る）ので、
   * 時計を出すかどうかを決めるためだけに使う。
   */
  src: "alertbox" | "bigquery" | "manual" | "";
};

/** 1ページぶん。 */
export type FundHistory = {
  chats: FundChat[];
  more: boolean;
  next: string | null;
  /**
   * ぜんぶで何件・いくら。**読めなかったら null。**
   * 0 と混ぜると、数えられなかった日に「1件も無い」と言うことになる
   * （`docs/island-standards.md` 10）。
   */
  count: number | null;
  yen: number | null;
};

/**
 * 新しい順に1ページぶん。`before` に前のページの `next` を渡すと続き。
 *
 * **画面からはもう呼んでいない**（2026-09-25）。スパチャと Doneru を
 * まぜて時系列で見る `GET /fund/feed` に寄せた。口のほうは残っていて、
 * 本番で1度通す道具（`python/admin/fund_history_probe.py`）が使っている。
 */
export const getFundHistory = (
  token: string,
  before?: string | null,
  limit?: number,
) => {
  const q = new URLSearchParams();
  if (before) q.set("before", before);
  if (limit) q.set("limit", String(limit));
  const s = q.toString();
  return req<FundHistory>(`/fund/history${s ? `?${s}` : ""}`, {
    headers: auth(token),
  });
};


/* ---------------- キャラクター(#284) ----------------
   スパチャと Doneru のアラートに出る絵。原本はスプレッドシートと
   Google ドライブに割れていたのを `islandCharacter` に寄せた。

   **図鑑の口は名前を返さない。** 島は視聴者さんの名前を出さない方針
   （`site/content/residents.ts`）なので、誰でも呼べる口が返すのは
   絵と絵文字だけ。名前と呼び名はオーナーの札を付けたときだけ付く。 */

/** 1つの役どころの絵。`sizes` は幅ごとの焼き上がり。 */
export type CharacterPicture = {
  /** 縮める前のまま。**落とすのはこれ**（縮めたものを渡さない） */
  full: string | null;
  sizes: Record<string, string>;
  w: number | null;
  h: number | null;
};

/** 図鑑に出る1人。**名前は入らない。** */
export type CharacterPublic = {
  id: string;
  emoji: string;
  plain: CharacterPicture | null;
  scene: CharacterPicture | null;
  /**
   * 作った順（`python/admin/characters_order.py` が入れる）。
   * **`createdAt` で並べないこと。** あれは Storage へ移した時刻で、
   * 移行が65人目で落ちて再開しているため、そこで前後が入れ替わっている。
   */
  order: number | null;
  /** 画面から足した時刻。番号の無い人（表より後に足した人）を末尾で並べるのに使う */
  createdAt: string | null;
};

/** あやとの画面に出る1人。名前と、何で引けるかまで付く。 */
export type Character = CharacterPublic & {
  channelName: string;
  aliases: string[];
  /** スパチャが当たる鍵（チャンネル名から作る） */
  channelKeys: string[];
  /** Doneru が当たる鍵（チャンネル名 + 他の呼び名） */
  lookupKeys: string[];
  channelId: string | null;
  editedAt: string | null;
};

/**
 * 図鑑。**札を付けると名前まで返る。** あやとの画面（`/me`）から呼ぶ。
 *
 * 誰でも見られる図鑑（`/friends`）は `getPublicCharacters` のほう。
 * 名前は本人が出すと決めた人のぶんだけ `/state` の residents に載るので、
 * ここの `channelName` を図鑑に流さない。
 */
export const getCharacters = (token?: string | null) =>
  req<{ characters: Character[] }>("/characters", { headers: auth(token) });

/**
 * 図鑑。**札を付けない。名前は返らない。**
 *
 * `/friends` はここから全員を取る。焼き込み（`content/residents.ts`）は
 * 島に立つ22人ぶんしか無いので、あれを出すと図鑑が22人で止まる。
 * 旅のあいだにあやとがスマホから足した人も、ここからなら出る。
 */
export const getPublicCharacters = () =>
  req<{ characters: CharacterPublic[]; total: number }>("/characters");

/**
 * 足したときに、YouTube の表示名をどうしたか（#155）。
 *
 * ハンドル（`@…`）やチャンネルID（`UC…`）で作ると、Functions が
 * **書く前に YouTube の表示名を引いて呼び名に足す。** ドネルは名乗りの
 * 初期値に表示名を入れてくるので、これが無いと**作った日のあいだ、
 * その人は投げ銭から引けない。**
 *
 * - `added` … 引けて、呼び名に足した（`name` に入っている）
 * - `already` … もう入っていた
 * - `skipped` … 打たれたのが表示名そのものなので、引いていない
 * - `failed` … 引きに行って取れなかった（`why` に理由が1行）
 */
export type Named = {
  state: "added" | "already" | "skipped" | "failed";
  name: string;
  why: string;
};

/** 送る絵。ブラウザで幅ごとに焼いてから渡す（`stamp.ts` の `shrink`）。 */
export type CharacterUpload = {
  /** 元の大きさのまま（長辺は上限まで縮めてある）。data URL */
  full?: string;
  /** 幅ごと。鍵は 128 / 256 / 640 */
  sizes?: Record<string, string>;
  w?: number;
  h?: number;
};

/**
 * 1人を足す／直す。**あやとだけ。**
 *
 * `id` を渡すと直す、渡さないと新しく足す。
 * **絵は送ったぶんだけ差し替わる。** 呼び名だけ直したいときは
 * `plain` も `scene` も渡さない。渡さなかった役どころには触らない
 * （渡さないと消える、にすると、名前を直しただけで島から人が消える）。
 */
export const putCharacter = (
  p: {
    id?: string;
    channelName: string;
    emoji: string;
    aliases: string[];
    plain?: CharacterUpload;
    scene?: CharacterUpload;
  },
  token: string,
) => {
  const { id, ...body } = p;
  return req<{ character: Character; named?: Named }>(
    id ? `/characters/${encodeURIComponent(id)}` : "/characters",
    { method: "POST", headers: auth(token), body: JSON.stringify(body) },
  );
};

/** 1人を消す。**あやとだけ。** 置き場の絵も一緒に落ちる。 */
export const deleteCharacter = (id: string, token: string) =>
  req<{ deleted: string }>(`/characters/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: auth(token),
  });


/* ---------------- 着せ替え（棚。決定の記録 0040・#1564） ----------------
   キャラクターは絵を何枚も持てる（棚）。本人はその中から「いま着る絵」を選ぶ
   （`docs/island-character.md` 5章 C-1〜C-9）。

   **着替えると、島の口（`charImg`）は手前の CDN で最大1時間古いまま。**
   本人の画面は、押したら棚の絵の URL（`outfits[i].plain.sizes`）でその場で差し替える。 */

/** 棚の1枚（背景なし・背景ありの1組）。 */
export type Outfit = {
  /** 棚の絵の id */
  id: string;
  /** 「1周年」など。あやとが付ける。**空のこともある** */
  name: string;
  /** 足した時刻（ISO）。棚は古い順に並んで返る */
  addedAt: string;
  /** URL は棚の置き場の合言葉つき。**押した瞬間に出してよい** */
  plain: CharacterPicture | null;
  scene: CharacterPicture | null;
};

/** 棚まるごと。 */
export type Wardrobe = {
  /**
   * いま着ているもの。**入れ物**で、いまは `outfit`（棚の絵の id。棚が空なら null）だけ。
   * あとで帽子などが足されると鍵が増える。**知らない鍵は読まない。**
   */
  wearing: {
    outfit: string | null;
    /**
     * 持たせている料理（着せ替えの枠 `dish`。決定の記録 0057）。持っていなければ null。
     * **絵には焼いていない。** 出すときは `lib/held.ts` の `heldOf` を通して、絵の上に重ねる。
     * 前の口は欄ごと返さないので、無いこともある。
     */
    dish?: unknown;
    /**
     * Ver.4 の着せ替えの写し（`{item, pet}`。アラートの名簿の `wear4` と同じ形）。Ver.4 がまだ写していなければ null。
     * 出すときは `lib/held.ts` の `wearOf` を通す（写した人は Ver.4 の品、まだの人は `dish`）。前の口は欄ごと返さない
     */
    wear4?: unknown;
  };
  /** 古い順 */
  outfits: Outfit[];
};

/** 本人の棚。チャンネルを結んでいない・キャラクターが居ないときは `character: null`。 */
export type MyWardrobe =
  | { character: null }
  | ({ character: { id: string; emoji: string } } & Wardrobe);

/** 自分のキャラクターの棚。**引き当てはサーバー**（結んだチャンネルで引く。C-4）。 */
export const getMyWardrobe = (token: string) =>
  req<MyWardrobe>("/me/wardrobe", { headers: auth(token) });

/** 自分の棚から1枚を着る。返るのは着替えたあとの棚。 */
export const wearMyOutfit = (outfit: string, token: string) =>
  req<{ character: { id: string; emoji: string } } & Wardrobe>("/me/wardrobe", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ outfit }),
  });

/**
 * 持たせる料理を、島のくらしから写し直す（決定の記録 0057・`docs/island-character.md` C-12）。
 *
 * **料理も位置も送らない。** サーバーが本人のくらしの書類を読んで、自分で作った料理・
 * 幅の中のときだけ写す。くらしの画面で持たせ直したあと、本人の画面をすぐ合わせたいときに呼ぶ。
 * 返るのは写したあとの棚（`wearing.dish`）。作っていない料理なら 403。
 */
export const syncMyDish = (token: string) =>
  req<{ character: { id: string; emoji: string } } & Wardrobe>("/me/wardrobe", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify({ dish: "sync" }),
  });

const shelf = (id: string, outfit?: string) =>
  `/characters/${encodeURIComponent(id)}/wardrobe${outfit ? `/${encodeURIComponent(outfit)}` : ""}`;

/** 1人の棚。**あやとだけ。** */
export const getWardrobe = (id: string, token: string) =>
  req<Wardrobe>(shelf(id), { headers: auth(token) });

/**
 * 棚に1枚足す。**あやとだけ。足しただけでは着替えない**（着せるのは `wearOutfit`）。
 *
 * **役どころは1つずつ送る**（2枚まとめると細い電波で落ちる）。1本目をここで送って
 * 新しい1枚を作り、2本目は `putOutfit` で同じ1枚に足す。
 * 棚が空の人に足すと、先にいまの1組が棚の1枚目に入る（C-9）。その名前が `keepName`。
 */
export const addOutfit = (
  id: string,
  p: { name: string; plain?: CharacterUpload; scene?: CharacterUpload; keepName?: string },
  token: string,
) =>
  req<{ outfit: Outfit } & Wardrobe>(shelf(id), {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify(p),
  });

/** 棚の1枚の名前を直す・役どころを足す。**あやとだけ。** 着ている1枚なら島にも写り、
 *  そのときだけ `character`（`getCharacters` の1人と同じ形）が返る。 */
export const putOutfit = (
  id: string,
  outfit: string,
  p: { name?: string; plain?: CharacterUpload; scene?: CharacterUpload },
  token: string,
) =>
  req<{ outfit: Outfit; character?: Character } & Wardrobe>(shelf(id, outfit), {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify(p),
  });

/** 棚の1枚を着せる。**あやとだけ。** `character` は `getCharacters` の1人と同じ形。 */
export const wearOutfit = (id: string, outfit: string, token: string) =>
  req<{ character: Character } & Wardrobe>(`${shelf(id, outfit)}/wear`, {
    method: "POST",
    headers: auth(token),
  });

/** 棚の1枚を消す。**あやとだけ。** 着ている1枚は 409 で断られる。 */
export const deleteOutfit = (id: string, outfit: string, token: string) =>
  req<Wardrobe>(shelf(id, outfit), { method: "DELETE", headers: auth(token) });


/* ---------------- 豚の貯金箱の出し入れ（#292 のオーナー画面ぶん） ----------
   **あやとだけ。** 出費と目標は、いままで GitHub Actions からしか入らず、
   画面からは1件も見られなかった。

   額が動く口なので、送るのは1件ずつ。**まとめて入れる道も、まとめて
   消す道も無い**（`functions/src/fundDesk.ts`）。同じものを2回送っても
   書類IDが中身から決まるので増えない。 */

/** 焼き直した合計（`island/state.fund.box`）。**島の豚が出しているのと同じ値。** */
export type FundBox = {
  /** 貯金箱に入るぶん（**÷2 済み**） */
  superchat: number;
  /** 人が出した額（÷2 する前） */
  superchatFull: number;
  count: number;
  spend: number;
  spendCount: number;
  /** 起点。支出の合計の符号を反転した**負の数** */
  start: number;
  goal: { from?: string; label?: string; yen?: number } | null;
  /** 焼き直した日 */
  updatedAt?: string;
};

/** 出費1件。**「もらったお金の行き先」の台帳**（#639）。 */
export type FundSpend = { id: string; day: string; title: string; yen: number };

/** 目標1件。`to` が入っていれば終わったもの。 */
export type FundGoal = {
  id: string;
  from: string;
  to: string | null;
  label: string;
  yen: number;
  /** 使いみち（決定の記録 0050）。応援所の上に出る。書いていなければ無い */
  use?: string;
};

/**
 * いまの目標に対する内訳（2026-09-25）。
 *
 * **4行の足し引きは、必ず `total` に戻る**（サーバーが「開始時点」を
 * 残差で出しているため。`functions/src/fundDesk.ts` の `splitOf`）。
 * **合わない内訳は、無いほうがマシ**なので、1つでも読めないときは
 * まるごと `null` で来る。
 */
export type FundSplit = {
  /** 目標が始まった時点で、財布に入っていた額 */
  start: number;
  /** 期間内のスパチャ（**÷2 後**） */
  superchat: number;
  /** 期間内の Doneru */
  doneru: number;
  /** 期間内の島の投げ銭（#1405。**払った額のまま**） */
  island: number;
  /** 期間内の出費（**引く額。正の数で来る**） */
  spend: number;
  /** 5行の足し引き。**豚に出ている額と1円まで同じ** */
  total: number;
  /** ドネの1件ずつが、いつまで入っているか */
  donationsAsOf: string;
};

/** 机を1枚ぶん。 */
export type FundDesk = {
  /** **読めなかったら null。0 にしない**（`docs/island-standards.md` 10） */
  box: FundBox | null;
  doneru: number | null;
  /** いま貯金箱にいくら入っているか。**豚と同じ式**。読めなければ null */
  total: number | null;
  /** いまの目標に対する内訳。**出せないときは null**（1行も出さない） */
  split: FundSplit | null;
  /**
   * 内訳が出せなかったとき、**どの門で止まったか**（2026-09-25）。
   *
   * **画面には出さない。** 読む人に要るのは「いま出せません」だけで、
   * 中の話は要らない（`docs/island-standards.md` 6章）。
   * これを読むのは本番で1回通す道具（`python/admin/fund_desk_probe.py`）。
   *
   * 配ったあと内訳が出なくなったとき、画面からは理由が分からず、
   * **本番のログを読むまで13分かかった。** 名前を返させるようにした。
   */
  splitWhy?: "goal" | "total" | "box" | "health" | "read" | "stale" | null;
  spends: FundSpend[];
  more: boolean;
  next: string | null;
  goals: FundGoal[];
};

/** もらった1件。**スパチャも Doneru も、画面から見れば同じもの。** */
/** もらった1件の出どころ。`island` は島で受けた投げ銭（#1405） */
export type FundGotKind = "superchat" | "donation" | "island";

export type FundGot = {
  id: string;
  kind: FundGotKind;
  /** ISO8601（日本時間）。**並べ替えの鍵** */
  at: string;
  day: string;
  yen: number;
  who: string;
  /** 添えられた本文。**あやとだけが読む** */
  text: string;
  /** キャラクターの希望（島の応援だけ。決定の記録 0050）。**あやとだけが読む。配信には出ない** */
  wish?: string;
};

/** 履歴1ページぶん。 */
export type FundFeed = {
  got: FundGot[];
  more: boolean;
  /** 続きの位置（いちばん古い1件の `at`） */
  next: string | null;
  /**
   * 時刻の分からない控え。**GAS の表から移したぶん。**
   * 並びに出せないので、数と額だけ最後に1行出す。数えられなければ null。
   */
  noTime: { count: number; yen: number } | null;
};

/** 出費の続き1ページぶん。 */
export type FundSpendPage = {
  spends: FundSpend[];
  more: boolean;
  next: string | null;
};

/** 書いたあとの返事。**焼き直しが返る**ので、額をその場で出し直せる。 */
export type FundWrote<T> = T & { already?: boolean; box: FundBox | null };

/** 机を1枚ぶん読む。 */
export const getFundDesk = (token: string) =>
  req<FundDesk>("/fund/desk", { headers: auth(token) });

/** 出費の続き。`before` に前のページの `next` を渡す。 */
export const getFundSpends = (
  token: string,
  before?: string | null,
  limit?: number,
) => {
  const q = new URLSearchParams();
  if (before) q.set("before", before);
  if (limit) q.set("limit", String(limit));
  const s = q.toString();
  return req<FundSpendPage>(`/fund/spends${s ? `?${s}` : ""}`, {
    headers: auth(token),
  });
};

/**
 * 出費を1行足す。**同じ日・同じ題・同じ額を2回送っても増えない。**
 * 返ってくる `already` が true なら、前から在った行を上書きしただけ。
 */
export const addFundSpend = (
  p: { day: string; title: string; yen: number },
  token: string,
) =>
  req<FundWrote<{ spend: FundSpend }>>("/fund/spends", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify(p),
  });

/** 出費を1行消す。**書類IDを指したときだけ。** */
export const dropFundSpend = (id: string, token: string) =>
  req<{ deleted: string; box: FundBox | null }>(
    `/fund/spends/${encodeURIComponent(id)}`,
    { method: "DELETE", headers: auth(token) },
  );

/**
 * 目標をはじめる。書類IDは開始日そのもの。
 *
 * **前の目標は、サーバーが閉じる**（返事の `closed` がその数）。
 * 目標は同時に1つという決まりを、人の手順ではなく仕組みで守る。
 */
export const addFundGoal = (
  /** `use` は送ったときだけ書き換わる（空の字で消える。送らなければ前のまま） */
  p: { from: string; label: string; yen: number; use?: string },
  token: string,
) =>
  req<FundWrote<{ goal: FundGoal; closed: number }>>("/fund/goals", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify(p),
  });

/*
 * 「おわりにする」の口は**置いていない**（2026-09-24。あやと「目標は最大1です。
 * なので閉じるは不要な気もする」）。単独のボタンがあると、押したあとに
 * 「目標が無い」状態ができる。**次のを作ったときに、前のはサーバーが閉じる。**
 */

/** 打ち間違えた目標を消す。**書類IDを指したときだけ。** */
export const dropFundGoal = (from: string, token: string) =>
  req<{ deleted: string; box: FundBox | null }>(
    `/fund/goals/${encodeURIComponent(from)}`,
    { method: "DELETE", headers: auth(token) },
  );

/** 取りこぼしたスパチャを、手で1件足す。 */
export const addFundChat = (
  p: { day: string; yen: number; who: string },
  token: string,
) =>
  req<FundWrote<{ chat: { id: string; day: string; yen: number; who: string } }>>(
    "/fund/chats",
    { method: "POST", headers: auth(token), body: JSON.stringify(p) },
  );

/** スパチャの控えを1件消す。**書類IDを指したときだけ。** */
export const dropFundChat = (id: string, token: string) =>
  req<{ deleted: string; box: FundBox | null }>(
    `/fund/chats/${encodeURIComponent(id)}`,
    { method: "DELETE", headers: auth(token) },
  );


/**
 * スパチャと Doneru を**まぜて時系列**で1ページぶん（2026-09-25）。
 *
 * - `since` … それより後に来たものだけ。**配信中に2秒おきに聞くのはこちら**
 * - `before` … 続き（前のページの `next`）
 */
export const getFundFeed = (
  token: string,
  p: { since?: string | null; before?: string | null; limit?: number } = {},
) => {
  const q = new URLSearchParams();
  if (p.since) q.set("since", p.since);
  if (p.before) q.set("before", p.before);
  if (p.limit) q.set("limit", String(p.limit));
  const s = q.toString();
  return req<FundFeed>(`/fund/feed${s ? `?${s}` : ""}`, { headers: auth(token) });
};

/** もう一度出す前に、何が出るかを見せるためのもの。 */
export type FundShown = {
  kind: FundGotKind;
  id: string;
  yen: number;
  who: string;
  text: string;
};

/**
 * 配信にもう一度アラートを出す。
 *
 * **送るのは「どの1件か」だけ。** 出す名前も額も本文もサーバーが台帳から
 * 組むので、ここから配信へ好きな字を出すことはできない。
 *
 * `already` が true なら、**同じ1件をさっき頼んだばかり**（1分以内）。
 * サーバーは印を進めないので、配信には**もう出ない**。
 */
export const replayFund = (
  p: { kind: FundGotKind; id: string },
  token: string,
) =>
  req<{ already: boolean; seq: number; shown?: FundShown }>("/fund/replay", {
    method: "POST",
    headers: auth(token),
    body: JSON.stringify(p),
  });
