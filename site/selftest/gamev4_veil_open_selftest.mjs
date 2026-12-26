/**
 * **名所写真家を始めていない人が、布を外して物語を読み終えるまで、画面の字が本当のことを言うか。**（V-F01-1・決定の記録 0146）
 *
 *     node site/selftest/gamev4_veil_open_selftest.mjs
 *     BREAK=act node site/selftest/gamev4_veil_open_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 起きたこと（2026-12-26）: 「布を外す」のボタンが出ているのに、押すと「まだ始めていない趣味です。」と断られた。断りを消すだけだと、
 * 今度は、撮れない人に「撮れるようにする」「展望の塔から撮れます」と言う。ここは本物の口に操作を送り、返った答えを画面の式に渡して見る。
 *
 * | 足 | 見ること |
 * | --- | --- |
 * | open | 始めていない人が布を外せて、物語の手順を最後まで進められる |
 * | act | まだ撮れない人の最後の手順・補足・図鑑の札が「撮れる」と言わない。撮れる人には前のとおり言う |
 * | btn | 島の決めるボタンの字が、どの名所でも名前を言わず、2行（1行8字）に入る。帯の字は名所の名前を言う |
 * | done | 終えた知らせが、始めていない人・腕が届かない人には次の楽しみを、撮れる人には展望の塔を言う |
 *
 * 0=通った / 1=落ちた / 2=見張れない
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { open4, ROOT } from "./_render4/mat.mjs";

const V = "site/components/game/v4/";
const CONTROLS = [
  ["locked", "open", "functions/src/game/v4/parts/shelf.ts", 'type: "landmark.unveil",', 'type: "landmark.unveil",\n  hobby: "photo",'],
  ["act", "act,btn", `${V}story/aim.ts`, "return st.later ? laterAct(s.recipe) : s.act;", "return s.act;"],
  ["name", "btn", `${V}story/aim.ts`, 'act.replace(s.recipe, "名所")', "act"],
  ["tag", "act", `${V}story/bought.ts`, 'later ? "お話のとちゅう" : ', ""],
  ["done", "done", `${V}story/whereNext.ts`, "if (later) return [{", "if (false) return [{"],
];
const only = process.env.BREAK;
const c = only ? CONTROLS.find((x) => x[0] === only) : null;
if (only && !c) (console.error(`BREAK=${only} は無い`), process.exit(2));
const swap = {};
if (c) {
  const text = readFileSync(`${ROOT}/${c[2]}`, "utf8");
  if (text.split(c[3]).length !== 2) (console.error(`対照 ${only}: 元の字が1つだけ無い`), process.exit(2));
  swap[c[2]] = text.replace(c[3], () => c[4]);
}

const R = await open4({ swap });
const [aim, hint, bought, reply, script, photo] = await Promise.all([`${V}story/aim.ts`, `${V}story/hint.ts`, `${V}story/bought.ts`, `${V}screens/reply4.ts`, `${V}story/script.ts`, "functions/src/game/v4/photo.ts"].map(R.imp));
const bad = {};
const ok = (leg, cond, m) => void (cond || (bad[leg] ??= []).push(m));
const marks = photo.landmarks4();
/** 名所が5つ建っていて、どの布も外していない人（5つ目は、腕が上がるまで撮れない） */
const { CHAPTER4 } = await R.imp("functions/src/game/v4/chapter.ts");
const VEIL = { ...R.states.get("veil"), seed: (db, now) => db.doc(`gameIsland/${CHAPTER4}`).set({ open: Object.fromEntries(marks.slice(0, 5).map((m) => [m.plot.id, now - 86_400_000])) }) };
let n = 0;

