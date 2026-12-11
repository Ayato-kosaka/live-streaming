/**
 * **いま出ている島の根っこを、名前を決め打ちせずに見つける。**
 *
 * 表紙の島は章で入れ替わる（`site/components/isle/Cover.tsx`）。
 * 手で作った島（`components/island/IslandStage.tsx`）は `.stage`、
 * 章から組み上げる島（`components/isle/IsleStage.tsx`）は `.isle` で、
 * **どちらが焼かれるかはビルドした日の章で決まる。**
 *
 * 道具の中にどちらか一方を書くと、入れ替わった日から落ちる。実際に
 * `island.mjs` と `og.mjs` が `.stage` を待ったまま止まっていた
 * （`docs/island-misses.md` #132）。だから**名前を書かず、出ているほうを探す。**
 *
 * 2つ以上の道具が同じ探し方を持つとそこで散るので、ここ1か所に置く
 * （#131 の決めごと3）。
 */

/** 島ごとの、道具が触るところの名前。**上から順に探して、最初に見つかったものを使う。** */
export const STAGES = [
  /* **遊ぶ島（`components/game/GameIsland.tsx`）。2026-12-09 の作り直し（#1650）から、
     表紙はこれ。** 下の2つ（`.isle` / `.stage`）は、いまは章の島（`/island/<章>`）にしか
     出ない。道具が下の2つしか知らなかった晩に、毎晩の og.png の撮り直しが
     「島が見つかりません」で4回続けて赤かった。
     この島は**章から組み上げる島ではなく、枠（`.gi-frame`）の中に1枚の絵と描き手を
     置く島**で、陸を測って寄せる作りではない（`og.mjs` の `kind === "game"` の枝）。 */
  {
    kind: "game",
    root: ".gi-frame",
    /** 見える名前の札。看板の軒（`data-sign`）の札だけ。置き場は `GameIsland.tsx` */
    mark: ".gi-door[data-sign] .gi-plate",
    badge: ".gi-plate",
    /** 引き（島ぜんぶ）に戻す札。ふだんは引きで始まるので、`data-view` が `far` なら押さない */
    zoom: ".gi-look",
    land: [],
    /** 共有画像には要らないもの（押す道具・案内・時計・今日の板） */
    chrome: ".gi-walk,.gi-look,.gi-atlas,.gm-watch,.gi-stick,.gi-zoom,.gi-veil,.scroll-cue,.today",
    shore: null,
  },
  {
    kind: "isle",
    root: ".isle",
    mark: ".isle-mark",
    badge: ".isle-badge",
    zoom: ".isle-view",
    /** 島の陸そのもの（浜まで）。**共有画像の枠を島に合わせるために測る。**
        上から順に探して、最初に見つかったものを使う */
    land: [".ig-sand", ".ig-grass"],
    /** 共有画像には要らないもの（隅の道具・案内・吹き出し・今日の板） */
    chrome: ".isle-tools,.isle-hint,.isle-talk,.isle-today,.today,.scroll-cue",
    /** 島の水をページの地へ溶かす帯。**1枚の絵には「下のページ」が無い**ので、
        撮るときだけ消す（`og.mjs`）。残すと枠の底が地の色へ寄る */
    shore: ".isle-shore",
  },
  {
    kind: "island",
    root: ".stage",
    mark: ".spot-mark",
    badge: ".spot-badge",
    land: [".ground"],
    zoom: ".stage-view",
    chrome: ".island-bar,.walk-hint,.scroll-cue,.chatter,.who-call,.stage-tools,.today",
    shore: ".stage-shore",
  },
];

/**
 * 島が出るまで待って、その島の名前の表を返す。
 *
 * **見つからなかったら投げる。** 黙って null を返すと、呼んだ側が
 * 「島が無い」と「島を見ていない」を区別できない（`docs/island-standards.md` §15）。
 * 投げる文には**探した名前を全部**入れる——次に島の名前が変わったとき、
 * 何を探して駄目だったかがログに残らないと、また同じ半日が要る。
 */
export async function findStage(page, timeout = 20000) {
  /* **直す前の測りかたを再現する。** `BREAK=stageonly` を渡すと `.stage` しか
     探さない＝落ちていたころの島の探し方に戻る。いまの島（`.isle`）に当てると
     必ず 2 で落ちるので、「探し方を直したから通った」ことを両側から見られる
     （`docs/island-standards.md` §15 の対照）。 */
  const all = process.env.BREAK === "stageonly" ? STAGES.filter((s) => s.root === ".stage") : STAGES;
  /* `BREAK=gameless` は、遊ぶ島の探し方だけを外す（直す前の「章の島しか知らない」道具に戻る）。
     いまの表紙（`.gi-frame`）に当てると必ず 2 で落ちる＝**探し方を足したから通った**ことを
     両側から見られる */
  const list = process.env.BREAK === "gameless" ? all.filter((s) => s.kind !== "game") : all;
  const found = await Promise.race([
    ...list.map((s) =>
      page
        .waitForSelector(s.root, { timeout, state: "attached" })
        .then(() => s)
        .catch(() => new Promise(() => {})),
    ),
    new Promise((res) => setTimeout(() => res(null), timeout + 500)),
  ]);
  if (found && found !== list[0]) {
    /* 上の優先順で先に来るものがあとから出るかもしれない（焼いた HTML の島が、画面が出てから
       遊ぶ島に入れ替わる）。入れ替わるのを待ってから、優先順に聞き直す */
    await page.waitForTimeout(2500);
  }
  const first = found && (await (async () => {
    for (const s of list) if (await page.$(s.root)) return s;
    return found;
  })());
  if (!first) {
    throw new Error(
      `島が見つかりません。探した名前: ${list.map((s) => s.root).join(" / ")}。` +
        `島の根っこの class が変わったなら tools/sprites/stage.mjs の STAGES に足す`
    );
  }
  return first;
}
