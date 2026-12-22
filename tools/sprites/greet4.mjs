/**
 * Ver.4 の島の、案内鳥のあいさつを終える（`gamemem.mjs`・`islewalk.mjs` が使う）。
 *
 * ログインしていない人が島に降りると、案内鳥が飛んで来て、あいさつが自動で始まる（VU-42。`story/Layer4.tsx`）。
 * 会話のあいだは歩けないので、歩くのを測る道具は、人と同じに「スキップ」→「閉じる」を押してから歩く。
 * 前の版の島や、あいさつの出ない開きかたでは `wait` ミリ秒だけ待って何もしない。返すのは、あいさつを閉じたか
 */
export async function greetDone(page, wait = 3500) {
  const skip = page.locator(".st4-skip");
  const seen = await skip.waitFor({ state: "visible", timeout: wait }).then(
    () => true,
    () => false,
  );
  if (!seen) return false;
  /* 混んだ箱では1コマに1秒近く掛かり、押せる形に落ち着くまで長い（2026-12-22、広い画面で 8秒では足りなかった） */
  await skip.click({ timeout: 45000 });
  const end = page.locator(".st4-end .lv4-btn");
  /* 最後の1枚は、字が出そろってから「閉じる」が出る。1回押すと全部出る */
  if (!(await end.isVisible())) await page.locator(".st4-talk-text").click({ timeout: 20000 }).catch(() => {});
  await end.click({ timeout: 45000 });
  await end.waitFor({ state: "hidden", timeout: 15000 });
  return true;
}
