/**
 * **ショートの付箋の、欄・見本・1つの文への整え方。**（V-A06-6・V-A06-7。決定の記録 0138）
 *
 * ゲームの書く板（`components/game/v4/screens/place/Fusen4.tsx`）と掲示板（`components/live/Notes.tsx`）が、
 * ショートのテーマ（id が `shorts` で始まる。サーバーの `tip4.ts` の `isShortTheme4` と同じ）にだけ使う。
 * 描くのは `components/ui/ShortNote.tsx` の1つ。
 *
 * - 前は大きな欄が1つと、灰色の例文が1行（「例）海外の街灯のない山道下ってみた！」）だけだった。例文が1行だと、
 *   貼られる付箋も1行になり、どの配信の何の話かが分からず、動画にできない（オーナーの指摘 2026-12-25）
 * - 見本は**欄と同じ並び**で、全部の欄が埋まっている。出来事は `streams/` の議事録と文字起こしで確かめた
 *   本当の配信だけ。「」の言葉は、文字起こしに在る字だけを写す。直してほしいところの見本は、実際に出したショート
 *   （`content/shorts.ts`）を指す。**視聴者さんの付箋の文は写さない**（オーナーが 2026-09 に貼った3枚の型
 *   「見出し1行 → だれが面白がるか → リンク」に倣う）
 * - 送るのは今までと同じ1つの文（`compose`）。口（`POST /stickies`）も、付箋の形も変えない
 */

/** 欄の並び（`a` どの場面か → `b` 見せたいところ → `c` だれが面白がるか／どうしてほしいか） */
export type ShortKey = "a" | "b" | "c";
export type ShortVals = Record<ShortKey, string>;
export const NO_VALS: ShortVals = { a: "", b: "", c: "" };

/** 書く欄1つ */
type ShortField = {
  key: ShortKey;
  /** 欄の題（見本の題も同じ字） */
  label: string;
  /** 空の欄に薄く出す、書くことの種類（例文ではない。例は見本が見せる） */
  hint: string;
  /** 1つの文に整えるとき、頭に付ける字 */
  lead: string;
};

/** 見本1枚（欄がぜんぶ埋まっている） */
export type ShortSample = ShortVals & {
  /** 欄ごとの、行と、行の中の句（折ってよいのは句と句のあいだだけ） */
  cut: Record<ShortKey, string[][]>;
  /** 動画の id（案は配信、直してほしいところは出したショート）と、場面の始まる秒 */
  video: string;
  at: number;
  /** 画の読み上げ */
  alt: string;
};

export type ShortForm = {
  fields: readonly [ShortField, ShortField, ShortField];
  /** リンクの欄の題 */
  link: string;
  samples: readonly ShortSample[];
};

/**
 * 見本を組む。字の中の `|` は**折ってよい所**で、送る字・数える字には入らない。ブラウザに任せると「すき／焼き」「は／ちみつ」と
 * 語の途中で折れた（`word-break: auto-phrase` は iPhone に無く、効く端末でも誤る。2026-12-25 の審査）
 */
function sample(s: ShortVals & Pick<ShortSample, "video" | "at" | "alt">): ShortSample {
  const cut = (t: string) => t.split("\n").map((x) => x.split("|"));
  const flat = (t: string) => t.split("|").join("");
  return { ...s, a: flat(s.a), b: flat(s.b), c: flat(s.c), cut: { a: cut(s.a), b: cut(s.b), c: cut(s.c) } };
}

/** ショートの案（`shorts-idea`） */
const IDEA: ShortForm = {
  fields: [
    { key: "a", label: "どんな場面？", hint: "ひと目で分かる見出しと、何が起きたか", lead: "" },
    { key: "b", label: "ここを見せたい", hint: "いちばんの見せ場や、本人のひとこと", lead: "見せ場：" },
    { key: "c", label: "だれが面白がりそう？", hint: "どんな人が、なぜ見たくなるか", lead: "※" },
  ],
  link: "アーカイブのリンク",
  samples: [
    sample({
      a: "街灯のない山道を、|スマホの灯りだけで|下山！\n花火を見に登った|山から、|真っ暗な道を|歩いて帰ることに。",
      b: "「今日が|1番怖い日|かもしれん」と|こぼした先で、|夜景がひらけるところ。|怖いのに、|きれい。",
      c: "海外の|ひとり旅が|気になる人。|「無事に帰れるの？」と、|最後まで|見てしまう。",
      video: "2eQ9F-vml24",
      at: 1800,
      alt: "花火の帰りに夜の山道を下りた配信",
    }),
    sample({
      a: "牛肉なし、|砂糖なし。|ルーマニアで|友達にすき焼き！\n手に入った|鶏肉とはちみつで、|すき焼きを|作った。",
      b: "「醤油|入れすぎた|かもしれん」から、|はちみつで|立て直して、|友達と|「めっちゃ美味しい」と|うなずき合うまで。",
      c: "料理が好きな人と、|外国の人が|日本の料理を|食べた反応を|見たい人。",
      video: "sM7InNg3vA0",
      at: 4740,
      alt: "ルーマニアで友達とすき焼きを作った配信",
    }),
    sample({
      a: "あまりの夕焼けに、|6分だけの|緊急配信！\n配信を終えて|休んでいたら、|北マケドニアの|空が|真っ赤に焼けた。",
      b: "「今まで見た|夕日の中で|一番すごい」から、|日が|沈みきるまでの|5分を|早送りで。",
      c: "海外の景色が|好きな人。|空の色だけで、|指が止まる。",
      video: "WJ8KEi1V-no",
      at: 0,
      alt: "北マケドニアの夕焼けの緊急配信",
    }),
  ],
};

