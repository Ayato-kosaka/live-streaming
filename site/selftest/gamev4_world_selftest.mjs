/**
 * **島の中の遊びの差し込み口が、いままでの遊びを壊さず、重なりの決まりを全部の組で守るか。**（VU-102・決定の記録 0135）
 *
 *     node site/selftest/gamev4_world_selftest.mjs
 *     BREAK=notice node site/selftest/gamev4_world_selftest.mjs     # 対照を1本だけ（終了コード 1）
 *
 * 足:
 *  1. front  `tier4.ts` の `front4`。出ているものの全部の組（2の10乗 × 見えている・いない）で、決まりを1つずつ見る
 *  2. state  場面は同時に1つ・会話や板が前なら始まらない・気配と選び口の数え方
 *  3. plays  `ready: false` のあいだ島の点は1つも変わらない。`true` の遊びだけが、自分の持ち場を受ける
 *  4. motion 体の動き15種が、数として読め（NaN が無い）、終わりでいつもの姿に戻り、互いにちがう姿になる
 *  4b. pose  「遊びの姿」の絵の並び・寸法が、焼く道具（`posebake.mjs`）・絵・画面の表で同じ。どの姿も、どれかの動きから使う
 *  5. wired  島の画面が、板を開く口・決めるボタン・知らせ・帯の1行を、この表と並びに通している
 *  5b. lean   歩きながら店へ画を寄せても、主人公の体が、いつも画面の左右の内に在る（4つの広さ × 店が左右どちらに在るか）
 *  5c. burnt  焦げた皿の片づけは「掲げる」を通らない。手に物を持つあいだ、物陰の写しを体に重ねない
 *  6. route  行き方の一覧が、どの店が開いているかを言わない
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const W = join(V4, "world");
const stop = (m) => {
  console.log(`確かめられません: ${m}`);
  process.exit(2);
};
let ts;
try {
  ts = createRequire(join(SITE, "package.json"))("typescript");
} catch {
  stop("typescript が無い（cd site && npm ci）");
}
const read = (p) => readFileSync(p, "utf8");
const FILES = {
  tier: join(W, "tier4.ts"),
  plays: join(W, "plays.ts"),
  motion: join(W, "motion.ts"),
  pose: join(W, "pose4.ts"),
  isle: join(V4, "Isle4.tsx"),
  layer: join(V4, "ui", "layer4.ts"),
  notice: join(V4, "ui", "notice.tsx"),
  purse: join(V4, "purse4.tsx"),
  route: join(V4, "screens", "Route4.tsx"),
  world: join(W, "World4.tsx"),
  core: join(W, "core.ts"),
  gear: join(W, "gear.ts"),
  cook: join(W, "cook", "Layer.tsx"),
  scene: join(V4, "..", "scene.ts"),
  street: join(W, "gourmet", "Layer.tsx"),
  meal: join(W, "gourmet", "Meal.tsx"),
  pickbox: join(W, "Pick4.tsx"),
  pickcss: join(W, "world4.css"),
};
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, read(p)]));

/** 対照: わざと壊して、落ちることを見る（名前・見る足・ファイル・元の字・壊した字） */
const BREAKS = [
  ["fire", "state", "tier", '!airs.has("cook") && !now.pick', "!now.pick"],
  ["order", "front", "tier", '"depart", "talk", "memory", "board", "menu", "unveil", "scene", "notice"', '"depart", "scene", "talk", "memory", "board", "menu", "unveil", "notice"'],
  ["notice", "front", "tier", "waitNotice: !!on.scene || ", "waitNotice: "],
  ["ends", "front", "tier", 'away ? "pause" : "run"', 'away ? null : "run"'],
  ["bright", "front", "tier", "on.air ? 0.3 : 1", "1"],
  ["two", "state", "tier", "if (now.scene || !may) return false;", ""],
  ["steal", "plays", "plays", "p.ready && (HELD4", "(HELD4"],
  ["both", "plays", "plays", "base.filter((s) => !won.has(s.id))", "base"],
  ["stuck", "motion", "motion", "1 - ramp(t, T - 0.18, T)", "1"],
  ["pose", "pose", "pose", '"hmm", "yum"] as const', '"yum", "hmm"] as const'],
  ["orphan", "pose", "pose", 'return of("hmm")', 'return of("sit")'],
  ["guest", "wired", "isle", "if (play && !guest4) {", "if (play) {"],
  ["board", "wired", "isle", "const play = playOf4(id);", "const play = null as ReturnType<typeof playOf4>;"],
  ["say", "wired", "isle", "if (worldNow4().scene || worldNow4().show) return void", "if (false) return void"],
  /* できた皿を掲げているあいだに、「コイン +25」の札が料理の名前と星に重なる */
  ["show", "wired", "isle", 'useLayer4(!world.scene && (world.show || !settled) ? "show" : null);', ""],
  ["showcoin", "wired", "layer", "show: { ...NONE, walk: true,", "show: { ...NONE, purse: true, walk: true,"],
  ["scenegot", "wired", "isle", 'useLayer4(world.scene ? "play" : null);', ""],
  ["loud", "wired", "notice", "may.notice && queue.length ?", "queue.length ?"],
  /* 塔の前で横へ寄せすぎて、主人公が画面の外に出る */
  ["lean", "lean", "core", "lean.x = clamp(lean.x, ...keep(near));", ""],
  ["glad", "burnt", "cook", 'const sad = stage.body("down", { ms: Infinity });', 'const sad = stage.body("lift", { hold: "plate", art: CHAR, ms: 900 });'],
  ["ghost", "burnt", "scene", "avatar.visible && !core?.laden() && hiddenBehind()", "avatar.visible && hiddenBehind()"],
  /* 材料選びで、手前の主の顔に材料の札が重なる */
  ["crowded", "calm", "scene", "f.box.alpha += ((thin ? 0.22 : 1) - f.box.alpha)", "f.box.alpha += (1 - f.box.alpha)"],
  ["gadget", "calm", "cook", 'pick !== null ? "pick" : burnt ? "down" : pot ? "tend" : null', 'pick !== null ? null : burnt ? "down" : null'],
  ["silent", "calm", "street", "const line = gossip4({ me, id, seen: shops, next, first, last: heard });", "const line = null;"],
  ["stale", "calm", "meal", "届かない知らせを残さない */\n    setOops(null);", "届かない知らせを残さない */"],
  ["dead", "calm", "meal", "const plate = usePress4(snap);", "const plate = {};"],
  ["shutin", "calm", "pickbox", 'className="w4-pick-x" onClick={close}', 'className="w4-pick-x" onClick={() => {}}'],
  ["seats", "route", "route", "e.name", "e.name + 空き"],
];

