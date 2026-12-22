/**
 * **住人と案内役のふだんの一言**（`site/components/game/v4/words/`。決定の記録 0121）の確かめ。
 *
 *     node site/selftest/gamev4_words_selftest.mjs
 *     BREAK=src node site/selftest/gamev4_words_selftest.mjs     # 守りを1つ外した写しで回す → 1
 *     SHOW=1 node site/selftest/gamev4_words_selftest.mjs        # 3日ぶん10人と話した記録も出す（目で読む用）
 *
 * ## 何を見ているか（足は10本）
 *
 *  1. src     旅の話には必ず出どころがあり、`facts.data.ts` の字が、文字起こし（`streams/`）のその秒の前後60秒に字のまま在る。
 *             出どころの無い言葉が、街の名前やあやとの出来事を言わない。あやとがしたこと（`self`）を住人が話すときは
 *             「あやと」と言う。「あやと」と言わない旅の話は、過去形・願望の形にしない（視聴者さんの絵が、自分の体験や
 *             好みとして話さない）。**同じ出来事の id は、だれが話しても同じ**
 *  2. length  1本 28 字まで（シェフおじは 25 字まで）。1つの束に同じ字の言葉が2つ無い
 *  3. hearsay 伝聞（〜んだって・らしい・そうです・んやて）が 25% まで
 *  4. voice   案内役5人の口調（自分の呼び方・語尾・口ぐせの割合・各16本）と、住人の口調の型。
 *             **1人の中で、あやとの呼び方が1つ・丁寧さが1つ**（自分の言葉・共通の話題・あいさつの全部で）
 *  5. ban     金額・投げ銭・動く数・絵文字・名前の手がかり・避ける題材・無い建物・責める言い方・空の色や暗さが無い
 *  6. clock   時刻のあいさつが、その時刻にしか出ない（夜の「おはよう」0）。帯は日本時間の 5・10・17・20・22・1 時で替わる
 *  7. pick    選び方（優先・条件の数・聞いていない・同じ日に同じ言葉を出さない・札に触れる人数・続けて話したときの行の数）
 *  8. record  端末の記録（400 件・20 件・14 KB・利用者ごと・壊れた字・使えない置き場）。話さなくても来た日を書く（「久しぶり」）
 *  9. sim     種を固定した模擬（1日5人・住人12人・名所1／3／8・14日。いちばん新しい名所は途中で建つ）で、7日の再登場3%以下・
 *             案内15%以下・伝聞25%以下・空の会話0。**案内役5人を足しても、同じ出来事を同じ日に2人から聞かない・7日のうちに聞き直さない**
 * 10. people  住人の表が、声の控え（`content/chatter.ts`）の全員ぶん在り、案内は1人1本
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 下の `CONTROLS` が、読んだ中身の写しを1か所だけ壊す。どの足にも対照がある（`足:見どころ` は、1つの足の2つめから）。
 */

import { existsSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const WORDS = join(SITE, "components", "game", "v4", "words");

/* 本体の TS を Node の型の取り除きでそのまま読む（`story_moments_selftest.mjs` と同じ手。写しを置かない） */
register(
  "data:text/javascript," +
    encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  return r.url.endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r;
}`),
);
const load = (...p) => import(pathToFileURL(join(...p)).href);
const { FACTS4 } = await load(WORDS, "facts.data.ts");
const { FOLK4 } = await load(WORDS, "folk.data.ts");
const { NPC4 } = await load(WORDS, "npc.data.ts");
const { CHATS4 } = await load(WORDS, "chat.data.ts");
const { TONES4 } = await load(WORDS, "tones.data.ts");
const { bandOf4, clock4 } = await load(WORDS, "clock4.ts");
const P = await load(WORDS, "pick4.ts");
const S = await load(WORDS, "said4.ts");
const { poolOf4, toneOf4, isNpc4 } = await load(WORDS, "pool4.ts");
const { say4, did4, land4 } = await load(WORDS, "say4.ts");
const { VOICES } = await load(SITE, "content", "chatter.ts");
const { PLOTS } = await load(SITE, "content", "game.ts");
const TALK = await load(SITE, "components", "game", "talk.ts");

const { sayable, talkLines, resetTalk } = TALK;
const NPCS = Object.keys(NPC4);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** 2026-12-22 12:00（日本時間。火曜） */
const T0 = Date.parse("2026-12-22T12:00:00+09:00");

/* ------------------------------------------------------------------ 道具 */

const manifest = new Map(
  readFileSync(join(ROOT, "streams", "manifest.tsv"), "utf8")
    .split("\n")
    .map((l) => l.split("\t"))
    .filter((c) => c.length > 2)
    .map((c) => [c[0], c[2]]),
);
const sec = (t) => t.split(":").reduce((a, x) => a * 60 + Number(x), 0);
/** 比べる形（空き・`[音楽]` のような印・`>>` を外す） */
const flat = (t) => t.replace(/‹[^›]*›|\[[^\]]*\]|>>|\s/g, "");
const scripts = new Map();
function script(v) {
  if (!scripts.has(v)) {
    const stem = manifest.get(v);
    const f = stem && ["", "streams/"].map((d) => join(ROOT, d, `${stem.replace(/\.transcript\.txt$|\.md$/, "")}.transcript.txt`)).concat(join(ROOT, "streams", stem.slice(0, 4), stem.slice(5, 7), `${stem}.transcript.txt`)).find((x) => existsSync(x));
    scripts.set(
      v,
      f
        ? readFileSync(f, "utf8")
            .split("\n")
            .map((l) => /^\[(\d+:\d\d:\d\d)\] (.*)$/.exec(l))
            .filter(Boolean)
            .map((m) => [sec(m[1]), m[2]])
        : null,
    );
  }
  return scripts.get(v);
}

const HEARSAY = /(?:んだって|んですって|らしい(?:よ|で|ね|です)?|そうです(?:よ|ね)?|そうだ(?:よ|ね)?|んやて|ねんて|(?<=[いだや])て|んだとさ?|って聞いた(?:よ|で)?|って(?:さ|よ))[。！!？?wｗ草笑〜ー…]*$/u;
/** 文の終わりの印 */
const TAIL = "[。、！!？?wｗ草笑〜ー…\\s]*$";
/** 過去形（「〜したよ」「〜やってん」）。「また」「じゅうたん」「〜たより」は外す */
const PAST = new RegExp(`(?<!ま|じゅう)た(?=よ(?!り)|ね|な|わ|で|ん|と|ば|ぜ|ぞ|ょ|の(?!し)|[。、！!？?wｗ草笑〜ー…\\s]|$)|(?:まし|でし)た|てん${TAIL}`, "u");
/** 話す人の好み・願望に聞こえる形 */
const WANT = /(?:[いきしちにびりえけせてねべめれげ]|[飲読休住]み)たい(?!へん|ら|てい)|たく(?:な|て)|[ほ欲]しい|好き(?!そう)|すき[ーで]/u;
const POLITE = new RegExp(`(?:です|ます|でした|ました|ません|ましょう|でしょう|ください|すね)(?:よ|ね|か|の)*${TAIL}`, "u");
const CASUAL = new RegExp(`(?:(?:だ|[るたい])(?:よ|ね|ぜ|わ|ん)+|[^で]すよ|んだ|やで|やん|ねん|てん|だな|ばい)${TAIL}`, "u");
const PLACES = /ティラナ|スコピエ|ソフィア|ブカレスト|ティミショアラ|ベオグラード|スプリット|マトカ|ブルガリア|ルーマニア|マケドニア|アルバニア|セルビア|クロアチア|あやと/u;
const BANS = [
  ["金額・投げ銭", /[0-9０-９]\s*(?:円|ユーロ|レフ|レイ|ディナール|レク)|投げ銭|スパチャ|スーパーチャット|チップをくれ/u],
  ["動く数", /登録者|フォロワー|再生数|同接|カ国|累計/u],
  ["避ける題材", /マリファナ|麻薬|泥棒|盗ま|スリに|酔っ|ビール|ワイン|酒|風邪|熱が出|病院|物乞い|戦争|死ん|宗教/u],
  ["無い建物・畳んだ面", /「これから」|「いまどこ」|「作った料理」|「歩いた国」|「伝説の企画」|「やってほしいこと」|「アプリ」|「あやとのこと」/u],
  ["責める・追い払う", /話すことは?(?:もう)?(?:無|な)い|帰れ|うるさい|しつこい|邪魔|まだいたの|暇(?:なの|だね|やな)/u],
  ["遊ぶ人をあやとと取り違える", /(?:おぼえて|覚えて)る？|きみが配信|(?:きみ|あなた)の配信/u],
];
const SKY = /お月さま|月が|月が|星(?:が|空)|夜空|暗い|暗く|真っ暗|日が沈|青空|空が|明るくなって/u;

/** 自己テストが読む中身（対照はこの写しを壊す） */
function pack() {
  const folk = VOICES.map((v) => v.icon);
  const none = "no-voice-resident";
  const whos = [...folk, none, ...NPCS];
  return {
    facts: structuredClone(FACTS4),
    folk: structuredClone(FOLK4),
    pools: new Map(whos.map((w) => [w, structuredClone(poolOf4(w))])),
    chats: [...CHATS4],
    pick: { ...P },
    rec: { ...S },
    say: { did4, land4 },
    band: bandOf4,
  };
}

/** 束の中の言葉を、同じ id・同じ字は1回だけ数えて並べる（who つき） */
function every(d) {
  const seen = new Set();
  const out = [];
  for (const [who, pool] of d.pools) {
    for (const w of pool) {
      const k = `${w.id}|${w.text}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ who, w });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ 足 */

