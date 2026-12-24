/**
 * 記事（`/travel/bulgaria/sofia/prices`）の中身。**自動生成。手で直さない。**
 *
 * 元は台本 `python/data/guide/bulgaria/sofia/prices.json` と `streams/YYYY/MM/*.facts.json`。
 * 直すなら台本か facts のほうを直して、`python3 python/guide_article.py bulgaria/sofia/prices` で焼き直す。
 * 一言の字・額・場面の秒は facts から写している。足し算の額は道具が出している。
 */
import type { GuideArticle } from "@/components/travel/article/types";

export const ARTICLE: GuideArticle = /* BEGIN GUIDE */
{
 "slug": "prices",
 "title": "ブルガリアの物価【2026年11月】首都ソフィアで見た実際の値段11品",
 "h1": [
  "ブルガリアの物価【2026年11月】",
  "首都ソフィアで見た実際の値段11品"
 ],
 "description": "ブルガリアの物価は EU でいちばん低いのに、北マケドニアから入ると高く感じた。2026年11月の首都ソフィアで、ホステルは1,500円、市場のチキンケバブは3ユーロ、パン屋のバニツァは3.6ユーロ（638円）。配信者あやとの記録。",
 "lead": "ソフィアに6日ほどいて、市場・パン屋・モールで値段を見て回った。先に答えると、北マケドニアより高い。",
 "cover": null,
 "items": 11,
 "streams": {
  "country": "bulgaria",
  "city": "ソフィア",
  "videos": [
   "jnKVIXn4qQs",
   "zDHHuafmP1A",
   "aGOz5otlEs8",
   "hJ6vFAGX3rI",
   "2EKBYEnv850"
  ]
 },
 "answer": {
  "id": "answer",
  "h": "いくらかかった？",
  "toc": "いくら？",
  "icon": "wallet",
  "text": "北マケドニアより高い。ホステルは1,500円、外食はチキンケバブで約600〜900円。宿とケバブで約2,100円だった。",
  "days": [
   {
    "label": "宿と外食の日",
    "sum": "約2,100円",
    "value": 2100,
    "parts": [
     {
      "label": "宿（ホステル）",
      "amount": "1,500円",
      "at": {
       "v": "jnKVIXn4qQs",
       "t": 1020,
       "date": "2026-11-13"
      }
     },
     {
      "label": "女性市場のチキンケバブ",
      "amount": "約600円",
      "at": {
       "v": "jnKVIXn4qQs",
       "t": 1530,
       "date": "2026-11-13"
      }
     }
    ]
   },
   {
    "label": "パン屋にも寄った日",
    "sum": "約2,738円",
    "value": 2738,
    "parts": [
     {
      "label": "宿（ホステル）",
      "amount": "1,500円",
      "at": {
       "v": "jnKVIXn4qQs",
       "t": 1020,
       "date": "2026-11-13"
      }
     },
     {
      "label": "女性市場のチキンケバブ",
      "amount": "約600円",
      "at": {
       "v": "jnKVIXn4qQs",
       "t": 1530,
       "date": "2026-11-13"
      }
     },
     {
      "label": "パン屋のバニツァ",
      "amount": "638円",
      "at": {
       "v": "hJ6vFAGX3rI",
       "t": 2370,
       "date": "2026-11-15"
      }
     }
    ]
   },
   {
    "label": "防寒具を買った日",
    "sum": "約5,100円",
    "value": 5100,
    "parts": [
     {
      "label": "宿（ホステル）",
      "amount": "1,500円",
      "at": {
       "v": "jnKVIXn4qQs",
       "t": 1020,
       "date": "2026-11-13"
      }
     },
     {
      "label": "女性市場のチキンケバブ",
      "amount": "約600円",
      "at": {
       "v": "jnKVIXn4qQs",
       "t": 1530,
       "date": "2026-11-13"
      }
     },
     {
      "label": "Sinsay の袖なしダウン",
      "amount": "約3,000円",
      "at": {
       "v": "zDHHuafmP1A",
       "t": 5535,
       "date": "2026-11-14"
      }
     }
    ]
   }
  ],
  "points": [
   {
    "head": "高かった",
    "text": "外食とモールの服。歩行者通りのチキンケバブは900円、H&M のダウンは8,000円だった。"
   },
   {
    "head": "安かった",
    "text": "市場のスパイスと飲み物。コリアンダーパウダーは100gで0.4ユーロ、ボザは1Lで約150円。"
   },
   {
    "head": "宿は？",
    "text": "屋根裏の25人部屋のホステルで1,500円。この値段にしては当たりだった。"
   }
  ],
  "note": "円は、あやとがその場で円に直して言った額。値札はユーロだった。3ユーロを約600円、15ユーロを約3,000円と言ったのは、そのときの率より高めの換算。"
 },
 "sections": [
  {
   "id": "eat",
   "h": "外食はいくら？",
   "toc": "外食",
   "icon": "cafe",
   "table": {
    "caption": "外食の値段（2026年11月）",
    "rows": [
     {
      "what": "チキンケバブ ミディアム（女性市場）",
      "amount": "3ユーロ・約600円",
      "at": {
       "v": "jnKVIXn4qQs",
       "t": 1530,
       "date": "2026-11-13"
      }
     },
     {
      "what": "チキンケバブ（歩行者通りの店）",
      "amount": "900円",
      "at": {
       "v": "2EKBYEnv850",
       "t": 6370,
       "date": "2026-11-16"
      }
     },
     {
      "what": "バニツァ チーズと卵（パン屋フレバー）",
      "amount": "3.6ユーロ・638円",
      "at": {
       "v": "hJ6vFAGX3rI",
       "t": 2370,
       "date": "2026-11-15"
      }
     },
     {
      "what": "ムサカ（女性市場の食堂）",
      "amount": "3ユーロ",
      "at": {
       "v": "aGOz5otlEs8",
       "t": 6245,
       "date": "2026-11-17"
      }
     }
    ]
   },
   "answer": "チキンケバブは市場で3ユーロ（約600円）、歩行者通りで900円。ムサカは3ユーロだった。",
   "body": [
    {
     "text": "女性市場の奥のケバブ屋では、チキンケバブのミディアムが3ユーロ、約600円だった。"
    },
    {
     "text": "歩行者通りの店では、チキンケバブが900円。結構高いと感じた。"
    },
    {
     "text": "パン屋フレバーでは、定番らしいチーズと卵のバニツァを選んだ。3.6ユーロ、日本円で638円。"
    },
    {
     "text": "女性市場の中のブルガリア料理の店「ピストル36」では、4ユーロぐらいでお任せにしてもらった。出てきたムサカは3ユーロ。"
    },
    {
     "quote": {
      "q": "肉じが[肉じゃが]の分厚いオムレツをしたみたいな感じ",
      "at": {
       "v": "aGOz5otlEs8",
       "t": 6525,
       "date": "2026-11-17"
      }
     }
    }
   ],
   "scene": {
    "v": "jnKVIXn4qQs",
    "t": 1530,
    "date": "2026-11-13"
   }
  },
  {
   "id": "market",
   "h": "市場とスーパーの値段は？",
   "toc": "市場とスーパー",
   "icon": "basket",
   "table": {
    "caption": "市場とスーパーの値段（2026年11月）",
    "rows": [
     {
      "what": "コリアンダーパウダー 100g（女性市場）",
      "amount": "0.4ユーロ",
      "at": {
       "v": "jnKVIXn4qQs",
       "t": 1230,
       "date": "2026-11-13"
      }
     },
     {
      "what": "ボザ 1L",
      "amount": "約150円",
      "at": {
       "v": "zDHHuafmP1A",
       "t": 2945,
       "date": "2026-11-14"
      }
     }
    ]
   },
   "answer": "コリアンダーパウダーは100gで0.4ユーロ、ボザは1Lで約150円だった。",
   "body": [
    {
     "text": "女性市場のスパイス店では、紅茶やスパイスが瓶に入って量り売りされていた。"
    },
    {
     "text": "リドルには、北マケドニアでは売っていなかったハード系のパンがたくさん並んでいた。"
    },
    {
     "text": "ボザは1Lで約150円だった。"
    }
   ]
  },
  {
   "id": "stay",
   "h": "宿はいくら？",
   "toc": "宿",
   "icon": "bunk",
   "table": {
    "caption": "宿の値段（2026年11月）",
    "rows": [
     {
      "what": "ホステル（屋根裏の25人部屋）",
      "amount": "1,500円",
      "at": {
       "v": "jnKVIXn4qQs",
       "t": 1020,
       "date": "2026-11-13"
      }
     }
    ]
   },
   "answer": "屋根裏の25人部屋のホステルで1,500円。この値段にしては当たりだった。",
   "body": [
    {
     "text": "ホステルは紅茶が飲み放題で、お湯も出る。"
    },
    {
     "text": "泊まっているのは、若いヨーロッパ人が8割ぐらい。"
    }
   ]
  },
  {
   "id": "mall",
   "h": "モールの服はいくら？",
   "toc": "モールの服",
   "icon": "jacket",
   "table": {
    "caption": "モールとリドルの値段（2026年11月14日）",
    "rows": [
     {
      "what": "ダウン（リドル）",
      "amount": "約1,800円",
      "at": {
       "v": "zDHHuafmP1A",
       "t": 2490,
       "date": "2026-11-14"
      }
     },
     {
      "what": "ダウン（H&M）",
      "amount": "8,000円",
      "at": {
       "v": "zDHHuafmP1A",
       "t": 4690,
       "date": "2026-11-14"
      }
     },
     {
      "what": "袖なしダウン（Sinsay）",
      "amount": "15ユーロ・約3,000円",
      "at": {
       "v": "zDHHuafmP1A",
       "t": 5535,
       "date": "2026-11-14"
      }
     },
     {
      "what": "マッサージチェア 5分",
      "amount": "1ユーロ",
      "at": {
       "v": "zDHHuafmP1A",
       "t": 7320,
       "date": "2026-11-14"
      }
     }
    ]
   },
   "answer": "Sinsay の袖なしダウンが15ユーロ（約3,000円）。H&M のダウンは8,000円で、高いと感じた。",
   "body": [
    {
     "text": "リドルの服売り場のダウンは約1,800円。似合わないと見送った。"
    },
    {
     "text": "モールの H&M では、ダウンが8,000円。高いと感じた。"
    },
    {
     "text": "Sinsay で見つけた袖なしダウンは15ユーロ、約3,000円。Sサイズだったが、着てみるとちょうどよかった。"
    },
    {
     "quote": {
      "q": "この7年ぐらい黒以外の服買ったことない",
      "at": {
       "v": "zDHHuafmP1A",
       "t": 4950,
       "date": "2026-11-14"
      }
     }
    },
    {
     "text": "モールのマッサージチェアは1ユーロで5分。小銭が無く、この日は使わなかった。"
    }
   ]
  },
  {
   "id": "compare",
   "h": "北マケドニアと比べると？",
   "toc": "ほかと比べて",
   "icon": "globe",
   "answer": "高い。アルバニアと北マケドニアは割と安かったが、ブルガリアで EU に戻って高さに驚いた。",
   "body": [
    {
     "text": "そのかわり女性市場は、北マケドニアやアルバニアの市場より清潔だと感じた。"
    }
   ],
   "pairs": [
    {
     "head": "北マケドニア",
     "text": "割と安かった。ブルガリアは EU に戻って高い。"
    },
    {
     "head": "ジョージア・北欧",
     "text": "ジョージアは激安で、北欧は高かった。"
    }
   ],
   "keyword": {
    "title": "値札のユーロ、円にすると？",
    "lines": [
     "あやとは値札のユーロを、その場で円に直して言っていた。バニツァの3.6ユーロは638円で、欧州中央銀行の率（2026年11月13日、1ユーロ＝176.83円）で出る額とほぼ同じ。",
     "3ユーロを約600円、15ユーロを約3,000円と言ったのは、高めの換算。同じ率なら約530円と約2,650円になる。"
    ],
    "ext": [
     {
      "text": "ブルガリアのお金は、2026年1月1日からユーロ。それまでのレフは、1ユーロ＝1.95583レフで切り替わった。",
      "src": "https://trade.ec.europa.eu/access-to-markets/en/news/bulgaria-adopts-euro-1-january-2026",
      "name": "EU の Access2Markets「Bulgaria adopts the euro on 1 January 2026」",
      "seen": "2026-11-19"
     },
     {
      "text": "2026年11月13日の参照レートは1ユーロ＝176.83円（この率で計算すると、3ユーロは約530円、15ユーロは約2,650円）。",
      "src": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-jpy.en.html",
      "name": "欧州中央銀行の参照レート（ユーロと円）",
      "seen": "2026-12-24"
     }
    ]
   }
  }
 ],
 "before": {
  "title": "行く前に知りたいブルガリアの物価",
  "rows": [
   {
    "head": "物価",
    "text": "ブルガリアの物価は、EU でいちばん低い。2025年は EU 平均より37%低く、平均を100とするとブルガリアは63.2、日本は92.1。それでも北マケドニアから入ると、高く感じる。"
   },
   {
    "head": "外食",
    "text": "ソフィアで見た値段は、市場のチキンケバブもムサカも3ユーロ。投稿を集めた Numbeo（2026年12月14日）では、手ごろな店の食事が15ユーロ、カプチーノが3.24ユーロ。"
   },
   {
    "head": "スーパー",
    "text": "同じ Numbeo で、牛乳1Lが1.76ユーロ、卵12個が3.86ユーロ。あやとが見たボザは、1Lで約150円。"
   },
   {
    "head": "宿",
    "text": "ソフィアのホステルは、屋根裏の25人部屋で1,500円。"
   },
   {
    "head": "交通",
    "text": "ソフィアの地下鉄は1回0.80ユーロ、1日券は2ユーロ、72時間券は7.60ユーロ（2026年1月1日からの額）。街なかには路面電車も走る。"
   },
   {
    "head": "円換算",
    "text": "旅の途中の2026年11月13日は、1ユーロ＝176.83円。3ユーロは約530円、15ユーロは約2,650円になる。"
   },
   {
    "head": "お金",
    "text": "2026年1月1日からユーロ。レフで書かれた古い値段は、1.95583で割るとユーロになる。"
   }
  ],
  "ext": [
   {
    "text": "2025年の消費財・サービスの物価の水準は、EU の国の中でブルガリアがいちばん低く、EU 平均より37%低い。",
    "src": "https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Comparative_price_levels_of_consumer_goods_and_services",
    "name": "Eurostat「Comparative price levels of consumer goods and services」（2026年12月17日のデータ）",
    "seen": "2026-12-24"
   },
   {
    "text": "家計の最終消費支出の物価水準（2025年、EU 平均＝100）は、ブルガリア63.2、日本92.1。",
    "src": "https://ec.europa.eu/eurostat/databrowser/view/prc_ppp_ind_1/default/table",
    "name": "Eurostat の物価水準の表（prc_ppp_ind_1）",
    "seen": "2026-12-24"
   },
   {
    "text": "ソフィアの値段（2026年12月14日更新）。手ごろな店の食事15.00ユーロ、カプチーノ3.24ユーロ、牛乳1L 1.76ユーロ、卵12個 3.86ユーロ。過去12か月に359人が入れた3,620件から。",
    "src": "https://www.numbeo.com/cost-of-living/in/Sofia?displayCurrency=EUR",
    "name": "Numbeo「Cost of Living in Sofia」（利用者の投稿の集計）",
    "seen": "2026-12-24"
   },
   {
    "text": "2026年1月1日からの券。地下鉄の1回券0.80ユーロ、1日券2ユーロ、72時間券7.60ユーロ。",
    "src": "https://www.metropolitan.bg/en/information-for-citizens/trip-cards-sofia-metro",
    "name": "ソフィア地下鉄（Metropolitan）の券の案内",
    "seen": "2026-12-24"
   },
   {
    "text": "2026年11月13日の参照レートは1ユーロ＝176.83円（この率で計算すると、3ユーロは約530円、15ユーロは約2,650円）。",
    "src": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-jpy.en.html",
    "name": "欧州中央銀行の参照レート（ユーロと円）",
    "seen": "2026-12-24"
   },
   {
    "text": "ブルガリアは2026年1月1日にユーロを導入。レフは1ユーロ＝1.95583レフの固定の率で置き換わった。",
    "src": "https://trade.ec.europa.eu/access-to-markets/en/news/bulgaria-adopts-euro-1-january-2026",
    "name": "EU の Access2Markets「Bulgaria adopts the euro on 1 January 2026」",
    "seen": "2026-12-24"
   }
  ]
 },
 "published": "2026-11-19",
 "updated": "2026-12-24",
 "hash": "3a9f7dcab083a5cc"
}
/* END GUIDE */;