/** できあがったショートの直してほしいところ（`shorts-improvement-idea`） */
const FIX: ShortForm = {
  fields: [
    { key: "a", label: "どのショート？", hint: "動画の題か、どんな動画か", lead: "" },
    { key: "b", label: "気になったところ", hint: "何秒ごろの、どこが気になったか", lead: "気になったところ：" },
    { key: "c", label: "こうしてほしい", hint: "どう変わると、もっと伝わるか", lead: "こうしてほしい：" },
  ],
  link: "ショートのリンク",
  samples: [
    sample({
      a: "「アルバニア|出国の朝に、|ケバブ|食べてみた」",
      b: "25秒ごろの|「トーストみたいに|サクサク！」。|すぐ|ソースの話に|移るので、|日本のケバブとの|違いが|伝わらない。",
      c: "焼き目の付いた|パンを|大きく映して、|配信の|「トーストみたいに|なってて|美味しい」の声を|残してほしい。",
      video: "rVGC150Y3hA",
      at: 25,
      alt: "アルバニアでケバブを食べたショート",
    }),
  ],
};

/**
 * そのテーマの欄と見本。
 * @param theme 宛先の id
 * @return 欄と見本（ショートのテーマでなければ null。大きな欄1つのまま）
 */
export function shortFormOf(theme: string): ShortForm | null {
  if (!/^shorts(-|$)/.test(theme)) return null;
  return /^shorts-improve/.test(theme) ? FIX : IDEA;
}

/**
 * 欄を、いまの口で送る1つの文に整える（空の欄は、題ごと出さない）。
 * @param f 欄
 * @param v 書いた字
 * @return 1つの文
 */
export function composeShort(f: ShortForm, v: ShortVals): string {
  return f.fields
    .map((x) => ({ lead: x.lead, t: v[x.key].trim() }))
    .filter((x) => x.t)
    .map((x) => x.lead + x.t)
    .join("\n");
}

/**
 * 島のくらしの特典が付くだけのことが書いてあるか。**決めるのはサーバー**（`functions/src/game/v4/tip4.ts` の
 * `tipWorth4`）で、ここは貼る前に知らせるための写し。同じ答えになることを `selftest/gamev4_sticky_selftest.mjs` が見る。
 * @param text 送る文
 * @return 足りているか
 */
export function worthOf(text: string): boolean {
  const said = text
    .normalize("NFKC")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/^\s*(?:見せ場|気になったところ|こうしてほしい)[::]/gm, "");
  const letters = (x: string) => (x.match(/[\p{L}\p{N}]/gu) ?? []).length;
  const parts = said.split(/[\n。!?※→]|\.{2,}/).filter((x) => letters(x) >= 4);
  return letters(said) >= 30 && parts.length >= 2;
}

/**
 * 足りないとき、次に書いてほしい欄（空いている欄の、上から1つ。ぜんぶ書いてあれば、いちばん短い欄）。
 * @param f 欄
 * @param v 書いた字
 * @return 欄（足りていれば null）
 */
export function nextField(f: ShortForm, v: ShortVals): ShortField | null {
  if (worthOf(composeShort(f, v))) return null;
  return f.fields.find((x) => !v[x.key].trim()) ?? [...f.fields].sort((a, b) => v[a.key].trim().length - v[b.key].trim().length)[0];
}

/** 秒 → 「25秒ごろ」「30分ごろ」（見本の札） */
export const clockOf = (at: number): string => {
  if (at > 0 && at < 60) return `${at}秒ごろ`;
  const m = Math.round(at / 60);
  if (!m) return "はじめから";
  const h = Math.floor(m / 60);
  return `${h ? `${h}時間` : ""}${m % 60 ? `${m % 60}分` : ""}ごろ`;
};