/** 描かない pixi（カメラの寄せの数だけを読む） */
const PIXI = (() => {
  class Box {
    addChild(x) {
      return x;
    }
    destroy() {}
  }
  return { Container: Box, Graphics: Box, Sprite: Box, Texture: { EMPTY: {} } };
})();

/** TS を1枚ずつ JS にして読む（中の相対の読み込みは、同じ箱の中だけたどる。画面の部品は空にする） */
function load(src, name) {
  const cache = new Map();
  const run = (file, text) => {
    if (cache.has(file)) return cache.get(file).exports;
    const js = ts.transpileModule(text ?? read(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }, fileName: file }).outputText;
    const m = { exports: {} };
    cache.set(file, m);
    new Function("module", "exports", "require", js)(m, m.exports, (q) => {
      if (q === "pixi.js") return PIXI;
      if (!q.startsWith(".")) return {};
      const key = Object.keys(FILES).find((k) => [`${resolve(dirname(file), q)}.ts`, `${resolve(dirname(file), q)}.tsx`].includes(FILES[k]));
      /* 遊びの箱（`gourmet`・`cook`・`photo`）は、名前と `ready` だけの見本にする（中身は、その遊びの検査が見る） */
      const box = /^\.\/(gourmet|cook|photo)$/.exec(q)?.[1];
      if (box) return { [`${box}4`]: { id: box, ready: false, spots: () => [], act: () => null, Layer: () => null } };
      return key ? run(FILES[key], src[key]) : {};
    });
    return m.exports;
  };
  return run(FILES[name], src[name]);
}

