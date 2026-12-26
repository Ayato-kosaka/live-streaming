/** 直近90日で島に来てくれている仲間のうち、キャラクター登録済みの人。
 *  名前は出さない方針なので、アイコン/絵文字と「一緒にいた日数」、
 *  いつ島に出るかだけを持つ。**人を指す番号と、選ぶときの点は持たない**
 *  （`python/public_data_selftest.py` が、混ざっていないかを見ている）。
 *
 *  **手で直さない。** `python/build_residents.py` が BigQuery から焼く。
 *  日ごとに数える。**チャットが取り込めていない日は、出席にも分母にも入れない**
 *  （読めていない日を「居た」ことにすると、1回来ただけの人が常連になる）。
 *
 *  **`on` が、どの日に島に出るか。** 決まりは `components/island/roster.ts`、
 *  決めるのは焼くとき（`python/island_cast.py`）で、ここには結果だけがある。
 *  通算日数（日本時間）を字の長さで割った余りの桁を読み、`0` は出ない、
 *  `k` は「一度に 9+k 人以上が歩く島に出る」。
 *
 *  **`home` が、ゲームの島で家を持つ人**（`components/game/v4/Isle4.tsx`）。
 *
 *  **画面に出る日数は、ここの値ではない（#91）。** `/friends` の図鑑は
 *  `/state` の `residentDays` を出す。あちらは毎晩 `islandChannels` に
 *  入り直すので、旅の途中でも古くならない。**ここの値は、それが読めなかった
 *  ときの受け皿**。
 *  数え方が2つあるのは承知のうえ。ここは直近90日、あちらは全期間。
 *
 *  **並んでいるのは、キャラクターの名簿（Firestore の `islandCharacter`）
 *  そのもの。** 島を歩く候補はここが決める。前は python 側の手書きの表（22行）が
 *  決めていて、名簿に絵があるのに一度も島に立てない人がそのぶん居た。
 *
 *  `linked` は、チャットの出席が数えられる人（焼くときに、名簿の `channelId` か
 *  チャットの名乗りで結べた人）。結べなかった人は `days` が 0。絵は島に立つ。
 *  **ログインした本人との突き合わせは、ここではしない。** 本人の口（`/me` の `icon`）が答える。
 *  本人にログイン画面で選ばせない。他人の絵を自分のものにできてしまうため。
 */
export type Resident = {
  icon?: string;
  emoji?: string;
  days: number;
  /** どの日に島に出るか（頭の説明）。どの日にも出ない人には無い */
  on?: string;
  /** ゲームの島で家を持つ人 */
  home?: true;
  /** チャットの出席が数えられる人 */
  linked?: true;
};

