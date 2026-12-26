/**
 * **「今夜の配信」と予定表が、分からないことを言わず、机と YouTube の順に従うか。**（決定の記録 0146・`docs/spec/model.md` M-36）
 *
 *     node site/selftest/schedule_selftest.mjs
 *
 * 見ているもの: 重ねる強さ（予約枠 → 机 → 焼き込み → いつも）／夜の境目が朝5時／口が落ちた日に「配信中」「終わり」と言わない／
 * 休みの日の「つぎ」／ふつうの日のまとめ／インドの企画の食数が字に出ない／表紙の字（`wordsOf`）が状態と合う。
 * 表と滞在は、日が過ぎても落ちないように、この中で作ったもので当てる
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loader } from "./tsload.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const load = loader();
const S = load(join(SITE, "lib/schedule.ts"));
const T = load(join(SITE, "components/home/Tonight.tsx"));
const { scheduleEvents } = load(join(SITE, "lib/scheduleEvents.ts"));
const { STREAM_PLANS } = load(join(SITE, "content/streamPlans.ts"));

let bad = 0;
const ok = (name, good, why = "") => {
  if (!good) bad++;
  console.log(`  ${good ? "ok  " : "NG  "} ${name}${good || !why ? "" : ` — ${typeof why === "string" ? why : JSON.stringify(why)}`}`);
};

/** 日本時間の時刻 */
const jst = (s) => new Date(`${s}:00+09:00`);
const none = { known: true, live: null, booked: [], last: null, plans: [] };
const plan = (date, kind, at = "", title = "", note = "") => ({ date, kind, at, title, note });
const baked = [{ date: "2027-03-31", at: "22:00", title: "記念の配信" }];
const night = (d, api = none) => S.nightPlan(d, api, baked);

ok("夜の境目は朝5時（4:59 はきのうの夜・5:00 はきょう）", S.nightOf(jst("2027-03-02T04:59")) === "2027-03-01" && S.nightOf(jst("2027-03-02T05:00")) === "2027-03-02");
ok("深夜1時に始まる回は、日をまたいだ先の瞬間", S.startOf("2027-03-01", "01:00") === +jst("2027-03-02T01:00"));
ok("時刻は人の言うとおりに読む", ["22:00", "20:30", "17:30", "12:00", "00:30", "09:05"].map(S.clockWord).join() === "夜10時,夜8時半,夕方5時半,昼12時,深夜0時半,朝9時5分", ["22:00", "20:30", "17:30", "12:00", "00:30", "09:05"].map(S.clockWord).join());

const u = night("2027-03-02");
ok("何も入れていない日は、夜10時ごろ", u.kind === "live" && u.usual && S.timeWord(u) === "夜10時ごろ", u);
const b = night("2027-03-31");
ok("焼き込みの日は、時刻が決まっている（ごろを付けない）", !b.usual && S.timeWord(b) === "夜10時" && b.title === "記念の配信", b);
const d = night("2027-03-31", { ...none, plans: [plan("2027-03-31", "live", "20:00")] });
ok("机の時刻が、焼き込みより強い。題は残る", d.at === "20:00" && d.title === "記念の配信", d);
const r0 = night("2027-03-31", { ...none, plans: [plan("2027-03-31", "rest")] });
ok("机で休みにした日は、焼き込みの題も時刻も言わない", r0.kind === "rest" && !r0.at && !r0.title, r0);
const y = night("2027-03-31", { ...none, plans: [plan("2027-03-31", "rest")], booked: [{ id: "vid", title: "x", at: "2027-03-31T10:30:00Z" }] });
ok("YouTube の予約枠が、机の休みより強い", y.kind === "live" && y.at === "19:30" && y.video === "vid", y);
ok("移動の日は、決めるまで時刻を言わない", night("2027-03-02", { ...none, plans: [plan("2027-03-02", "move")] }).at === null);

const at = (t, api = none) => S.tonight(jst(t), api, baked);
ok("始まる前は、残りの分", at("2027-03-02T19:00").state === "before" && at("2027-03-02T19:00").mins === 180);
ok("配信中は YouTube が言ったときだけ。動画へ直に", (() => { const x = at("2027-03-02T19:00", { ...none, live: { id: "L", title: "", at: "" } }); return x.state === "live" && x.video === "L"; })());
ok("22時を過ぎても始まっていなければ「まもなく」", at("2027-03-02T22:20").state === "soon");
ok("口が落ちた日は、22時を過ぎても「まもなく」「終わり」と言わない", ["2027-03-02T22:20", "2027-03-03T01:00"].every((t) => S.tonight(jst(t), null, baked).state === "before"));
const last = { id: "E", title: "", at: "2027-03-02T13:00:00Z", endedAt: "2027-03-02T15:30:00Z" };
const af = at("2027-03-03T01:00", { ...none, last });
ok("終わったら「さっきの配信」と、つぎの夜", af.state === "after" && af.video === "E" && af.next?.date === "2027-03-03", af);
ok("朝5時を過ぎたら、つぎの夜の案内に替わる", at("2027-03-03T05:01", { ...none, last }).state === "before");
const wa = (t) => T.wordsOf(at(t, { ...none, last }), jst(t)).title.join("");
ok("0時を過ぎたら「あした」と言わない（1日先に読まれる）", wa("2027-03-02T23:50") === "つぎはあした 夜10時ごろ" && wa("2027-03-03T01:00") === "つぎは3/3(水) 夜10時ごろ", [wa("2027-03-02T23:50"), wa("2027-03-03T01:00")]);
const rs = at("2027-03-02T12:00", { ...none, plans: [plan("2027-03-02", "rest"), plan("2027-03-03", "rest")] });
ok("2日つづく休みは、つぎに配信のある夜を言う", rs.state === "rest" && rs.next?.date === "2027-03-04", rs);