const LEGS = {
  src(d) {
    const bad = [];
    const used = new Set();
    const idOf = new Map();
    for (const { who, w } of every(d)) {
      if (w.src) {
        used.add(w.src);
        if ((idOf.get(w.src) ?? w.id) !== w.id) bad.push(`${w.src}: 同じ出来事の id が2つ（${idOf.get(w.src)}・${w.id}）`);
        idOf.set(w.src, w.id);
        if (!NPCS.includes(who) && !w.text.includes("あやと") && (PAST.test(w.text) || WANT.test(w.text))) bad.push(`${w.id}: 住人の体験・好みに聞こえる「${w.text}」`);
        if (!d.facts[w.src]) bad.push(`${w.id}: 出どころ ${w.src} が表に無い`);
        else if (d.facts[w.src].self && !NPCS.includes(who) && !w.text.includes("あやと")) bad.push(`${w.id}: 住人が自分でしたように聞こえる「${w.text}」`);
      } else if (w.kind === "trip" || PLACES.test(w.text.replace(/\{[^}]+\}/g, ""))) bad.push(`${who} ${w.id}: 出どころの無い旅の話「${w.text}」`);
    }
    for (const f of d.folk) if (WANT.test(f.isle)) bad.push(`住人 ${f.no}: 好みを作っている「${f.isle}」`);
    for (const t of d.chats) if (PLACES.test(t)) bad.push(`雑談に出どころの無い旅の話「${t}」`);
    for (const [k, f] of Object.entries(d.facts)) {
      if (!used.has(k)) bad.push(`${k}: どの言葉も使っていない`);
      const ls = script(f.v);
      if (!ls) {
        bad.push(`${k}: 文字起こしが無い（${f.v}）`);
        continue;
      }
      const t = sec(f.t);
      if (flat(f.q).length < 2) bad.push(`${k}: 証拠の字が短すぎる`);
      const near = flat(ls.filter(([s]) => Math.abs(s - t) <= 60).map(([, x]) => x).join(""));
      if (!near.includes(flat(f.q))) bad.push(`${k}: 「${f.q}」が ${f.v} の ${f.t} の前後60秒に無い`);
    }
    return bad;
  },
  length(d) {
    const bad = [];
    for (const [who, pool] of d.pools) {
      const max = who === "npc-chef" ? 25 : 28;
      const texts = new Set();
      const ids = new Set();
      for (const w of pool) {
        const n = [...w.text.replace(/\{[^}]+\}/g, "ソフィア")].length;
        if (n > max || n < 2) bad.push(`${w.id}: ${n} 字「${w.text}」`);
        if (texts.has(w.text)) bad.push(`${who} ${w.id}: 同じ字が2つ「${w.text}」`);
        if (ids.has(w.id)) bad.push(`${who} ${w.id}: 同じ id が2つ`);
        texts.add(w.text);
        ids.add(w.id);
      }
    }
    for (const t of d.chats) if ([...t].length > 40) bad.push(`雑談 ${[...t].length} 字「${t}」`);
    return [...new Set(bad)];
  },
  hearsay(d) {
    const all = every(d);
    const n = all.filter(({ w }) => HEARSAY.test(w.text)).length;
    const bad = [];
    if (n / all.length > 0.25) bad.push(`全体 ${n}/${all.length}`);
    for (const [who, pool] of d.pools) {
      const trip = pool.filter((w) => w.src);
      const k = trip.filter((w) => HEARSAY.test(w.text)).length;
      if (trip.length && k / trip.length > 0.25) bad.push(`${who} の旅の話 ${k}/${trip.length}`);
    }
    return bad;
  },
  voice(d) {
    const bad = [];
    const talk = (id) => d.pools.get(id).filter((w) => ["own", "trip", "guide"].includes(w.kind));
    const all = (id) => d.pools.get(id);
    const share = (list, re) => list.filter((w) => re.test(w.text)).length / list.length;
    const strip = (t) => t.replace(/[。！!？?…]+$/u, "");
    for (const id of NPCS) if (talk(id).length < 16) bad.push(`${id}: ${talk(id).length} 本（16 本から）`);
    const wrong = { "npc-guide": /わし|俺|オレ|私/u, "npc-nextlevel": /わし|俺|オレ|私/u, "npc-takashi": /ぼく|僕|俺|私/u, "npc-chef": /ぼく|僕|俺|私|です|ます/u, "npc-fred": /わし|俺|オレ|私/u };
    for (const [id, re] of Object.entries(wrong)) for (const w of all(id)) if (re.test(w.text)) bad.push(`${id} ${w.id}: 口調「${w.text}」`);
    for (const w of talk("npc-guide")) if (!/[よね]$/u.test(strip(w.text))) bad.push(`案内鳥 ${w.id}: 語尾「${w.text}」`);
    if (share(talk("npc-guide"), /んだ/u) > 1 / 3) bad.push("案内鳥の「んだ」が3本に1本を超える");
    for (const w of talk("npc-nextlevel")) if (!/ね$/u.test(strip(w.text))) bad.push(`ニキ ${w.id}: 語尾「${w.text}」`);
    if (share(talk("npc-nextlevel"), /ネクストレベル/u) > 0.1) bad.push("「ネクストレベル」が10本に1本を超える");
    for (const w of talk("npc-takashi")) if (!/(?:ぞ|だ|な|からな)$|、タカシ$/u.test(strip(w.text))) bad.push(`タカシおじさん ${w.id}: 語尾「${w.text}」`);
    if (share(all("npc-takashi"), /タカシ/u) > 0.5) bad.push("「タカシ」が2本に1本を超える");
    for (const w of talk("npc-fred")) if (!/(?:です|でした|ます|ました|さい|ません|しょう)(?:よ|ね|か)*$/u.test(strip(w.text))) bad.push(`フレッド ${w.id}: 語尾「${w.text}」`);
    /* 1人の中で、あやとの呼び方が1つ・丁寧さが1つ */
    for (const [who, pool] of d.pools) {
      if (isNpc4(who)) continue;
      const desu = toneOf4(who) === "desu";
      const name = `住人 ${d.folk.find((f) => f.icon === who)?.no ?? "（表に無い人）"}（${toneOf4(who)}）`;
      for (const w of pool) {
        if (desu ? /あやと(?!さん)/u.test(w.text) : /あやと(?:さん|くん)/u.test(w.text)) bad.push(`${name} ${w.id}: 呼び方「${w.text}」`);
        if (desu ? CASUAL.test(w.text) && !POLITE.test(w.text) : POLITE.test(w.text)) bad.push(`${name} ${w.id}: 丁寧さが違う「${w.text}」`);
      }
    }
    /* 住人の口調の型: その型の印が、あいさつと自分の言葉に在る（型の割り当てが崩れたら落ちる） */
    const mark = {
      kansai: /[やへ]ん|や(?:で|な|ろ|ね|わ|し|っ|けど|思)|や[。、！w]?$|ねん|てん|とる|とっ|とこ|しと|で[。wー！]?$|[わなし]|おお|ええ/u,
      slow: /ー|ぇ|ぉ|よ$/u,
      desu: /です|でした|ます|まし|ません|さい|しょ|ですか|すね|ね$|もの|ますか|どうぞ|どうですか|たの/u,
      lively: /[！!]/u,
      english: /[A-Za-z]/u,
    };
    for (const f of d.folk) {
      const re = mark[toneOf4(f.icon)];
      if (!re) continue;
      for (const t of [f.isle, ...f.trip.map((x) => x[0])]) if (!re.test(t)) bad.push(`住人 ${f.no}（${toneOf4(f.icon)}）: 「${t}」`);
    }
    return bad;
  },
  ban(d) {
    const bad = [];
    const texts = [...every(d).map(({ w }) => w), ...d.chats.map((text, i) => ({ id: `chat${i}`, text, kind: "chat" }))];
    for (const w of texts) {
      if (!sayable(w.text)) bad.push(`${w.id}: 絵文字か名前の手がかり`);
      for (const [name, re] of BANS) if (re.test(w.text)) bad.push(`${w.id}: ${name}「${w.text}」`);
      if (w.kind === "clock" && SKY.test(w.text)) bad.push(`${w.id}: 空の話「${w.text}」`);
    }
    return bad;
  },
  clock(d) {
    const bad = [];
    const want = [[1, "late"], [4, "late"], [5, "morning"], [9, "morning"], [10, "day"], [16, "day"], [17, "evening"], [19, "evening"], [20, "pre"], [21, "pre"], [22, "live"], [23, "live"], [0, "live"]];
    for (const [h, b] of want) if (d.band(h) !== b) bad.push(`${h} 時が ${d.band(h)}`);
    const c = clock4(Date.parse("2026-12-22T15:30:00Z"));
    if (c.hour !== 0 || c.dow !== 3 || clock4(Date.parse("2026-12-22T14:59:59Z")).day !== c.day - 1) bad.push("日本時間の日の境");
    const ok = [
      [/おはよう|Good morning/u, ["morning"]],
      [/こんにちは|Hello/u, ["day"]],
      [/おつかれさ[まん]。/u, ["evening", "pre", "live"]],
      [/こんばんは|Good evening/u, ["evening", "pre", "live"]],
      [/まだ起きてた|早く寝/u, ["late"]],
      [/配信の?(?:前|時間)|配信やで|今夜/u, ["pre", "live"]],
    ];
    for (const { who, w } of every(d)) {
      for (const [re, bands] of ok) {
        if (!re.test(w.text)) continue;
        if (!w.when?.band || !w.when.band.every((b) => bands.includes(b))) bad.push(`${who} ${w.id}: 時刻に合わない「${w.text}」`);
      }
      if (/配信/u.test(w.text) && w.kind === "clock" && !w.when?.night) bad.push(`${w.id}: 配信の無い日にも出る「${w.text}」`);
    }
    return bad;
  },
  pick(d) {
    const bad = [];
    const { pick4, talk4, fits4 } = d.pick;
    const now = { who: "a", day: 100, hour: 12, dow: 2, at: T0, built: [], lv: 1, night: true };
    const rec = () => ({ v: 1, said: {}, met: {}, ev: [] });
    const w = (id, prio, more = {}) => ({ id, who: "any", kind: "trip", prio, text: id, ...more });
    const ask = (pool, r = rec(), o = {}) => pick4(pool, now, r, o)?.id ?? null;
    if (ask([w("low", 30), w("high", 50)]) !== "high") bad.push("優先の高いものが先");
    if (ask([w("plain", 50), w("exact", 50, { when: { band: ["day"], dow: [2] } })]) !== "exact") bad.push("条件の多いものが先");
    if (ask([w("night", 90, { when: { band: ["live"] } }), w("ok", 10)]) !== "ok") bad.push("時刻の合わないものを出した");
    if (ask([w("heard", 90), w("ok", 10)], { ...rec(), said: { heard: 90 } }) !== "ok") bad.push("14日たたずにまた出した");
    if (ask([w("heard", 90), w("ok", 10)], { ...rec(), said: { heard: 86 } }) !== "heard") bad.push("14日たっても出ない");
    if (ask([w("x", 90, { cool: 0 }), w("ok", 10)], { ...rec(), said: { x: 100 } }) !== "ok") bad.push("同じ日に同じ言葉");
    if (ask([w("x", 90), w("y", 90)], { ...rec(), said: { x: 95, y: 97 } }, { must: true }) !== "x") bad.push("全部外れたら、いちばん前に聞いた1本");
    if (ask([w("x", 90)], { ...rec(), said: { x: 95 } }) !== null) bad.push("足す行が、聞いた話で埋まる");
    if (ask([w("p", 90, { once: "g" }), w("ok", 10)], { ...rec(), said: { "1:g": 100 } }) !== "ok") bad.push("組は1日に1本");
    if (fits4(w("b", 1, { when: { built: "z" } }), now, rec()) || !fits4(w("b", 1, { when: { built: "z", lvMin: 2 } }), { ...now, built: ["z"], lv: 2 }, rec())) bad.push("名所・レベルの条件");
    /* 札に触れるのは、当日2人・翌日2人・14日後1人まで。1人は1回 */
    const folk = [...d.pools.keys()].filter((k) => !NPCS.includes(k));
    let r = { ...rec(), ev: [{ k: "trip", arg: "ソフィア", d: 100 }] };
    for (const [day, max] of [[100, 2], [101, 2], [102, 0], [114, 1], [130, 0]]) {
      let n = 0;
      let named = 0;
      for (const who of folk.slice(0, 12)) {
        for (let k = 0; k < 2; k++) {
          const out = talk4(d.pools.get(who), { ...now, who, day, at: T0 + k * 120_000 }, r);
          r = out.rec;
          n += out.words.filter((x) => x.kind === "event").length;
          named += out.args.filter((a) => a === "ソフィア").length;
        }
      }
      if (n !== max || named !== max) bad.push(`札から ${day - 100} 日: ${n} 人が触れた（${max} 人まで）`);
    }
    /* こがした話は、シェフおじだけ・当日だけ */
    for (const [who, pool] of d.pools) {
      const n = pool.filter((x) => x.when?.event === "burned");
      if (who !== "npc-chef" && n.length) bad.push(`${who} がこがした話をする`);
      if (n.some((x) => x.when.phase !== "0")) bad.push("こがした話が翌日も出る");
    }
    /* 続けて話すと 1〜3 → 1〜2 → 2 → 1 → 1。すぐの話しかけ直しは短い1言で、回数を進めない */
    for (const who of [...folk.slice(0, 20), ...NPCS]) {
      let q = rec();
      const got = [];
      for (let k = 0; k < 6; k++) {
        const out = talk4(d.pools.get(who), { ...now, who, at: T0 + k * 120_000 }, q);
        q = out.rec;
        got.push(out.words.length);
        if (k === 1) {
          const again = talk4(d.pools.get(who), { ...now, who, at: T0 + k * 120_000 + 5000 }, q);
          if (again.words.length !== 1 || again.words[0].kind !== "quick" || again.rec.met[who].n !== 2) bad.push(`${who}: すぐの話しかけ直し`);
        }
      }
      const okN = [[1, 3], [1, 2], [2, 2], [1, 1], [1, 1], [1, 1]].every(([a, b], i) => got[i] >= a && got[i] <= b);
      if (!okN) bad.push(`${who}: 行の数 ${got.join("→")}`);
      const next = talk4(d.pools.get(who), { ...now, who, day: 101, at: T0 + DAY }, q);
      if (next.rec.met[who].n !== 1) bad.push(`${who}: 日が替わっても1回目に戻らない`);
    }
    return bad;
  },
  record(d) {
    const bad = [];
    const { parse4, trim4, loadSaid4, saveSaid4, forgetSaid4, noteEv4, arrive4, emptyRec4 } = d.rec;
    const box = (init = {}) => {
      const m = new Map(Object.entries(init));
      return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
    };
    const big = emptyRec4();
    for (let i = 0; i < 900; i++) big.said[`h.morning.kansai.${i}`] = i;
    for (let i = 0; i < 40; i++) big.ev.push({ k: "dish", arg: `とても名前の長い料理の名前その${i}`, d: i, by: ["0:1NLsB-D-jeUxQ3viqwhJu2GkRRXsYXAaQ", "1:1NLsB-D-jeUxQ3viqwhJu2GkRRXsYXAaQ"] });
    for (let i = 0; i < 100; i++) big.met[`1NLsB-D-jeUxQ3viqwhJu2GkRRXsYXA${i}`] = { d: i < 90 ? 10 : 899, n: 3, at: T0 };
    const t = trim4(big, 899);
    const size = new TextEncoder().encode(JSON.stringify(t)).length;
    const keys = Object.values(t.said);
    if (keys.length > 400 || size > 14 * 1024) bad.push(`${keys.length} 件・${size} バイト`);
    if (keys.length < 150 || Math.min(...keys) !== 900 - keys.length) bad.push("古い順に捨てていない");
    if (t.ev.length !== 20 || t.ev[0].d !== 20) bad.push(`札 ${t.ev.length}`);
    if (Object.keys(t.met).length !== 10) bad.push("前の日に会った人が残る");
    for (const raw of [null, "", "{", "[]", "3", '{"v":2,"said":{"a":1}}', '{"v":1,"said":{"a":"x"},"met":{"b":1},"ev":[1,{"k":"zzz","arg":"a","d":1}]}']) {
      const r = parse4(raw);
      if (Object.keys(r.said).length || r.ev.length || Object.keys(r.met).length) bad.push(`壊れた字を読んだ: ${raw}`);
    }
    const back = parse4(JSON.stringify(t));
    if (JSON.stringify(back) !== JSON.stringify(t)) bad.push("書いて読むと変わる");
    /* 利用者ごと */
    const s = box();
    forgetSaid4();
    saveSaid4("u1", { ...emptyRec4(), said: { a: 5 } }, 5, s);
    forgetSaid4();
    if (loadSaid4("u1", s).said.a !== 5 || loadSaid4("u2", s).said.a !== undefined || loadSaid4(null, s).said.a !== undefined) bad.push("利用者が混ざる・戻らない");
    /* 使えない置き場でも会話が出て、ページのあいだは覚えている */
    forgetSaid4();
    const dead = { getItem() { throw new Error("no"); }, setItem() { throw new Error("full"); } };
    const isle = { uid: "u", built: [], lv: 1 };
    const a = say4(VOICES[0].icon, isle, T0, dead);
    const b = say4(VOICES[0].icon, isle, T0 + 5 * 60_000, dead);
    if (!a.length || !b.length || a.some((x) => b.includes(x))) bad.push("使えない置き場で、会話が出ない・同じ話をする");
    forgetSaid4();
    const n = say4(VOICES[0].icon, isle, T0, null);
    if (!n.length) bad.push("置き場が無いと会話が出ない");
    /* 札 */
    let r = noteEv4(emptyRec4(), "trip", "ソフィア", 5);
    r = noteEv4(noteEv4(r, "trip", "ソフィア", 5), "trip", "ソフィア", 7);
    if (r.ev.length !== 1 || r.ev[0].d !== 7) bad.push("同じ街の札が重なる");
    if (arrive4({ ...emptyRec4(), last: 5 }, 7).ev.length || arrive4({ ...emptyRec4(), last: 5 }, 8).ev[0]?.k !== "away" || arrive4(emptyRec4(), 8).ev.length) bad.push("久しぶりの札");
    /* 来た日は、話さなくても書く: 毎日降りるだけ・毎日料理だけの人に「久しぶり」と言わない。3日あいたら言う */
    for (const [name, come] of [["料理だけ", (at, st) => d.say.did4("a", "dish", `料理${at}`, at, st)], ["降りただけ", (at, st) => d.say.land4("a", at, st)]]) {
      forgetSaid4();
      const st = box();
      say4(VOICES[0].icon, { ...isle, uid: "a" }, T0, st);
      for (let k = 1; k <= 4; k++) come(T0 + k * DAY, st);
      say4(VOICES[1].icon, { ...isle, uid: "a" }, T0 + 5 * DAY, st);
      if (loadSaid4("a", st).ev.some((e) => e.k === "away")) bad.push(`毎日${name}の人に「久しぶり」と言う`);
      come(T0 + 9 * DAY, st);
      if (!loadSaid4("a", st).ev.some((e) => e.k === "away")) bad.push(`4日あいたのに「久しぶり」の札が無い（${name}）`);
    }
    /* 名所・旅・久しぶりが、入口から言葉になる */
    for (const [name, before, isle2, re] of [
      ["旅", (st) => did4("e", "trip", "ソフィア", T0, st), isle, /ソフィア|旅/u],
      ["名所", () => {}, { ...isle, built: [{ id: "white-stairs", name: "白い大階段", at: T0 - HOUR }] }, /大階段|名所/u],
    ]) {
      forgetSaid4();
      const st = box();
      before(st);
      const lines = VOICES.slice(0, 3).flatMap((v) => say4(v.icon, { ...isle2, uid: "e" }, T0 + 60_000, st));
      if (!lines.some((x) => re.test(x)) || lines.some((x) => /[{}]/u.test(x))) bad.push(`${name}に誰も気づかない: ${lines.join("／")}`);
    }
    forgetSaid4();
    return bad;
  },
  sim(d) {
    const bad = [];
    for (const built of [1, 3, 8]) {
      const r = simulate(d, { built, days: 14, runs: 60 });
      if (r.again7 > 0.03) bad.push(`名所${built}: 7日の再登場 ${pct(r.again7)}`);
      if (r.again14 > 0.05) bad.push(`名所${built}: 14日の再登場 ${pct(r.again14)}`);
      if (r.guide > 0.15) bad.push(`名所${built}: 案内 ${pct(r.guide)}`);
      if (r.hearsay > 0.25) bad.push(`名所${built}: 伝聞 ${pct(r.hearsay)}`);
      if (r.empty) bad.push(`名所${built}: 空の会話 ${r.empty}`);
      if (r.wrongHour) bad.push(`名所${built}: 時刻に合わないあいさつ ${r.wrongHour}`);
      if (r.sameDay) bad.push(`名所${built}: 同じ日に同じ言葉 ${r.sameDay}`);
      if (r.lines < 1.6) bad.push(`名所${built}: 1回の会話が短い ${r.lines.toFixed(2)} 言`);
    }
    const r = simulate(d, { built: 3, days: 7, runs: 60, npcs: 5 });
    if (r.topicDay) bad.push(`案内役5人と: 同じ日に、同じ出来事を2人から ${r.topicDay}`);
    if (r.topic7 > 0.03) bad.push(`案内役5人と: 7日のうちに聞き直した出来事 ${pct(r.topic7)}`);
    return bad;
  },
  people(d) {
    const bad = [];
    const have = new Map(d.folk.map((f) => [f.icon, f]));
    for (const v of VOICES) if (!have.has(v.icon)) bad.push(`住人の表に無い: ${v.icon.slice(0, 6)}…`);
    if (have.size !== d.folk.length || new Set(d.folk.map((f) => f.no)).size !== d.folk.length) bad.push("同じ人・同じ番号が2つ");
    for (const f of d.folk) if (f.trip.length < 2 || !f.guide || !f.isle) bad.push(`${f.no}: 4本に足りない`);
    for (const [who, pool] of d.pools) if (pool.filter((w) => w.kind === "guide").length > 1) bad.push(`${who}: 案内が2本`);
    for (const t of TONES4) if (!d.folk.some((f) => toneOf4(f.icon) === t)) bad.push(`口調 ${t} の住人がいない`);
    return bad;
  },
};

