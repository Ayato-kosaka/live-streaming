/**
 * **島のくらし Ver.4 の音**（`site/components/game/v4/sound/`。決定の記録 0118・`docs/island-game-v4-screens.md` 17章）の確かめ。
 *
 *     node site/selftest/gamev4_sound_selftest.mjs
 *     BREAK=eager node site/selftest/gamev4_sound_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * 音は機械では聴けないので、数で見る。ブラウザの音の口は、呼ばれ方を記録する代わりの物（`Ctx`）に差し替えて動かす。
 * **本物のブラウザ・実機で鳴るかは、ここでは分からない**（iPhone の消音の切り替え・裏からの戻りは人が確かめる）。
 *
 * | 足 | 見ること |
 * | --- | --- |
 * | mouth | 押す前は音の口が0個。「島を歩く」のあとは1個で動く。何回触っても増えない |
 * | away | 裏で止まり、戻って動く（絞りきる前に戻っても）。戻っても時計が進まない口は捨て、次に触ったときに作り直す |
 * | call | 画面が隠れないまま端末に口を止められても（着信・Siri・目覚まし）、次に触ると鳴る。動かなければ作り直す |
 * | net | 鳴らす側を取りに行けなくても、次に触ったときにもう1回取りに行く |
 * | off | 1回で消え、読み直しても消えたまま（口も作らない）。出すと、つまみの前の値で鳴る |
 * | one | 1回の操作で鳴るのは1つ。採集は、体が届いた瞬間の音だけ。なぞっただけの指では鳴らない |
 * | warm | 1回だけ鳴る音を全部、先に作る。まだ無い長い音を、鳴らす瞬間に作って画面を止めない |
 * | route | 合図の全部に答えがある。足音は主人公だけ・地面ごと・同じ1粒を続けない・遅れた足音は捨てる |
 * | wave | 作った波形の長さ・高さ・帯・大きさ・割れ・ぷつ音が、依頼の数に合う（`tools/game/sound/measure.mjs`） |
 * | memory | 持つ波形の合計が 8MB 以下（全部の効果音＋輪＋曲1つ） |
 * | seats | 同時は 16（軽い端末は 8）。超えたら、まわりの音 → 足音の順に捨てる |
 * | around | 川からの距離で水の大きさが依頼の式どおり。左右が入れ替わる。輪は3つまで。軽い端末は風だけ |
 * | hush | 動画が鳴るあいだ島の音が0（300ms で絞り、600ms で戻す） |
 * | peak | いちばん重なる場面を、つまみを上げきって鳴らしても、出口で −1dBFS を超えない |
 * | score | 節の6音と長さ・ドリアの音だけ・旋律の無い小節・1秒の音数。節を鳴らした波形の高さと拍が譜面に合う |
 * | hold | 曲は切の印のあいだ何もしない。入れても軽い端末では鳴らない。間に合わない音は捨てる |
 * | small | はじめの束に入る `tap.ts` が 1KB 以内で、`engine.ts` を直に読まない。音の口を作る所が1か所だけ |
 * | film | 音つきの動画の道具が、記録から同じ音を作り、ずれと、鳴らなかった合図を数える |
 *
 * どの足にも、守りを1つ外した写し（`CONTROLS`）がある。引数なしで全部の写しも回し、狙った足だけが落ちることを見る。
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { compile, SITE, SOUND, unionOf, world } from "../../tools/game/sound/load.mjs";
import { checkAll } from "../../tools/game/sound/measure.mjs";
import { drift, judge, limit, mixdown } from "../../tools/game/sound/mixdown.mjs";
import { checkNotes, density, jingle, lay, tape } from "../../tools/game/sound/play.mjs";
import { db, peak } from "../../tools/game/sound/wav.mjs";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ======================================================= 代わりのブラウザ */

class Param {
  constructor(v = 0) {
    this.value = v;
    this.log = [];
  }
  cancelScheduledValues() {}
  setValueAtTime(v, t) {
    this.value = v;
    this.log.push(["set", v, t]);
  }
  linearRampToValueAtTime(v, t) {
    this.value = v;
    this.log.push(["line", v, t]);
  }
  setTargetAtTime(v, t, k) {
    this.value = v;
    this.log.push(["to", v, t, k]);
  }
}
class Node_ {
  constructor(kind) {
    this.kind = kind;
    this.to = [];
  }
  connect(n) {
    this.to.push(n);
    return n;
  }
}

/**
 * 代わりの画面1枚。`store` を渡すと、前に残した字で始まる（読み直し）。`stuck` は一度止まると戻らない口、`dumb` は初めの何個かの
 * 口が動き出さない、`offline` は `engine.ts` を取りに行くのに何回失敗するか
 */
