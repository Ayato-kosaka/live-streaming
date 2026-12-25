/**
 * いまの手順に合わせて、島のボタンと板の最初の形を決める部品（`site/components/game/v4/story/now.ts`。VU-43「次にやることは
 * いつも1つ」）の確かめ。通しのプレイ（2026-12-15）で見つかった食い違いを、純粋な関数と、画面がそれを読んでいるかで止める。
 *
 *     node site/selftest/story_now_selftest.mjs
 *     BREAK=dish-named node site/selftest/story_now_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は10本）
 *
 *  1. dish   台所の板の「作る料理」の最初の選び: 手順が名指す料理（第3話の「コンロで料理を作る」は教わったばかりの
 *            暗殺者のパスタ。台本の `dish` は第3話の章で受け取るレシピと同じ）を、ほかに新しいレシピがあっても選ぶ。名指しが
 *            無ければ、作れる料理のうち最後に教わったもの。作れる料理が無ければ最後に教わったもの。コンロの前の選び口（`world/cook/pick.ts`）は
 *            名指し → 最後に作った料理 → 作れる料理の順に選んで開く（パンを3台焼かせていた）。材料が足りない料理の手順は、帯・印・選び口が
 *            足りない食材の採集ポイントを指し、売店でまとめ買いさせない（物語の手順で売店の品を買わせない。2026-12-16）
 *  2. store  売店の板: 「売店で、あまったものを売る」なら「売る」の札で料理を選んだ形、素材を売る手順なら素材を選んだ形、
 *            ほかは「買う」の札で何も選ばない。売店の画面がこれを最初の札と選びに使う（「買う」で開いて止まっていた）
 *  3. bag    持ち物の板: 食べる手順なら「料理」の札で、いちばん上の料理を選んだ形。ほかは「すべて」。持ち物の画面がこれを使う。
 *            食べる手順で元気が満タンなら、持ち物に印を付けず、帯・印は揺する・掘るへ（食べるは断る V-D03-6 のまま詰まらない）。
 *            着せ替えの板: 料理を手に持つ手順なら、いちばん新しい料理を選んだ形（「手に持つ」の札）。島の画面がこれを渡す
 *  4. only   島の施設のボタンは物語の手順で絞らない（VU-43 の注。前の `onlyPlace`・`spotFits` が戻っていない。全手順で遊び場が
 *            出ることは `story_layer_selftest.mjs` の 12. isle）。食べるは決めるボタンで持ち物を開き、台所へ印を引かない。
 *            物語の先生の一言・ほかの章の会話を借りない手順、HUD とメニューの印
 *  5. close  板の中の操作で手順が進んだら板を閉じるか: 次が思い出の場面・終えた手順が食べる → 閉じる。料理を作り終えた・
 *            手順が替わらない → 閉じない。島の画面の2つの送り口がこれを通し、物語の層が思い出の場面をその場で開く
 *            （旅に出た直後の第2話の場面が、乗り場の板を閉じるまで出なかった）
 *  6. need   採集の案内は、いま要る食材（手順やレシピが求めるもの。`shortNow`・`needFoods`）のポイントへ導く: 小麦粉が要る
 *            料理の手順では小麦粉の場所へ、はちみつが要る手順でははちみつの場所へ（宿にもっと近いほかの食材の場所があっても）。
 *            要る食材が決まらない手順（第1話の「拾う」）だけ、食材を問わず宿に近いもの。物語の層・島の画面の「いまやること」・
 *            行き方の「採集の場所」が同じ答えを通す（料理の課題の見直しで、採集の場所を食材ごとに割り当て直した。2026-12-16）
 *  7. veil   撮る手順（第5話〈名所写真家〉の `media1`・美食家を選んだ人の第6話の `media2`）で、名所が建っているのに撮れる名所
 *            （口の `pool`）が0なら、帯・印・「いまやること」は展望台でなく、布をかぶった名所の立つ点（帯「名所の布を外しに行く」）
 *            を指し、布を外して物語の途中なら、その物語の次の手順を指す。**対照: 布を外して物語を終えた後（`pool` 1）は展望台**。
 *            名所が1つも建っていない島（VS-14）・美食家の撮らない手順は展望台／店のまま。塔の眺めは、撮れる名所が0なら「撮る」を
 *            出さず、布をかぶった名所に触れると降りて足あとを出す（V-F01-1・VU-97）
 *
 *  8. trip   第5話「2つ目の街へ旅に出る」（`k77:trip2city`）で、乗り場で選べる街が1つ（ほかの街はレシピ屋で買って物語を終えると
 *            行ける。V-C02-2・決定の記録 0092・表4-4 の注）なら、帯・印・「いまやること」・求める施設は乗り場でなくレシピ屋を指し、
 *            レシピ屋の板は買える最初の行き先を選んだ形で開く。買った行き先の物語の途中なら、その物語の次の手順（タカシおじさんと
 *            話す）を指し、そばに着けば決めるボタンを借りる（帯の手順ではない会話として返さない）。**対照: 選べる街が2つになったら
 *            乗り場**。長い回（2026-12-16・版 609dd33c）は、施設のボタンが乗り場だけに絞られてレシピ屋に入れず、ここで止まった（絞りは 2026-12-20 に外した）
 *
 *  9. pet    第7話「迎えた子をなでる」（`k77:petCare`）で、迎えた子の物語がまだ終わっておらず家にいないなら、帯・印・「いまやること」は
 *            その子の物語の次の手順（案内鳥と話す）を指す。家に1匹でもいれば、なでる手順のまま（記録 #408）
 *
 *  10. wait  旅の荷物・料理のでき上がり・編集のでき上がりを待つ手順は、届く・できるまで「待つあいだ、島で拾う」に替わり、残りの時間を言う。
 *            帰れば・できれば元の手順に戻り、鍋の合図が残っているあいだ・空いたコンロがある料理の回数の手順は替えない。
 *            乗り場は、待つほかにすることが無いあいだ、押せないボタンでなく「島に戻る」を出す（決定の記録 0115）
 *
 * TS は本体をそのまま Node の型の取り除きで読む（`story_layer_selftest.mjs` と同じ手）。対照の写しは、読み込みの口が
 * URL の印（`?ctl=名前`）の付いた組だけ字を置き換えて読む。画面の部品は、字がそのまま在るかだけを見る。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 下の `CONTROLS` が、守りを1つずつ外した写しを組み、狙った足だけが落ちて、ほかの足は通ることを見る。**どの足にも対照がある。**
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");

/** 字だけを見るもの（鍵 → 道） */
const TEXT = {
  "Store4.tsx": join(GAME, "v4", "screens", "place", "Store4.tsx"),
  "RecipeShop4.tsx": join(GAME, "v4", "screens", "place", "RecipeShop4.tsx"),
  "Bag4.tsx": join(GAME, "v4", "screens", "Bag4.tsx"),
  "Isle4.tsx": join(GAME, "v4", "Isle4.tsx"),
  "Layer4.tsx": join(GAME, "v4", "story", "Layer4.tsx"),
  "world/photo/play.ts": join(GAME, "v4", "world", "photo", "play.ts"),
  "GameWear.tsx": join(GAME, "..", "wardrobe", "GameWear.tsx"),
  "WearPanel.tsx": join(GAME, "..", "wardrobe", "WearPanel.tsx"),
};
const TEXT_SRC = Object.fromEntries(Object.entries(TEXT).map(([k, p]) => [k, readFileSync(p, "utf8")]));
/** 対照が字を置き換える TS（`components/game/` からの道） */
const NOW = "v4/story/now.ts";
const SCRIPT = "v4/story/script.ts";
const AIM = "v4/story/aim.ts";
const PICK = "v4/world/cook/pick.ts";
/** 帯の手順の代わりに指すもの・「いまの1つ」（物語の層・島の画面・メニューが、この答えを読む） */
const LEAD = "v4/story/lead.ts";
const LEAD4 = "v4/story/lead4.ts";
/** 行き方の行き先（採集の場所は、要る食材のポイント） */
const GOAL4 = "v4/goal4.ts";
const TS_SRC = { [NOW]: readFileSync(join(GAME, NOW), "utf8"), [SCRIPT]: readFileSync(join(GAME, SCRIPT), "utf8"), [AIM]: readFileSync(join(GAME, AIM), "utf8"), [LEAD]: readFileSync(join(GAME, LEAD), "utf8"), [LEAD4]: readFileSync(join(GAME, LEAD4), "utf8"), [GOAL4]: readFileSync(join(GAME, GOAL4), "utf8"), [PICK]: readFileSync(join(GAME, PICK), "utf8") };

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  /* 手順が名指す料理を見ない（移行者のほったらかしパンが、第3話のパスタより先に選ばれる） */
  ["dish-named", "dish", NOW, "if (named && recipes.some((r) => r.id === named)) return named;", ""],
  /* 旅の荷物・鍋の合図・空いたコンロを見ない、できたことを島で知らせない（待ちの案内） */
  ["wait-trip", "wait", NOW, "荷物が届くまで、${left}` } : null;", "荷物が届くまで、${left}` } && null : null;"],
  ["wait-slots", "wait", NOW, "if (!v.travel?.slots || trips.length < v.travel.slots) return null;", "if (v) return null;"],
  ["wait-call", "wait", NOW, ": r.play.next ? null : seen", ": seen"],
  ["wait-free", "wait", NOW, 'if (st.step !== "k77:cook" && row.some((r) => !r.play)) return null;', ""],
  ["wait-tell", "wait", "Isle4.tsx", "const text = dueLine4(news, !greeted.current);", "const text = null;"],
  /* 第3話の「コンロで料理を作る」から、作る料理の名指しを外す */
  ["dish-script", "dish", SCRIPT, 'act: { at: "コンロで、", do: "cook" }, dish: "assassins-pasta" }', 'act: { at: "コンロで、", do: "cook" } }'],
  /* 教わった順で並べない（表の順の作れる最初の1品＝パンになる） */
  ["dish-order", "dish", NOW, "(b.got ?? -1) - (a.got ?? -1)", "0"],
  /* コンロの前の選び口が、手順の名指す料理でなく、最後に作った料理を選ぶ・作れない料理を選んで開く・作れる料理を先に並べない */
  ["dish-pick", "dish", PICK, "(named && items.find((x) => x.id === named)) ||", ""],
  ["dish-last", "dish", PICK, "items.find((x) => x.id === last && x.can)", "items.find((x) => x.id === last)"],
  ["dish-sort", "dish", PICK, "  items.sort((a, b) => Number(b.can) - Number(a.can));\n", ""],
  /* 売る手順でも「買う」の札で開く */
  ["store-sell", "store", NOW, 'if (st?.step === "k77:sellShop") return', 'if (st?.step === "k77:sellShop-") return'],
  /* 第4話「レシピを買う」でも、レシピ屋を何も選ばない形で開く */
  ["store-recipe", "store", NOW, 'if (st?.step !== "k77:buyRecipe") return null;', "return null;"],
  /* 売店の画面が「買う」の札で開く形に戻る */
  ["store-unwired", "store", "Store4.tsx", "useState<Tab>(start.tab)", 'useState<Tab>("buy")'],
  /* 食べる手順でも「すべて」の札で開く */
  ["bag-eat", "bag", NOW, 'return { tab: "dish", pick: dishes[0] ?? null };', 'return { tab: "all", pick: null };'],
  /* 料理を手に持つ手順でも、着せ替えを何も選ばない形（「姿」の札）で開く */
  ["bag-wear", "bag", NOW, '  if (st?.step !== "wear:dish") return null;\n  return keys', '  return null;\n  return keys'],
  /* 島の画面が、着せ替えに手順の品を渡さない（メニューから開くと「姿」の札のまま） */
  ["bag-wear-unwired", "bag", "Isle4.tsx", "suggest={wearItem ? null : wearFirst}", "suggest={null}"],
  /* 物語で開いた着せ替えが、開いただけで品を着せて送る（選ばないうちに手順が済み、板がひとりでに閉じた。2026-12-23） */
  ["bag-wear-self", "bag", "Isle4.tsx", "item={wearItem} suggest", "item={wearItem ?? wearFirst} suggest"],
  /* 着せ替えの手順が済んだ瞬間に、板を閉じる（着た姿が見えない） */
  ["close-wear", "close", NOW, ' || a.step.startsWith("wear:")', ""],
  /* 施設のボタンを物語の手順の場所に絞る判断を戻す（料理の回数のあいだレシピ屋に入れない。2026-12-20） */
  ["only-gate", "only", NOW, "/* ======================================================= 1. 島に行き先を持たない手順 */", "export function onlyPlace(): string | null | undefined { return undefined; }"],
  /* 図鑑を開く手順で、メニューのボタンに印を付けない */
  ["only-hud", "only", LEAD4, '  "open:book": { kind: "board", board: "hobby:cook:book", tile: "cook" },\n', ""],
  /* 島に行き先を持つ手順でも、先生の一言を借りる（レシピ屋の前でフレッドの「話す」が残る） */
  ["only-recall", "only", NOW, "  return aimOf(st, here, story.done) !== null;\n}", "  return false;\n}"],
  /* ほかの章の会話を、帯の手順と同じに扱う（パンの章の「フレッドと話す」がレシピ屋の前で残る） */
  ["only-side", "only", NOW, '  if (w.kind !== "talk" || w.st?.step === bandStep(story)?.step) return false;\n', "  return false;\n"],
  /* ほかの章の会話を、帯の行き先から離れていても返す（料理40回のあいだ買ったレシピの物語を始められず、レシピが開かない。2026-12-20） */
  ["only-away", "only", NOW, "  return a !== null && here.near(a.at);\n}", "  return true;\n}"],
  /* 食べる手順で、台所へ印を引く */
  ["only-aim", "only", LEAD4, '    case "board":\n    case "here":\n    case "wait":\n', '    case "board":\n      return { route: "kitchen", at: [0, 0] };\n    case "here":\n    case "wait":\n'],
  /* 手順の料理の材料が足りなくても、足りない材料を返さない（帯・印・台所が売店を指さない） */
  ["dish-short", "dish", NOW, "if (!r || r.can > 0 || cooking.includes(r.id)) return null;", "if (!r || r.can >= 0) return null;"],
  /* 足りない食材のポイントだけに絞らない（印が、ほかの食材のポイントを指す） */
  ["dish-gather", "dish", NOW, "return { food: f, verb: best.verb, points: fit.filter((p) => p.food === f), need: f, any: false };", "return { food: f, verb: best.verb, points: [...points], need: f, any: false };"],
  ["dish-nearest", "dish", NOW, "const best = fit.reduce((a, b) => (d(b) < d(a) || (d(b) === d(a) && rank(b) < rank(a)) ? b : a));", "const best = fit.reduce((a, b) => (rank(b) < rank(a) ? b : a));"],
  ["dish-oneline", "dish", NOW, 'return SAY4[lead.verb as "pick" | "shake" | "dig"]({ name: name(lead.food) });', 'return SAY4[lead.verb as "pick" | "shake" | "dig"]({ name: name(lead.food) }) + (lead.any ? "と、空いた所に新しい実りが出る" : "");'],
  /* 足りない食材のポイントがどれも出ていないとき、待つ形に戻る（待っても明けない並びがある。まとめ役の決定 2026-12-16 の1・4） */
  ["dish-wait", "dish", NOW, "  if (!points.length) return { food: need, verb: null, points: [], need, any: true };\n", "  return { food: need, verb: null, points: [], need, any: true };\n"],
  /* 40回で、島にポイントの無い食材の料理を選び続ける（小麦が出ていないのにパンを選ぶ） */
  ["dish-out", "dish", NOW, "return a + lack + (lack > 0 && !out(f) ? OFF_ISLE : 0);", "return a + lack;"],
  /* 料理を作る手順で、先生の一言・ほかの章の会話を決めるボタンに借りる（決めるボタンは「料理を作る」の1つ） */
  ["only-cook", "only", NOW, "  if (st && COOKING.test(st.step)) return true;\n", ""],
  /* 元気が足りないのに、揺するポイントへ案内する */
  ["dish-shake", "dish", NOW, '  return (gather?.points ?? []).filter((p) => p.kind !== "shake" || gather?.canShake !== false);', "  return [...(gather?.points ?? [])];"],
  /* 材料が足りないとき、選び口の決めるボタンが、採りに行く所を指さない */
  ["dish-lead", "dish", PICK, "const lead = short.length ? gatherLead", "const lead = false ? gatherLead"],
  /* 40回の手順で、採集だけでそろう料理を選ばない（鶏肉のシチューの材料を採集に探しに行かせる） */
  ["dish-free", "dish", NOW, "    if (!onlyGather(r.uses, opt.gatherable)) continue;\n", ""],
  /* 40回で、コンロの数だけ並べる分をそろえない（1皿ごとに遠くの食材を採りに行く） */
  ["dish-batch", "dish", NOW, ".map(([f, n]): [string, number] => [f, n * batch - have(f)])", ".map(([f, n]): [string, number] => [f, n - have(f)])"],
  /* 食べる手順で満タンを見ない（持ち物の「食べる」が押せず止まる） */
  ["bag-full", "bag", NOW, "return boardStepOf(story)?.board === \"bag\" && !!stamina && stamina.v >= stamina.max;", "return false;"],
  /* 満タンでも、物語の層が決めるボタンで持ち物を開く */
  ["bag-full-unwired", "bag", LEAD4, "const board = l.full ? null : boardStepOf(story);", "const board = boardStepOf(story);"],
  /* 次が思い出の場面でも板を閉じない（旅に出た直後の場面が乗り場の板の裏に隠れる） */
  ["close-memory", "close", NOW, '  if (kindOf(b.step) === "memory") return true;\n', ""],
  /* 板の部品の送り口（料理・旅の受け取り）が、板を閉じる判断を通さない */
  ["close-layer", "close", "Layer4.tsx", 'kindOf(st.step) !== "memory") return;', 'kindOf(st.step) === "nothing") return;'],
  ["close-unwired", "close", "Isle4.tsx", "          reply(prev, r);\n          leaveFor(was, r);\n", "          reply(prev, r);\n"],
  /* 採集の行き先が、要る食材を見ない（食材を問わず宿にいちばん近いポイント＝小麦粉の場所へ。はちみつが要るのに） */
  ["need-aim", "need", AIM, 'const fit = all.filter((p) => need.includes(foodOf(p) ?? ""));', "const fit = all.filter(() => false);"],
  /* 料理の手順でも、要る食材の採集へ導かない（料理の手順の行き先は台所のまま。足りない材料があっても） */
  ["need-cook", "need", AIM, "  if (need.length && COOKING.test(st.step)) {", "  if (false) {"],
  /* 足りない材料から、要る食材を出さない */
  ["need-foods", "need", NOW, "  return short?.short.map(([f]) => f) ?? [];", "  return [];"],
  /* 行き方の「採集の場所」が、要る食材を見ない */
  ["need-route", "need", NOW, "  return nearestOf(fit.length ? fit : points, x, y);", "  return nearestOf(points, x, y);"],
  /* いまの1つ・行き方の「採集の場所」が、要る食材を渡さない */
  ["need-layer", "need", LEAD, "const short = view ? shortNow(view, cookOf4(view)) : null;", 'const short = view && view.story?.step?.step !== "k77:n:cook:40" ? shortNow(view, cookOf4(view)) : null;'],
  ["need-isle", "need", GOAL4, "(view ? needFoods(shortNow(view, cookOf4(view))) : [])", "[]"],
  /* 撮れる名所が0でも、展望台を指したまま（帯「展望台から、島の名所を撮る」→ 押すと断られる） */
  ["veil-pool", "veil", NOW, "if (!story || !st || !photo?.ready || photo.pool !== 0) return null;", "if (!story || !st || !photo?.ready || photo.pool !== -1) return null;"],
  /* 布を外して物語の途中なのに、物語の続きでなく（無い）布の所を探して、何も指さない */
  ["veil-story", "veil", NOW, '    if (next) return { kind: "step", st: next };\n', ""],
  /* 第5話で美食家を選んだ人の「選んだ趣味を1回やる」（店で食べる）まで、布の所へ引く */
  ["veil-play", "veil", NOW, ' || st.step === "play:photo"', ""],
  ["veil-chapter", "veil", NOW, '(st.step === "k77:media1" && st.chapter === "c5p")', '(st.step === "k77:media1")'],
  /* 物語の層の帯・印が、案内を通さない（展望台を指したまま） */
  ["veil-layer", "veil", LEAD, "  if (l.veil) return veilAim(l.veil, here, story.done);\n", ""],
  /* 島の画面の「いまやること」が、案内を通さない */
  ["veil-isle", "veil", "Isle4.tsx", "    if (go) routeTo(go.route);\n", '    if (go) routeTo("tower");\n'],
  /* 塔の眺めで布をかぶった名所に触れても、降りるだけで足あとが出ない */
  ["veil-tower", "veil", "world/photo/play.ts", "this.leave({ place: `plot:${id}` });", "this.leave();"],
  /* 降りたあと、足あとは出すが、歩き出さない */
  ["veil-walk", "veil", "world/photo/play.ts", "      if (at) void this.stage.goTo({ x: at[0], y: at[1] });\n", ""],
  /* 撮れる名所が0のわけを、名所の名前で言わない */
  ["veil-why", "veil", "world/photo/play.ts", "veil ? veilWhy4(this.p.veils) :", 'veil ? "まだ、霧の中です。" :'],
  /* 行ける街が2つ以上かを、持っているか（`open`）でなく並んでいる数で見る（影絵の街も数え、乗り場を指したまま） */
  ["trip-open", "trip", NOW, "if (travel.cities.filter((c) => c.open).length >= 2) return null;", "if (travel.cities.length >= 2) return null;"],
  /* 買った行き先の物語の途中でも、レシピ屋を指す（物語の続きのタカシおじさんへ導かない） */
  ["trip-step", "trip", NOW, 'return next ? { kind: "step", st: next } : { kind: "shop" };', 'return { kind: "shop" };'],
  /* 島の画面が求める施設を、帯の手順の行き先（乗り場）のまま引く（レシピ屋の前で住人の「話す」が先に出る） */
  ["trip-asks", "trip", AIM, "const a = to ?? aimOf(st, here, story.done);", "const a = aimOf(st, here, story.done);"],
  /* 物語の層の印が、案内を通さない（乗り場を指したまま） */
  ["trip-layer", "trip", LEAD, "  if (l.trip) return tripAim(l.trip, here, story.done);\n", ""],
  /* 物語の層の帯が、案内を通さない（帯は「2つ目の街へ旅に出る」のまま） */
  ["trip-band", "trip", LEAD, "text: tripBand(l.trip), hint:", 'text: bandOf(story)?.text ?? "", hint:'],
  /* 物語の続きの会話を、帯の手順ではない会話として返す（帯が「タカシおじさんと話す」なのに、そばで決めるボタンが出ない） */
  ["trip-want", "trip", "Layer4.tsx", "const want = wantOff(storyLed, here, want0) ? null : want0;", "const want = wantOff(story, here, want0) ? null : want0;"],
  /* 島の画面の求める施設が、案内を通さない（乗り場を先に出す） */
  ["trip-isle", "trip", "Isle4.tsx", "    const to = leadWay4(led.at);\n", "    const to = null;\n"],
  /* 島の画面の「いまやること」が、案内を通さない（乗り場へ歩く） */
  ["trip-now", "trip", LEAD4, "return to && { route: to.route };", 'return to && { route: at.kind === "place" ? "busstop" : to.route };'],
  /* 迎えた子がまだ家にいないのに、なでる手順のまま（ペットの家へ行っても、なでるボタンが無い。記録 #408） */
  ["pet-lead", "pet", NOW, '  return story.open.find((x) => x.chapter.startsWith("pet:")) ?? null;', "  return null;"],
  /* 連れて歩く手順で、着せ替えが「姿」の札で開く（子を選ぶところが見えない） */
  ["pet-wear", "pet", NOW, '?.step === "wear:pet";', '?.step === "wear:none";'],
  ["pet-wear-tab", "pet", "WearPanel.tsx", ': petFirst ? "pet" : "look"', ': "look"'],
  /* 家に子がいて、もうなでられるのに、2匹目の物語へ引く */
  ["pet-home", "pet", NOW, "|| !pet || pet.pets.length) return null;", "|| !pet) return null;"],
  /* 物語の層の印・帯・決めるボタンと、島の画面が、案内を通さない */
  ["pet-layer", "pet", LEAD, "aimOf(l.pet ?? bandStep(story), here, story.done)", "aimOf(bandStep(story), here, story.done)"],
  ["pet-band", "pet", LEAD, '  if (l.pet) return { text: actOf(l.pet) ?? "", hint: hintOf(l.pet, opt) };\n', ""],
  ["pet-want", "pet", LEAD4, "l.trip.st : l.pet);", "l.trip.st : null);"],
  ["pet-now", "pet", LEAD, "const pet = petLead(story, view ? petHouseOf(view) : null);", "const pet = null;"],
  /* レシピ屋の板が、行き先を選んだ形で開かない（何も選ばず、一番の操作「買う」が出ない） */
  ["trip-shop", "trip", "RecipeShop4.tsx", '    if (trip) return { kind: "trip", id: trip };\n', ""],
];

