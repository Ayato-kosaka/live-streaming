"use client";

/**
 * **板1枚ぶんの受け止め。** 確かめ台（`LevelBench`）の板は、1枚ずつこの中に置く。
 *
 * ## なぜ要るか（再発防止。2026-12-11 の付箋「別アカでログインは出来たが画面が一部しか表示されない」）
 *
 * サイトには、画面の部品が落ちたときに受け止める所が1つも無かった。React は、描いている途中で1つの部品が
 * 投げると、受け止める所が無ければ**ページごと**消す（Next.js の「Application error」の白い面になる）。
 * Ver.4 の確かめ台は、口が返す形の欄を板ごとに読む（`v.gather.waiting.pick` など）。口と画面は別々に配るので、
 * 新しい板が古い口の答えを読むあいだ（欄がまだ無い）や、欄の欠けた人の答えで1枚の板が投げると、
 * ほかの板まで全部消えていた。
 *
 * ここは、投げた板だけを「開けなかった」の1枚に替え、ほかの板はそのまま描く。読み直し（`reset` が替わる）で
 * もう一度描きにいく。見張りは `site/selftest/gamev4_guard_selftest.mjs`（全部の板がこの中にあることと、
 * 投げた板だけが替わること）。
 */

import { Component, type ErrorInfo, type ReactNode } from "react";
import { Shut4 } from "./Shut4";

type Props = {
  /** 板の名前（開けなかったときの1枚に出す） */
  name: string;
  /** これが替わったら、開けなかった板をもう一度描く（口の答え） */
  reset?: unknown;
  children: ReactNode;
  /**
   * 落ちたときに、板の1枚の代わりに出すもの。画面いっぱいの層（歩く画面ぜんぶ。`../GameLive.tsx`）を包むときに渡す
   * （2026-12-19 の「島を歩くを押すと真っ白」。束を取りにいって落ちた人が、開き直せば戻る）。`null` なら何も出さない
   */
  fallen?: ReactNode;
};

type State = { down: boolean };

/** 歩く画面の中か（近景は `<html>` に印を付けて全画面にしている。`../GameLive.tsx`） */
const walking = (): boolean => typeof document !== "undefined" && document.documentElement.classList.contains("gi-lock");

export default class Guard extends Component<Props, State> {
  state: State = { down: false };

  static getDerivedStateFromError(): State {
    return { down: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    /* 画面には仕組みを出さない。運営が開発者の道具で読めるように、どの板が投げたかだけ残す */
    console.error(`[game-v4] ${this.props.name} の板が描けませんでした`, error, info.componentStack);
    /* 運営の記録にも1件送る（画面の出来事の記録。決定の記録 0086）。**送る側は投げたときにだけ読む**——
       見張り（`site/selftest/gamev4_guard_selftest.mjs`）はこのファイルと `Shut4.tsx` だけを組み立てて読むので、
       頭で読み込むと組み立てられない。送れなくても何もしない */
    const e = error instanceof Error ? error : null;
    import("../../clientlog/send")
      .then((m) =>
        m.reportClient({
          kind: "render",
          part: this.props.name,
          msg: e ? `${e.name}: ${e.message}` : String(error),
          stack: e?.stack ?? info.componentStack ?? undefined,
        }),
      )
      .catch(() => {});
    /* 配り直されて古くなった画面が、新しい口の答えを読んで落ちたのなら、新しい版に替えて歩く画面へ戻す（板はもう遊べて
       いない。`site/lib/fresh.ts`・決定の記録 0113）。画面いっぱいの層は、出すもの（`fallen`）が自分で見る */
    if (this.props.fallen === undefined && walking()) {
      import("../../../lib/fresh")
        .then((m) => m.checkStale(0).then((old) => old && m.renew(true)))
        .catch(() => {});
    }
  }

  componentDidUpdate(prev: Props): void {
    if (this.state.down && prev.reset !== this.props.reset) this.setState({ down: false });
  }

  render(): ReactNode {
    if (this.state.down && this.props.fallen !== undefined) return this.props.fallen;
    if (this.state.down && walking()) return <Shut4 name={this.props.name} />;
    if (this.state.down) {
      return (
        <section className="lv4-card" aria-label={this.props.name}>
          <p className="lv4-msg">{this.props.name}は、いま開けませんでした。開き直すと戻ることがあります。</p>
        </section>
      );
    }
    return this.props.children;
  }
}
