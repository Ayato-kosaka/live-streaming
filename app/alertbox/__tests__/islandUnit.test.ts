/**
 * 配信のアラートの、額の後ろの字（決定の記録 0032。あやと 2026-11-30・#1469 で「A」）。
 *
 *   npx jest app/alertbox/__tests__/islandUnit.test.ts
 *
 * 守りたいのは3つ。
 *   1. 島の投げ銭だけ `1,000ちゅ～る ありやとう！！`。スパチャ（JPY）と Doneru は `1,000円 ありやとう！！` のまま。
 *      3桁の区切りは円のときと同じ形
 *   2. 呼び名は応援所の字の1か所（`site/content/tip.ts` の `TIP_NAME`）から引く。アラートの中に字で写さない
 *   3. 島かどうかは、つなぎ口が付けた `id` の頭だけで見る。Doneru の `id` が無い通知でも落ちない。
 *      もう一度出す（`replay-`）は口が出どころを返さないので円のまま
 *
 * 通知は、つなぎ口が組む形で作る（島は `toIslandNotification` そのもの、Doneru は Doneru が送ってくる JSON のまま）。
 *
 * **対照**: 分けを外した写し（前の形。スパチャなら通貨、ほかは全部「円」）で同じ表を回すと、島の行だけが赤くなる。
 * 逆向きに「donation なら全部呼び名」の写しでは、Doneru の行だけが赤くなる。字を写した面の対照は 2 の中に置く。
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { NotificationData, SuperChatNotification } from "../types";

/* 島の SDK を取りにいく1か所は使わない（`islandTip.test.ts` と同じく、ファイルごと差し替える） */
jest.mock("../connectors/islandSdk", () => ({
  loadIslandSdk: async () => {
    throw new Error("このテストは SDK を使わない");
  },
}));

import { toIslandNotification } from "../connectors/IslandTipConnector";
import { isIslandTip } from "../connectors/sources";
import { amountUnit, plainLine, splitPlateText } from "../season/plate/plateText";
import { settings } from "../config";
import { TIP_NAME } from "@/site/content/tip";

/** 島で受けた投げ銭（`islandAlertFeed` の1件 → つなぎ口が組む通知） */
const island = (yen: number): NotificationData =>
  toIslandNotification({ seq: 7, who: "テスト", yen, text: "ありがとう", at: 1_700_000_000_000 });

/** スパチャ（JPY）。`YouTubeConnector.ts` が組む形（通貨が JPY なら「円」） */
const superchat = (yen: number, currency = "円"): SuperChatNotification => ({
  id: "LCC.test-superchat",
  type: "superchat",
  nickname: "テスト",
  amount: yen,
  currency,
  jpy: yen,
  message: "ありがとう",
  test: false,
});

/** Doneru。Doneru が WebSocket で送ってくる JSON のまま（`types.ts` の見本。**`id` を持たない**） */
const doneru = (yen: number): NotificationData =>
  JSON.parse(
    `{"amount":${yen},"assetID":null,"message":"ありがとう","messageType":1,"nickname":"テスト","test":false,"type":"donation"}`
  );

/** 札の2行目（額から後ろ）。`index.tsx` と同じく、型は通知の種類の設定から引く */
const amountLine = (n: NotificationData, unit: (n: NotificationData) => string = amountUnit) => {
  if (n.type !== "donation" && n.type !== "superchat") throw new Error(`投げ銭ではない: ${n.type}`);
  return plainLine(
    splitPlateText(settings[n.type].messageTemplate, { name: n.nickname, amount: n.amount, unit: unit(n) }).amount
  );
};

/** 3つの出どころの ¥1,000 で、2行目が決まりどおりか。外れた行の名前を返す */
const CASES: [string, NotificationData, string][] = [
  ["島の投げ銭", island(1000), `1,000${TIP_NAME} ありやとう！！`],
  ["スパチャ", superchat(1000), "1,000円 ありやとう！！"],
  ["Doneru", doneru(1000), "1,000円 ありやとう！！"],
];
const problems = (unit: (n: NotificationData) => string) =>
  CASES.filter(([, n, want]) => amountLine(n, unit) !== want).map(([what]) => what);

