/**
 * 記事（`/travel/germany/berlin/sweets`）の中身。**自動生成。手で直さない。**
 *
 * 元は台本 `python/data/guide/germany/berlin/sweets.json` と `streams/YYYY/MM/*.facts.json`。
 * 直すなら台本か facts のほうを直して、`python3 python/guide_article.py germany/berlin/sweets` で焼き直す。
 * 一言の字・額・場面の秒は facts から写している。足し算の額は道具が出している。
 */
import type { GuideArticle } from "@/components/travel/article/types";

export const ARTICLE: GuideArticle = /* BEGIN GUIDE */
{
 "slug": "sweets",
 "title": "ベルリンのケーキとチョコを食べ歩いた【2024年12月】博物館島のカフェ街から、スーパーの安いチョコまで",
 "h1": [
  "ベルリンのケーキとチョコを食べ歩いた【2024年12月】",
  "博物館島のカフェ街から、スーパーの安いチョコまで"
 ],
 "description": "2024年12月、ドイツのベルリンで甘いものを食べ歩いた配信者あやとの記録。博物館島の近くのカフェ街でチーズケーキとアップルケーキを食べて、リッタースポーツとスーパーの激安チョコも比べた。",
 "lead": "ベルリンでは、博物館島を歩いた日と、その近くのカフェ街でケーキを食べ歩いた日がありました。チョコも食べ比べた、甘いものの記録です。",
 "cover": {
  "src": "/travel/germany/berlin/island-960.webp",
  "srcSet": "/travel/germany/berlin/island-480.webp 480w, /travel/germany/berlin/island-960.webp 960w",
  "w": 960,
  "h": 720,
  "alt": "雪の積もった広場の向こうに、緑の屋根のベルリン大聖堂が建ち、右奥にテレビ塔が見える（2009年2月）",
  "by": "zahi",
  "lic": "CC BY 3.0",
  "page": "https://commons.wikimedia.org/wiki/File:Berlin_Cathedral_and_TV_Tower.JPG"
 },
 "items": 0,
 "streams": {
  "country": "germany",
  "city": "ベルリン",
  "videos": [
   "e6D2cId1SSo",
   "hw5qLPIV3bM",
   "PuSFBmBq9kE"
  ]
 },
 "answer": {
  "id": "answer",
  "h": "ベルリンの甘いものはどうだった？",
  "toc": "どうだった？",
  "icon": "cake",
  "text": "博物館島の近くのカフェ街で、ひたすらケーキを食べ歩きました。チョコは、スーパーの激安のものまで食べました。",
  "days": [],
  "points": [
   {
    "head": "チーズケーキ",
    "text": "朝いちの1軒目は、サクランボとアーモンドが乗ったドイツ風チーズケーキでした。"
   },
   {
    "head": "アップルケーキ",
    "text": "昼ごろの二件目は、ドイツ風アップルケーキでした。"
   },
   {
    "head": "チョコ",
    "text": "スーパーで一番安いチョコレートは、日本円にして大体100円でした。"
   }
  ],
  "note": "2024年12月に食べたときの記録です。店の品や値段は、日と人で変わります。"
 },
 "sections": [
  {
   "id": "island",
   "h": "博物館島はどうだった？",
   "toc": "博物館島",
   "icon": "museum",
   "answer": "川の上に浮く島で、博物館が5個ぐらいありました。",
   "body": [
    {
     "text": "ブランデンブルク門から、ウンター・デン・リンデン通りを歩いて、博物館島へ向かいました。"
    },
    {
     "text": "島の中にあるベルリン大聖堂を見て、そのあとはカフェに入りました。"
    }
   ],
   "scene": {
    "v": "PuSFBmBq9kE",
    "t": 870,
    "date": "2024-12-13"
   }
  },
  {
   "id": "cafe",
   "h": "カフェ街のケーキはどうだった？",
   "toc": "カフェ街のケーキ",
   "icon": "cake",
   "answer": "ドイツにしては量が控えめで、値段も控えめでした。",
   "body": [
    {
     "text": "この日は、博物館島の近くの、地元の人がうろうろするカフェ街で、ひたすらケーキを食べ歩きました。"
    },
    {
     "text": "朝いちの1軒目は、サクランボとアーモンドが乗ったドイツ風チーズケーキです。中の黒い点々は、ケシの実でした。"
    },
    {
     "quote": {
      "q": "非常にうまかったですね",
      "at": {
       "v": "hw5qLPIV3bM",
       "t": 390,
       "date": "2024-12-16"
      }
     }
    },
    {
     "text": "昼ごろの二件目は、ドイツ風アップルケーキ。下の層は、リンゴのクリームになっていました。"
    }
   ],
   "scene": {
    "v": "hw5qLPIV3bM",
    "t": 210,
    "date": "2024-12-16"
   }
  },
  {
   "id": "choco",
   "h": "ドイツのチョコはどうだった？",
   "toc": "チョコ",
   "icon": "gift",
   "answer": "うまいものを食べたい日はリッタースポーツ、安く済ませたい日はミルカにします。",
   "body": [
    {
     "text": "リッタースポーツは1.89ユーロです。ミルカより味が美味しいですが、量は少なくて、値段は少し高いです。"
    },
    {
     "text": "スーパーで一番安いチョコレートは、日本円にして大体100円でした。レーズンとナッツがゴロゴロ入っていて、甘めで「うまい」と思いました。"
    },
    {
     "quote": {
      "q": "チョコは甘ければ甘いほど美味しいと思ってるから好きです",
      "at": {
       "v": "e6D2cId1SSo",
       "t": 1990,
       "date": "2024-12-17"
      }
     }
    },
    {
     "text": "ベルリンでは、知人に提案されたスイーツ食べ歩きもしました。幸せになりました。"
    }
   ],
   "scene": {
    "v": "e6D2cId1SSo",
    "t": 1980,
    "date": "2024-12-17"
   }
  }
 ],
 "published": "2026-12-11",
 "updated": "2026-12-11",
 "hash": "5da2afd4f3b98bb1"
}
/* END GUIDE */;
