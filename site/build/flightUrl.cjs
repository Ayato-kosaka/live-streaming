/**
 * **面を移るときの「中身だけの字」（`/index.txt`・`/about.txt`）へ、ページごと移らせない。**（決定の記録 0113）
 *
 * ## 何が起きていたか
 *
 * 静的に書き出したサイトでは、Next.js は面を移るたびに「道 + `.txt`」（表紙は `/index.txt`）を裏で取りにいき、
 * 画面だけを差し替える。取りにいくのが落ちたとき（回線が一瞬切れた・iPhone で読み直しを押して途中の取りにいきが
 * 切られた）、Next.js は「ページごと移る」に切り替えるが、**足した `.txt` を外し忘れる**
 * （`next/dist/client/components/router-reducer/fetch-server-response.js` の catch。15.5.27）。人は `/index.txt` に運ばれ、
 * 字だけの画面を見る。その画面は読み直しても字だけのまま（オーナー 2026-12-22「トップページをリロードすると
 * index.html になって文字だけの画面が出る」）。
 *
 * ## どう直すか
 *
 * 組み立てるときに、その1行だけを差し替える（`node_modules` は書き換えない。`npm ci` のたびに戻るため）。
 * 版の違いで移る道（`doMpaNavigation`）と同じ関数 `urlToUrlWithoutFlightMarker` で、本物の道に戻して渡す。
 *
 * ## 黙って外れない
 *
 * Next.js を上げて元の字が変わったら `loader` が投げ、ファイルの置き場が変わって1度も通らなかったら `FlightUrlPlugin` が
 * ビルドを落とす。見張りは `site/selftest/fresh_selftest.mjs`（字）と `tools/sprites/deploygap.mjs`（画面）。
 */

const FILE = /[\\/]next[\\/]dist[\\/](?:esm[\\/])?client[\\/]components[\\/]router-reducer[\\/]fetch-server-response\.js$/;

/** 差し替えたしるし（組み立てたあとに、本当に通ったかを見る） */
const MARK = "/*! flight-url-fixed */";

/** 元の1行（CommonJS の束と ES の束で、呼び出しの書き方が違う） */
const FROM = "flightData: url.toString(),";

/**
 * @param {string} src `fetch-server-response.js` の字
 * @return {string} 直した字
 */
function fix(src) {
  const n = src.split(FROM).length - 1;
  if (n !== 1) {
    throw new Error(`site/build/flightUrl.cjs: 直す1行「${FROM}」が ${n} か所（1か所のはず）。Next.js の中身が変わったので、直し方を見直す`);
  }
  const call = src.includes("(0, _routeparams.urlToUrlWithoutFlightMarker)")
    ? "(0, _routeparams.urlToUrlWithoutFlightMarker)"
    : /import \{[^}]*\burlToUrlWithoutFlightMarker\b[^}]*\} from/.test(src)
      ? "urlToUrlWithoutFlightMarker"
      : null;
  if (!call) throw new Error("site/build/flightUrl.cjs: urlToUrlWithoutFlightMarker が見つからない。Next.js の中身が変わったので、直し方を見直す");
  return src.replace(FROM, `${MARK} flightData: ${call}(new URL(url, location.origin)).toString(),`);
}

function loader(src) {
  return fix(src);
}

/** 組み立ての終わりに、直した束が本当に入ったかを見る（ブラウザの束だけ） */
class FlightUrlPlugin {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap("FlightUrlPlugin", (compilation) => {
      compilation.hooks.finishModules.tap("FlightUrlPlugin", (modules) => {
        let hit = 0;
        for (const m of modules) {
          if (!m.resource || !FILE.test(m.resource)) continue;
          const s = m.originalSource && m.originalSource();
          if (s && String(s.source()).includes(MARK)) hit += 1;
          else hit = -1e9;
        }
        if (hit < 1) {
          compilation.errors.push(
            new compiler.webpack.WebpackError(
              "site/build/flightUrl.cjs: 面を移る束（fetch-server-response.js）に直しが入っていない。このまま出すと、回線が切れた人が字だけの画面に運ばれる",
            ),
          );
        }
      });
    });
  }
}

module.exports = loader;
Object.assign(module.exports, { fix, FILE, MARK, FROM, FlightUrlPlugin });
