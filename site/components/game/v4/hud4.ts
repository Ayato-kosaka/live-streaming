/**
 * **島の上に常に出るもの（HUD）の置き場の割り当て。1か所だけ。**（VU-13〜VU-15）
 *
 * | 位置 | 置くもの | 描く人 |
 * | --- | --- | --- |
 * | 左上 | 「次にやること」の帯（1行。押すと目的地） | 物語の層（`story/Layer4.tsx`）。**置き場と大きさはここの `HUD4.band`** |
 * | 左上（帯の下） | 「島をながめる」1つ（島の表紙へ戻る出口） | 島の枠（`GameLive.tsx` の `.gi-look`）。置き場はここの `HUD4.look` |
 * | 右上 | メニュー・持ち物・デイリー依頼のボタン（メニューと同じアイコン） | `screens/Hud4.tsx` |
 * | 左下 | スタミナ（帯と分数）。島の上で常に出す数はこれだけ | `screens/Hud4.tsx` |
 * | 右下 | その場の操作（話す・拾う・入る・揺する・掘る） | `Isle4.tsx`（`.play-act`） |
 *
 * - 位置を変えるときは、ここの数だけを直す。描く側は `hudVars4()` の CSS の変数（`--h4-*`）か `HUD4` を読む
 * - 会話と全画面の画面では HUD を消す（VU-14。`Hud4.tsx` が `hidden` で受ける）
 * - 赤い点は「新しく使えるようになった・まだ開いていない」ものだけ。数を付けない（VU-15。`fresh4.ts`）
 * - 縦持ちの 390×844 を主にする（VU-1）。押せる大きさは 48px 以上
 */

/** 右上のボタン（上から順に） */
export const HUD4_BUTTONS = ["menu", "bag", "daily"] as const;
export type HudButton4 = (typeof HUD4_BUTTONS)[number];

/** 右上のボタンの名前（ラベルはいつも付ける） */
export const HUD4_LABEL: Record<HudButton4, string> = {
  menu: "メニュー",
  bag: "持ち物",
  daily: "デイリー依頼",
};

/** 右上のボタンの絵（メニューと同じアイコン。VU-6。メニューのボタンはメニューの項目ではないので、9つの点の図） */
export const HUD4_ICON = {
  bag: "bag",
  daily: "daily",
} as const;

/** 置き場（px。画面のふちから。安全域は CSS が足す） */
export const HUD4 = {
  /** 左上の帯。高さは 48 以上（押せる大きさ）。右は右上のボタンの列を空ける */
  band: { left: 10, top: 10, height: 48, right: 82 },
  /** 右上のボタンの列。丸の径・ラベルを含めた1つの背・あいだ */
  buttons: { right: 8, top: 8, size: 56, step: 84 },
  /** 左下のスタミナ（ジョイスティックの上）。ジョイスティックの背 104 + 下のふち 16 の上に置く */
  stamina: { left: 10, bottom: 132, width: 172, height: 44 },
  /** 知らせ（画面の下の中央。VU-45）。左下のスタミナと右下の操作のボタンより上 */
  notice: { bottom: 196 },
  /**
   * 島をながめる（枠の `.gi-look`。島の表紙へ戻る出口）は、左上の帯の下に1つだけ置く。**「見わたす」（双眼鏡）は置かない**
   * （左上は帯の役。似た2つが並び、鳥見の名残に見えた。VU-13）
   */
  look: { top: 64 },
} as const;

/**
 * HUD の置き場を CSS の変数にする（`.p4` の箱に付ける。`isle4.css`・`ui/ui4.css` が読む）。
 * @return CSS の変数
 */
export function hudVars4(): Record<string, string> {
  const b = HUD4.buttons;
  return {
    "--h4-band-left": `${HUD4.band.left}px`,
    "--h4-band-top": `${HUD4.band.top}px`,
    "--h4-band-h": `${HUD4.band.height}px`,
    "--h4-band-right": `${HUD4.band.right}px`,
    "--h4-btn-right": `${b.right}px`,
    "--h4-btn-top": `${b.top}px`,
    "--h4-btn-size": `${b.size}px`,
    "--h4-btn-step": `${b.step}px`,
    "--h4-st-left": `${HUD4.stamina.left}px`,
    "--h4-st-bottom": `${HUD4.stamina.bottom}px`,
    "--h4-st-w": `${HUD4.stamina.width}px`,
    "--h4-st-h": `${HUD4.stamina.height}px`,
    "--h4-notice-bottom": `${HUD4.notice.bottom}px`,
    "--h4-look-top": `${HUD4.look.top}px`,
  };
}

/**
 * 左上の帯の箱（物語の層がそのまま `style` に渡せる形）。高さは最小 48px、幅は右上のボタンの列の手前まで。
 * @return style
 */
export function bandBox4(): { position: "absolute"; left: string; top: string; minHeight: number; maxWidth: string } {
  return {
    position: "absolute",
    left: `calc(${HUD4.band.left}px + env(safe-area-inset-left))`,
    top: `calc(${HUD4.band.top}px + env(safe-area-inset-top))`,
    minHeight: HUD4.band.height,
    maxWidth: `calc(100% - ${HUD4.band.left + HUD4.band.right}px)`,
  };
}

/**
 * 右上のボタンの縦の位置（知らせの品が飛ぶ先にも使う）。
 * @param id ボタン
 * @return 上からの px
 */
export const hudButtonTop4 = (id: HudButton4): number => HUD4.buttons.top + HUD4_BUTTONS.indexOf(id) * HUD4.buttons.step;
