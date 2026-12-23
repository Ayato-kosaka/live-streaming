"use client";

/**
 * **アルバムの扉。** 中身（一歩ごとの思い出。`Album4.tsx`）は大きいので、開いたときに別の束で読む（VS-4-1）。
 * 押したらすぐ枠を出し、読めなければ理由と「もういちど」を出す。前は電波の弱い所で6秒のあいだ何も起きず、そのあと
 * 「開けませんでした」になって、開き直すと島ごと読み直しになった（レビュー 2026-12-23・記録 #425）
 */
import { useCallback, useEffect, useState, type ComponentType } from "react";
import type { View4 } from "../api4";
import { WorldPanel4 } from "../ui/panel";

type Props = { view: View4; onClose: () => void };
type Body = ComponentType<Pick<Props, "view">>;
let book: Body | null = null;

export default function AlbumDoor4(props: Props) {
  const [Book, setBook] = useState<Body | null>(() => book);
  const [off, setOff] = useState(false);
  const load = useCallback(() => {
    setOff(false);
    let live = true;
    import("./Album4").then(
      (m) => {
        book = m.default;
        if (live) setBook(() => m.default);
      },
      () => live && setOff(true),
    );
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => (book ? undefined : load()), [load]);
  /* つながったら、押されなくても読み直す */
  useEffect(() => {
    if (!off) return;
    const again = () => void load();
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [off, load]);
  /* 板は1枚のまま、中身だけを替える。中身と一緒に板ごと替えると、せり上がる動きが2回出て、アルバムが2度開いて見えた */
  return (
    <WorldPanel4 title="アルバム" onClose={props.onClose} id="album" tall but={{ tip: true }}>
      {Book ? (
        <Book view={props.view} />
      ) : (
        <div className="st4-al-wait" role="status">
          <p>{off ? "電波が弱いようです。つながったら開きます" : "アルバムを開いています…"}</p>
          {off ? (
            <button type="button" className="u4-btn" onClick={() => void load()}>
              もういちど開く
            </button>
          ) : null}
        </div>
      )}
    </WorldPanel4>
  );
}
