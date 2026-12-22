"use client";

import { useEffect } from "react";
import { reportClient } from "@/components/clientlog/send";
import Fallen from "@/components/fresh/Fallen";

/**
 * **サイトの外枠（`app/layout.tsx`）ごと落ちたとき。** ここだけは `<html>` から描き直す（島の CSS も無い）。
 * 出すものは `app/error.tsx` と同じ（決定の記録 0113）。
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    reportClient({ kind: "render", part: "外枠", msg: `${error.name}: ${error.message}`, stack: error.stack });
  }, [error]);
  return (
    <html lang="ja">
      <body style={{ margin: 0 }}>
        <title>あやと島</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <Fallen title="あやと島を、うまく|ひらけませんでした" />
      </body>
    </html>
  );
}