export const RESIDENTS: Resident[] = [
  { icon: "18okO58dwMaci-9R1go0Rj1dTqliSWlz3", emoji: "💙", days: 86, on: "01200200020000", home: true, linked: true },
  { icon: "f203e9529b7941c89940a568e03b83b00", emoji: "🫘", days: 86, on: "10100300010100", home: true, linked: true },
  { icon: "cf129e7ea06f499693a002543dcd7c290", emoji: "🐏", days: 82, on: "11111111111111", home: true, linked: true },
  { icon: "1qWjhGcv3Y--7hTEnrzOZk_rzud3qdzqb", emoji: "🧩", days: 72, on: "00000000110001", home: true, linked: true },
  { icon: "1XUYZEts8lz9SFqQmKuBd4G8KMRfBmPL-", emoji: "🍃", days: 69, on: "11111111111111", home: true, linked: true },
  { icon: "1ekFUI08fLxau-_-f3YOlizDLLYpYi21x", emoji: "🐯", days: 67, on: "11111111111111", home: true, linked: true },
  { icon: "1b0Xiz4G4ITGoNeTsNFkzUTXO_xNQd-LU", emoji: "🪟", days: 61, on: "01100001003100", home: true, linked: true },
  { icon: "11ygwplCCuzh5OItBynAVyglM1eZyVUO-", emoji: "🇨🇦", days: 59, on: "10310000000210", home: true, linked: true },
  { icon: "0c8468a6411842cdb144f70eefee5b7b0", emoji: "🐂", days: 54, on: "01002013200002", home: true, linked: true },
  { icon: "1wQzpWPNZKnty7DIiEkrSyib145QIWy4K", emoji: "🐟", days: 40, on: "11111111111111", home: true, linked: true },
  { icon: "1L3c-p3QtcO5HLqCPUtGisxI-_SpwEaZt", emoji: "🐼", days: 38, on: "20000000100010", home: true, linked: true },
  { icon: "1oRv9hYOkvlbBvDepLcDWEd6CWm19BJkS", emoji: "🐕", days: 30, on: "10100100000000", home: true, linked: true },
  { icon: "1FQFqrRn7Rx8mTT4KOs36_-H2LHeA4uWz", emoji: "🪆", days: 21, on: "00000000000010", home: true, linked: true },
  { icon: "1t-p13QOO6AKU1hfzLERn9UtQi7KaCkj_", emoji: "🍄", days: 17, on: "01000000000000", home: true, linked: true },
  { icon: "508cd9231743446bb25a93ae17dd3abf0", emoji: "🇺🇸", days: 17, on: "00000001001000", home: true, linked: true },
  { icon: "a43e965774df4900b7c8724c66f5deba0", emoji: "🦐", days: 17, on: "00000000100000", home: true, linked: true },
  { icon: "1pnLoE5eN_KBshkVkc-im25pkffjC3mwc", emoji: "🪐", days: 13, on: "10011000000000", home: true, linked: true },
  { icon: "5cc99a90acad4e7997d92b27c5207c6c0", emoji: "🦆", days: 10, on: "03010100000310", home: true, linked: true },
  { icon: "02e7cc3109ef45e2bc56aaf7f520ef7c0", emoji: "🌱", days: 9, on: "01001011000003", home: true, linked: true },
  { icon: "1m_QE_hV46Ppy50vh5ic2H89AdkRVWMLG", emoji: "🥨", days: 7, on: "00000001000001", home: true, linked: true },
  { icon: "1yzAcYk81VKiWiONNJnyLvTTjIv5VgpDO", emoji: "🏀", days: 6, on: "00130000002000", linked: true },
  { icon: "bc2a14f01d8f428ab4790230a5bc61600", emoji: "🍶", days: 6, on: "01000000110020", home: true, linked: true },
  { icon: "d2ff6294640d4a5aa19bce30dfcbc8840", emoji: "🐠", days: 5, on: "00001000301110", home: true, linked: true },
  { icon: "7590ed1286e344a198f74674296e64d20", emoji: "🐾", days: 4, on: "00011010000000", home: true, linked: true },
  { icon: "1bGJUOx4NJU112oix9BwSVrZQJgsakGIq", emoji: "🦄", days: 3, on: "00000022000010", home: true, linked: true },
  { icon: "1h6oOLYFl6J1jb5_dGWcokkKw_bE78Pt_", emoji: "📚", days: 3, on: "00100000001001", linked: true },
  { icon: "1kzs_Lm8VmHXkfcW3_7LfssXu2P6sDA47", emoji: "🐀", days: 3, linked: true },
  { icon: "1qXh-o-wpSd_lHP6CjiUgsW56QDK9TbDp", emoji: "🟣", days: 3, on: "00020000001000", linked: true },
  { icon: "1LtULnvCDROj6p-_lVx6_QaSgfVxDuUEx", emoji: "🤤", days: 2, on: "00000100110100", linked: true },
  { icon: "1h-O2B6oLncxDyQYVDwEsELSdGdajIc37", emoji: "🇧🇷", days: 2, on: "10000100000000", linked: true },
  { icon: "1rBAIvw3q0oxlgnGd9TJUNHKnIrYwr-bE", emoji: "👂", days: 2, on: "00000000010000", linked: true },
  { icon: "c3cca678865a4021a048e617fab35db30", emoji: "🐗", days: 2, on: "02000010000001", home: true, linked: true },
  { icon: "f139b565cbab4f4f83b51b6cc1d498340", emoji: "👕", days: 2, on: "00010030000000", home: true, linked: true },
  { icon: "1E73m2i7IyzhqXKYMDCbM0_nSSQpKRE4w", emoji: "🏎️", days: 1, on: "00001000000000", linked: true },
  { icon: "1jwbRGK_RzFoeH1ndJhetdc9U9_0oS_vz", emoji: "🍊", days: 1, on: "00000001100100", linked: true },
  { icon: "1p46JvC_wbKo-rDEzE2pRMZh2neekNvta", emoji: "🥤", days: 1, on: "00100100030000", home: true, linked: true },
  { icon: "1qh1cX0_JBfrJ5DcoLY2ZmRVdRRSOGLRh", emoji: "🧢", days: 1, on: "00003000010001", linked: true },
  { icon: "1vSGLidkOCS4jkjbBrUYbJETo3wkGd3yD", emoji: "🛡️", days: 1, on: "00000010001001", linked: true },
  { icon: "1y17p0D56itwNXWWEzo94jF4ThNETczQg", emoji: "🍑", days: 1, on: "00011010001000", home: true, linked: true },
  { icon: "2628a702af494a0ea46fe73394b4e8350", emoji: "🔮", days: 1, on: "30000000000030", home: true, linked: true },
  { icon: "f003927aa7df4f5599a6bd58e2d324450", emoji: "🦌", days: 1, on: "10000101000100", home: true, linked: true },
  { icon: "10hbypXDmWLEcat6gTZz3TuotslN8EiSb", emoji: "✝️", days: 0, linked: true },
  { icon: "12NyHkOji0ABdZtMPS1WAMoyfF_iKCZaj", emoji: "🍙", days: 0, linked: true },
  { icon: "14yZusInfAgY955RYurL3ADJ9hN6H2Bac", emoji: "🌞", days: 0, linked: true },
  { icon: "151HenpNq4kKoXxiccsiALtKGPIDIxGGl", emoji: "🥊", days: 0 },
  { icon: "16YSWedIKcZkW3LIDqF3A3lNLSP2uJMfK", emoji: "🛸", days: 0, linked: true },
  { icon: "18-GR9oQLMF6V_qEY2q9D0HO2ggdXsCsC", emoji: "🪽", days: 0, linked: true },
  { icon: "18F1UehNd5efpQztgrRqHOGnibXJQYuda", emoji: "🎩", days: 0, linked: true },
  { icon: "18wPo2-X4hht-JKaX0Vnk-SwryEP3INL3", emoji: "❄️", days: 0 },
  { icon: "1AGGCwvD2ZSwlL69Gff_EvVnunRvKq9qp", emoji: "🎨", days: 0, linked: true },
  { icon: "1AzM8uFWB67nZ6SyinVeHHIK9OiWoXR9Y", emoji: "🐈‍⬛", days: 0, linked: true },
  { icon: "1Cz7Cr3eJl2lODLngdjVTTjIX34yrcq5k", emoji: "🐩", days: 0 },
  { icon: "1E8Qm7sgAKmznob7FNDzBEB78zvPfJi86", emoji: "🏷️", days: 0, linked: true },
  { icon: "1EDpfnUuIpgzv_xTNg1iLYjOSBtxPD8bd", emoji: "🕺", days: 0, linked: true },
  { icon: "1EjhtLAwDDBF_8sr60802BeCtebKXbc_Y", emoji: "🍣", days: 0, linked: true },
  { icon: "1Exzjd1XGvm_kzdNpjY2z8GxSanZ4u_Bp", emoji: "😴", days: 0, linked: true },
  { icon: "1F9mvP0wZ0hjX4S3bzcfytUd4jBxKuAXk", emoji: "⭐️", days: 0, linked: true },
  { icon: "1FAAUlc3rR5uYgM7PiZbpjodmsi9iMKY7", emoji: "🍔", days: 0 },
  { icon: "1I_M6D8cTyv3YHJn2WTNSyQrkF8tNTMsZ", emoji: "😏", days: 0, linked: true },
  { icon: "1NLsB-D-jeUxQ3viqwhJu2GkRRXsYXAaQ", emoji: "🦔", days: 0, linked: true },
  { icon: "1Ngr31whwrzOnlOah0MctMlsACXsMbIgM", emoji: "🌻", days: 0, linked: true },
  { icon: "1NylyE8cpHLq-Mw_ehq2OpBlbYmcLmKIw", emoji: "🍣🥢", days: 0, linked: true },
  { icon: "1PBmqkQtcTeuNPIfILna1FLh9W7VtNliX", emoji: "🧞‍♀️", days: 0, linked: true },
  { icon: "1Pnz3C3qVkoCCF7aAeqJqYJS3BQcv5kpG", emoji: "🍯", days: 0, linked: true },
  { icon: "1QKJBnvPkBcoi235RWZ0THbe4D5Bly4_D", emoji: "⛰️", days: 0, linked: true },
  { icon: "1RAzLmaR8Kk8UZYDqUl85uNQEdd4QFu9C", emoji: "🪭", days: 0, linked: true },
  { icon: "1SOyFgrSquG1pFNDYj_A8-vn6E_yC49xi", emoji: "😸", days: 0, linked: true },
  { icon: "1T0NAqeh241mWWnQlV6zmnbflznFtxLkr", emoji: "💦", days: 0, linked: true },
  { icon: "1TS5HWkC1AmGnn3yLqoppPuhq1V_8p3Q7", emoji: "🎭", days: 0, linked: true },
  { icon: "1TSM9fNbI4Zg8ga6OdDqjPhma-n7W-wLQ", emoji: "🎲", days: 0, linked: true },
  { icon: "1TuP7g7puRFr5geCJpi6II9YFBeQrWXYN", emoji: "🌺", days: 0, linked: true },
  { icon: "1U4OS9WR37dE3rBLZf4oVBpmOZVkPsKfE", emoji: "🦊", days: 0, linked: true },
  { icon: "1Xe4pfpOYsRBZqnZtZpXnydZiOm-ijzn9", emoji: "🍍", days: 0, linked: true },
  { icon: "1Y1UY-zSP4LrjEvWXvFKXkhJ0JCTD8LFS", emoji: "🌸", days: 0, linked: true },
  { icon: "1Y8b2L9Y6uZSNFcv9PVLR6aDqKuAdnZE7", emoji: "🧠", days: 0, linked: true },
  { icon: "1Ypw31n_0wRri-oEhRpqAB3p6jZFtN7BN", emoji: "🇬🇧", days: 0, linked: true },
  { icon: "1_G_v2sdY7ByT2Cp5C5E8wZKiAv3FzBZT", emoji: "🫎", days: 0, linked: true },
  { icon: "1a5RFkHtQVQhVENchDxOEWbrQnJpRozM_", emoji: "🃏", days: 0, linked: true },
  { icon: "1bGBB3GDn6UUEwC0sjhuFXjs3FllDHV12", emoji: "🧟‍♀️", days: 0 },
  { icon: "1cF2q6-hrVZA87JfNiqhFtntT7e0XMcSp", emoji: "1️⃣", days: 0, linked: true },
  { icon: "1cLFhOOGK9vHibsqRwbMcqXE9-28bELI1", emoji: "🛻", days: 0, linked: true },
  { icon: "1dr5dfJRm-nozyGBLyiTSFPSxo8Fl_624", emoji: "🕰️", days: 0, linked: true },
  { icon: "1e3c_PP-qNYQf1B3ZIYX_CoJolVZkCQ2D", emoji: "🐻", days: 0, linked: true },
  { icon: "1fYawzTx6XSW3LHc22AQwkyNHM1kS07WN", emoji: "🎃", days: 0, linked: true },
  { icon: "1gLXDXki9i7UGr83PQ_DyluvwNtXz7S16", emoji: "🍌", days: 0 },
  { icon: "1gq-yA-KAErasYCpLqIxGTqafjv2GCaqJ", emoji: "👤", days: 0, linked: true },
  { icon: "1h8-hyQRdUyqKWSfrQlz55VJLTUN2ibiB", emoji: "🍷", days: 0, linked: true },
  { icon: "1itaFtShGqKKOPGGFVYzdSJC-kFMCmHus", emoji: "🐦", days: 0, linked: true },
  { icon: "1iulEsJGApOYA9XtHb4bwhJKljDHOcA4Q", emoji: "🐻‍❄️", days: 0, linked: true },
  { icon: "1kp3UJGRiwJsLqoZ97zjmc0RZcChX6Eo5", emoji: "❌", days: 0, linked: true },
  { icon: "1kxRf8LuchvjgHBbWJ0Kjm0N2Ho3FOOfm", emoji: "😺", days: 0, linked: true },
  { icon: "1lMatgwohGSKOXMGRMO0UFrusGh8D9KgN", emoji: "🥙", days: 0, linked: true },
  { icon: "1m9fsDVHh22IM1L6QFc3MohhmF-hGPrlf", emoji: "📢", days: 0 },
  { icon: "1mh-UiLxDgcMIpuIhbPmQ1Br3JSC9cRR-", emoji: "🇮🇱", days: 0, linked: true },
  { icon: "1nF1nRExuVTiueUaYIXNRR9tijr564qNV", emoji: "🐰", days: 0 },
  { icon: "1oiHs-Ayika6g2ePt2Y4AIfgrWrMMJQf7", emoji: "🤟", days: 0 },
  { icon: "1q2o_EF4oe2MgyDBzZj3sB52n_jcf-QWk", emoji: "🧘‍♂️", days: 0 },
  { icon: "1rJ2HWtuTb6yME_OSJ4mK6jipz08cJlXq", emoji: "🪻", days: 0, linked: true },
  { icon: "1rKI8QR7dLexTBoM8E3LjTCzQCXvzpHlB", emoji: "☕", days: 0, linked: true },
  { icon: "1rkhrzVUpkZGXfSpDbyxzOKoHLUZKy8VL", emoji: "🐘", days: 0, linked: true },
  { icon: "1tfS_fQYCUkkbVCyRwdYeqGPZ3rACU4VX", emoji: "🧳", days: 0, linked: true },
  { icon: "1vGDZvd5HVIcMuRvmWRySHZrby1u_otDV", emoji: "🧱", days: 0, linked: true },
  { icon: "1wj98nVodWV6j-5pPdrP4YVQUEJsO072j", emoji: "🐱", days: 0, linked: true },
  { icon: "1xBrE8SUvCt4P9jwrrVv-Ok1dA0AaXCf4", emoji: "🚛", days: 0, linked: true },
  { icon: "1xsgHUd1SDC049DHL7yLWAIfal8DQvT8Z", emoji: "🐮", days: 0, linked: true },
];

/** 直近90日で5日以上コメントしてくれた人の総数(キャラ未登録も含む) */
export const ACTIVE_FRIENDS = 57;

/** 出席の分母。期間内に**読めた**配信日の数
 *  （配信はあったのに取り込めていない2日は、出席にも分母にも入れていない） */
export const STREAM_DAYS = 87;