/* ------------------------------------------------------------------ 模擬 */

const pct = (x) => `${(x * 100).toFixed(1)}%`;

/** 種つきの乱数（mulberry32） */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 島の住人 12 人のうち、毎日5人と1回ずつ話す（3日に1回は旅から帰った日。案内役は `npcs` 人を足す）。
 * 名所は `built` 個。いちばん新しい1つは2〜6日目に建ち、札が付く（ほかは前から建っている）。
 * 再登場は「前の7日（14日）のうちに同じ字を聞いた言葉の割合」。`topic7` は同じ字でなく、同じ出来事（`src`）で数える
 */
function simulate(d, { built, days, runs, perDay = 5, npcs = 0, old = false }) {
  let lines = 0, talks = 0, again7 = 0, again14 = 0, guide = 0, hearsay = 0, empty = 0, wrongHour = 0, sameDay = 0, topic7 = 0, topicDay = 0;
  for (let run = 0; run < runs; run++) {
    const rand = rng(run * 7919 + 1);
    const pickN = (list, n) => {
      const a = [...list];
      const out = [];
      while (out.length < n && a.length) out.push(a.splice(Math.floor(rand() * a.length), 1)[0]);
      return out;
    };
    const folk = pickN(VOICES.map((v) => v.icon), 12);
    let rec = d.rec.emptyRec4();
    const heard = new Map();
    const topics = new Map();
    const plots = PLOTS.slice(0, built);
    const newDay = 1 + Math.floor(rng(run * 104729 + 7)() * 5);
    for (let day = 0; day < days; day++) {
      const hour = [8, 12, 18, 21, 23][Math.floor(rand() * 5)];
      const at = T0 - 12 * HOUR + day * DAY + hour * HOUR;
      const c = clock4(at);
      if (old) resetTalk();
      else if (day % 3 === 1) rec = d.rec.noteEv4(rec, "trip", ["ティラナ", "スコピエ", "ソフィア"][Math.floor(rand() * 3)], c.day);
      const open = old || day >= newDay ? plots : plots.slice(0, built - 1);
      if (!old && day === newDay) rec = d.rec.noteEv4(rec, "built", plots[built - 1].name, c.day);
      const today = new Set();
      for (const who of [...pickN(folk, perDay), ...pickN(NPCS, npcs)]) {
        let words;
        if (old) words = talkLines(who, new Date(at), rand, { built: open.map((p) => p.id), building: false }, false).map((text) => ({ text, kind: "" }));
        else {
          const out = d.pick.talk4(d.pools.get(who), { who, ...c, at, built: open.map((p) => p.id), lv: 5, night: true }, rec);
          rec = d.rec.trim4(out.rec, c.day);
          words = out.words.map((w, i) => ({ ...w, text: d.pick.fill4(w.text, out.args[i]) }));
        }
        talks++;
        if (!words.length) empty++;
        for (const w of words) {
          lines++;
          const last = heard.get(w.text);
          if (last !== undefined && day - last < 7) again7++;
          if (last !== undefined && day - last < 14) again14++;
          if (today.has(w.text)) sameDay++;
          today.add(w.text);
          if (w.src) {
            const t = topics.get(w.src);
            if (t === day) topicDay++;
            if (t !== undefined && day - t < 7) topic7++;
            topics.set(w.src, day);
          }
          heard.set(w.text, day);
          if (w.kind === "guide" || (old && /「[^」]+」/u.test(w.text))) guide++;
          if (HEARSAY.test(w.text)) hearsay++;
          if (hour > 10 && /おはよう/u.test(w.text)) wrongHour++;
        }
      }
    }
  }
  return { again7: again7 / lines, again14: again14 / lines, guide: guide / lines, hearsay: hearsay / lines, lines: lines / talks, empty, wrongHour, sameDay, topic7: topic7 / lines, topicDay };
}

