/**
 * **料理の名前の、折ってよい切れ目**（`components/ui/Phrase.tsx` に渡す塊）。
 *
 * 狭い枠でカタカナの名前が「チキンクリームシチュ｜ー」「チーズオリーブフォカ｜ッチャ」と語の途中や行頭の「ー」「ッ」で
 * 折れていた（レビュー r5 words）。切れ目は語のあいだだけ。遊び方の面（`/play`）・料理図鑑・レシピ屋で同じ表を使う。
 * 名前が変わって字が合わなくなったら、切れ目なしの1塊に戻る（料理の名前そのものは `content/recipes.ts` が正）。
 *
 * 字だけを持つ（島の絵や遊びの表を引かない）ので、静的な面からも軽く読める。
 */
export const DISH_BREAKS: Readonly<Record<string, readonly string[]>> = {
  "assassins-pasta": ["暗殺者の", "パスタ"],
  "cheese-olive-focaccia": ["チーズ", "オリーブ", "フォカッチャ"],
  "chicken-couscous": ["チキン", "クスクス"],
  "chicken-cream-stew": ["チキン", "クリーム", "シチュー"],
  "chicken-curry": ["チキン", "カレー"],
  "chicken-sukiyaki": ["鶏肉の", "すき焼き"],
  "choco-cheesecake": ["チョコ", "チーズケーキ"],
  "hottarakashi-bread": ["ほったらかし", "パン"],
  "olive-margherita": ["オリーブの", "マルゲリータ"],
  "raisin-walnut-bread": ["レーズン", "くるみパン"],
  "tavce-gravce": ["白インゲンの", "トマト", "グラタン"],
};

/** 料理の名前を、折ってよい塊に（表に無い・字が合わない名前は1塊） */
export const dishParts = (slug: string, name: string): string[] => {
  const parts = DISH_BREAKS[slug];
  return parts && parts.join("") === name ? [...parts] : [name];
};
