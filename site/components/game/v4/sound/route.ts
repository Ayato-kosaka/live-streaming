/**
 * **合図 → 鳴らす音。**（`act.ts` の合図の id を受け取り、`cues.ts` のどれをどう鳴らすかを返す純粋な関数）
 *
 * 音の時刻をここで持たない。体や物が動いた瞬間の合図でそのまま鳴らすので、動きの秒を直しても音がずれない。
 * 鳴らさない合図も、わざと書いて残す（書き忘れと見分けるため）。
 */
import type { ActEvent, ActId, Ground } from "./act";
import type { CueId } from "./cues";

export type Play = { id: CueId; gain?: number; rate?: number; pan?: number; delay?: number };

/** 1つの合図に1つの音で済むもの。null は鳴らさない（理由は右） */
const PLAIN: Readonly<Record<Exclude<ActId, "press" | "step" | "talkLine" | "coin" | "open" | "close" | "busOut" | "door" | "warn" | "climb" | "star">, CueId | null>> = {
  shake1: "shake",
  shake2: "shake",
  dig1: "dig",
  dig2: "dig",
  pick: "pick",
  fall: "fall",
  land: "land",
  get: "get",
  first: "first",
  deny: "deny",
  cookStart: "cook.start",
  cookHit: "cook.hit",
  cookDone: "cook.done",
  busIn: "bus.door",
  bag: null, // しまう音は、手に入れた音のすぐあとで重なる
  brush: null, // 木に触れただけの揺れ。歩くたびに鳴ると、足音が聞こえなくなる
  notice: null, // 住人が気づいたしぐさは、絵だけで見せる
  talkStart: null, // 話しかけた押す音が鳴っている
  talkEnd: null, // 同上
  eat: null, // 食べる音は、あとの担当の絵ができてから決める
  levelUp: null, // 祝いの節。オーナーが聴き比べて決めるまで流さない（`mix.ts` の PLAY_MUSIC）
  cookMiss: null, // 逃したことを音で責めない
  scent: "scent",
  shopBell: "bell",
  sit: "sit",
  plate: "plate",
  bite: "bite",
  right: "right",
  wrong: "wrong",
  lampOn: "lamp",
  /* 店が火を入れる: 焼き物の音が、遠くから聞こえる（近いほど大きい） */
  kitchen: "sizzle",
  lampOut: "lamp.out",
  crumble: "crumble",
  peek: "peek",
  sizzle: "sizzle",
  burnt: "burnt",
  clear: "clear",
  shade: "shade",
  aimOn: "aim",
  cast: "cast",
  snap: "snap",
};

/** 地面 → 足音 */
const FOOT: Readonly<Record<Ground, CueId>> = {
  snow: "step.snow",
  cobble: "step.cobble",
  stairs: "step.cobble",
  pave: "step.pave",
  asphalt: "step.pave",
  board: "step.board",
  gravel: "step.gravel",
};
/** 扉 → 音 */
const DOOR: Readonly<Record<NonNullable<ActEvent["door"]>, CueId>> = { wood: "door.wood", bell: "door.bell", shutter: "door.shutter", bus: "bus.door" };
/** 話す人 → 声。ここに無い人（視聴者さんの住人・子猫）は鳴らさない */
const SAY: Readonly<Record<string, CueId>> = {
  bird: "say.bird",
  guide: "say.bird",
  nextlevel: "say.nextlevel",
  takashi: "say.takashi",
  chef: "say.chef",
  fred: "say.fred",
};

/**
 * 額 → 飛ぶ硬貨の枚数（1〜5）。**絵が飛ばす枚数も、この関数から取る**（音と同じ数にするため）
 * @param n 額
 * @return 枚数
 */
export const coins4 = (n: number): number => (n < 2 ? 1 : n < 10 ? 2 : n < 50 ? 3 : n < 200 ? 4 : 5);

const semi = (n: number): number => 2 ** (n / 12);
/** コンロの番号（1〜6）→ 合図の音 */
export const stoveCue = (slot = 1): CueId => `cook.now${Math.max(1, Math.min(6, Math.round(slot)))}` as CueId;
/** コンロの左右の位置（1台目が左、6台目が右） */
export const stovePan = (slot = 1): number => (Math.max(1, Math.min(6, slot)) - 3.5) / 5;