/* ------------------------------------------------------------------ 対照 */

const editPool = (d, who, f) => d.pools.set(who, f(d.pools.get(who)));
const A = VOICES[0].icon;
const CONTROLS = {
  src: (d) => void (d.facts[Object.keys(d.facts)[0]].q = "そんなことは言っていない"),
  length: (d) => editPool(d, A, (p) => p.map((w) => (w.kind === "isle" ? { ...w, text: `${w.text}。もう少しだけ長く話を続けてみるとどうなるやろか` } : w))),
  hearsay: (d) => { for (const [who, p] of d.pools) d.pools.set(who, p.map((w) => (w.kind === "trip" && !who.startsWith("npc-") ? { ...w, text: `橋${w.id.slice(2)}があったらしい` } : w))); },
  voice: (d) => editPool(d, "npc-chef", (p) => p.map((w) => (w.id === "chef.o0" ? { ...w, text: "ぼくは火を見ています" } : w))),
  ban: (d) => editPool(d, A, (p) => p.map((w) => (w.kind === "guide" ? { ...w, text: "「これから」も見てや" } : w))),
  clock: (d) => editPool(d, A, (p) => p.map((w) => (w.kind === "isle" ? { ...w, text: "おはよう。ええ朝やで" } : w))),
  pick: (d) => void (d.pick.pick4 = (pool, now, rec, o) => pool.filter((w) => !o?.skip?.has(w.id) && P.fits4(w, now, rec))[0] ?? null),
  record: (d) => void (d.rec.trim4 = (r) => r),
  sim: (d) => { for (const [who, p] of d.pools) d.pools.set(who, p.filter((w) => w.kind !== "trip" || who.startsWith("npc-")).map((w) => (w.kind === "own" ? { ...w, cool: 1 } : w))); },
  people: (d) => void d.folk.pop(),
  "src:past": (d) => editPool(d, A, (p) => p.map((w) => (w.id === "c.f291" ? { ...w, text: "橋に銅像が20体も立っとったで" } : w))),
  "src:want": (d) => editPool(d, A, (p) => p.map((w) => (w.id === "c.f859" ? { ...w, text: "ツリーが回る乗り物、乗りたいなあ" } : w))),
  "voice:name": (d) => editPool(d, A, (p) => p.map((w) => ({ ...w, text: w.text.replace("あやと、", "あやとさん、") }))),
  "voice:polite": (d) => editPool(d, A, (p) => p.map((w) => (w.id === "c.f291" ? { ...w, text: "橋には、銅像が並んでいます" } : w))),
  "record:did": (d) => void (d.say.did4 = (uid, k, name, at, st) => d.rec.saveSaid4(uid, d.rec.noteEv4(d.rec.loadSaid4(uid, st), k, name, clock4(at).day), clock4(at).day, st)),
  "sim:topic": (d) => { for (const who of NPCS) editPool(d, who, (p) => p.map((w) => (w.src ? { ...w, id: `${who}.${w.src}` } : w))); },
};
/** 1か所の壊しが、筋として一緒に落とす足（使われない出どころが出る・束が縮むなど） */
const WITH = { sim: ["src", "pick", "hearsay"], hearsay: ["src", "sim", "length"], clock: ["sim"], "sim:topic": ["src"] };