const LEGS = {
  front(src) {
    const { TIER4, front4 } = load(src, "tier");
    const want = ["depart", "talk", "memory", "board", "menu", "unveil", "scene", "notice", "air", "route"];
    if (String(TIER4) !== String(want)) return `前から順の並びが替わった: ${TIER4.join(" > ")}`;
    const over = want.slice(0, 6);
    let n = 0;
    for (let bits = 0; bits < 1 << want.length; bits++) {
      for (const near of [true, false]) {
        const on = { near };
        want.forEach((k, i) => (on[k] = !!((bits >> i) & 1)));
        const f = front4(on);
        const at = `${near ? "" : "島が見えていない＋"}${want.filter((k) => on[k]).join("＋") || "何も無い"}`;
        const blocked = !near || over.some((k) => on[k]);
        n++;
        if (f.top !== (want.find((k) => on[k]) ?? null)) return `${at}: いちばん前が ${f.top}`;
        if (f.away !== blocked) return `${at}: 遊びが${blocked ? "止まらない" : "止まる"}`;
        if (f.scene !== (on.scene ? (blocked ? "pause" : "run") : null)) return `${at}: 場面が ${f.scene}（止めるだけで、終わらせない）`;
        if (f.mayStart !== (!blocked && !on.scene)) return `${at}: 場面を始めてよいかが ${f.mayStart}`;
        if (f.mayTalk !== !on.scene) return `${at}: 会話を始めてよいかが ${f.mayTalk}`;
        if (on.scene && !f.waitNotice) return `${at}: 場面のあいだに知らせが出る`;
        if (!on.scene && !on.depart && !on.talk && !on.memory && !on.unveil && f.waitNotice) return `${at}: 何も無いのに知らせが待たされる`;
        const route = !on.route || blocked || on.scene ? 0 : on.air ? 0.3 : 1;
        if (f.route !== route) return `${at}: 足あとの濃さが ${f.route}（${route} のはず）`;
        if (f.action !== (!blocked && !on.scene)) return `${at}: 決めるボタンが ${f.action}`;
      }
    }
    return n === 2048 ? null : `組が足りない（${n}）`;
  },
  state(src) {
    const t = load(src, "tier");
    let heard = 0;
    const off = t.onWorld4(() => heard++);
    if (!t.setScene4("photo", true) || t.worldNow4().scene !== "photo") return "場面が始まらない";
    if (t.setScene4("cook", true) || t.worldNow4().scene !== "photo") return "場面が2つ重なる";
    t.setScene4("cook", false);
    if (t.worldNow4().scene !== "photo") return "ほかの遊びが、場面を終わらせた";
    t.setScene4("photo", false);
    if (t.worldNow4().scene) return "場面が終わらない";
    t.allowScene4(false);
    if (t.setScene4("photo", true)) return "会話や板が前に在るのに、場面が始まる";
    t.allowScene4(true);
    t.setAir4("gourmet", true);
    t.setAir4("photo", true);
    t.setAir4("gourmet", false);
    if (!t.worldNow4().air) return "気配が1つ残っているのに、足あとが戻る";
    t.setAir4("photo", false);
    if (t.worldNow4().air) return "気配が離れても、足あとが薄いまま";
    if (!t.mayScent4()) return "何も無いのに、店の匂いを引っ込める";
    t.setAir4("cook", true);
    if (t.mayScent4()) return "火の合図の上に、店の匂いが重なる";
    t.setAir4("cook", false);
    t.atStove4(true);
    if (t.mayScent4()) return "火にかけた台の前に、店の匂いが重なる";
    t.atStove4(false);
    const pk = t.holdPick4();
    if (t.mayScent4()) return "選び口の上に、店の匂いが重なる";
    pk();
    const a = t.holdPick4();
    const b = t.holdPick4();
    a();
    a();
    if (!t.worldNow4().pick) return "選び口が残っているのに、閉じたことになる";
    b();
    if (t.worldNow4().pick) return "選び口が閉じない";
    off();
    const was = heard;
    t.setAir4("cook", true);
    t.setAir4("cook", false);
    return heard !== was ? "外したあとも知らせが来る" : heard < 6 ? `知らせが足りない（${heard}）` : null;
  },
  plays(src) {
    const p = load(src, "plays");
    const base = [
      { id: "eat:tirana:1", x: 1, y: 2, focus: true },
      { id: "tower", x: 3, y: 4, focus: true },
      { id: "busstop", x: 5, y: 6, focus: true },
      { id: "goal:v4", x: 7, y: 8, focus: false },
    ];
    const view = {};
    const none = ["gourmet", "cook", "photo"].map((id) => ({ id, ready: false, spots: () => [], act: () => null, Layer: () => null }));
    if (JSON.stringify(p.withPlays4(base, view, none)) !== JSON.stringify(base)) return "どの遊びもまだなのに、島の点が変わる";
    if (p.hush4(none).length) return "どの遊びもまだなのに、台所が的から外れる";
    for (const s of ["eat:tirana:1", "kitchen", "tower", "cook:1"]) if (p.ownerOf4(s, none)) return `まだの遊びが ${s} を受ける`;
    for (const b of ["gourmet", "cook", "photo"]) if (p.playOf4(b, none)) return `まだの遊びが板 ${b} を受ける`;
    const kinds = { gourmet: ["eat:tirana:1", "gourmet:x"], cook: ["kitchen", "cook:2"], photo: ["tower", "photo:x"] };
    for (let bits = 1; bits < 8; bits++) {
      const list = ["gourmet", "cook", "photo"].map((id, i) => ({ id, ready: !!((bits >> i) & 1), spots: () => (id === "photo" ? [{ id: "tower", x: 9, y: 9, focus: true }] : [{ id: `${id}:x`, x: 0, y: 0, focus: true }]), act: () => null, Layer: () => null }));
      for (const [id, spots] of Object.entries(kinds)) {
        const ready = list.find((x) => x.id === id).ready;
        for (const s of spots) if ((p.ownerOf4(s, list)?.id ?? null) !== (ready ? id : null)) return `${s} の受け手が ${p.ownerOf4(s, list)?.id}`;
        if (!!p.playOf4(id, list) !== ready) return `板 ${id} の受け手がちがう`;
      }
      for (const s of ["busstop", "inn", "plot:3", "g:a"]) if (p.ownerOf4(s, list)) return `遊びが、持ち場でない ${s} を受ける`;
      const got = p.withPlays4(base, view, list);
      if (new Set(got.map((s) => s.id)).size !== got.length) return "同じ点が2つ並ぶ";
      const photo = list[2].ready;
      const tower = got.find((s) => s.id === "tower");
      if (!tower || (photo ? tower.x !== 9 || !tower.focus : tower.x !== 3)) return "塔の点が、遊びの点に替わらない（替わりすぎる）";
      const eat = got.find((s) => s.id === "eat:tirana:1");
      if (!eat || eat.focus === list[0].ready) return "行き先の点が消えた・的に残った";
      if (p.withPlays4(base, null, list).length !== base.length) return "くらしが読めていないのに、遊びの点が出る";
      if (p.hush4(list).includes("kitchen") !== list[1].ready) return "台所を的から外すのが、料理と揃わない";
    }
    return null;
  },
  motion(src) {
    const { MOTION_S, SEAT_MOVE4, poseOf, holdOf } = load(src, "motion");
    const kinds = Object.keys(MOTION_S);
    if (kinds.length !== 15) return `体の動きが ${kinds.length} 種`;
    const nums = (p) => [p.x, p.y, p.rot, p.sx, p.sy, ...(p.gear ? [p.gear.x, p.gear.y, p.gear.rot] : []), p.mark?.v ?? 0];
    const looks = new Map();
    for (const k of kinds) {
      for (const calm of [false, true]) {
        const total = Number.isFinite(MOTION_S[k]) ? MOTION_S[k] : Infinity;
        const o = { total, hold: holdOf(k, undefined, "x"), tilt: 0.3, calm };
        const end = Number.isFinite(total) ? total : 3;
        for (let t = 0; t <= end + 1e-9; t += end / 60) {
          const p = poseOf(k, t, o);
          if (nums(p).some((v) => !Number.isFinite(v))) return `${k} の ${t.toFixed(2)} 秒に、数でない値`;
          if (Math.abs(p.rot) > 1.2 || Math.abs(p.x) > 40 || Math.abs(p.y) > 60 || p.sx < 0.6 || p.sy < 0.6 || p.sx > 1.5 || p.sy > 1.5) return `${k} の ${t.toFixed(2)} 秒に、体がこわれる`;
        }
      }
      if (Number.isFinite(MOTION_S[k])) {
        const p = poseOf(k, MOTION_S[k], { total: MOTION_S[k], hold: null, calm: false });
        if (Math.abs(p.rot) > 0.03 || Math.abs(p.y) > 1 || Math.abs(p.x) > 1 || Math.abs(p.sy - (SEAT_MOVE4.has(k) ? 0.91 : 1)) > 0.04) return `${k} が、いつもの姿に戻らずに終わる`;
      }
      const s = poseOf(k, 0, { total: MOTION_S[k], hold: holdOf(k, undefined, "x"), calm: true });
      const key = nums(s).map((v) => v.toFixed(2)).join() + (s.mark?.k ?? "") + (holdOf(k, undefined, "x") ?? "");
      if (k !== "stand" && looks.has(key)) return `${k} と ${looks.get(key)} の止めた姿が同じ`;
      looks.set(key, k);
    }
    return null;
  },
  pose(src) {
    const { POSES4, POSE_CELL4: c, artOf4 } = load(src, "pose");
    const { MOTION_S } = load(src, "motion");
    const bake = read(join(SITE, "..", "tools", "characters", "posebake.mjs"));
    const body = bake.slice(bake.indexOf("const POSES = {"), bake.indexOf("\n};\n", bake.indexOf("const POSES = {")));
    const names = [...body.matchAll(/^ {2}(\w+): \(\) =>/gm)].map((m) => m[1]);
    if (names.join() !== POSES4.join()) return `焼く道具の並び（${names.join("・")}）と、画面の表（${POSES4.join("・")}）がちがう`;
    const b = readFileSync(join(SITE, "public", "characters", "ayato-pose.webp"));
    /* 透ける webp（VP8X）の広さは、頭の 24 バイト目から3バイトずつ（1 引いた数） */
    if (b.toString("latin1", 12, 16) !== "VP8X") return "姿の絵が、透ける webp でない";
    const at = (i) => b.readUIntLE(i, 3) + 1;
    const want = [c.w * c.cols, c.h * Math.ceil(names.length / c.cols)];
    if (at(24) !== want[0] || at(27) !== want[1]) return `姿の絵が ${at(24)}×${at(27)}（表では ${want.join("×")}。posebake.mjs で焼き直す）`;
    const used = new Set();
    for (const k of Object.keys(MOTION_S)) for (let t = 0; t < 1.4; t += 0.02) used.add(artOf4(k, t, 0.24, "pan")?.id);
    const left = POSES4.filter((x) => !used.has(x));
    return left.length ? `どの動きからも使わない姿: ${left.join("・")}` : null;
  },
  wired(src) {
    const isle = src.isle.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const has = (s, why) => (isle.includes(s) ? null : why);
    return (
      has("const play = playOf4(id);", "板を開く口が、島の中へ来た遊びを通らない（板が開いてしまう）") ??
      has("goPlay.current(PLACE_OF4[play.id])", "板の代わりに、場所への道を出さない") ??
      has("play.act(id, v)?.run()", "遊びの点を押しても、その遊びが受けない") ??
      has("if (worldNow4().scene || worldNow4().show) return void", "場面・見せ場のあいだに、帯の1行が出る") ??
      /* 何が前にあるか（`ui/layer4.ts` の列）で止める。載せているか・その層の規則・読む側の3つを見る */
      has('useLayer4(!world.scene && (world.show || !settled) ? "show" : null);', "皿を掲げているあいだが、前に出ている層の列に載らない（知らせと +N が出る）") ??
      has('useLayer4(world.scene ? "play" : null);', "場面のあいだが、前に出ている層の列に載らない（知らせと +N が出る）") ??
      ["show", "play"].flatMap((k) => ["notice", "gain", "purse", "moment", "tip"].filter((r) => load(src, "layer").frontOf4([{ kind: k }]).may[r]).map((r) => `${k} のあいだに ${r} が出る`))[0] ??
      (src.notice.includes("may.notice && queue.length ?") && src.notice.includes("const quiet = !may.gain;") ? null : "手に入れた知らせが、前に出ている層の答えを読まない") ??
      (src.purse.includes("const hold = !useStage4().may.purse;") ? null : "コインの +N が、前に出ている層の答えを読まない") ??
      has("setHush(courtShut || guest4 ? [] : hush4())", "台所の点が、遊びの点と二重に在る") ??
      has("const guest4 = !signedIn && !view;", "ログインしていない人の見分けが無い") ??
      has("return guest4 ? out : withPlays4(out, view);", "ログインしていない人の、店と塔の点が的から外れる（前に立っても何も出ない）") ??
      has("if (play && !guest4) {", "ログインしていない人に、店・台所・塔の決めるボタンが出ない（ログインの1行へ行けない）") ??
      has("sheet.id : world.scene", "物語の層に、場面のあいだが伝わらない（会話が場面の前で始まる）") ??
      has("away={front.away}", "会話や板が前に来ても、遊びが止まらない") ??
      (/badge/.test(isle) ? "店の扉の上に、料理の写真の吹き出しがまだ在る（VU-103）" : null)
    );
  },
  lean(src) {
    const { makeCore4 } = load(src, "core");
    const fig = { w: 56, h: 96 };
    /* [画面の幅, 背, 近景の倍率]。塔の扉の前（3550,1571）に立ち、匂いの出ている店が左右に在る */
    for (const [W, H, s] of [[360, 640, 1.62], [390, 664, 1.62], [844, 390, 1.4], [1280, 720, 1.62]])
      for (const off of [-240, -160, 160, 240]) {
        const me = { x: 3550, y: 1571, dir: "front", left: false, walking: false, target: null };
        const near = { x0: me.x - W / s / 2, y0: me.y - H / s / 2, w: W / s, h: H / s };
        const box = new PIXI.Container();
        const el = { dataset: {} };
        const core = makeCore4({ under: box, things: box, over: box, avatar: box, body: box, held: {}, posed: () => false, me, rect: () => ({ ...near, s }), size: () => ({ w: W, h: H }), world: { w: 5000, h: 4000 }, near: () => s, free: () => true, busy: () => false, lite: () => false, calm: () => false, insets: () => [100, 0, 160], plan: () => [], goTo() {}, halt() {}, face() {}, figure: () => fig, load: async () => null, el, canvas: el, walkSpeed: 100 });
        core.open().lean({ x: me.x + off, top: me.y - 330, w: 170 });
        let moved = 0;
        for (let i = 0; i < 180; i++) {
          const v = core.view(near, i * 16);
          core.frame(1 / 60, i * 16);
          moved = Math.max(moved, Math.abs(v.x0 - near.x0) + Math.abs(v.y0 - near.y0));
          const [l, r] = [(me.x - fig.w / 2 - v.x0) * s, (me.x + fig.w / 2 - v.x0) * s];
          if (l < 0 || r > W) return `${W}×${H}・店が ${off}: 主人公の体が画面の外（${Math.round(l)}〜${Math.round(r)}）`;
        }
        if (moved < 1) return `${W}×${H}・店が ${off}: 画が寄らないので、見たことにならない`;
      }
    return null;
  },
  burnt(src) {
    const s = src.cook.replace(/\/\*[\s\S]*?\*\//g, "");
    const from = s.indexOf("async sweep(j)");
    const body = s.slice(from, s.indexOf("const serve", from));
    if (from < 0 || !body.includes("crumble4(")) return "焦げた皿の片づけが読めない";
    const poses = [...body.matchAll(/stage\.body\("(\w+)"/g)].map((m) => m[1]);
    if (!poses.length || poses.some((x) => x !== "down")) return `焦げた皿の片づけで、肩を落とす以外の姿になる（${poses.join("・")}）`;
    if (!src.scene.includes("!core?.laden() && hiddenBehind()")) return "手に物を持つあいだも、物陰の写しが体に重なり、手元の皿を隠す";
    return null;
  },
  /* 遊びの場面の、行き止まりと見えにくさ（2026-12-25 の審査） */
  calm(src) {
    const has = (k, s, why) => (src[k].includes(s) ? null : why);
    return (
      has("scene", "const thin = !f.talk && !!core?.shooting() && f.y > me.y - 6", "材料選びで寄ったとき、手前に立つ主が透けない") ??
      has("scene", "f.box.alpha += ((thin ? 0.22 : 1) - f.box.alpha)", "材料選びで寄ったとき、手前に立つ主が透けない") ??
      has("cook", 'pick !== null ? "pick" : burnt ? "down" : pot ? "tend" : null', "火の番・材料選びで、スマホとパソコンを持ったまま立つ") ??
      has("street", "const line = gossip4({ me, id, seen: shops, next, first, last: heard });", "店が開いていない数分に、島の人が何も言わない") ??
      has("street", "!x.ate && !x.first && now4() < x.openAt", "これから開く店を見分けない") ??
      has("meal", "届かない知らせを残さない */\n    setOops(null);", "届かない知らせが、答えが届いたあとも残る") ??
      has("meal", "const plate = usePress4(snap);", "皿を押しても撮れない") ??
      has("meal", 'className="ge-finder" aria-label="写真を撮る" aria-hidden="true" tabIndex={-1} data-quick4="" {...plate}', "皿の枠が、押せる所になっていない") ??
      has("pickbox", 'className="w4-pick-x" onClick={close}', "選び口に、見える閉じ方が無い") ??
      has("pickcss", ".wd4 .w4-pick-x {", "選び口の「とじる」の形が無い")
    );
  },
  route(src) {
    const s = src.route.replace(/\/\*[\s\S]*?\*\//g, "");
    const hit = ["空き", "準備中", "空いて"].find((w) => s.includes(w));
    return hit ? `行き方の一覧が「${hit}」と言う（歩いて見つける。決定の記録 0135）` : null;
  },
};

const want = process.env.BREAK;
if (want) {
  const b = BREAKS.find((x) => x[0] === want);
  if (!b) stop(`対照 ${want} が無い（${BREAKS.map((x) => x[0]).join("・")}）`);
}
/** 1つの対照を当てた字 */
const broke = ([name, , f, a, b]) => {
  if (!SRC[f].includes(a)) stop(`対照 ${name} の元の字が無い: ${a}`);
  return { ...SRC, [f]: SRC[f].replace(a, b) };
};
const test = (leg, src) => {
  try {
    return LEGS[leg](src);
  } catch (e) {
    return `投げた: ${e.message}`;
  }
};
if (want) {
  const b = BREAKS.find((x) => x[0] === want);
  const got = test(b[1], broke(b));
  console.log(got ? `赤（対照どおり） ${b[1]}: ${got}` : `緑のまま（${b[1]} が、壊したのを見つけない）`);
  process.exit(got ? 1 : 0);
}
let bad = 0;
for (const leg of Object.keys(LEGS)) {
  const got = test(leg, SRC);
  console.log(`${got ? "NG" : "ok"}  ${leg}${got ? `: ${got}` : ""}`);
  if (got) bad++;
}
for (const b of BREAKS) {
  const got = test(b[1], broke(b));
  if (!got) {
    console.log(`NG  対照 ${b[0]}（${b[1]}）を壊しても緑`);
    bad++;
  }
}
if (!bad) console.log(`ok  対照 ${BREAKS.length} 本が、どれも赤になる`);
process.exit(bad ? 1 : 0);
