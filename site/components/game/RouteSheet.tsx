"use client";

/**
 * **行き方**（G-128）。時計のメニューの「行き方」から開く。行き先を押すと板を閉じて、近景で足元から
 * 行き先の戸口まで道の上に足あとを出す（画面の外なら、ふちに向きの矢印）。**歩くのは本人**（自動では歩かない・ワープしない）。
 * 行き先は地区ごと（G-136）に並べ、島に在る遊び場だけを出す
 */

import { Panel } from "./Help";
import { NAMES } from "./words";

export type RouteGroup = { name: string; items: { id: string; name: string }[] };

export default function RouteSheet({ groups, go, close }: { groups: RouteGroup[]; go: (spot: string) => void; close: () => void }) {
  return (
    <Panel title={NAMES.route} onClose={close}>
      <p className="gp-lead">行きたい所を選ぶと、足元から足あとが続きます。</p>
      {groups
        .filter((g) => g.items.length > 0)
        .map((g) => (
          <section key={g.name} className="gh-route">
            <h3 className="g-h3">{g.name}</h3>
            <ul className="gh-route-list">
              {g.items.map((x) => (
                <li key={x.id}>
                  <button type="button" className="gh-route-go" onClick={() => go(x.id)}>
                    <span>{x.name}</span>
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
                      <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </Panel>
  );
}
