/**
 * 配信のアラートの、額の後ろの字（決定の記録 0033。あやと 2026-11-30・#1469 で「A」）。
 *
 *   npx jest app/alertbox/__tests__/islandUnit.test.ts
 *
 * 守りたいのは3つ。
 *   1. 島の投げ銭だけ `1,000ちゅ～る ありやとう！！`。スパチャ（JPY）と Doneru は `1,000円 ありやとう！！` のまま。
 *      3桁の区切りは円のときと同じ形
 *   2. 呼び名は応援所の字の1か所（`site/content/tip.ts` の `TIP_NAME`）から引く。アラートの中に字で写さない
 *   3. 島かどうかは、つなぎ口が付けた `id` の頭だけで見る。Doneru の `id` が無い通知でも落ちない
 *   4. 机の「もう一度出す」も、ふつうに届いたときと同じ字（#1516）。島の1件は呼び名、スパチャは通貨の字（円）、Doneru は円。
 *      口（`GET /alertbox/{合言葉}/replay`）の返事を `getAlertboxReplay` で読むところから通す
 *
 * 通知は、つなぎ口が組む形で作る（島は `toIslandNotification` そのもの、Doneru は Doneru が送ってくる JSON のまま）。
 *
 * **対照**: 分けを外した写し（前の形。スパチャなら通貨、ほかは全部「円」）で同じ表を回すと、島の行だけが赤くなる。
 * 逆向きに「donation なら全部呼び名」の写しでは、Doneru の行だけが赤くなる。字を写した面の対照は 2 の中に置く。
 * もう一度出すの対照は 4 の中: 分けない写し（前の形。`island` をスパチャとして読み、スパチャの通貨を「¥」で組む）では、
 * 島とスパチャの行が赤くなる。島を Doneru の形で組む写し（口が `donation` を返していたころ）では、島の行だけが赤くなる。
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { DonationNotification, NotificationData, SuperChatNotification } from "../types";

/* 島の SDK を取りにいく1か所は使わない（`islandTip.test.ts` と同じく、ファイルごと差し替える） */
jest.mock("../connectors/islandSdk", () => ({
  loadIslandSdk: async () => {
    throw new Error("このテストは SDK を使わない");
  },
}));

import { toIslandNotification } from "../connectors/IslandTipConnector";
import { toReplayNotification } from "../connectors/replay";
import { isIslandTip } from "../connectors/sources";
import { getAlertboxReplay, type AlertboxReplay } from "../api.utils";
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
  it("つなぎ口の通知は島。Doneru（id なし）・スパチャ・Doneru のもう一度出す・試し表示は島ではない", () => {
    expect(isIslandTip(island(500))).toBe(true);
    expect(isIslandTip(doneru(500))).toBe(false);
    expect(isIslandTip({ ...superchat(500), id: "island-1" })).toBe(false);
    const replay: NotificationData = { id: "replay-1764400000000", type: "donation", amount: 500, assetID: null, message: "", messageType: 1, nickname: "テスト", test: true };
    expect(isIslandTip(replay)).toBe(false);
    expect(amountLine(replay)).toBe("500円 ありやとう！！");
    expect(isIslandTip({ ...replay, id: "preview-500" })).toBe(false);
  });
});

