/**
 * 開いたままの画面が、替わった目標に追いつく（2027-01-01 0:00 の切り替え。#1936）。
 *
 * その晩は年越しの配信で、面は 21:59 から開いたままだった。貯金箱の絵は日付でだるまに替わったのに、
 * 目標と額は開いたときに1回しか読まないので、前の目標の名前と額が残った。
 *
 *   1. 目標が替わったら、開き直さなくても1分ほどで名前・目標・額が替わる
 *   2. 同じ目標のあいだは、口の額が古くても画面の額を減らさない（配信中のスパチャは口の額に遅れて乗る）
 *   3. 読み直しがこけても、出ているものを消さない
 *
 *   npx jest app/alertbox/__tests__/goalRefresh
 */

import React from "react";
import renderer, { act } from "react-test-renderer";
import type { NotificationData } from "../types";

const K = "0123456789abcdef0123456789abcdef";
const mockParams: { k: string } = { k: K };
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
}));

const mockWire: { youtube: ((n: NotificationData) => void) | null } = { youtube: null };
jest.mock("../connectors", () => {
  const quiet = class {
    start() {
      return () => {};
    }
  };
  return {
    DoneruConnector: quiet,
    IslandTipConnector: quiet,
    YouTubeConnector: class {
      start(onEvent: (n: NotificationData) => void) {
        mockWire.youtube = onEvent;
        return () => {};
      }
    },
  };
});

/* 豚の代わりに、渡された額・目標・名前だけを控える（.svg を jest が読めない） */
type Shown = { currentAmount: number; targetAmount: number; label: string };
const mockShown: { last: Shown | null } = { last: null };
jest.mock("../components/PiggyGauge", () => ({
  PiggyGauge: (p: Shown) => {
    mockShown.last = { currentAmount: p.currentAmount, targetAmount: p.targetAmount, label: p.label };
    return null;
  },
}));

const BEFORE: Shown = { currentAmount: 1000, targetAmount: 50000, label: "前の旅" };
const AFTER: Shown = { currentAmount: 0, targetAmount: 80000, label: "次の旅" };
let fund: Shown | null = BEFORE;

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

let tree: renderer.ReactTestRenderer | null = null;

beforeEach(async () => {
  // 季節の外の日（豚が出る日）
  jest.useFakeTimers({ now: new Date("2027-02-10T21:00:00+09:00") });
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
  fund = BEFORE;
  mockShown.last = null;
  global.fetch = jest.fn(async (input: unknown) => {
    const url = String(input);
    const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;
    if (url.includes("/fund")) return fund ? ok(fund) : ({ ok: false, status: 503, json: async () => ({}) } as Response);
    if (url.includes("/wss")) return ok({ wss: "wss://example.test/alertbox" });
    if (url.includes("/characters")) return ok({ characters: [] });
    if (url.includes("/replay")) return ok({ seq: 0 });
    return ok({});
  }) as unknown as typeof fetch;
  const AlertBox: React.ComponentType = require("../index").default;
  await act(async () => {
    tree = renderer.create(React.createElement(AlertBox));
  });
  await advance(50);
});

afterEach(async () => {
  await act(async () => {
    tree?.unmount();
  });
  tree = null;
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const tip = (jpy: number): NotificationData => ({
  id: "sc-1", type: "superchat", amount: jpy, currency: "¥", jpy, message: "m", nickname: "テスト", test: false,
});

describe("開いたままの画面の目標", () => {
  it("目標が替わったら、開き直さなくても1分ほどで名前・目標・額が替わる", async () => {
    expect(mockShown.last).toEqual(BEFORE);
    fund = AFTER;
    await advance(61_000);
    expect(mockShown.last).toEqual(AFTER);
  });

  it("同じ目標のあいだは、口の額が古くても画面の額を減らさない", async () => {
    await act(async () => {
      mockWire.youtube!(tip(2000));
    });
    await advance(61_000);
    // スパチャは半分が貯金箱に入る。口は 1,000円のまま
    expect(mockShown.last).toEqual({ ...BEFORE, currentAmount: 2000 });
  });

  it("読み直しがこけても、出ているものを消さない。次の回で追いつく", async () => {
    fund = null;
    await advance(61_000);
    expect(mockShown.last).toEqual(BEFORE);
    fund = AFTER;
    await advance(61_000);
    expect(mockShown.last).toEqual(AFTER);
  });
});