function runAll(d) {
  const out = {};
  for (const [k, f] of Object.entries(LEGS)) {
    const bad = f(d);
    if (bad.length) out[k] = bad;
  }
  return out;
}

const broke = process.env.BREAK;
const d0 = pack();
if (broke) {
  if (!CONTROLS[broke]) {
    console.error(`BREAK=${broke} は無い（${Object.keys(CONTROLS).join("・")}）`);
    process.exit(2);
  }
  CONTROLS[broke](d0);
}
const bad = runAll(d0);
for (const k of Object.keys(LEGS)) console.log(`${bad[k] ? "不合格" : "  合格"} ${k}${bad[k] ? `（${bad[k].length}）\n    ${bad[k].slice(0, 12).join("\n    ")}` : ""}`);

const row = (name, r) => console.log(`  ${name}: 7日 ${pct(r.again7)}・14日 ${pct(r.again14)}・案内 ${pct(r.guide)}・伝聞 ${pct(r.hearsay)}・1回 ${r.lines.toFixed(2)} 言・空 ${r.empty}`);
for (const old of [true, false]) console.log(`最初の7日だけ（名所1）: ${old ? "前" : "今"} ${pct(simulate(d0, { built: 1, days: 7, runs: 60, old }).again7)}`);
console.log("模擬（1日5人・住人12人・14日。再登場は、前の7日／14日に同じ字を聞いた言葉の割合）");
for (const b of [1, 3, 8]) {
  row(`前 名所${b}`, simulate(d0, { built: b, days: 14, runs: 60, old: true }));
  row(`今 名所${b}`, simulate(d0, { built: b, days: 14, runs: 60 }));
}
row("今 1日10人＋案内役3人（名所3）", simulate(d0, { built: 3, days: 14, runs: 60, perDay: 10, npcs: 3 }));
const t5 = simulate(d0, { built: 3, days: 7, runs: 60, npcs: 5 });
console.log(`出来事で数える（1日5人＋案内役5人・7日）: 同じ日に2人から ${t5.topicDay} 件・7日のうちに聞き直し ${pct(t5.topic7)}`);
const all = every(d0);
/* 同じ話の口調ちがい・語尾ちがいは、1本に数える */
const count = (...k) => new Set(all.filter(({ w }) => !k.length || k.includes(w.kind)).map(({ w }) => w.id)).size;
console.log(`話 ${count()} 本（旅 ${count("trip", "own")}・島 ${count("isle")}・案内 ${count("guide")}・時刻 ${count("clock")}・気づき ${count("event")}・続けて ${count("again", "bye", "quick")}）・言い方 ${all.length} 通り・出どころ ${Object.keys(d0.facts).length} 件`);

