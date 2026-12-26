/**
 * **試算の中身（自動生成。手で直さない）。** 焼き直しは `node tools/game/v4sim/list.mjs --write`。
 */
/** 行き先（地域の素材2つ・珍しい品2つ・山札の食材の並び） */
export const CITY_LIST = [
  {"id":"tirana","regional":["albanian-cheese","milk"],"rares":["kutsu","dragon-shaver"],"pick":["flour","tomato","spice"],"shake":["olive","garlic"]},
  {"id":"skopje","regional":["white-beans","chicken"],"rares":["gear","donabe"],"pick":["paprika","tomato","spice"],"shake":["onion","potato"]},
  {"id":"sofia","regional":["bulgarian-yogurt","rice"],"rares":["boza","strawberry-yogurt"],"pick":["spice","paprika","flour"],"shake":["onion","carrot"]},
  {"id":"bucharest","regional":["romanian-honey","chicken"],"rares":["papanasi","ferriswheel"],"pick":["honey","spice","tomato"],"shake":["carrot","onion"]},
  {"id":"timisoara","regional":["sarmale-cabbage","milk"],"rares":["carousel"],"pick":["flour","honey","paprika"],"shake":["potato","garlic"]},
  {"id":"belgrade","regional":["danube-fish","rice"],"rares":["commemorative-mic","bananacake"],"pick":["honey","flour","tomato"],"shake":["garlic","olive"]},
];

/** 料理（段・材料・はじめの配りものか・章が渡すか） */
export const RECIPE_LIST = [
  {"id":"assassins-pasta","tier":3,"uses":{"flour":1,"tomato":2,"spice":1,"olive":1},"starter":false,"story":true,"pet":false},
  {"id":"choco-cheesecake","tier":4,"uses":{"milk":1,"honey":2,"albanian-cheese":1},"starter":false,"story":false,"pet":false},
  {"id":"chicken-cream-stew","tier":2,"uses":{"chicken":1,"onion":1,"potato":1,"milk":1,"flour":1},"starter":false,"story":false,"pet":false},
  {"id":"cheese-olive-focaccia","tier":2,"uses":{"flour":2,"olive":1,"milk":1},"starter":false,"story":false,"pet":true},
  {"id":"olive-margherita","tier":3,"uses":{"flour":1,"tomato":1,"milk":1,"olive":1,"spice":1},"starter":false,"story":false,"pet":false},
  {"id":"hottarakashi-bread","tier":1,"uses":{"flour":2},"starter":false,"story":false,"pet":true},
  {"id":"ajillo","tier":4,"uses":{"olive":2,"chicken":1,"garlic":1,"spice":1},"starter":false,"story":false,"pet":false},
  {"id":"raisin-walnut-bread","tier":1,"uses":{"flour":2,"honey":1},"starter":true,"story":true,"pet":false},
  {"id":"tavce-gravce","tier":2,"uses":{"onion":1,"paprika":1,"tomato":1,"spice":2,"white-beans":1},"starter":false,"story":false,"pet":false},
  {"id":"biryani","tier":6,"uses":{"rice":2,"chicken":1,"spice":2,"onion":1,"bulgarian-yogurt":1},"starter":false,"story":false,"pet":false},
  {"id":"chicken-couscous","tier":4,"uses":{"flour":1,"chicken":1,"carrot":1,"paprika":1,"tomato":1,"spice":1,"olive":1},"starter":false,"story":false,"pet":false},
  {"id":"chicken-sukiyaki","tier":5,"uses":{"chicken":2,"onion":2,"rice":1,"romanian-honey":1},"starter":false,"story":false,"pet":false},
  {"id":"chicken-curry","tier":5,"uses":{"chicken":1,"carrot":1,"spice":2,"rice":1,"romanian-honey":1},"starter":false,"story":false,"pet":false},
  {"id":"okonomiyaki","tier":1,"uses":{"sarmale-cabbage":2,"flour":1},"starter":false,"story":false,"pet":true},
  {"id":"acqua-pazza","tier":2,"uses":{"danube-fish":2,"tomato":1,"olive":1},"starter":false,"story":false,"pet":false},
];

