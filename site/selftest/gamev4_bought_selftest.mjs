/**
 * **買うと物語が始まる5種の品が、買ったあとに消えないか。**（`screens/place/bought4.tsx`・`story/bought.ts`）
 *
 *     node site/selftest/gamev4_bought_selftest.mjs
 *     BREAK=petgone node site/selftest/gamev4_bought_selftest.mjs     # わざと壊して赤にする
 *
 * 口の本体で5種（レシピ・行き先・外食の料理・ペット・布を外した名所）を1つずつ買い、買った直後（`bought`）と、レシピは材料を
 * そろえる途中・ほかは物語を終えたあと（`mid`）の答えで、買う所・使う所・図鑑を描く。
 *
 * | 足 | 何を見るか |
 * | --- | --- |
 * | row | 買った品の行が、買う所・使う所・図鑑に在る。終えたら消える |
 * | look | 行に名前と絵が在る（趣味の印や物語の題で代わりにしていない） |
 * | go | 行ごとに押す所が在り、押すとその物語を追う形にして島に戻る。次にすることと手がかり（材料の途中なら材料の絵）が在る |
 * | say | 買った品を、まだ買っていないかのように言わない（図鑑の「ペットの家で迎える」・「？？？」、乗り場の「買うと行けます」） |
 * | old | 絵も押す所も省ける古い形（`boughtOf`・`Bought4`）を直に使うのは、作り替え中の2枚だけ |
 *
 * 台所と料理通りの描いた姿は、作り替えの側の検査が見る。終了コード: 0 = 通った／1 = 落ちた／2 = 見張れない。
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { SITE, ast, read, report, stage4, stop, textOf, ts, walk } from "./parts4.mjs";
import { views4 } from "./views4.mjs";

const V4 = "components/game/v4";
const P = `${V4}/screens/place`;
const { views, now } = await views4(["bought", "mid"]);
const idOf = (kind) => (views.bought.story.items.find((x) => x.startsWith(`${kind}:`)) ?? stop(`買った品に ${kind} が無い`)).slice(kind.length + 1);

/** 種類ごとの、行の出る所（画面・足す引数）と、図鑑の趣味 */
const AT = {
  recipe: [["RecipeShop4"], ["book", "cook"]],
  trip: [["RecipeShop4"], ["Station4"], ["book", "travel"]],
  dish: [["RecipeShop4"], ["book", "gourmet"]],
  pet: [["PetHouse4", "adopt"], ["book", "pet"]],
  landmark: [["book", "photo"]],
};
/** 絵も名前も自分で引けるはずの種類（名所の名前は、物語の題がそのまま名所の名前） */
const TITLE_OK = new Set(["landmark"]);
/** 古い形を直に使ってよい画面（島の中の遊びへの作り替えと一緒に消える） */
const OLD = ["screens/place/Eatery4.tsx", "screens/place/Kitchen4.tsx"];

const FILES = readdirSync(join(SITE, V4), { recursive: true })
  .map((f) => String(f).replaceAll("\\", "/"))
  .filter((f) => /\.tsx?$/.test(f))
  .sort();
const uses = new Map();
/** そのファイルが、古い形を読み込んでいるか */
const old = (f, src) => {
  const key = `${f}\0${src}`;
  if (!uses.has(key)) {
    let n = 0;
    if (/Bought4|boughtOf/.test(src)) walk(ast(f, src), (x) => ts.isImportSpecifier(x) && ["Bought4", "boughtOf"].includes((x.propertyName ?? x.name).text) && n++);
    uses.set(key, n);
  }
  return uses.get(key);
};