const w = (x, t) => T.wordsOf(x, t ? jst(t) : null);
const idle = w({ state: "idle", night: null, mins: null, video: null, next: null });
ok("焼いた HTML は、日にも時計にも頼らない字", idle.tag === "毎晩10時ごろから" && idle.go === "今夜の配信を見る", idle);
const wb = w(at("2027-03-02T19:00"), "2027-03-02T19:00");
ok("ふつうの夜の札", wb.tag === "今夜10時ごろから" && wb.more === "あと約3時間" && wb.href.endsWith("/live"), wb);
const wl = w(at("2027-03-02T23:00", { ...none, live: { id: "L", title: "", at: "" } }), "2027-03-02T23:00");
ok("配信中の札は、動画へ", wl.hot && wl.tag === "いま配信中" && wl.href.endsWith("watch?v=L"), wl);
const wr = w(rs, "2027-03-02T12:00");
ok("休みの札は、これまでの配信へ。つぎを言う", wr.tag === "今夜はお休み" && wr.title.join("").startsWith("つぎは3/4(木) 夜10時ごろ") && /youtube\.com\/channel\/.+\/streams$/.test(wr.href), wr);
const wm = at("2027-03-02T12:00", { ...none, plans: [plan("2027-03-02", "move")] });
ok("移動の日の札は、時刻を言わない", !/時(?!刻)/.test(w(wm, "2027-03-02T12:00").tag + (w(wm, "2027-03-02T12:00").more ?? "")), w(wm, "2027-03-02T12:00"));
ok("時刻を過ぎて、始まったか分からない日は「あと」を言わない", w(S.tonight(jst("2027-03-02T22:20"), null, baked), "2027-03-02T22:20").more === undefined);
ok("夕方に始まる日は「今日の夕方」", w(at("2027-03-02T12:00", { ...none, plans: [plan("2027-03-02", "live", "17:00")] }), "2027-03-02T12:00").tag === "今日の夕方5時から");

const stays = [{ country: "albania", from: "2027-02-01", to: "2027-03-05", cities: ["シュコドラ"] }, { country: "greece", from: "2027-03-05", to: null, cities: ["アテネ"] }];
const ag = (api = none, ev = []) => S.agenda(jst("2027-03-02T12:00"), api, ev, baked, stays);
const a0 = ag();
ok("今夜は1行。ふつうの日はまとめる。着く日は分ける", a0[0].today && a0[0].from === a0[0].to && a0.some((r) => r.from !== r.to) && a0.find((r) => r.from === "2027-03-05")?.arrive, a0);
ok("先の題のある回も出る（29日先）", a0.at(-1).title === "記念の配信");
ok("8日より先の、ふつうの日は出さない", a0.every((r) => r.title || r.arrive || r.from <= S.dayAfter("2027-03-02", S.NEAR)));
const a1 = ag({ ...none, plans: [plan("2027-03-03", "rest"), plan("2027-03-20", "live", "18:00")] });
ok("休みと時刻の変更は、まとめずに1行ずつ", a1.find((r) => r.from === "2027-03-03")?.kind === "rest" && a1.find((r) => r.from === "2027-03-20")?.time === "夕方6時", a1);
ok("時刻の変わる日に「早い・遅い」の印。ふつうの日・22時の回・数分のずれには付けない", a1.find((r) => r.from === "2027-03-20")?.shift === "early" && ag({ ...none, plans: [plan("2027-03-03", "live", "00:30")] })[1].shift === "late" && ag({ ...none, plans: [plan("2027-03-03", "live", "22:05")] })[1].shift === null && a0.every((r) => r.shift === null));
const a2 = ag(none, [{ date: "2027-03-10", until: "2027-03-25", title: "企画", href: "/x" }]);
ok("企画は、始まる日に1行だけ", a2.filter((r) => r.title === "企画").length === 1 && a2.find((r) => r.title === "企画").href === "/x");
ok("崩れた返事でも落ちない", S.shapeOf(null).plans.length === 0 && S.shapeOf({ known: true, booked: [{ id: "x", at: "いつか" }], plans: [{}, 3] }).booked.length === 0);

/* ---- 本番の表 */
ok("焼き込みの表は、日が `YYYY-MM-DD`・時刻が `HH:MM`・同じ日が2つない", STREAM_PLANS.every((p) => /^\d{4}-\d\d-\d\d$/.test(p.date) && (!p.at || /^([01]\d|2[0-3]):[0-5]\d$/.test(p.at))) && new Set(STREAM_PLANS.map((p) => p.date)).size === STREAM_PLANS.length);
const ev = scheduleEvents();
ok("予定表へ渡す企画の字に、食数を出さない", ev.every((e) => !/\d+\s*食/.test(e.title)), ev);
ok("企画は中の面へ送る", ev.every((e) => e.href.startsWith("/")), ev);

console.log(bad ? `\n${bad}件、ちがう` : "\nぜんぶ合格");
process.exit(bad ? 1 : 0);
