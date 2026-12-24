/**
 * 記事（`/travel/armenia/yerevan/bus`）の中身。**自動生成。手で直さない。**
 *
 * 元は台本 `python/data/guide/armenia/yerevan/bus.json` と `streams/YYYY/MM/*.facts.json`。
 * 直すなら台本か facts のほうを直して、`python3 python/guide_article.py armenia/yerevan/bus` で焼き直す。
 * 一言の字・額・場面の秒は facts から写している。足し算の額は道具が出している。
 */
import type { GuideArticle } from "@/components/travel/article/types";

export const ARTICLE: GuideArticle = /* BEGIN GUIDE */
{
 "slug": "bus",
 "title": "エレバンのバスの乗り方【2026年5月】券売機テルセルで切符を買い、49番を待った記録",
 "h1": [
  "エレバンのバスの乗り方【2026年5月】",
  "券売機テルセルで切符を買い、49番を待った記録"
 ],
 "description": "エレバンのバスは1回150ドラム。現金では乗れず、券売機テルセルなどで先に切符を用意します。2026年5月に49番のバスに乗ったときの、切符の買い方、来ないバス、降りる場所に迷った話も。",
 "lead": "エレバンの市バスは、切符を街なかの券売機で買う形でした。券売機は壊れていたり、お札が入らなかったり。待っていた49番はなかなか来ず、乗ってからは降りる場所に迷いました。1ヶ月いても、バスはなかなか難しかったです。",
 "cover": {
  "src": "/travel/armenia/yerevan/night-960.webp",
  "srcSet": "/travel/armenia/yerevan/night-480.webp 480w, /travel/armenia/yerevan/night-960.webp 960w",
  "w": 960,
  "h": 1280,
  "alt": "夜の通り。街灯と、道に並んで止まる車（2026年5月10日）",
  "day": "2026-05-10",
  "v": "ey_pIoeVo_8"
 },
 "items": 0,
 "streams": {
  "country": "armenia",
  "city": "エレバン",
  "videos": [
   "ey_pIoeVo_8"
  ]
 },
 "answer": {
  "id": "answer",
  "h": "エレバンのバスはどうだった？",
  "toc": "どうだった？",
  "icon": "bus",
  "text": "切符は、街なかの券売機テルセルで買う形でした。乗れはしたものの、待っていたバスがなかなか来なかったり、降りる場所が分からなくなったり。乗るのは、めちゃくちゃ難しかったです。",
  "days": [],
  "points": [
   {
    "head": "切符",
    "text": "バスでは現金が使えません。クレジットカードも使えないと思っていたので、券売機テルセルで買いました。英語表示にして、電話番号を入れる手順でした。"
   },
   {
    "head": "待つ",
    "text": "目当ての番号が来ないときは、位置の分かるアプリでバスを探しました。"
   },
   {
    "head": "降りる",
    "text": "地図の位置がずれることがあるので、念のため手前で降りて歩きました。"
   }
  ],
  "note": "2026年5月10日に乗ったときの記録です。運賃や券売機の手順は、変わることがあります。"
 },
 "sections": [
  {
   "id": "ticket",
   "h": "切符はどう買った？",
   "toc": "切符",
   "icon": "ticket",
   "answer": "街なかの券売機テルセルで、乗車券を買いました。お札が入らなくて、小銭が要りました。",
   "body": [
    {
     "text": "アルメニアのバスは、現金では乗れません。クレジットカードも使えないものと思っていたので、まずは街なかの券売機テルセルを探すところから。"
    },
    {
     "text": "最初に見つけた券売機は、壊れていました。次の券売機で英語表示にして、電話番号を入れる手順を進めます。ところがお札が入らず、小銭でしか買えませんでした。"
    },
    {
     "text": "セヴァン湖へ行った日に買ったQRコードの切符は、1枚150ドラム。500ドラムを入れたら、お釣りの200ドラムは出てきませんでした。"
    },
    {
     "text": "券売機はお札が入らないこともあるので、小銭を持っておくと安心です。"
    }
   ],
   "scene": {
    "v": "ey_pIoeVo_8",
    "t": 930,
    "date": "2026-05-10"
   }
  },
  {
   "id": "wait",
   "h": "バスは来た？",
   "toc": "待つ",
   "icon": "clock",
   "answer": "待っていた49番が、なかなか来ませんでした。位置の分かるアプリで探して、やっと乗れました。",
   "body": [
    {
     "text": "次のバスまで、あと10分ほど。バス停で待ちました。"
    },
    {
     "text": "ところが、ほかの番号のバスは止まるのに、待っている49番だけが来ません。"
    },
    {
     "text": "地図アプリを見ると、49番が近づいてくるのが分かりました。乗ってみると、貸し切りでした。"
    },
    {
     "quote": {
      "q": "あのアプリ良かったですね",
      "at": {
       "v": "ey_pIoeVo_8",
       "t": 2460,
       "date": "2026-05-10"
      }
     }
    },
    {
     "text": "アルメニアの電車やバスは、時間にルーズだと感じます。時刻表どおりに来るとは思わないほうがいいです。経路アプリの番号と、来たバスの番号を見比べて乗るのも難しかったです。"
    }
   ],
   "scene": {
    "v": "ey_pIoeVo_8",
    "t": 2460,
    "date": "2026-05-10"
   }
  },
  {
   "id": "getoff",
   "h": "降りる場所は分かった？",
   "toc": "降りる",
   "icon": "pin",
   "answer": "地図の位置がずれていて、分からなくなりました。念のため手前で降りて、歩きました。",
   "body": [
    {
     "text": "乗ってからは、地図の位置が1つずれていて、どこで降りるのか分からなくなりました。念のため手前で降りて、歩いて向かいます。夜のエレバンに、無事に着きました。"
    },
    {
     "text": "降りる場所は、地図の位置がずれることもあるので、手前で降りて歩くのが安心です。"
    }
   ],
   "scene": {
    "v": "ey_pIoeVo_8",
    "t": 4050,
    "date": "2026-05-10"
   }
  },
  {
   "id": "last",
   "h": "最後の日はどうした？",
   "toc": "最後の日",
   "icon": "walk",
   "answer": "バスを待たずに、荷物を背負って乗り場まで歩きました。",
   "body": [
    {
     "text": "アルメニアを出る日の朝。バス停の掲示を見ると、始発は遅い時刻で、前の日に調べた内容と違いました。"
    },
    {
     "text": "乗り過ごすと困るので、バスは待たずに歩くことに。約10キロの荷物を背負って歩き始めて約10分、残りは約30分の見込みでした。朝の街は、車も人も少なかったです。"
    },
    {
     "text": "アルメニアに1ヶ月も住んでいたのに、この朝もバス1つ乗れなくて、悔しかったです。乗り場のすぐ近くまで来たとき、出発までは約50分ありました。着いたのは、1週間ほど前にも来た、旧ソ連風の乗り場です。"
    },
    {
     "text": "バスは当てにならないので、乗れないものと考えておくくらいがちょうどいいです。"
    }
   ]
  }
 ],
 "before": {
  "title": "行く前に知りたいバスの乗り方",
  "rows": [
   {
    "head": "乗り方",
    "text": "切符のQRコードか交通カードを先に用意し、車内の読み取り機にかざして乗る。運転手に現金を払う乗り方は、2025年2月に終わった。"
   },
   {
    "head": "運賃",
    "text": "1回150ドラム（約66円）。1回券は、買ってから3日のうちに使い始める。10回分は1,500ドラムで、45日のあいだ使える。"
   },
   {
    "head": "切符",
    "text": "街なかの券売機テルセル（Telcell）で1回券を買うと、QRコードはスマホのアプリ Telcell Wallet に届く。紙のQRコードの切符は2025年8月に終わり、残るのは空港のバスの分だけ。"
   },
   {
    "head": "カード",
    "text": "市内のバスで使える銀行のカードは、アルメニアの銀行が出したタッチ決済のものだけ（2026年7月に Apple Pay と Google Pay が加わった）。地下鉄の駅の窓口やテルセルの店で売る交通カードは500ドラムで、1回分の運賃込み（2025年8月の額）。"
   },
   {
    "head": "お釣り",
    "text": "券売機のお釣りは、入れた電話番号かアプリの残高に移すか、テルセルの店で受け取る。硬貨の口が故障で止まっていることもある。"
   },
   {
    "head": "時刻",
    "text": "走っているのは7時〜23時。バスの居場所と、停留所に着く時刻の見込みは、地図アプリの Yandex Maps に出る。"
   },
   {
    "head": "検札",
    "text": "2025年8月から係員が車内を回っている。切符なしは10,000ドラム、切符があっても読み取り機にかざしていないと3,000ドラムの罰金。"
   }
  ],
  "ext": [
   {
    "text": "払い方は、アプリ Telcell Wallet・交通カード・テルセルの端末で買って Telcell Wallet に送る切符・端末で刷る切符（空港のバスだけ）・銀行のカードの5つ。1回券は150ドラムで、買ってから3日以内に使い始める。10回券は1,500ドラムで45日間。交通カードはテルセルの店、地下鉄の駅の端末と窓口、市の案内所の端末で買える",
    "src": "https://telcell.am/en/blog/transport-faq-2",
    "name": "Telcell（エレバンの共通切符の運営会社）「Frequently Asked Questions (part 2)」",
    "seen": "2026-12-24"
   },
   {
    "text": "2025年2月1日から、エレバンの公共交通では運転手に現金を払えない。すべてのバスとトロリーバスに、QRコード・交通カード・銀行のカードを読む機械がある。紙のQRコードの切符は8月1日に終わった",
    "src": "https://telcell.am/en/blog/unified-ticket-system",
    "name": "Telcell「Launch of Yerevan’s public transport system」",
    "seen": "2026-12-24"
   },
   {
    "text": "使える銀行のカードは、アルメニアの銀行が発行した Visa・Mastercard・Arca で、タッチ決済の付いたもの",
    "src": "https://telcell.am/en/blog/bankajin-qartov-vcharum",
    "name": "Telcell「Everything You Need to Know About Card Payments on Public Transport」",
    "seen": "2026-12-24"
   },
   {
    "text": "地上の公共交通と地下鉄の運賃を Apple Pay と Google Pay で払えるようになったと、市長が発表した（2026年7月21日）。銀行のカードは、VTB を除く国内の銀行のタッチ決済のもの",
    "src": "https://arkatelecom.am/en/news/telecom/payments-for-yerevan-public-transportation-are-now-available-via-apple-pay-and-google-pay/",
    "name": "ARKA（アルメニアの通信社）",
    "seen": "2026-12-24"
   },
   {
    "text": "端末のお釣りは、テルセルの店で受け取る・入れた電話番号の Telcell Wallet に移す・入れた電話番号に移す、の3つから選ぶ。硬貨の投入口は、故障で使えないことがある",
    "src": "https://telcell.am/en/blog/transport-faq",
    "name": "Telcell「Frequently Asked Questions (part 1)」",
    "seen": "2026-12-24"
   },
   {
    "text": "1回だけの紙のQRコードの切符は8月1日から無くし、交通カード・タッチ決済の銀行のカード・アプリに替える（2025年の発表）",
    "src": "https://www.yerevan.am/en/news/ogostosi-1-its-qr-kodov-mekert-tomsi-t-ght-ayin-tarberakn-astichanabar-dowrs-kga-shrjanarhowt-yownit/",
    "name": "エレバン市の公式サイト",
    "seen": "2026-12-24"
   },
   {
    "text": "交通カードは500ドラムで、1回分の運賃150ドラムを含む。罰金は、切符なしが10,000ドラム、切符を読み取り機に通していないと3,000ドラム（2025年8月の記事）",
    "src": "https://jam-news.net/fare-evasion-fine-in-yerevan/",
    "name": "JAMnews",
    "seen": "2026-12-24"
   },
   {
    "text": "車内の検札は2025年8月5日に始まった。11月25日までの罰金の通知は1,180件",
    "src": "https://jam-news.net/shortfall-in-transport-fares-in-yerevan-fines-fail-to-solve-problem/",
    "name": "JAMnews（2025年の運賃の不足の記事）",
    "seen": "2026-12-24"
   },
   {
    "text": "バスとミニバスは7時〜23時、トロリーバスは7時〜21時。全路線の車の居場所と、停留所ごとの到着の見込みが Yandex Maps に出る",
    "src": "https://en.wikipedia.org/wiki/Yerevan_Public_Transportation",
    "name": "Wikipedia「Yerevan Public Transportation」",
    "seen": "2026-12-24"
   },
   {
    "text": "2026年11月20日のレートは10円＝22.695ドラム。このレートで150ドラムは約66円",
    "src": "https://api.cba.am/exchangerates.asmx",
    "name": "アルメニア中央銀行の為替レート（2026年11月20日）",
    "seen": "2026-12-24"
   }
  ]
 },
 "published": "2026-11-23",
 "updated": "2026-12-24",
 "hash": "c21763993cc295ce"
}
/* END GUIDE */;
