"use client";

import { Fragment, useEffect, useState } from "react";
import { BUILT_AT } from "@/lib/builtAt";
import { guideDay } from "@/lib/guideDay";

/** 入口の名前に入る国の数（`content/walked.ts` の `walkedDoor`）。面（サーバ側）で引いて渡す */
export type WalkedDoor = { n: number; days: readonly string[] };

/** 折ってよい所。語の途中（「やってほし｜いこと」）で折らない */
const FOLD = /^(やって|あやとって|どんな|旅した|宿で作った|作った|リスナー)(.+)$/;

/**
 * 入口の名前（「旅した29カ国」）。**国の数だけ、画面が出てから数え直す。**
 *
 * 焼いた名前のままだと、国境を越えた日の朝から次に配るまで1つ少ない数が出て、同じ面の `<Walked />`（名刺・棚・`/travel`）と
 * 食い違う（`docs/island-misses.md` #165）。国の表は 13KB あって、足もとは全部の面に出るので、表は連れて来ずに
 * 「焼いた日の数」と「このあと着く日」だけを面から受け取る。国の数の入らない名前は、そのまま出す
 */
export default function DoorName({ label, door, fold }: { label: string; door?: WalkedDoor; fold?: boolean }) {
  const counted = !!door && label.startsWith("旅した");
  const [add, setAdd] = useState(0);
  useEffect(() => {
    if (!counted || !door) return;
    const built = guideDay(BUILT_AT);
    const today = guideDay(new Date());
    setAdd(door.days.filter((d) => d > built && d <= today).length);
  }, [counted, door]);
  const name = counted && door ? label.replace(/\d+/, String(door.n + add)) : label;
  const m = fold ? FOLD.exec(name) : null;
  return m ? (
    <>
      {[m[1], m[2]].map((w, i) => (
        <Fragment key={i}>
          <i>{w}</i>
        </Fragment>
      ))}
    </>
  ) : (
    <>{name}</>
  );
}
