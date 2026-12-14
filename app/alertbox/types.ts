import type { Carry, Held } from "@/site/lib/held";

/**
 * スプレッドシートの Viewers 表の1行。
 *
 * **アラートボックスはもう読んでいない**（#284 で Firestore に移した）。
 * 残っているのは `app/ve-comment.tsx` だけ。表を畳むときに、あちらも
 * `AlertboxCharacter` に寄せる。
 */
export interface Viewer {
  Icon?: string;
  Emoji?: string;
  videoUrl?: string | null;
  name: string;
}

/** 置き場に入っている絵1枚。幅ごとに焼いてある。 */
export interface CharacterPicture {
  /** 縮める前のまま。アラートに出すのはこれ */
  full: string | null;
  /** 幅 → URL。鍵は "128" / "256" / "640" */
  sizes: Record<string, string>;
  w: number | null;
  h: number | null;
}

/**
 * `GET /island-api/alertbox/{k}/characters` が返す1人。
 *
 * 表の1行とは形が違う。**1人が名前を何個も持つ**（チャンネル名 +
 * 他の呼び名）ので、当てるときは名前ごとに開いて並べ直す。
 */
export interface AlertboxCharacter {
  id: string;
  emoji: string;
  /** YouTube のチャンネル名。スパチャはこれで当てる */
  channelName: string;
  /** 他の呼び名。Doneru はこちらでも当てる */
  aliases: string[];
  /** 背景なし。アラートに出すのはこちら */
  plain: CharacterPicture | null;
  /** 背景あり。いまアラートでは使っていない */
  scene: CharacterPicture | null;
  /** 投げ銭のときに流す動画。無ければ絵を出す */
  videoUrl?: string | null;
  /**
   * 持たせている料理と位置（決定の記録 0057）。持っていなければ null。前の口は欄ごと返さない。
   * **絵には焼いていない。** `site/lib/held.ts` の `heldOf` を通して、絵の上に重ねる（`CharFit`）。
   */
  held?: unknown;
  /**
   * Ver.4 の着せ替えの写し（手に持つ品と、連れて歩く子。VU-36・V-A06-1・V-C09-4）。Ver.4 がまだ写していない人は null、
   * 前の口は欄ごと返さない。どちらを描くかは `site/lib/held.ts` の `wearOf` が決める
   */
  wear4?: unknown;
}

/** 名前1つぶん。**当てるのはこの並びに対して。**（`matching.utils.ts`） */
export interface AlertViewer {
  name: string;
  norm: string;
  normNoEmoji: string;
  emoji: string;
  /** 出す絵。無ければ通知タイプごとの既定の絵になる */
  iconUrl: string | null;
  videoUrl: string | null;
  /** 持たせている料理（`heldOf` を通したもの）。持っていなければ null */
  held: Held | null;
  /**
   * 手に持つ品（`wearOf` が決めたもの。Ver.4 の品か、まだ写していない人はいまの版の料理）。持っていなければ null。
   * **アラートに重ねるのはこちら**（`held` は名簿の形の見張りのために残している）
   */
  carry: Carry | null;
  /** 連れて歩く子の絵（Ver.4 で連れている人だけ）。いなければ null */
  pet: string | null;
}

// {"amount":500,"assetID":null,"message":"こんにちは。これは通知テストです。","messageType":1,"nickname":"Doneru","test":true,"type":"donation"} 
// {"amount":500,"currency":"¥","jpy":500,"message":"こんにちは。これは通知テストです。","nickname":"Doneru","test":true,"type":"superchat"}
// {"nickname":"Doneru","test":true,"type":"youtubeSubscriber"}
// {"level":"test","nickname":"Doneru","test":true,"type":"membership"}

export interface DonationNotification {
  id: string;
  amount: number;
  assetID: string | null;
  message: string;
  messageType: number;
  nickname: string;
  test: boolean;
  type: 'donation';
  /**
   * 島の応援で、応援した人が選んだ配信エフェクトの id（決定の記録 0038）。**島の応援の通知にだけ付く**
   * （つなぎ口 `IslandTipConnector.ts`・もう一度出す `connectors/replay.ts`）。どれを出すかは `tipfx/pick.ts`
   */
  effect?: string;
}

export interface SuperChatNotification {
  id: string;
  amount: number;
  currency: string;
  jpy: number;
  message: string;
  nickname: string;
  test: boolean;
  type: 'superchat';
}

export interface YouTubeSubscriberNotification {
  nickname: string;
  test: boolean;
  type: 'youtubeSubscriber';
}

export interface MembershipNotification {
  level: string;
  nickname: string;
  test: boolean;
  type: 'membership';
}

export type NotificationData =
  | DonationNotification
  | SuperChatNotification
  | YouTubeSubscriberNotification
  | MembershipNotification;

/**
 * 配信の豚に出す3つ（#305）。
 *
 * **前はスプレッドシートの `Goals` 表の1行をそのまま継いでいた。**
 * 起点・スパチャの累計・Doneru の鍵まで持っていて、額を組み立てるのは
 * こちら側の仕事だった。額の式は `functions/src/islandApi.ts` に寄せたので、
 * ここが持つのは**豚に描くもの**だけになった。
 *
 * 鍵を持たなくなったのが大きい。`doneruGoalKey` はここに入るたび、
 * 配信の機械のメモリと OBS のログに乗っていた（#180 と同じ性質）。
 */
export interface GoalState {
  /** 豚の針が指す額 */
  currentAmount: number;
  /** バーの高さ */
  targetAmount: number;
  /** 目標の名前。分からなければ空文字 */
  label: string;
}
