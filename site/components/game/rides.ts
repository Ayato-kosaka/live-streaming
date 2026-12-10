/**
 * **小鳥のおつかいの乗り物。** 冒険の長さ（`ERRAND_TIERS`）ごとに、小鳥が乗っていく乗り物を1つ決める
 * （オーナー 2026-12-09「小がトラム、中がミニバス、大が長距離バス」）。バルカンの旅で実際に乗った
 * 街のトラム・乗り合いのミニバス・国をまたぐ長距離バスに寄せる。
 *
 * - 絵の鍵（`errand-tram` など）は `art.ts` の目録。届いた絵があればそれ、届くまでは `Ride.tsx`（板）と
 *   `scene.ts`（島の上）が、形の分かる簡単な描きで出す
 * - 字・ロゴは描かない（会社の名前を出さない）。色はオーナーの言葉どおり、旅で乗った車に寄せる
 *   （長距離バスは明るい緑に橙の帯。オーナー 2026-12-09「大がFlixbus とか面白そう」）
 * - 乗り物の名前は板の字に出す（copy.md 6-3 の行に「{乗り物}で」を足す）。持ち帰る数は出さない
 */

export type RideKey = "errand-tram" | "errand-minibus" | "errand-coach";

export type Ride = {
  key: RideKey;
  /** 板の字 */
  name: string;
  /** 車体の色（仮の描き。島の上と板で同じ） */
  body: number;
  /** 帯・窓まわりの色 */
  trim: number;
  /** 車体の長さ（ワールド単位。島の上の仮の描き） */
  len: number;
};

export const RIDES: Readonly<Record<string, Ride>> = {
  s: { key: "errand-tram", name: "トラム", body: 0xf2c230, trim: 0xc8412f, len: 92 },
  m: { key: "errand-minibus", name: "ミニバス", body: 0xf4f1e8, trim: 0x2f7fc1, len: 58 },
  l: { key: "errand-coach", name: "長距離バス", body: 0x79b83a, trim: 0xf08a24, len: 104 },
};

/** おつかいの長さの id から乗り物（知らない id は、いちばん短いおつかいの乗り物） */
export const rideOf = (tier: string): Ride => RIDES[tier] ?? RIDES.s;

/** CSS の色（`#rrggbb`） */
export const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