if (process.env.SHOW) {
  S.forgetSaid4();
  const r = rng(3);
  for (let day = 0; day < 3; day++) {
    const at = T0 + day * DAY + [0, 9, -4][day] * HOUR;
    console.log(`\n--- ${day + 1} 日目 ${clock4(at).hour} 時`);
    if (day === 1) did4("show", "trip", "ソフィア", at, null);
    for (const who of [...VOICES.map((v) => v.icon)].sort(() => r() - 0.5).slice(0, 7).concat(NPCS.slice(day, day + 3))) {
      const tag = who.startsWith("npc-") ? who : `住人${FOLK4.find((f) => f.icon === who).no}（${toneOf4(who)}）`;
      console.log(`${tag}: ${say4(who, { uid: "show", built: [{ id: "white-stairs", name: "白い大階段", at: T0 }], lv: 5 }, at + 1000, null).join(" ／ ")}`);
    }
  }
}

let failed = Object.keys(bad).length;
if (!broke) {
  for (const [k, f] of Object.entries(CONTROLS)) {
    const d = pack();
    f(d);
    const got = Object.keys(runAll(d));
    const leg = k.split(":")[0];
    const ok = got.includes(leg) && got.every((x) => x === leg || (WITH[k] ?? []).includes(x));
    if (!ok) failed++;
    console.log(`${ok ? "  対照" : "不合格 対照"} ${k} → ${got.join(",") || "落ちない"}`);
  }
}
console.log(failed ? `不合格 ${failed}` : `合格: 住人と案内役のふだんの一言（10足・対照${Object.keys(CONTROLS).length}本）`);
process.exit(failed ? 1 : 0);
