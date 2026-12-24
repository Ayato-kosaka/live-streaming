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
 "title": "ベオグラードのバスターミナルは入場料300ディナール【2026年12月】QRが読めず窓口へ",
 "h1": [
  "ベオグラードのバスターミナルは入場料300ディナール【2026年12月】",
  "QRが読めず窓口へ"
 ],
 "description": "ベオグラードのバスターミナルの入場料は300ディナール（約440円）。フリックスバスの乗車券とは別に、窓口で、現金で払います。2026年12月、券売機でQRが読めずに焦った窓口と、46番の乗り場、スプリトまで11時間半のバスの中の記録です。",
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
    "text": "窓口で300ディナールを払いました。乗り場に入るための入場料でした。"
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
 "before": {
  "title": "行く前に知りたい入場料の払いかた",
  "rows": [
   {
    "head": "入場料",
    "text": "乗り場に入るのに300ディナール（2026年12月24日のレートで約440円）。フリックスバスの案内では、ターミナルの窓口で、現金だけで払う。"
   },
   {
    "head": "払う人",
    "text": "フリックスバスのように、よそで買った切符の人は別に払う。ターミナルで買った切符には、入場料が入っていることもある（2024年10月の記事と旅行案内）。"
   },
   {
    "head": "QR",
    "text": "フリックスバスの乗車券のQRは、2026年12月12日は券売機で読めなかった。入場料は窓口で払う。ターミナルの公式サイトで買った切符なら、スマホのQRを券売機にかざして紙に印刷すると、それが乗り場の入場券になる（2024年10月の記事）。"
   },
   {
    "head": "窓口",
    "text": "入場券の列は、バスに乗り遅れかねないほど長いと書く旅行案内もある。時間には余裕を見ておくと安心。"
   },
   {
    "head": "場所",
    "text": "新ベオグラードのブロック42。鉄道の新ベオグラード駅の向かいで、2024年9月末に移ってきた。中心部にあった旧ターミナルは閉まっている。"
   },
   {
    "head": "行き方",
    "text": "中心部のゼレニ・ヴェナツから95番のバスで、「Beogradska autobuska stanica」で降りる。カレメグダンと結んでいた11番のトラムは運休中（2026年12月24日に確認）。市内のバスとトラムは、E番の急行バスのほかは無料（2026年）。"
   },
   {
    "head": "館内",
    "text": "ターミナルは24時間開いている。カフェ・パン屋・両替所があり、トイレは100ディナール（2024年10月の記事）。"
   }
  ],
  "ext": [
   {
    "text": "ベオグラードの停留所はバスターミナル（Blok 42）。乗り場に入るには、バスターミナルの使用料300ディナールを、ターミナルの窓口で、現金だけで払う。",
    "src": "https://global.flixbus.com/bus-routes/bus-belgrade-split",
    "name": "FlixBus「Bus Belgrade → Split」（停留所の案内）",
    "seen": "2026-12-24"
   },
   {
    "text": "バスターミナル（BAS）の住所は Antifašističke borbe 46、新ベオグラード。ターミナルは0時から24時まで開いている。",
    "src": "https://www.bas.rs/sr",
    "name": "ベオグラード・バスターミナル（BAS）公式サイト",
    "seen": "2026-12-24"
   },
   {
    "text": "2024年10月9日の記事。BASの公式サイトで買った切符は、ターミナルの券売機にQRをかざして印刷しないと使えない。印刷した切符が乗り場の入場券になる。",
    "src": "https://www.kurir.rs/vesti/drustvo/9459152/KAKO-KUPITI-AUTOBUSKU-KARTU-ONLINE-BAS-uveo-veliku-novinu-ovo-je-DETALJNO-UPUTSTVO-za-kupovinu-preko-interneta-KORAK-PO-KORAK",
    "name": "Kurir「BASの切符をネットで買う手順」（2024年10月9日、セルビア語）",
    "seen": "2026-12-24"
   },
   {
    "text": "2024年10月3日の記事の、利用者の話。ニシュ行きの切符をターミナルで買うと、それで乗り場に入れて、入場券の300ディナールは別にかからない。",
    "src": "https://biznis.kurir.rs/novcanik/9453325/cena-karte-od-beograda-do-nisa",
    "name": "Biznis Kurir「ベオグラードからニシュへの切符の値段」（2024年10月3日、セルビア語）",
    "seen": "2026-12-24"
   },
   {
    "text": "2024年10月1日の記事。バスターミナルは先週末（9月末）に、中心部のサヴァ広場から新ベオグラードのブロック42へ移った。乗り場の入場券は300ディナールで、入口の機械にバーコードを読ませる。当時は、95番のバスがゼレニ・ヴェナツ、11番のトラムがカレメグダンを結んでいた。仮の建物にカフェ・パン屋・両替所があり、トイレは100ディナール。",
    "src": "https://www.novosti.rs/beograd/vesti/1414482/beogradska-autobuska-stanica-bas-nova-autobuska-stanica-blok-42-novi-beograd-autobusi-putovanje-medjugradski-prevoz",
    "name": "Večernje novosti「ブロック42の新しいバスターミナル」（2024年10月1日、セルビア語）",
    "seen": "2026-12-24"
   },
   {
    "text": "95番のバスは、バスターミナルの停留所（Beogradska autobuska stanica）とゼレニ・ヴェナツ（Zeleni venac）に停まる。時刻は2026年12月24日に確かめたとある。",
    "src": "https://busevi.rs/en/linija-95",
    "name": "busevi.rs「Line 95 timetable」（市の会社とは別の、時刻の案内）",
    "seen": "2026-12-24"
   },
   {
    "text": "市の交通会社の路線の一覧。カレメグダンとブロック45を結ぶトラム11番は「一時的に運行していない」。",
    "src": "https://www.gsp.rs/dnevne_linije.aspx",
    "name": "GSP ベオグラード（市の交通会社）「毎日の路線」（セルビア語）",
    "seen": "2026-12-24"
   },
   {
    "text": "バスターミナルは2024年に新ベオグラードへ移り、新ベオグラード駅の向かいにある。中心部の旧ターミナルは閉まった。乗り場に入るのに300ディナールかかり、切符の代金に入っていることもあるが、ネットで買った切符には入っていない。入場券の売り場の列は、バスに乗り遅れるほど長い。市内の公共交通は無料（2026年）で、列車とE番の急行バスは別。",
    "src": "https://en.wikivoyage.org/wiki/Belgrade",
    "name": "Wikivoyage「Belgrade」",
    "seen": "2026-12-24"
   },
   {
    "text": "2026年12月24日の中間レートは、100円＝68.0956ディナール。300ディナールは約440円。",
    "src": "https://kurs.resenje.org/api/v1/currencies/jpy/rates/2026-12-24",
    "name": "kurs.resenje.org「JPY 2026-12-24」（セルビア国立銀行の公式の中間レート 第246号の写し）",
    "seen": "2026-12-24"
   }
  ]
 },
 "shorts": [
  {
   "youtube": "AqijJ8xKUxs",
   "tiktok": "https://www.tiktok.com/@ayato_arigato/video/7720694383359692050",
   "at": "2026-12-22T21:30:00+09:00"
  }
 ],
 "published": "2026-12-18",
 "updated": "2026-12-24",
 "hash": "5322cda4275521ec"
}
/* END GUIDE */;
