/**
 * **島のくらし（Ver.4）の通しのプレイを自動で回す**（`docs/island-standards.md` §36.6）。
 *
 *   ORIGIN=http://127.0.0.1:4326 node tools/sprites/game_play.mjs
 *   ORIGIN=... PLAY=play TUTORIAL_SEC=900 node tools/sprites/game_play.mjs     # 新規の通しだけ
 *   ORIGIN=... MODE=long node tools/sprites/game_play.mjs                      # 日をまたぐ長い回（5つの趣味まで）
 *   ORIGIN=... MODE=long PLAY=long6 node tools/sprites/game_play.mjs           # 長い回の後ろ半分（第6話の頭から）
 *
 * 書き出し（`tools/build.sh <ポート>`）を `python3 -m http.server <別のポート> --bind 127.0.0.1` で配ってから回す。
 * 中身は受入の巡回（`game_tour.mjs`）の動画の台本のうち `play: true` の3本で、手助けなし（`ASSIST=0`）・判定あり（`STRICT=1`）:
 *
 * | 運転 | 状態 | 合格 |
 * | --- | --- | --- |
 * | `play` | 新規 | 最初の会話から、画面の操作だけで、上限の時間まで止まらずに第4話の料理の手順まで進む（PR ごとの合格の線。3つ目の趣味に届けばそこで終える。決定の記録 0090 の2つ目の改め） |
 * | `resume` | 新規 | 第2話の途中（「乗り場から、はじめての旅に出る」）でページを開き直し、同じ手順の続きから帯が出て、2手順進む |
 * | `continue` | 既存・5つの趣味が開いた人 | 降りた直後に帯と目的地へ向かう手立て（「自動で歩く」か決めるボタン）が出て、1手順進む |
 * | `long`（`MODE=long`） | 新規（本番と同じく名所が1つ建った島） | 3つ目のあと、時計を進めて日をまたぎ、デイリー依頼を画面の操作でこなして、4つ目・5つ目の趣味が開く |
 *
 * 4つ目・5つ目の趣味は、決めた数（K-78。デイリーの島民経験値で7日目・12日目ごろ）のとおり日をまたがないと開かないので、
 * PR ごとには回さない（決定の記録 0090 の改め 2026-12-16）。長い回は毎晩と手で起こしたときに Actions の `play-long` で回す。
 *
 * 状態は差し込まない（新規は書類の無い人。既存は本物の移行を通した書類で始めるだけ。途中で書類を書き換えない）。
 * 料理の完成のような時間待ちは、画面が「待っている」と示している（物語の待ちの残り時間・コンロの「調理中」・施設の残り時間の札・
 * 帯の「また実るのを待つ」）あいだは止まりに数えない（1つの手順で `WAIT_MAX_SEC` 秒を超えたら数える）。そのあいだだけ、
 * 偽の置き場の時計と画面の時計（Playwright の `page.clock`）を同じだけ進める（`PLAY_CLOCK=1`。既定で入れる。`0` で実時間を待つ）。
 * データの書き換え・状態の差し込みはしない。
 * `WAIT_MAX_SEC` の既定は、はじめての旅（徒歩。K-21 の `walk` 分）の長さに1分を足した秒（K-21 から読む。前は「はじめての旅が5分」
 * と読んで 420 秒にしていたが、徒歩の旅は10分で、旅の受け取りの手順が始まるのが早まると、明ける前に止まりと数えていた）。
 *
 * そのあとに、巡回の仕事に収まらない分（`game_tour.mjs` の `SIDE`。切り替わりの全コマ・入口を続けて押す・PC の動画・場面 `presses`）を
 * 続けて回す（`SIDE=0` で外せる）。画は `OUT` の下の `flip/`・`pc-videos/`・`presses/`。
 *
 * 出すもの（`OUT`。既定 `out/game_play/`）: 動画（webm）・`index.json`（手順ごとの秒・止まり・判定）・`summary.md`・`pr.md`
 *
 * 終了コード: 0＝全部合格／1＝どれかが止まった・目標に届かない・続きから始まらない・帯と目的地が出ない／2＝回せなかった
 */

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const env = process.env;
/* はじめての旅（徒歩）の長さ（K-21。分）。待ちの上限は、これに1分を足した秒 */
/* 焼いた定数の1行は JSON の形なので、その1行を JSON として読む（TS を正規表現で読まない。`tools/sprites/tsread_selftest.mjs`） */
const kLine = readFileSync(new URL("../../functions/src/game/v4/k.gen.ts", import.meta.url), "utf8").split("\n").find((l) => l.trim().startsWith('"K-21"'));
const walkMin = Number((kLine ? JSON.parse(`{${kLine.trim().replace(/,$/, "")}}`)["K-21"]?.walk : null) ?? 7);
env.WAIT_MAX_SEC ||= String(walkMin * 60 + 60);
/* 名指しが無ければ3本とも。静止画は撮らない。スマートフォンだけ（PC は `DEVICES=phone,pc`） */
env.VIDEOS = env.PLAY || (env.MODE === "long" ? "long" : "play,resume,continue");
env.PLAY_CLOCK ||= "1";
env.SCENES = "none";
env.DEVICES ||= "phone";
/* 長い回は、本番と同じく名所が1つ建った島から始める（`long6` は、その後ろ半分だけを第6話の頭から） */
env.STATES ||= env.MODE === "long" ? "isle1,at6" : "new,existing,rich";
env.ASSIST = "0";
env.STRICT = "1";
env.OUT ||= "out/game_play";
/* 1本の上限（秒）。長い回は日をまたぐ分だけ長い（2026-12-23 の2本は 5753秒・6557秒。遅い実行機のぶんの余りを足す） */
env.TUTORIAL_SEC ||= env.MODE === "long" ? "8400" : "2700";
env.STALL_SEC ||= "40";
/*
 * 長い回は画面の倍率を1にする。Actions のソフトウェア描画では倍率2だとコマが落ち、1コマで進む時間に上限があるので、主人公が
 * 本来の数分の1の速さでしか歩かない（1日のデイリーに約585秒。検証の回 50985512332）。録画は倍率にかかわらず画面の大きさで
 * 撮るので、残るものは変わらない。PR ごとの通しは本番の端末と同じ2のまま
 */
