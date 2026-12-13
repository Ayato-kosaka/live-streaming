"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useOwner } from "@/lib/auth";

/* 表の束（`content/game.ts`・絵の目録・料理の名前）は、オーナーと分かってから降ろす */
const GameRules = dynamic(() => import("./GameRules"), { ssr: false });
/* Ver.4 の章（V-X04-1。K の写しと式から組む）。札で選ばれてから降ろす */
const Rules4 = dynamic(() => import("@/components/game/v4/Rules4"), { ssr: false });

/** 版の札。運営だけの面なので、切り替えの前から Ver.4 の章を並べて出す（切り替えの PR で、いまの版の章を置き換える） */
const VERSIONS = [
  { id: "now", label: "いまの島" },
  { id: "v4", label: "Ver.4" },
] as const;
type Version = (typeof VERSIONS)[number]["id"];

/**
 * 島のくらしの決まりの関所。**オーナーでなければ何も出さない**（入る道も、断りの1行も出さない）。
 * 「あやとか」の答えは机（`/me/desk`）と同じ `useOwner`（口の `admin` と、端末が覚えている前の答え）。
 *
 * オーナーには、いまの版の章（G-143）と Ver.4 の章（V-X04-1）を札で切り替えて、同時に1つだけ出す
 * （`docs/island-standards.md` 7章）。`#v4` で開くと Ver.4 の札から始まる（Ver.4 の章の目次も `#v4-c…`）。
 */
export default function GameRulesGate() {
  const owner = useOwner();
  const [ver, setVer] = useState<Version>("now");
  useEffect(() => {
    if (window.location.hash.startsWith("#v4")) setVer("v4");
  }, []);
  if (!owner) return null;
  const pick = (v: Version) => {
    setVer(v);
    window.history.replaceState(null, "", v === "v4" ? "#v4" : window.location.pathname + window.location.search);
  };
  return (
    <>
      <div className="mp-tabs is-2" role="tablist" aria-label="版" style={{ marginBottom: "var(--sp-4)" }}>
        {VERSIONS.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={ver === v.id}
            className={`mp-tab${ver === v.id ? " is-on" : ""}`} onClick={() => pick(v.id)}>
            <span className="mp-tab-l">{v.label}</span>
          </button>
        ))}
      </div>
      {ver === "v4" ? <Rules4 /> : <GameRules />}
    </>
  );
}
