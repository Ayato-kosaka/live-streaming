/**
 * 切り替わりの全コマの採点（`game_flip.mjs` の純粋な式）と、巡回から移した分（`game_tour.mjs` の `SIDE`）が PR ごとに必ず
 * どこかで回ることの自己テスト。ブラウザは要らない。
 *
 *     node tools/sprites/game_flip_selftest.mjs
 */
import { readFileSync } from "node:fs";
import { emptyOf, judgeFlip, shareOf } from "./game_flip.mjs";
import { DEVICES, SCENES, scenesFor, SIDE, sideVideo, VIDEOS } from "./game_tour.mjs";

let bad = 0;
const ok = (c, w) => {
  console.log(`${c ? "ok" : "✕"}  ${w}`);
  if (!c) bad++;
};
const fill = (n, f) => Array.from({ length: n }, (_, i) => [...f(i), 255]).flat();
const black = shareOf(fill(100, () => [0, 0, 0]));
const white = shareOf(fill(100, () => [255, 255, 255]));
const sea = shareOf(fill(100, () => [92, 178, 196]));
const isle = shareOf(fill(100, (i) => [(i * 37) % 200, 90 + ((i * 53) % 120), (i * 17) % 160]));
const none = { dark: 0, white: 0, flat: 0.3 };
ok(emptyOf(black, none) === "真っ黒", "真っ黒のコマを空と言う");
ok(emptyOf(white, none) === "真っ白", "真っ白のコマを空と言う");
ok(emptyOf(sea, none) === "1色だけ", "海だけのコマを空と言う");
ok(emptyOf(isle, none) === null, "島のコマを空と言わない");
const seq = (...s) => s.map((share, i) => ({ at: (i - 1) * 100, share }));
ok(judgeFlip(seq(isle, isle, isle, isle, isle, isle)).why === null, "島が映り続けた押しは通す");
ok(judgeFlip(seq(isle, isle, black, isle, isle, isle)).bad.length === 1, "途中の1コマだけの真っ黒で赤にする");
ok(judgeFlip(seq(black, black, black, black, black, black)).bad.length === 5, "始めから終わりまで真っ黒でも赤にする（比べる相手にしない）");
ok(judgeFlip(seq(isle, isle, isle)).why?.includes("しか撮れていない"), "コマが足りない回を、問題なしと言わない");
const night = { dark: 0.45, white: 0, flat: 0.4 };
ok(judgeFlip(seq(night, night, { ...night, dark: 0.55 }, night, night, night)).why === null, "もともと暗い島を真っ黒と言わない");
const hole = { ...isle, edge: 0.9 };
ok(judgeFlip(seq(isle, isle, hole, isle, isle, isle)).bad[0]?.kind === "端が海の色", "地面の板が抜けて、端だけ海の色のコマで赤にする");
ok(judgeFlip(seq(hole, hole, hole, hole, hole, isle)).why === null, "もともと海ぎわに立っているときは赤にしない");
/*
 * 巡回の仕事から外した分は、渡し先が在ることまで見る。巡回の終わりに足した検査は、遅い実行機の日に1つも回らずに打ち切られた。
 * 外した側だけ直して渡し先が無いと、こんどは打ち切りの赤も出ないまま、誰も回さなくなる
 */
const here = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const play = here("./game_play.mjs");
const flow = here("../../.github/workflows/game_tour.yml");
ok(/for \(const x of SIDE\)/.test(play) && /\.\.\.x\.env/.test(play), "通しのプレイが、移した分（SIDE）を1つ残らず回す");
const job = flow.slice(flow.indexOf("\n  play:\n"), flow.indexOf("\n  play-long:\n"));
ok(/if: .*pull_request/.test(job) && job.includes("node tools/sprites/game_play.mjs"), "通しのプレイの仕事が PR ごとに回る");
ok(SIDE.some((x) => x.env.FLIP === "1"), "切り替わりの全コマと、入口を続けて押す検査を、移した分が回す");
for (const x of SIDE) {
  const ids = x.env.VIDEOS === "none" ? [] : x.env.VIDEOS.split(",");
  ok(ids.every((id) => VIDEOS.some((v) => v.id === id && !v.play)), `移した動画の名前が台本に在る（${x.id}）`);
}
/* 名指しの無い巡回から外した場面のうち、見張りの場面（`presses`）は、移した分が名指しで回す */
const side = SIDE.flatMap((x) => (x.env.SCENES === "none" ? [] : scenesFor(x.env.SCENES).map((s) => s.id)));
ok(side.includes("presses") && !scenesFor("").some((s) => s.id === "presses"), "ボタンが覆われていないかの場面は、巡回から外れ、移した分が名指しで回す");
ok(SIDE.every((x) => x.env.SCENES === "none" || x.env.SCENES.split(",").every((id) => SCENES.some((s) => s.id === id))), "移した場面の名前が台本に在る");
ok(DEVICES.some((d) => VIDEOS.some((v) => sideVideo(d, v))), "移した動画が1つも無いのに、移したと言わない");
ok(!sideVideo(DEVICES.find((d) => d.id === "phone"), { id: "walk" }), "スマホの動画は、巡回に残す");
process.exit(bad ? 1 : 0);
