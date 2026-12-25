/**
 * **島で体や物が動いた瞬間の合図が、起きた所から出ているか。足の下の地面が合っているか。**
 * （`components/game/v4/act/`。決定の記録 0118・`docs/island-game-v4-screens.md` 17章）
 *
 *     node site/selftest/gamev4_act_selftest.mjs
 *     BREAK=mute node site/selftest/gamev4_act_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * 音の土台（`gamev4_sound_selftest.mjs`）は「合図が来たら何を鳴らすか」を見る。ここは、その手前の「合図が出るか」を見る。
 * 土台だけが在って、島のどこからも合図が出ていなければ、島は無音のまま緑になる。
 *
 * | 足 | 見ること |
 * | --- | --- |
 * | ground | 島の形の上で、大通りのまん中・歩道・石畳・石段・木の橋・石の橋・雪が、それぞれの地面になる |
 * | wired | 鳴る合図（`route.ts` が音を返すもの）の全部に、出す所が画面の中に1つ以上在る。まだ出していないものは、理由つきの表に在る |
 * | ports | 合図の口は1つ（音の側は写しを持たない）。島の画面が、まわりの音・音の設定・ふだんの言葉を使っている |
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { SITE, SOUND, unionOf, world } from "../../tools/game/sound/load.mjs";

const GAME = join(SITE, "components/game");
const BUS = join(GAME, "v4/act/bus.ts");

/** 音は決めてあるが、まだ出す所の無い合図（理由つき。出す所を足したら、ここから外す） */
const LATER = {
  fall: "揺すった実が地面に落ちる絵が、まだ無い（実は手元へ飛ぶ。絵ができたら出す）",
  land: "同上",
  first: "初めて手に入れた品の札が、まだ島の上に無い（はじめての印は、できあがりの板の作り替えで足す）",
  busIn: "バスで着く場面は表紙の側に在り、降りたあとの絵がまだ無い",
  close: "板を閉じる音は、押した音（`sound/ui.ts`）が鳴らす",
};

