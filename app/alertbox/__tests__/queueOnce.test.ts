/**
 * キューの先頭は**1件ずつ、1回だけ**出す（2026-12-09 の配信）。
 *
 * その晩、スパチャが3秒差で2件続いた。1件目の用意（絵の温め・段の絵と動画を待つ。約5.5秒）のあいだは
 * `notification` が null のままなので、2件目が届いてキューが変わると effect がもう一度走り、
 * **同じ1件目をもう一度出していた**（`notificationDisplayed` も `fxPlan` も2回。2回目は段の動画を取れずに
 * 1回目の段を上書きして、動画が消えた）。終わりのタイマーも2本立つので、3件目が並んでいれば一度も出ずに消える。
 *
 * ここで見るもの:
 *   1. 1件目の用意に数秒かかるあいだに2件目と3件目が届いても、1件目の `notificationDisplayed` と `fxPlan` は各1回。
 *      2件目と3件目もその後に1回ずつ（取りこぼし0・二重0）。季節のある日付（12月）で回す
 *   2. 途中で投げても、先頭を明けて次へ流す（札の下ろし漏れは「配信のあいだアラートが二度と出ない」になる）
 *
 * どねる・スパチャのつなぎ口は偽物（手で起こす）。島の SDK は誰も購読しない形にしておく。
 *
 *   npx jest app/alertbox/__tests__/queueOnce
 */

import React from "react";
import renderer, { act } from "react-test-renderer";
import { Image } from "react-native";
import type { NotificationData } from "../types";

const K = "0123456789abcdef0123456789abcdef";

/* `theme` を付けない（日付で決める）。日付は下の NOW（12月＝クリスマスの期間） */
const mockParams: { k: string } = { k: K };
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
}));

const mockWire: { youtube: ((n: NotificationData) => void) | null } = { youtube: null };
jest.mock("../connectors", () => ({
  DoneruConnector: class {
    constructor(_wss: string) {}
    start() {
      return () => {};
    }
  },
  YouTubeConnector: class {
    constructor(_k: string) {}
    start(onEvent: (n: NotificationData) => void) {
      mockWire.youtube = onEvent;
      return () => {
        mockWire.youtube = null;
      };
    }
  },
  IslandTipConnector: class {
    constructor(_k: string) {}
    start() {
      return () => {};
    }
  },
}));

/* 段を組むところで投げさせる額（2つめのテストだけ使う）。ほかの額は本物のまま */
const mockThrow: { yen: number | null } = { yen: null };
jest.mock("../season/show/stage", () => {
  const actual = jest.requireActual("../season/show/stage");
  return {
    ...actual,
    stageFor: (...args: unknown[]) => {
      if (mockThrow.yen !== null && args[1] === mockThrow.yen) throw new Error("段を組むところで投げた");
      return actual.stageFor(...args);
    },
  };
});

/* 豚は描かない（.svg を jest が読めない） */
jest.mock("../components/PiggyGauge", () => ({ PiggyGauge: () => null }));

function installFetch() {
  global.fetch = jest.fn(async (input: unknown) => {
    const url = String(input);
    if (url.includes("/island-api/")) {
      if (url.includes("/wss")) return { ok: true, status: 200, json: async () => ({ wss: "wss://example.test/alertbox" }) } as Response;
      if (url.includes("/characters")) return { ok: true, status: 200, json: async () => ({ characters: [] }) } as Response;
      if (url.includes("/fund")) return { ok: true, status: 200, json: async () => ({ currentAmount: 1000, targetAmount: 50000, label: "" }) } as Response;
      if (url.includes("/replay")) return { ok: true, status: 200, json: async () => ({ seq: 0 }) } as Response;
    }
    return { ok: true, status: 200, json: async () => ({}) } as Response;
  }) as unknown as typeof fetch;
}

/** 1件ぶんの用意（絵の温め）にかかる秒。その晩は約5.5秒 */
const PREP_MS = 5500;
/** その晩の時刻（JST）。12月なのでクリスマスの季節 */
const NOW = new Date("2026-12-09T23:28:07+09:00");

type LogLine = { event: string; data: Record<string, unknown> };
let logLines: LogLine[] = [];
const idsOf = (event: string) => logLines.filter((l) => l.event === event).map((l) => String(l.data.id));

async function settle(times = 6) {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await settle(3);
}

let AlertBox: React.ComponentType;
let current: renderer.ReactTestRenderer | null = null;