function screen({ store = new Map(), mock = true, edit, stuck = false, dumb = 0, offline = 0 } = {}) {
  const made = [];
  class Ctx {
    constructor() {
      this.state = "suspended";
      this.t0 = null;
      this.held = 0;
      this.destination = new Node_("out");
      this.started = [];
      this.stuck = stuck;
      this.dumb = made.length < dumb;
      this.onstatechange = null;
      made.push(this);
    }
    /* 本物と同じく、変わったことはあとから知らせる */
    turn(state) {
      if (this.state === state) return;
      this.state = state;
      setTimeout(() => this.onstatechange?.(), 0);
    }
    get currentTime() {
      return this.held + (this.t0 === null ? 0 : (performance.now() - this.t0) / 1000);
    }
    resume() {
      if (this.dumb || (this.stuck && this.held > 0)) return Promise.resolve(); /* 戻ると言うだけで、動かない口 */
      if (this.t0 === null) this.t0 = performance.now();
      this.turn("running");
      return Promise.resolve();
    }
    suspend() {
      this.held = Math.max(1e-6, this.currentTime);
      this.t0 = null;
      this.turn("suspended");
      return Promise.resolve();
    }
    /** 端末が口を止める（画面は隠れない） */
    interrupt() {
      this.suspend();
      this.turn("interrupted");
    }
    close() {
      this.turn("closed");
      return Promise.resolve();
    }
    createBuffer(n, length, sampleRate) {
      const x = new Float32Array(length);
      return { length, numberOfChannels: n, duration: length / sampleRate, sampleRate, getChannelData: () => x };
    }
    createGain() {
      return Object.assign(new Node_("gain"), { gain: new Param(1) });
    }
    createStereoPanner() {
      return Object.assign(new Node_("pan"), { pan: new Param(0) });
    }
    createBiquadFilter() {
      return Object.assign(new Node_("lp"), { frequency: new Param(350), type: "" });
    }
    createDynamicsCompressor() {
      return Object.assign(new Node_("limit"), Object.fromEntries(["threshold", "knee", "ratio", "attack", "release"].map((k) => [k, new Param()])));
    }
    createBufferSource() {
      const s = Object.assign(new Node_("src"), { buffer: null, loop: false, playbackRate: new Param(1), start: (t) => (s.at = t), stop: (t = 0) => (s.end = t) });
      this.started.push(s);
      return s;
    }
  }
  const target = () => {
    const ears = {};
    return {
      addEventListener: (k, f) => (ears[k] ??= new Set()).add(f),
      removeEventListener: (k, f) => ears[k]?.delete(f),
      fire: (k, e = {}) => [...(ears[k] ?? [])].forEach((f) => f(e)),
      count: () => Object.values(ears).reduce((n, s) => n + s.size, 0),
    };
  };
  const document = Object.assign(target(), { visibilityState: "visible", video: false, querySelector: () => (document.video ? {} : null) });
  const window = Object.assign(target(), {
    AudioContext: Ctx,
    location: { hostname: mock ? "127.0.0.1" : "ayato-arigato.com", search: mock ? "?gamemock=1" : "" },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
  });
  let fail = offline;
  const stub = {
    get "./engine"() {
      if (fail-- > 0) throw new Error("取りに行けない");
      return load("engine");
    },
  };
  const load = world({ globals: { window, document }, edit, stub: offline ? stub : {} });
  /** ボタンの代わり */
  const el = (cls = "", attrs = {}, text = "") => {
    const e = {
      disabled: false,
      textContent: text,
      getAttribute: (k) => attrs[k] ?? null,
      matches: (q) => q.split(",").some((s) => (s.startsWith(".") ? cls.split(" ").includes(s.slice(1)) : s === `[role=${attrs.role}]`)),
      closest: () => e,
    };
    return e;
  };
  const press = (e, { dx = 0, key = false } = {}) => {
    if (!key) {
      document.fire("pointerdown", { target: e, button: 0, clientX: 10, clientY: 10 });
      document.fire("pointerup", { target: e, button: 0, clientX: 10 + dx, clientY: 10 });
    }
    document.fire("click", { target: e, detail: key ? 0 : 1 });
  };
  const hide = (on) => {
    document.visibilityState = on ? "hidden" : "visible";
    document.fire("visibilitychange");
  };
  return { load, made, store, document, window, el, press, hide, heard: () => (window.__snd ?? []).filter((h) => h.ev === "cue"), all: () => window.__snd ?? [] };
}

/** 「島を歩く」を押して、鳴らせる所まで進める */
async function walkIn(o) {
  const s = screen(o);
  const tap = s.load("tap");
  tap.openSound();
  await wait(5);
  return { ...s, tap, eng: tap.sound(), act: s.load("act"), store4: s.load("store") };
}
const done = (s) => s.eng?.stopAll();
/** 先に作る波形が、全部できるまで待つ */
async function made(s) {
  const eng = s.load("tap").sound();
  for (let i = 0; i < 1200 && eng.peek().making; i++) await wait(25);
}
const names = (list) => list.map((h) => h.id.split("#")[0]);

/* ======================================================= 足 */

