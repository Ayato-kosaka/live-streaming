/**
 * **画面 × 状態を、ブラウザ無しで字と HTML にする土台。**（これ自体は確かめではない）
 *
 *     import { open4 } from "./_render4/mat.mjs";
 *     const R = await open4();                 // 口と部品を読む（対照は open4({ swap: { "site/…tsx": 字 } })）
 *     const { me, call } = await R.view("rich"); // その状態の人の、口の本物の答え
 *
 * 口は `functions/src` をそのまま手元の偽の置き場につなぐ（撮影の道具 `tools/sprites/game_tour.mjs` と同じ状態の表・同じ式）。
 * 画面の部品は `react-dom/server` で描く。効果（`useEffect`）は走らないので、開いた直後の1枚だけが見える。
 */
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { more } from "./states.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const ROOT = join(SITE, "..");
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

/** 押せる所が在る世界のふり（`createPortal` の行き先など。中身は使わない） */
function fakeDom() {
  globalThis.document ??= { body: {}, addEventListener() {}, removeEventListener() {}, querySelectorAll: () => [], querySelector: () => null };
}

/** 検査の「いま」。回す日で答えが変わらないように止める（口も画面も、この時計を見る） */
export const NOW = Date.UTC(2026, 11, 23, 3);
function stopClock(now) {
  const Real = Date;
  globalThis.Date = class extends Real {
    constructor(...a) {
      super(...(a.length ? a : [now]));
    }
    static now() {
      return now;
    }
  };
}

export async function open4({ swap = {}, now = NOW } = {}) {
  stopClock(now);
  register("./hook.mjs", import.meta.url, { data: { swap } });
  fakeDom();
  const F = "functions/src/game/v4/";
  const [tour, figs, sv, parts, eng, mig, harness] = await Promise.all(["tools/sprites/game_tour.mjs", "tools/sprites/play_figs.mjs", `${F}serve.ts`, `${F}parts.ts`, `${F}engine.ts`, `${F}migrate.ts`, "functions/selftest/game_harness.mjs"].map(imp));
  const states = new Map([...tour.STATES, figs.STATES.find((s) => s.id === "life")].map((s) => [s.id, s]));
  const G = { tour, sv, parts, eng, mig, harness, imp, now };
  for (const s of await more(G, (id) => states.get(id))) states.set(s.id, s);

  const base = new Map();
  /** その状態の人の書類（`patch` は同じものを何度も当てない） */
  async function doc(state, uid) {
    if (state.id !== "existing" && state.from !== "existing") return null;
    if (!base.has(state.id)) {
      const out = mig.migratePlayer({ ...tour.EXISTING_V3(now), uid }, { now });
      if (out.kind !== "write") throw new Error(`前からの人の書類を移せない（${out.kind}）`);
      base.set(state.id, state.patch ? await state.patch(out.doc, now) : out.doc);
    }
    return structuredClone(base.get(state.id));
  }
  /**
   * @param id 状態の名前（か、状態そのもの）
   * @param edit 書類に最後に手を入れる
   * @return `me` 口の答え・`call(操作)` 続けて送る・`at(時刻)` 時計を進める
   */
  async function view(id, edit) {
    const state = typeof id === "string" ? states.get(id) : id;
    if (!state) throw new Error(`${id} という状態は無い`);
    const { db } = harness.makeDb();
    const uid = "tour";
    const who = { operator: false, tester: false, open: true };
    await db.doc(sv.SWITCH_PATH).set({ mode: "v4", cutoverAt: 0, marketStopAt: null });
    let d = await doc(state, uid);
    if (d && edit) d = edit(d, now) ?? d;
    if (d) await db.doc(sv.pathOf("live", uid)).set(d);
    if (state.seed) await state.seed(db, now);
    let n = 0;
    let clock = now;
    const call = async (act) => {
      const world = await sv.readWorld(db);
      const route = sv.routeOf(await sv.readSwitch4(db), who);
      const body = act ? eng.parseAct4({ op: `op-${n}-${"0".repeat(12)}`.slice(0, 20), ...act }, parts.REG4) : null;
      if (act && !body) return { ok: false, why: "bad-request" };
      return sv.serve4(db, { uid, who, now: clock, seed: (1234567 + ++n * 2654435761) >>> 0, world, route, act: body, card: null }, parts.REG4);
    };
    const r = await call(null);
    if (!r.me) throw new Error(`${state.id} の人の答えが無い（${r.why}）`);
    return { me: JSON.parse(JSON.stringify(r.me)), call, db, uid, at: (t) => void (clock = t) };
  }
  return { ...G, states, view };
}