beforeAll(() => {
  AlertBox = require("../index").default;
  jest.spyOn(console, "log").mockImplementation((line?: unknown) => {
    try {
      const parsed = JSON.parse(String(line));
      if (parsed && typeof parsed.event === "string") logLines.push({ event: parsed.event, data: parsed.data ?? {} });
    } catch {
      /* ログ以外は読み捨てる */
    }
  });
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  logLines = [];
  mockWire.youtube = null;
  mockThrow.yen = null;
  installFetch();
  /* 絵の温めに数秒かかる（そのあいだ `notification` は null のまま） */
  jest
    .spyOn(Image, "prefetch")
    .mockImplementation(() => new Promise<boolean>((r) => setTimeout(() => r(true), PREP_MS)));
});

afterEach(async () => {
  if (current) {
    const tree = current;
    current = null;
    await act(async () => {
      tree.unmount();
    });
    await settle(2);
  }
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

async function mount() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(React.createElement(AlertBox));
  });
  await settle();
  current = tree;
  return tree;
}

const superchat = (id: string, jpy: number): NotificationData => ({
  id,
  type: "superchat",
  amount: jpy,
  currency: "¥",
  jpy,
  message: "m",
  nickname: `テスト-${id}`,
  test: false,
});

/** 受けた・出した・段を決めた、の3列を、送った順と突き合わせる */
function tally(sent: string[]) {
  const out = (seq: string[]) => ({
    乱れ: seq.filter((id, i) => sent.indexOf(id) !== i).length,
    取りこぼし: sent.filter((id) => !seq.includes(id)).length,
    二重: seq.length - new Set(seq).size,
  });
  return {
    受けた: out(idsOf("notificationReceived")),
    出した: out(idsOf("notificationDisplayed")),
    段: out(idsOf("fxPlan")),
  };
}
const clean = { 乱れ: 0, 取りこぼし: 0, 二重: 0 };

describe("1件目の用意のあいだに2件目と3件目が届く", () => {
  it("1件目の notificationDisplayed と fxPlan は各1回。2件目・3件目もその後に1回ずつ", async () => {
    await mount();
    expect(mockWire.youtube).toBeTruthy();

    const sent = ["sc-1", "sc-2", "sc-3"];
    await act(async () => {
      mockWire.youtube!(superchat("sc-1", 3000));
    });
    await settle();
    // 3秒後に2件目、その1秒後に3件目（まだ1件目の用意が明けていない）
    await advance(3000);
    await act(async () => {
      mockWire.youtube!(superchat("sc-2", 500));
    });
    await settle();
    await advance(1000);
    await act(async () => {
      mockWire.youtube!(superchat("sc-3", 500));
    });
    await settle();

    // 1件目の用意が明けたところ。1件目はまだ1回だけ
    await advance(PREP_MS);
    expect(idsOf("notificationDisplayed")).toEqual(["sc-1"]);
    expect(idsOf("fxPlan")).toEqual(["sc-1"]);

    // 全部はけるまで
    for (let t = 0; t < 400; t += 5) await advance(5000);

    expect(tally(sent)).toEqual({ 受けた: clean, 出した: clean, 段: clean });
    // 出す・段を決める、が1件ずつ順に（2件目は1件目の段のあと）
    const order = logLines
      .filter((l) => l.event === "notificationDisplayed" || l.event === "fxPlan")
      .map((l) => `${l.event === "fxPlan" ? "段" : "出"}:${l.data.id}`);
    expect(order).toEqual(["出:sc-1", "段:sc-1", "出:sc-2", "段:sc-2", "出:sc-3", "段:sc-3"]);
    // 季節のある日付で回っている
    expect(logLines.filter((l) => l.event === "fxPlan").map((l) => l.data.theme)).toEqual([
      "christmas",
      "christmas",
      "christmas",
    ]);
  });
});

describe("途中で投げても札を下ろす", () => {
  it("1件目が段を組むところで投げても、2件目と3件目は出る", async () => {
    await mount();
    mockThrow.yen = 666;

    const sent = ["sc-1", "sc-2", "sc-3"];
    await act(async () => {
      mockWire.youtube!(superchat("sc-1", 666));
    });
    await settle();
    await advance(3000);
    await act(async () => {
      mockWire.youtube!(superchat("sc-2", 500));
      mockWire.youtube!(superchat("sc-3", 500));
    });
    await settle();
    for (let t = 0; t < 300; t += 5) await advance(5000);

    // 1件目は投げたので段の行が無い。出したのは1回だけ（投げ直さない）、2件目と3件目はその後に1回ずつ
    expect(idsOf("notificationDisplayed")).toEqual(sent);
    expect(idsOf("fxPlan")).toEqual(["sc-2", "sc-3"]);
    expect(logLines.filter((l) => l.event === "notificationError")).toHaveLength(1);
  });
});