/** 布を外して、物語を最後まで進める。最後の手順のときの字と、終えた知らせを返す */
async function read(edit, id, who) {
  const v = await R.view(VEIL, edit);
  const step = async (act) => JSON.parse(JSON.stringify(await v.call(act)));
  let r = await step({ type: "landmark.unveil", landmark: id });
  if (!r.ok) return ok("open", false, `${who}: ${id} の布を外せない（${r.why}）`);
  let out = null;
  for (let i = 0; i < 9; i++) {
    const st = r.me.story.open.find((x) => x.chapter === `landmark:${id}`);
    if (!st) break;
    const prev = r.me;
    const row = bought.boughtOf(prev.story, "landmark", R.now).find((x) => x.id === id);
    r = await step({ type: "story.step", step: st.step });
    if (!r.ok) return ok("open", false, `${who}: ${st.step} を進められない（${r.why}）`);
    out = { act: aim.actOf(st), btn: aim.wantLabel({ kind: "step", st }), hint: hint.hintOf(st, { name: (x) => x, now: R.now }), soon: row?.soon, said: reply.replyOf4(prev, r.me, r.got).notices.map((x) => x.text) };
  }
  ok("open", r.me.story.done.includes(`landmark:${id}`), `${who}: ${id} の物語を終えられない`);
  n++;
  return out;
}
const built = (await R.view(VEIL)).me.photo.veils.map((x) => x.id);
const near = built.find((id) => photo.unlockLv(marks.find((m) => m.plot.id === id).order) === 1);
const far = built.find((id) => photo.unlockLv(marks.find((m) => m.plot.id === id).order) > 1);
if (!near || !far || built.length !== 5) (console.error(`見張れません: 布をかぶった名所が ${built.length}（はじめから撮れるもの・腕が要るものの両方が要る）`), process.exit(2));
const shut = (d) => void delete d.hobbies.photo;
const lv1 = (d) => void (d.xp = { ...d.xp, photo: 0 });

for (const [who, edit, id, line] of [
  ...built.map((id) => ["始めていない人", shut, id, script.LATER_SHOT.start]),
  ["腕が届かない人", lv1, far, script.LATER_SHOT.level],
]) {
  const x = await read(edit, id, who);
  if (!x) continue;
  const title = script.STEPS[`reward:landmark:${id}`].recipe;
  ok("act", x.act === `${title}のお話を聞き終える` && !/受け取/.test(x.hint) && !/撮れる/.test(x.soon), `${who}: ${id} の最後の手順「${x.act}」・補足「${x.hint}」・札「${x.soon}」`);
  ok("btn", x.btn === "名所のお話を聞き終える" && x.act.startsWith(title), `${who}: ${id} の決めるボタン「${x.btn}」・帯「${x.act}」`);
  ok("done", x.said.includes(line(title)) && !x.said.some((t) => /撮れます/.test(t)), `${who}: 終えた知らせ「${x.said.join("」「")}」`);
}
const y = await read(lv1, near, "撮れる人");
if (y) {
  ok("act", /撮れるようにする$/.test(y.act) && y.soon === "つぎで撮れる", `撮れる人: 「${y.act}」・札「${y.soon}」`);
  ok("btn", y.btn === "名所を撮れるようにする", `撮れる人: 決めるボタン「${y.btn}」`);
  ok("done", y.said.some((t) => /展望の塔から撮れます/.test(t)), `撮れる人: 終えた知らせ「${y.said.join("」「")}」`);
}

/* 台本に在る全部の名所で（建っていない名所も） */
for (const step of Object.keys(script.STEPS).filter((k) => k.startsWith("reward:landmark:"))) {
  for (const st of [{ step }, { step, later: "start" }]) {
    const t = aim.wantLabel({ kind: "step", st });
    ok("btn", t.startsWith("名所") && t.length <= 16, `${step} の決めるボタン「${t}」`);
  }
}

let red = false;
for (const leg of ["open", "act", "btn", "done"]) {
  if (bad[leg]) red = true;
  console.log(bad[leg] ? `落ちた ${leg}（${bad[leg].length}）: ${bad[leg].slice(0, 3).join(" / ")}` : `ok     ${leg}`);
}
if (!only) {
  console.log(`       読み終えた物語 ${n}（始めていない人 ${built.length}・腕が届かない人 1・撮れる人 1）`);
  for (const [name, leg] of CONTROLS) {
    const p = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, BREAK: name }, encoding: "utf8" });
    const legs = [...p.stdout.matchAll(/^落ちた (\w+)/gm)].map((m) => m[1]);
    const fine = p.status === 1 && legs.join() === leg;
    if (!fine) red = true;
    console.log(`${fine ? "ok    " : "落ちた"} 対照 ${name} → 赤 ${legs.join("・") || `なし（${p.status} ${p.stderr.slice(0, 200)}）`}`);
  }
}
process.exit(red ? 1 : 0);
