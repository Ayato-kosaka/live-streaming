/**
 * **描いた1枚に、漏れの形が在るかを見る足。** 1つの足が見るのは1つの形。当たりは `hit(足, 画面, 何が)` で返す
 * （数・時刻のように状態で変わる字を「何が」に入れない。控え `known.json` の鍵になる）。
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { canPress, flat, isButton, nameOf, nodes } from "./tiny.mjs";
import { ROOT } from "./mat.mjs";

const cls = (n) => String(n.props.className ?? "").split(/\s+/);
const some = (n, f) => { for (let x = n; x; x = x.up) if (f(x)) return x; return null; };
export const isTab = (n) => n.props.role === "tab" || cls(n).includes("u4-tab");
export const isCell = (n) => isButton(n) && (cls(n).includes("u4-cell") || n.props["aria-pressed"] !== undefined || n.props.role === "option");
/** 題の段（もどる・？・財布）。どの画面にも在るので、「押せる所が在る」には数えない */
export const isHead = (n) => !!some(n, (x) => x.tag === "header" || cls(x).some((c) => c === "u4-x" || c === "u4-back" || c === "hp4-q"));
const inCell = (n) => !!some(n, isCell);
const stars = (n) => n.props.role === "img" && /^星\d/.test(n.props["aria-label"] ?? "");
/** 品の名前だけにする（星・数・値段・種類の字を落とす） */
export const bare = (s) => s.replace(/[\u200b\n]/g, "").replace(/（(動画|写真|まだ[^）]*)）/g, "").replace(/\s*(星\d|\d+こ|[\d,]+コイン).*$/, "").replace(/\s+/g, " ").trim();
const body = (root) => [...nodes(root)].filter((n) => isButton(n) && !isHead(n) && !isTab(n));

/* ------------------------------------------------ 1枚ずつ見る足 */

