/**
 * 記事（`/travel/serbia/belgrade/bus-station`）の中身。**自動生成。手で直さない。**
 *
 * 元は台本 `python/data/guide/serbia/belgrade/bus-station.json` と `streams/YYYY/MM/*.facts.json`。
 * 直すなら台本か facts のほうを直して、`python3 python/guide_article.py serbia/belgrade/bus-station` で焼き直す。
 * 一言の字・額・場面の秒は facts から写している。足し算の額は道具が出している。
 */
import type { GuideArticle } from "@/components/travel/article/types";

export const ARTICLE: GuideArticle = /* BEGIN GUIDE */
{
 "slug": "bus-station",
 "title": "ベオグラードのバスターミナルで「300」と言われたら入場料だった【2026年12月】QRが読めずに窓口へ",
 "h1": [
  "ベオグラードのバスターミナルで「300」と言われたら入場料だった【2026年12月】",
  "QRが読めずに窓口へ"
 ],
 "description": "2026年12月、ベオグラードのバスターミナルからスプリト行きのフリックスバスに乗った配信者あやとの記録。券売機で読めなかった乗車券のQR、窓口で言われた「300」の意味、46番の乗り場、11時間半のバスの中まで。",
 "lead": "セルビアからクロアチアのスプリトへ、11時間半のバスに乗った日の記録です。ベオグラードのバスターミナルでは乗車券のQRが券売機で読めず、窓口で言われた「300」の意味も分からなくて、出発まで焦りっぱなしでした。",
 "cover": {
  "src": "/travel/serbia/belgrade/bus-station-960.webp",
  "srcSet": "/travel/serbia/belgrade/bus-station-480.webp 480w, /travel/serbia/belgrade/bus-station-960.webp 960w",
  "w": 960,
  "h": 1280,
  "alt": "ベオグラードのバスターミナルの入口。キリル文字の看板と青い光の入口（2026年12月12日）",
  "day": "2026-12-12",
  "v": "9Uafe7wiY0Y"
 },
 "items": 0,
 "streams": {
  "country": "croatia",
  "city": "クロアチア",
  "videos": [
   "9Uafe7wiY0Y"
  ]
 },
 "answer": {
  "id": "answer",
  "h": "ベオグラードのバスターミナルで困ったことは？",
  "toc": "どうだった？",
  "icon": "bus",
  "text": "乗車券のQRが券売機で読めず、窓口で言われた「300」は、乗り場に入るための入場料300ディナールでした。",
  "days": [],
  "points": [
   {
    "head": "QR",
    "text": "乗車券のQRを券売機に読ませると、形式が正しくないと出ました。"
   },
   {
    "head": "入場料",
    "text": "窓口で300ディナールを払いました。乗り場に入るための入場料のようです。"
   },
   {
    "head": "乗り場",
    "text": "フリックスバスの乗り場は46番でした。"
   }
  ],
  "note": "2026年12月12日に乗ったときの記録です。"
 },
 "sections": [
  {
   "id": "terminal",
   "h": "ベオグラードのバスターミナルはどんな所？",
   "toc": "ターミナル",
   "icon": "station",
   "answer": "空港みたいに大きなターミナルで、思っていたより難しかったです。",
   "body": [
    {
     "text": "売店もある、しっかりしたバスターミナル。今まで見た中でいちばん本格的でした。"
    },
    {
     "text": "中に入ると、自分がどこにいるのかも、案内の表示の意味も分かりません。気づくと、出発まであと30分しかありませんでした。"
    }
   ],
   "scene": {
    "v": "9Uafe7wiY0Y",
    "t": 1870,
    "date": "2026-12-12"
   }
  },
  {
   "id": "qr",
   "h": "乗車券のQRは、券売機で読めた？",
   "toc": "QRが読めない",
   "icon": "ticket",
   "answer": "読めませんでした。黄色い画面が一瞬だけ出て、QRコードの形式が正しくないと言われました。",
   "body": [
    {
     "text": "画面がすぐ消えてしまうので、何度もやり直して黄色い画面を撮影し、Geminiに聞いて、やっと意味が分かりました。"
    },
    {
     "text": "券売機はあきらめて、窓口へ。"
    }
   ],
   "scene": {
    "v": "9Uafe7wiY0Y",
    "t": 2100,
    "date": "2026-12-12"
   }
  },
  {
   "id": "window",
   "h": "窓口で言われた「300」は何？",
   "toc": "窓口の「300」",
   "icon": "currency",
   "answer": "乗り場に入るための入場料、300ディナールのことでした。",
   "body": [
    {
     "text": "窓口の人が何を言っているのか、まったく分かりませんでした。"
    },
    {
     "photo": {
      "src": "/travel/serbia/belgrade/bus-windows-960.webp",
      "srcSet": "/travel/serbia/belgrade/bus-windows-480.webp 480w, /travel/serbia/belgrade/bus-windows-960.webp 900w",
      "w": 900,
      "h": 800,
      "alt": "バスターミナルの切符の窓口。番号の札が並ぶ（2026年12月12日）",
      "day": "2026-12-12",
      "v": "9Uafe7wiY0Y"
     }
    },
    {
     "text": "「300」と聞いて、乗り場の300番のことだと思っていたら、300ディナールを払えという意味でした。"
    }
   ],
   "scene": {
    "v": "9Uafe7wiY0Y",
    "t": 2430,
    "date": "2026-12-12"
   }
  },
  {
   "id": "platform",
   "h": "フリックスバスの乗り場はどこだった？",
   "toc": "乗り場",
   "icon": "signpost",
   "answer": "46番でした。思っていた番号とは違いました。",
   "body": [
    {
     "text": "最初は3番、次は14番だと思って探していました。"
    },
    {
     "photo": {
      "src": "/travel/serbia/belgrade/bus-flixbus-960.webp",
      "srcSet": "/travel/serbia/belgrade/bus-flixbus-480.webp 480w, /travel/serbia/belgrade/bus-flixbus-960.webp 960w",
      "w": 960,
      "h": 1280,
      "alt": "乗り場に停まった緑のフリックスバス。荷物入れが開いている（2026年12月12日）",
      "day": "2026-12-12",
      "v": "9Uafe7wiY0Y"
     }
    },
    {
     "text": "乗れてほっとしました。"
    },
    {
     "quote": {
      "q": "マジ5分前とかについてたら絶対間に合えへんかったね。",
      "at": {
       "v": "9Uafe7wiY0Y",
       "t": 3280,
       "date": "2026-12-12"
      }
     }
    }
   ],
   "scene": {
    "v": "9Uafe7wiY0Y",
    "t": 2640,
    "date": "2026-12-12"
   }
  },
  {
   "id": "inside",
   "h": "11時間半のバスの中はどうだった？",
   "toc": "バスの中",
   "icon": "bus",
   "answer": "天井が高くて窓が見やすく、充電も使い放題。ただ、座席は結構硬めでした。",
   "body": [
    {
     "text": "トイレも付いています。"
    },
    {
     "text": "土曜日なのに、バスはかなり空いていました。"
    },
    {
     "text": "乗るのは11時間半。早めに着いておくと安心です。"
    }
   ],
   "scene": {
    "v": "9Uafe7wiY0Y",
    "t": 3240,
    "date": "2026-12-12"
   }
  }
 ],
 "shorts": [
  {
   "youtube": "AqijJ8xKUxs",
   "tiktok": "https://www.tiktok.com/@ayato_arigato/video/7720694383359692050",
   "at": "2026-12-22T21:30:00+09:00"
  }
 ],
 "published": "2026-12-18",
 "updated": "2026-12-20",
 "hash": "3cb3993e736e8f1d"
}
/* END GUIDE */;
