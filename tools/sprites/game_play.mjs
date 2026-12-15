/**
 * **島のくらし（Ver.4）の通しのプレイを自動で回す**（`docs/island-standards.md` §36.6）。
 *
 *   ORIGIN=http://127.0.0.1:4326 node tools/sprites/game_play.mjs
 *   ORIGIN=... PLAY=play TUTORIAL_SEC=900 node tools/sprites/game_play.mjs     # 新規の通しだけ
 *
 * 書き出し（`tools/build.sh <ポート>`）を `python3 -m http.server <別のポート> --bind 127.0.0.1` で配ってから回す。
 * 中身は受入の巡回（`game_tour.mjs`）の動画の台本のうち `play: true` の3本で、手助けなし（`ASSIST=0`）・判定あり（`STRICT=1`）:
 *
 * | 運転 | 状態 | 合格 |
 * | --- | --- | --- |
 * | `play` | 新規 | 最初の会話から、画面の操作だけで5つの趣味が全部開く |
 * | `resume` | 新規 | 第2話の途中（「乗り場から、はじめての旅に出す」）でページを開き直し、同じ手順の続きから帯が出て、2手順進む |
 * | `continue` | 既存・5つの趣味が開いた人 | 降りた直後に帯と目的地へ向かう手立て（「自動で歩く」か決めるボタン）が出て、1手順進む |
 *
 * 状態は差し込まない（新規は書類の無い人。既存は本物の移行を通した書類で始めるだけ。途中で書類を書き換えない）。
 * 料理の完成のような時間待ちは、画面が「待っている」と示している（物語の待ちの残り時間・コンロの「にこみ中」・施設の残り時間の札）
 * あいだは止まりに数えない（1つの手順で `WAIT_MAX_SEC` 秒を超えたら数える）。偽の置き場に時計を進める口は無いので、待つ。
 * `WAIT_MAX_SEC` の既定は、はじめての旅（徒歩。K-21 の `walk` 分）の長さに1分を足した秒（K-21 から読む。前は「はじめての旅が5分」
 * と読んで 420 秒にしていたが、徒歩の旅は10分で、旅の受け取りの手順が始まるのが早まると、明ける前に止まりと数えていた）。
 *
 * 出すもの（`OUT`。既定 `out/game_play/`）: 動画（webm）・`index.json`（手順ごとの秒・止まり・判定）・`summary.md`・`pr.md`
 *
 * 終了コード: 0＝全部合格／1＝どれかが止まった・目標に届かない・続きから始まらない・帯と目的地が出ない／2＝回せなかった
 */

import { readFileSync } from "node:fs";

const env = process.env;
/* はじめての旅（徒歩）の長さ（K-21。分）。待ちの上限は、これに1分を足した秒 */
const walkMin = Number(/"K-21":\s*\{"walk":(\d+)/.exec(readFileSync(new URL("../../functions/src/game/v4/k.gen.ts", import.meta.url), "utf8"))?.[1] ?? 7);
env.WAIT_MAX_SEC ||= String(walkMin * 60 + 60);
/* 名指しが無ければ3本とも。静止画は撮らない。スマートフォンだけ（PC は `DEVICES=phone,pc`） */
env.VIDEOS = env.PLAY || "play,resume,continue";
env.SCENES = "none";
env.DEVICES ||= "phone";
env.STATES ||= "new,existing,rich";
env.ASSIST = "0";
env.STRICT = "1";
env.OUT ||= "out/game_play";
env.TUTORIAL_SEC ||= "1500";
env.STALL_SEC ||= "40";

const { main } = await import("./game_tour.mjs");
await main();
