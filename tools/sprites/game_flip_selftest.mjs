/**
 * 切り替わりの全コマの採点（`game_flip.mjs` の純粋な式）の自己テスト。ブラウザは要らない。
 *
 *     node tools/sprites/game_flip_selftest.mjs
 */
import { emptyOf, judgeFlip, shareOf } from "./game_flip.mjs";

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
process.exit(bad ? 1 : 0);
