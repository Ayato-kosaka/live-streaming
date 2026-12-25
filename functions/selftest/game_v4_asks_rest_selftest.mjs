/**
 * **名指しのデイリーの見張りの、残り半分の対照**（`game_v4_asks_selftest.mjs`。足も対照もあちらに書く）。
 *
 *     node functions/selftest/game_v4_asks_rest_selftest.mjs
 *
 * 1本にまとめると、混んだ GitHub の箱で回し役の1本の上限（300秒）に届く（2026-12-25 の #1998 で 294秒）。
 * 終了コードはあちらと同じ。
 */
process.env.ASKS_PART = "2";
await import("./game_v4_asks_selftest.mjs");
