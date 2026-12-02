/**
 * キャラクターの絵が読めなかったら、名簿を読み直して出し直す（着せ替え・決定の記録 0040 の決定8）を、
 * 本物の画面（`index.tsx`）で見る。判定そのものの試験は `charRefetch.test.ts`。
 *
 * 着替えると置き場の原寸の URL（合言葉つき）が変わり、手元に持っていた URL は 403/404 になる。
 * - 出す前に読めない（温めがこける）→ 名簿を読み直し、URL が変わっていればそれで出す
 * - 出したあとで読めない（`<Image>` がこける）→ 同じ
 * - 変わっていない・読み直しもこけた → 既定の絵（壊れた絵を出さない）
 * - 60秒のうちは読み直さない（口を連打しない）
 * - ログに名前も URL も出さない
 *
 *   npx jest app/alertbox/__tests__/charRecover.test.tsx
 */

import React from "react";
import renderer, { act } from "react-test-renderer";
import { Image } from "react-native";
import type { AlertboxCharacter, NotificationData } from "../types";

jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({
    k: "0123456789abcdef0123456789abcdef",
    source: "doneru",
    theme: "none",
  }),
}));

const mockWire: { emit: ((n: NotificationData) => void) | null } = { emit: null };
jest.mock("../connectors", () => ({
  DoneruConnector: class {
    constructor(_wss: string) {}
    start(onNotification: (n: NotificationData) => void) {
      mockWire.emit = onNotification;
      return () => {};
    }
  },
  YouTubeConnector: class {
    constructor(_k: string) {}
    start() {
      return () => {};
    }
  },
}));

jest.mock("../components/PiggyGauge", () => ({ PiggyGauge: () => null }));

/** 作り物の1人。着替える前と後の原寸の URL（どちらも架空） */
const NAME = "@sample-kame";
const OLD = "https://storage.example.test/island/characters/c-sample/plain-full.png?token=before";
const NEW = "https://storage.example.test/island/characters/c-sample/plain-full.webp?token=after";
const DEFAULT_PREFIX = "https://d1ewxqdha2zjcd.cloudfront.net/assets/images/";

const chars = (full: string): AlertboxCharacter[] => [
  {
    id: "c-sample",
    emoji: "🐢",
    channelName: NAME,
    aliases: [],
    plain: { full, sizes: {}, w: null, h: null },
    scene: null,
  },
];

/** `/characters` の1回ごとの答え（URL＝その絵で返す / fail＝503） */
const plan: (string | "fail")[] = [];
let charactersCalls = 0;
/** 温め（`Image.prefetch`）がこける URL＝もう読めない URL */
const unreadable = new Set<string>();

type LogLine = { event: string; data: Record<string, unknown> };
let logLines: LogLine[] = [];
const logsOf = (event: string) => logLines.filter((l) => l.event === event);

function installFetch() {
  charactersCalls = 0;
  global.fetch = jest.fn(async (input: unknown) => {
    const url = String(input);
    if (url.includes("/characters")) {
      const p = plan[charactersCalls] ?? "fail";
      charactersCalls += 1;
      if (p === "fail") return { ok: false, status: 503, statusText: "fail" } as Response;
      return { ok: true, status: 200, json: async () => ({ characters: chars(p) }) } as Response;
    }
    if (url.includes("/wss")) {
      return { ok: true, json: async () => ({ wss: "wss://example.test/alertbox" }) } as Response;
    }
    return { ok: true, json: async () => ({ currentAmount: 0, targetAmount: 1, label: "" }) } as Response;
  }) as unknown as typeof fetch;
}

const donation = (): NotificationData => ({
  id: "n1",
  amount: 0,
  assetID: null,
  message: "ありがとう",
  messageType: 1,
  nickname: NAME,
  test: true,
  type: "donation",
});

async function settle(times = 20) {
  for (let i = 0; i < times; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

function charImages(tree: renderer.ReactTestRenderer) {
  return tree.root
    .findAllByType(Image)
    .filter((img) => img.props.source && typeof img.props.source.uri === "string");
}
const shownImage = (tree: renderer.ReactTestRenderer): string | null => charImages(tree)[0]?.props.source.uri ?? null;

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
  jest.spyOn(Image, "prefetch").mockImplementation(async (url: string) => {
    if (unreadable.has(url)) throw new Error("403");
    return true;
  });
});