describe("4. 机の「もう一度出す」も、ふつうに届いたときと同じ字（#1516）", () => {
  const SEQ = 1_764_400_000_000;
  /** 口（`GET /alertbox/{合言葉}/replay`）の返事。名前・額・本文は口が台帳から組んだもの */
  const said = (kind: string, yen = 1000) => ({ seq: SEQ, show: { kind, yen, who: "テスト", text: "ありがとう" } });

  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });
  /** 口の返事を `getAlertboxReplay` で読む（`index.tsx` の `replayTick` と同じ道） */
  const read = async (body: unknown): Promise<AlertboxReplay> => {
    global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => body })) as unknown as typeof fetch;
    return getAlertboxReplay("a".repeat(32));
  };

  type Build = (got: AlertboxReplay) => DonationNotification | SuperChatNotification;
  const now: Build = (got) => toReplayNotification(got.seq, got.show!);
  /** 分けない写し（直す前の `index.tsx`。`island` を読む口が無かったので、`api.utils.ts` はスパチャとして読んでいた） */
  const before: Build = (got) => {
    const show = got.show!;
    const kind = show.kind === "donation" ? "donation" : "superchat";
    return kind === "donation"
      ? { id: `replay-${got.seq}`, type: "donation", amount: show.yen, assetID: null, message: show.text, messageType: 1, nickname: show.who, test: true }
      : { id: `replay-${got.seq}`, type: "superchat", amount: show.yen, currency: "¥", jpy: show.yen, message: show.text, nickname: show.who, test: true };
  };
  /** 島を Doneru の形で組む写し（口が島の1件も `donation` で返していたころの形） */
  const asDoneru: Build = (got) => toReplayNotification(got.seq, { ...got.show!, kind: got.show!.kind === "island" ? "donation" : got.show!.kind });

  const RCASES: [string, string, string][] = [
    ["島の投げ銭", "island", `1,000${TIP_NAME} ありやとう！！`],
    ["スパチャ", "superchat", "1,000円 ありやとう！！"],
    ["Doneru", "donation", "1,000円 ありやとう！！"],
  ];
  const rproblems = async (build: Build) => {
    const out: string[] = [];
    for (const [what, kind, want] of RCASES) if (amountLine(build(await read(said(kind)))) !== want) out.push(what);
    return out;
  };

  it("島・スパチャ・Doneru の ¥1,000 を、もう一度出しても決まりどおりに分かれる", async () => {
    const lines: string[] = [];
    for (const [what, kind] of RCASES) lines.push(`${what}: ${amountLine(now(await read(said(kind))))}`);
    expect(lines).toEqual([
      `島の投げ銭: 1,000${TIP_NAME} ありやとう！！`,
      "スパチャ: 1,000円 ありやとう！！",
      "Doneru: 1,000円 ありやとう！！",
    ]);
    expect(await rproblems(now)).toEqual([]);
  });

  it("対照: 分けない写し（前の形）では、島とスパチャの行が赤い（島は 1,000¥、スパチャも 1,000¥）", async () => {
    expect(await rproblems(before)).toEqual(["島の投げ銭", "スパチャ"]);
    expect(amountLine(before(await read(said("island"))))).toBe("1,000¥ ありやとう！！");
  });

  it("対照: 島を Doneru の形で組む写しでは、島の行だけが赤い（1,000円）", async () => {
    expect(await rproblems(asDoneru)).toEqual(["島の投げ銭"]);
  });

  it("島の1件は island- の頭の Doneru と同じ形。つなぎ口の id と混ざらず、どれも台帳へ書き戻さない（test）", async () => {
    const got = await read(said("island", 500));
    expect(got.show?.kind).toBe("island");
    const n = now(got);
    expect(n).toEqual({ ...toIslandNotification({ seq: SEQ, who: "テスト", yen: 500, text: "ありがとう", at: 0 }), id: `island-replay-${SEQ}`, test: true });
    expect(isIslandTip(n)).toBe(true);
    expect(n.id).not.toBe(toIslandNotification({ seq: SEQ, who: "テスト", yen: 500, text: "ありがとう", at: 0 }).id);
    for (const kind of ["superchat", "donation"]) {
      const m = now(await read(said(kind)));
      expect(isIslandTip(m)).toBe(false);
      expect(m.test).toBe(true);
      expect(m.id).toBe(`replay-${SEQ}`);
    }
  });

  it("知らない kind はスパチャとして読む（前と同じ）。中身の読めない返事は出さない", async () => {
    expect((await read(said("なにか"))).show?.kind).toBe("superchat");
    expect(await read({ seq: SEQ, show: { kind: "island", yen: 0, who: "テスト", text: "" } })).toEqual({ seq: 0 });
    expect(await read({ seq: 0 })).toEqual({ seq: 0 });
  });
});
