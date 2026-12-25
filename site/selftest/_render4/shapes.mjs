/**
 * **壊れた形の書類。** 欄が無い・空・形ちがい・品の表から消えた番号。本番の書類は、前の版・移行の途中・消した品を持ち続けるので、
 * どの形でも、画面が落ちず、番号をそのまま出さない（足 `ids`）。
 * @param doc 土台の書類（欄の名前を、ここから引く。欄が増えれば、形も増える）
 * @return [名前, 書類に手を入れる関数] の並び
 */
export const GONE = "no-such-thing";
const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

export function shapes(doc, now) {
  const out = [];
  for (const k of Object.keys(doc)) {
    if (["made", "v", "uid", "island"].includes(k)) continue;
    out.push([`${k} が無い`, (r) => void delete r[k]], [`${k} が null`, (r) => void (r[k] = null)], [`${k} が空`, (r) => void (r[k] = Array.isArray(r[k]) ? [] : isObj(r[k]) ? {} : 0)], [`${k} が字`, (r) => void (r[k] = "x")]);
  }
  for (const k of ["hobbies", "story", "edit", "wear", "stamina", "intro", "xp", "petState", "trips", "daily", "stall", "play"]) {
    for (const c of Object.keys(doc[k] ?? {}).slice(0, 12)) out.push([`${k}.${c} が無い`, (r) => void delete r[k][c]], [`${k}.${c} が null`, (r) => void (r[k][c] = null)]);
  }
  const trip = (t) => (r) => void (r.trips = { "trip-1": t });
  const haul = { startedAt: now - 9e6, endsAt: now - 1, haul: { items: { "m:tomato": 2 }, coins: 5 }, rare: null, hit: false, xp: 3, old: false };
  const play = (slot, plan) => (r) => void (r.play = { [slot]: { id: "a", startedAt: now - 1e3, seed: 1, ...(plan ? { plan } : {}), steps: [], shownAt: null, paid: {} } });
  const lane = (key) => ({ key, startedAt: now - 6e4, endsAt: now + 6e5 });
  const set = (k, v) => (r) => void (r[k] = v);
  const put = (k, c, v) => (r) => void (r[k] = { ...r[k], [c]: v });
  return [
    ...out,
    ...["m", "d", "v", "f", "b", "r"].map((x) => [`持ち物に消えた品 ${x}`, put("bag", /[dvf]/.test(x) ? `${x}:${GONE}:3` : `${x}:${GONE}`, 2)]),
    ["珍品に消えた品", put("rares", GONE, 1)],
    ["レシピに消えた番号", (r) => void (r.recipes = [...r.recipes, GONE])], ["レシピに null", (r) => void (r.recipes = [...r.recipes, null])],
    ["ペットに消えた子", (r) => void (r.pets = [...r.pets, GONE])], ["ペットの元気が無い", (r) => void (r.petState = Object.fromEntries(r.pets.map((p) => [p, { bond: 3 }])))],
    ["旅の街が消えた", trip({ ...haul, city: GONE, ride: "bus" })], ["旅の乗り物が消えた", trip({ ...haul, city: "tirana", ride: GONE })], ["旅の街が null", trip({ ...haul, city: null, ride: null, old: true })],
    ["旅の荷物が無い", trip({ city: "tirana", ride: "bus", startedAt: now - 9e6, endsAt: now - 1 })], ["旅の着く時刻が無い", trip({ city: "tirana", ride: "bus" })],
    ["編集に消えた素材", put("edit", "queue", [lane(`v:${GONE}:3`)])], ["編集に null", put("edit", "queue", [null])], ["仕上がりに消えた素材", put("edit", "done", [lane(`v:${GONE}:3`)])], ["仕上がりに null", put("edit", "done", [null])],
    ["編集の枠に消えた素材", put("edit", "lanes", { "lane-1": lane(`v:${GONE}:3`) })], ["編集の枠に null", put("edit", "lanes", { "lane-1": null })],
    ["図鑑に消えた番号", (r) => void (r.dex = { ...r.dex, [`d:${GONE}`]: 1, [`l:${GONE}`]: 1, [`r:${GONE}`]: 1, [`zz:${GONE}`]: 1 })], ["最高の星に消えた品", put("best", `d:${GONE}`, 5)],
    ["手に持つ物が消えた", put("wear", "item", `d:${GONE}`)], ["連れる子が消えた", put("wear", "pet", GONE)], ["手に持つ物が図鑑に無い", put("wear", "item", "d:tarator")],
    ["物語に消えた品", put("story", "items", ["recipe", "trip", "dish", "pet", "landmark"].map((k) => `${k}:${GONE}`))], ["物語に形ちがい", put("story", "items", [null, 3])], ["済んだ話に消えた章", (r) => void (r.story = { ...r.story, done: { ...r.story?.done, zz: 1 } })],
    ["使っているアプリが消えた", set("buffs", { [GONE]: { at: now, left: 2, trip: null } })], ["アプリの中が数", set("buffs", { nanikore: now })],
    ["料理中の品が消えた", play("cook-1", { dish: GONE })], ["料理中の段取りが無い", play("cook-1")], ["席の料理が消えた", play("gourmet", { dish: GONE })], ["撮っている名所が消えた", play("photo", { target: GONE })],
    ["デイリーに消えた種類", (r) => void (r.daily = { ...r.daily, at: now, tasks: [{ id: "a", type: GONE, target: null, need: 2, n: 0, done: null, ops: [] }] })],
    ["行き先の島が消えた", set("away", GONE)], ["島民経験値が極大", set("residentXp", 1e9)], ["島民経験値が負", set("residentXp", -5)], ["習熟度が極大", put("xp", "cook", 1e9)], ["コインが小数", set("coins", 10.5)], ["コインが負", set("coins", -5)],
    ["趣味に消えた番号", put("hobbies", GONE, { at: now, by: "level" })], ["案内に消えた手順", (r) => void (r.intro = { ...r.intro, done: { ...r.intro?.done, [GONE]: 1 } })],
  ];
}
