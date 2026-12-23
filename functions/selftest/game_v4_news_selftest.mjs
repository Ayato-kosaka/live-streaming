/**
 * **島だよりの行**（`functions/src/game/v4/news.ts`）の確かめ。
 *
 *     node functions/selftest/game_v4_news_selftest.mjs
 *
 * 1. kinds   7種類の行（建った・売れた・帰った旅・増えた中身・昨日の配信・1年前の今日・雑談）が、それぞれ作れる
 * 2. order   優先の順で、3行まで。用事のある日に雑談を出さない
 * 3. since   前に来た時刻より後のことだけ。初めての人に、昔の出来事を「新しい」と言わない
 * 4. once    1日1回だけ（読み直し・別の端末で出ない。日本時間の0時で替わる）
 * 5. nobody  人の名前・利用者の番号・島の人数が、答えのどこにも無い
 * 6. pure    同じ入力なら同じ答えで、渡した書類を書き換えない
 * 7. chats   雑談の数が、本文（site の `chat.data.ts`）と同じで、続く日に同じ雑談が出ない
 *
 * 対照: 優先・上限・時刻の境・1日1回・余分な欄の守りを1つずつ外した写しで回し、狙った足だけが落ちることを見る。
 */

import {readFileSync} from "node:fs";
import {join} from "node:path";
import {REPO, build, load} from "./game_harness.mjs";

build();

const H = 3_600_000;
const NOW = Date.parse("2026-12-22T10:00:00+09:00");
const PREV = NOW - 20 * H;
const NAME = "だれかの名前";
const UID = "uid-secret-0001";
const trip = (city, endsAt) => ({city, ride: "bus", startedAt: endsAt - H, endsAt, haul: {}, rare: null, by: NAME});
const life = (trips = {}) => ({uid: UID, trips, name: NAME});
const book = (open = {}) => ({open, people: {total: 7777}, names: [NAME], owner: UID});
const LINE = {text: "橋の上は風が強かったよ", v: "abcdefghijk", t: "0:10:00", date: "2026-12-21", by: NAME};
const MORE = {
  sold: [{key: "dish:a:3", sold: 2, proceeds: 90, buyer: NAME, uid: UID}, {key: "food:b", sold: 1, proceeds: 10}, {key: "food:c", sold: 0, proceeds: 0}],
  fresh: [{id: "recipe:x", at: NOW - H, by: NAME}],
  stream: LINE,
  today: {...LINE, date: "2025-12-22"},
};