/** 飲食店街と、そこに出るお店の料理（店の建物つき）と、屋台の置き場（奥は珍しい料理だけ） */
export const STREET_LIST = [
  {"id":"s1","dishes":[{"id":"byrek","city":"ティラナ","rarity":"rare","shop":"byrek"},{"id":"sufllaqe","city":"ティラナ","rarity":"common","shop":"sufllaqe"},{"id":"qofte","city":"ティラナ","rarity":"uncommon","shop":"gjelltore"}],"carts":[{"id":"ring-1","back":false},{"id":"ring-2","back":true}]},
  {"id":"s2","dishes":[{"id":"kebapi","city":"スコピエ","rarity":"uncommon","shop":"kosmos"},{"id":"tavche","city":"スコピエ","rarity":"rare","shop":"kosmos"},{"id":"doner","city":"スコピエ","rarity":"uncommon","shop":"doner"},{"id":"bakery","city":"スコピエ","rarity":"common","shop":"panpan"},{"id":"leca-chorba","city":"スコピエ","rarity":"common","shop":"chorba"}],"carts":[{"id":"old-1","back":false},{"id":"old-2","back":false},{"id":"old-3","back":true}]},
  {"id":"s3","dishes":[{"id":"banitsa","city":"ソフィア","rarity":"uncommon","shop":"banitsa"},{"id":"musaka","city":"ソフィア","rarity":"rare","shop":"musaka"},{"id":"mekitsa","city":"ソフィア","rarity":"uncommon","shop":"mekitsa"},{"id":"sarmale","city":"ブカレスト","rarity":"common","shop":"cafe"},{"id":"papanasi","city":"ブカレスト","rarity":"common","shop":"papanasi"}],"carts":[{"id":"new-1","back":false},{"id":"new-2","back":false},{"id":"new-3","back":false},{"id":"new-4","back":false},{"id":"new-5","back":true}]},
];

