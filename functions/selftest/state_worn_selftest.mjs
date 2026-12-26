/**
 * **着せ替えで選んだ品と子が、島に立つ住人（視聴者さんのキャラクター）にも出るか。**（V-A03-1・決定の記録 0139）
 *
 *     node functions/selftest/state_worn_selftest.mjs
 *     BREAK=oldheld node functions/selftest/state_worn_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 起きたこと（2026-12-25 の付箋）: いま遊んでいる人の姿には品も子も出るのに、島に立つ住人は、前の版の料理
 * （`wearing.dish`）しか見ていなかった。Ver.4 が書くのは `wearing.item`・`wearing.pet` なので、着せ替えても
 * ほかの人の島では何も変わらず、外したはずの前の料理が残り続けた。
 *
 * やり方: 本物の名簿の読み（`cards.ts` の `heldByIcon`・`wear4ByIcon`）に偽の書類を渡し、返りをそのまま画面の
 * 読み手（`site/lib/held.ts` の `wornOf`）に通して、住人が手に持つ絵と連れる子を見る。
 *  - WN-item   珍品・写真・料理を、位置と向きごと持つ
 *  - WN-pet    連れて歩く子が出る。知らない子は出ない
 *  - WN-old    Ver.4 で外した・持ち替えた人は、前の料理に戻らない。まだ写していない人は前の料理のまま
 *  - WN-book   図鑑・カードが読む `held` も、持ち替えた料理に付いていく（料理のほかの品なら空）
 *  - WN-quiet  何も着せ替えていない人・写した人の uid・品の鍵は返らない
 *  - WN-wire   `/state` が2つとも返し、Ver.4 の島が描き手に渡し、描き手が住人の子を描いて歩かせる
 */

import {readFileSync} from "node:fs";
import {join} from "node:path";
import {REPO, blind, build, load, makeDb, runAll} from "./game_harness.mjs";
import {codeOnly} from "../../tools/sprites/tsread.mjs";

let world;
try {
  ({world} = await import("../../tools/game/sound/load.mjs"));
} catch (e) {
  blind(`画面の側を読む道具が無い（cd site && npm ci）: ${String(e).slice(0, 120)}`);
}
build();

const AT = {x: 0.7, y: 0.6, s: 0.3};
const BY = "uidWORNWORNWORNWORNWORNWORN";
const OLD = {slug: "biryani", ...AT, at: "2026-12-01", by: BY};
const it = (hold, more = {}) => ({key: "KEYSECRET", hold, ...AT, at: 1, by: BY, ...more});
/** 名簿の書類（キャラクターの書類ID → `wearing`） */
const ROSTER = {
  rare: {item: it({kind: "rare", art: "rare-amber"}, {r: -30, f: true}), pet: "kuro", dish: OLD},
  photo: {item: it({kind: "media", photo: "/game/dine/sofia-1.webp"}), pet: null},
  dish: {item: it({kind: "dish", recipe: "moussaka"}), pet: null, dish: OLD},
  pet: {item: null, pet: "kuro"},
  badpet: {item: null, pet: "no-such-pet"},
  off: {item: null, pet: null, dish: OLD},
  old: {dish: OLD},
  none: {},
};

const FILES = {
  api: "functions/src/islandApi.ts",
  isle: "site/components/game/v4/Isle4.tsx",
  scene: "site/components/game/scene.ts",
};

/**
 * 名簿を読み、島に返す字と、画面が決めた着せ替えを出す。
 * @param {object} patches 細工（`site:`・`src:` の頭は、画面の側と、読むだけのソース）
 * @return {Promise<object>} 一式
 */
async function envOf(patches) {
  const pick = (head) => Object.fromEntries(Object.entries(patches).filter(([k]) => k.startsWith(head)).map(([k, v]) => [k.slice(head.length), v]));
  const lib = Object.fromEntries(Object.entries(patches).filter(([k]) => !k.includes(":")));
  const put = (name, src, list) => (list ?? []).reduce((s, [a, b]) => (s.split(a).length === 2 ? s.replace(a, () => b) : blind(`${name}: 対照の当て先が1つでない: ${a}`)), src);
  const {db} = makeDb();
  for (const [id, wearing] of Object.entries(ROSTER)) await db.doc(`islandCharacter/${id}`).set({channelName: id, wearing});
  const cards = load("cards", {holder: {db}, patches: lib});
  const state = JSON.parse(JSON.stringify({held: await cards.heldByIcon(), wear4: await cards.wear4ByIcon()}));
  const site = pick("site:");
  const held = world({edit: (file, src) => put("held.ts", src, file.endsWith("/lib/held.ts") ? site.held : [])})(join(REPO, "site/lib/held.ts"));
  const raw = pick("src:");
  const src = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, codeOnly(put(k, readFileSync(join(REPO, p), "utf8"), raw[k]))]));
  return {state, worn: held.wornOf(state), old: held.wornOf({held: state.held}), src};
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const say = (good, what) => good || JSON.stringify(what);