const LEGS = ["dish", "store", "bag", "only", "close", "need", "veil", "trip", "pet", "wait"];

/* ======================================================= 組み立て */

/** 写しの字（`ctl` が狙うファイルだけ置き換える） */
function variant(src, ctl, f) {
  if (ctl && ctl[2] === f) {
    const n = src.split(ctl[3]).length - 1;
    if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
    return src.replace(ctl[3], ctl[4]);
  }
  return src;
}

/* 読み込みの口: `@/…` と拡張子の無い import を site/ の .ts に向け、`?ctl=名前` の付いた組は、その対照が狙う TS の字を置き換えて読む */
register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
let PATCH = {};
export function initialize(d) { PATCH = d.patch; }
const json = (r, ctx) => (r.url.split("?")[0].endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  const p = ctx.parentURL ?? "";
  const tag = p.includes("?ctl=") ? p.slice(p.indexOf("?ctl=")) : "";
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  if (tag && r.url.startsWith(SITE) && !r.url.includes("?")) r = { ...r, url: r.url + tag };
  return json(r, ctx);
}
export async function load(url, ctx, next) {
  const i = url.indexOf("?ctl=");
  if (i < 0 || !url.endsWith(".ts", i)) return next(url, ctx);
  const file = fileURLToPath(url.slice(0, i));
  let src = readFileSync(file, "utf8");
  for (const [f, a, b] of PATCH[url.slice(i + 5)] ?? []) if (file.endsWith(f)) src = src.replace(a, b);
  return { format: "module-typescript", source: src, shortCircuit: true };
}`),
  { data: { patch: Object.fromEntries(CONTROLS.filter((c) => c[2] in TS_SRC).map((c) => [c[0], [["/components/game/" + c[2], c[3], c[4]]]])) } },
);

const built = new Map();
/** 判断の TS の組を読む（`ctl` が TS を狙うときだけ、その写し） */
async function build(ctl) {
  const tsCtl = ctl && ctl[2] in TS_SRC ? ctl : null;
  if (tsCtl) variant(TS_SRC[tsCtl[2]], tsCtl, tsCtl[2]);
  const key = tsCtl ? tsCtl[0] : "clean";
  if (built.has(key)) return built.get(key);
  const js = (f) => import(pathToFileURL(join(GAME, f)).href + (tsCtl ? `?ctl=${key}` : ""));
  const m = { ...(await js("v4/story/aim.ts")), ...(await js(SCRIPT)), ...(await js(NOW)), ...(await js(LEAD4)), ...(await js(PICK)), ...(await js(GOAL4)), ...(await js("v4/name4.ts")), ...(await js("v4/say4.ts")), D: await js("v4/district.ts") };
  built.set(key, m);
  return m;
}

/* ======================================================= 確かめ */

const step = (chapter, id) => ({ chapter, step: id, until: null });
/** メインの章のいまの手順だけの物語の欄 */
const storyAt = (chapter, id, done = []) => ({ chapter, ready: true, level: null, step: step(chapter, id), open: [step(chapter, id)], done });
const HERE0 = { district: null, points: [] };
/**
 * いまの1つ（帯・印・メニューの印・「いまやること」が読む答え）を、物語の欄とくらしの欄から引く。
 * @param {object} m 判断の TS の組
 * @param {object} story 物語の欄
 * @param {object} more くらしのほかの欄
 * @return {object} `leadOf4` の答え
 */
const ledOf = (m, story, more = {}) =>
  m.leadOf4({ story, resident: { level: 5 }, levels: [], hobbies: [], bag: { items: [] }, stamina: { v: 10, max: 30 }, gather: { have: {}, points: [], canShake: true }, ...more }, { pos: null, district: null, points: more.gather?.points ?? [] }, 0);
const SPOT = { busstop: "busstop", hostel: "inn", kitchen: "kitchen", store: "store", market: "market", recipe: "recipe", edit: "seedShed", petshop: "petshop" };
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");

/**
 * 足ごとの落ちた理由。
 * @param {object} m 判断の TS の組
 * @param {Record<string, string>} text 画面の部品の字
 * @return {Record<string, string[]>} 足 → 理由
 */
function check(m, text) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, why) => {
    if (!cond) bad[leg].push(why);
  };
  const c3cook = storyAt("c3", "k77:cook", ["c1", "c2"]);

  /* 1. dish */
  {
    const c3 = m.CHAPTER_STEPS?.c3 ?? [];
    const reward = c3.find((x) => x.startsWith("reward:recipe:"))?.slice("reward:recipe:".length);
    ok("dish", m.stepDish(c3cook) === reward, `第3話の「コンロで料理を作る」が名指す料理（${m.stepDish(c3cook)}）が、第3話で教わるレシピ（${reward}）と違う`);
    /* 新規: パン（最初のレシピ）とパスタ（教わったばかり） */
    const fresh = [
      { id: "raisin-walnut-bread", can: 3, got: 0 },
      { id: "assassins-pasta", can: 1, got: 1 },
    ];
    ok("dish", m.firstDish(c3cook, fresh) === "assassins-pasta", `第3話の料理の手順で、最初の選びが ${m.firstDish(c3cook, fresh)}（暗殺者のパスタのはず）`);
    /* 移行者: パスタを先に持ち、ほったらかしパンを後から持っていた。手順はパスタを名指す */
    const moved = [
      { id: "assassins-pasta", can: 2, got: 0 },
      { id: "hottarakashi-bread", can: 4, got: 1 },
    ];
    ok("dish", m.firstDish(c3cook, moved) === "assassins-pasta", `移行者の第3話で、最初の選びが ${m.firstDish(c3cook, moved)}（手順の料理＝暗殺者のパスタのはず）`);
    /* 名指しの無い手順: 作れる料理のうち最後に教わったもの（表の順ではパンが先） */
    const free = storyAt("c4", "k77:n:cook:40", ["c1", "c2", "c3"]);
    const three = [
      { id: "raisin-walnut-bread", can: 5, got: 0 },
      { id: "chicken-cream-stew", can: 0, got: 2 },
      { id: "assassins-pasta", can: 2, got: 1 },
    ];
    ok("dish", m.firstDish(free, three) === "assassins-pasta", `名指しの無い手順で、最初の選びが ${m.firstDish(free, three)}（作れる中で最後に教わった暗殺者のパスタのはず）`);
    ok("dish", m.firstDish(null, three.map((r) => ({ ...r, can: 0 }))) === "chicken-cream-stew", "作れる料理が無いとき、最後に教わった料理を選んでいない");
    ok("dish", m.newestFirst(three)[0].id === "chicken-cream-stew", "台所の並びが、教わった新しい順になっていない");
    /* コンロの前の選び口（`world/cook/pick.ts`）: はじめに選んでおく料理・並び・足りない材料と、採りに行く所 */
    {
      const uses = { "assassins-pasta": { tomato: 2 }, "chicken-cream-stew": { milk: 1 }, "raisin-walnut-bread": { flour: 1 } };
      const view = (story, bag = {}) => ({ story, bag: { items: Object.entries(bag).map(([f, n]) => ({ key: `m:${f}`, n })) }, gather: { have: {}, points: [{ kind: "pick", spot: 0, food: "tomato", verb: "pick" }] } });
      const kit = (rows) => ({ stoves: 1, shelf: [], row: [], recipes: rows.map((x) => ({ ...x, uses: uses[x.id] })) });
      const any = () => true;
      const a = m.dishes4(view(c3cook), kit(fresh), "raisin-walnut-bread", any, 0);
      ok("dish", a.first === "assassins-pasta", `第3話の選び口が、はじめに選ぶのが ${a.first}（暗殺者のパスタのはず）`);
      const b = m.dishes4(view(free), kit(three), "raisin-walnut-bread", any, 0);
      ok("dish", b.first === "raisin-walnut-bread", `最後に作った料理を選んで開かない（${b.first}）`);
      ok("dish", b.items.map((x) => x.id).join() === "assassins-pasta,raisin-walnut-bread,chicken-cream-stew" && !b.items[2].can, `作れる料理が先・新しい順に並んでいない（${b.items.map((x) => x.id).join("・")}）`);
      const d = m.dishes4(view(free), kit(three), "chicken-cream-stew", any, 0);
      ok("dish", d.first === "assassins-pasta", `最後に作った料理の材料が無いのに、それを選んで開く（${d.first}）`);
      const e = m.dishes4(view(free, { tomato: 1 }), kit([{ id: "assassins-pasta", can: 0, got: 1 }]), null, any, 0).items[0];
      ok("dish", JSON.stringify(e.need) === JSON.stringify([{ food: "tomato", n: 2, have: 1 }]) && e.lead?.food === "tomato" && e.lead.verb === "拾う" && e.lead.spot === 0, `足りない材料か、採りに行く所が違う（${JSON.stringify(e)}）`);
      ok("dish", !m.dishes4(view(free), kit(three), null, (id) => id !== "assassins-pasta", 0).items.some((x) => x.id === "assassins-pasta"), "絵の引けない料理を並べる");
    }
    /* 手順の料理の材料が足りない: 足りない分を返し、帯・印・台所は足りない食材の採集の場所を指す（物語の手順で売店の品を買わせない） */
    const pasta = [{ id: "raisin-walnut-bread", can: 3, got: 0, uses: { flour: 2, honey: 1 } }, { id: "assassins-pasta", can: 0, got: 1, uses: { flour: 1, tomato: 2, spice: 1, olive: 1 } }];
    const bagN = { flour: 6, honey: 3, tomato: 1 };
    const sh = m.dishShort(c3cook, pasta, (f) => bagN[f] ?? 0);
    ok("dish", sh?.dish === "assassins-pasta" && JSON.stringify(sh.short) === JSON.stringify([["tomato", 1], ["spice", 1], ["olive", 1]]), `第3話のパスタの足りない材料が ${JSON.stringify(sh)}`);
    ok("dish", m.dishShort(c3cook, pasta.map((r) => ({ ...r, can: 1 })), (f) => bagN[f] ?? 0) === null, "1皿作れるのに、足りない材料を返す");
    ok("dish", m.dishShort(c3cook, pasta, (f) => bagN[f] ?? 0, ["assassins-pasta"]) === null, "手順の料理をもうコンロで作っているのに、足りない材料を返す（にこみ中に「売店へ行く」）");
    ok("dish", m.dishShort(storyAt("c3", "k77:eat", ["c1", "c2"]), pasta, (f) => bagN[f] ?? 0) === null, "料理を名指さない手順で、足りない材料を返す");
    const pts = [
      { kind: "pick", spot: 3, food: "paprika", verb: "pick" },
      { kind: "pick", spot: 8, food: "spice", verb: "pick" },
      { kind: "pick", spot: 0, food: "tomato", verb: "pick" },
      { kind: "shake", spot: 0, food: "olive", verb: "shake" },
    ];
    const ld = m.gatherLead(sh, pts);
    ok("dish", ld?.food === "tomato" && ld.verb === "pick" && ld.points.length === 1 && ld.points[0].spot === 0, `足りない材料の採集の行き先が ${JSON.stringify(ld)}（トマトのポイント1つのはず）`);
    const ld2 = m.gatherLead(sh, pts.filter((p) => p.food !== "tomato"));
    ok("dish", ld2?.food === "spice" && ld2.points.length === 1, `トマトが出ていないとき、次の足りない食材（スパイス）を指さない（${JSON.stringify(ld2)}）`);
    /* 足りない食材のポイントがどれも出ていない: 出ているポイントのうちいちばん近いものを指す（待たせない。まとめ役の決定 2026-12-16 の1・4） */
    const ld3 = m.gatherLead(sh, [pts[0]]);
    ok("dish", ld3?.food === "paprika" && ld3.need === "tomato" && ld3.any && ld3.verb === "pick" && ld3.points.length === 1, `足りない食材のポイントが1つも出ていないとき、出ているポイントを指さない（${JSON.stringify(ld3)}）`);
    const far = [{ kind: "pick", spot: 3, food: "paprika", verb: "pick" }, { kind: "pick", spot: 5, food: "potato", verb: "pick" }];
    const ld4 = m.gatherLead(sh, far, (p) => (p.spot === 5 ? 1 : 9));
    ok("dish", ld4?.food === "potato" && ld4.points[0].spot === 5, `足りない食材のポイントが無いとき、いちばん近いポイントを指さない（${JSON.stringify(ld4)}）`);
    const ld5 = m.gatherLead(sh, []);
    ok("dish", ld5?.verb === null && ld5.points.length === 0, `ポイントが1つも無いとき、${JSON.stringify(ld5)}`);
    const nm = (f) => f;
    const all = ld && ld3 && ld5;
    const bands = all ? [m.leadBand(ld3, nm), m.leadLine(ld3, nm), "", "", m.leadBand(ld, nm), m.leadLine(ld, nm)] : [];
    ok("dish", all && bands.every((b) => !/待/.test(b)), `採れるポイントがあるのに、採集の案内に「待つ」が残る（${bands.join(" / ")}）`);
    /* 採れるポイントが1つも無い（全部が戻りを待っている）ときだけ待つ形（K-09 のあとに必ず戻る。待てば明ける） */
    ok("dish", ld5 && m.leadBand(ld5, nm) === m.LEAD_WAIT && /待/.test(m.leadLine(ld5, nm)), `採れるポイントが1つも無いときの帯が ${ld5 ? m.leadBand(ld5, nm) : ""}`);
    /* 元気が足りないあいだは、揺する・掘るのポイントを数えない（揺せない木へ案内しない） */
    const g = { points: [{ kind: "pick", food: "tomato" }, { kind: "shake", food: "olive" }] };
    ok("dish", m.reachable({ ...g, canShake: false }).length === 1 && m.reachable({ ...g, canShake: true }).length === 2 && m.reachable(null).length === 0, "元気が足りないのに、揺するポイントを採れるとみる");
    /* 帯はスマホ縦で1行（「（食材）を（動き）」だけ。#384 の12）。台所の板の1行は長くてよい */
    ok("dish", all && bands[0] === "paprikaを拾う" && bands[1].startsWith("tomatoが足りないよ。paprikaを拾うと"), `足りない食材と別のポイントを指す帯が1行にならない（${bands[0]}）`);
    /* 足りない食材のどれかが採れるポイントのうち、いちばん近いもの（足りない食材の並びの順ではない。#384 の12） */
    const ld6 = m.gatherLead(sh, pts, (p) => (p.food === "spice" ? 1 : 9));
    ok("dish", ld6?.food === "spice" && !ld6.any && ld6.points.length === 1, `足りない食材のうちいちばん近いポイントを指さない（${JSON.stringify(ld6)}。スパイスのはず）`);
    ok("dish", all && bands[4] === "tomatoを拾う", `足りない食材のポイントを指す帯が ${bands[4]}`);
    ok("dish", m.gatherLead(null, pts) === null, "材料が足りているのに、採集を指す");
    /* 名指しの無い料理の手順（第4話の40回）: コンロの数だけ並べられる料理が無ければ、採集だけでそろう料理のうち足りない材料のいちばん少ないもの */
    const c4n = storyAt("c4", "k77:n:cook:40", ["c1", "c2", "c3"]);
    const gat = (f) => ["flour", "tomato", "paprika", "spice", "honey", "olive", "potato", "carrot", "onion", "garlic"].includes(f);
    const none = [
      { id: "raisin-walnut-bread", can: 0, got: 0, uses: { flour: 2, honey: 1 } },
      { id: "assassins-pasta", can: 0, got: 1, uses: { flour: 1, tomato: 2, spice: 1, olive: 1 } },
      { id: "chicken-cream-stew", can: 0, got: 2, uses: { chicken: 1, milk: 1 } },
    ];
    const s40 = m.dishShort(c4n, none, () => 0, [], { gatherable: gat });
    ok("dish", s40?.dish === "raisin-walnut-bread", `40回の手順で作れる料理が無いとき、足りない材料の料理が ${s40?.dish}（採集だけでそろい、足りない材料のいちばん少ないパンのはず）`);
    ok("dish", m.firstDish(c4n, none, { gatherable: gat }) === "raisin-walnut-bread", `40回の手順で作れる料理が無いとき、台所の最初の選びが ${m.firstDish(c4n, none, { gatherable: gat })}（足りない材料の案内と同じ1品のはず）`);
    ok("dish", m.dishShort(c4n, none.map((r, i) => ({ ...r, can: i === 0 ? 1 : 0 })), () => 0, [], { gatherable: gat }) === null, "40回の手順で作れる料理があるのに、採集を指す");
    ok("dish", m.dishShort(c4n, none, () => 0, ["raisin-walnut-bread"], { gatherable: gat }) === null, "40回の手順でコンロに料理が載っているのに、採集を指す");
    ok("dish", m.dishShort(storyAt("c3", "open:book", ["c1", "c2"]), none, () => 0, [], { gatherable: gat }) === null, "料理の手順でないのに、採集を指す");
    /* コンロ3台: パン1皿分しか無ければ、3皿分の足りない材料を採りに行く。足りない食材がどれも出ていなければ、いまある1皿を作りに行く */
    const one = none.map((r, i) => ({ ...r, can: i === 0 ? 1 : 0 }));
    const bag1 = { flour: 2, honey: 1 };
    const b3 = m.dishShort(c4n, one, (f) => bag1[f] ?? 0, [], { gatherable: gat, batch: 3 });
    ok("dish", b3?.dish === "raisin-walnut-bread" && JSON.stringify(b3.short) === JSON.stringify([["flour", 4], ["honey", 2]]), `コンロ3台で1皿分しか無いとき、足りない材料が ${JSON.stringify(b3)}（パン3皿分の小麦粉4・はちみつ2のはず）`);
    ok("dish", m.dishShort(c4n, one, (f) => bag1[f] ?? 0, [], { gatherable: gat, batch: 3, out: () => false }) === null, "足りない食材がどれも出ていないのに、いまある1皿を作りに行かせない");
    /* 島に小麦粉のポイントが無いあいだは、出ている食材でそろう料理を選ぶ（パンを選び続けて止まっていた。通しのプレイ 2026-12-16） */
    const salad = [...none, { id: "tomato-olive", can: 0, got: 3, uses: { tomato: 2, olive: 2 } }];
    ok("dish", m.dishShort(c4n, salad, () => 0, [], { gatherable: gat })?.dish === "raisin-walnut-bread", "ポイントの手がかりが無いとき、足りない材料のいちばん少ないパンを選ばない");
    const noFlour = m.dishShort(c4n, salad, () => 0, [], { gatherable: gat, out: (f) => f !== "flour" });
    ok("dish", noFlour?.dish === "tomato-olive", `小麦粉のポイントが島に無いのに、40回の料理が ${noFlour?.dish}（出ている食材でそろう料理のはず）`);
    /* 売店は、物語の手順で買う形に開かない（売る手順でなければ「買う」の札で何も選ばない） */
    const st = m.storeStart(c3cook, []);
    ok("dish", st.tab === "buy" && st.pick === null && m.SHORT_PICK === undefined, `材料が足りないとき、売店が ${JSON.stringify(st)} で開く（まとめ買いの形にしないはず）`);
    /* 帯・印・「いまやること」の答え: 足りない材料の採集の場所（いま採れるもののうち、立っている所にいちばん近いもの） */
    const gp = ["pick", "shake"].flatMap((kind) => m.D.GATHER4[kind].map((_, spot) => ({ kind, spot, food: m.D.GATHER_FOODS4[kind][spot], verb: kind })));
    const dl = ledOf(m, c3cook, { bag: { items: ["flour", "spice", "olive"].map((k) => ({ key: `m:${k}`, n: 9 })) }, gather: { have: { flour: 9, spice: 9, olive: 9, tomato: 0 }, points: gp, canShake: true }, cook: { stoves: 1, row: [{ play: null }], recipes: [{ ...pasta[1], can: 0 }] } });
    const lay = stripComments(text["Layer4.tsx"]) + stripComments(readFileSync(join(GAME, LEAD), "utf8"));
    ok("dish", dl.at.kind === "gather" && m.D.GATHER_FOODS4[dl.at.gather][dl.at.spot] === "tomato" && /拾う/.test(dl.title) && dl.one === true, `トマトが足りない第3話のパスタで、帯・印が ${JSON.stringify(dl.at)}「${dl.title}」`);
    ok(
      "dish",
      !stripComments(text["Store4.tsx"]).includes("dishShort") &&
        lay.includes("gatherLead(short, reach, pos ?") &&
        lay.includes("const reach = reachable(view?.gather);") &&
        lay.includes("leadBand(l.lead,") &&
        !/また実る/.test(lay),
      "帯が足りない材料の採集の場所を指さない、か売店が足りない材料の形を出す",
    );
  }

  /* 2. store */
  {
    const rows = [
      { kind: "food", key: "m:tomato" },
      { kind: "dish", key: "d:assassins-pasta:2" },
      { kind: "media", key: "v:1" },
    ];
    const a = m.storeStart(storyAt("c4", "k77:sellShop", ["c1", "c2", "c3"]), rows);
    ok("store", a.tab === "sell" && a.pick === "d:assassins-pasta:2", `「売店で、あまったものを売る」で ${JSON.stringify(a)}（売るの札・料理を選んだ形のはず）`);
    const b = m.storeStart(storyAt("c6", "k77:sellMedia", ["c1", "c2", "c3", "c4", "c5g"]), rows);
    ok("store", b.tab === "sell" && b.pick === "v:1", `素材を売る手順で ${JSON.stringify(b)}（売るの札・素材を選んだ形のはず）`);
    const c = m.storeStart(storyAt("c4", "k77:buyRecipe", ["c1", "c2", "c3"]), rows);
    ok("store", c.tab === "buy" && c.pick === null, `ほかの手順で ${JSON.stringify(c)}（買うの札・選びなしのはず）`);
    ok("store", m.storeStart(null, rows).tab === "buy", "物語の欄が無い人で、買うの札で開かない");
    const shelf = [{ id: "a", price: 900 }, { id: "b", price: 200 }];
    ok("store", m.recipeStart(storyAt("c4", "k77:buyRecipe", ["c1", "c2", "c3"]), shelf, 400) === "b", "「レシピを買う」で、買えるレシピを選んだ形で開かない");
    ok("store", m.recipeStart(storyAt("c4", "talk:fred.c4", ["c1", "c2", "c3"]), shelf, 400) === null, "ほかの手順で、レシピ屋が選んだ形で開く");
    ok("store", stripComments(text["RecipeShop4.tsx"]).includes("const id = recipeStart(view.story ?? null, recipes, view.coins);") && stripComments(text["RecipeShop4.tsx"]).includes('return id ? { kind: "recipe", id } : null;'), "レシピ屋の画面が、最初の選びに recipeStart を使っていない");
    const s = stripComments(text["Store4.tsx"]);
    ok("store", s.includes("storeStart(") && s.includes("useState<Tab>(start.tab)") && s.includes("useState<string | null>(start.pick)"), "売店の画面が、最初の札と選びに storeStart を使っていない");
  }

  /* 3. bag */
  {
    const a = m.bagStart(storyAt("c3", "k77:eat", ["c1", "c2"]), ["d:assassins-pasta:1", "d:raisin-walnut-bread:1"]);
    ok("bag", a.tab === "dish" && a.pick === "d:assassins-pasta:1", `食べる手順で ${JSON.stringify(a)}（料理の札・いちばん上の料理のはず）`);
    const b = m.bagStart(storyAt("c3", "open:book", ["c1", "c2"]), ["d:assassins-pasta:1"]);
    ok("bag", b.tab === "all" && b.pick === null, `ほかの手順で ${JSON.stringify(b)}（すべての札・選びなしのはず）`);
    const g = stripComments(text["Bag4.tsx"]);
    ok("bag", g.includes("bagStart(") && g.includes('useState<Tab>(start.tab === "all" && tab0 ? "dish" : start.tab)') && g.includes('useState<string | null>(start.pick ?? (tab0 === "eat" ?'), "持ち物の画面が、最初の札と選びに bagStart を使っていない（スタミナから開いた札より物語の札が先）");
    /* 食べる手順で元気が満タン: 食べる操作は断る（V-D03-6）まま、持ち物に印を付けず、帯と印は揺する・掘るへ（手順で詰まらない） */
    const eat = storyAt("c3", "k77:eat", ["c1", "c2"]);
    ok("bag", m.eatFull(eat, { v: 30, max: 30 }) && !m.eatFull(eat, { v: 21, max: 30 }) && !m.eatFull(storyAt("c3", "k77:cook", ["c1", "c2"]), { v: 30, max: 30 }), "食べる手順の満タンを見分けない");
    const fullLed = ledOf(m, eat, { stamina: { v: 30, max: 30 } });
    const eatLed = ledOf(m, eat);
    ok("bag", m.tileOf4(fullLed.at) === null && fullLed.act === null && fullLed.title === "おなかがすくまで、島を歩く" && m.tileOf4(eatLed.at) === "bag" && eatLed.at.board === "bag" && !!eatLed.act, `満タンでも持ち物に印を付ける・決めるボタンで開く（${JSON.stringify([fullLed, eatLed])}）`);
    const lay = stripComments(text["Layer4.tsx"]);
    ok(
      "bag",
      g.includes("eatFull(view.story ?? null, st)") && lay.includes("may.story && led.act && led.at.kind === \"board\" && led.step) {") && stripComments(text["Isle4.tsx"]).includes("tileOf4(led.at)"),
      "満タンのあいだも、決めるボタンが持ち物を開く・持ち物に印が付く・持ち物の板に一言が無い",
    );
    const keys = ["o:diner-1:1", "d:assassins-pasta", "d:raisin-walnut-bread"];
    const w = m.wearStart(storyAt("c3", "wear:dish", ["c1", "c2"]), keys);
    ok("bag", w === "d:assassins-pasta", `料理を手に持つ手順で ${w}（いちばん新しい料理 d:assassins-pasta のはず）`);
    ok("bag", m.wearStart(storyAt("c3", "wear:dish", ["c1", "c2"]), ["o:diner-1:1"]) === "o:diner-1:1", "料理が無いとき、外食の料理を選ばない");
    ok("bag", m.wearStart(storyAt("c3", "open:book", ["c1", "c2"]), keys) === null, "ほかの手順で、着せ替えの品を選ぶ");
    const isle = stripComments(text["Isle4.tsx"]);
    ok("bag", isle.includes("wearStart(story, holdsOf(view)") && isle.includes("item={wearItem} suggest={wearItem ? null : wearFirst}"), "島の画面が、着せ替えの見本に wearStart を使っていない（か、選ぶ前に着せる）");
    const wp = stripComments(text["WearPanel.tsx"]);
    ok("bag", !/change\([^;]*suggest/.test(wp) && wp.includes("item: trying }, true)}") && (wp.match(/suggest/g) ?? []).length > 3, "着せ替えの板が、見本の品を本人が押す前に着せる");
  }

  /* 4. only */
  {
    /* 島の施設のボタンは、物語の手順で絞らない（VU-43 の注。前の onlyPlace・spotFits は施設を手順の場所1つに絞り、料理の回数の手順の
       あいだレシピ屋に入れなかった。オーナー 2026-12-20）。全手順で遊び場が出ることは story_layer_selftest.mjs の 12. isle が見る */
    ok("only", !("onlyPlace" in m) && !("spotFits" in m), "施設のボタンを物語の手順の場所に絞る判断（onlyPlace・spotFits）が戻っている");
    /* 物語の先生の一言を借りない手順: 板でする手順・島に行き先を持つ手順（レシピを買う）。歩き回る手順・会話は借りる */
    const recall = { "k77:eat": true, "k77:buyRecipe": true, "k77:sellShop": true, "k77:n:cook:40": true, "talk:fred.c4": false };
    for (const [id, exp] of Object.entries(recall)) {
      const ch = id === "k77:eat" ? "c3" : "c4";
      const got = m.recallOff(storyAt(ch, id, ch === "c3" ? ["c1", "c2"] : ["c1", "c2", "c3"]), HERE0);
      ok("only", got === exp, `「${id}」で先生の一言を借りない判断が ${got}（${exp} のはず）`);
    }
    /* ほかの章の会話（第3話のあとに始まるパンの章の「フレッドと話す」）は、レシピを買うあいだ借りない。帯の会話は借りる */
    const buy = storyAt("c4", "k77:buyRecipe", ["c1", "c2", "c3"]);
    const bread = { ...buy, open: [...buy.open, step("recipe:hottarakashi-bread", "talk:fred.bread")] };
    /* 帯の行き先に着いている（レシピ屋の前・台所の前）／離れている いまのようす */
    const atAim = (st) => {
      const a = m.aimOf(bandStepOf(st), HERE0, st.done);
      return { ...HERE0, focus: null, pos: a?.at ?? null, near: (p) => !!a && p[0] === a.at[0] && p[1] === a.at[1] };
    };
    const away = { ...HERE0, focus: null, pos: [0, 0], near: () => false };
    const bandStepOf = (st) => m.bandStep(st);
    const fredBread = { kind: "talk", st: step("recipe:hottarakashi-bread", "talk:fred.bread") };
    ok("only", m.wantOff(bread, atAim(bread), fredBread), "レシピを買う手順で、レシピ屋の前にいるのに、パンの章の「フレッドと話す」が決めるボタンを取る");
    const fred = storyAt("c4", "talk:fred.c4", ["c1", "c2", "c3"]);
    ok("only", !m.wantOff(fred, atAim(fred), { kind: "talk", st: fred.step }), "帯の会話（フレッドと話す）を返している");
    const cook40 = { ...storyAt("c4", "k77:n:cook:40", ["c1", "c2", "c3"]) };
    const cook40b = { ...cook40, open: [...cook40.open, step("recipe:hottarakashi-bread", "talk:fred.bread")] };
    /* 料理を作る手順（40回）のあいだ、台所の前ではパンの章の会話を借りない（決めるボタンは「料理を作る」の1つ。まとめ役の決定 2026-12-16 の3） */
    ok("only", m.wantOff(cook40b, atAim(cook40b), fredBread), "料理40回の手順で、台所の前にいるのに、パンの章の会話が決めるボタンを取る");
    /* 台所から離れていれば、買ったレシピの物語の会話を借りる（チュートリアルのあいだもレシピの物語を始められる。オーナー 2026-12-20） */
    ok("only", !m.wantOff(cook40b, away, fredBread), "料理40回の手順のあいだ、台所から離れていても、買ったレシピの物語の「フレッドと話す」を返す（レシピが開かない）");
    ok("only", /const want = wantOff\((story|storyLed), here, want0\) \? null : want0;/.test(stripComments(text["Layer4.tsx"])), "物語の層が、借りるかに wantOff を使っていない");
    const eat = m.boardStepOf(storyAt("c3", "k77:eat", ["c1", "c2"]));
    ok("only", eat?.board === "bag" && !!eat.act, "食べる手順に、持ち物を開く決めるボタンが無い");
    /*
     * 島に行き先を持たない手順の印（VS-3-1。右上はメニューだけ。#384）: 食べる・図鑑・身に付ける → メニューのボタン、
     * メニューの中は 食べる → 持ち物・図鑑 → クッキング・身に付ける → 着せ替え。旅の受け取り・話す → 島の上（null）
     */
    const hud = { "k77:eat": ["menu", "bag"], "open:book": ["menu", "cook"], "wear:dish": ["menu", "wear"], "k77:receiveTrip": [null, null], "talk:chef.c3end": [null, null] };
    for (const [id, [exp, inMenu]] of Object.entries(hud)) {
      const tile = m.tileOf4(ledOf(m, storyAt("c3", id, ["c1", "c2"])).at);
      const got = tile ? "menu" : null;
      ok("only", got === exp && tile === inMenu, `第3話「${id}」の印が ${String(got)}・メニューの中 ${String(tile)}（${String(exp)}・${String(inMenu)} のはず）`);
    }
    ok("only", m.tileOf4(ledOf(m, storyAt("c4", "open:daily", ["c1", "c2", "c3"])).at) === "daily", "デイリー依頼を開く手順で、メニューのデイリー依頼に印が無い");
    const isle = stripComments(text["Isle4.tsx"]);
    ok("only", isle.includes("tileOf4(led.at)") && isle.includes('aim={markTile4 ? "menu" : null}') && isle.includes("aim={markTile4}"), "島の画面が、HUD とメニューの印に「いまの1つ」を使っていない");
    ok("only", !/\b(onlyPlace|spotFits|spotOk)\b/.test(isle), "島の画面の決めるボタンか、物語の層に渡す遊び場が、物語の手順で施設を絞っている");
    const layer = stripComments(text["Layer4.tsx"]);
    ok("only", m.leadWay4(ledOf(m, storyAt("c3", "k77:eat", ["c1", "c2"])).at) === null && layer.includes("const b = led.at.board;") && layer.includes("hostRef.current.open(b)"), "物語の層が、食べる手順で台所へ印を引くか、持ち物を開く決めるボタンを借りない");
  }

  /* 5. close */
  {
    const c2 = (id) => storyAt("c2", id, ["c1"]);
    const c3 = (id) => storyAt("c3", id, ["c1", "c2"]);
    ok("close", m.closeAfter(c2("k77:dispatch"), c2("memory:c2")) === true, "旅に出して次が思い出の場面なのに、乗り場の板を閉じない");
    ok("close", m.closeAfter(c3("k77:eat"), c3("open:book")) === true, "食べ終えたのに、持ち物の板を閉じない");
    for (const [ch, st, nx] of [["c3", "wear:dish", "memory:c3"], ["c7", "wear:pet", "talk:bird.c7end"]]) ok("close", m.closeAfter(storyAt(ch, st, []), storyAt(ch, nx, [])) === false, `着せ替えの手順（${st}）が済んだ瞬間に、板を閉じる（着た姿が見えず、選び直せない）`);
    ok("close", m.closeAfter(c3("k77:cook"), c3("talk:nextlevel.c3")) === false, "料理を作り終えたときに、台所の板を閉じる（遊んでいる板をふさぐ）");
    ok("close", m.closeAfter(c2("k77:dispatch"), c2("k77:dispatch")) === false, "手順が替わらないのに板を閉じる");
    const isle = stripComments(text["Isle4.tsx"]);
    ok("close", (isle.match(/leaveFor\(was, r\);/g) ?? []).length === 2 && isle.includes("closeAfter(prev?.story ?? null, r.me?.story ?? null)"), "島の画面の2つの送り口（施設の板・板の部品の口）が、板を閉じる判断を通さない");
    const layer = stripComments(text["Layer4.tsx"]);
    /* 字の並びで見る（TS を正規表現で読まない。`tools/sprites/tsread_selftest.mjs`） */
    const memGuard = layer.indexOf('kindOf(st.step) !== "memory") return;');
    ok("close", memGuard >= 0 && layer.indexOf('kind: "memory", st', memGuard) > memGuard, "物語の層が、板の操作のあとの思い出の場面をその場で開かない");
  }

  /* 6. need */
  {
    const D = m.D;
    const foodAt = (a) => {
      for (const kind of ["pick", "shake"]) {
        const i = (D.GATHER4[kind] ?? []).findIndex((p) => a && p[0] === a.at[0] && p[1] === a.at[1]);
        if (i >= 0) return D.GATHER_FOODS4[kind][i];
      }
      return null;
    };
    const pts = (keep = () => true) =>
      ["pick", "shake"].flatMap((kind) => D.GATHER4[kind].map((_, spot) => ({ kind, spot, food: D.GATHER_FOODS4[kind][spot], verb: kind === "pick" ? "pick" : "shake" }))).filter(keep);
    const have = { flour: 0, honey: 0, tomato: 0, spice: 0, paprika: 0, olive: 0, potato: 0, carrot: 0, onion: 0, garlic: 0 };
    const c4 = storyAt("c4", "k77:n:cook:40", ["c1", "c2", "c3"]);
    /* パン（小麦粉 2・はちみつ 1）だけを持ち、コンロは1台 */
    const cook = { recipes: [{ id: "bread", can: 0, got: 0, uses: { flour: 2, honey: 1 } }], row: [], stoves: 1 };
    const viewOf = (bag, points) => ({ story: c4, bag: { items: Object.entries(bag).map(([f, n]) => ({ key: `m:${f}`, n })) }, gather: { have, points, canShake: true } });
    const aimFor = (bag, points) => {
      const v = viewOf(bag, points);
      const need = m.needFoods(m.shortNow(v, cook));
      return { need, a: m.aimOf(m.bandStep(c4), { district: null, points, need }, c4.done) };
    };
    /* 宿にいちばん近い採集の場所は小麦粉（広場の粉ひき小屋）。はちみつが要るなら、それより遠い巣箱へ */
    const honey = aimFor({ flour: 2 }, pts());
    ok("need", honey.need.join() === "honey", `小麦粉 2 を持ってパンを作る手順で、要る食材が はちみつ でない（${honey.need.join() || "なし"}）`);
    ok("need", foodAt(honey.a) === "honey", `はちみつが要る料理の手順で、${foodAt(honey.a) ?? "行き先の無い"}の場所へ導く`);
    /* 台所のそばの小麦粉の場所（広場の粉ひき小屋）が出ていなくても、はちみつの巣箱でなく、出ている小麦粉の場所へ */
    const near = D.placeOf("hostel").at;
    const farFlour = pts((p) => !(p.food === "flour" && Math.hypot(D.GATHER4[p.kind][p.spot][0] - near[0], D.GATHER4[p.kind][p.spot][1] - near[1]) < 400));
    const flour = aimFor({ honey: 1 }, farFlour);
    ok("need", flour.need.join() === "flour", `はちみつ 1 を持ってパンを作る手順で、要る食材が 小麦粉 でない（${flour.need.join() || "なし"}）`);
    ok("need", foodAt(flour.a) === "flour", `小麦粉が要る料理の手順で、${foodAt(flour.a) ?? "行き先の無い"}の場所へ導く（宿にもっと近いはちみつの巣箱がある）`);
    /* 第1話の「拾う」は、第3話のパスタに使うトマトのうち宿にいちばん近いもの（決定の記録 0115）。トマトが出ていなければ、食材を問わない */
    const c1pick = storyAt("c1", "k77:pick");
    const all = pts();
    const any = m.aimOf(m.bandStep(c1pick), { district: null, points: all, need: m.needFoods(m.shortNow({ story: c1pick, gather: { have, points: all } }, cook)) }, []);
    const nearestPick = (points) => points
      .filter((p) => p.kind === "pick")
      .reduce((a, b) => (m.pointDist(b, ...near) < m.pointDist(a, ...near) ? b : a));
    const atSpot = (a, p) => !!a && a.at[0] === D.GATHER4.pick[p.spot][0] && a.at[1] === D.GATHER4.pick[p.spot][1];
    ok("need", atSpot(any, nearestPick(all.filter((p) => p.food === "tomato"))), "第1話の「拾う」で、パスタに使うトマトの場所へ導かない");
    const noTomato = pts((p) => p.food !== "tomato");
    ok("need", atSpot(m.aimOf(m.bandStep(c1pick), { district: null, points: noTomato, need: [] }, []), nearestPick(noTomato)), "トマトが出ていない第1話の「拾う」で、宿にいちばん近い拾うポイントへ導かない");
    /* 行き方の「採集の場所」も、要る食材のポイントのうち近いもの */
    const at = m.nearestGatherAt(pts(), near[0], near[1], ["honey"]);
    ok("need", foodAt(at ? { at } : null) === "honey", "行き方の「採集の場所」が、要る食材（はちみつ）でなく近いほかの食材の場所を指す");
    /* 画面: 物語の層と、島の画面の「いまやること」・行き方の「採集の場所」が、要る食材を渡す */
    const layer = stripComments(text["Layer4.tsx"]);
    const hv = { ...viewOf({ flour: 2 }, pts()), cook };
    const hl = ledOf(m, c4, hv);
    ok("need", hl.at.kind === "gather" && foodAt(hl.at) === "honey" && layer.includes("led.step ? leadWay4(led.at) : null"), `いまの1つ（帯・印）が、要る食材（はちみつ）の場所を指さない（${JSON.stringify(hl.at)}）`);
    const isle = stripComments(text["Isle4.tsx"]);
    ok("need", isle.includes("const { at } = ledRef.current.todo;") && isle.includes("const go = goOf4(at);") && JSON.stringify(hl.todo.at) === JSON.stringify(hl.at) && hl.todo.key === "m:honey", "島の画面の「いまやること」が、いまの1つの所へ行かない");
    const gg = m.goalWay4({ place: "gather" }, hv, { x: near[0], y: near[1] });
    ok("need", foodAt(gg) === "honey" && isle.includes("goalWay4(job.goal, viewRef.current, posRef.current)"), "行き方の「採集の場所」が、要る食材を渡さない");
  }

  /* 7. veil */
  {
    const D = m.D;
    /* 台本に名所の物語（案内鳥の会話）がある、島の名所の置き場 */
    const lm = D.ISLAND4.plotSites.map((p) => p.id).find((id) => m.STEPS[`talk:bird.landmark:${id}.2`]);
    const site = D.ISLAND4.plotSites.find((p) => p.id === lm);
    const tower = D.placeOf("tower").at;
    const same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
    const c5p = storyAt("c5p", "k77:media1", ["c1", "c2", "c3", "c4"]);
    const c6p = storyAt("c6", "k77:media2", ["c1", "c2", "c3", "c4", "c5g"]);
    const c8 = storyAt("c8", "play:photo", ["c1", "c2", "c3", "c4", "c5g", "c6", "c7"]);
    const veiled = { ready: true, pool: 0, veils: [{ id: lm, state: "veil" }] };
    const opened = { ready: true, pool: 1, veils: [] };
    ok("veil", !!lm && !!site, "台本に名所の物語がある島の名所の置き場が見つからない（見本が組めない）");
    for (const [name, story] of [["第5話〈名所写真家〉の撮る手順", c5p], ["第6話の残りの趣味（名所写真家）", c6p], ["第8話の撮る手順", c8]]) {
      /* 布を外す前: 布をかぶった名所の立つ点。帯は「名所の布を外しに行く」 */
      const v = m.veilLead(story, veiled);
      const a = v ? m.veilAim(v, HERE0, story.done) : null;
      ok("veil", v?.kind === "veil" && v.id === lm && same(a?.at, site?.stand), `${name}: 撮れる名所が0なのに、布をかぶった名所（${lm}）を指さない（${JSON.stringify(v)}）`);
      ok("veil", !!v && m.veilBand(v, (id) => `〈${id}〉`) === `〈${v.id}〉の布を外す`, `${name}: 撮れる名所が0のときの帯が「〈名所〉の布を外す」でない`);
      /* 対照: 布を外して物語を終えた後（撮れる名所が1つ）は、展望台 */
      const after = m.veilLead(story, opened);
      const t = m.aimOf(m.bandStep(story), HERE0, story.done);
      ok("veil", after === null && same(t?.at, tower), `${name}: 布を外して物語を終えた後に、展望台を指さない（${JSON.stringify(after)}）`);
      /* 布を外して物語の途中: その物語の次の手順（案内鳥と話す）。案内鳥の立ち位置を指す */
      const mid = { ...story, open: [...story.open, step(`landmark:${lm}`, `talk:bird.landmark:${lm}.2`)] };
      const s = m.veilLead(mid, { ready: true, pool: 0, veils: [{ id: lm, state: "story" }] });
      ok("veil", s?.kind === "step" && s.st.chapter === `landmark:${lm}` && same(m.veilAim(s, HERE0, mid.done)?.at, m.standOf("bird")) && m.veilBand(s, () => "") === m.talkAct("bird"),
        `${name}: 布を外して物語の途中なのに、その物語の次の手順（案内鳥と話す）を指さない（${JSON.stringify(s)}）`);
      /* いまの1つ（帯・印・「いまやること」）も同じ */
      const lv = ledOf(m, story, { photo: veiled });
      const ls = ledOf(m, mid, { photo: { ready: true, pool: 0, veils: [{ id: lm, state: "story" }] } });
      ok("veil", lv.at.kind === "plot" && lv.at.plot === lm && same(lv.at.at, site?.stand) && lv.title === `${m.shortName4(m.nameOfKey4(`l:${lm}`))}の布を外す` && !!lv.sub, `${name}: いまの1つが、布をかぶった名所を指さない（${JSON.stringify(lv)}）`);
      ok("veil", ls.at.kind === "npc" && same(ls.at.at, m.standOf("bird")) && ls.title === m.talkAct("bird") && ls.step?.chapter === `landmark:${lm}`, `${name}: いまの1つが、名所の物語の続きを指さない（${JSON.stringify(ls)}）`);
    }
    /* 名所が1つも建っていない島（VS-14）は展望台で待つまま。口が撮れる名所の数を返さないときも、案内を変えない */
    ok("veil", m.veilLead(c5p, { ready: false, pool: 0, veils: [] }) === null, "名所が1つも建っていない島で、展望台以外を指す（VS-14 は展望台で待つ）");
    ok("veil", m.veilLead(c5p, { ready: true, veils: [{ id: lm, state: "veil" }] }) === null, "口が撮れる名所の数を返さないのに、布の所を指す");
    /* 美食家の撮らない手順（第5話〈美食家〉の店で食べる・名所写真家を選んだ人の第6話の店で食べる）は、布の所へ引かない */
    ok("veil", m.veilLead(storyAt("c5g", "k77:media1", ["c1", "c2", "c3", "c4"]), veiled) === null, "第5話〈美食家〉の「店で食べる」で、布の所へ引く");
    ok("veil", m.veilLead(storyAt("c6", "k77:media2", ["c1", "c2", "c3", "c4", "c5p"]), veiled) === null, "名所写真家を選んだ人の第6話（店で食べる）で、布の所へ引く");
    /* 画面: 物語の層の帯・印と、島の画面の「いまやること」が案内を通し、塔の眺めでは、影が無いので「撮る」が出ず、布の名所に触れると降りて足あとが出る */
    const layer = stripComments(text["Layer4.tsx"]);
    ok("veil", layer.includes("led.title") && !/\b(veilLead|tripLead|petLead|landmarkWait)\b/.test(layer), "物語の層の帯・印が、いまの1つを読まない（自分で案内を組む）");
    const isle = stripComments(text["Isle4.tsx"]);
    ok("veil", isle.includes("const { at } = ledRef.current.todo;") && isle.includes("const go = goOf4(at);") && isle.includes("    if (go) routeTo(go.route);\n"), "島の画面の「いまやること」が、撮れる名所が0のときの案内を通さない");
    const tw = stripComments(text["world/photo/play.ts"]);
    ok("veil", tw.includes("const can = !dark && list.length > 0 && this.p.open;") && tw.includes("this.leave({ place: `plot:${id}` });") && tw.includes("if (!to) return;") && tw.includes("this.host.route(to);") && tw.includes("if (at) void this.stage.goTo({ x: at[0], y: at[1] });"),
      "塔の眺めが、撮れる名所が0でも「撮る」を出す・布の名所に触れても、足あとを出して歩き出さない");
    ok("veil", tw.includes("veil ? veilWhy4(this.p.veils) :") && tw.includes("hear ? veilWhy4(this.p.veils) :") && tw.includes("`${name}の布を外すと、ここから撮れます。`"), "塔の眺めが、まだ見えない名所を名前で言わない");
  }
  /* 8. trip */
  {
    const D = m.D;
    const same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
    const spotOf = (p) => SPOT[p];
    const recipe = D.placeOf("recipe").at;
    const takashi = m.standOf("takashi");
    /* 長い回（2026-12-16・版 609dd33c）の止まった形: 第5話（美食家）の「2つ目の街へ旅に出る」。乗り場で選べるのはティラナだけ（スコピエ・ソフィアは影絵） */
    const at = storyAt("c5g", "k77:trip2city", ["c1", "c2", "c3", "c4"]);
    const one = { cities: [{ id: "tirana", open: true }, { id: "skopje", open: false }, { id: "sofia", open: false }] };
    const two = { cities: [{ id: "tirana", open: true }, { id: "skopje", open: true }, { id: "sofia", open: false }] };
    ok("trip", m.aimOf(m.bandStep(at), HERE0, at.done)?.route === "busstop", "止まった形の前提（帯の手順の行き先が乗り場）が組めない");
    for (const [name, story] of [["第5話〈美食家〉", at], ["第5話〈名所写真家〉", storyAt("c5p", "k77:trip2city", ["c1", "c2", "c3", "c4"])]]) {
      const v = m.tripLead(story, one);
      const a = v ? m.tripAim(v, HERE0, story.done) : null;
      ok("trip", v?.kind === "shop" && same(a?.at, recipe) && a?.route === "recipe", `${name}: 行ける街が1つなのに、レシピ屋を指さない（${JSON.stringify(v)}）`);
      ok("trip", !!v && m.tripBand(v) === m.TRIP_BAND && m.TRIP_BAND === "レシピ屋で行き先を買う", `${name}: 行ける街が1つのときの帯が「レシピ屋で行き先を買う」でない`);
      /* 島の画面が求める施設（決めるボタンの先）はレシピ屋（乗り場ではない）。ほかの施設もふさがない（VU-43 の注） */
      ok("trip", m.storyAsks(story, { kind: "spot", id: "recipe" }, HERE0, spotOf, a) && !m.storyAsks(story, { kind: "spot", id: "busstop" }, HERE0, spotOf, a),
        `${name}: 島の画面が求める施設がレシピ屋でない`);
      /* 対照: 選べる街が2つになった（買って物語を終えた）ら、乗り場のまま */
      ok("trip", m.tripLead(story, two) === null && m.storyAsks(story, { kind: "spot", id: "busstop" }, HERE0, spotOf, null), `${name}: 行ける街が2つなのに、乗り場を指さない`);
    }
    /* レシピ屋の板: 買える最初の行き先を選んだ形。買えなければ最初の行き先（「コインが足りません」が見える）。ほかの手順は選ばない */
    const shelf = [{ id: "skopje", price: 150 }, { id: "sofia", price: 300 }];
    ok("trip", m.tripStart(at, one, shelf, 200) === "skopje" && m.tripStart(at, one, [{ id: "sofia", price: 300 }, { id: "skopje", price: 150 }], 200) === "skopje" && m.tripStart(at, one, shelf, 10) === "skopje",
      "レシピ屋が、買える最初の行き先を選んだ形で開かない");
    ok("trip", m.tripStart(at, two, shelf, 999) === null && m.tripStart(storyAt("c4", "k77:buyRecipe", ["c1", "c2", "c3"]), one, shelf, 999) === null, "行ける街が2つ・ほかの手順で、レシピ屋が行き先を選んだ形で開く");
    /* 買った行き先の物語の途中: その物語の次の手順（乗り場のタカシおじさんと話す）を指し、そばに着けば決めるボタンを借りる */
    const talk = step("trip:skopje", "talk:takashi.trip:skopje.1");
    const mid = { ...at, open: [...at.open, talk] };
    const s = m.tripLead(mid, one);
    ok("trip", s?.kind === "step" && s.st.chapter === "trip:skopje" && same(m.tripAim(s, HERE0, mid.done)?.at, takashi) && m.tripBand(s) === m.talkAct("takashi"),
      `買った行き先の物語の途中なのに、その物語の次の手順（タカシおじさんと話す）を指さない（${JSON.stringify(s)}）`);
    const nearT = { near: (p) => same(p, takashi), focus: "busstop", pos: takashi, district: null, points: [] };
    const led = s?.kind === "step" ? { ...mid, step: s.st } : mid;
    const w = m.wantOf(led, nearT);
    ok("trip", w?.kind === "talk" && w.st.step === talk.step && !m.wantOff(led, nearT, w), "物語の続きのタカシおじさんのそばで、決めるボタン「タカシおじさんと話す」を借りない");
    /* 画面: 物語の層の帯・印・決めるボタン、島の画面の施設のボタン・求める施設・「いまやること」、レシピ屋の最初の選びが案内を通す */
    const layer = stripComments(text["Layer4.tsx"]);
    const tl = ledOf(m, at, { travel: { trips: [], slots: 1, ...one } });
    ok("trip", tl.at.kind === "place" && tl.at.place === "recipe" && tl.title === m.TRIP_BAND && !!tl.sub, `いまの1つが、行ける街が1つのときの案内を通さない（${JSON.stringify(tl)}）`);
    const tn = ledOf(m, mid, { travel: { trips: [], slots: 1, ...one } });
    ok("trip", tn.step?.step === talk.step && tn.at.kind === "npc" && same(tn.at.at, takashi) && layer.includes("ledStory(story, led.step)") && layer.includes("wantOf(storyLed, hereTalk)") && layer.includes("const want = wantOff(storyLed, here, want0) ? null : want0;"),
      "物語の層の決めるボタンが、物語の続きの手順を帯の手順として借りない");
    const isle = stripComments(text["Isle4.tsx"]);
    ok("trip", isle.includes("    const to = leadWay4(led.at);\n") && isle.includes("storyAsks(story, act, here4, (pl) => SPOT4[pl], to)"),
      "島の画面の施設のボタン・求める施設が、行ける街が1つのときの案内を通さない");
    ok("trip", isle.includes("const { at } = ledRef.current.todo;") && isle.includes("const go = goOf4(at);") && m.goOf4(tl.todo.at)?.route === "recipe",
      "島の画面の「いまやること」が、行ける街が1つのときの案内を通さない");
    const shop = stripComments(text["RecipeShop4.tsx"]);
    ok("trip", shop.includes("tripStart(view.story ?? null, view.travel, rows.trip, view.coins)") && shop.includes('    if (trip) return { kind: "trip", id: trip };\n'), "レシピ屋の画面が、最初の選びに tripStart を使っていない");
  }
  /* 9. pet: 第7話の「迎えた子をなでる」で、迎えた子の物語がまだ終わっていない（記録 #408） */
  {
    const at = storyAt("c7", "k77:petCare", ["c1", "c2", "c3", "c4", "c5g", "c6"]);
    const talk = step("pet:pipo-castle", "talk:bird.pet:pipo-castle.1");
    const mid = { ...at, open: [...at.open, talk] };
    const none = { pets: [] };
    const s = m.petLead(mid, none);
    ok("pet", s?.step === talk.step, "迎えた子の物語の途中なのに、その物語の次の手順を指さない");
    ok("pet", m.petLead(mid, { pets: [{ id: "kuro" }] }) === null, "家に子がいてなでられるのに、2匹目の物語へ引く");
    ok("pet", m.petLead(at, none) === null && m.petLead({ ...storyAt("c7", "k77:adoptPet", at.done), open: mid.open }, none) === null && m.petLead(mid, null) === null, "ほかの手順・物語の無いときに、案内を出す");
    ok("pet", m.wearPetFirst(storyAt("c7", "wear:pet", at.done)) && !m.wearPetFirst(at) && !m.wearPetFirst(storyAt("c3", "wear:dish", ["c1", "c2"])) && !m.wearPetFirst(null), "連れて歩く手順だけ、着せ替えを「いっしょに歩く子」の札で開く、になっていない");
    ok("pet", stripComments(text["GameWear.tsx"]).includes("petFirst={wearPetFirst(view?.story)}") && stripComments(text["WearPanel.tsx"]).includes('useState<Tab>(item || suggest ? "hold" : petFirst ? "pet" : "look")'), "着せ替えの板が、最初の札に wearPetFirst を使っていない");
    const bird = m.standOf("bird");
    const nearB = { near: (p) => p[0] === bird[0] && p[1] === bird[1], focus: null, pos: bird, district: null, points: [] };
    const led = s ? { ...mid, step: s } : mid;
    const w = m.wantOf(led, nearB);
    ok("pet", w?.kind === "talk" && w.st.step === talk.step && !m.wantOff(led, nearB, w), "案内鳥のそばで、決めるボタン「案内鳥と話す」を借りない");
    const layer = stripComments(text["Layer4.tsx"]);
    const pl = ledOf(m, mid, { pet: { open: true, pets: [] } });
    ok("pet", pl.step?.step === talk.step && pl.at.kind === "npc" && pl.at.at[0] === bird[0] && pl.at.at[1] === bird[1] && pl.title === m.actOf(talk) && !!pl.sub && layer.includes("ledStory(story, led.step)"),
      `物語の層の帯・印・決めるボタンが、迎えた子の物語への案内を通さない（${JSON.stringify(pl)}）`);
    const isle = stripComments(text["Isle4.tsx"]);
    ok("pet", isle.includes("const led = leadOf4(view, {") && !isle.includes("petLead"), "島の画面が、迎えた子の物語への案内を通さない");
  }
  /* 10. wait: 待つあいだに、次にすることを出す（決定の記録 0115） */
  {
    const T = 1_800_000_000_000;
    const MIN = 60_000;
    const led = (story, v, now = T) => {
      const st = m.bandStep(m.withLack(story, v, now, T));
      return st ? `${st.chapter}:${st.step}` : null;
    };
    const why = (story, v, now = T) => m.withLack(story, v, now, T)?.lack?.why ?? "";
    const trip = storyAt("c4", "k77:receiveTrip", ["c1", "c2", "c3"]);
    const out = (...ends) => ({ travel: { cities: [], trips: ends.map((e) => ({ ready: false, endsAt: T + e })) } });
    ok("wait", led(trip, out(9 * MIN, 3 * MIN)) === "c4:k77:lack:wait" && /3分/.test(why(trip, out(9 * MIN, 3 * MIN))), "荷物が届くまで、残り時間と「待つあいだ、島で拾う」を出さない");
    ok("wait", led(trip, out(3 * MIN), T + 3 * MIN) === "c4:k77:receiveTrip", "荷物が届いても、受け取りの手順に戻らない");
    ok("wait", led(trip, { travel: { cities: [], trips: [] } }) === "c4:k77:receiveTrip", "旅が出ていないのに待たせる");
    /* 第9話の「旅に出る」（VS-27）: 荷物を待つ数がいっぱいなら乗り場へ行かせない。空きがある・届いた荷物があるなら乗り場のまま */
    const go = storyAt("c9", "play:dispatch", ["c1", "c2", "c3", "c4", "c5g", "c6", "c7", "c8"]);
    const slot = (slots, ...ends) => ({ travel: { ...out(...ends).travel, slots } });
    ok("wait", led(go, slot(2, 9 * MIN, 3 * MIN)) === "c9:k77:lack:wait" && /3分/.test(why(go, slot(2, 9 * MIN, 3 * MIN))), "第9話の旅に出る手順で、荷物を待つ数がいっぱいなのに乗り場を指す");
    ok("wait", led(go, slot(2, 9 * MIN)) === "c9:play:dispatch" && m.aimOf(m.bandStep(go), HERE0, go.done)?.route === "busstop",
      "第9話の旅に出る手順で、出発できるのに乗り場を指さない");
    ok("wait", led(go, slot(2, 9 * MIN, 3 * MIN), T + 3 * MIN) === "c9:k77:lack:trip", "第9話の旅に出る手順で、荷物が届いているのに受け取りを言わない（乗り場の「出発」は、受け取るまで出ない）");
    /* 第5話「2つ目の街へ」・第6話「もう一度、旅に出る」も同じ。行ける街が1つの人は、待つあいだに次の行き先を買えるので待たせない */
    const again = storyAt("c6", "k77:dispatch2", ["c1", "c2", "c3", "c4", "c5g"]);
    const city2 = storyAt("c5g", "k77:trip2city", ["c1", "c2", "c3", "c4"]);
    const open = (n, v) => ({ travel: { ...v.travel, cities: ["a", "b"].map((id, i) => ({ id, open: i < n })) } });
    ok("wait", led(again, slot(1, 3 * MIN)) === "c6:k77:lack:wait" && led(again, slot(1)) === "c6:k77:dispatch2" && led(again, slot(1, 3 * MIN), T + 3 * MIN) === "c6:k77:lack:trip", "第6話の旅に出る手順で、荷物を待つ数がいっぱいなのに乗り場を指す");
    ok("wait", led(city2, open(2, slot(1, 3 * MIN))) === "c5g:k77:lack:wait" && led(city2, open(2, slot(1))) === "c5g:k77:trip2city" && led(city2, open(1, slot(1, 3 * MIN))) !== "c5g:k77:lack:wait", "第5話の2つ目の街へ出る手順で、荷物を待つ数がいっぱいなのに乗り場を指す");
    const pot = (o) => ({ play: { durMs: 60_000, clock: 20_000, next: null, done: false, ...o } });
    const cook = storyAt("c3", "k77:cook", ["c1", "c2"]);
    const many = storyAt("c4", "k77:n:cook:40", ["c1", "c2", "c3"]);
    const at = (row) => ({ cook: { row } });
    ok("wait", led(cook, at([pot({})])) === "c3:k77:lack:wait" && led(many, at([pot({})])) === "c4:k77:lack:wait", "火にかけて島に戻った人に、待つあいだにすることを出さない");
    const up = m.withLack(cook, at([pot({})]), T + 40_000, T);
    ok("wait", led(cook, at([pot({})]), T + 40_000) === "c3:k77:lack:dish" && led(many, at([pot({}), pot({ done: true })])) === "c4:k77:lack:dish", "料理ができているのに、受け取ることを言わない（もう1品作るのだと読む）");
    ok("wait", m.actOf(m.bandStep(up)) === "できた料理を受け取る" && m.aimOf(m.bandStep(up), { district: null, points: [] })?.route === "kitchen" && up.lack.why === "", "できた料理の受け取りの帯・行き先が違う");
    ok("wait", led(cook, at([pot({ failed: true, done: true })])) === "c3:k77:cook", "こげた鍋だけなのに「できた料理を受け取る」と言う");
    ok("wait", led(cook, at([pot({ next: { i: 1, at: 30_000 } })])) === "c3:k77:cook", "鍋の合図が残っているのに、台所から離す（合図の手前で鍋が待ち、できあがらない）");
    ok("wait", led(many, at([pot({}), { play: null }])) === "c4:k77:n:cook:40", "空いたコンロがあるのに、次の1品へ案内しない");
    ok("wait", m.dishesUp([pot({ failed: true, done: true })], T, T) === 0 && m.burntPots([pot({ failed: true, done: true }), pot({ done: true })]) === 1, "こげた鍋を、できあがった料理に数える");
    ok("wait", m.dishesUp([pot({}), pot({ done: true })], T, T) === 1 && m.dishesUp([pot({}), pot({ done: true })], T, T + 40_000) === 2, "できあがった料理の数が合わない");
    const edit = storyAt("c5g", "k77:receiveEdit", ["c1", "c2", "c3", "c4"]);
    const room = (o) => ({ edit: { media: [], busy: [{ endsAt: T + 5 * MIN }], done: { n: 0 }, ...o } });
    ok("wait", led(edit, room({})) === "c5g:k77:lack:wait" && led(edit, room({ done: { n: 1 } })) === "c5g:k77:receiveEdit" && led(edit, room({}), T + 5 * MIN) === "c5g:k77:receiveEdit", "編集を待つあいだ・できたあとの案内が違う");
    const isle = stripComments(text["Isle4.tsx"]);
    ok("wait", isle.includes("const text = dueLine4(news, !greeted.current);") && isle.includes("dueCount4(view0, now)") && isle.includes('const got = dueAct4(id, due);\n    if (got) return { label: got, run: () => (askClaim4(id, due), run()), tone: "main" };'), "料理ができたことを、島で知らせない");
  }
  return bad;
}

function show(bad) {
  for (const l of LEGS) for (const why of bad[l]) console.log(`✕  ${l}: ${why}`);
}

const textOf = (ctl) => Object.fromEntries(Object.keys(TEXT).map((k) => [k, variant(TEXT_SRC[k], ctl, k)]));

const BREAK = process.env.BREAK || "";
if (BREAK) {
  const ctl = CONTROLS.find((c) => c[0] === BREAK);
  if (!ctl) {
    console.log(`BREAK=${BREAK} は無い（${CONTROLS.map((c) => c[0]).join(" / ")}）`);
    process.exit(2);
  }
  const bad = check(await build(ctl), textOf(ctl));
  show(bad);
  const failed = LEGS.filter((l) => bad[l].length);
  console.log(`BREAK=${BREAK}: 落ちた足 ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`);
  process.exit(failed.length ? 1 : 0);
}

let fails = 0;
const clean = check(await build(null), textOf(null));
show(clean);
if (LEGS.some((l) => clean[l].length)) fails++;
for (const ctl of CONTROLS) {
  const bad = check(await build(ctl), textOf(ctl));
  const failed = LEGS.filter((l) => bad[l].length);
  const only = failed.length === 1 && failed[0] === ctl[1];
  console.log(`[対照] BREAK=${ctl[0]} → ${only ? `○ ${ctl[1]} だけが落ちる` : `✕ 落ちた足: ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
  if (!only) fails++;
}
const covered = LEGS.filter((l) => CONTROLS.some((c) => c[1] === l));
if (covered.length !== LEGS.length) {
  console.log(`対照の無い足: ${LEGS.filter((l) => !covered.includes(l)).join("・")}`);
  fails++;
}
if (fails) {
  console.log("落ちた");
  process.exit(1);
}
console.log(`足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本。台所・売店・持ち物の最初の形と、島の施設のボタンを手順で絞らないこと・板を閉じる判断・採集の行き先が、いまの手順の1つに合っている`);
