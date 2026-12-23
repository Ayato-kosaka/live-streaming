/**
 * 画面の側の lint（ゲームと着せ替え）。
 *
 *     npm run lint                      # 控えに無い書き方が1つでも在れば赤
 *     npm run lint -- --prune-suppressions   # 直したぶんを控えから消す（足すほうには使わない）
 *
 * 前の `next lint` は道具も設定も無く、どこでも1度も回っていなかった。フックの依存の書き忘れと、種類を足したときの分岐の
 * 漏れを見る人がいなかった（2026-12-23 の総点検）。
 *
 * **入れるのは、いま在る漏れの形を次から書けなくする規則だけ。** 好みや書きぶりの規則は入れない（数百件の赤のほとんどが不具合でなく、
 * 本物の1件が埋もれる）。
 *
 * いま残っている分は `eslint-suppressions.json` に、ファイルと規則ごとの件数で控えてある。件数を超えると赤、直して減ったのに控えを
 * 減らしていなくても赤になるので、減る一方になる。
 */

import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

/** 画面の重なりと板の箱は、決まった部品だけが持つ */
const RAW_Z = { selector: "JSXAttribute[name.name='style'] Property[key.name='zIndex']", message: "重なりの数を直に書かない。段は components/game/v4/ui/strata4.ts の表から引く" };
const RAW_BOX = { selector: "JSXAttribute[name.name='role'] Literal[value='dialog']", message: "板の箱を手で書かない。ui/panel.tsx・ui/gotcard4.tsx の部品を使う（戻る・焦点・重なりを一緒に持つ）" };

/** 1つの関数の分岐の数の上限。いまの最大で止めてある（下げるだけ。上げない） */
const MOST = 86;
/** 上限を超えたまま残す関数の在るファイル（割るだけの作り直しはしない。いまの数で止め、減ったら下げる） */
const BIG = {
  "components/game/v4/story/Layer4.tsx": 241,
  "components/game/scene.ts": 188,
  "components/game/v4/Isle4.tsx": 173,
  /* 前の版（Ver.3）。片づけるまでのあいだだけ */
  "components/game/mock.ts": 164,
  "components/game/PlayLayer.tsx": 120,
};
/** 板の箱を持つ部品（ここだけは、箱を手で書く） */
const BOX_OWNERS = ["components/game/v4/ui/panel.tsx", "components/game/v4/ui/gotcard4.tsx"];

export default [
  { ignores: [".next*/**", "node_modules/**"] },
  {
    files: ["components/game/**/*.{ts,tsx}", "components/wardrobe/**/*.{ts,tsx}"],
    linterOptions: { reportUnusedDisableDirectives: "warn" },
    languageOptions: { parser: tseslint.parser, parserOptions: { project: ["./tsconfig.json"], tsconfigRootDir: import.meta.dirname } },
    plugins: { "@typescript-eslint": tseslint.plugin, "react-hooks": hooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      "@typescript-eslint/switch-exhaustiveness-check": ["error", { requireDefaultForNonUnion: true, considerDefaultExhaustiveForUnions: false }],
      "@typescript-eslint/no-floating-promises": "error",
      "no-restricted-syntax": ["error", RAW_Z, RAW_BOX],
      complexity: ["error", MOST],
    },
  },
  { files: BOX_OWNERS, rules: { "no-restricted-syntax": ["error", RAW_Z] } },
  ...Object.entries(BIG).map(([file, max]) => ({ files: [file], rules: { complexity: ["error", max] } })),
];