const checks = [
  {name: "WN-item", run: ({worn}) => {
    const h = (id) => worn.held.get(id) ?? null;
    return say(
      same(h("rare"), {dish: "", src: "/game/item/rare-amber.webp", photo: false, ...AT, r: -30, f: true}) &&
      same(h("photo"), {dish: "", src: "/game/dine/sofia-1.webp", photo: true, ...AT}) &&
      h("dish")?.src === "/game/dish/moussaka.webp", [h("rare"), h("photo"), h("dish")]);
  }},
  {name: "WN-pet", run: ({worn}) => say(same([...worn.pets].sort(), [["pet", "kuro"], ["rare", "kuro"]]), [...worn.pets])},
  {name: "WN-old", run: ({worn}) => say(!worn.held.has("off") && worn.held.get("old")?.src === "/game/dish/biryani.webp" &&
    worn.held.get("rare")?.src !== "/game/dish/biryani.webp", [...worn.held])},
  {name: "WN-book", run: ({state}) => say(state.held.dish?.dish === "moussaka" && !state.held.rare && !state.held.off && !state.held.photo &&
    state.held.old?.dish === "biryani", state.held)},
  {name: "WN-quiet", run: ({state}) => {
    const t = JSON.stringify(state);
    return say(!t.includes(BY) && !t.includes("KEYSECRET") && !state.wear4.none && !state.wear4.off && !state.wear4.old, state.wear4);
  }},
  {name: "WN-wire", run: ({src}) => {
    const api = src.api.replace(/\s+/g, " ");
    const need = [
      ["/state が品と子を返す", api.includes("wear4ByIcon(), ]") && api.includes(" held, wear4, ")],
      ["島が住人の着せ替えを渡す", src.isle.includes("scene.current?.setHeld(worn.held, worn.pets)")],
      ["描き手が住人の子を替える", src.scene.includes("setWalkerPet(f, pet, 1)")],
      ["描き手が住人の子を歩かせる", src.scene.includes("stepFolkPets(dt / parts)") && src.scene.includes("stepWalkerPet(f, f.pet, dt, going)")],
      ["隠れた住人の子も隠す", src.scene.includes("f.pet.box.visible = f.box.visible")],
      ["向きの違う品を描き直す", src.scene.includes("a.r === b.r && a.f === b.f")],
    ].filter(([, ok]) => !ok).map(([k]) => k);
    return need.length ? need.join("・") : true;
  }},
];

const breaks = {
  oldheld: {why: "名簿の読みを、前の版の料理だけに戻す", patches: {islandCharacter: [["if (!wear4)", "if (true)"]]},
    red: ["WN-item", "WN-pet", "WN-old", "WN-book"]},
  stale: {why: "Ver.4 で外した人に、前の料理を残す", patches: {islandCharacter: [[": null;\n    return { held, wear4: it", ": heldOf(w.dish);\n    return { held, wear4: it"]]},
    red: ["WN-old", "WN-book"]},
  nopet: {why: "画面が子を読まない", patches: {"site:held": [["if (w.pet) pets.set", "if (false) pets.set"]]}, red: ["WN-pet"]},
  noitem: {why: "画面が Ver.4 の品を読まない", patches: {"site:held": [["wearOf({ held: s.held?.[id], wear4 })", "wearOf({ held: s.held?.[id] })"]]}, red: ["WN-item", "WN-pet"]},
  noapi: {why: "/state が品と子を返さない", patches: {"src:api": [["          wear4,\n", ""]]}, red: ["WN-wire"]},
  nostep: {why: "住人の子が歩かない", patches: {"src:scene": [["        stepFolkPets(dt / parts);\n", ""]]}, red: ["WN-wire"]},
};

await runAll({title: "住人の着せ替え", checks, breaks, envOf, mustPass: checks.length});
