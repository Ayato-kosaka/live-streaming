/**
 * @jest-environment jsdom
 */

/**
 * 応援の配信エフェクトの試作（`tipfx/`。#1481）。
 *
 *   npx jest app/alertbox/__tests__/tipfxProto.test.tsx
 *
 * 守りたいのは3つ。
 *   1. **`?fxproto=` が無い（本番の URL）ときは何も組まない**（DOM も板も無い）。知らない値・空でも同じ
 *   2. 段の切れ目はスパチャの7色（11月の城の動画の段と同じ）。組の名前はどれも中身（描く関数）と名前を持つ
 *   3. 組 a・b と名前で、額ごとに流すエフェクトが決まる
 */
import React from "react";
import renderer, { act } from "react-test-renderer";
import { THEMES } from "../themes";
import { PROTO_CUTS, TipFxProto, protoEffect, protoTier } from "../tipfx/TipFxProto";
import { MAKERS } from "../tipfx/effects";
import protos from "../tipfx/protos.json";

const props = { yen: 1500, seed: "t-1", durationSec: 45, W: 436, H: 776, band: null };

describe("旗が無ければ何も組まない", () => {
  it.each([[undefined], [""], ["  "], ["zzz"], [["nope"]], ["fx"]])("fxproto=%p", (raw) => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TipFxProto raw={raw as string | undefined} {...props} />);
    });
    expect(tree!.toJSON()).toBeNull();
  });

  it("旗があれば back・front の2枚を置く（対照）", () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TipFxProto raw="a" {...props} />, { createNodeMock: () => ({ getContext: () => null, parentElement: null }) });
    });
    const json = tree!.toJSON() as renderer.ReactTestRendererJSON[];
    expect(json.map((n) => n.props["data-tipfx"])).toEqual(["back", "front"]);
    expect(json[0].props["data-tipfx-effect"]).toBe("snow");
  });
});

describe("段と組", () => {
  it("切れ目はスパチャの7色（城の動画の段と同じ）", () => {
    const castle = THEMES.find((t) => t.id === "castle")!;
    expect(PROTO_CUTS).toEqual(castle.fxVideo!.tiers.map((t) => t.min));
    expect(protos.amounts.map(protoTier)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect([199, 200, 999, 1000, 9999, 10000, 50000].map(protoTier)).toEqual([0, 1, 2, 3, 5, 6, 6]);
  });

  it("組はどれも7段で、中身と名前がある", () => {
    for (const set of Object.values(protos.sets)) {
      expect(set).toHaveLength(7);
      for (const id of set) {
        expect(MAKERS[id]).toBeInstanceOf(Function);
        expect((protos.names as Record<string, string>)[id]).toBeTruthy();
      }
    }
    expect(Object.keys(MAKERS).sort()).toEqual(Object.keys(protos.names).sort());
  });

  it("組 a・b・名前で、額ごとのエフェクトが決まる", () => {
    expect(protos.amounts.map((y) => protoEffect("a", y))).toEqual(protos.sets.a);
    expect(protos.amounts.map((y) => protoEffect("B", y))).toEqual(protos.sets.b);
    expect(protoEffect("snow", 100)).toBe("snow");
    expect(protoEffect(undefined, 100)).toBeNull();
  });
});
