/**
 * **住人の口調の型**（8つ）と、誰がどの型か。
 *
 * 型は、住人の口調の控え（`content/chatter.ts` の `note`）から割り当てた。型は話し方だけを決め、性格や出身を決めるものではない。
 * 控えの無い住人は `plain`。
 */

/** 関西・のんびり・です・元気・ぶっきらぼう・九州・英語まじり・ふつう */
export type Tone4 = "kansai" | "slow" | "desu" | "lively" | "blunt" | "kyushu" | "english" | "plain";

export const TONES4: readonly Tone4[] = ["kansai", "slow", "desu", "lively", "blunt", "kyushu", "english", "plain"];

/**
 * その口調の言い方が無いときに借りる型（`kansai`・`desu`・`plain` はいつも在る）。
 *
 * **借りる先は、同じ丁寧さの型だけ。** です・ますの人は `desu`、くだけた人は `plain` か `kansai`。混ぜると、同じ人が日によって別人に聞こえる
 */
export const TONE_BACK4: Readonly<Record<Tone4, "kansai" | "desu" | "plain">> = {
  kansai: "kansai",
  slow: "plain",
  desu: "desu",
  lively: "plain",
  blunt: "plain",
  kyushu: "plain",
  english: "plain",
  plain: "plain",
};

/** 住人の絵の id → 口調の型 */
export const TONE_OF4: Readonly<Record<string, Tone4>> = {
  "1NLsB-D-jeUxQ3viqwhJu2GkRRXsYXAaQ": "kansai",
  "1wQzpWPNZKnty7DIiEkrSyib145QIWy4K": "slow",
  "1b0Xiz4G4ITGoNeTsNFkzUTXO_xNQd-LU": "desu",
  "1XUYZEts8lz9SFqQmKuBd4G8KMRfBmPL-": "slow",
  "1Exzjd1XGvm_kzdNpjY2z8GxSanZ4u_Bp": "kansai",
  "1rJ2HWtuTb6yME_OSJ4mK6jipz08cJlXq": "desu",
  "1kzs_Lm8VmHXkfcW3_7LfssXu2P6sDA47": "kansai",
  "18okO58dwMaci-9R1go0Rj1dTqliSWlz3": "plain",
  "1bGJUOx4NJU112oix9BwSVrZQJgsakGIq": "desu",
  "1y17p0D56itwNXWWEzo94jF4ThNETczQg": "plain",
  "1L3c-p3QtcO5HLqCPUtGisxI-_SpwEaZt": "kyushu",
  "1t-p13QOO6AKU1hfzLERn9UtQi7KaCkj_": "kansai",
  "1pnLoE5eN_KBshkVkc-im25pkffjC3mwc": "desu",
  "11ygwplCCuzh5OItBynAVyglM1eZyVUO-": "english",
  "1qh1cX0_JBfrJ5DcoLY2ZmRVdRRSOGLRh": "kansai",
  "1LtULnvCDROj6p-_lVx6_QaSgfVxDuUEx": "blunt",
  "1ekFUI08fLxau-_-f3YOlizDLLYpYi21x": "plain",
  "1jwbRGK_RzFoeH1ndJhetdc9U9_0oS_vz": "kansai",
  "1E8Qm7sgAKmznob7FNDzBEB78zvPfJi86": "desu",
  "1oRv9hYOkvlbBvDepLcDWEd6CWm19BJkS": "plain",
  "1FQFqrRn7Rx8mTT4KOs36_-H2LHeA4uWz": "kansai",
  "1kxRf8LuchvjgHBbWJ0Kjm0N2Ho3FOOfm": "plain",
  "1qWjhGcv3Y--7hTEnrzOZk_rzud3qdzqb": "plain",
  "d2ff6294640d4a5aa19bce30dfcbc8840": "plain",
  "f203e9529b7941c89940a568e03b83b00": "kansai",
  "5cc99a90acad4e7997d92b27c5207c6c0": "desu",
  "0c8468a6411842cdb144f70eefee5b7b0": "slow",
  "1p46JvC_wbKo-rDEzE2pRMZh2neekNvta": "desu",
  "c3cca678865a4021a048e617fab35db30": "lively",
  "f003927aa7df4f5599a6bd58e2d324450": "kansai",
  "02e7cc3109ef45e2bc56aaf7f520ef7c0": "plain",
  "1TuP7g7puRFr5geCJpi6II9YFBeQrWXYN": "desu",
  "1gq-yA-KAErasYCpLqIxGTqafjv2GCaqJ": "blunt",
  "1cLFhOOGK9vHibsqRwbMcqXE9-28bELI1": "kansai",
  "1QKJBnvPkBcoi235RWZ0THbe4D5Bly4_D": "plain",
  "1h6oOLYFl6J1jb5_dGWcokkKw_bE78Pt_": "kansai",
  "1AGGCwvD2ZSwlL69Gff_EvVnunRvKq9qp": "desu",
  "1EDpfnUuIpgzv_xTNg1iLYjOSBtxPD8bd": "kansai",
  "1Ngr31whwrzOnlOah0MctMlsACXsMbIgM": "desu",
  "1RAzLmaR8Kk8UZYDqUl85uNQEdd4QFu9C": "english",
  "1TS5HWkC1AmGnn3yLqoppPuhq1V_8p3Q7": "kansai",
  "1Y1UY-zSP4LrjEvWXvFKXkhJ0JCTD8LFS": "slow",
  "1kp3UJGRiwJsLqoZ97zjmc0RZcChX6Eo5": "english",
  "1rKI8QR7dLexTBoM8E3LjTCzQCXvzpHlB": "blunt",
  "1vSGLidkOCS4jkjbBrUYbJETo3wkGd3yD": "lively",
  "1yzAcYk81VKiWiONNJnyLvTTjIv5VgpDO": "lively",
  "1h-O2B6oLncxDyQYVDwEsELSdGdajIc37": "kansai",
  "1vGDZvd5HVIcMuRvmWRySHZrby1u_otDV": "kyushu",
  "1e3c_PP-qNYQf1B3ZIYX_CoJolVZkCQ2D": "lively",
  "12NyHkOji0ABdZtMPS1WAMoyfF_iKCZaj": "desu",
  "18F1UehNd5efpQztgrRqHOGnibXJQYuda": "kansai",
  "1E73m2i7IyzhqXKYMDCbM0_nSSQpKRE4w": "desu",
  "1PBmqkQtcTeuNPIfILna1FLh9W7VtNliX": "kansai",
  "1T0NAqeh241mWWnQlV6zmnbflznFtxLkr": "plain",
  "1U4OS9WR37dE3rBLZf4oVBpmOZVkPsKfE": "lively",
  "1cF2q6-hrVZA87JfNiqhFtntT7e0XMcSp": "slow",
  "1iulEsJGApOYA9XtHb4bwhJKljDHOcA4Q": "desu",
  "1mh-UiLxDgcMIpuIhbPmQ1Br3JSC9cRR-": "english",
  "1tfS_fQYCUkkbVCyRwdYeqGPZ3rACU4VX": "blunt",
  "1xsgHUd1SDC049DHL7yLWAIfal8DQvT8Z": "plain",
  "1qXh-o-wpSd_lHP6CjiUgsW56QDK9TbDp": "desu",
  "1F9mvP0wZ0hjX4S3bzcfytUd4jBxKuAXk": "slow",
  "1itaFtShGqKKOPGGFVYzdSJC-kFMCmHus": "kansai",
  "1Xe4pfpOYsRBZqnZtZpXnydZiOm-ijzn9": "kansai",
  "10hbypXDmWLEcat6gTZz3TuotslN8EiSb": "plain",
  "18-GR9oQLMF6V_qEY2q9D0HO2ggdXsCsC": "desu",
  "1EjhtLAwDDBF_8sr60802BeCtebKXbc_Y": "lively",
  "1NylyE8cpHLq-Mw_ehq2OpBlbYmcLmKIw": "desu",
  "1SOyFgrSquG1pFNDYj_A8-vn6E_yC49xi": "lively",
  "1TSM9fNbI4Zg8ga6OdDqjPhma-n7W-wLQ": "kansai",
  "1_G_v2sdY7ByT2Cp5C5E8wZKiAv3FzBZT": "desu",
  "1h8-hyQRdUyqKWSfrQlz55VJLTUN2ibiB": "lively",
  "1lMatgwohGSKOXMGRMO0UFrusGh8D9KgN": "plain",
  "1rkhrzVUpkZGXfSpDbyxzOKoHLUZKy8VL": "kansai",
  "1xBrE8SUvCt4P9jwrrVv-Ok1dA0AaXCf4": "desu",
  "cf129e7ea06f499693a002543dcd7c290": "lively",
};

