/**
 * キャラクターの絵が読めなかったときの、名簿の読み直しの判定（`charRefetch.ts`。着せ替え・決定の記録 0040 の決定8）。
 *
 * 守りたいのは3つ。
 * - **連打しない**: 前の読み直しから60秒は読み直さない
 * - **同時に2本走らせない**: 走っているあいだに来た2本目は、1本目の答えを待つ
 * - **URL が変わったときだけ出し直す**: 変わっていなければ既定の絵（null）
 *
 * 対照: 60秒の守りを外すと（`refetchDecision` の `now - gate.lastAt < gapMs` を false に）、
 * 「60秒」の足だけが落ちる（同時2本・URL の足は落ちない）。
 *
 *   npx jest app/alertbox/__tests__/charRefetch.test.ts
 */
import {
  CHAR_REFETCH_GAP_MS,
  changedIconUrl,
  createCharRefetch,
  refetchDecision,
  shownCharUrl,
} from "../charRefetch";
import { toViewers } from "../matching.utils";
import type { AlertboxCharacter } from "../types";

/** 作り物の1人（名前も URL も架空） */
const person = (full: string | null, name = "@sample-kame"): AlertboxCharacter => ({
  id: "c-sample",
  emoji: "🐢",
  channelName: name,
  aliases: ["さんぷる"],
  plain: full === null ? null : { full, sizes: {}, w: null, h: null },
  scene: null,
});

describe("60秒の守り（連打しない）", () => {
  it("一度も読み直していなければ読み直す", () => {
    expect(refetchDecision({ lastAt: null, inFlight: false }, 1_000)).toBe("go");
  });

  it("前の読み直しから60秒たっていなければ読み直さない", () => {
    const gate = { lastAt: 100_000, inFlight: false };
    expect(refetchDecision(gate, 100_000 + 1)).toBe("tooSoon");
    expect(refetchDecision(gate, 100_000 + CHAR_REFETCH_GAP_MS - 1)).toBe("tooSoon");
  });

  it("60秒たてば、また読み直す", () => {
    const gate = { lastAt: 100_000, inFlight: false };
    expect(refetchDecision(gate, 100_000 + CHAR_REFETCH_GAP_MS)).toBe("go");
  });

  it("絵が読めないたびに叩かない: 60秒のうちに何度こけても、口へは1回", async () => {
    let t = 0;
    let calls = 0;
    const rf = createCharRefetch(async () => {
      calls += 1;
      return true;
    }, () => t);
    expect((await rf.run()).decision).toBe("go");
    for (const dt of [1_000, 20_000, 59_999]) {
      t = dt;
      const r = await rf.run();
      expect(r).toEqual({ decision: "tooSoon", ok: false });
    }
    expect(calls).toBe(1);
    t = 60_000;
    expect((await rf.run()).decision).toBe("go");
    expect(calls).toBe(2);
  });

  it("10分ごとの読み直しは60秒の守りを通らず、時刻も付けない（直後に絵がこけても読み直せる）", async () => {
    let t = 0;
    let calls = 0;
    const rf = createCharRefetch(async () => {
      calls += 1;
      return true;
    }, () => t);
    await rf.run({ timer: true });
    t = 5_000;
    // 10分ごとの読み直しの5秒後に着替えて、絵がこけた
    expect((await rf.run()).decision).toBe("go");
    expect(calls).toBe(2);
  });
});

describe("同時に2本走らせない", () => {
  it("走っているあいだに来た2本目は口を叩かず、1本目の答えを受け取る", async () => {
    let calls = 0;
    let release!: (v: boolean) => void;
    const rf = createCharRefetch(
      () =>
        new Promise<boolean>((r) => {
          calls += 1;
          release = r;
        }),
      () => 0,
      // 60秒の守りに頼らない（守りが無くても2本目は出ない、を見る）
      0
    );
    const a = rf.run();
    const b = rf.run();
    const c = rf.run({ timer: true });
    expect(calls).toBe(1);
    expect(rf.gate.inFlight).toBe(true);
    release(true);
    expect(await a).toEqual({ decision: "go", ok: true });
    expect(await b).toEqual({ decision: "inFlight", ok: true });
    expect(await c).toEqual({ decision: "inFlight", ok: true });
    expect(rf.gate.inFlight).toBe(false);
  });

  it("読み直しがこけても（投げても）走っている印は外れる", async () => {
    let calls = 0;
    const rf = createCharRefetch(async () => {
      calls += 1;
      throw new Error("503");
    }, () => 0, 0);
    expect(await rf.run()).toEqual({ decision: "go", ok: false });
    expect(rf.gate.inFlight).toBe(false);
    expect((await rf.run()).decision).toBe("go");
    expect(calls).toBe(2);
  });
});

describe("URL が変わったか", () => {
  const OLD = "https://storage.example.test/island/characters/c-sample/plain-full.png?token=old";
  const NEW = "https://storage.example.test/island/characters/c-sample/plain-full.webp?token=new";

  it("着替えて URL が変わっていれば、新しい URL", () => {
    expect(changedIconUrl(toViewers([person(NEW)]), "@sample-kame", OLD)).toBe(NEW);
    // 呼び名で当たる人も同じ
    expect(changedIconUrl(toViewers([person(NEW)]), "さんぷる", OLD)).toBe(NEW);
  });

  it("変わっていなければ null（既定の絵に落とす）", () => {
    expect(changedIconUrl(toViewers([person(OLD)]), "@sample-kame", OLD)).toBeNull();
  });

  it("名簿から居なくなった・絵が無くなった → null", () => {
    expect(changedIconUrl(toViewers([person(NEW, "@other-sample")]), "@sample-kame", OLD)).toBeNull();
    expect(changedIconUrl(toViewers([person(null)]), "@sample-kame", OLD)).toBeNull();
    expect(changedIconUrl([], "@sample-kame", OLD)).toBeNull();
  });
});

describe("いま出す絵（読めなかった URL の置き換え）", () => {
  const DEF = "https://cdn.example.test/default.gif";

  it("こけていなければそのまま。URL が無ければ既定の絵", () => {
    expect(shownCharUrl("u1", DEF, new Map())).toBe("u1");
    expect(shownCharUrl(null, DEF, new Map())).toBe(DEF);
  });

  it("置き換え先が決まるまでは何も出さない（壊れた絵・空の枠を出さない）", () => {
    expect(shownCharUrl("u1", DEF, new Map([["u1", null]]))).toBeNull();
  });

  it("新しい URL に置き換える。新しいのもこけたら既定の絵", () => {
    expect(shownCharUrl("u1", DEF, new Map([["u1", "u2"]]))).toBe("u2");
    expect(shownCharUrl("u1", DEF, new Map<string, string | null>([["u1", "u2"], ["u2", DEF]]))).toBe(DEF);
  });
});
