/**
 * **通しのプレイ（`game_play.mjs`・`game_tour.mjs` の `play: true` の動画）の判定の見張り。**
 *
 *   node tools/sprites/game_playthrough_selftest.mjs
 *
 * ブラウザは起こさない。判定の式（目標に着いたか・止まったか・合格か）と、台本・ワークフローの形を見る。
 * **対照**: 合格の行に止まりを1つ足すと不合格になる・待ちを止まりに数えない守りを外すと止まりになる・目標の趣味を1つ欠くと届かない・
 * 料理通りの問いで先に選んでいた重ならない項目は外してから答える・ひらがなだけの重なりでは選ばない・席を選ぶ段とほかの施設は受け持たない・
 * スタミナで断られた店と塔で休みに行く手を外す（`BREAK=tired`）と、その足（「スタミナで断られた」の2つ）だけが落ちる。
 * 帯が指す物語の続きの会話を押す手を外す（`BREAK=leadtalk`）と、その足（「2つ目の街へ旅に出る」の止まり）だけが落ちる。
 * 島民レベルが足りない導入クエストの手順を数えない守りを外す（`BREAK=reach`）と、その足（第6話の待ちの「まだやっていない趣味を1回やる」の止まり）だけが落ちる。
 * デイリーで依頼の施設のボタンだけを押す守りを外す（`BREAK=dailyact`）と、その足（記録 #407 の追記 の止まり）だけが落ちる。
 * 依頼が名指しする対象を見ない形に戻す（`BREAK=dailyon`）と、その足（名指しの採集・料理・食べ歩き）だけが落ちる。
 * 着いたら歩かない守りを外す（`BREAK=dailywalk`）と、その足（着いた所からフレッドの所へ歩く）だけが落ちる。
 * 本物の運転（書き出し・ブラウザ）は Actions の `game_tour.yml` の `play` の仕事で回る。
 * あわせて、受入の巡回の場面の選びかた（`SCENES=accept`・名指しの場面・物語を進める場面の順）と、場面を絞った行の表を見る。
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const { goalReached, floorPassed, shopPick, stepNow, stallOf, bandCovered, freshLine, moveClock, judgePlay, videosFor, bandFits, leadTalk, waitAsks, dailyAim, dailyFits, wrongDish, stoveWaits, seatClock, dailyStray, dailyWalk, bandWaits, levelWaits, loadGame, quizPicks, placeMove, VIDEOS, TUTORIAL, SCENES, STATES, scenesFor, SIDE, summarize, prBody, SEL } = await import("./game_tour.mjs");

let fail = 0;
let n = 0;
const ok = (cond, what) => {
  n += 1;
  if (!cond) {
    fail += 1;
    console.log(`  × ${what}`);
  }
};

/* ---------------------------------------------------------------- 目標 */
const five = { travel: {}, cook: {}, gourmet: {}, photo: {}, pet: {} };
const four = { travel: {}, cook: {}, gourmet: {}, photo: {} };
ok(goalReached("hobbies", { step: "x", hobbies: five, moved: 0 }), "5つの趣味が開けば目標に着く");
const three = { travel: {}, cook: {}, gourmet: {} };
ok(goalReached("hobbies:3", { step: "talk:nextlevel.c5g", hobbies: three, moved: 0 }), "hobbies:3: 3つ目の趣味を選べば着く（PR ごとの合格の線）");
ok(!goalReached("hobbies:3", { step: "choose", hobbies: { travel: {}, cook: {} }, moved: 40 }), "対照: hobbies:3 は、趣味が2つのままなら手順が進んでも着かない");
ok(!goalReached("hobbies", { step: "x", hobbies: three, moved: 0 }), "対照: 長い回（hobbies）は、3つでは着かない");
ok(!goalReached("hobbies", { step: null, hobbies: four, moved: 9 }), "対照: 趣味が1つ欠ければ、物語の手順が尽きても着かない");
ok(goalReached("until:k77:dispatch", { step: "k77:dispatch", hobbies: {}, moved: 3 }), "until: その手順になれば着く");
ok(!goalReached("until:k77:dispatch", { step: "talk:takashi.c2", hobbies: {}, moved: 3 }), "対照: until: ほかの手順では着かない");
ok(goalReached("more:2", { step: "a", hobbies: {}, moved: 2 }) && !goalReached("more:2", { step: "a", hobbies: {}, moved: 1 }), "more: 進んだ数で着く");
ok(goalReached("end", { step: null, hobbies: {}, moved: 0 }) && !goalReached(undefined, { step: "a", hobbies: {}, moved: 0 }), "end: 手順が尽きれば着く");

/* ---------------------------------------------------------------- 止まり（待ちは数えない） */
const clock = { stallSec: 40, waitMaxSec: 300 };
ok(stallOf({ idleMs: 41_000, waitMs: 0, ...clock }) === "idle", "進まないまま 40 秒を超えたら止まり");
ok(stallOf({ idleMs: 1_000, waitMs: 120_000, ...clock }) === null, "画面が待っていると示していた 120 秒は止まりに数えない（待ちのあいだは idle が進まない）");
ok(stallOf({ idleMs: 1_000 + 120_000, waitMs: 0, ...clock }) === "idle", "対照: 同じ 120 秒でも、待ちを示していなければ止まり");
/* 知らせの1行が帯の場所に出ているあいだは、字だけのプレイの「押すものを選べない」に数えない。帯も知らせも無ければ数える */
ok(bandCovered({ band: null, say: "料理ができました。宿の台所で受け取れます" }) === true, "知らせが帯を隠しているあいだは「選べない」に数えない");
ok(bandCovered({ band: null, say: null }) === false, "対照: 帯も知らせも無ければ「選べない」に数える");
ok(bandCovered({ band: { text: "シェフおじと話す" }, say: null }) === false, "対照: 帯が読めているのに押すものが無ければ「選べない」に数える");
/* 数える所は「帯が無いとき」の枝。ここを外すと、決まりがあっても1回も通らない（はじめ、帯が在るときしか来ない所に入れていた） */
const coveredAt = (src) => /\n {4}if \(!band\) \{(?:(?!\n {4}\}).)*?if \(!bandCovered\(s\)\) blind \+= 1;/s.test(src);
const tourSrc = readFileSync(join(here, "game_tour.mjs"), "utf8");
ok(coveredAt(tourSrc), "帯が無いときの枝が、この決まりを通っている");
ok(!coveredAt(tourSrc.replace("if (!bandCovered(s)) blind += 1;", "blind += 1;")), "対照: その枝がそのまま数えれば落ちる");
ok(stallOf({ idleMs: 0, waitMs: 301_000, ...clock }) === "wait", "待ちが明けないまま上限を超えたら止まり");
{
  const seen = new Set();
  ok(freshLine(seen, "talk:chef.c3", "おっ") && freshLine(seen, "talk:chef.c3", "お近づきのしるしに"), "会話が次の台詞へ送られたら、進んだと数える");
  ok(!freshLine(seen, "talk:chef.c3", "おっ") && !freshLine(seen, "talk:chef.c3", null), "対照: 同じ台詞のまま・開き直しただけ・字が無いなら、進んだと数えない");
}

/* ---------------------------------------------------------------- 帯に合うボタンだけ押す */
ok(bandFits("k77:n:cook:40", "トマトを拾う", "トマトを拾う") && !bandFits("k77:n:cook:40", "トマトを拾う", "パプリカを拾う"), "帯が採集の1つなら、その字のボタンだけ押す");
ok(!bandFits("k77:n:cook:40", "宿のみんなに、料理をふるまう", "やってほしいことへ") && bandFits("k77:n:cook:40", "宿のみんなに、料理をふるまう", "宿の台所で料理する"), "対照: 料理の回数のあいだ、島の外の面へ出るボタンは押さない");
ok(bandFits("k77:eat", "オリーブを揺すって、おなかをすかせる", "オリーブを揺する") && !bandFits("k77:eat", "オリーブを揺すって、おなかをすかせる", "トマトを拾う"), "満タンの食べる手順は、揺する・掘るだけ押す");
ok(bandFits("k77:dispatch", "乗り場から、はじめての旅に出る", "旅に出る"), "ほかの手順は帯で絞らない");
ok(bandFits("k77:pick", "乗り場の近くで、落ちているものを拾う", "トマトを拾う"), "対照: 第1話の「拾う」の帯では、どの食材の拾うボタンも押す（帯の字と同じでなくてよい）");
{
  /*
   * 長い回 2026-12-16（版 609dd33c・6134秒）の止まり: 第5話「2つ目の街へ旅に出る」で、行ける街がティラナだけ。帯はレシピ屋で買った
   * 行き先の物語の「タカシおじさんと話す」を指す（`story/now.ts` の `tripLead`）が、いまの手順は導入クエスト（`k77:trip2city`）のまま。
   * 帯と同じ字の「（名前）と話す」は押す。通り道のほかの人・帯と違う人は押さない
   */
  ok(leadTalk("タカシおじさんと話す", "タカシおじさんと話す"), "帯が物語の続きの会話を指すとき、そばに出た同じ字の「タカシおじさんと話す」を押す（長い回 2026-12-16 の第5話の止まり）");
  ok(!leadTalk("タカシおじさんと話す", "フレッドと話す") && !leadTalk("2つ目の街へ旅に出る", "タカシおじさんと話す") && !leadTalk("レシピ屋で行き先を買う", "レシピ屋に入る") && !leadTalk(null, "タカシおじさんと話す"),
    "対照: 帯と違う人・帯が会話でないとき・帯が無いときは、話すボタンを押さない（施設のボタンは actFits のまま）");
  const tour = readFileSync(join(here, "game_tour.mjs"), "utf8");
  ok(tour.includes("if (s.act && !s.actOff && (actFits(now, s.act) || leadTalk(s.band, s.act)) && bandFits(now, s.band, s.act)) {"), "島の決めるボタンを押す判断が、帯の指す物語の続きの会話を通す");
  ok(/\(me\.story\?\.open \?\? \[\]\)\.map\(\(x\) => `\$\{x\.chapter\}:\$\{x\.step\}`\)/.test(tour.slice(tour.indexOf("const sigOf = (me) =>"), tour.indexOf("async function tutorial("))),
    "買った行き先・レシピ・名所の物語の手順が進んだら、メインの手順が同じでも進んだと数える");
}