/** 言い切りの終わり（「？」「か」や、もう印の付いた字には足さない） */
const END = /([^！？!?か…。〜ーw])$/u;
/** くだけた言い切り（「〜だよ！」「〜るよ！」） */
const YO = /([だるたい])よ！$/u;

/**
 * 語尾のくせ（置き換える所 → 置き換える字）。**誰でも話せる言葉・あいさつにも掛ける。**
 * 自分だけの言葉が「〜ぜ！」の人が、共通の話題になると「〜だよ」と言う、の食い違いを無くすため
 */
export const ACCENT4: Readonly<Record<string, readonly [from: RegExp, to: string]>> = {
  "1rJ2HWtuTb6yME_OSJ4mK6jipz08cJlXq": [END, "$1！"],
  "1AGGCwvD2ZSwlL69Gff_EvVnunRvKq9qp": [END, "$1！！"],
  "1PBmqkQtcTeuNPIfILna1FLh9W7VtNliX": [END, "$1！！"],
  "1itaFtShGqKKOPGGFVYzdSJC-kFMCmHus": [END, "$1！"],
  "f003927aa7df4f5599a6bd58e2d324450": [END, "$1〜"],
  "1qXh-o-wpSd_lHP6CjiUgsW56QDK9TbDp": [END, "$1〜"],
  "c3cca678865a4021a048e617fab35db30": [YO, "$1ぜ！"],
  "1yzAcYk81VKiWiONNJnyLvTTjIv5VgpDO": [YO, "$1わ！"],
  "1e3c_PP-qNYQf1B3ZIYX_CoJolVZkCQ2D": [YO, "$1よん！"],
  "1U4OS9WR37dE3rBLZf4oVBpmOZVkPsKfE": [/([よね])！$/u, "$1〜！"],
  "1EjhtLAwDDBF_8sr60802BeCtebKXbc_Y": [/([よね])！$/u, "$1ー！！"],
  "1h8-hyQRdUyqKWSfrQlz55VJLTUN2ibiB": [/([よね])！$/u, "$1ーー！"],
};