beforeEach(() => {
  jest.useFakeTimers();
  logLines = [];
  plan.length = 0;
  unreadable.clear();
  mockWire.emit = null;
  installFetch();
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

async function fire(tree: renderer.ReactTestRenderer) {
  expect(mockWire.emit).toBeTruthy();
  await act(async () => {
    mockWire.emit!(donation());
  });
  await settle();
  return shownImage(tree);
}

/** アラートが下がるまで（30秒 + フェード）と、さらに `extraMs` 進める */
async function passAlert(extraMs = 0) {
  await act(async () => {
    jest.advanceTimersByTime(31_000 + extraMs);
  });
  await settle();
}

/** 新しく足したログ2つに、名前も URL も出ていない */
function expectNoSecrets() {
  const text = JSON.stringify([...logsOf("charImageError"), ...logsOf("charRefetch")]);
  expect(text).not.toContain("sample");
  expect(text).not.toContain("http");
  expect(text).not.toContain("token");
}

describe("出す前に読めない（温めがこける）", () => {
  it("対照: 読めれば読み直さない（名簿は起動の1回だけ）", async () => {
    plan.push(OLD, NEW);
    const tree = await mount();
    expect(await fire(tree)).toBe(OLD);
    expect(charactersCalls).toBe(1);
    expect(logsOf("charRefetch")).toHaveLength(0);
  });

  it("着替えで URL が変わっていれば、読み直した URL で出す", async () => {
    plan.push(OLD, NEW);
    unreadable.add(OLD);
    const tree = await mount();
    expect(await fire(tree)).toBe(NEW);
    expect(charactersCalls).toBe(2);
    expect(logsOf("charImageError").map((l) => l.data)).toEqual([{ where: "prefetch", isDefault: false }]);
    expect(logsOf("charRefetch").map((l) => l.data)).toEqual([
      { where: "prefetch", decision: "go", fetched: true, changed: true, used: true, roster: 1 },
    ]);
    expectNoSecrets();
  });

  it("変わっていなければ既定の絵。60秒のうちは読み直さず、60秒たてばまた読み直す", async () => {
    plan.push(OLD, OLD, NEW);
    unreadable.add(OLD);
    const tree = await mount();
    expect(await fire(tree)).toMatch(DEFAULT_PREFIX);
    expect(charactersCalls).toBe(2);

    await passAlert();
    expect(await fire(tree)).toMatch(DEFAULT_PREFIX);
    expect(charactersCalls).toBe(2);
    expect(logsOf("charRefetch").map((l) => l.data.decision)).toEqual(["go", "tooSoon"]);

    await passAlert(30_000);
    expect(await fire(tree)).toBe(NEW);
    expect(charactersCalls).toBe(3);
    expectNoSecrets();
  });

  it("読み直しがこけたら既定の絵。抱えている名簿は捨てない", async () => {
    plan.push(OLD, "fail");
    unreadable.add(OLD);
    const tree = await mount();
    expect(await fire(tree)).toMatch(DEFAULT_PREFIX);
    expect(charactersCalls).toBe(2);
    expect(logsOf("fetchCharactersError")[0].data.kept).toBe(1);
    expect(logsOf("charRefetch")[0].data).toMatchObject({ decision: "go", fetched: false, changed: false });
    // 名簿は残っている（当たらなかった、にはならない）
    expect(logsOf("viewerNotMatched")).toHaveLength(0);
  });
});

describe("出したあとで読めない（`<Image>` がこける）", () => {
  async function breakShown(tree: renderer.ReactTestRenderer) {
    const img = charImages(tree)[0];
    unreadable.add(img.props.source.uri);
    await act(async () => {
      img.props.onError?.({});
    });
    await settle();
  }

  it("読み直して URL が変わっていれば、その URL で出し直す", async () => {
    plan.push(OLD, NEW);
    const tree = await mount();
    expect(await fire(tree)).toBe(OLD);
    await breakShown(tree);
    expect(shownImage(tree)).toBe(NEW);
    expect(charactersCalls).toBe(2);
    expect(logsOf("charImageError").map((l) => l.data)).toEqual([{ where: "main", isDefault: false }]);
    expect(logsOf("charRefetch")[0].data).toMatchObject({ where: "main", decision: "go", changed: true, used: true });
    expectNoSecrets();
  });

  it("変わっていなければ既定の絵に落とす（読めない絵を出したままにしない）", async () => {
    plan.push(OLD, OLD);
    const tree = await mount();
    expect(await fire(tree)).toBe(OLD);
    await breakShown(tree);
    const urls = charImages(tree).map((i) => i.props.source.uri);
    expect(urls).toHaveLength(1);
    expect(urls[0]).toMatch(DEFAULT_PREFIX);
  });

  it("同じ絵のこけた知らせを2回受けても、読み直しは1本", async () => {
    plan.push(OLD, NEW, NEW);
    const tree = await mount();
    expect(await fire(tree)).toBe(OLD);
    const img = charImages(tree)[0];
    await act(async () => {
      img.props.onError?.({});
      img.props.onError?.({});
    });
    await settle();
    expect(charactersCalls).toBe(2);
    expect(shownImage(tree)).toBe(NEW);
  });
});