if (env.MODE === "long") env.PHONE_DPR ||= "1";

const { main, SIDE } = await import("./game_tour.mjs");
await main();

/*
 * 巡回の仕事に収まらない分（`SIDE`）を、PR ごとの通しのあとに続けて回す。通しの本数や端末を名指しした回（`PLAY`・`MODE=long`）と
 * `SIDE=0` では回さない。1つが落ちても残りは回し、終了コードは重いほう（2＝回せなかった → 1＝不合格 → 0）を返す
 */
if (!env.PLAY && env.MODE !== "long" && env.SIDE !== "0") {
  const codes = [];
  for (const x of SIDE) {
    console.log(`── ${x.label}`);
    const t0 = Date.now();
    /* 通しの決めごと（手助けなし・端末・上限）は引き継がない。撮る先だけ分ける（道具は始めに撮る先を空にする） */
    const { DEVICES, STATES, ASSIST, STRICT, TUTORIAL_SEC, STALL_SEC, PLAY_CLOCK, PHONE_DPR, ...rest } = env;
    const r = spawnSync(process.execPath, [fileURLToPath(new URL("./game_tour.mjs", import.meta.url))], { stdio: "inherit", env: { ...rest, ...x.env, OUT: `${env.OUT}/${x.id}` } });
    const code = r.status ?? 2;
    codes.push(code);
    console.log(`game_play: ${x.label} ${code === 0 ? "合格" : `不合格（終了コード ${code}）`}（${Math.round((Date.now() - t0) / 1000)}秒）`);
  }
  const worst = codes.includes(2) ? 2 : Math.max(0, ...codes);
  if (worst && process.exitCode !== 2) process.exitCode = worst;
}
