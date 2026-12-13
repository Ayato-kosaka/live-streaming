"use client";

/**
 * **物語の層の受け止め。** Ver.4 の島（`Isle4.tsx`）が、物語の層（`slot4.ts` の `StoryLayer4`）をこの中に置く。
 *
 * 板の受け止め（`Guard.tsx`）と違い、投げたら**何も描かない**。物語の層は島の上に重ねる帯・印・会話なので、
 * 「いま開けませんでした」の1枚を島の上に出すと、島が歩けるのに壊れて見えるため。島と板はそのまま動き、
 * 口の答えが替わったら（`reset`）もう一度描きにいく。どこで投げたかは、運営が開発者の道具と運営の記録で読む。
 */

import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  /** これが替わったら、もう一度描く（口の答え） */
  reset?: unknown;
  children: ReactNode;
};

type State = { down: boolean };

export default class Quiet extends Component<Props, State> {
  state: State = { down: false };

  static getDerivedStateFromError(): State {
    return { down: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error("[game-v4] 物語の層が描けませんでした", error, info.componentStack);
    /* 送る側は投げたときにだけ読む（`Guard.tsx` と同じ。送れなくても何もしない） */
    const e = error instanceof Error ? error : null;
    import("../../clientlog/send")
      .then((m) =>
        m.reportClient({
          kind: "render",
          part: "物語の層",
          msg: e ? `${e.name}: ${e.message}` : String(error),
          stack: e?.stack ?? info.componentStack ?? undefined,
        }),
      )
      .catch(() => {});
  }

  componentDidUpdate(prev: Props): void {
    if (this.state.down && prev.reset !== this.props.reset) this.setState({ down: false });
  }

  render(): ReactNode {
    return this.state.down ? null : this.props.children;
  }
}
