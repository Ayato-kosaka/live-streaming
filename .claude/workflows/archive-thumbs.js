export const meta = {
  name: 'archive-thumbs',
  description: '配信アーカイブのサムネイルを12本ずつの組で、出来事選び→制作→採点→直し→最終確認まで並べて回す',
  phases: [{ title: '出来事' }, { title: '制作' }, { title: '採点' }, { title: '直し' }, { title: '再採点' }, { title: '最終確認' }],
}
// args = { work: '<リポジトリの外の置き場>', root: '<リポジトリの場所>', batches: ['b01', …（7〜8組まで）] }。手順は .claude/skills/archive-thumbs/SKILL.md 8章
const X = args.work
const K = args.root + '/.claude/skills/archive-thumbs'
const M = (c, rest) => `/tmp/tv/bin/python tools/thumbs/mass.py ${c} ${rest} --work ${X}`
const COMMON = `作業の場所は ${args.root}（コマンドはここから打つ）。git の操作・push・YouTube の操作はしない。リポジトリの中のファイルは変えない（名指ししたものを除く）。ほかの文書は読まない。報告に視聴者さんの名前・投げ銭の額を書かない。\`date -u\` が ${X}/run.json の stop（UTC）を過ぎたら新しい作業を始めず、できた所までで返す。急いで、呼び出しの回数を減らして進める。`
const SCORES = { type: 'object', required: ['scores'], properties: { scores: { type: 'array', items: { type: 'object', required: ['sheet', 'n', 'score', 'note'], properties: { sheet: { type: 'integer' }, n: { type: 'integer' }, score: { type: 'integer' }, note: { type: 'string' } } } } } }
const judge = (b, sheets, who, phase) => agent(
  `${K}/judge.md に従って、次の一覧画を採点してください: ${sheets.map(s => `sheet ${s} = ${X}/${b}-${s}/judge.jpg`).join(' ／ ')}。無い一覧画は飛ばす。「見るのは1枚だけ」は「この${sheets.length}枚だけ」と読み替える（各 sheet に100点の見本が3枚ずつ混ざっている）。全部の番号に点と、いちばん惜しい所（25字まで）を付ける。ほかのファイルは開かない。`,
  { label: `採点${who}:${b}`, phase, agentType: 'reviewer', schema: SCORES })

