/**
 * **島のログインの合言葉（Firebase の ID トークン）を開くのは、ここ1か所だけ。**
 *
 * ## なぜ1か所なのか（決定の記録 0029）
 *
 * 島は Google でログインする。合言葉を確かめると、Firebase は
 * **Google アカウントのメール・表示名・プロフィール写真**を
 * 一緒に返してくる（`email` / `name` / `picture` / `firebase.identities`）。
 * 島はそのどれも要らない。表示名は本名のことが多いのに、本人は
 * 「島の名前」のつもりでそこに書いていない。
 *
 * 2026-11-29 まで、この島は合言葉を3か所で開いていて、そのうち2か所が
 * 表示名（`t.name`）を「島に出す名前」の最後の候補にしていた。
 * ログインしたまま付箋を貼ると、チャンネルを結んでいない人は
 * **Google の表示名が書き手として公開の掲示板に出た。**
 *
 * 守りを「開いた人が `.uid` だけ読むよう気をつける」に預けると、
 * 開く場所が増えた日に、気をつけ忘れた1か所から漏れる
 * （`docs/island-standards.md` 29.1）。だから**開いたその場で uid だけ
 * 取り出して、ほかは捨てる。** 呼ぶ側は合言葉の中身を1欄も持たない。
 *
 * `python/google_account_selftest.py` が、`verifyIdToken` を呼ぶのが
 * このファイルだけで、しかも `{uid}` しか取り出していないことを数えて止める。
 */

import * as admin from "firebase-admin";

/**
 * 合言葉を確かめて、uid だけを返す。**メール・表示名・写真は返さない。**
 *
 * 確かめられなければ投げる（呼ぶ側が 401 にするか、ログインなしで通すかを決める）。
 * @param {string} idToken `Authorization: Bearer …` の中身
 * @return {Promise<string>} uid
 */
export async function verifiedUid(idToken: string): Promise<string> {
  const {uid} = await admin.auth().verifyIdToken(idToken);
  return uid;
}