/** 足ごとの不合格の文を集める */
function run(M) {
  const bad = {};
  const ng = (leg, why) => (bad[leg] ??= []).push(why);
  const {news4, visit4, NEWS_MAX4, NEWS_CHATS4, NEWS_KINDS4} = M;
  const kinds = (rows) => rows.map((r) => r.kind).join(",");

  const one = {
    built: news4(life(), book({"white-stairs": NOW - H}), PREV, NOW),
    sold: news4(life(), book(), PREV, NOW, {sold: MORE.sold}),
    trip: news4(life({"1": trip("sofia", NOW - H)}), book(), PREV, NOW),
    fresh: news4(life(), book(), PREV, NOW, {fresh: MORE.fresh}),
    stream: news4(life(), book(), PREV, NOW, {stream: LINE}),
    today: news4(life(), book(), PREV, NOW, {today: MORE.today}),
    chat: news4(life(), book(), PREV, NOW),
  };
  for (const k of NEWS_KINDS4) if (kinds(one[k] ?? []) !== k) ng("kinds", `${k}: ${kinds(one[k] ?? [])}`);
  if (one.sold[0].n !== 3 || one.sold[0].coins !== 100 || one.sold[0].id !== "dish:a:3") ng("kinds", "売れた数と額の合計");
  if (one.built[0].landmark !== true) ng("kinds", "名所の印");
  const shop = news4(life(), book({"stove-3": NOW - H}), PREV, NOW);
  if (kinds(shop) !== "built" || shop[0].landmark !== false) ng("kinds", "施設の行");

  const full = news4(life({"1": trip("sofia", NOW - H), "2": trip("tirana", NOW - 2 * H)}), book({"white-stairs": NOW - H}), PREV, NOW, MORE);
  if (kinds(full) !== "built,sold,trip") ng("order", kinds(full));
  if (full.length > NEWS_MAX4 || NEWS_MAX4 !== 3) ng("order", `${full.length} 行`);
  if (full[2] && (full[2].id !== "sofia" || full[2].n !== 2)) ng("order", "いちばん新しい旅と数");
  const light = news4(life(), book(), PREV, NOW, {fresh: MORE.fresh, stream: LINE, today: MORE.today});
  if (kinds(light) !== "fresh,stream,today") ng("order", kinds(light));

  const old = news4(life({"1": trip("sofia", PREV - H), "2": trip("tirana", NOW + H)}), book({"white-stairs": PREV - H}), PREV, NOW, {fresh: [{id: "x", at: PREV - 1}]});
  if (kinds(old) !== "chat") ng("since", `前に来たより古いこと・まだ帰っていない旅: ${kinds(old)}`);
  const newcomer = news4(life(), book({"white-stairs": NOW - H}), null, NOW, {fresh: MORE.fresh});
  if (kinds(newcomer) !== "chat") ng("since", `初めての人: ${kinds(newcomer)}`);
  if (kinds(news4(life(), null, PREV, NOW)) !== "chat") ng("since", "島の書類が無い");

  const v1 = visit4(null, NOW);
  const v2 = visit4(v1.seen, NOW + H);
  const v3 = visit4(v2.seen, Date.parse("2026-12-23T00:00:00+09:00"));
  const v4 = visit4(v1.seen, Date.parse("2026-12-22T23:59:59+09:00"));
  if (!v1.first || v1.seen.prevAt !== null) ng("once", "初めての日");
  if (v2.first || v2.seen.at !== NOW || v4.first) ng("once", "同じ日の2回目");
  if (!v3.first || v3.seen.prevAt !== NOW || v3.seen.day !== "2026-12-23") ng("once", "次の日");

  const all = JSON.stringify([one, full, light]);
  for (const s of [NAME, UID, "7777"]) if (all.includes(s)) ng("nobody", s);

  const a = [life({"1": trip("sofia", NOW - H)}), book({"white-stairs": NOW - H})];
  const before = JSON.stringify([a, MORE]);
  const r1 = JSON.stringify(news4(...a, PREV, NOW, MORE));
  if (r1 !== JSON.stringify(news4(...a, PREV, NOW, MORE)) || before !== JSON.stringify([a, MORE])) ng("pure", "2回目が違う・入力が変わった");

  const text = readFileSync(join(REPO, "site/components/game/v4/words/chat.data.ts"), "utf8");
  const n = JSON.parse(text.slice(text.indexOf("= [") + 2, text.lastIndexOf("]") + 1).replace(/,\s*\]/, "]")).length;
  if (n !== NEWS_CHATS4) ng("chats", `本文 ${n}・数 ${NEWS_CHATS4}`);
  const ids = new Set(Array.from({length: NEWS_CHATS4}, (_, i) => news4(life(), book(), PREV, NOW + i * 24 * H)[0].id));
  if (ids.size !== NEWS_CHATS4) ng("chats", `${NEWS_CHATS4} 日で ${ids.size} 種`);
  return bad;
}

const FILE = "game/v4/news";
const good = run(load(FILE));
let failed = 0;
for (const [leg, why] of Object.entries(good)) {
  failed++;
  console.log(`不合格 ${leg}: ${why.join(" / ")}`);
}

/** 守りを1つ外した写しで、狙った足だけが落ちるか */
const CONTROLS = [
  ["上限を外す", "order", "rows.slice(0, exports.NEWS_MAX4)", "rows"],
  ["初めての人の守りを外す", "since", "prevAt !== null && at > prevAt", "at > (prevAt ?? 0)"],
  ["同じ日の守りを外す", "once", "seen && seen.day === day", "seen && seen.day === day && seen.at === now"],
  ["売れた行を丸ごと写す", "nobody", "id: sold[0].key,", "...sold[0], id: sold[0].key,"],
  ["雑談の番号を止める", "chats", "String(no % exports.NEWS_CHATS4)", "String(0)"],
];
for (const [name, leg, from, to] of CONTROLS) {
  const bad = Object.keys(run(load(FILE, {patches: {[FILE]: [[from, to]]}})));
  const ok = bad.length === 1 && bad[0] === leg;
  if (!ok) failed++;
  console.log(`${ok ? "  対照" : "不合格 対照"} ${name} → ${bad.join(",") || "落ちない"}`);
}
console.log(failed ? `不合格 ${failed}` : "合格: 島だよりの行（7足・対照5本）");
process.exit(failed ? 1 : 0);