/** 番号・空の値がそのまま出ない */
function ids({ root }, hit) {
  for (const n of nodes(root)) {
    if (n.tag === "img" && (!n.props.src || /undefined|null|NaN|\[object/.test(n.props.src))) hit(`絵が空（${bare(nameOf(some(n, (x) => x.tag === "li" || isButton(x)) ?? n)).slice(0, 24) || "名前なし"}）`);
    for (const s of [...n.kids.filter((k) => typeof k === "string"), n.props["aria-label"], n.props.title, n.props.alt]) {
      const bad = s && /no-such-thing|undefined|\bNaN\b|\[object|\bnull\b|\b[a-z]:[a-z]+-[a-z-]+/.exec(s);
      if (bad) hit(`そのまま出た字: ${bad[0]}`);
    }
  }
}

/** 別の品なのに名前が同じもの（街ちがいの観覧車など）は、絵が2つ在って正しい */
const twoOf = (me, name) => new Set((me?.bag?.items ?? []).filter((x) => x.name === name).map((x) => x.id)).size > 1;
/** 品には、名前・絵・（星のある品は）星が付く。同じ品の絵は1つ */
function item({ root, path, me }, hit) {
  const pics = new Map(), twins = new Map();
  for (const n of nodes(root)) {
    if (isButton(n) && !nameOf(n).trim()) hit("名前の無いボタン");
    const name = isCell(n) || (n.props.role === "group" && cls(n).includes("pl4-pick")) ? bare(nameOf(n)) : cls(n).includes("pl4-bought-row") ? bare(flat([...nodes(n)].find((x) => cls(x).includes("pl4-bought-name")) ?? n)) : null;
    if (!name) continue;
    const imgs = [...nodes(n)].filter((x) => x.tag === "img");
    if (imgs[0]?.props.src) pics.set(name, (pics.get(name) ?? new Set()).add(imgs[0].props.src));
    if (isCell(n) && imgs.length) {
      const list = n.up?.tag === "li" ? n.up.up : n.up;
      const say = [nameOf(n), flat(n, true), ...[...nodes(n)].map((x) => x.props["aria-label"] ?? "")].join("/");
      const seen = twins.get(list) ?? twins.set(list, new Set()).get(list);
      if (seen.has(say)) hit("星ちがいの同じ品が、見分けられないまま並ぶ");
      seen.add(say);
    }
  }
  const done = [...nodes(root)].find((n) => cls(n).includes("er4-done-list"));
  if (done && me.edit?.done?.items?.length > [...nodes(done)].filter((n) => n.tag === "li").length && !/ほか|残り/.test(flat(done.up))) hit("一覧が途中で切れ、残りが在ることを言わない");
  for (const [name, set] of pics) if (set.size > 1 && !twoOf(me, name)) hit(`同じ品に絵が${set.size}種類`, name);
  const last = path.at(-1);
  const cell = last && [...nodes(root)].find((n) => isCell(n) && nameOf(n) === last);
  if (!cell || !flat(root, true)) return;
  const out = [...nodes(root, isCell)];
  const words = out.flatMap((n) => [n.kids.filter((k) => typeof k === "string").join("")]).join("").replace(/[\u200b\s]/g, "") + cell.kids.map((k) => flat(k)).join("").replace(/[\u200b\s]/g, "");
  if (bare(last) && [...nodes(cell)].some((n) => n.tag === "img") && !words.includes(bare(last).split("（")[0].replace(/\s/g, ""))) hit("選んだ品の名前が、どこにも字で出ない");
  if (/星\d/.test(last) && !out.some(stars)) hit("選んだ品の星が、マスの外に出ない");
}

/** 行き止まりが無い（押せる所・空の案内・空の並び・閉じた行き先） */
function deadend({ s, root, S, me, path }, hit) {
  for (const n of nodes(root)) if ((n.tag === "ul" || n.tag === "ol") && ![...nodes(n)].some((x) => x.tag === "li")) hit("中身の無い並び");
  const btn = body(root);
  if (s.facility && !btn.some(canPress)) hit("戻る・？のほかに押せる所が無い");
  for (const n of btn) if (!canPress(n) && /選んで/.test(nameOf(n)) && !btn.some((x) => isCell(x) && canPress(x))) hit(`選べる物が無いのに「${bare(nameOf(n))}」`);
  for (const n of nodes(root)) {
    if (!cls(n).some((c) => /^((pl4|u5|b4|dl5|er4)-empty|u4-guide)$/.test(c)) || cls(n).includes("pl4-soon")) continue;
    /* 同じ中身の箱の中に、行き先か次の1手が在るか */
    const box = some(n, (x) => cls(x).includes("pl4-main") || cls(x).includes("u4-body") || x.tag === "section") ?? root;
    if (![...nodes(box)].some((x) => canPress(x) && !isTab(x) && !isHead(x)) && !btn.some((x) => canPress(x) && !isCell(x))) hit(`空の案内に行き先が無い: ${flat(n)}`);
  }
  /* 行き方（route）は、始める前の施設も、錠つきで並べて歩いて行けるようにしてある */
  if (s.id !== "route" && s.id !== "menu") for (const to of S.went) {
    const p = typeof to === "string" && me.places?.[to];
    if (p && !p.open && path.length) hit(`閉じた施設（${to}）へ送る「${bare(path.at(-1))}」`);
  }
}

/** 名指すボタンが在る。画面の中のボタンなら、いま押せる */
let WORDS = null, ISLE = "";
function vocab() {
  if (WORDS) return WORDS;
  let s = "";
  const go = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) if (e.isDirectory()) go(`${d}/${e.name}`); else if (/\.tsx?$/.test(e.name) && !/Bench/.test(e.name)) s += readFileSync(join(ROOT, d, e.name), "utf8"); };
  go("site/components/game/v4");
  ISLE = readFileSync(join(ROOT, "site/components/game/v4/Isle4.tsx"), "utf8");
  return (WORDS = s);
}
function said({ root }, hit) {
  const live = body(root).filter(canPress).map((n) => flat(n) || nameOf(n)).concat([...nodes(root)].filter(isTab).map(nameOf));
  for (const n of nodes(root, isButton)) {
    if ([...n.kids].every((k) => typeof k !== "string")) continue;
    const t = n.kids.map((k) => (typeof k === "string" ? k : flat(k))).join("");
    for (const m of t.matchAll(/(島で[^。]*)?「([^「」]+)」(を押|で島に|から始め|の札)/g)) {
      const ok = m[1] ? ["\"", ">", "`"].some((q) => vocab().includes(`${q}${m[2]}`)) : live.some((x) => x.includes(m[2])) || (vocab(), ISLE.includes(`>${m[2]}<`));
      if (!ok) hit(`押せない「${m[2]}」を押すように言う`);
    }
  }
}

/** コインが足りないときの字は、どの店でも同じ形 */
function buy({ root, state }, hit) {
  if (!state.startsWith("poor")) return;
  for (const n of nodes(root)) {
    if (!cls(n).includes("pl4-pick") || !/コイン/.test(flat(n)) || n.props.role !== "group") continue;
    const act = [...nodes(n)].filter((x) => isButton(x) && cls(x).includes("u4-btn")).at(-1);
    if (act && !canPress(act) && !/コインが足りません/.test(flat(act))) hit(`買えない理由を言わない「${flat(act).replace(/[\d,]+/g, "N")}」`);
  }
}

