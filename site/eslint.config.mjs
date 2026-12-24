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

/** 重なりの数は、段の表（`ui/strata4.ts` の `zOf4`）からだけ引く */
const RAW_Z = { selector: "JSXAttribute[name.name='style'] Property[key.name='zIndex']:not([value.callee.name='zOf4'])", message: "重なりの数を直に書かない。段は components/game/v4/ui/strata4.ts の zOf4 から引く" };
/**
 * 板の箱（role が dialog の箱）は、いま前にある層の列に載っている。箱の**すぐ中**に `<Modal4>` を置くか、歩ける層なら `data-layer` を書く。
 * 名前で許す部品の一覧は持たない（一覧にすると、許した部品の中で書き忘れても通ってしまう）
 */
const box = {
  meta: { schema: [] },
  create: (ctx) => {
    const named = (el, name) => el.openingElement.attributes.find((a) => a.name?.name === name);
    /** 箱の子（式・三項・断片の中まで。ほかの箱の中は見ない） */
    const inner = (n) => (!n ? [] : n.type === "JSXElement" ? [n] : n.type === "JSXFragment" ? n.children.flatMap(inner) : n.type === "JSXExpressionContainer" ? inner(n.expression) : n.type === "ConditionalExpression" ? [...inner(n.consequent), ...inner(n.alternate)] : n.type === "LogicalExpression" ? inner(n.right) : []);
    return {
      JSXElement(el) {
        const role = named(el, "role")?.value;
        if (!role || !/\b(alert)?dialog\b/.test(ctx.sourceCode.getText(role))) return;
        if (named(el, "data-layer") || el.children.flatMap(inner).some((c) => c.openingElement.name.name === "Modal4")) return;
        ctx.report({ node: el.openingElement, message: "板の箱（role=\"dialog\"）が、いま前にある層の列に載っていない。ui/panel.tsx・ui/gotcard4.tsx の部品を使うか、箱のすぐ中に <Modal4 kind=…> を置く（戻る・焦点・外を押せなくする・知らせの待ちが、これで決まる）" });
      },
    };
  },
};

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
/** 前の版（Ver.3）の板。Ver.4 からは開けない。まとめて片づける日まで、箱の書き方だけは見ない */
const OLD_BOXES = ["components/game/Help.tsx", "components/game/Hobby.tsx", "components/game/PetShopSheet.tsx"];

export default [
  { ignores: [".next*/**", "node_modules/**"] },
  {
    files: ["components/game/**/*.{ts,tsx}", "components/wardrobe/**/*.{ts,tsx}"],
    linterOptions: { reportUnusedDisableDirectives: "error" },
    languageOptions: { parser: tseslint.parser, parserOptions: { project: ["./tsconfig.json"], tsconfigRootDir: import.meta.dirname } },
    plugins: { "@typescript-eslint": tseslint.plugin, "react-hooks": hooks, island: { rules: { box } } },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      "@typescript-eslint/switch-exhaustiveness-check": ["error", { requireDefaultForNonUnion: true, considerDefaultExhaustiveForUnions: false }],
      "@typescript-eslint/no-floating-promises": "error",
      "no-restricted-syntax": ["error", RAW_Z],
      "island/box": "error",
      complexity: ["error", MOST],
    },
  },
  /* 作られる表（`functions/tools/v4k.mjs`・`v4names.mjs`）。字の長さの決まりを外す印が付いているだけで、書く人はいない */
  { files: ["components/game/v4/k4.gen.ts", "components/game/v4/names4.gen.ts"], linterOptions: { reportUnusedDisableDirectives: "off" } },
  /* 要らなくなった「見なくてよい」の印が3つ残っている。物語の持ち主が消したら、この行も消す（数は自己テストが見る） */
  { files: ["components/game/v4/story/Layer4.tsx"], linterOptions: { reportUnusedDisableDirectives: "warn" } },
  { files: OLD_BOXES, rules: { "island/box": "off" } },
  ...Object.entries(BIG).map(([file, max]) => ({ files: [file], rules: { complexity: ["error", max] } })),
];