describe("1. 島の投げ銭だけ、額の後ろが呼び名になる", () => {
  it("島・スパチャ・Doneru の ¥1,000 が、決まりどおりに分かれる", () => {
    expect(CASES.map(([what, n]) => `${what}: ${amountLine(n)}`)).toEqual([
      `島の投げ銭: 1,000${TIP_NAME} ありやとう！！`,
      "スパチャ: 1,000円 ありやとう！！",
      "Doneru: 1,000円 ありやとう！！",
    ]);
    expect(problems(amountUnit)).toEqual([]);
  });

  it("対照: 分けを外した写し（前の形）では、島の行だけが赤い", () => {
    const before = (n: NotificationData) => (n.type === "superchat" ? n.currency : "円");
    expect(problems(before)).toEqual(["島の投げ銭"]);
  });

  it("対照: donation を全部呼び名にした写しでは、Doneru の行だけが赤い", () => {
    const allDonations = (n: NotificationData) => (n.type === "superchat" ? n.currency : TIP_NAME);
    expect(problems(allDonations)).toEqual(["Doneru"]);
  });

  it("3桁の区切りは円と同じ形。数は払った円のまま（1円＝1ちゅ～る）", () => {
    expect(amountLine(island(100))).toBe(`100${TIP_NAME} ありやとう！！`);
    expect(amountLine(island(10000))).toBe(`10,000${TIP_NAME} ありやとう！！`);
    expect(amountLine(island(99_999_999))).toBe(`99,999,999${TIP_NAME} ありやとう！！`);
    expect(amountLine(doneru(10000))).toBe("10,000円 ありやとう！！");
    const l = splitPlateText(settings.donation.messageTemplate, { name: "x", amount: 1000, unit: amountUnit(island(1000)) });
    expect(l.amount.slice(0, 2)).toEqual([
      { kind: "amount", text: "1,000", value: 1000 },
      { kind: "unit", text: TIP_NAME },
    ]);
  });

  it("スパチャは今までどおり通貨の字（円の外の通貨もそのまま）", () => {
    expect(amountLine(superchat(5, "USD"))).toBe("5USD ありやとう！！");
  });
});

describe("2. 呼び名は応援所の字の1か所から引く", () => {
  it("島の単位は site/content/tip.ts の TIP_NAME そのもの", () => {
    expect(amountUnit(island(1000))).toBe(TIP_NAME);
    expect(TIP_NAME.length).toBeGreaterThan(0);
  });

  /** コメントを落としたコードに、呼び名の字がそのまま書いてあるところ */
  const copies = (src: string) =>
    src
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1")
      .split("\n")
      .filter((line) => line.includes(TIP_NAME));
  const sources = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) return f === "__tests__" ? [] : sources(p);
      return /\.(ts|tsx)$/.test(f) ? [p] : [];
    });

  it("app/alertbox のコードに呼び名の字を写していない（コメントは数えない）", () => {
    const files = sources(join(__dirname, ".."));
    expect(files.length).toBeGreaterThan(20);
    const found = files.flatMap((p) => copies(readFileSync(p, "utf8")).map((l) => `${p}: ${l.trim()}`));
    expect(found).toEqual([]);
  });

  it("対照: 字で写した1行は見つかり、コメントの中の字は見つからない", () => {
    expect(copies(`const UNIT = "${TIP_NAME}";`)).toHaveLength(1);
    expect(copies(`/* ${TIP_NAME} */\n// ${TIP_NAME}\n{/* ${TIP_NAME} */}`)).toEqual([]);
  });
});

describe("3. 島かどうかは、つなぎ口が付けた id の頭だけで見る", () => {
  it("つなぎ口の通知は島。Doneru（id なし）・スパチャ・もう一度出す・試し表示は島ではない", () => {
    expect(isIslandTip(island(500))).toBe(true);
    expect(isIslandTip(doneru(500))).toBe(false);
    expect(isIslandTip({ ...superchat(500), id: "island-1" })).toBe(false);
    const replay: NotificationData = { id: "replay-1764400000000", type: "donation", amount: 500, assetID: null, message: "", messageType: 1, nickname: "テスト", test: true };
    expect(isIslandTip(replay)).toBe(false);
    expect(amountLine(replay)).toBe("500円 ありやとう！！");
    expect(isIslandTip({ ...replay, id: "preview-500" })).toBe(false);
  });
});