const out = await pipeline(
  args.batches,
  b => agent(
    `${K}/pick.md に従って、${X}/${b}/menu.md の12本（最後の組は11本）の出来事と時刻を決め、${X}/${b}/shots.json に書いてください。表に12本の「## 動画ID」が並んでいます。\n前の組で落ちた理由の多くは「言葉にした物が、背景に見えない」でした。だから、**手に持っている・目の前に在る・カメラが向いていると文字起こしで分かる物**だけを選ぶ。3つの出来事は、できるだけ別の物にする。skip は、3つとも本当に画にならない回だけ（迷ったら残す。撮ってから落とせる）。時刻は文字起こしの grep を何本かまとめて1回で引く。\n${COMMON}`,
    { label: `出来事:${b}`, phase: '出来事', agentType: 'reader' }),
  (r, b) => agent(
    `まず \`${M('wait', b)}\` を打つ（Bash の timeout は 600000）。READY が出るまで同じものを打ち直す（静止画を GitHub Actions で集めている。10〜40分かかることがある。ほかの方法で様子を見に行かない）。「時間切れ」と出たら何もせず終わる。\nREADY になったら、${K}/prompt.md に従ってサムネイルのカードを作る。表は ${X}/${b}/brief.md、番号つきの一覧は ${X}/${b}/sheet*.jpg。大きく見るのは \`/tmp/tv/bin/python tools/thumbs/batch.py look <ID:f3 ID:p1 …> --work ${X} --name ${b}\`。\n**今回は1本につき案を2つ作る**（出来事か画か言葉が違うもの）。1つ目を ${X}/${b}-1/cards.json、2つ目を ${X}/${b}-2/cards.json に書く（画が1つしか成り立たない回は2つ目を省く）。組むのは \`${M('compose', b + ' 1')}\` と \`${M('compose', b + ' 2')}\`。✕ の行は直して組み直す（2回まで）。\n組んだら両方の judge.jpg を見て、次のどれかに当たる絵は直すか、カードから外して組み直す: 言葉の物が背景に見えない・小さい・暗い／顔の気持ちが出来事と合わない／配信の字幕・コメントの帯・名前・投げ銭・車のナンバー・宿の名前・他人の顔が写っている（配信アプリが焼き込んだ字幕の写り込みは道具が見つけられないので、必ず目で見る）。\n絵を開く枚数の目安は15枚まで。報告は「案1 何本・案2 何本・作らなかった ID と理由」だけ。\n${COMMON}`,
    { label: `制作:${b}`, phase: '制作', agentType: 'maker' }),
  (r, b) => parallel([1, 2].map(w => () => judge(b, [1, 2], w, '採点'))),
  (js, b) => {
    const s = (js || []).filter(Boolean).map(j => j.scores)
    if (s.length < 2) return { made: false, note: '採点が2人ぶん揃わない' }
    return agent(
      `サムネイルの組 ${b} の、採点のあとの直しです。まず次を打って、採点を動画ID に戻す:\n${M('tally', b)} <<'JSON'\n${JSON.stringify(s)}\nJSON\n合格（2人とも90点以上）はそのまま触らない。届かない回のうち、**直せば90点に届く見込みのあるもの**を全部、惜しい所の言葉をもとに1案ずつ作り直し、${X}/${b}-3/cards.json に書いて \`${M('compose', b + ' 3')}\` で組む。元のカードは ${X}/${b}-1/cards.json と ${b}-2/cards.json、決まりは ${K}/prompt.md、表は ${X}/${b}/brief.md、画の一覧は ${X}/${b}/sheet*.jpg。\n直し方の順: ①背景の物が見えない → 物がはっきり写っている別の画に替えて、**言葉をその画に写っている物に合わせて書き直す** ②物が小さい・暗い → bgzoom・at・lift ③顔の気持ちが合わない → 別の顔 ④「〜した」だけで弱い → 困ったこと・意外なことに言い換える（表に在る事実だけ）。画が無くて届かない回は作らない。✕ は直す（2回まで）。組んだあと judge.jpg を1回見て、字幕・名前・投げ銭・ナンバー・他人の顔の写り込みが無いことを確かめる。1本も作らないときは、そう返す。stop を過ぎていたら tally だけ打って終わる。\n${COMMON}`,
      { label: `直し:${b}`, phase: '直し', agentType: 'maker', schema: { type: 'object', required: ['made', 'note'], properties: { made: { type: 'boolean', description: `${b}-3/judge.jpg ができたか` }, note: { type: 'string' } } } })
  },
  (m, b) => m && m.made ? parallel([1, 2].map(w => () => judge(b, [3], w, '再採点'))) : [],
  (js, b) => {
    const s = (js || []).filter(Boolean).map(j => j.scores)
    const t = s.length === 2 ? `${M('tally', b)} <<'JSON'\n${JSON.stringify(s)}\nJSON` : M('final', b)
    return agent(
      `サムネイルの組 ${b} の、YouTube に出す前の最後の確かめです。あなたは作り手ではない。まず次を打つと、合格した動画ID と置き場（例 ${b}-1）が出る:\n${t}\n合格が無ければ、それを返して終わる。\n合格した回について3つを見る。\n(0) **言葉の裏付け。** 言葉は ${X}/<置き場>/spec/<ID>.json に在る。streams/*/*/*<ID>*.transcript.txt と同じ名の .md（議事録）を grep で引き、言葉の出来事が**その回に本当に在った**と行で示せるものだけを残す。数（1キロ・8時間）・強さ（すごく・全部）・「〜できない」は、記録の言い方より強くしない。示せないものは落とす。\n(1) 新しい絵 ${X}/<置き場>/out/<ID>.jpg（1280×720）を、2〜4枚を1枚に並べた大きめの画（1枚あたり横900px以上。PIL は /tmp/tv/bin/python に在る。置き場は ${X}/${b}/）にして見る。落とすもの: 視聴者さんの名前・投げ銭・コメントの字・配信アプリの字幕・管理画面・読める車のナンバー・宿の名前や住所・はっきり分かる他人の顔・顔や頭が不自然に切れた絵・字の誤り・国旗と国名の食い違い。店の看板や街の遠くの人影は可。\n(2) 替える前の絵の控え: \`/tmp/tv/bin/python tools/thumbs/batch.py before <合格の ID …> --work ${X}/${b}\` を打つと tools/thumbs/before/<ID>.jpg ができる（ここだけはリポジトリに書いてよい）。**公開の場所に置く控えなので**、1枚ずつ横640px以上の大きさで並べて見て、視聴者さんの名前・投げ銭の額・コメントの帯の字・配信アプリの字が少しでも残っていたら \`… batch.py before --mask <ID> x0,y0,x1,y1 --work ${X}/${b}\`（1280×720 の座標）でつぶし、つぶれたのをもう一度見る。\n最後に ${X}/${b}/final.json に {"ok":{"<ID>":"<置き場>"},"ng":{"<ID>":"理由"}} を書く（ok は (0)(1)(2) の3つとも済んだものだけ）。この段だけは stop を過ぎても最後まで続ける。\n${COMMON}`,
      { label: `最終:${b}`, phase: '最終確認', agentType: 'reviewer', schema: { type: 'object', required: ['ok', 'ng'], properties: { ok: { type: 'array', items: { type: 'string' } }, ng: { type: 'array', items: { type: 'string' } } } } })
  },
)
return args.batches.map((b, i) => ({ b, r: out[i] }))