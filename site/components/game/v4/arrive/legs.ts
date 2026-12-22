/**
 * **「島を歩く」を押してから島に着くまでの、バスの旅の道のり。**（決定の記録 0109・`docs/island-game-v4-screens.md` VU-69）
 *
 * あやとがバルカンで実際にたどった順（`content/stays.ts`）に街が窓の外を通り、街ごとに、着いたころの配信の
 * 本人の一言を1つ添える。毎回つぎの街から始まるので、開くたびに少し先の旅から見える。
 *
 * - **一言は、配信の文字起こし（`streams/`）に在る言葉だけ。** 言っていない言葉を足さない（VS-4 と同じ決まり）。
 *   動画の ID と時刻（秒）を添え、`site/selftest/arrive_selftest.mjs` が文字起こしと1つずつ突き合わせる
 * - 街の絵は `site/public/game/arrive/<id>.webp`（焼き方は `.claude/skills/chatgpt-image/game/arrive.json`）
 *
 * React も `@/` も読まない（見張りがその場で読むため）
 */

/** 配信の一言。`|` は折り返してよい所（画面には出さない）。`video` と `at`（秒）は出どころ（画面には出さない） */
export type Word = { text: string; date: string; video: string; at: number };

export type Leg = {
  /** 街の絵の名前 */
  id: string;
  city: string;
  country: string;
  words: readonly Word[];
};

/** 通る街。旅した順 */
export const LEGS: readonly Leg[] = [
  {
    id: "tirana",
    city: "ティラナ",
    country: "アルバニア",
    words: [
      { text: "奇跡的に|バスに乗れました", date: "2026-09-28", video: "HjSLfg57t7E", at: 390 },
      { text: "結構好きかもしれん", date: "2026-09-29", video: "-XSFRIeEpSw", at: 60 },
      { text: "なんかこれが|今ベストな|綺麗さな気もする", date: "2026-10-03", video: "hK0SwIeAxg0", at: 11820 },
    ],
  },
  {
    id: "skopje",
    city: "スコピエ",
    country: "北マケドニア",
    words: [
      { text: "なんかいい街です。|平和です", date: "2026-10-12", video: "NY9pzYrA-5o", at: 900 },
      { text: "かっこいい船あるやん", date: "2026-10-12", video: "NY9pzYrA-5o", at: 2910 },
    ],
  },
  {
    id: "sofia",
    city: "ソフィア",
    country: "ブルガリア",
    words: [
      { text: "次は|ブルガリアの|ソフィアです", date: "2026-11-12", video: "4izd3enURM8", at: 2010 },
      { text: "めっちゃいっぱい|ヨーグルトあるよ", date: "2026-11-13", video: "jnKVIXn4qQs", at: 5370 },
    ],
  },
  {
    id: "bucharest",
    city: "ブカレスト",
    country: "ルーマニア",
    words: [{ text: "この街でかい。|めちゃくちゃでかい。|めっちゃ都会", date: "2026-11-22", video: "ir-qwKKlr2k", at: 330 }],
  },
  {
    id: "timisoara",
    city: "ティミショアラ",
    country: "ルーマニア",
    words: [
      { text: "かわいらしい街|なんかちょっと|ドイツっぽい感じがするね", date: "2026-12-06", video: "j1xXGb6KfDc", at: 1260 },
    ],
  },
  {
    id: "belgrade",
    city: "ベオグラード",
    country: "セルビア",
    words: [{ text: "もう全ての道路が|凍結してて", date: "2026-12-07", video: "L0B8yAUmF04", at: 180 }],
  },
];

/** 絵の置き場 */
export const artOf = (name: string): string => `/game/arrive/${name}.webp`;
/** 案内鳥（送り状と同じ絵。左向きなので画面で裏返す） */
export const BIRD_SRC = "/tip/bird-fly.webp";
/** 手前を過ぎる木（島の絵。歩く画面もはじめに読む） */
export const FIR_SRC = "/game/prop/tree-fir-snow.webp";

/** この端末で何回目の道のりか（始める街と一言を選ぶ） */
const KEY = "island-game:arrive";

/** いまの回（まだ進めない）。書けない・壊れた値は 0 */
export function turnNow(): number {
  try {
    const n = Number(window.localStorage.getItem(KEY));
    return Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/** 回を1つ進める（道のりを出したとき） */
export function turnNext(): void {
  try {
    window.localStorage.setItem(KEY, String((turnNow() + 1) % 6000));
  } catch {
    /* 書けない端末では、いつもティラナから */
  }
}

/**
 * その回に通る街と一言。始める街は回ごとに1つ先、同じ街の一言は1周ごとに替わる
 * @param turn 何回目か
 * @return 街（通る順）と、選んだ一言
 */
export function rideOf(turn: number): { leg: Leg; word: Word }[] {
  const n = LEGS.length;
  return LEGS.map((_, i) => {
    const leg = LEGS[(turn + i) % n];
    const lap = Math.floor((turn + i) / n);
    return { leg, word: leg.words[lap % leg.words.length] };
  });
}

/** 絵の名前（街のほか） */
export const PARTS = ["bus", "wheel", "forest", "mountains", "bus-s", "isle-s"] as const;

/**
 * 先読みする絵（最初に見えるものから）
 * @param turn 何回目か
 * @param still 動かない1枚（街は1つだけ）
 */
export function arriveSrcs(turn: number, still = false): string[] {
  const legs = rideOf(turn).slice(0, still ? 1 : 2);
  return [...PARTS.slice(0, 2).map(artOf), artOf(legs[0].leg.id), ...PARTS.slice(2).map(artOf), BIRD_SRC, ...legs.slice(1).map((l) => artOf(l.leg.id)), FIR_SRC];
}

/** 2026-09-28 → 2026.9.28 */
export const dayOf = (iso: string): string => iso.split("-").map(Number).join(".");