/** 使っているアプリは、効く施設の全部に出る */
const PLACE = { travel: "busstop", gourmet: "diner", photo: "tower", cook: "kitchen", store: "store" };
function buff({ s, root, state, me, path, names }, hit) {
  if (state !== "buffed" || path.length) return;
  for (const b of me.shop.buffs) if (b.active && b.places.includes(PLACE[s.id])) {
    const name = names.app(b.app);
    if (!flat(root, true).includes(name) && ![...nodes(root)].some((n) => (n.props["aria-label"] ?? n.props.alt ?? "").includes(name))) hit(`効いている「${name}」が出ない`);
  }
}

/** 買って物語が始まった品は、買った所と図鑑に、名前・絵・次の1手で並ぶ */
/* 買った料理の店は、島で仕込み中の姿になる（描き手の画。`gamev4_eats_selftest.mjs`）。字で並ぶのは図鑑 */
const AT = { recipe: ["cook", "hobby-cook-book"], trip: ["travel", "hobby-travel-book"], dish: ["hobby-gourmet-book"], pet: ["pet", "hobby-pet-book"] };
const KIND = { recipe: "レシピ", trip: "行き先", dish: "料理", pet: "ペット" };
function bought({ s, root, state, path, names, me }, hit) {
  if (!state.startsWith("bought") || path.length) return;
  for (const o of me.story.open ?? []) {
    const [kind, id] = String(o.chapter).split(":");
    if (!AT[kind]?.includes(s.id)) continue;
    const name = names.item(kind, id);
    const n = [...nodes(root)].filter((x) => x.tag === "li" || isCell(x) || cls(x).some((c) => /row|next|wait/.test(c))).find((x) => `${flat(x)}${nameOf(x)}`.replace(/[\u200b\s]/g, "").includes(name.replace(/\s/g, "")));
    if (!n) hit(`買った${KIND[kind]}が並ばない`);
    else {
      if (![...nodes(n)].some((x) => x.tag === "img" && x.props.src)) hit(`買った${KIND[kind]}の絵が無い`);
      if (![n, ...nodes(n)].some((x) => canPress(x))) hit(`買った${KIND[kind]}に、次の1手（押す所）が無い`);
    }
  }
}

export const EACH = { ids, item, deadend, said, buy, buff, bought };

/* ------------------------------------------------ 全部を並べて見る足 */

/** 1つのことは、1通りの字で言う（[何のことか, 字の形…]）。2通り目が見つかったら赤 */
const ONE = [
  ["島へ戻る", /島[へに](もど|戻)る/g],
  ["素材を仕上げる", /(ショート|動画)を(1本、?)?仕上げ/g, (x) => x.replace("1本、", "")],
  ["次に覚える芸", /(つぎ|次)(に覚える|の)芸/g],
  ["ペットの家へ行く", /ペットの家[へに]行く/g],
];
/** まだ始められない趣味の施設は、始め方を同じ形で言う */
const HOME = { cook: "cook", gourmet: "gourmet", photo: "photo", pet: "pet" };
export function words(hit) {
  const seen = ONE.map(() => new Map());
  return {
    /** 1枚ぶんを足す（描いた木は持ち続けない。1万枚を超えると、片づけに時間の半分を取られる） */
    add({ s, root, me, path }) {
      const t = `${flat(root, true)} ${[...nodes(root)].map((n) => n.props["aria-label"] ?? "").join(" ")}`.replace(/\u200b/g, "");
      ONE.forEach(([, re, fix = (x) => x], i) => { for (const m of t.matchAll(re)) { const k = fix(m[0]); (seen[i].get(k) ?? seen[i].set(k, new Set()).get(k)).add(s.id); } });
      if (HOME[s.id] && !path.length && me && !me.hobbies.find((x) => x.id === HOME[s.id])?.open && !/島民レベル \d+ で始められます|第\d+話/.test(t)) hit("words", s.id, "始め方（島民レベル いくつ）を言わない");
    },
    end() {
      ONE.forEach(([what], i) => {
        const forms = [...seen[i]].sort((a, b) => b[1].size - a[1].size);
        for (const [form, at] of forms.slice(1)) for (const id of at) hit("words", id, `${what}: 「${form}」（ほかは「${forms[0][0]}」）`);
      });
    },
  };
}
