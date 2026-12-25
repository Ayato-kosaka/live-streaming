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

/* React の、開発の側の確かめ（重い）を読まない。部品より先に決める */
process.env.NODE_ENV ??= "production";
const SITE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const ROOT = join(SITE, "..");
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

/**
 * ブラウザのふり。時計は進まず（`window.setTimeout` は呼ばれない）、音・絵・動きは何もしない。
 * 部品を読む前に置く（読んだときの環境で分かれる部品も、画面の側として読む）
 */
function fakeDom() {
  const el = () => ({ style: {}, setAttribute() {}, addEventListener() {}, removeEventListener() {}, appendChild() {}, remove() {}, getContext: () => null });
  const on = { addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true };
  const box = new Map();
  const store = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => void box.set(k, String(v)), removeItem: (k) => void box.delete(k) };
  const doc = { ...on, body: el(), documentElement: el(), head: el(), visibilityState: "visible", hidden: false, activeElement: null, cookie: "", createElement: el, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, fonts: { ready: Promise.resolve(), load: async () => [] } };
  const win = { ...on, document: doc, localStorage: store, sessionStorage: store, innerWidth: 390, innerHeight: 844, devicePixelRatio: 2, scrollTo() {}, /* 閉じる動き（0.25秒まで）のあとにすることだけを、待たずに走らせる。長い時計（知らせが消える・送り直す）は進めない */ setTimeout: (f, ms = 0) => (ms <= 250 && setImmediate(f), 0), clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, matchMedia: () => ({ ...on, matches: true, addListener() {}, removeListener() {} }), location: new URL("http://127.0.0.1/"), history: { state: null, pushState() {}, replaceState() {}, back() {} }, navigator: globalThis.navigator, performance, getComputedStyle: () => ({ getPropertyValue: () => "" }) };
  for (const k of ["requestAnimationFrame", "cancelAnimationFrame", "matchMedia", "localStorage", "sessionStorage", "getComputedStyle"]) globalThis[k] = win[k];
  globalThis.Image = class { decode() { return Promise.resolve(); } };
  globalThis.document = doc;
  globalThis.window = win;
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
   * @return `me` 口の答え・`doc` 書類・`call(操作)` 続けて送る・`other(名前)` 同じ島のほかの人が送る口・`at(時刻)` 時計を進める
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
    const callAs = (uid, db) => async (act) => {
      const world = await sv.readWorld(db);
      const route = sv.routeOf(await sv.readSwitch4(db), who);
      const body = act ? eng.parseAct4({ op: `op-${n}-${"0".repeat(12)}`.slice(0, 20), ...act }, parts.REG4) : null;
      if (act && !body) return { ok: false, why: "bad-request" };
      return sv.serve4(db, { uid, who, now: clock, seed: (1234567 + ++n * 2654435761) >>> 0, world, route, act: body, card: null }, parts.REG4);
    };
    const call = callAs(uid, db);
    const r = await call(null);
    if (!r.me) throw new Error(`${state.id} の人の答えが無い（${r.why}）`);
    /** 同じ島の、ほかの人（市場の相手）。書類はこの人の写し。本番では別のサーバーに当たるので、口の手元の控えも別にする */
    const other = async (name) => (await db.doc(sv.pathOf("live", name)).set({ ...(d ?? (await doc(states.get("rich"), name))), uid: name }), callAs(name, Object.create(db)));
    return { me: JSON.parse(JSON.stringify(r.me)), doc: d, call, other, db, uid, at: (t) => void (clock = t) };
  }
  return { ...G, states, view };
}