{
  /*
   * 長い回 2026-12-17（版 4935a1b2・6057秒）の止まり: 第5話を終え、第6話は島民レベル4を待つ（`story.ready` が false・`step` が null）。
   * 口は導入クエストの次の手順「残りの趣味を初めて遊ぶ」（`media2`・段4）を `reachable: false` で返す。帯は始まっているレシピの物語の
   * 「小麦を2つそろえる」。これを「いまの手順」に数えると、デイリー依頼で島民レベルを上げる手（`dailyRound`）に入らずに止まった
   */
  const wait6 = {
    story: { chapter: "c6", ready: false, level: 4, step: null, open: [{ chapter: "recipe:hottarakashi-bread", step: "own:flour:2", until: null }], done: ["c5g"] },
    intro: { done: 13, total: 19, step: { ev: "media2", label: "残りの趣味を初めて遊ぶ", xp: 40, stage: 4, reachable: false, n: 0, need: 1 } },
    resident: { level: 3 },
  };
  ok(stepNow(wait6) === null, `第6話が島民レベルを待つあいだ、進められない導入クエストの手順はいまの手順に数えない（デイリー依頼の手に入る。実際 ${stepNow(wait6)}）`);
  ok(stepNow({ ...wait6, intro: { ...wait6.intro, step: { ...wait6.intro.step, ev: "n:cook:40", stage: 2, reachable: true } } }) === "k77:n:cook:40",
    "対照: いまの島民レベルで進められる導入クエストの手順（第4話の料理の回数）は、いまの手順に数える");
  ok(stepNow({ ...wait6, story: { ...wait6.story, ready: true, step: { chapter: "c6", step: "talk:nextlevel.c6", until: null } } }) === "talk:nextlevel.c6",
    "対照: 第6話が始まっていれば、メインの章の手順を先に数える");
  const tour = readFileSync(join(here, "game_tour.mjs"), "utf8");
  const loop = tour.slice(tour.indexOf("if (t.long && (!now || bandWaits(s.band)) && !s.story && !s.sheet && me?.story) {"));
  ok(/const did = await dailyRound\(t, sec\(\)\);[\s\S]{0,400}?idleFrom = Date\.now\(\);[\s\S]{0,60}?continue;/.test(loop.slice(0, 700)),
    "デイリー依頼の1手のあとは止まりの時計を戻す（章の待ちのあいだの遊ぶ人の手を「進まない」に数えない）");
  ok(waitAsks("暗殺者のパスタを作る・あと40", ["パプリカを拾う", "暗殺者のパスタを作る"]) && waitAsks("じゃがいもを掘る", ["じゃがいもを掘る"]), "待つ帯の補足が、開いた画面のまだの依頼を名前で言えば通す");
  ok(!waitAsks("あと40", ["パプリカを拾う"]) && !waitAsks("トマトを拾う・あと40", ["パプリカを拾う"]) && !waitAsks(null, ["パプリカを拾う"]) && !waitAsks("トマトを拾う", []), "対照: 数だけ・画面に無い依頼・補足が無い・画面が開かないときは通さない");
  const back = tour.indexOf("if (talkNow && x.errand) {");
  ok(back > tour.indexOf("if (talkNow && s.act && !s.actOff && actFits(now, s.act)) {") && back < tour.indexOf("if (t.watch && s.auto && (await watchWalk(t, now, s))) {") && tour.split("x.errand").length === 2,
    "行き方の用事をやめるのは、人と話す手順だけ（ほかの手順でやめると、帯とボタンの食い違いを見逃す。記録 #441）");
  const card = tour.indexOf("const got = s.sheet ? await page.$(`${SEL.got} button.u4-btn`) : null;");
  ok(card > 0 && card < tour.indexOf("const gold = n < 2 ? await goldOf(page) : null;") && !/if \(s\.sheet && daily\) \{\s*(?:\/\*[^*]*\*\/\s*)?const got/.test(tour),
    "受け取った品の札は、デイリーでない手順でも、下の板のボタンより先に押す（記録 #441）");
}

{
  /*
   * 夜の長い回 2026-12-17〜22 と検証の回 50973657784 の空振り: デイリーの採集で並びの先頭の点へ歩いて時間を使い切る・料理で足りない
   * 食材と関係のない点を拾い続ける・素材が無いのに編集所を開き続ける
   */
  const spots = { pick: [[4000, 100], [300, 100], [900, 100]], shake: [[200, 500]] };
  const me = {
    gather: { canShake: true, points: [{ kind: "pick", spot: 0, food: "tomato" }, { kind: "pick", spot: 1, food: "tomato" }, { kind: "pick", spot: 2, food: "honey" }, { kind: "shake", spot: 0, food: "olive" }] },
    cook: { foods: [{ food: "flour", n: 2 }], row: [{ stove: 1, play: null }], recipes: [{ id: "bread", uses: { flour: 2, honey: 1 }, can: 0 }, { id: "far", uses: { saffron: 1 }, can: 0 }] },
    edit: { media: [], busy: [], queue: [], done: { n: 0 } },
  };
  const here0 = { x: 250, y: 100 };
  const at = (task, m = me) => JSON.stringify(dailyAim(m, task, spots, here0)?.at ?? null);
  ok(at({ type: "gather", target: "pick" }) === "[300,120]", "採集のデイリー: いる所にいちばん近い点へ歩く（並びの先頭の遠い点へ行かない）");
  ok(at({ type: "gather", target: "shake" }) === "[200,520]" && at({ type: "gather", target: "shake" }, { ...me, gather: { ...me.gather, canShake: false } }) === "null", "揺する: スタミナがあれば木へ、足りなければいまは行かない");
  ok(at({ type: "cook" }) === "[900,120]", "料理のデイリー: 作れる品が無ければ、採集だけでそろう品の足りない食材の点へ（近くても要らない食材は拾わない）");
  ok(at({ type: "cook" }, { ...me, cook: { ...me.cook, recipes: [{ ...me.cook.recipes[0], can: 1 }] } }) === '"kitchen"', "対照: 作れる品があれば台所へ");
  ok(at({ type: "edit" }) === '"diner"' && at({ type: "edit" }, { ...me, edit: { ...me.edit, media: [{ key: "v:a:1", n: 1 }] } }) === '"edit"' && at({ type: "edit" }, { ...me, edit: { ...me.edit, done: { n: 1 } } }) === '"edit"',
    "編集のデイリー: 素材も仕上がりも無ければ料理通りの店へ、あれば編集所へ");
  /* 名指しの依頼（決定の記録 0126）: いちばん近い点・作れる最初の品のままだと、頼まれた物が1つも進まない */
  ok(at({ type: "gather", target: "pick", on: "m:honey" }) === "[900,120]" && at({ type: "gather", on: "m:olive", verb: "shake" }) === "[200,520]" && at({ type: "gather", on: "m:rice" }) === "null",
    "名指しの採集: 近いトマトを通り越して、頼まれたあまいものの点へ。その食材の点が出ていなければ行かない（BREAK=dailyon の足）");
  {
    const two = { ...me, cook: { ...me.cook, recipes: [{ ...me.cook.recipes[0], id: "soup", uses: { tomato: 1 }, can: 1 }, me.cook.recipes[0]] } };
    ok(at({ type: "cook", on: "d:bread" }, two) === "[900,120]" && at({ type: "cook", on: "d:soup" }, two) === '"kitchen"', "名指しの料理: ほかの品が作れても台所へ行かず、頼まれた料理の足りない食材へ（BREAK=dailyon の足）");
    const shops = [{ at: "shop:burek", spot: "eat:b1", street: "s1" }, { at: "shop:byrek", spot: "eat:b2", street: "s2" }];
    const aim = (on) => dailyAim(me, { type: "dine", on }, spots, here0, shops);
    ok(aim("s:s2")?.at === "eat:b2" && aim("s:s2")?.street === "s2" && aim("s:any")?.at === "diner" && !aim("s:any")?.street, "名指しの食べ歩き: 頼まれた通りの入口へ。どの通りでもよい依頼は料理通りへ（BREAK=dailyon の足）");
  }
  {
    /* 帯の字は画面の関数から取る（字を写しておくと、画面の言い方が替わった日に、島民レベルを待つあいだデイリーを1件もしなくなる。2026-12-23） */
    const { script } = await loadGame();
    ok(levelWaits(script.waitChapterLine("c8", 6)) && script.waitHint(40, "暗殺者のパスタを作る").startsWith("暗殺者のパスタを作る") && !levelWaits(script.waitHint(40, "暗殺者のパスタを作る")) && !levelWaits(script.waitChapterLine("c8", null)) && !levelWaits("暗殺者のパスタを作る"), "島民レベルを待つ帯は、画面の字（waitChapterLine・waitHint）で見分ける");
  }
  ok(bandWaits("川に浮かぶ木の帆船の完成を待つ") && !bandWaits("川に浮かぶ木の帆船の話を聞く"), "いま建てている名所の名前で待つ帯も、名所の待ち");
  ok(bandWaits("島に名所が建つのを待つ") && !bandWaits("料理通りの店へ行く") && !bandWaits(null), "名所が建つのを待つ帯（VS-14）のあいだはデイリーで遊ぶ。ほかの帯では手順を進める");
  ok(readFileSync(join(root, "site/components/game/v4/story/now.ts"), "utf8").includes('LANDMARK_WAIT_BAND = "島に名所が建つのを待つ"'), "名所の待ちの帯の字が、画面の字（now.ts）と同じ");
  const tour = readFileSync(join(here, "game_tour.mjs"), "utf8");
  ok(tour.includes("const at = daily ? `daily${daily.visit}` : now;") && tour.includes("const k = `${at}|${sig}|${s.sheet}`;"), "デイリーで開いた板の「金のボタンは2回まで」は、来るたびに数え直す（前の日の数で板を閉じ続けない）");
}

/* 画面の表は拡張子なしで読み合う（Next の書き方）ので、無ければ `.ts` を足して解く。焼いた JSON は型の印を添える */
const siteHooks = () =>
  registerHooks({
    resolve(spec, ctx, next) {
      const s = spec.startsWith("@/") ? new URL(`../../site/${spec.slice(2)}`, import.meta.url).href : spec;
      try {
        const r = next(s, ctx);
        return r.url.endsWith(".json") ? { ...r, importAttributes: { ...ctx.importAttributes, type: "json" } } : r;
      } catch (e) {
        if (/\.(ts|mjs|json)$/.test(s)) throw e;
        return next(`${s}.ts`, ctx);
      }
    },
  });

{
  /*
   * 長い回 run 51188322880（6071秒「待ちが明けない」。記録 #407 の追記）: 旅の依頼が済んだ乗り場の前で、次の「料理通りで食べる」の道が出る前に
   * 目の前の「乗り場から旅に出る」を押した。食べる依頼は乗り場では済まないので、旅の出発・待ち・受け取りを繰り返した
   */
  const hooks = siteHooks();
  /* `SIGNS4` で、ほかの枝の看板の表を当てて見られる（既定は手元の表） */
  const signs = await import(new URL(process.env.SIGNS4 || "../../site/components/game/v4/signs4.ts", import.meta.url).href);
  const { SPOT_ACT4, TRIP_WAIT_ACT4 } = signs;
  /* 待っている受け取りがあるときの、施設の前の字（`due4.ts`）。依頼の施設のものは、その依頼で押す */
  const { DUE4 } = await import(new URL("due4.ts", new URL(process.env.SIGNS4 || "../../site/components/game/v4/signs4.ts", import.meta.url)).href);
  hooks.deregister();
  /* 飲食店のボタンの字（`world/gourmet/store.ts` の `actWord4`）。店の名前は、店先の看板が出すので、ボタンには入れない */
  const store = readFileSync(join(root, "site/components/game/v4/world/gourmet/store.ts"), "utf8");
  ok(store.includes('(o.resume ? "席にもどる" : o.own ? "入る" : "のぞく")') && !dailyFits("dine", "のぞく"), "飲食店のボタンの字は「席にもどる」「入る」「のぞく」。レシピの無い店の「のぞく」を、食べる依頼のボタンと取り違えない");
  const eats = ["入る", "席にもどる"];
  /* 使うスタミナの数が付いたボタン（「入る ⚡12」）を、数を外して読む。外さない回は、開いている店の前に着いても通り過ぎ、
     「美食家の料理を買って食べる」の筋が止まった（2026-12-25） */
  const tour4 = readFileSync(join(root, "tools/sprites/game_tour.mjs"), "utf8");
  const cost4 = readFileSync(join(root, "site/components/game/v4/screens/place/facility4.tsx"), "utf8");
  ok(!dailyFits("dine", "入る12") && cost4.includes(`className="${SEL.cost.slice(1)}"`) && tour4.split("matches?.(S.cost)").length === 3 && tour4.includes("{ act: SEL.act, cost: SEL.cost, auto:"), "決めるボタンの字は、使うスタミナの数を外して読む（巡回と、字だけのプレイの2か所）");
  ok(eats.length > 0 && eats.every((x) => dailyFits("dine", x)), `デイリー「dine」: 画面の字「${eats.join("・") || "引けない"}」を押す`);
  ok(eats.length > 0 && eats.every((x) => ["cook", "trip", "photo", "edit", "pet", "gather"].every((k) => !dailyFits(k, x))) && Object.values(SPOT_ACT4).every((x) => !dailyFits("dine", x)), "対照: 飲食店のボタンはほかの依頼では押さず、食べる依頼ではほかの施設（売店・レシピ屋に入る）のボタンを押さない");
  ok(eats.filter((x) => x.endsWith("入る")).every((x) => !dailyFits("dine", x.replace("入る", "はいる"))), "対照: 画面の字が替わったら、食べる依頼のボタンに合わなくなる（上の行が落ちる）");
  const home = { cook: "kitchen", trip: "busstop", photo: "tower", edit: "seedShed", pet: "petshop" };
  for (const [type, spot] of Object.entries(home)) {
    ok(dailyFits(type, SPOT_ACT4[spot]), `デイリー「${type}」: 画面の字「${SPOT_ACT4[spot]}」を押す`);
    ok(Object.entries(SPOT_ACT4).every(([id, act]) => id === spot || !dailyFits(type, act)), `対照: デイリー「${type}」は、ほかの施設のボタンを押さない`);
  }
  ok(dailyFits("trip", TRIP_WAIT_ACT4), `デイリー「trip」: 旅に出ているあいだの字「${TRIP_WAIT_ACT4}」を押して、届くまでを待つ`);
  ok(Object.entries({ trip: "trip", dish: "cook", burnt: "cook", edit: "edit", hungry: "pet" }).every(([d, type]) => dailyFits(type, DUE4[d].act)) && dailyFits("gather", "玉ねぎを掘る"), "帰った旅の受け取り・採集のボタンは、その依頼なら押す");
  ok(!dailyFits("dine", "乗り場から旅に出る") && !dailyFits("trip", "話す") && !dailyFits("dine", "フレッドと話す") && !dailyFits("edit", "配信へ") && !dailyFits("dine", null), "食べる依頼で乗り場に入らない（止まった回の形）。話す・島の外へ出るボタンも押さない");
  ok(dailyStray("dine", "busstop") && dailyStray("gather", "diner") && !dailyStray("dine", "diner") && !dailyStray("trip", "busstop") && !dailyStray("trip", null), "依頼と違う施設の画面は閉じる。依頼の施設と、施設でない板は閉じない");
  /* 長い回 2026-12-23（run 51217503136・51217506966）: 着くと行き方の道が消え、帯の相手（フレッド）への「自動で歩く」が出直す */
  const diner = { x: 3730, y: 1685 };
  ok(dailyWalk({ type: "dine", act: eats[0], auto: true, where: diner, at: diner }) === "arrived" && dailyWalk({ type: "gather", act: "話す", auto: true, where: { x: 100, y: 130 }, at: { x: 100, y: 100 } }) === "arrived", "着いていれば、「自動で歩く」が出ていても歩かない（住人の「話す」が先に出ていても）");
  ok(dailyWalk({ type: "cook", act: SPOT_ACT4.kitchen, auto: true, where: { x: 3260, y: 1800 }, at: { x: 3260, y: 1650 } }) === "arrived", "施設のボタンが遠くから出る所（宿の台所）は、依頼のボタンが出ていれば着いたとみる");
  ok(dailyWalk({ type: "dine", act: eats[0], auto: true, where: { x: 1963, y: 1500 }, at: diner }) === "ask" && dailyWalk({ type: "edit", act: null, auto: false, where: diner, at: { x: 5135, y: 2364 } }) === "wait", "対照: 別の通りの店の前では着いたとみず、着いていなければ自分の道を引いて歩く。歩いている途中は見守る");
  /* 待ちの上限を延ばさずに直したことを、見回りの形で見る。旅の残り時間が出続ける乗り場で、1回の見回りを1秒とする */
  const wander = (type) => {
    let waitMs = 0;
    for (let i = 0; i < 2000; i++) {
      if (dailyStray(type, "busstop")) return { why: null, i };
      waitMs += 1000;
      const why = stallOf({ idleMs: 0, waitMs, stallSec: 40, waitMaxSec: 660 });
      if (why) return { why, i };
    }
    return { why: null, i: 2000 };
  };
  ok(wander("dine").why === null && wander("dine").i === 0, "食べる依頼で乗り場が開いたら、旅の残りを待たずに閉じる");
  ok(wander("trip").why === "wait" && wander("trip").i === 660, "対照: 依頼の施設の待ちが本当に明けなければ、上限を超えた所で「待ちが明けない」で落ちる");
  const tour = readFileSync(join(here, "game_tour.mjs"), "utf8");
  const loop = tour.slice(tour.indexOf("async function tutorial(t, goal"), tour.indexOf("t.notes.tutorial = {"));
  const stray = loop.indexOf("if (dailyStray(daily.type,");
  const go = tour.slice(tour.indexOf("async function dailyGo(t, to)"), tour.indexOf("export const dailyStray ="));
  ok(go.indexOf("window[H].route(x)") > 0 && go.indexOf("window[H].route(x)") < go.indexOf("page.click(SEL.auto, { timeout: 3000 })") && go.split("SEL.auto").length === 2, "デイリーの「自動で歩く」は、自分の道を引いた直後にだけ、3秒の上限つきで押す");
  ok(stray > 0 && stray < loop.indexOf('if (daily && s.wait === "残り時間の札")'), "長い回は、残り時間を待つ前に、依頼と違う施設かを見る");
  ok(tour.includes('waitStory: ".st4-isle .st4-left') && tour.includes('waitTime: ".tm4[role=progressbar], .st4-road'), "乗り場の旅の残りを「物語の待ち」と読まない");
}

/* ---------------------------------------------------------------- 選び口が、帯の名指す料理で開くか（記録 #450。パンを焼き続けて止まった回） */
{
  const rows = (on) => ["レーズンくるみパン", "暗殺者のパスタ"].map((name) => ({ name, on: name === on }));
  const bread = rows("レーズンくるみパン");
  const pasta = rows("暗殺者のパスタ");
  const bands = ["暗殺者のパスタを作る", "コンロで、暗殺者のパスタを作る", "宿のみんなに、暗殺者のパスタを作る"];
  ok(bands.every((b) => wrongDish(b, bread) !== null), "帯の名指す料理と違う料理を選んで開いた選び口を、その場で止まりにする");
  ok(bands.every((b) => wrongDish(b, pasta) === null), "対照: 帯の名指す料理で開いていれば、何も言わない");
  ok(wrongDish("チキンのクリームシチューを作る", bread) === null && wrongDish("トマトを拾う", bread) === null && wrongDish(null, bread) === null && wrongDish(bands[0], []) === null, "名指しの料理が並んでいない・帯が料理を名指さない・選び口が開いていないときは見ない");
  const band = { text: "島民レベル4で、第6話へ", hint: "ほったらかしパンを作る・あと720" };
  ok(stoveWaits(null, ["料理する"], false, true) && stoveWaits(null, ["火にかける"], true, true) && stoveWaits(null, ["小麦を拾う"], true, false), "できた料理を掲げて帯が隠れているあいだは、覚えた字で「料理する」を押さず、選び口とも比べない（2026-12-29）");
  ok(!stoveWaits(band, ["料理する"], false, true) && !stoveWaits(band, ["火にかける"], true, true), "対照: 帯が見えていれば待たない（食い違いは、その場で止まりにする）");
  ok(!stoveWaits(null, ["火を見る"], false, true) && !stoveWaits(null, ["料理する", "料理を受け取る"], false, true) && !stoveWaits(null, ["料理する"], false, false), "対照: 帯が隠れていても、火を見る・受け取るは待たない");
}

/* ---------------------------------------------------------------- 撮影を外して撮り直すあいだの時計（2026-12-29 の名所写真家の第8話） */
{
  const seat = (kind, shutter) => ({ p: { place: "tower", shutter }, kind });
  const once = [seat("wait", "off"), seat("shoot", "on"), seat("wait", "off"), seat("close", null)];
  const run = (times, g) => {
    let st = null;
    const fresh = [];
    for (let i = 0; i < times; i++) for (const x of once) fresh.push((st = seatClock(st, x, g(i))).fresh);
    return fresh;
  };
  ok(run(2, () => "a").every(Boolean), "撮影を1回外して登り直し、もう一度撮っているあいだは、段が替わるたびに時計を戻す");
  ok(run(12, () => "a").slice(-20).every((x) => !x), "対照: 物語が進まないまま撮り直しが6回を超えたら、時計を戻さず止まりにする");
  ok(run(12, (i) => String(i)).every(Boolean), "物語が進めば、撮り直しの回数は数え直す");
  const st = seatClock(null, seat("wait", "off"), "a");
  ok(!seatClock(st, seat("wait", "off"), "a").fresh, "対照: 同じ段で動かなければ、時計を戻さない");
}

/* ---------------------------------------------------------------- 動いたかの時計（#1852 の第4話「あまいものを拾う」） */
/* 1秒ごとに見回り、止まりと数えるまでの秒。`step(i)` が i 秒目の足元。stallOf は40秒を「超えたら」なので、最後に時計を戻してから41秒目 */
const stallAt = (step, clock) => {
  let st = { anchor: null, idleFrom: 0 };
  for (let i = 0; i <= 200; i++) {
    const tick = i * 1000;
    st = clock(st, step(i), tick);
    if (stallOf({ idleMs: tick - st.idleFrom, waitMs: 0, stallSec: 40, waitMaxSec: 600 })) return i;
  }
  return null;
};
/* いまの式（起点からの離れ）と、前の式（1回前の見回りからの動き。対照） */
const fromAnchor = (st, w, tick) => moveClock(st, w, tick);
const perTick = () => {
  let last = null;
  return (st, w, tick) => {
    const r = last && w && Math.hypot(w.x - last.x, w.y - last.y) > 24 ? { ...st, idleFrom: tick } : st;
    last = w ?? last;
    return r;
  };
};
const slowWalk = (i) => ({ x: 3260 - Math.min(i, 120) * 20.7, y: 1650 });
ok(stallAt(slowWalk, fromAnchor) === 161, "約21/秒で120秒歩く道のりは、歩いているあいだ止まりにならない（歩き終えて40秒を超えたところで止まり）");
ok(stallAt(slowWalk, perTick()) === 41, "対照: 1回ごとの動きで見る前の式では、同じ歩きが40秒で止まりになる");
ok(stallAt((i) => ({ x: 1601 + (i % 2) * 2, y: 1517 }), fromAnchor) === 41, "その場で2ずつ揺れるだけなら、40秒で止まりになる");
ok(stallAt(() => null, fromAnchor) === 41, "足元が分からないときは時計を戻さない");

/* ---------------------------------------------------------------- 判定 */
const good = () => ({
  ok: true,
  reason: null,
  notes: { tutorial: { stalls: [], runs: [{ goal: "hobbies", reached: true, end: "x" }], waits: {} } },
});
ok(judgePlay(good()).pass, "止まらずに目標に着いた運転は合格");
{
  const r = good();
  r.notes.tutorial.stalls.push({ step: "k77:cook", sec: 132, kind: "idle" });
  r.notes.tutorial.runs[0].reached = false;
  r.ok = true;
  const j = judgePlay(r);
  ok(!j.pass && /止まった/.test(j.why[0]), "対照: 止まりを1つ作ると不合格（赤）");
}
{
  const r = good();
  r.notes.tutorial.runs[0].reached = false;
  ok(!judgePlay(r).pass, "止まりが無くても目標に届かなければ不合格");
}
/* レシピ屋の目当て: 並んでいない品の代わりは、帯が買えと言うときだけ */
{
  const cells = [{ label: "ジョージア風お好み焼き 150コイン" }, { label: "アヒージョ 600コイン" }];
  const bread = { label: "ほったらかしパン 150コイン" };
  const w = { kind: "recipe", name: "ほったらかしパン", bought: false };
  ok(shopPick(w, [...cells, bread], "タカシおじさんと話す") === bread, "レシピ屋: 目当ての品が並んでいれば、それを買う");
  ok(shopPick(w, cells, "タカシおじさんと話す 乗り場にいます") === null, "レシピ屋: 目当ての品がまだ並んでいなければ、寄り道では何も買わない（お好み焼きを買って止まった）");
  ok(shopPick(w, cells, "レシピ屋でレシピを1つ買う") === cells[0] && shopPick(w, [], "レシピ屋でレシピを1つ買う") === null, "レシピ屋: 帯が「レシピを1つ買う」なら、代わりに最初の品を買う");
  ok(shopPick({ kind: "trip", name: "ソフィア", bought: false }, cells, "") === null && shopPick({ ...w, bought: true }, [bread], "") === null && shopPick({ kind: "trip", bought: false }, cells, "") === cells[0], "レシピ屋: 行き先・料理は代わりを買わない・買ったあとは買わない・名前を決めない運転は最初の品");
}
/* 表に出す手順の名前: 品の名前を後から入れる手順（`act` が字でない）も、字で出る（「[object Object]」と書いていた。2026-12-25） */
{
  await loadGame();
  const r = good();
  r.notes.tutorial.runs[0] = { goal: "hobbies:3", reached: false, end: "k77:n:cook:40", floor: "k77:n:cook:40", floorHit: false };
  const why = judgePlay(r).why.join();
  ok(/宿のみんなに/.test(why) && !/object/.test(why), "表の手順の名前が、画面と同じ字で出る");
}
/* 最低の手順: 居る瞬間を見逃しても（作った数がもう足りていて一瞬で済む）、過ぎていれば届いたと数える */
{
  const { aim } = await loadGame();
  const at = (step, done = []) => floorPassed("k77:n:cook:40", step, done, aim.CHAPTER_STEPS);
  ok(at("k77:n:cook:40") && at("open:level") && at(null, ["c1", "c2", "c3", "c4"]), "最低の手順: 入った・同じ章のうしろの手順に居る・章を終えた、のどれでも届いた");
  ok(!at("k77:buyRecipe") && !at("talk:fred.bread") && !at(null, ["c1", "c2", "c3"]) && !at("talk:chef.c3", ["c1", "c2"]), "対照: 手前の手順・ほかの物語の手順・章を終えていないときは、届いていない");
  ok(!floorPassed(undefined, "open:level", ["c4"], aim.CHAPTER_STEPS), "最低の手順を持たない道では、数えない");
}
/* PR ごとの通し（決定の記録 0090 の2つ目の改め）: 上限の時間で3つ目の趣味に届かなくても、最低の手順に入り、止まりが無ければ合格 */
const floorRun = (hit) => {
  const r = good();
  r.notes.tutorial.runs[0] = { goal: "hobbies:3", reached: false, end: "k77:n:cook:40", floor: "k77:n:cook:40", floorHit: hit };
  return r;
};
ok(judgePlay(floorRun(true)).pass, "最低の手順（第4話の料理）に入り、止まらずに上限の時間まで進んだ PR ごとの通しは合格");
{
  const r = floorRun(false);
  r.notes.tutorial.runs[0].end = "k77:cook";
  const j = judgePlay(r);
  ok(!j.pass && /最低の手順/.test(j.why[0]), "対照: 最低の手順に届かないまま上限の時間になれば不合格");
}
{
  const r = floorRun(true);
  r.notes.tutorial.stalls.push({ step: "k77:n:cook:40", sec: 1194, kind: "idle" });
  const j = judgePlay(r);
  ok(!j.pass && /止まった/.test(j.why[0]), "対照: 最低の手順に入っていても、止まりがあれば不合格（第4話の「あまいものを拾う」の止まり）");
}
{
  const r = good();
  r.notes.resume = { before: "k77:dispatch", after: "talk:bird.c1", band: "x", same: false };
  ok(!judgePlay(r).pass, "開き直して続きから始まらなければ不合格");
  r.notes.resume.same = true;
  ok(judgePlay(r).pass, "開き直して続きから始まれば合格");
}
{
  const r = good();
  r.notes.aim = { band: "x", auto: false, act: null, ok: false };
  ok(!judgePlay(r).pass, "既存の人で目的地が出なければ不合格");
}
{
  const r = { ok: false, reason: "「expectAim」で 帯が出ない", notes: {} };
  const j = judgePlay(r);
  ok(!j.pass && j.why[0].includes("帯が出ない"), "操作が「無い」で回し切れなければ不合格（理由を残す）");
}

/* ---------------------------------------------------------------- 施設の画面の中の手（料理通りの店の問い・塔の撮影） */
{
  /* 画面の様子の写し（字は在庫の問い sufllaqe-a4 を手で写したもの。口の正しい項目は渡さない） */
  const HINT = "ハンバーガーの店の名前が出てくるたとえ。ポテトが入っているのがポイント。";
  const OPTS = ["カレーライスにそっくり", "ケバブにマクドナルドのポテトを入れたもの", "お寿司のよう", "口の右半分にビッグマック、左半分にポテト"];
  const ask = (over = {}) => ({ place: "diner", phase: "ask", q: "スフラキのことを、あやとはどうたとえた？", hint: null, hintButton: true, opts: OPTS.map((text) => ({ text, on: false })), ...over });
  /* 遊ぶ人と同じ手で回す: 押した手を画面の様子に写し、ヒント・項目より先の手（こたえる）が出るまで */
  const run = (q0) => {
    let q = q0;
    const seq = [];
    for (let k = 0; k < 20; k++) {
      const m = placeMove(q);
      seq.push(m?.kind ?? "無し");
      if (m?.kind === "hint") q = { ...q, hint: HINT, hintButton: false };
      else if (m?.kind === "toggle") q = { ...q, opts: q.opts.map((o, i) => (i === m.i ? { ...o, on: !o.on } : o)) };
      else break;
    }
    return { q, seq, on: q.opts.map((o) => o.on) };
  };
  ok(placeMove(ask())?.kind === "hint", "料理通りの問い: まずヒントを開いて読む（料理通りの店のヒントは点を引かない）");
  const r = run(ask());
  ok(r.seq.at(-1) === "answer" && JSON.stringify(r.on) === "[false,true,false,true]", `料理通りの問い: ヒントと字の重なる項目（ポテト）を選び、そろったら「こたえる」（${r.seq.join("→")}）`);
  const pre = run(ask({ opts: OPTS.map((text, i) => ({ text, on: i === 0 })) }));
  ok(pre.seq.at(-1) === "answer" && JSON.stringify(pre.on) === "[false,true,false,true]", "対照: 先に選んでいた重ならない項目は外してから答える");
  ok(JSON.stringify(quizPicks(["無料で食べられた", "客は誰も頼んでいなかった"], "白っぽい乳のソースがたっぷり。")) === "[0]", "ヒントと重なる項目が無ければ、はじめの項目を1つ選ぶ（何も選ばずに答えない）");
  ok(JSON.stringify(quizPicks(["お寿司のよう", "おにぎりのよう", "甘いクレープ"], "甘いクレープのようだった")) === "[2]", "対照: ひらがなだけの重なり（「のよう」）では選ばない");
  ok(JSON.stringify(placeMove({ ...ask({ hint: HINT, hintButton: false }), right: [0, 2] })) === JSON.stringify(placeMove(ask({ hint: HINT, hintButton: false }))), "口の正しい項目を渡しても、選ぶ項目は変わらない（画面の字だけで選ぶ）");
  {
    /* 「どれか1つ」の問いを、画面と同じ入れ替わりで最後まで押す（ヒントに重なる項目が2つあっても「これ！」に届く） */
    const run = (one) => {
      let on = -1;
      for (let i = 0; i < 6; i++) {
        const m = placeMove(ask({ phase: "ask", hint: "昨日のパンみたいなチョコのパン", hintButton: false, one, opts: ["チョコのパン", "昨日のパン", "お茶"].map((text, k) => ({ text, on: k === on })) }));
        if (m?.kind === "answer") return true;
        if (m?.kind === "toggle") on = m.i;
      }
      return false;
    };
    ok(run(true), "「どれか1つ」の問いで、ヒントに重なる項目が2つあっても、1つに決めて「これ！」を押す");
    ok(!run(false), "対照: 1つだけ選ぶ問いだと読めなければ、押し替え続けて「これ！」に届かない");
  }
  ok(placeMove(ask({ phase: "review" }))?.kind === "next" && placeMove(ask({ phase: "review", opts: [] }))?.kind === "next", "答え合わせは下のボタン（つぎへ・写真を撮る）");
  ok(placeMove({ place: "diner", phase: "shoot" })?.kind === "snap", "全部答えたら、丸いボタンで料理を撮る（撮った時に食べ終える）");
  ok(placeMove({ place: "diner", phase: "done" })?.kind === "leave" && placeMove({ place: "diner", phase: "wait" })?.kind === "wait", "料理の名前と星が出たら画面を押して店を出る。席に着く途中・写真ができる途中は待つ");
  ok(placeMove({ place: "diner", phase: null }) === null && placeMove({ place: "kitchen" }) === null && placeMove(null) === null, "対照: 席を選ぶ段・ほかの施設は受け持たない（金のボタンの押しかたのまま）");
  ok(placeMove({ place: "tower", shutter: "on" })?.kind === "shoot" && placeMove({ place: "tower", shutter: "off" })?.kind === "wait" && placeMove({ place: "tower", done: true })?.kind === "close" && placeMove({ place: "tower", phase: "climb", shutter: "off" })?.kind === "wait",
    "塔: 「撮る」が出ていれば押す・登る途中と霧が割れるあいだは待つ・1回撮り終えて影の前に戻ったら降りる");
  /* 長い回 2026-12-16 の止まり: 問いの画面で金のボタン（ヒント・こたえる）を2回押して板を閉じた。施設の画面の中の手を先に見る */
  const tour = readFileSync(join(here, "game_tour.mjs"), "utf8");
  const pmAt = tour.indexOf("const pm = placeMove(ps);");
  const goldAt = tour.indexOf("const gold = n < 2 ?");
  ok(pmAt > 0 && goldAt > pmAt, "施設の画面の中の手は、板の金のボタンを2回まで押す決まりより先に見る");
  const reader = tour.slice(tour.indexOf("async function lookPlace("), tour.indexOf("async function pressPlace("));
  ok(reader.length > 100 && !/server|HOOK|__game4|\.right\b|steps/.test(reader), "施設の画面の読み手は、画面の字と押せるかだけを読む（口の答え・確かめの口を読まない）");

  /*
   * 長い回 2026-12-16（版 47b7d75f・4881秒）の止まり: 第5話「選んだ趣味を1回やる」で、料理通りの席の段に「スタミナが足りません」
   * （スタミナ 8・入店 12）が出て「この店に入る」が押せず、板を開けては閉じ続けた。そのときの画面の様子の形（席を選ぶ段・問い無し）
   */
  const tiredDiner = { place: "diner", phase: null, tired: true, q: null, hint: null, hintButton: false, opts: [] };
  ok(placeMove(tiredDiner)?.kind === "rest", "スタミナで断られた料理通りの店: 板を閉じ、そばの休む場所で休んでから戻る（長い回 2026-12-16 の第5話の止まり）");
  const tourSrc = readFileSync(join(root, "tools/sprites/game_tour.mjs"), "utf8");
  ok(
    /p\?\.place !== "diner" && p\?\.place !== "tower"/.test(tourSrc) && tourSrc.split("await seatStep(t)").length === 3,
    "塔の上も、店の席と同じく板が開かない: 2つの回し方が、板の無いときに塔の1手を選ぶ（塔の画面だけを板として読み、字だけの第8話が影の前で30回止まった。2026-12-25）",
  );
  ok(placeMove({ place: "tower", tired: true, done: false, shutter: null })?.kind === "rest", "スタミナで断られた塔（影の前）: 同じく休む場所で休んでから戻る");
  ok(placeMove({ ...tiredDiner, tired: false }) === null && placeMove({ place: "tower", tired: false, shutter: "on" })?.kind === "shoot", "対照: 断られていなければ、塔は撮り、席を選ぶ段は受け持たない（入る・撮るは金のボタンの押しかたのまま）");
  ok(placeMove({ place: "kitchen", tired: true }) === null, "対照: 休みに行くのは入る・撮るでスタミナを使う店と塔だけ（ほかの施設は受け持たない）");
  /* 画面の断りの1行と、読み手の字がそろっているか（画面の字が替わったら、読み手が気づけずにまた止まる） */
  {
    const at4 = (f) => readFileSync(join(root, "site/components/game/v4", f), "utf8");
    const lay = at4("world/gourmet/Layer.tsx");
    const pho = at4("world/photo/Photo4.tsx");
    const weary = at4("world/Weary4.tsx");
    ok(weary.includes("<Tired4") && weary.includes('className="w4-pick w4-weary"'), "Weary4: スタミナが足りない人への帯（Tired4）を、島の上に出す");
    ok(/!o\.resume && !g\.canPay\) \{[\s\S]{0,160}?setWeary\(true\);/.test(lay) && lay.includes("<Weary4 view={view}"), "world/gourmet/: スタミナで断るときに、Weary4 を出す");
    ok(/if \(!this\.p\.canPay\) \{[\s\S]{0,80}?this\.host\.weary\(\);/.test(at4("world/photo/play.ts")) && pho.includes("weary: () => setWeary(true),") && /<Weary4\s/.test(pho), "world/photo/: スタミナで断るときに、Weary4 を出す");
    ok(reader.includes('document.querySelector(".ge-meal")'), "読み手は、島の中の席を見る");
    ok(reader.includes('getAttribute("data-took")') && pho.includes("data-took={took.current}"), "読み手は、撮り終えた回数（data-took）を画面から読む");
  }
  const tired = readFileSync(join(root, "site/components/game/v4/screens/place/facility4.tsx"), "utf8").split("export function Tired4(")[1]?.split("\n}\n")[0] ?? "";
  const line = /className="pl4-foot-line">\{`([^`]*)`\}/.exec(tired)?.[1] ?? "";
  const seen = [4, 0].map((n) => line.replace(/\$\{[^}]*\}/, n ? String(n) : ""));
  const reads = new RegExp(/\.test\(el\.textContent/.test(reader) ? /\/(\^スタミナ[^/]*)\//.exec(reader)?.[1] ?? "(?!)" : "(?!)");
  ok(seen.join() === "スタミナが4足りません,スタミナが足りません" && seen.every((t) => reads.test(t)), `画面の断りの1行（${seen.join("・")}）を、読み手の式（${reads}）が読める`);
  ok(reader.includes(".w4-weary .pl4-foot-line") && !reads.test("スタミナがあと4"), "読み手は、下の1行だけを見て、足りないと言っていない字では休みに行かない");
  const restAt0 = tour.indexOf('if (pm.kind === "rest")');
  ok(restAt0 > pmAt && restAt0 < goldAt, "休みに行く手は、板の金のボタンを2回まで押して閉じる決まりより先に見る");
  const rest = tour.slice(tour.indexOf("async function restNearby("), tour.indexOf("async function advance("));
  const step = tour.match(/export const waitStep = (.+);/);
  const f = step ? new Function(`return ${step[1]}`)() : null;
  ok(f && f("コンロで調理中") <= 2500 && f("残り時間の札") === 20_000 && f(null) === 20_000, "煮えているあいだは、火の合図（数秒）を飛び越えない刻みで時計を進める");
  ok(!/advance\(t, 20_000\)/.test(tour), "待ちの時計を、合図を見ない20秒で直に進める所が無い");
  ok(rest.length > 100 && !/advance\(|server\.|\.patch\(|db\./.test(rest), "休む手は、時計を進めず・書類を書き換えず、画面の操作（歩く・休む場所に近づく）と HUD の字だけで戻す");
}

{
  /* 編集所（第5話「編集所に素材を入れる」）: 素材のマスを選んでから「編集に入れる」（長い回 2026-12-16 の2つ目の止まり） */
  const want = TUTORIAL.picks["k77:enqueue"];
  const room = readFileSync(join(root, "site/components/game/v4/screens/place/EditRoom4.tsx"), "utf8");
  ok(!!want && !want.tab && want.cell !== false && room.includes(`className="u4-grid ${String(want.grid).replace(/^\./, "")}"`), "編集所に素材を入れる手順は、板を開いて素材のマス（EditRoom4 の素材の並び）を選んでから決める");
  ok(room.indexOf('className="u4-grid er4-queue"') > 0 && room.indexOf('className="u4-grid er4-queue"') < room.indexOf('className="u4-grid er4-media"'), "対照: 既定の並び（板の中の最初のマス）では、つぎに編集の列（素材より上）の素材を選んでしまう");
  const tour = readFileSync(join(here, "game_tour.mjs"), "utf8");
  ok(/if \(want\.tab\) \{\n\s+const tabs = await page\.\$\$\(SEL\.tab\);/.test(tour), "タブの無い板（編集所）では、タブを押さない");
}

/* ---------------------------------------------------------------- 台本 */
const byId = Object.fromEntries(VIDEOS.map((v) => [v.id, v]));
ok(byId.play?.play && byId.play.states.join() === "new" && JSON.stringify(byId.play.do) === JSON.stringify([["tutorial", "hobbies:3", "k77:n:cook:40"]]), "play: 新規で、3つ目の趣味を選ぶまで。上限の時間では最低の手順（第4話の料理）まで（決定の記録 0090 の2つ目の改め）");
ok(byId.long?.play && byId.long.long && byId.long.states.join() === "isle1" && JSON.stringify(byId.long.do) === JSON.stringify([["tutorial", "hobbies"]]), "long: 新規（本番と同じく名所が1つ建った島）で、5つの趣味が全部開くまで（日をまたぐ長い回）");
ok(byId.long6?.long && byId.long6.states.join() === "at6" && JSON.stringify(byId.long6.do) === JSON.stringify(byId.long.do), "long6: 長い回の後ろ半分。目標は長い回と同じ");
ok(byId.resume?.play && byId.resume.do.some((o) => o[0] === "reopen") && byId.resume.do[0][1].startsWith("until:"), "resume: 途中まで進めて開き直す");
ok(byId.continue?.play && byId.continue.states.includes("rich") && byId.continue.do[0][0] === "expectAim", "continue: 5つの趣味が開いた人で、帯と目的地を見る");
ok(videosFor("").every((v) => !v.play) && videosFor("all").every((v) => !v.play), "受入の巡回の既定（全部）には通しのプレイを入れない");
ok(videosFor("play,resume,continue").length === 3, "名指しすれば3本とも回す");
ok(!videosFor("play,resume,continue").some((v) => v.long) && videosFor("long").length === 1, "PR ごとの3本に長い回を入れない・名指しすれば長い回だけ回す");
{
  const src = readFileSync(join(here, "game_play.mjs"), "utf8");
  ok(src.includes('MODE === "long" ? "long" : "play,resume,continue"'), "MODE=long で長い回、既定で PR ごとの3本を回す");
  ok(/PLAY_CLOCK \|\|= "1"/.test(src), "通しのプレイは、画面が待ちを示すあいだ時計を進める（PLAY_CLOCK=1）");
}
ok(TUTORIAL.waitMaxSec > 80, "待ちの上限は料理の完成（K-68 の 80 秒）より長い");
{
  /* 話す手順では、名指しの人のボタンを「自動で歩く」より先に押す（そばに着いても「自動で歩く」が残って止まった。2026-12-16） */
  const tour = readFileSync(join(here, "game_tour.mjs"), "utf8");
  const talkAt = tour.indexOf("if (talkNow && s.act && !s.actOff && actFits(now, s.act)) {");
  const autoAt = tour.indexOf("    if (s.auto) {\n      await tap(page, SEL.auto)");
  ok(talkAt > 0 && autoAt > talkAt, "話す手順は、その人の「と話す」を「自動で歩く」より先に押す");
}

/* ---------------------------------------------------------------- 受入の資料の場面（`SCENES=accept`） */
{
  const all = scenesFor("");
  ok(!all.some((x) => x.named) && all.length === SCENES.filter((x) => !x.named).length, "既定（全部）の巡回には、名指しの場面（受入の資料だけ）を入れない");
  ok(scenesFor("none").length === 0, "none で静止画を撮らない（通しのプレイの道具が使う）");
  const acc = scenesFor("accept").map((x) => x.id);
  const want = ["field", "menu", "route", "book", "tile-photo", "npc-bird", "zoom", "cross", "c1-memory", "c1-folk", "c3-cook"];
  ok(want.every((id) => acc.includes(id)), `accept で受入の場面を全部回す（無いもの: ${want.filter((id) => !acc.includes(id)).join("・") || "無し"}）`);
  ok(scenesFor("zoom").length === 1 && scenesFor("zoom")[0].named, "名指しの場面は id でも回せる");
  /* 物語を進める場面は物語の順（`until:` は戻れない）。物語を進める人の置き場は、ほかの状態と分ける */
  const story = SCENES.filter((x) => x.states?.includes("story")).map((x) => x.id);
  ok(JSON.stringify(story) === JSON.stringify(["c1-memory", "c1-folk", "c3-cook"]), `物語を進める場面は物語の順（実際 ${story.join("→")}）`);
  ok(STATES.find((x) => x.id === "story")?.named === true && !STATES.find((x) => x.id === "story")?.from, "物語を進める人は新規の書類から始め、名指しした場面だけを回す");
  const moved = new Set(SIDE.flatMap((x) => (x.env.SCENES === "none" ? [] : x.env.SCENES.split(","))));
  ok(!SCENES.filter((x) => x.named).some((x) => !x.accept && !moved.has(x.id)), "名指しの場面は、どれも受入の指摘の番号を持つか、通しのプレイの仕事（SIDE）が回す");
}
{
  /* 場面を絞った行でも、表が落ちない（2026-12-16 の引き継ぎ: 絞って回すと集計で落ちた） */
  const rows = [
    { kind: "shot", device: "phone", state: "story", scene: "c3-cook", label: "料理", ok: false, missing: true, files: ["x-band.png"], reason: "撮れなかった: signal", jsErrors: 0, consoleErrors: 0, notes: { cook: { dish: "d", firstDishSec: 60, signalAtSec: 50, signals: 1, band: "オリーブを揺する", shots: ["band"] } } },
    { kind: "shot", device: "phone", state: "existing", scene: "cross", label: "地区", ok: true, missing: false, files: ["y.png"], reason: null, jsErrors: 0, consoleErrors: 0, notes: { cross: { from: "a", to: "b", sec: 3, bandHasDistrict: false, say: false, sayHasDistrict: false } } },
    { kind: "context", device: "phone", state: "story", api: { me: 1, act: 1, refused: {}, other: {} }, net404: 0 },
  ];
  let md = "";
  try {
    md = summarize(rows, { date: "d", sha: "s" }) + prBody(rows, { date: "d", sha: "s" });
  } catch (e) {
    md = `落ちた: ${e}`;
  }
  ok(/1品目（d）の長さ 60秒/.test(md) && /帯に地区の名前 無し/.test(md), `場面を絞った行でも表を作り、測ったことを出す（${md.slice(0, 60)}）`);
}

/* ---------------------------------------------------------------- 入口とワークフロー */
{
  const r = spawnSync(process.execPath, [join(here, "game_play.mjs")], { env: { ...process.env, ORIGIN: "" }, encoding: "utf8" });
  ok(r.status === 2, `手元の配りが無ければ 2 で落ちる（実際 ${r.status}）`);
}
{
  const wf = readFileSync(join(root, ".github/workflows/game_tour.yml"), "utf8");
  ok(/node tools\/sprites\/game_play\.mjs/.test(wf), "ワークフローが通しのプレイを回す");
  ok(/tools\/sprites\/game_play\*\.mjs/.test(wf), "通しのプレイの道具を触った PR でも走る");
  ok(/'functions\/src\/game\/v4\/\*\*'/.test(wf), "物語の口（functions の Ver.4）を触った PR でも走る");
  ok(/name: game-play/.test(wf), "録画を成果物 game-play に残す");
  ok(/通しのプレイが止まった/.test(wf), "止まりで赤にする");
  /* 長い回: 毎晩と手で起こしたときだけ（PR では回さない）。巡回と PR ごとの通しは毎晩に回さない */
  const job = (id) => wf.split(/\n  (?=[a-z-]+:\n)/).find((b) => b.startsWith(`${id}:`)) ?? "";
  const long = job("play-long");
  ok(/schedule:\n\s+#[^\n]*\n\s+- cron: '[^']+'/.test(wf), "毎晩の schedule がある");
  ok(/github\.event_name == 'schedule'/.test(long) && /inputs\.long == 'yes'/.test(long) && !/pull_request/.test(long.split("\n")[1] ?? ""), "長い回は毎晩と手で起こしたときだけ（PR では回さない）");
  ok(/MODE: long/.test(long) && /name: game-play-long/.test(long) && /長い回が止まった/.test(long), "長い回は MODE=long で回し、成果物 game-play-long に残し、止まりで赤にする");
  ok(/github\.event_name != 'schedule'/.test(job("tour")) && /github\.event_name == 'workflow_dispatch' && inputs\.play != 'none'/.test(job("play")), "毎晩は巡回と PR ごとの通しを回さない");
}

/* ---------------------------------------------------------------- 画面の字だけで進む通しのプレイ（記録 #398・#399） */
{
  const T = await import("./game_tour.mjs");
  ok(T.textHits("小麦を拾う", "乗り場の近くで、落ちているものを拾う"), "字: 決めるボタンの動詞（拾う）が帯に出れば押す");
  ok(T.textHits("宿の台所に入る", "宿の台所へ行く 印のところまで行くと、続きが始まります"), "字: 建物の名前（台所）が帯に出れば押す");
  ok(T.textHits("市場をのぞく", "市場をのぞく 印のところで「市場をのぞく」を押す"), "字: 市場は、決めるボタンの字がそのまま帯に出る");
  ok(!T.textHits("話す", "案内鳥と話す"), "対照: 住人の「話す」を、案内鳥と話す手順と取り違えない");
  ok(T.textHits("入る", "料理通りで食べて、動画の素材を手に入れる 料理通りで、灯りのついたお店に入る"), "字: 補足が「お店に入る」と言っていれば、飲食店の「入る」を押す");
  ok(!T.textHits("入る", "売店に入る") && !T.textHits("入る", "案内鳥と話す"), "対照: ほかの建物に入る手順・話す手順では、通りがかりの飲食店に入らない");
  ok(!T.textHits("売店に入る", "レシピ屋でレシピを1つ買う"), "対照: 「入る」だけの重なりでは別の建物に入らない");
  ok(!T.textHits("なでる", "迎えた子をなでる") && T.sameWord("なでる", "迎えた子をなでる"), "字: ひらがなだけの名前（なでる）も、帯にそのまま入っていれば押す");
  ok(!T.sameWord("遊ぶ", "迎えた子をなでる") && !T.sameWord("お風呂", "迎えた子をなでる") && !T.sameWord("話す", "案内鳥と話す"), "対照: 帯に無い名前・短い動詞だけでは押さない");
  ok(T.placeIn("宿のみんなに料理をふるまう（宿の台所でできます）", ["宿の台所", "売店", "乗り場"]) === "宿の台所", "字: 帯と補足に出る行き方の場所を読む");
  ok(T.notNear("乗り場の近くで、落ちているものを拾う") === "落ちているものを拾う" && T.placeIn(T.notNear("乗り場の近くで、落ちているものを拾う"), ["宿の台所", "乗り場"]) === null, "字: 「乗り場の近くで」は乗り場ですることではない（乗り場の「旅に出る」を押さない）");
  ok(T.placeIn(T.notNear("乗り場から、はじめての旅に出る"), ["宿の台所", "乗り場"]) === "乗り場", "対照: 乗り場でする手順では、乗り場のボタンを押す");
  ok(T.placeIn("ネクストレベルニキと話す 宿にいます", ["宿の台所", "売店"]) === null, "対照: 行き方に無い所（宿）は場所に読まない");
  const need = T.needsOf("小麦 0/2（売店で買う・拾う）、トマト 1/1（そろった）");
  ok(need.length === 2 && need[0].name === "小麦" && need[0].n === 2 && need[0].at.includes("売店"), `字: 補足の要る品の数を読む（${JSON.stringify(need)}）`);
  ok(!T.needsOf("小麦 0/2（で買う・拾う）")[0].at.includes("売店"), "対照: 補足から売店の名前を外すと、売店で買う品に読めない");
  ok(T.menuNamed("メニューの「クッキング」の図鑑から開けます") === "クッキング" && T.menuNamed("メニューのの図鑑から開けます") === null, "図鑑を開く補足は入口のタイルを名指しし、「クッキング」を外すと名指しが無くなる（BREAK=hint の足）");
  ok(T.leftMs("あと7時間14分") === (7 * 60 + 15) * 60_000, "待ちの板の「あと7時間14分」を、進める時計の長さに読む（一晩の待ちを待ち切る）");
  ok(T.leftMs("あと10分") === 11 * 60_000 && T.leftMs("もうすぐ") === 0, "待ちの板の「あと10分」を読み、残りの無い字は 0（対照）");
  ok(T.menuNamed("メニューの「持ち物」から食べられます") === "持ち物", "字: 補足が名指しするメニューのタイル");
  /* 島クエストの板 */
  const row = { kind: "stove", now: 2, max: 4, next: 4, have: 30, need: 120 };
  ok(T.questBad({ now: 2, max: 4, next: "3台目と4台目のコンロ", have: 30, need: 120 }, row).length === 0, "板: 口の数と同じなら合う");
  ok(T.questBad({ now: 2, max: 4, next: "4台目のコンロ", have: 30, need: 120 }, row).length === 1, "対照: 次が「4台目」だけ（3台目を飛ばす。2026-12-21 の指摘）なら合わない");
  {
    const land = { kind: "landmark", now: 1, max: 23, next: 2, have: 0, need: 0 };
    const plots = [{ id: "a", name: "帆船", have: 512, need: 750 }, { id: "b", name: "食堂", have: 1700, need: 1650 }];
    const seen = (over = {}) => ({ now: 1, max: 23, next: null, have: null, need: null, plots: [{ id: "a", art: true, have: 512, need: 750, ...over }, { id: "b", art: true, have: 1650, need: 1650 }] });
    ok(T.questBad(seen(), land, plots).length === 0 && T.questBad(seen({ have: 520 }), land, plots).length === 0, "名所の板: 同時に建てている軒ごとに絵と進みが出て、自分の分を先に重ねた値（口より多い）も合う");
    ok(T.questBad(seen({ have: 500 }), land, plots).length === 1 && T.questBad(seen({ art: false }), land, plots).length === 1 && T.questBad({ ...seen(), plots: seen().plots.slice(0, 1) }, land, plots).length === 1, "対照: 進みが口より戻る・絵が無い・1軒しか並ばない、のどれでも合わない");
  }
  ok(T.questBad({ now: 3, max: 4, next: "3台目と4台目のコンロ", have: 30, need: 120 }, row).length >= 1, "対照: いまの数を1つずらすと合わない（BREAK=quest の足）");
  ok(T.questBad({ now: 1, max: 2, next: "2つ目の旅", have: 0, need: 120 }, { kind: "tripSlot", now: 1, max: 2, next: 2, have: 18, need: 120 }).length === 1, "対照: 島の進みの帯が 0 のまま（口は 18。旅歩きの島クエストが進まない指摘）なら合わない");
  /* 判定 */
  const good = { route: "recipe", reached: true, stalls: [], cut: [], quests: [{ stage: "はじめ", board: "x", bad: [] }] };
  ok(T.judgeText(good).length === 0, "判定: 着いて止まりが無ければ合格");
  ok(T.judgeText({ ...good, stalls: [{ sec: 40, why: "画面の字から押すものを選べない", band: "売店に寄る" }] }).length === 1, "対照: 止まりが1つあれば不合格");
  ok(T.judgeText({ ...good, cut: ["トマト 1/…"] }).length === 1, "対照: 補足が押しても全部読めなければ不合格");
  ok(T.judgeText({ ...good, quests: [{ stage: "第3話", board: "宿の台所のコンロ", bad: ["いまの数が 3（口は 2）"] }] }).length === 1, "対照: 板の数が合わなければ不合格");
  ok(T.judgeText({ ...good, reached: false }).length === 1, "対照: 目標に届かなければ不合格");
  const tv = T.VIDEOS.filter((v) => v.id.startsWith("text-"));
  ok(tv.length === Object.keys(T.TEXT_ROUTES).length && tv.length === 13 && T.TEXT_ROUTES.dish && tv.every((v) => v.play) && T.videosFor("").every((v) => !v.id.startsWith("text-")), "字のプレイの13の道（PR の4つと、長い回の名所写真家・名所の待ちと、寄り道の5つと、第8話・第9話だけの道）は通しのプレイとして名指しでだけ回る");
  /* 長い回のチュートリアルは、本番と同じく名所が1つ建った島から始める（名所が無い島では、撮る手順が名所が建つまで進まない。VS-14） */
  const isle = T.STATES.find((x) => x.id === "isle1");
  ok(!!isle?.seed && ["text-tutorial", "text-tutorial-photo"].every((id) => T.VIDEOS.find((v) => v.id === id)?.states?.[0] === "isle1"), "チュートリアルの2つの道は、名所が1つ建った島（isle1）から始める");
  ok(T.TEXT_ROUTES.tutorial.hobby === "美食家" && T.TEXT_ROUTES["tutorial-photo"].hobby === "名所写真家" && T.TEXT_ROUTES["photo-wait"].waitHint.test("島のみんなで名所を建てています。建つと撮れます"), "長い回の道が、美食家・名所写真家を選び、名所の待ちの補足を合格の印にする");
  ok(!T.TEXT_ROUTES["photo-wait"].waitHint.test("展望の塔でできます"), "対照: 待ちを言わない補足（「展望の塔でできます」）では名所の待ちの道は合格しない");
  {
    /* 新しく始めた人の通しの終点は、骨組みのメインの最後の話（話を足したのに、毎晩の通しが前の話で終わると、足した話を誰も通さない） */
    const hooks = siteHooks();
    const { CHAPTER_STEPS } = await import(new URL("../../site/components/game/v4/story/aim.ts", import.meta.url).href);
    hooks.deregister();
    /* 島民レベルの待ちの帯は、画面が作る字そのもので読めること（#1977。字を替えた PR が、毎晩の回まで気づかなかった） */
    const h2 = siteHooks();
    const { waitChapterLine, waitChooseLine } = await import(new URL("../../site/components/game/v4/story/script.ts", import.meta.url).href);
    h2.deregister();
    ok([waitChapterLine("c8", 6), waitChooseLine(3)].every((x) => T.levelWaits(x)), `島民レベルの待ちの帯を、画面の字（「${waitChapterLine("c8", 6)}」）で読む`);
    ok(![waitChapterLine("c8", null), "島民レベルを開く", "コンロで料理を作る"].some((x) => T.levelWaits(x)), "対照: 待ちでない帯は、島民レベルの待ちと読まない");
    const last = `c${Math.max(...Object.keys(CHAPTER_STEPS).filter((x) => x[0] === "c" && x[1] >= "0" && x[1] <= "9").map((x) => parseInt(x.slice(1), 10)))}`;
    ok(!!last && ["tutorial", "tutorial-photo", `chapter${last?.slice(1)}`].every((r) => T.TEXT_ROUTES[r]?.goal === last), `長い回の2つの道と、最後の話だけの道の終点が、メインの最後の話（${last}）`);
    const wait = T.STATES.find((x) => x.id === "after7");
    ok(!!wait?.seed && !!wait?.patch && T.TEXT_ROUTES.chapter8?.daily && T.VIDEOS.find((v) => v.id === "text-chapter8")?.states?.[0] === "after7", "第8話だけの道は、第8話が開くのを待つ帯から始める");
    const wait9 = T.STATES.find((x) => x.id === "after8");
    ok(!!wait9?.seed && !!wait9?.patch && T.TEXT_ROUTES.chapter9?.daily && T.VIDEOS.find((v) => v.id === "text-chapter9")?.states?.[0] === "after8", "第9話だけの道は、第9話が開くのを待つ帯から始める");
  }
  ok(T.STATES.some((x) => x.id === "reset" && x.named), "一般公開の戻しのあとの人（reset）で始める");
  const wf = readFileSync(join(root, ".github/workflows/game_tour.yml"), "utf8");
  const job = wf.split(/\n  (?=[a-z-]+:\n)/).find((b) => b.startsWith("text-play:")) ?? "";
  ok(/node tools\/sprites\/game_textplay\.mjs/.test(job) && /pull_request/.test(job) && /字だけのプレイが止まった/.test(job), "ワークフローが PR ごとに字だけのプレイを回し、止まりで赤にする");
}

{
  /* 巡回のチュートリアルの止まり（スマホ・新規の第2話「タカシおじさんと話す」。run 50970570428。記録 #405） */
  const T = await import(new URL("./game_tour.mjs", import.meta.url).href);
  const stall = { sec: 163, step: "talk:takashi.c2end", act: "乗り場から旅に出る", assisted: true };
  const row = (x) => ({ kind: "video", device: "phone", state: "new", scene: "tutorial", notes: { tutorial: { stalls: x } } });
  ok(T.tourStalls([row([]), row([stall])]).length === 1, "巡回のチュートリアルが1つでも止まれば数える（手助けで先へ進めた止まりも）");
  ok(T.tourStalls([row([]), { kind: "shot", notes: {} }, { ...row([stall]), play: { pass: false } }]).length === 0, "対照: 止まらない回・チュートリアルの無い行・通しのプレイの行（別に数える）は数えない");
  const tour = readFileSync(join(here, "game_tour.mjs"), "utf8");
  ok(/if \(stuck\.length\) process\.exitCode = 1;/.test(tour), "巡回のチュートリアルの止まりを終了コード 1 にする");
  const loop = tour.slice(tour.indexOf("async function tutorial(t, goal"), tour.indexOf("t.notes.tutorial = {"));
  ok(!/page\.click\(SEL\.(auto|act|storyGo)\)/.test(loop) && /const tap = \(page, sel\) => page\.click\(sel, \{ timeout: 3000 \}\)/.test(tour), "チュートリアルの押しには上限の秒を付ける（祝いの札が上に出たあいだ、30秒 押せずに待たない）");
  ok(/if \(\/出発\/\.test\(gold\.text\)\) departed = rk;/.test(tour) && /sh\.title === "乗り場" && departed && departed === rk/.test(tour), "字だけのプレイは、旅に出したら乗り場の板を閉じて帯を読み直す（受け取りと出発を繰り返さない）");
  ok(/p === "\/game\/island" && req\.method\(\) === "GET" && !state\.noIsland/.test(tour), "撮影の台は、島の開きの口（建った名所）を置き場の書類から返す");
  ok(tour.includes("return { at: G.aim.standOf(who), side: spotOf(G, `npc:${who}`)"), "手助けは相手の立ち位置そのものへ引く（横の点へ引くと、話せる近さの外で止まる）");
}

{
  /* 静止画の失敗・撮り直し・字の重なり（記録 #432。同じ2場面の失敗が、緑のまま何日も見過ごされた） */
  const T = await import(new URL("./game_tour.mjs", import.meta.url).href);
  const shot = (o) => ({ kind: "shot", device: "pc", state: "new", scene: "npc-folk", ok: true, missing: false, reason: null, ...o });
  ok(T.shotFails([shot(), shot({ ok: false, reason: "失敗: 時間切れ" })]).length === 1, "静止画の「失敗」が1つでもあれば数える");
  ok(T.shotFails([shot({ ok: false, missing: true, reason: "決めるボタンに「話す」が出ない" })]).length === 0, "対照: 画面に無いもの（受入の材料）は、赤に数えない");
  ok(T.shotFails([shot(), { kind: "video", ok: false }, { kind: "context" }]).length === 0, "対照: 撮れた画・動画・文脈の行は数えない");
  const again = [shot({ retried: "失敗: 時間切れ" })];
  ok(T.shotFails(again).length === 0 && T.retakes(again).length === 1 && T.retakes([shot(), shot({ ok: false, retried: "x" })]).length === 0, "撮り直して撮れたものは赤にせず、名前だけ出す");
  const tour = readFileSync(join(here, "game_tour.mjs"), "utf8");
  ok(/const failed = shotFails\(rows\);[\s\S]{0,140}?if \(failed\.length\) process\.exitCode = 1;/.test(tour), "静止画の失敗を終了コード 1 にする");
  ok(tour.includes("throw t.notes.folk ? new Error(why) : new Missing(why);") && /if \(row\.ok \|\| row\.missing\) break;/.test(tour), "住人と話せないのは「無い」でなく失敗");
  ok(tour.includes("take < (sc.own ? 1 : 2)"), "撮り直しは1回まで。表紙は撮り直さない");

  /* 重なりの見張りを、箱の置き場だけを持つ見せかけの画面で回す */
  const run = (els) => {
    const told = [];
    let tick = null;
    const g = globalThis;
    const keep = { document: g.document, window: g.window, getComputedStyle: g.getComputedStyle, setInterval: g.setInterval };
    const node = ([x, y, w, h], o) => ({ parentElement: null, offsetWidth: o.full ?? w, op: o.op ?? 1, contains: (x) => !o.behind && x === "front", checkVisibility: () => !o.hidden, getBoundingClientRect: () => ({ left: x, top: y, right: x + w, bottom: y + h, width: w, height: h }) });
    try {
      g.document = { elementFromPoint: () => (Object.values(els).some((e) => e[1]?.behind) ? { closest: () => null } : "front"), querySelectorAll: (s) => (els[s] ? [node(els[s][0], els[s][1] ?? {})] : []) };
      g.window = { __tourLap: (x) => told.push(x) };
      g.getComputedStyle = (e) => ({ opacity: String(e.op) });
      g.setInterval = (f) => (tick = f);
      T.lapWatch([T.LAP_MOVERS, T.LAP_FIXED]);
      tick();
      const once = told.length;
      tick();
      tick();
      return { once, told };
    } finally {
      Object.assign(g, keep);
    }
  };
  const tip = [[464, 72, 416, 66]];
  const hit = run({ ".gm-toast-in": [[602, 96, 78, 36]], ".st4-tip .st4-bubble": tip });
  ok(hit.once === 0 && hit.told.length === 1 && hit.told[0].startsWith("コインの +N × 案内鳥の1行"), `コインの +N が案内鳥の1行に重なる置き場（直す前の PC の実測）を1回だけ知らせる（${hit.told.join("・")}）`);
  ok(run({ ".gm-toast-in": [[602, 146, 78, 36]], ".st4-tip .st4-bubble": tip }).told.length === 0, "対照: 1行の下に出ていれば知らせない");
  const look = [0, 64, 72, 92];
  ok(run({ ".u4-notice": [[16, 66, 300, 52]], ".gi-look": [look] }).told.length === 1 && run({ ".u4-notice": [[16, 66, 300, 52]], ".gi-look": [look, { behind: true }] }).told.length === 0, "いつも出ている部品への重なりを知らせ、開いた板の後ろの部品は数えない");
  ok(run({ ".gm-toast-in": [[602, 96, 78, 36], { op: 0.2 }], ".st4-tip .st4-bubble": tip }).told.length === 0 && run({ ".gm-toast-in": [[602, 96, 78, 36], { hidden: true }], ".st4-tip .st4-bubble": tip }).told.length === 0, "対照: うすくなった字・隠れている字は数えない");
}

console.log(`game_playthrough_selftest: ${n - fail} / ${n} 通った`);
process.exit(fail ? 1 : 0);
