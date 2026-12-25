/**
 * 記事（`/travel/albania/shkoder/banknote`）の中身。**自動生成。手で直さない。**
 *
 * 元は台本 `python/data/guide/albania/shkoder/banknote.json` と `streams/YYYY/MM/*.facts.json`。
 * 直すなら台本か facts のほうを直して、`python3 python/guide_article.py albania/shkoder/banknote` で焼き直す。
 * 一言の字・額・場面の秒は facts から写している。足し算の額は道具が出している。
 */
import type { GuideArticle } from "@/components/travel/article/types";

export const ARTICLE: GuideArticle = /* BEGIN GUIDE */
{
 "slug": "banknote",
 "title": "シュコドラの宿で「20ユーロ」を出したら、セルビアのお札だった【2026年12月】使い残した現金で恥をかいた話",
 "h1": [
  "シュコドラの宿で「20ユーロ」を出したら、セルビアのお札だった【2026年12月】",
  "使い残した現金で恥をかいた話"
 ],
 "description": "2026年12月、アルバニアのシュコドラのホステルで配信者あやとが宿代を払った記録。5日で4000円ぐらいの宿と、20ユーロだと思って出したお札が別の国のものだった話。",
 "lead": "シュコドラのホステルで宿代を払うとき、20ユーロのつもりで自信満々に出したお札が、別の国のお札でした。財布に残っていた現金で、恥をかいた日の記録です。",
 "cover": {
  "src": "/travel/albania/shkoder/shkoder-street-960.webp",
  "srcSet": "/travel/albania/shkoder/shkoder-street-480.webp 480w, /travel/albania/shkoder/shkoder-street-960.webp 960w",
  "w": 960,
  "h": 1280,
  "alt": "夕方のシュコドラの歩行者通り。石畳の両側にカフェのテラス席と色とりどりの建物が並ぶ（2026年12月23日）",
  "day": "2026-12-23",
  "v": "l6gYCmWA9ck"
 },
 "items": 0,
 "streams": {
  "country": "albania",
  "city": "シュコドラ",
  "videos": [
   "l6gYCmWA9ck"
  ]
 },
 "answer": {
  "id": "answer",
  "h": "シュコドラの宿で何があった？",
  "toc": "何があった？",
  "icon": "wallet",
  "text": "20ユーロだと思って出したお札が、セルビアの20ディナール札でした。宿の人に、別の国のお札だと言われて気づきました。",
  "days": [],
  "points": [
   {
    "head": "宿代",
    "text": "ホステルは5日で4000円ぐらい。現金を持っていなかったら、少しまけてくれました。"
   },
   {
    "head": "お札",
    "text": "財布に残っていた「20」のお札を、ユーロだと思い込んでいました。"
   },
   {
    "head": "財布",
    "text": "使い残した現金を大切に入れておくと、僕みたいに恥をかきます。"
   }
  ],
  "note": "2026年12月23日の配信で話した、前の日の出来事の記録です。"
 },
 "sections": [
  {
   "id": "hostel",
   "h": "シュコドラのホステルはどんな所？",
   "toc": "ホステル",
   "icon": "bunk",
   "answer": "2段ベッドが24個も並ぶ48人部屋に、泊まっていたのは2人だけ。部屋はがらがらです。",
   "body": [
    {
     "text": "値段は5日で4000円ぐらい。この広さをほとんど独り占めでこの値段は、安いです。"
    }
   ],
   "scene": {
    "v": "l6gYCmWA9ck",
    "t": 180,
    "date": "2026-12-23"
   }
  },
  {
   "id": "note",
   "h": "どうして間違えた？",
   "toc": "お札",
   "icon": "currency",
   "answer": "財布に残っていた「20」のお札を、ずっとユーロだと思っていたからです。",
   "body": [
    {
     "text": "宿代を払うとき、はい20ユーロ、と自信満々で渡しました。返ってきたのは、別の国のお札だという一言。"
    },
    {
     "quote": {
      "q": "恥かきました。捨て忘れてた",
      "at": {
       "v": "l6gYCmWA9ck",
       "t": 1350,
       "date": "2026-12-23"
      }
     }
    },
    {
     "text": "20ユーロは4000円ぐらいです。4000円のふりをして別の国のお札を出したみたいになって、なおさら恥ずかしかったです。"
    }
   ],
   "keyword": {
    "title": "出したのは、どこのお札だった？",
    "lines": [
     "この日の配信では北マケドニアのお札だと思って話していましたが、映像でお札を見直すと、セルビアの20ディナールと書いてありました。日本円で約30円です。"
    ],
    "ext": [
     {
      "text": "セルビアの20ディナール札は、表にペタル2世ペトロヴィッチ＝ニェゴシュの肖像が描かれた、いまも使われているお札。",
      "src": "https://nbs.rs/en/novac-i-placanja/",
      "name": "セルビア国立銀行「Banknotes in circulation」",
      "seen": "2026-12-24"
     },
     {
      "text": "1ユーロ＝117.6412ディナール（2026年11月20日のセルビア国立銀行の中間レート）。",
      "src": "https://kurs.resenje.org/api/v1/currencies/eur/rates/2026-11-20",
      "name": "kurs.resenje.org「EUR 2026-11-20」（セルビア国立銀行の中間レートの写し）",
      "seen": "2026-11-22"
     },
     {
      "text": "1ユーロ＝174.35円（2026年11月20日の参照レート）。上のレートと合わせて、20ディナールは約30円。",
      "src": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html",
      "name": "欧州中央銀行（ユーロの参照レート）",
      "seen": "2026-11-22"
     }
    ]
   },
   "scene": {
    "v": "l6gYCmWA9ck",
    "t": 1350,
    "date": "2026-12-23"
   }
  },
  {
   "id": "leftover",
   "h": "使い残した現金はどうする？",
   "toc": "使い残し",
   "icon": "wallet",
   "answer": "持ったまま次の国へ行くと、僕みたいに恥をかきます。",
   "body": [
    {
     "text": "お札には人の顔が描いてあるのに、見ても誰だか分からず、どこの国のものかも自信がありませんでした。"
    },
    {
     "quote": {
      "q": "この人は分からへん",
      "at": {
       "v": "l6gYCmWA9ck",
       "t": 1260,
       "date": "2026-12-23"
      }
     }
    },
    {
     "text": "それでも宿の人は宿代をまけてくれました。国を出る前に財布の中を見ておくと安心です。"
    }
   ],
   "scene": {
    "v": "l6gYCmWA9ck",
    "t": 1410,
    "date": "2026-12-23"
   }
  }
 ],
 "published": "2026-12-25",
 "updated": "2026-12-25",
 "hash": "8609cc97347395ad"
}
/* END GUIDE */;