/** 名所（建つ順。希少度と、進みに効くものの鍵。`shot` は撮ると効く名所） */
export const MARK_LIST = [
  {"id":"white-stairs","order":0,"rarity":"common","likes":["d:assassins-pasta","d:choco-cheesecake","o:sufllaqe","o:byrek","t:tirana","m:olive","m:garlic"],"shot":null},
  {"id":"river-galleon","order":1,"rarity":"common","likes":["d:raisin-walnut-bread","d:cheese-olive-focaccia","o:bakery","o:qofte","t:skopje","m:honey","m:onion"],"shot":"l:white-stairs"},
  {"id":"queue-diner","order":2,"rarity":"uncommon","likes":["d:hottarakashi-bread","d:tavce-gravce","o:tavche","o:kebapi","t:skopje","m:tomato","m:paprika"],"shot":"l:white-stairs"},
  {"id":"statue-bridge","order":3,"rarity":"common","likes":["d:assassins-pasta","d:olive-margherita","o:doner","o:mekitsa","t:sofia","m:flour","m:carrot"],"shot":"l:white-stairs"},
  {"id":"city-arch","order":4,"rarity":"uncommon","likes":["d:raisin-walnut-bread","d:chicken-cream-stew","o:leca-chorba","o:sufllaqe","t:tirana","m:olive","m:potato"],"shot":"l:white-stairs"},
  {"id":"hill-fortress","order":5,"rarity":"common","likes":["d:hottarakashi-bread","d:cheese-olive-focaccia","o:bakery","o:byrek","t:skopje","m:honey","m:garlic"],"shot":"l:river-galleon"},
  {"id":"canyon-boathouse","order":6,"rarity":"uncommon","likes":["d:raisin-walnut-bread","d:acqua-pazza","o:kebapi","o:qofte","t:belgrade","m:tomato","m:onion"],"shot":"l:queue-diner"},
  {"id":"terrace-cafe","order":7,"rarity":"rare","likes":["d:hottarakashi-bread","d:ajillo","o:tavche","o:banitsa","t:skopje","m:flour","m:paprika"],"shot":"l:statue-bridge"},
  {"id":"honey-fair","order":8,"rarity":"common","likes":["d:raisin-walnut-bread","d:olive-margherita","o:doner","o:sufllaqe","t:tirana","m:honey","m:potato"],"shot":"l:city-arch"},
  {"id":"spice-market","order":9,"rarity":"common","likes":["d:assassins-pasta","d:tavce-gravce","o:leca-chorba","o:byrek","t:skopje","m:olive","m:spice"],"shot":"l:hill-fortress"},
  {"id":"mountain-cookie-stand","order":10,"rarity":"uncommon","likes":["d:hottarakashi-bread","d:choco-cheesecake","o:bakery","o:qofte","t:tirana","m:flour","m:carrot"],"shot":"l:canyon-boathouse"},
  {"id":"yogurt-shop","order":11,"rarity":"common","likes":["d:raisin-walnut-bread","d:biryani","o:banitsa","o:kebapi","t:sofia","m:tomato","m:onion"],"shot":"l:terrace-cafe"},
  {"id":"xmas-market-theatre","order":12,"rarity":"uncommon","likes":["d:hottarakashi-bread","d:chicken-cream-stew","o:musaka","o:doner","t:sofia","m:honey","m:garlic"],"shot":"l:honey-fair"},
  {"id":"mineral-baths","order":13,"rarity":"common","likes":["d:assassins-pasta","d:acqua-pazza","o:mekitsa","o:leca-chorba","t:belgrade","m:olive","m:paprika"],"shot":"l:spice-market"},
  {"id":"column-theatre","order":14,"rarity":"uncommon","likes":["d:raisin-walnut-bread","d:ajillo","o:banitsa","o:sufllaqe","t:tirana","m:flour","m:potato"],"shot":"l:mountain-cookie-stand"},
  {"id":"xmas-market-big","order":15,"rarity":"rare","likes":["d:hottarakashi-bread","d:biryani","o:musaka","o:byrek","t:sofia","m:tomato","m:spice"],"shot":"l:yogurt-shop"},
  {"id":"oldtown-terrace","order":16,"rarity":"common","likes":["d:raisin-walnut-bread","d:chicken-couscous","o:sarmale","o:qofte","t:bucharest","m:honey","m:carrot"],"shot":"l:xmas-market-theatre"},
  {"id":"drip-coffee","order":17,"rarity":"common","likes":["d:assassins-pasta","d:chicken-curry","o:papanasi","o:bakery","t:bucharest","m:olive","m:garlic"],"shot":"l:mineral-baths"},
  {"id":"light-bookstore","order":18,"rarity":"uncommon","likes":["d:raisin-walnut-bread","d:choco-cheesecake","o:mekitsa","o:kebapi","t:tirana","m:flour","m:paprika"],"shot":"l:column-theatre"},
  {"id":"ferris-wheel","order":19,"rarity":"common","likes":["d:hottarakashi-bread","d:chicken-sukiyaki","o:musaka","o:byrek","t:sofia","m:tomato","m:onion"],"shot":"l:xmas-market-big"},
  {"id":"space-capsule","order":20,"rarity":"uncommon","likes":["d:assassins-pasta","d:chicken-couscous","o:doner","o:leca-chorba","t:bucharest","m:honey","m:spice"],"shot":"l:oldtown-terrace"},
  {"id":"sarmale-diner","order":21,"rarity":"common","likes":["d:hottarakashi-bread","d:okonomiyaki","o:sarmale","o:papanasi","t:bucharest","t:timisoara","m:olive","m:potato"],"shot":"l:drip-coffee"},
  {"id":"cobble-street","order":22,"rarity":"uncommon","likes":["d:raisin-walnut-bread","d:acqua-pazza","o:kebapi","o:qofte","t:belgrade","t:skopje","m:flour","m:garlic"],"shot":"l:light-bookstore"},
];