function run(swap) {
  const bad = { row: [], look: [], go: [], say: [], old: [] };
  let n = 0;
  const followed = [];
  const stub = { [`${V4}/story/follow.ts`]: { writeFollow: (s) => followed.push(s) } };
  const S = stage4({ swap, stub: { ...stub, "@/lib/auth": { useAuth: () => ({ user: null, token: async () => null }) } } });
  const B = S.load(`${P}/bought4.tsx`);
  const { storyLabel } = S.load(`${V4}/story/items.ts`);
  const { CHAPTERS } = S.load(`${V4}/story/script.ts`);
  const { iconSrc4 } = S.load(`${V4}/screens/table4.ts`);
  const Book = S.load(`${V4}/screens/hobby/HobbyBook4.tsx`).default;
  const no = () => {};
  const draw = ([where, more], view) => {
    if (where === "book") return S.html(S.h(Book, { h: more, v: view, onIsland: no }));
    const v = more === "adopt" ? { ...view, pet: { ...view.pet, pets: [] } } : view; // 迎える札から描く
    return S.html(S.h(S.load(`${P}/${where}.tsx`).default, { view: v, busy: false, send: no, api: {}, notice: no, onBack: no, onRoute: no, depart: no }));
  };
  const rowOf = (html, id) => html.split("<li ").find((x) => x.includes("pl4-bought-row") && x.includes(`data-id="${id}"`)) ?? null;

  for (const [kind, places] of Object.entries(AT)) {
    const id = idOf(kind);
    for (const at of places) {
      const where = `${kind} の ${at.join(":")}`;
      const fresh = draw(at, views.bought);
      const row = rowOf(fresh, id);
      n += 3;
      if (!row) bad.row.push(`${where}: 買った直後の行が無い`);
      else {
        if (!/<img src="\/[^"]+"/.test(row)) bad.look.push(`${where}: 絵が空`);
        if (!row.includes(`data-story="${kind}:${id}"`)) bad.go.push(`${where}: 行に押す所が無い`);
        if (!/つぎは/.test(row)) bad.go.push(`${where}: 次にすることが無い`);
      }
      const later = rowOf(draw(at, views.mid), id);
      n++;
      if (kind === "recipe" && !later) bad.row.push(`${where}: 物語の途中の行が無い`);
      if (kind === "recipe" && later && !later.includes('aria-label="材料"')) bad.go.push(`${where}: 材料をそろえる途中なのに、材料が無い`);
      /* 受け取った料理は「受け取った」の札で、食べる通りへの道と出る */
      if (kind !== "recipe" && later && !later.includes("is-got")) bad.row.push(`${where}: 物語を終えても行が残る`);
    }
    /* 行の中身: 名前・絵が代わりのものでない・押すと物語を追う */
    let back = 0;
    const [r] = B.boughtRows4(views.bought, kind, now, () => back++);
    n += 3;
    if (!r) bad.row.push(`${kind}: 行が作られない`);
    else {
      if (!TITLE_OK.has(kind) && [CHAPTERS[r.story]?.title, storyLabel(r.story)].includes(r.name) && !textOf(draw(places[0], views.bought)).includes(r.name)) bad.look.push(`${kind}: 名前が引けず「${r.name}」になる`);
      if (["cook", "travel", "gourmet", "pet", "photo"].some((h) => iconSrc4(h) === r.art)) bad.look.push(`${kind}: 絵が引けず、趣味の印になる`);
      r.go.run();
      if (followed.pop() !== r.story || back !== 1) bad.go.push(`${kind}: 押しても、その物語を追って島に戻らない`);
      if (!r.hint && !r.needs) bad.go.push(`${kind}: どこへ行けばよいかの手がかりが無い`);
    }
  }
  /* まだ買っていないかのように言わない */
  const pet = draw(["book", "pet"], views.bought);
  const kuro = pet.split('class="hb5-group').find((x) => x.includes(views.bought.pet.shop.find((s) => s.id === idOf("pet")).name)) ?? "";
  n += 3;
  if (/？？？/.test(textOf(pet))) bad.say.push("図鑑（ペット）: 名前の分かる子が「？？？」に戻る");
  if (!kuro) bad.say.push("図鑑（ペット）: 迎えた子の組が無い");
  else if (/ペットの家で迎える/.test(textOf(kuro))) bad.say.push("図鑑（ペット）: もう迎えた子に「ペットの家で迎える」と言う");
  const station = draw(["Station4"], views.bought);
  const city = views.bought.travel.cities.find((c) => c.id === idOf("trip")).name;
  if (!station.includes(`aria-label="${city}（お話のあとで行ける）"`)) bad.say.push(`乗り場: 買った行き先「${city}」が、買う前の行き先と同じに見える`);

  for (const f of FILES) {
    const rel = `${V4}/${f}`;
    const k = old(rel, swap.get(rel) ?? read(rel));
    n++;
    if (["screens/place/bought4.tsx"].includes(f)) continue;
    if (k && !OLD.includes(f)) bad.old.push(`${f}: 古い形を直に使っている（boughtRows4・BoughtList4 を使う）`);
    if (!k && OLD.includes(f)) bad.old.push(`${f}: もう使っていない（OLD の行を消す）`);
  }
  return { ...bad, n };
}

const BOX = `${P}/bought4.tsx`;
const BOOK = `${V4}/screens/hobby/HobbyBook4.tsx`;
await report({
  title: "買った品が、買ったあとに消えないか",
  legs: ["row", "look", "go", "say", "old"],
  run,
  least: 100,
  controls: [
    ["station", "row", `${P}/Station4.tsx`, '<BoughtList4 rows={bought} label="行き先（準備中）" />', ""],
    ["noart", "look", BOX, "art: mediaPic4(d?.photo ?? null) ?? dishPic4(id)", "art: dishPic4(id)"],
    ["nostory", "go", BOX, "          writeFollow(b.story);\n", ""],
    ["petgone", "say", BOOK, "? pets.filter((p) => !has.has(`p:${p.id}`))", "? pets.filter((p) => !p.adopted && !has.has(`p:${p.id}`))"],
    ["emptysay", "say", BOOK, 'HOW_LINE4[bought.some((b) => b.id === face?.id) ? "bought" : "adopt"]', "HOW_LINE4.adopt"],
    ["oldform", "old", `${P}/Store4.tsx`, 'import { useState } from "react";', 'import { useState } from "react";\nimport { boughtOf } from "../../story/bought";'],
  ],
});
