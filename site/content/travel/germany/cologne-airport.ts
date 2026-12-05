/**
 * 記事（`/travel/germany/cologne/airport`）の中身。**自動生成。手で直さない。**
 *
 * 元は台本 `python/data/guide/germany/cologne/airport.json` と `streams/YYYY/MM/*.facts.json`。
 * 直すなら台本か facts のほうを直して、`python3 python/guide_article.py germany/cologne/airport` で焼き直す。
 * 一言の字・額・場面の秒は facts から写している。足し算の額は道具が出している。
 */
import type { GuideArticle } from "@/components/travel/article/types";

export const ARTICLE: GuideArticle = /* BEGIN GUIDE */
{
 "slug": "airport",
 "title": "ケルン・ボン空港から出国した【2025年3月】荷物検査と、日数の数え違いに気づいた記録",
 "h1": [
  "ケルン・ボン空港から出国した【2025年3月】",
  "荷物検査と、日数の数え違いに気づいた記録"
 ],
 "description": "2025年3月、ドイツのケルン・ボン空港からトルコへ出国した配信者あやとの記録。荷物検査で毎回要検査の列に回され、搭乗前に180日のうち90日の数え違いに気づいた夜。",
 "lead": "夜に、ケルン・ボン空港からトルコへ出国しました。荷物検査では毎回、要検査の列に回されて、搭乗前には、180日のうち90日の数え方を間違えていたことに気づいた記録です。",
 "cover": {
  "src": "/travel/germany/cologne/airport-960.webp",
  "srcSet": "/travel/germany/cologne/airport-480.webp 480w, /travel/germany/cologne/airport-960.webp 960w",
  "w": 960,
  "h": 540,
  "alt": "ケルン・ボン空港のターミナル1の建物。青空の下、屋根の上に塔があり、手前の駐車場に車が並んでいる",
  "by": "Raimond Spekking",
  "lic": "CC BY-SA 4.0",
  "page": "https://commons.wikimedia.org/wiki/File:K%C3%B6ln_Bonn_Airport_-_Terminal_1-0266.jpg"
 },
 "items": 0,
 "streams": {
  "country": "germany",
  "city": "ケルン",
  "videos": [
   "iv2max-f4QU"
  ]
 },
 "answer": {
  "id": "answer",
  "h": "ケルン・ボン空港からの出国はどうだった？",
  "toc": "どうだった？",
  "icon": "airport",
  "text": "24時45分の便の3時間前ぐらいに着いて、荷物検査では毎回、要検査の列に回されました。ベルギーで買ったサンドイッチソースが引っかかりましたが、調べてもらってOKが出て、持ち込めました。",
  "days": [],
  "points": [
   {
    "head": "検査",
    "text": "荷物検査では毎回、要検査の列に回されます。"
   },
   {
    "head": "液体",
    "text": "100ml以上の液体はアウトで、歯磨きなども超えていました。"
   },
   {
    "head": "日数",
    "text": "180日のうち90日というルールを、完全に間違えて数えていました。"
   }
  ],
  "note": "2025年3月29日に出国したときの記録です。荷物検査の様子は、日と人で変わります。"
 },
 "sections": [
  {
   "id": "check",
   "h": "荷物検査はどうだった？",
   "toc": "荷物検査",
   "icon": "suitcase",
   "answer": "毎回、要検査の列に回されて、サンドイッチソースと歯磨きが引っかかりました。",
   "body": [
    {
     "text": "夜10時ごろ、ケルン・ボン空港に着きました。24時45分の便の3時間前ぐらいで、ホステルにいても暇なので、早めに出発しました。"
    },
    {
     "text": "荷物検査では、毎回「要検査」の列に回されます。100ml以上の液体はアウトで、歯磨きなども超えていました。"
    },
    {
     "text": "ベルギーで買った350mlのサンドイッチソースも引っかかりました。調べてもらってOKが出て、持ち込めました。"
    },
    {
     "text": "100ml以上の液体は、持ち込む前に確かめておくと安心です。"
    }
   ],
   "scene": {
    "v": "iv2max-f4QU",
    "t": 170,
    "date": "2025-03-29"
   }
  },
  {
   "id": "days",
   "h": "ヨーロッパにいた日数の数え方はどうだった？",
   "toc": "日数",
   "icon": "passport",
   "answer": "180日のうち90日というルールを、完全に間違えて数えていました。",
   "body": [
    {
     "text": "ヨーロッパには、9月から12月まで90日間いて、イギリスには60日間いました。"
    },
    {
     "text": "調べたら、1ヶ月以内なら許してくれるか罰金、と出てきました。期間が半年になると、別室行きだったかもしれません。"
    },
    {
     "text": "180日のうち90日は、今から見て後ろ向きの180日を数えるルールでした。"
    },
    {
     "quote": {
      "q": "僕もそれちびりかけました",
      "at": {
       "v": "iv2max-f4QU",
       "t": 420,
       "date": "2025-03-29"
      }
     }
    }
   ],
   "scene": {
    "v": "iv2max-f4QU",
    "t": 275,
    "date": "2025-03-29"
   }
  },
  {
   "id": "wait",
   "h": "搭乗までの時間はどうだった？",
   "toc": "搭乗まで",
   "icon": "plane",
   "answer": "空港で1時間半ほどゆっくりして、搭乗開始はその40分ほどあとでした。",
   "body": [
    {
     "text": "空港に着いて1時間半ほどゆっくりして、搭乗開始は、そこから40分ほどあとでした。"
    },
    {
     "text": "3ヶ月で終わる予定だったヨーロッパ旅が、気づけば半年になりました。トルコに着いたら、この半年の振り返りを、YouTubeの投稿とショート動画にすると予告しました。"
    },
    {
     "text": "トルコに着くと、日本との時差が2時間近づきます。"
    }
   ],
   "scene": {
    "v": "iv2max-f4QU",
    "t": 490,
    "date": "2025-03-29"
   }
  }
 ],
 "published": "2026-12-05",
 "updated": "2026-12-05",
 "hash": "df43a6ad78b8d896"
}
/* END GUIDE */;
