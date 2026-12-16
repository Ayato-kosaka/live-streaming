/**
 * **島の上に常に出るもの（HUD）の置き場の割り当て。1か所だけ。**（VU-13〜VU-15）
 *
 * | 位置 | 置くもの | 描く人 |
 * | --- | --- | --- |
 * | 左上 | 「次にやること」の帯（1行。押すと目的地） | 物語の層（`story/Layer4.tsx`）。**置き場と大きさはここの `HUD4.band`** |
 * | 左上（帯の下の段） | 「島をながめる」（島の表紙へ戻る出口）と、その右にスタミナ（帯と分数。島の上で常に出す数はこれだけ） | 島の枠（`GameLive.tsx` の `.gi-look`）・`screens/Hud4.tsx`。置き場はここの `HUD4.look`・`HUD4.stamina` |
 * | 右上 | メニューのボタン（持ち物・デイリー依頼はメニューから開く） | `screens/Hud4.tsx` |
 * | 右上（メニューの下） | 「見わたす」（望遠鏡。島の全体を引きで見る ↔ もどる） | `Isle4.tsx`（`.gi-zoom`）。置き場はここの `HUD4.zoom` |
 * | 右下 | その場の操作（話す・拾う・入る・揺する・掘る） | `Isle4.tsx`（`.play-act`） |
 *
 * - 位置を変えるときは、ここの数だけを直す。描く側は `hudVars4()` の CSS の変数（`--h4-*`）か `HUD4` を読む
 * - 会話と全画面の画面では HUD を消す（VU-14。`Hud4.tsx` が `hidden` で受ける）
 * - 赤い点は「新しく使えるようになった・まだ開いていない」ものだけ。数を付けない（VU-15。`fresh4.ts`）
 * - 縦持ちの 390×844 を主にする（VU-1）。押せる大きさは 48px 以上
 */

/**
 * 右上のボタン（上から順に）。**メニューだけ**（オーナー 2026-12-16 #384「持ち物・デイリー依頼のボタンは不要」）。
 * 持ち物・デイリー依頼はメニューの基本の段から開き、物語の目的地の印はメニューのボタンと、メニューの中のその項目に付ける
 * （物語の仕様 VS-3-1。`story/now.ts` の `hudAim`・`menuAim`）
 */
export const HUD4_BUTTONS = ["menu"] as const;
export type HudButton4 = (typeof HUD4_BUTTONS)[number];

/** 右上のボタンの名前（ラベルはいつも付ける） */
export const HUD4_LABEL: Record<HudButton4, string> = {
  menu: "メニュー",
};

/** 置き場（px。画面のふちから。安全域は CSS が足す） */
export const HUD4 = {
  /** 左上の帯。高さは 48 以上（押せる大きさ）。右は右上のボタンの列を空ける */
  band: { left: 10, top: 10, height: 48, right: 82 },
  /** 右上のボタンの列。丸の径・ラベルを含めた1つの背・あいだ */
  buttons: { right: 8, top: 8, size: 56, step: 84 },
  /**
   * 島をながめる（枠の `.gi-look`。島の表紙へ戻る出口）は、左上の帯の下の段の左。箱は幅 72・背 92（上の 12 は余白、
   * 丸 56 の中心は箱の上から 40。`app/css/gameisle.css`）
   */
  look: { top: 64, width: 72, center: 40 },
  /**
   * スタミナは「島をながめる」の右に、丸と同じ高さ（縦のまん中をそろえる）で置く（オーナー 2026-12-16 #384）。背は押せる大きさ
   * 48、幅は右上のメニューの列（右から 82）にかからない幅。押すと持ち物の料理の札が開く（料理を食べるとスタミナが戻る。VU-32）
   */
  stamina: { gap: 6, width: 176, height: 48 },
  /**
   * 見わたす（`.gi-zoom`。望遠鏡。島の全体を引きで見る ↔ もどる）は右上のメニューのボタンのすぐ下（右の列。上はメニューの
   * 1つぶんの背 `buttons.top + buttons.step`、箱の幅 72 のまん中をメニューの丸のまん中にそろえる）。8d156adf で外したのを
   * 戻し（オーナー 2026-12-16 #384「望遠鏡機能がなくなった。戻して欲しい」）、戻すときに運営が左の列へ移したのを、元の右の列
   * （決定の記録 0069 の「右上の時計の下」）に戻した（オーナー 2026-12-16「見渡すはメニューの下」。記録 #386）
   */
  zoom: { top: 92, width: 72 },
  /** 案内鳥の1行（`Tips4`）。縦持ちでは帯とスタミナの段の下（島をながめるの箱の下）に出す */
  tip: { top: 158 },
  /** 知らせ（画面の下の中央。VU-45）。右下の操作のボタンより上 */
  notice: { bottom: 196 },
} as const;

/** スタミナの左（画面の左のふちから。島をながめるの箱の右 + あいだ） */
export const staminaLeft4 = (): number => HUD4.look.width + HUD4.stamina.gap;
/** スタミナの上（画面の上のふちから。島をながめるの丸と縦のまん中をそろえる） */
export const staminaTop4 = (): number => HUD4.look.top + HUD4.look.center - HUD4.stamina.height / 2;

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
    "--h4-st-left": `${staminaLeft4()}px`,
    "--h4-st-top": `${staminaTop4()}px`,
    "--h4-st-w": `${HUD4.stamina.width}px`,
    "--h4-st-h": `${HUD4.stamina.height}px`,
    "--h4-notice-bottom": `${HUD4.notice.bottom}px`,
    "--h4-look-top": `${HUD4.look.top}px`,
    "--h4-zoom-top": `${HUD4.zoom.top}px`,
    "--h4-zoom-w": `${HUD4.zoom.width}px`,
    "--h4-tip-top": `${HUD4.tip.top}px`,
    /* 手に入れた品の絵が飛ぶ先（右上のメニューのボタンの丸のまん中。VU-45。`ui/ui4.css` の `.u4-fly`） */
    "--h4-fly-to": `${b.top + b.size / 2}px`,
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
 * 右上のボタンの縦の位置。
 * @param id ボタン
 * @return 上からの px
 */
export const hudButtonTop4 = (id: HudButton4): number => HUD4.buttons.top + HUD4_BUTTONS.indexOf(id) * HUD4.buttons.step;
