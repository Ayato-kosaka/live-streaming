import { useEffect, useRef } from "react";
import { sendOpen, type OpenStory4, type Opened4, type SendStep4 } from "./open4";

/**
 * 板が出たときに1回だけ、物語の「開く」手順を送る（物語の欄を読めてから）。
 * @param what 開いた板
 * @param story 物語の欄
 * @param send 送る口
 * @param shown 板が出ているか（中身が無くて出していないときは false）
 */
export function useOpened(what: Opened4, story: OpenStory4 | null | undefined, send: SendStep4, shown = true): void {
  const done = useRef(false);
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    if (!shown || !story || done.current) return;
    done.current = true;
    sendOpen(what, story, (body) => sendRef.current(body));
  }, [what, story, shown]);
}
