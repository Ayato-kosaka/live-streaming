/**
 * @jest-environment jsdom
 */

/**
 * 島の応援の配信エフェクト（`tipfx/`。決定の記録 0036・0038）。
 *
 *   npx jest app/alertbox/__tests__/tipfx.test.tsx
 *
 * 守りたいのは4つ。
 *   1. **島の応援にだけ出す。** スパチャ・Doneru・それらのもう一度出すには、DOM も板も組まない（`effect` を持っていても）
 *   2. 出すのは選んだ演出。選ばなかった・知らない id なら、その額の段の演出（2案ある段は先に書いたもの）
 *   3. 選んだ演出は、つなぎ口の1件・もう一度出すの1件から、通知まで運ばれる
 *   4. 表（`site/content/tip.ts`）と描きかた（`MAKERS`）が1つずつ対になっていて、その額で選べる数が決めたとおり
 *      （**選べる形を A から B に替えたら、ここの数え上げを直す**。#1481）
 */
import React from "react";
import renderer, { act } from "react-test-renderer";
import { TIP_EFFECTS, choosableEffects, defaultEffect } from "@/site/content/tip";
import { THEMES } from "../themes";
import { TipFx } from "../tipfx/TipFx";
import { tipFxOf } from "../tipfx/pick";
import { MAKERS } from "../tipfx/effects";
import { toIslandNotification } from "../connectors/IslandTipConnector";
import { toReplayNotification } from "../connectors/replay";
import type { NotificationData } from "../types";

const island = (yen: number, effect?: string): NotificationData => ({
  ...toIslandNotification({ seq: 7, who: "ためし", yen, text: "やあ", at: 0, effect }),
});
const doneru = (yen: number, effect?: string): NotificationData => ({
  id: `d-${yen}`,
  type: "donation",
  amount: yen,
  assetID: null,
  message: "やあ",
  messageType: 1,
  nickname: "ためし",
  test: false,
  ...(effect ? { effect } : {}),
});
const superchat = (yen: number): NotificationData => ({
  id: `s-${yen}`,
  type: "superchat",
  amount: yen,
  currency: "円",
  jpy: yen,
  message: "やあ",
  nickname: "ためし",
  test: false,
});

const box = { durationSec: 45, W: 436, H: 776, band: null };
const mount = (n: NotificationData) => {
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(<TipFx notification={n} {...box} />, {
      createNodeMock: () => ({ getContext: () => null, parentElement: null }),
    });
  });
  return tree!.toJSON() as renderer.ReactTestRendererJSON[] | null;
};

describe("島の応援にだけ出す", () => {
  it.each([
    ["Doneru", doneru(10000)],
    ["Doneru（effect の欄を持っていても）", doneru(10000, "heart")],
    ["スパチャ", superchat(10000)],
    ["スパチャ・Doneru のもう一度出す", toReplayNotification(5, { kind: "donation", yen: 10000, who: "a", text: "b" })],
    ["もう一度出すのスパチャ", toReplayNotification(6, { kind: "superchat", yen: 10000, who: "a", text: "b" })],
  ])("%s → 何も組まない", (_, n) => {
    expect(tipFxOf(n)).toBeNull();
    expect(mount(n)).toBeNull();
  });

  it("島の応援 → back・front の2枚を置く（対照）", () => {
    const json = mount(island(10000, "heart"))!;
    expect(json.map((x) => x.props["data-tipfx"])).toEqual(["back", "front"]);
    expect(json[0].props["data-tipfx-effect"]).toBe("heart");
  });
});

describe("どの演出を出すか", () => {
  it("選ばなかった → その額の段の演出（2案ある段は先に書いたもの）", () => {
    const amounts = [100, 300, 700, 1500, 3000, 7000, 10000];
    expect(amounts.map((y) => tipFxOf(island(y)))).toEqual(["heart", "twinkle", "meteor", "snow", "rainbow", "fireworks", "aurora"]);
  });

  it("選んだ → その演出（1万円でハート・1,000円で雪のうず）", () => {
    expect(tipFxOf(island(10000, "heart"))).toBe("heart");
    expect(tipFxOf(island(1000, "blizzard"))).toBe("blizzard");
  });

  it("知らない id・空 → その額の段の演出", () => {
    expect(tipFxOf(island(10000, "zzz"))).toBe("aurora");
    expect(tipFxOf(island(500, ""))).toBe("meteor");
  });

  it("机の「もう一度出す」の島の1件も、台帳に残った演出で出る", () => {
    const n = toReplayNotification(9, { kind: "island", yen: 10000, who: "a", text: "b", effect: "radiance" });
    expect(n.id.startsWith("island-")).toBe(true);
    expect(tipFxOf(n)).toBe("radiance");
    expect(tipFxOf(toReplayNotification(9, { kind: "island", yen: 10000, who: "a", text: "b" }))).toBe("aurora");
  });

  it("つなぎ口の1件は、選んだ演出を通知に運ぶ（選ばなかった1件には欄が無い）", () => {
    expect((island(1000, "snow") as { effect?: string }).effect).toBe("snow");
    expect("effect" in island(1000)).toBe(false);
  });
});

describe("表と描きかた・選べる数", () => {
  it("表の id と描きかた（MAKERS）は1つずつ対。名前は空でない", () => {
    const ids = TIP_EFFECTS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(MAKERS).sort()).toEqual([...ids].sort());
    for (const e of TIP_EFFECTS) expect(e.name.length).toBeGreaterThan(0);
  });

  it("段の切れ目はスパチャの7色（11月の城の動画の段と同じ）", () => {
    const castle = THEMES.find((t) => t.id === "castle")!;
    expect([...new Set(TIP_EFFECTS.map((e) => e.from))]).toEqual(castle.fxVideo!.tiers.map((t) => t.min));
  });

  /* **選べる形（#1481）。** いまは A（その額までの段の演出から全部）。B（その額の段の演出だけ）になったら
     `choosableEffects` と一緒にここを [1, 2, 1, 2, 1, 1, 2] に直す */
  it("その額で選べる数（A: 1/3/4/6/7/8/10）", () => {
    const at = [100, 200, 500, 1000, 2000, 5000, 10000];
    expect(at.map((y) => choosableEffects(y).length)).toEqual([1, 3, 4, 6, 7, 8, 10]);
    expect([199, 999, 9999, 50000].map((y) => choosableEffects(y).length)).toEqual([1, 4, 8, 10]);
  });

  it("選ばなかったときの演出は、いつもその額で選べるものの中にある", () => {
    for (const y of [100, 150, 200, 499, 500, 1000, 1999, 2000, 4999, 5000, 9999, 10000, 99999]) {
      expect(choosableEffects(y).map((e) => e.id)).toContain(defaultEffect(y));
    }
  });
});
