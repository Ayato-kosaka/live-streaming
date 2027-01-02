/**
 * 記事（`/travel/greece/athens/bus-from-albania`）の中身。**自動生成。手で直さない。**
 *
 * 元は台本 `python/data/guide/greece/athens/bus-from-albania.json` と `streams/YYYY/MM/*.facts.json`。
 * 直すなら台本か facts のほうを直して、`python3 python/guide_article.py greece/athens/bus-from-albania` で焼き直す。
 * 一言の字・額・場面の秒は facts から写している。足し算の額は道具が出している。
 */
import type { GuideArticle } from "@/components/travel/article/types";

export const ARTICLE: GuideArticle = /* BEGIN GUIDE */
{
 "slug": "bus-from-albania",
 "title": "アルバニアからアテネまで18時間半のバスに乗った【2026年12月】朝4時に着いて、宿に入れてもらうまで",
 "h1": [
  "アルバニアからアテネまで18時間半のバスに乗った【2026年12月】",
  "朝4時に着いて、宿に入れてもらうまで"
 ],
 "description": "2026年12月、アルバニアのシュコドラからギリシャのアテネまで長距離バスで移動した記録。18時間半の予定が、着いたのは朝4時。乗り場、休憩、国境の検査、早朝に着いたときの宿の話。",
 "lead": "アルバニアのシュコドラから、ギリシャのアテネまで、バスで18時間半。乗り場を探して、国境で荷物を全部降ろして、着いたのは、まだ暗い朝4時です。宿のチェックインまで10時間、どうしたかの記録です。",
 "cover": {
  "src": "/travel/greece/athens/bus-sign-960.webp",
  "srcSet": "/travel/greece/athens/bus-sign-480.webp 480w, /travel/greece/athens/bus-sign-960.webp 588w",
  "w": 588,
  "h": 331,
  "alt": "シュコドラの街で見た、アテネ行きのバスの停まる街を並べた青い看板（2026年12月27日）",
  "day": "2026-12-27",
  "v": "INH9pXUt5S4"
 },
 "items": 0,
 "streams": {
  "country": "greece",
  "city": "ギリシャ",
  "videos": [
   "bAbkWyphuOQ",
   "g4xi9t_sZdA"
  ]
 },
 "answer": {
  "id": "answer",
  "h": "アルバニアからアテネまで、バスで何時間？",
  "toc": "何時間？",
  "icon": "bus",
  "text": "18時間半の予定が、早く着いて16時間ぐらいでした。アテネに着いたのは、朝の4時です。",
  "days": [],
  "points": [
   {
    "head": "乗り場",
    "text": "シュコドラの、ロザファホテルの所でした。"
   },
   {
    "head": "国境",
    "text": "全員がバスから荷物を降ろして、検査を受けました。"
   },
   {
    "head": "宿",
    "text": "追加で1泊取って、着いた夜のうちに入れてもらいました。"
   }
  ],
  "note": "2026年12月27日と28日の配信の記録です。"
 },
 "sections": [
  {
   "id": "stop",
   "h": "シュコドラのバス乗り場はどこ？",
   "toc": "乗り場",
   "icon": "signpost",
   "answer": "窓口で聞いたら、ロザファホテルの所でした。そこからまっすぐ200メートルです。",
   "body": [
    {
     "text": "切符は持っているのに、どこで待てばいいのか分からない。街の人に聞いて、窓口でも聞いて、やっとたどり着きました。バスは11時に来ると教わりました。"
    },
    {
     "photo": {
      "src": "/travel/greece/athens/bus-yellow-960.webp",
      "srcSet": "/travel/greece/athens/bus-yellow-480.webp 480w, /travel/greece/athens/bus-yellow-960.webp 804w",
      "w": 804,
      "h": 520,
      "alt": "シュコドラの街に停まっていた、黄色い長距離バス（2026年12月27日）",
      "day": "2026-12-27",
      "v": "INH9pXUt5S4"
     }
    },
    {
     "text": "停まっていたバスで切符を見せたら、別のバスでした。"
    }
   ],
   "keyword": {
    "title": "シュコドラからアテネのバスの値段は？",
    "lines": [
     "バスの検索サイトに、平均の値段が出ていました。僕が払った額ではなく、目安です。着くのは、アテネのカライスカキ広場と出ています。"
    ],
    "ext": [
     {
      "text": "シュコドラからアテネのバスは、平均40ユーロ、所要は平均で約18時間。乗り場はスカンデルベウ大通り（Skenderbeu Boulevard）、着くのはアテネのカライスカキ広場（Psaron 4, Karaiskaki Square）。",
      "src": "https://travel.gjirafa.com/en/bus/shkoder-to-athens",
      "name": "Gjirafa Travel「Bus Shkoder to Athens」",
      "seen": "2026-12-30"
     }
    ]
   }
  },
  {
   "id": "ride",
   "h": "18時間半のバスの中はどう？",
   "toc": "バスの中",
   "icon": "bench",
   "answer": "快適でした。悪いことも、特に起きていません。ただ、あまり眠れませんでした。",
   "body": [
    {
     "text": "窓の外が夕焼けになっても、まだまだ先は長い。次の日も、少し疲れが残っていました。"
    }
   ],
   "scene": {
    "v": "bAbkWyphuOQ",
    "t": 215,
    "date": "2026-12-28"
   }
  },
  {
   "id": "break",
   "h": "休憩と、ごはんはどうする？",
   "toc": "休憩とごはん",
   "icon": "soup",
   "answer": "休憩は何度もありました。止まった先の食堂で、温かいごはんも食べられました。",
   "body": [
    {
     "text": "いつものバス移動は、クッキーかレーズンだけ。だから、ちゃんとしたごはんがうれしかったです。"
    },
    {
     "photo": {
      "src": "/travel/greece/athens/bus-soup-960.webp",
      "srcSet": "/travel/greece/athens/bus-soup-480.webp 480w, /travel/greece/athens/bus-soup-960.webp 960w",
      "w": 960,
      "h": 1280,
      "alt": "休憩の食堂の、鶏のスープとご飯とパン（2026年12月27日）",
      "day": "2026-12-27",
      "v": "INH9pXUt5S4"
     }
    },
    {
     "text": "休憩は20分のときもありました。食べようか、どう頼むのか、と迷っていると、すぐ無くなります。"
    },
    {
     "quote": {
      "q": "どうやって食べんのやろ?",
      "at": {
       "v": "g4xi9t_sZdA",
       "t": 520,
       "date": "2026-12-28"
      }
     }
    },
    {
     "text": "食べない休憩でも、毎回外に出て、少し歩いて体を動かしました。"
    }
   ],
   "scene": {
    "v": "bAbkWyphuOQ",
    "t": 915,
    "date": "2026-12-28"
   }
  },
  {
   "id": "border",
   "h": "国境では何をする？",
   "toc": "国境",
   "icon": "border",
   "answer": "荷物を全部降ろして、検査です。40人ぐらいの全員が受けるので、とても時間がかかりました。",
   "body": [
    {
     "text": "それでも、アテネには予定より早く着いています。"
    }
   ],
   "scene": {
    "v": "bAbkWyphuOQ",
    "t": 240,
    "date": "2026-12-28"
   }
  },
  {
   "id": "arrive",
   "h": "朝4時のアテネはどう？",
   "toc": "朝4時のアテネ",
   "icon": "moon",
   "answer": "まだ真夜中で、歩くのは少し怖かったです。でも、大都会まで来たんだと感動しました。",
   "body": [
    {
     "photo": {
      "src": "/travel/greece/athens/bus-athens-960.webp",
      "srcSet": "/travel/greece/athens/bus-athens-480.webp 480w, /travel/greece/athens/bus-athens-960.webp 960w",
      "w": 960,
      "h": 960,
      "alt": "夜明け前の、人の居ないアテネの広場（2026年12月28日）",
      "day": "2026-12-28",
      "v": "bAbkWyphuOQ"
     }
    },
    {
     "text": "宿のチェックインまでは、あと10時間。マクドナルドで待つのは、さすがにきついです。"
    },
    {
     "quote": {
      "q": "マクド待機は本当嫌やったからね",
      "at": {
       "v": "g4xi9t_sZdA",
       "t": 335,
       "date": "2026-12-28"
      }
     }
    }
   ],
   "scene": {
    "v": "bAbkWyphuOQ",
    "t": 525,
    "date": "2026-12-28"
   }
  },
  {
   "id": "hostel",
   "h": "早朝に着いたら、宿に入れる？",
   "toc": "早朝の宿",
   "icon": "bunk",
   "answer": "前の晩の分を1泊足したら、すぐ入れました。僕が払ったのは11.96ユーロで、カードも使えました。",
   "body": [
    {
     "text": "予約は28日の昼すぎからで、早いチェックインはできないと言われていました。でも、受付は24時間。それなら前の日の分を取れないか、直接聞きに行くことにしました。"
    },
    {
     "text": "答えは、大丈夫。今すぐ寝て、11時にいったん出て、2時にもう一度チェックインします。"
    },
    {
     "quote": {
      "q": "よかった。一安心。",
      "at": {
       "v": "bAbkWyphuOQ",
       "t": 1295,
       "date": "2026-12-28"
      }
     }
    },
    {
     "text": "夜行バスで宿代を浮かせる作戦は、失敗です。でも、起きてもう一度チェックインしたら、同じベッドにしてもらえました。"
    }
   ],
   "scene": {
    "v": "bAbkWyphuOQ",
    "t": 1245,
    "date": "2026-12-28"
   }
  }
 ],
 "shorts": [
  {
   "youtube": "4Fx9xC04Kks",
   "tiktok": "https://www.tiktok.com/@ayato_arigato/video/7726019150216170753",
   "at": "2027-01-11T21:30:00+09:00"
  }
 ],
 "published": "2026-12-30",
 "updated": "2027-01-02",
 "hash": "b8dddf0f5815445a"
}
/* END GUIDE */;