/** 表 `PLAIN` で決まる合図か。ほかの合図は `routeOf` の分岐が1つずつ受ける（合図を足したら、どちらかに書くまで型と lint が落ちる） */
const isPlain = (id: ActId): id is keyof typeof PLAIN => Object.hasOwn(PLAIN, id);
/** コンロの左右から鳴る合図 */
const AT_STOVE: ReadonlySet<ActId> = new Set<ActId>(["cookStart", "cookHit", "cookDone"]);

/** 近さ（0 遠い・1 目の前）→ 鳴らす大きさ。付いていなければ、そのまま */
const nearOf = (e: ActEvent): Pick<Play, "gain" | "pan"> => ({ ...(e.near === undefined ? {} : { gain: 0.3 + 0.7 * Math.max(0, Math.min(1, e.near)) }), ...(e.pan === undefined ? {} : { pan: e.pan }) });
/** 焦げの段（1〜3）と星（1〜3個目）の高さ（半音。ニ調のドリアの音に乗る） */
const WARN_UP = [0, 3, 5];
const STAR_UP = [0, 3, 7];

let left = false;

/**
 * 合図1つで鳴らす音
 * @param e 合図
 * @return 鳴らす音（0〜6つ。硬貨・発車・石段だけが2つ以上になる）
 */
export function routeOf(e: ActEvent): Play[] {
  if (isPlain(e.id)) {
    const id = PLAIN[e.id];
    if (!id) return [];
    return [AT_STOVE.has(e.id) ? { id, ...nearOf(e), pan: stovePan(e.slot ?? 3.5) } : { id, ...nearOf(e) }];
  }
  switch (e.id) {
    /* 採集のボタンは、押す音を鳴らさない。葉や土の音は、体が対象に届く 0.1〜0.3 秒あとに来るので、重なった音を1つにする決まり
       （60ms）では消せず、1回押して2つ鳴る。返事は、体が動くことと、届いた瞬間の音でする */
    case "press":
      return e.verb ? [] : [{ id: "ui.decide" }];
    case "step": {
      if (e.who && e.who !== "me") return []; // 足音は主人公だけ
      left = !left;
      /* 石段は、段を踏むたびに高さを4%ずつ上げ下げする */
      return [{ id: FOOT[e.ground ?? "snow"], pan: left ? -0.08 : 0.08, rate: e.ground === "stairs" ? (left ? 0.96 : 1.04) : 1 }];
    }
    case "talkLine": {
      const id = SAY[(e.who ?? "").replace(/^npc-/, "")];
      return id ? [{ id }] : [];
    }
    case "coin": {
      const count = coins4(Math.abs(e.n ?? 1));
      let delay = 0;
      return Array.from({ length: count }, (_, i) => {
        const p: Play = { id: "coin", delay, rate: semi((count - 1) * 0.5 + i * 0.5), gain: i ? 0.8 : 1 };
        delay += 0.07 * 0.88 ** i;
        return p;
      });
    }
    /* 扉が付いていない open / close は、板の出入り。押した音がもう鳴っているので重ねない */
    case "open":
      return e.door ? [{ id: DOOR[e.door] }] : [];
    case "close":
      return e.door ? [{ id: DOOR[e.door], rate: 0.94, gain: 0.8 }] : [];
    /* 歩いたまま入る店の扉（`near`・`pan` つき） */
    case "door":
      return [{ id: DOOR[e.door ?? "wood"], ...nearOf(e) }];
    case "warn":
      return [{ id: "warn", ...nearOf(e), rate: semi(WARN_UP[(e.step ?? 1) - 1]) }];
    case "star":
      return [{ id: "star", rate: semi(STAR_UP[Math.min(3, Math.max(1, e.n ?? 1)) - 1]) }];
    /* 塔の石段を、遠ざかりながら4段 */
    case "climb":
      return [0, 1, 2, 3].map((i) => ({ id: "step.cobble" as const, delay: i * 0.17, rate: 0.96 + i * 0.03, gain: 1 - i * 0.18 }));
    case "busOut":
      return [{ id: "bus.door" }, { id: "bus.go", delay: 0.5 }];
  }
}
