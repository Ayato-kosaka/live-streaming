"use client";

/**
 * **ショートの付箋の、見本と書く欄。** ゲームの書く板と掲示板が、同じものを出す（中身は `lib/shortNote.ts`）。
 *
 * 見本は書く欄のすぐ上に1枚ずつ。**欄と同じ題・同じ並び**なので、どこに何を書けばよいかが見れば分かる。
 * 欄は1枚の付箋の紙の上に並べる（貼ったあとと同じ紙）。
 */

import { Fragment, useState, type ReactNode, type Ref } from "react";
import { clockOf, type ShortForm, type ShortKey, type ShortVals } from "@/lib/shortNote";
import "./shortnote.css";

/**
 * 見本。
 * @param form 欄と見本
 */
export function ShortSamples({ form }: { form: ShortForm }) {
  const [i, setI] = useState(0);
  const all = form.samples;
  const s = all[i % all.length];
  return (
    <figure className="sn-sample" data-sample={i % all.length}>
      <figcaption>
        <b>見本</b>
        {all.length > 1 ? (
          <button type="button" onClick={() => setI((i + 1) % all.length)}>
            ほかの見本
            <small>
              {(i % all.length) + 1}/{all.length}
            </small>
          </button>
        ) : null}
      </figcaption>
      <div className="sn-sheet" key={i} aria-live="polite">
        <dl>
          {form.fields.map((f) => {
            const [head, ...rest] = s.cut[f.key].map((line) => line.map((p) => <i key={p}>{p}</i>));
            return (
              <div key={f.key}>
                <dt>{f.label}</dt>
                <dd>
                  {f.key === "a" ? <strong>{head}</strong> : head}
                  {rest.map((line, n) => (
                    <span key={n}>{line}</span>
                  ))}
                </dd>
              </div>
            );
          })}
          <div>
            <dt>{form.link}</dt>
            <dd className="sn-clip">
              <img src={`https://i.ytimg.com/vi/${s.video}/mqdefault.jpg`} alt={s.alt} width={96} height={54} loading="lazy" draggable={false} />
              {clockOf(s.at)}
            </dd>
          </div>
        </dl>
      </div>
    </figure>
  );
}

/**
 * 書く欄（3つとリンク）。
 * @param form 欄と見本
 * @param vals 書いた字
 * @param link 書いたリンク
 * @param max 付箋1枚の字の上限（3つの欄で分ける。まだ届いていなければ undefined）
 * @param by 紙の右下に出す名前
 * @param first 1つ目の欄（焦点を移す）
 * @param busy 送っている（書き足しても、貼れた字には入らないので止める）
 * @param tip 次に書いてほしい欄と、その欄のすぐ下に出す1行
 */
export function ShortFields({
  form,
  vals,
  link,
  max,
  maxLink,
  by,
  first,
  busy,
  tip,
  onVal,
  onLink,
}: {
  form: ShortForm;
  vals: ShortVals;
  link: string;
  max?: number;
  maxLink?: number;
  by?: string;
  first?: Ref<HTMLTextAreaElement>;
  busy?: boolean;
  tip?: { key: ShortKey; body: ReactNode } | null;
  onVal: (k: ShortKey, t: string) => void;
  onLink: (t: string) => void;
}) {
  /* 題（「見せ場：」など）の分を引いて3等分する。3つとも上限まで書いても、口の上限を超えない */
  const each = max ? Math.floor((max - 40) / 3) : undefined;
  return (
    <div className="sn-fields">
      {form.fields.map((f, i) => (
        <Fragment key={f.key}>
          <label className={vals[f.key].trim() ? "is-on" : undefined}>
            <span>{f.label}</span>
            <textarea ref={i ? undefined : first} data-field={f.key} readOnly={busy} rows={2} value={vals[f.key]} maxLength={each} placeholder={f.hint} onChange={(e) => onVal(f.key, e.target.value)} />
          </label>
          {tip?.key === f.key ? (
            <p className="sn-tip" role="status">
              {tip.body}
            </p>
          ) : null}
        </Fragment>
      ))}
      <label className={link.trim() ? "is-on" : undefined}>
        <span>
          {form.link}
          <small>なくてもいい</small>
        </span>
        <input type="url" inputMode="url" readOnly={busy} value={link} maxLength={maxLink} placeholder="https://" onChange={(e) => onLink(e.target.value)} />
      </label>
      {by ? <em>{by}</em> : null}
    </div>
  );
}