const LEGS = {
  async mouth(ok, edit) {
    const s = screen({ edit });
    const tap = s.load("tap");
    ok(s.made.length === 0, `押す前に音の口が ${s.made.length} 個`);
    ok(s.document.count() === 0, "押す前に、画面の聞き手が付いている");
    tap.openSound();
    await wait(5);
    ok(s.made.length === 1 && s.made[0].state === "running", `押したあとの口が ${s.made.length} 個・${s.made[0]?.state}`);
    for (let i = 0; i < 4; i++) s.press(s.el("u4-btn"));
    tap.openSound();
    await wait(5);
    ok(s.made.length === 1, `何回か触ったら口が ${s.made.length} 個`);
    ok(tap.sound() !== null, "鳴らす側が読めていない");
    /* 台所の合図の殻: 火にかけたときに同じ口を開き、コンロごとの高さで鳴る。島の外では、押す音の聞き手を置かない */
    const k = screen({ edit });
    const { chime4, unlockChime4, soon4 } = k.load("../world/cook/chime4");
    chime4(1);
    unlockChime4();
    await wait(5);
    chime4();
    chime4(3);
    const cancel = soon4(2, 1230);
    cancel();
    await made(k);
    soon4(2, 1230);
    k.press(k.el("u4-btn"));
    await wait(150);
    ok(k.made.length === 1 && names(k.heard()).join() === "cook.now1,cook.now3,cook.soon", `台所の合図: ${names(k.heard())}`);
    k.load("tap").sound()?.stopAll();
    /* 本番の画面では、記録を残さない */
    const real = await walkIn({ edit, mock: false });
    real.act.emit({ id: "pick" });
    ok(real.made[0].started.length === 1 && real.window.__snd === undefined, "本番の画面に、鳴らした記録が残る");
    done(real);
    tap.sound()?.stopAll();
  },

  async away(ok, edit) {
    const s = await walkIn({ edit });
    s.hide(true);
    await wait(130);
    ok(s.made[0].state === "suspended", `裏に回って ${s.made[0].state}`);
    ok(s.eng.cue("pick") === false, "裏で鳴った");
    s.hide(false);
    await wait(20);
    ok(s.made[0].state === "running", `戻って ${s.made[0].state}`);
    await wait(450);
    ok(s.eng.cue("pick") === true && s.made.length === 1, "戻ったあと鳴らない");
    /* 絞りきる前に戻る */
    s.hide(true);
    await wait(10);
    s.hide(false);
    await wait(450);
    ok(s.made[0].state === "running" && s.eng.cue("pick") === true, `10ms で戻ったら ${s.made[0].state}`);
    /* 島から出た。裏と行き来しても、ほかの面で口を動かさない */
    s.tap.leaveSound();
    await wait(130);
    s.hide(true);
    s.hide(false);
    await wait(130);
    ok(s.made[0].state === "suspended", `島の外で、裏から戻ると ${s.made[0].state}`);
    done(s);
    /* 台所だけで開いた口（島に入ったと知らされていない）も同じ */
    const k = screen({ edit });
    const { chime4, unlockChime4 } = k.load("../world/cook/chime4");
    unlockChime4();
    await wait(5);
    k.hide(true);
    await wait(10);
    k.hide(false);
    await wait(450);
    chime4(4);
    ok(k.made.length === 1 && k.made[0].state === "running" && names(k.heard()).join() === "cook.now4", `台所で、裏へ 10ms 回して戻ると ${k.made[0].state}・${names(k.heard())}`);
    /* 島を出た直後に、台所の合図の口を開く */
    k.load("tap").leaveSound();
    await wait(30);
    unlockChime4();
    await wait(130);
    ok(k.made[0].state === "running", `島を出た直後に開いた口が ${k.made[0].state}`);
    k.load("tap").sound()?.stopAll();
    /* 戻っても動かない口 */
    const d = await walkIn({ edit, stuck: true });
    d.hide(true);
    await wait(130);
    d.hide(false);
    await wait(450);
    ok(d.made[0].state === "closed", `動かない口を捨てていない（${d.made[0].state}）`);
    d.document.fire("pointerup", { target: d.el() });
    await wait(5);
    ok(d.made.length === 2 && d.made[1].state === "running" && d.eng.cue("pick") === true, "次に触っても、口を作り直さない");
    done(d);
  },

  async call(ok, edit) {
    const s = await walkIn({ edit });
    const tap = () => s.document.fire("pointerup", { target: s.el() });
    tap();
    ok(s.document.count() === 6, `動いているのに、口を開く聞き手が残っている（${s.document.count()}）`);
    s.made[0].interrupt();
    await wait(5);
    ok(s.eng.cue("pick") === false, "止められた口で鳴ったことになった");
    tap();
    await wait(5);
    ok(s.made.length === 1 && s.made[0].state === "running" && s.eng.cue("pick") === true, `止められたあとに触っても ${s.made[0].state}`);
    /* 端末が自分で戻したときは、そのまま */
    s.made[0].interrupt();
    await wait(5);
    s.made[0].resume();
    await wait(5);
    ok(s.eng.cue("get") === true && s.made.length === 1, "端末が戻した口で鳴らない");
    done(s);
    /* 触っても動かない口は、作り直す */
    const d = await walkIn({ edit, stuck: true });
    d.document.fire("pointerup", { target: d.el() });
    d.made[0].interrupt();
    await wait(5);
    d.document.fire("pointerup", { target: d.el() });
    await wait(350);
    ok(d.made[0].state === "closed", `触っても動かない口を捨てていない（${d.made[0].state}）`);
    d.document.fire("pointerup", { target: d.el() });
    await wait(5);
    ok(d.made.length === 2 && d.eng.cue("pick") === true, "作り直した口で鳴らない");
    done(d);
    /* 作ったのに動き出さない口 */
    const n = await walkIn({ edit, dumb: 1 });
    await wait(2050);
    n.document.fire("pointerup", { target: n.el() });
    await wait(5);
    ok(n.made[0].state === "closed" && n.made.length === 2 && n.eng.cue("pick") === true, `動き出さない口のままになる（${n.made.map((m) => m.state)}）`);
    done(n);
  },

  async net(ok, edit) {
    const b = screen({ edit });
    b.load("tap").openSound();
    b.hide(true);
    await wait(130);
    ok(b.made[0].state === "suspended", `取りに行っているあいだに裏へ回ると ${b.made[0].state}`);
    b.load("tap").sound()?.stopAll();
    const s = await walkIn({ edit, offline: 2 });
    ok(s.eng === null && s.made[0].state === "running", "取りに行けないときの様子が違う");
    for (let i = 0; i < 2; i++) {
      s.document.fire("pointerup", { target: s.el() });
      await wait(5);
    }
    ok(s.made.length === 1 && s.tap.sound()?.cue("pick") === true, "取りに行けなかったあと、触っても鳴らない");
    s.document.fire("pointerup", { target: s.el() });
    ok(s.document.count() === 6, "揃ったのに、口を開く聞き手が残っている");
    s.tap.sound()?.stopAll();
  },

  async warm(ok, edit) {
    const s = await walkIn({ edit });
    ok(s.eng.cue("bus.go") === false && s.made[0].started.length === 0, "まだ無い長い音を、鳴らす瞬間に作った");
    ok(s.eng.cue("cook.now6") === true, "まだ無い短い音が鳴らない");
    await made(s);
    const { CUES, rateOf } = s.load("cues");
    const want = Object.values(CUES).reduce((n, d) => n + (d.vary ?? 1) * Math.round((d.spec.ms / 1000) * rateOf(d)) * 4, 0);
    ok(s.eng.peek().bytes === want, `先に作った量 ${s.eng.peek().bytes}（表の全部は ${want}）`);
    ok(s.eng.cue("bus.go") === true, "できたあとも、長い音が鳴らない");
    done(s);
  },

  async off(ok, edit) {
    const s = await walkIn({ edit });
    s.store4.setSound({ amb: 55 });
    s.store4.setSound({ off: true });
    await wait(130);
    ok(s.made[0].state === "suspended" && s.eng.cue("ui.press") === false, "1回消しても、まだ鳴る");
    ok([...s.store.keys()].some((k) => k.startsWith("gi4:sound")), "設定が残っていない");
    done(s);
    const again = await walkIn({ edit, store: s.store });
    for (let i = 0; i < 3; i++) again.press(again.el("u4-btn"));
    ok(again.made.length === 0, "読み直したら、消したはずの音の口が開く");
    again.store4.setSound({ off: false });
    again.tap.openSound();
    await wait(5);
    ok(again.made.length === 1 && again.tap.sound().cue("ui.press") === true, "音を出しても鳴らない");
    ok(again.store4.soundNow().amb === 55, "つまみの値が消えた");
    again.tap.sound()?.stopAll();
    const { parseSound } = s.load("store");
    for (const raw of ["", "{", "3", '{"amb":"x","off":1}', '{"amb":900}']) {
      const v = parseSound(raw);
      ok(v.off === false && v.amb >= 0 && v.amb <= 100, `壊れた字 ${raw} で ${JSON.stringify(v)}`);
    }
  },

  async one(ok, edit) {
    const s = await walkIn({ edit });
    await made(s);
    const take = async (f) => {
      await wait(75);
      const n = s.all().length;
      f();
      const now = s.all().slice(n);
      const cut = now.filter((h) => h.ev === "cut").map((h) => h.id);
      return names(now.filter((h) => h.ev === "cue")).filter((id) => !cut.includes(id));
    };
    const is = (got, want, why) => ok(JSON.stringify(got) === JSON.stringify(want), `${why}: ${JSON.stringify(got)}（狙い ${JSON.stringify(want)}）`);
    is(await take(() => s.press(s.el("u4-btn"))), ["ui.decide"], "決めるボタン");
    is(await take(() => s.press(s.el("u4-btn is-sub"))), ["ui.press"], "そのほかのボタン");
    is(await take(() => s.press(s.el("", { "aria-label": "とじる" }))), ["ui.close"], "閉じる");
    is(await take(() => s.press(s.el("", { "aria-disabled": "true" }))), ["deny"], "押せないボタン");
    is(await take(() => s.press(s.el("", { "data-snd": "none" }))), [], "鳴らさないと書いたボタン");
    is(await take(() => s.press(s.el("u4-btn"), { dx: 9 })), [], "9px なぞった指");
    is(await take(() => s.press(s.el("u4-btn"), { key: true })), ["ui.decide"], "キーボード");
    is(await take(() => { s.press(s.el("play-act")); s.act.emit({ id: "press" }); }), ["ui.decide"], "島の決めるボタン（話す・入る）");
    /* 採集のボタン。時刻は、体の動きの表（揺するは 210ms と 450ms が山、掘るは 240ms で沈む、拾うは 120ms で届く）のとおりに置く */
    for (const [verb, at] of [["shake", [["shake1", 210], ["shake2", 450]]], ["dig", [["dig1", 240]]], ["pick", [["pick", 120]]]]) {
      await wait(75);
      const n = s.all().length;
      const t0 = performance.now();
      s.press(s.el("play-act"));
      s.act.emit({ id: "press", verb });
      for (const [id, ms] of at) {
        await wait(ms - (performance.now() - t0));
        s.act.emit({ id });
      }
      is(names(s.all().slice(n).filter((h) => h.ev === "cue")), at.map(() => verb), `採集のボタン（${verb}）`);
    }
    is(await take(() => { s.press(s.el("u4-btn")); s.act.emit({ id: "coin", n: 4 }); }), ["coin", "coin"], "売るボタンと硬貨");
    is(await take(() => { s.act.emit({ id: "get" }); s.act.emit({ id: "first" }); }), ["first"], "初めての品");
    is(await take(() => { s.press(s.el("u4-btn")); s.press(s.el("u4-btn")); }), ["ui.decide"], "続けて2回");
    /* 取り消した押す音は、鳴り出す前に止まっている */
    await wait(75);
    const from = s.made[0].started.length;
    s.press(s.el("u4-btn"));
    s.act.emit({ id: "dig1" });
    const [ui] = s.made[0].started.slice(from);
    ok(ui.end !== undefined && ui.end - ui.at <= 0.011, "取り消した押す音が、鳴り続ける");
    done(s);
  },

  async route(ok, edit) {
    const s = await walkIn({ edit });
    const { routeOf, coins4 } = s.load("route");
    const { CUES } = s.load("cues");
    const bus = join(SITE, "components/game/v4/act/bus.ts");
    const ids = unionOf(existsSync(bus) ? bus : join(SOUND, "act.ts"), "ActId");
    ok(ids.length > 25, `合図の id が読めない（${ids.length}）`);
    for (const id of ids) {
      const got = routeOf({ id, ground: "snow", who: "bird", slot: 1, door: "wood", n: 1 });
      ok(Array.isArray(got) && got.every((p) => p.id in CUES), `合図 ${id} の答えが無い`);
    }
    const want = { snow: "step.snow", cobble: "step.cobble", stairs: "step.cobble", pave: "step.pave", asphalt: "step.pave", board: "step.board", gravel: "step.gravel" };
    for (const [ground, id] of Object.entries(want)) ok(routeOf({ id: "step", ground, who: "me" })[0]?.id === id, `${ground} の足音が ${id} でない`);
    ok(routeOf({ id: "step", ground: "snow", who: "npc-chef" }).length === 0, "主人公でない人の足音が鳴る");
    ok(routeOf({ id: "talkLine", who: "kitten" }).length === 0 && routeOf({ id: "talkLine", who: "npc-takashi" })[0]?.id === "say.takashi", "声の相手が違う");
    ok([1, 4, 25, 100, 5000].map(coins4).join() === "1,2,3,4,5", `硬貨の枚数 ${[1, 4, 25, 100, 5000].map(coins4)}`);
    ok(routeOf({ id: "coin", n: 5000 }).every((p, i, a) => !i || (p.rate > a[i - 1].rate && p.delay > a[i - 1].delay)), "硬貨が順に高くならない");
    const slots = [1, 2, 3, 4, 5, 6].map((k) => s.load("route").stoveCue(k));
    ok(new Set(slots).size === 6, "コンロごとに合図の高さが変わらない");
    /* 続けて60歩 */
    for (let i = 0; i < 60; i++) s.act.emit({ id: "step", ground: "cobble", at: performance.now() });
    const steps = s.heard();
    ok(steps.length === 60, `60歩で ${steps.length} 回`);
    ok(steps.every((h, i) => !i || h.id !== steps[i - 1].id), "直前と同じ1粒が続く");
    ok(steps.every((h) => h.rate >= 0.94 && h.rate <= 1.06), "足音の速さが 0.94〜1.06 を出る");
    s.act.emit({ id: "step", ground: "snow", at: performance.now() - 300 });
    ok(s.heard().length === 60, "0.3秒遅れた足音が、あとから鳴る");
    ok(drift({ snd: s.all(), act: steps.map((h) => ({ id: "step", at: h.t })) }).step.mid <= 20, "足音のずれ");
    done(s);
  },

  async wave(ok, edit) {
    const { rows, bad } = checkAll(world({ edit }));
    ok(rows.length > 40, `測った音が ${rows.length} 本しか無い`);
    for (const b of bad) ok(false, b);
  },

  async memory(ok, edit) {
    const load = world({ edit });
    const { CUES, LOOPS, RATE, rateOf } = load("cues");
    const { TUNES } = load("score");
    const { eventsOf, noteOf } = load("music");
    let n = 0;
    for (const d of Object.values(CUES)) n += (d.vary ?? 1) * (d.spec.ms / 1000) * rateOf(d) * 4;
    for (const d of Object.values(LOOPS)) n += (d.spec.ms / 1000) * RATE.long * 4;
    const tune = TUNES.map((t) => {
      const seen = new Map(eventsOf(t).map((e) => noteOf(e.inst, e.midi, e.sec)).map((n) => [n.key, n.def.spec.ms]));
      return [...seen.values()].reduce((s, ms) => s + (ms / 1000) * RATE.long * 4, 0);
    });
    const mb = (n + Math.max(...tune)) / 1048576;
    NUM.memory = `曲ごと ${tune.map((v) => (v / 1048576).toFixed(1)).join("・")}MB。効果音と輪 ${(n / 1048576).toFixed(2)}MB ＋ いちばん重い曲 ${(Math.max(...tune) / 1048576).toFixed(2)}MB ＝ ${mb.toFixed(2)}MB`;
    ok(mb <= 8, `合計 ${mb.toFixed(2)}MB`);
    /* 数え方が、本当に持つ量と合っているか */
    const s = await walkIn({ edit });
    const was = s.eng.peek().bytes;
    s.eng.cue("get");
    ok(Math.abs((s.eng.peek().bytes - was) / (CUES.get.spec.ms * (rateOf(CUES.get) / 1000) * 4) - 1) < 0.01, `持っている量の数え方が違う（${s.eng.peek().bytes}）`);
    done(s);
  },

  async seats(ok, edit) {
    for (const [lite, cap] of [[0, 16], [2, 8]]) {
      const store = new Map(lite ? [["gi-walk-lite", JSON.stringify({ lv: lite, t: Date.now() })]] : []);
      const s = await walkIn({ edit, store });
      await made(s); /* 作りながら鳴らすと、遅い箱では、数える前に短い音が終わる */
      s.eng.cue("bird");
      for (let i = 0; i < 3; i++) s.eng.cue("step.snow");
      for (let i = 0; i < cap - 4; i++) s.eng.cue("land");
      ok(s.eng.peek().voices.length === cap, `段${lite}: ${s.eng.peek().voices.length} 本`);
      s.eng.cue("land");
      ok(s.eng.peek().voices.length === cap && !s.eng.peek().voices.includes("bird"), `段${lite}: まわりの音を先に捨てない`);
      s.eng.cue("land");
      ok(s.eng.peek().voices.filter((v) => v === "step.snow").length === 2, `段${lite}: 次に足音を捨てない`);
      for (let i = 0; i < 4; i++) s.eng.cue("land");
      ok(s.eng.peek().voices.length === cap, `段${lite}: 数を超えた`);
      ok(s.eng.cue("step.snow") === false, `段${lite}: 手応えの音を捨てて足音を鳴らした`);
      done(s);
    }
  },

  async around(ok, edit) {
    const load = world({ edit });
    const { aroundOf, waterAt } = load("amb");
    const land = { river: [{ x: 1000, y: 0, w: 100 }, { x: 1000, y: 3000, w: 100 }], shore: { cx: 1500, cy: 1500, squash: 1 }, shoreRadius: () => 6000, market: { x: 2400, y: 1500 }, fires: [{ x: 1500, y: 1600 }] };
    const water = (x) => aroundOf(land, { x, y: 1500 }).find((a) => a.id === "water");
    ok(waterAt(land, { x: 1000, y: 1500 }).d === 0, "川の上の距離が 0 でない");
    for (const d of [0, 90, 180, 360]) {
      const want = -20 * Math.log10(Math.max(1, d / 90));
      const got = db(water(1050 + d)?.gain ?? 0);
      ok(Math.abs(got - want) < 0.1, `川から ${d}: ${got.toFixed(1)}dB（式では ${want.toFixed(1)}）`);
    }
    ok(!water(1050 + 700), "700 離れても水が鳴る");
    ok(water(700).pan > 0 && water(1300).pan < 0 && Math.abs(water(1300).pan) <= 0.7, "川を渡っても左右が入れ替わらない");
    const at = aroundOf(land, { x: 1500, y: 1580 });
    ok(at.length <= 3 && at[0].id === "wind", `輪が ${at.length} 本`);
    ok(aroundOf(land, { x: 1000, y: 1500 }, true).map((a) => a.id).join() === "wind", "軽い端末で風のほかも鳴る");
    /* 本物の島の形と、歩く画面に差し込む部品で */
    const loops = {};
    const seen = [];
    const isle = world({ edit, globals: { window: { location: { hostname: "x", search: "" }, localStorage: { getItem: () => null } } }, stub: { "./tap": { enterSound: () => seen.push("in"), leaveSound: () => seen.push("out"), sound: () => ({ loop: (id, g) => (loops[id] = g), cue() {}, farView() {} }) } } });
    const { soundPart } = isle("part");
    const [bx, by] = isle("../district").placeOf("busstop").at;
    const me = { x: bx, y: by };
    soundPart.attach({ me });
    soundPart.step(1);
    ok(loops.wind === 1 && loops.water === 0 && loops.market === 0, `広場で ${JSON.stringify(loops)}`);
    [me.x, me.y] = isle("../district").placeOf("market").at;
    soundPart.step(0.1);
    ok(loops.market === 0, "0.25秒たつ前に聞き直した");
    soundPart.step(0.2);
    ok(loops.market === 1, `市場で ${JSON.stringify(loops)}`);
    soundPart.detach();
    soundPart.attach({ me });
    ok(seen.join() === "in,in", `描き手の作り直しで、島から出たことになる（${seen}）`);
    soundPart.detach();
    await wait(1550);
    ok(seen.at(-1) === "out", "島から出ても、音の口が残る");
    /* 輪は、できあがるまで画面を止めずに作り、できたら滑らかに入る */
    const s = await walkIn({ edit });
    s.eng.loop("wind", 1, 0);
    ok(s.eng.peek().voices.length === 0, "輪を、その場で作って画面を止めた");
    for (let i = 0; i < 300 && !s.eng.peek().voices.includes("wind"); i++) {
      await wait(50);
      s.eng.loop("wind", 1, 0);
    }
    ok(s.eng.peek().voices.includes("wind"), "輪が鳴り始めない");
    s.eng.loop("wind", 0, 0);
    ok(!s.eng.peek().voices.includes("wind"), "0 にしても輪が残る");
    done(s);
  },

  async hush(ok, edit) {
    const s = await walkIn({ edit });
    s.document.video = true;
    s.document.fire("click", { target: s.el(), detail: 1 });
    await wait(20);
    const m = s.all().filter((h) => h.ev === "master").at(-1);
    ok(m.v === 0 && m.ms === 300, `動画が出ても絞らない（${JSON.stringify(m)}）`);
    ok(s.eng.cue("pick") === false, "動画のあいだに鳴った");
    s.document.video = false;
    await wait(500);
    const b = s.all().filter((h) => h.ev === "master").at(-1);
    ok(b.v === 1 && b.ms === 600 && s.eng.cue("pick") === true, `閉じても戻らない（${JSON.stringify(b)}）`);
    done(s);
  },

  async peak(ok, edit) {
    const load = world({ edit });
    const mix = load("mix");
    const { cueWave, loopWave } = load("bank");
    const { CUES } = load("cues");
    const SR = 44100;
    const up = (bus) => mix.volGain(Object.entries(mix.KIND_BUS).find(([, b]) => b.includes(bus))[0], 1);
    /* 川の前・市場のそばで、歩きながら実が落ち、合図が2台ぶん、硬貨が5枚、押す音が全部同じ瞬間 */
    const ch = tape(1.5, SR);
    const put = (id, at, o = {}) => lay(ch, SR, cueWave(id), { at, gain: up(CUES[id].bus) * (o.gain ?? 1), rate: o.rate ?? 1 });
    for (const id of ["wind", "water", "market"]) lay(ch, SR, loopWave(id), { at: 0, gain: up("amb") });
    for (const id of ["step.cobble", "land", "get", "cook.now1", "cook.now2", "ui.decide", "say.bird"]) put(id, 0.5);
    for (let i = 0; i < 5; i++) put("coin", 0.5 + i * 0.05);
    const raw = db(Math.max(...ch.map(peak)));
    limit(ch, SR, mix);
    const out = db(Math.max(...ch.map(peak)));
    NUM.peak = `押さえる前 ${raw.toFixed(1)}dBFS → 出口 ${out.toFixed(1)}dBFS`;
    ok(out <= -1, `出口の山 ${out.toFixed(1)}dBFS（押さえる前 ${raw.toFixed(1)}）`);
    /* ふつうの大きさで5回続けて拾っても −3dBFS まで */
    const five = tape(3, SR);
    for (let i = 0; i < 5; i++) for (const [id, d] of [["pick", 0], ["get", 0.35], ["step.snow", 0.3]]) lay(five, SR, cueWave(id), { at: 0.1 + i * 0.5 + d });
    ok(db(Math.max(...five.map(peak))) <= -3, `続けて拾うと ${db(Math.max(...five.map(peak))).toFixed(1)}dBFS`);
    /* 出口の部品に渡した数 */
    const s = await walkIn({ edit });
    const src = s.made[0];
    s.eng.cue("get");
    let n = src.started[0];
    const way = [];
    while (n) {
      way.push(n);
      n = n.to[0];
    }
    const lim = way.find((x) => x.kind === "limit");
    ok(lim && lim.threshold.value === -10 && lim.ratio.value === 4 && lim.attack.value === 0.003 && lim.release.value === 0.15 && lim.knee.value === 0, "出口の押さえの数が違うか、通っていない");
    ok(way.at(-1) === src.destination, "音が出口につながっていない");
    done(s);
  },

  async score(ok, edit) {
    const load = world({ edit });
    const { TUNES, JINGLES, MOTIF, JINGLE, DORIAN, jingleNotes } = load("score");
    const { eventsOf, lapOf } = load("music");
    ok(MOTIF.notes.join() === "67,71,74,76,74,69" && MOTIF.len.join() === "1,1,1,2,1,3", "節の6音（G4 B4 D5 E5 D5 A4・1:1:1:2:1:3）が違う");
    ok(JINGLE.small.ms === 450 && JINGLE.big.ms === 1900 && JINGLE.end.ms === 3200, "節の長さが違う");
    ok(TUNES.filter((t) => t.bpm === 76).length === 3 && TUNES.filter((t) => t.bpm === 66).length === 3 && JINGLES.length === 3, "案の数");
    const inKey = (m) => DORIAN.has(m % 12);
    for (const j of ["small", "big", "end"]) for (const n of [...jingleNotes(j).melody, ...jingleNotes(j).under]) ok(inKey(n[1]), `節（${j}）に調の外の音 ${n[1]}`);
    for (const t of TUNES) {
      ok(t.bars === 16, `${t.id}: ${t.bars} 小節`);
      const ev = eventsOf(t);
      for (const k of t.tracks) if (k.inst !== "shaker") for (const n of k.notes) ok(inKey(n[1]), `${t.id}: 調の外の音 ${n[1]}`);
      const bar = (4 * 60) / t.bpm;
      const sung = new Set(ev.filter((e) => e.part === "melody").map((e) => Math.floor(e.at / bar + 1e-6)));
      ok(16 - sung.size >= 7, `${t.id}: 旋律の無い小節が ${16 - sung.size}`);
      ok(ev.every((e) => e.at < lapOf(t)), `${t.id}: 16小節からはみ出す音`);
      const d = density([...ev.map((e) => e.at), ...ev.map((e) => e.at + lapOf(t))], lapOf(t) * 2);
      ok(d.mean <= t.perSec && d.max <= t.perSec + 1e-9 && t.perSec === (t.bpm === 76 ? 2.5 : 1.2), `${t.id}: 1秒に ${d.mean.toFixed(2)} 音・最大 ${d.max.toFixed(2)}`);
    }
    const lines = TUNES.map((t) => JSON.stringify(t.tracks.find((k) => k.part === "melody").notes));
    ok(new Set(lines).size === 6, "案どうしで旋律が同じ");
    /* 鳴らした波形が譜面どおりか。譜面のほうを半音・100ms ずらすと合わなくなることも見る（測り方の対照） */
    const w = jingle(load, JINGLES[0], 44100);
    const r = checkNotes(w.ch, 44100, w.notes);
    NUM.score = `節の案A: ${r.hit}/${r.all} 音が譜面の高さ・拍のずれ 中央 ${r.mid.toFixed(0)}ms・最大 ${r.max.toFixed(0)}ms`;
    ok(r.hit === r.all && r.max <= 15, `節の案A: ${r.hit}/${r.all} 音・拍のずれ 最大 ${r.max.toFixed(0)}ms`);
    const up = checkNotes(w.ch, 44100, w.notes.map((n) => ({ ...n, midi: n.midi + 1 })));
    ok(up.hit <= r.all * 0.2, `測り方が甘い: 半音ずらした譜面でも ${up.hit}/${up.all} が合う`);
    const late = checkNotes(w.ch, 44100, w.notes.map((n) => ({ ...n, at: n.at + 0.03 })));
    ok(late.mid >= 25, `測り方が甘い: 30ms ずらした譜面で、ずれが ${late.mid.toFixed(0)}ms`);
  },

  async hold(ok, edit) {
    const s = await walkIn({ edit });
    await s.eng.music("day-a");
    await wait(150);
    ok(s.made[0].started.length === 0, "切の印なのに曲が並んだ");
    s.act.emit({ id: "levelUp" });
    ok(s.made[0].started.length === 0, "切の印なのに節が鳴った");
    done(s);
    /* 軽い端末では、印を入れても鳴らない */
    const l = await walkIn({ edit, store: new Map([["gi-walk-lite", JSON.stringify({ lv: 2, t: Date.now() })]]) });
    l.load("mix").PLAY_MUSIC.music = true;
    await l.eng.music("day-a");
    await wait(150);
    ok(l.eng.peek().bytes === 0 || l.made[0].started.length === 0, "軽い端末で曲が並んだ");
    done(l);
    /* 100ms ごとに 300ms 先まで。止まっていたあいだの音は捨てる */
    const { player, eventsOf, lapOf } = s.load("music");
    const t = s.load("score").TUNES[0];
    const put = [];
    const go = player(t, 0, (e, when) => put.push([when, e]), () => 0.5);
    for (let now = 0; now < 8; now += 0.1) go(now);
    const all = eventsOf(t).filter((e) => e.at < 8.2).length;
    ok(put.length === all, `8秒で ${put.length} 音（譜面は ${all}）`);
    let n = put.length;
    go(20);
    ok(put.slice(n).every(([when]) => when >= 20) && put.length - n < 4, `12秒止まったあとに ${put.length - n} 音がまとめて鳴る`);
    n = put.length;
    for (let now = 20; now < lapOf(t) * 2 + 40; now += 0.1) go(now);
    const gap = put.map((p) => p[0]).reduce((m, v, i, a) => (i ? Math.max(m, v - a[i - 1]) : 0), 0);
    ok(gap >= 25 && gap <= 50, `2巡のあとの休みが ${gap.toFixed(1)}秒`);
  },

  async small(ok, edit) {
    const { minify } = createRequire(join(SITE, "package.json"))("next/dist/compiled/terser");
    const { code } = await minify(compile(join(SOUND, "tap.ts"), edit, "es2022"), { module: true, toplevel: true });
    const more = await minify(compile(join(SOUND, "store.ts"), edit, "es2022"), { module: true, toplevel: true });
    NUM.small = `tap.ts ${code.length} バイト・一緒に入る store.ts ${more.code.length} バイト（縮めたあと。圧縮の前）`;
    ok(code.length <= 1024, `tap.ts が ${code.length} バイト`);
    const raw = edit ? edit(join(SOUND, "tap.ts"), readFileSync(join(SOUND, "tap.ts"), "utf8")) : readFileSync(join(SOUND, "tap.ts"), "utf8");
    ok(!/^import (?!type)[^;]*"\.\/(engine|bank|cues|dsp|act)"/m.test(raw), "tap.ts が、鳴らす側を直に読む");
    ok(!/^import (?!type)[^;]*"\.\//m.test(readFileSync(join(SOUND, "store.ts"), "utf8")), "store.ts が、音の表まではじめの束に引き込む");
    /* 音の口を作るのは tap.ts だけ */
    const hits = [];
    const walk = (dir) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(f) && /new\s+\(?\s*(window\.)?(webkit)?AudioContext|navigator\.audioSession\s*[.=]/.test((edit ? edit(p, readFileSync(p, "utf8")) : readFileSync(p, "utf8")).replace(/\/\*[\s\S]*?\*\//g, ""))) hits.push(p);
        else if (/\.tsx?$/.test(f) && f !== "tap.ts" && /webkitAudioContext/.test(edit ? edit(p, readFileSync(p, "utf8")) : readFileSync(p, "utf8"))) hits.push(p);
      }
    };
    walk(join(SITE, "components/game"));
    ok(hits.length === 0, `音の口をほかでも作っている: ${hits.map((h) => h.slice(SITE.length + 1)).join("・")}`);
    ok(existsSync(join(SITE, "components/game/v4/world/cook/chime4.ts")), "台所の合図の殻が無い");
  },

  async film(ok, edit) {
    const s = await walkIn({ edit });
    const zero = performance.now() - 20;
    const act = [];
    const say = (e) => {
      act.push({ ...e, at: performance.now() });
      s.act.emit({ ...e, at: performance.now() });
    };
    for (let i = 0; i < 4; i++) {
      say({ id: "step", ground: "snow" });
      await wait(70);
    }
    say({ id: "pick" });
    await wait(80);
    say({ id: "get" });
    const log = { zero, end: performance.now() + 400, snd: s.all(), act };
    const load = world({ edit });
    const m = mixdown(load, log);
    ok(m.skipped.length === 0 && m.raw > -30 && m.raw < -3, `記録から作った音の山 ${m.raw.toFixed(1)}dBFS`);
    /* 記録の時刻に、本当に音が在る */
    const get = s.heard().find((h) => h.id.startsWith("get"));
    const from = Math.round(((get.t - zero) / 1000) * 44100);
    ok(peak(m.ch[0].slice(from, from + 2000)) > 5 * peak(m.ch[0].slice(from - 600, from - 20)), "記録の時刻に、手に入れた音が無い");
    const d = drift(log);
    NUM.film = `合図と音のずれ（代わりの口で）: 足音 中央 ${d.step.mid?.toFixed(1)}ms・最大 ${d.step.max?.toFixed(1)}ms`;
    ok(d.step.got === 4 && d.step.mid <= 20, `足音のずれ ${JSON.stringify(d.step)}`);
    const off = drift({ snd: log.snd, act: act.map((e) => ({ ...e, at: e.at - 30 })) });
    ok(off.step.mid > 20 && judge(off).length > 0, "30ms ずらした記録を、ずれと言わない");
    ok(judge(d).length === 0, `合っている記録で落ちる: ${judge(d)}`);
    /* 鳴らなかった足音。1つも鳴らないときも、隣の1歩が鳴っているときも見つける */
    const none = drift({ snd: log.snd.filter((h) => !h.id.startsWith("step.")), act });
    ok(none.step.miss === 4 && judge(none).length > 0, `足音が1つも無い記録で合格になる: ${JSON.stringify(none.step)}`);
    const three = [0, 300, 600].map((at) => ({ id: "step", at }));
    const cue = (id, t) => ({ ev: "cue", id, bus: "near", t });
    const gap = drift({ snd: [cue("step.snow#0", 1), cue("step.snow#1", 601)], act: three });
    ok(gap.step.miss === 1 && judge(gap).length > 0, `1歩だけ抜けた記録で合格になる: ${JSON.stringify(gap.step)}`);
    const far = drift({ snd: three.map((e) => cue("step.snow#0", e.at + 450)), act: three.slice(0, 1) });
    ok(far.step.miss === 1 && far.step.extra === 3 && judge(far).length > 0, `450ms ずれた音を黙って除く: ${JSON.stringify(far.step)}`);
    const calm = drift({ snd: [{ ev: "master", id: "master", t: -10, v: 0 }], act: [...three, { id: "press", at: 5 }] });
    ok(judge(calm).length === 0, `消しているあいだの合図を、鳴らなかったと言う: ${judge(calm)}`);
    const take = drift({ snd: [], act: [{ id: "press", at: 0, verb: "dig" }] });
    ok(judge(take).length === 0 && judge(drift({ snd: [], act: [{ id: "press", at: 0 }] })).length > 0, "押した合図の数え方が違う");
    done(s);
  },
};

/* ======================================================= 対照 */

const sub = (file, a, b) => (f, src) => {
  if (!f.endsWith(file)) return src;
  if (!src.includes(a)) throw new Error(`対照の字が ${file} に無い: ${a}`);
  return src.replace(a, b);
};
const CONTROLS = {
  eager: { leg: "mouth", edit: sub("/tap.ts", "let ac: AudioContext | null = null;", "let ac: AudioContext | null = new window.AudioContext();") },
  norest: { leg: "away", edit: sub("/engine.ts", "  hidden = true;\n", "") },
  rewind: { leg: "away", edit: sub("/engine.ts", "  if (sleep) clearTimeout(sleep);\n  sleep = null;\n  asleep = false;", "  asleep = false;") },
  deaf: { leg: "call", edit: sub("/engine.ts", '&& !asleep) onLost();', '&& !asleep) void 0;') },
  once: { leg: "net", edit: sub("/tap.ts", "eng && ac?.state", "ac?.state") },
  freeze: { leg: "warm", edit: sub("/bank.ts", "const ON_SPOT_MS = 500;", "const ON_SPOT_MS = 1e9;") },
  double: { leg: "one", edit: sub("/route.ts", "return e.verb ? [] :", "return") },
  muffled: { leg: "wave", edit: sub("/cues.ts", "ms: 80, a: 1, tau: 20, g: 1 }", "ms: 80, a: 1, tau: 20, g: 0 }") },
  forget: { leg: "off", edit: sub("/store.ts", "window.localStorage.setItem(storeKey(KEY), JSON.stringify(now));", "") },
  both: { leg: "one", edit: sub("/engine.ts", "if (rank && now - last.t < ONE_MS) {", "if (rank && now - last.t < 0) {") },
  same: { leg: "route", edit: sub("/engine.ts", "if (n > 1 && k === was) k = (k + 1) % n;", "if (n > 1) k = 0;") },
  pop: { leg: "wave", edit: sub("/dsp.ts", "const v = e * up * Math.max(0, down);", "const v = e * up;") },
  fat: { leg: "memory", edit: sub("/cues.ts", "ms: 8000, loop: true", "ms: 80000, loop: true") },
  crowd: { leg: "seats", edit: sub("/engine.ts", "if (voices.length < VOICES[liteLevel()]) return true;", "return true;") },
  flat: { leg: "around", edit: sub("/amb.ts", "const g = near / Math.max(near, d);", "const g = 1;") },
  talkover: { leg: "hush", edit: sub("/engine.ts", "level(on_ ? FADE.hush : FADE.back);", "") },
  loud: { leg: "peak", edit: sub("/mix.ts", "threshold: -10, ratio: 4", "threshold: 0, ratio: 1") },
  wrong: { leg: "score", edit: sub("/score.ts", "notes: [67, 71, 74, 76, 74, 69]", "notes: [67, 71, 74, 76, 74, 70]") },
  pile: { leg: "hold", edit: sub("/music.ts", "if (when >= now) put(ev[i], when);", "put(ev[i], when);") },
  heavy: { leg: "small", edit: sub("/tap.ts", 'import { soundNow } from "./store";', 'import { soundNow } from "./store";\nimport { CUES } from "./cues";\nvoid CUES;') },
  late: { leg: "film", edit: sub("/engine.ts", 'note({ ev: "cue", id: `${id}#${k}`, bus: d.bus, t: now + delay * 1000,', 'note({ ev: "cue", id: `${id}#${k}`, bus: d.bus, t: now + 45 + delay * 1000,') },
};

/* ======================================================= 回す */

const NUM = {};
async function run(edit, legs = Object.keys(LEGS)) {
  const bad = {};
  for (const leg of legs) {
    bad[leg] = [];
    try {
      await LEGS[leg]((c, why) => c || bad[leg].push(why), edit);
    } catch (e) {
      bad[leg].push(`落ちた: ${e.message}`);
    }
  }
  return bad;
}
const show = (bad) => {
  for (const [leg, list] of Object.entries(bad)) {
    console.log(`${list.length ? "✕" : "○"} ${leg}${NUM[leg] ? `  ${NUM[leg]}` : ""}`);
    for (const w of list.slice(0, 12)) console.log(`    ${w}`);
  }
  return Object.values(bad).reduce((n, l) => n + l.length, 0);
};

const name = process.env.BREAK;
if (name) {
  if (!CONTROLS[name]) {
    console.error(`BREAK=${name} は無い（${Object.keys(CONTROLS).join("・")}）`);
    process.exit(2);
  }
  process.exit(show(await run(CONTROLS[name].edit, [CONTROLS[name].leg])) ? 1 : 0);
}
let n = show(await run());
if (!n) {
  for (const leg of Object.keys(LEGS)) if (!Object.values(CONTROLS).some((c) => c.leg === leg)) (n++, console.log(`✕ 足 ${leg} に対照が無い`));
  for (const [k, c] of Object.entries(CONTROLS)) {
    const bad = await run(c.edit, [c.leg]);
    const hit = bad[c.leg].length > 0 && !bad[c.leg].some((w) => w.includes("対照の字が"));
    if (!hit) n++;
    console.log(`${hit ? "○" : "✕"} 対照 ${k}: ${hit ? "落ちた" : "落ちない"}（${c.leg}）`);
  }
}
console.log(n ? `\n外れ ${n}` : "\n全部通った");
process.exit(n ? 1 : 0);