function files(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.tsx?$/.test(f) && !p.startsWith(SOUND) && p !== BUS) out.push(p);
  }
  return out;
}
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const LEGS = {
  ground(ok, edit) {
    const l = world({ globals: { window: {}, document: {}, process, Intl }, edit });
    const { makeGeo } = l("../../layout");
    const { ISLAND4 } = l("../district");
    const { GROUND_OF, groundAt } = l("../act/ground4");
    const geo = makeGeo(ISLAND4);
    const at = (x, y) => groundAt(geo, x, y);
    const used = [...ISLAND4.paths, ...ISLAND4.areas].map((p) => p.surface).filter(Boolean);
    for (const s of new Set(used)) ok(Object.hasOwn(GROUND_OF, s), `島に在る道「${s}」の足音が決まっていない`);
    const mid = (p) => {
      const i = Math.floor((p.pts.length - 1) / 2);
      return [(p.pts[i][0] + p.pts[i + 1][0]) / 2, (p.pts[i][1] + p.pts[i + 1][1]) / 2];
    };
    const list = (surface) => ISLAND4.paths.filter((p) => p.surface === surface).map(mid).filter(([x, y]) => !geo.onBridge(x, y) && !geo.onPier(x, y));
    const has = (surface, want) => {
      const got = list(surface).map(([x, y]) => at(x, y));
      ok(got.length > 0 && got.includes(want), `「${surface}」の道のまん中が ${want} にならない（${[...new Set(got)].join("・")}）`);
    };
    has("asphalt", "asphalt");
    has("cobble-rough", "cobble");
    has("steps", "stairs");
    has("gravel", "gravel");
    for (const b of geo.bridges) {
      const [[ax, ay], [zx, zy]] = b.ends;
      const g = at((ax + zx) / 2, (ay + zy) / 2);
      ok(g === (b.id === "statue-bridge" ? "cobble" : "board") || !geo.onBridge((ax + zx) / 2, (ay + zy) / 2), `橋 ${b.id} が ${g}`);
    }
    /* 大通りの端は歩道（車道の外の帯） */
    const avenue = ISLAND4.paths.filter((p) => p.surface === "asphalt" && p.grade === "avenue");
    let walk = 0;
    for (const p of avenue) {
      for (let i = 0; i + 1 < p.pts.length; i++) {
        const [a, z] = [p.pts[i], p.pts[i + 1]];
        const d = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1;
        const [x, y] = [(a[0] + z[0]) / 2 - ((z[1] - a[1]) / d) * (p.w / 2 - 3), (a[1] + z[1]) / 2 + ((z[0] - a[0]) / d) * (p.w / 2 - 3)];
        if (at(x, y) === "pave") walk++;
      }
    }
    ok(walk > 0, "大通りの端が、どこも歩道の音にならない");
    const n = {};
    for (let x = 600; x < 6200; x += 40) for (let y = 800; y < 3400; y += 40) if (geo.walkable?.(x, y) ?? true) n[at(x, y)] = (n[at(x, y)] ?? 0) + 1;
    ok(["snow", "cobble", "asphalt", "pave", "board"].every((g) => n[g]), `島の上に出る地面が足りない（${JSON.stringify(n)}）`);
  },
  wired(ok, edit) {
    const l = world({ globals: { window: {}, document: {} }, edit });
    const { routeOf } = l("route");
    const src = files(GAME).map((p) => [p, bare(edit ? edit(p, readFileSync(p, "utf8")) : readFileSync(p, "utf8"))]).filter(([, s]) => /\bemit\(\{/.test(s));
    const all = src.map(([, s]) => s).join("\n");
    const said = new Set();
    for (const m of all.matchAll(/\bemit\(\{ id: ([^,}]+)/g)) for (const q of m[1].matchAll(/"([a-zA-Z0-9]+)"/g)) said.add(q[1]);
    const loud = unionOf(BUS, "ActId").filter((id) => routeOf({ id, who: id === "talkLine" ? "bird" : undefined, door: "wood", slot: 1, n: 5 }).length > 0);
    ok(loud.length > 12, `鳴る合図が ${loud.length} 個しか読めない`);
    for (const id of loud) {
      if (Object.hasOwn(LATER, id)) ok(!said.has(id), `「${id}」を出す所ができた。LATER の表から外す`);
      else ok(said.has(id), `「${id}」の合図を、どこも出していない（島では鳴らない）`);
    }
    for (const m of all.split('emit({ id: "open"').slice(1)) ok(m.slice(0, m.indexOf("}")).includes("door"), "扉の種類の無い open を出している（鳴らない）");
    NUM = `出している合図 ${[...said].sort().join("・")}（${src.map(([p]) => relative(GAME, p)).join("・")}）`;
  },
  ports(ok, edit) {
    const read = (p) => bare(edit ? edit(join(GAME, p), readFileSync(join(GAME, p), "utf8")) : readFileSync(join(GAME, p), "utf8"));
    const isle = read("v4/Isle4.tsx");
    ok(!/new Set/.test(read("v4/sound/act.ts")) && read("v4/sound/act.ts").includes('from "../act/bus"'), "音の側に、合図の口の写しが在る");
    ok(/useIsleSound\(scene, ready && mode === "near"\)/.test(isle), "島の画面が、まわりの音を付けていない");
    ok(read("v4/Menu4.tsx").includes("<SoundRow4 />"), "メニューに音の設定が無い");
    ok(/onClick=\{[\s\S]{0,400}openSound\(\)/.test(read("GameLive.tsx")), "「島を歩く」の押した操作の中で、音の口を開いていない");
    ok(isle.includes("landWords4(") && isle.includes(".say4(") && isle.includes(".did4("), "住人と案内役が、ふだんの言葉を使っていない");
    ok(read("v4/story/Layer4.tsx").includes("hostRef.current.chat?.(npcOf(w.who))"), "手順の外の先生が、ふだんの一言を話さない");
  },
};
let NUM = "";

const sub = (end, a, b) => (f, s) => {
  if (!f.endsWith(end)) return s;
  if (s.split(a).length !== 2) throw new Error(`対照の当て先が1つでない: ${a}`);
  return s.replace(a, () => b);
};
const BREAKS = {
  allsnow: ["ground", sub("/ground4.ts", '  asphalt: "pave",\n', "")],
  nobridge: ["ground", sub("/ground4.ts", "if (l.onBridge(x, y)) {", "if (false) {")],
  mute: ["wired", sub("/scene.ts", 'emit({ id: "step", who: "me", ground: groundAt(geo, me.x, me.y) })', "void 0")],
  nocoin: ["wired", sub("/purse4.tsx", 'if (coins) emit({ id: "coin", n: coins });', "")],
  norow: ["ports", sub("/Menu4.tsx", "<SoundRow4 />", "")],
  oldwords: ["ports", sub("/Layer4.tsx", "hostRef.current.chat?.(npcOf(w.who)) ? undefined : ", "")],
};
function run(edit) {
  const red = {};
  for (const [k, f] of Object.entries(LEGS)) {
    const bad = [];
    try {
      f((v, m) => void (v || bad.push(m)), edit);
    } catch (e) {
      bad.push(`止まった: ${e.message}`);
    }
    if (bad.length) red[k] = bad;
  }
  return red;
}
const one = process.env.BREAK;
if (one) {
  if (!BREAKS[one]) {
    console.log(`BREAK=${one} は無い（${Object.keys(BREAKS).join("・")}）`);
    process.exit(2);
  }
  const red = run(BREAKS[one][1]);
  for (const [k, m] of Object.entries(red)) console.log(`落ちた ${k}: ${m.join("／")}`);
  process.exit(Object.keys(red).length ? 1 : 0);
}
let bad = 0;
const red = run();
for (const k of Object.keys(LEGS)) {
  console.log(red[k] ? `落ちた ${k}: ${red[k].join("／")}` : `ok     ${k}`);
  if (red[k]) bad++;
}
console.log(`       ${NUM}`);
for (const [k, [leg, edit]] of Object.entries(BREAKS)) {
  const got = Object.keys(run(edit));
  const ok = got.join() === leg;
  console.log(`${ok ? "ok    " : "落ちた"} 対照 ${k} → 赤 ${got.join("・") || "なし"}（狙い ${leg}）`);
  if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
