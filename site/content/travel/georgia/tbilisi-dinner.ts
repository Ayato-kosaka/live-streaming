/**
 * 記事（`/travel/georgia/tbilisi/dinner`）の中身。**自動生成。手で直さない。**
 *
 * 元は台本 `python/data/guide/georgia/tbilisi/dinner.json` と `streams/YYYY/MM/*.facts.json`。
 * 直すなら台本か facts のほうを直して、`python3 python/guide_article.py georgia/tbilisi/dinner` で焼き直す。
 * 一言の字・額・場面の秒は facts から写している。足し算の額は道具が出している。
 */
import type { GuideArticle } from "@/components/travel/article/types";

export const ARTICLE: GuideArticle = /* BEGIN GUIDE */
{
 "slug": "dinner",
 "title": "トビリシのホステルで、名前も知らないおじさんが晩ご飯をくれた【2026年3月】お弁当とパスタと、最後の日のご飯",
 "h1": [
  "トビリシのホステルで、名前も知らないおじさんが晩ご飯をくれた【2026年3月】",
  "お弁当とパスタと、最後の日のご飯"
 ],
 "description": "2026年3月、ジョージアのトビリシのホステルで配信者あやとが、同じ宿のおじさんに晩ご飯をごちそうになった記録。ラマダンのお弁当、3人の食卓、茹ですぎのパスタ、お別れの日まで。",
 "lead": "トビリシのホステルに泊まっていたとき、同じ宿のおじさんがよく晩ご飯をくれました。僕はおじさんの名前を知らないし、おじさんも僕を「ジャパニーズ」と呼びます。それでも、仲の良い人でした。",
 "cover": {
  "src": "/travel/georgia/tbilisi/dinner-table-960.webp",
  "srcSet": "/travel/georgia/tbilisi/dinner-table-480.webp 480w, /travel/georgia/tbilisi/dinner-table-960.webp 960w",
  "w": 960,
  "h": 1280,
  "alt": "ホステルの食卓。ビリヤニの皿のまわりに、おかずとスープ、パンが並ぶ（2026年3月16日）",
  "day": "2026-03-16",
  "v": "L1STwTHxrrw"
 },
 "items": 0,
 "streams": {
  "country": "georgia",
  "city": "トビリシ",
  "videos": [
   "47-oT3RFBd0",
   "F7p6B99pLgA",
   "L1STwTHxrrw",
   "VaHG34v5NkY",
   "cVfym8WxMK8"
  ]
 },
 "answer": {
  "id": "answer",
  "h": "トビリシのホステルで何があった？",
  "toc": "何があった？",
  "icon": "rice",
  "text": "同じ宿のおじさんが、よく晩ご飯をごちそうしてくれました。ラマダンの時期には、無料で配られるお弁当も分けてくれました。",
  "days": [],
  "points": [
   {
    "head": "お弁当",
    "text": "おじさんがお弁当を2人分もらってきてくれて、一緒に食べました。"
   },
   {
    "head": "お返し",
    "text": "コーラを買ってきて、洗い物は僕がやりました。"
   },
   {
    "head": "お別れ",
    "text": "おじさんは急に宿を出ることになり、最後の日もご飯を作ってくれました。"
   }
  ],
  "note": "2026年3月13日から30日の配信で話したことの記録です。"
 },
 "sections": [
  {
   "id": "bento",
   "h": "どうして晩ご飯をくれた？",
   "toc": "お弁当",
   "icon": "gift",
   "answer": "ラマダンの時期は、飲食店がご飯を無料で配ることがあって、おじさんが僕の分ももらってきてくれました。",
   "body": [
    {
     "photo": {
      "src": "/travel/georgia/tbilisi/dinner-biryani-960.webp",
      "srcSet": "/travel/georgia/tbilisi/dinner-biryani-480.webp 480w, /travel/georgia/tbilisi/dinner-biryani-960.webp 960w",
      "w": 960,
      "h": 859,
      "alt": "皿に山盛りのビリヤニと、スープの入った深い皿（2026年3月14日）",
      "day": "2026-03-14",
      "v": "cVfym8WxMK8"
     }
    },
    {
     "text": "お弁当はビリヤニと牛レバーの煮込みで、パンも付いていました。がっつりしていて、美味しかったです。次の日も、おじさんはもらいに行ってくれました。"
    }
   ],
   "scene": {
    "v": "cVfym8WxMK8",
    "t": 810,
    "date": "2026-03-14"
   }
  },
  {
   "id": "three",
   "h": "3人の食卓はどんな感じ？",
   "toc": "3人の食卓",
   "icon": "people",
   "answer": "別のおじさんも加わって、サラダとスープまで作ってくれました。",
   "body": [
    {
     "text": "うまいと言うと、どんどん注いでくれます。毎日、お腹いっぱいを超えるまで食べていました。"
    },
    {
     "quote": {
      "q": "毎日毎日腹11分目まで",
      "at": {
       "v": "L1STwTHxrrw",
       "t": 1050,
       "date": "2026-03-16"
      }
     }
    },
    {
     "text": "僕が出しているのはコーラだけ。さすがに気まずくなって、洗い物は僕がやることにしました。"
    }
   ],
   "scene": {
    "v": "L1STwTHxrrw",
    "t": 930,
    "date": "2026-03-16"
   }
  },
  {
   "id": "pasta",
   "h": "おじさんのパスタは？",
   "toc": "パスタ",
   "icon": "noodle",
   "answer": "袋の表示どおりに10分茹でようとするので、麺がだいぶ柔らかいです。",
   "body": [
    {
     "text": "もう少し硬いほうが好きだと話して、お互いに譲って8分。すると次に作ってくれたパスタは、ちょうどいい硬さでした。"
    },
    {
     "quote": {
      "q": "めっちゃちょうどいい硬さやった",
      "at": {
       "v": "F7p6B99pLgA",
       "t": 5610,
       "date": "2026-03-21"
      }
     }
    },
    {
     "text": "文句を言ったのを、気にしてくれていたのかもしれません。"
    }
   ],
   "scene": {
    "v": "F7p6B99pLgA",
    "t": 5610,
    "date": "2026-03-21"
   }
  },
  {
   "id": "call",
   "h": "名前も知らないのに、電話がくる？",
   "toc": "電話",
   "icon": "phone",
   "answer": "ご飯を用意しているから早く帰っておいで、と電話がかかってきたこともあります。",
   "body": [
    {
     "quote": {
      "q": "そろそろ帰っておいでとか言われて",
      "at": {
       "v": "47-oT3RFBd0",
       "t": 480,
       "date": "2026-03-23"
      }
     }
    },
    {
     "text": "おかんか、と思いました。"
    }
   ],
   "scene": {
    "v": "47-oT3RFBd0",
    "t": 480,
    "date": "2026-03-23"
   }
  },
  {
   "id": "bye",
   "h": "お別れはどうだった？",
   "toc": "お別れ",
   "icon": "hello",
   "answer": "急に出ていくことを聞いたので、僕はお別れの準備を何もしていませんでした。",
   "body": [
    {
     "text": "それなのに、おじさんのほうが鶏レバーの炊き込みご飯を作ってくれました。今日で最後だから、ただで食べていけ、と。"
    },
    {
     "text": "最後まで、もらってばかりでした。"
    }
   ],
   "scene": {
    "v": "VaHG34v5NkY",
    "t": 450,
    "date": "2026-03-30"
   }
  }
 ],
 "published": "2026-12-25",
 "updated": "2026-12-25",
 "hash": "fc1e39bc891eaefb"
}
/* END GUIDE */;
