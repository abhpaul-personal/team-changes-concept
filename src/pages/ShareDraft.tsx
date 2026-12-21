import { useState } from 'react';
import type { ComparedRequest } from '../git/repo';
import { diffRequest } from '../format/diff';

export const PROVIDERS = {
  GitHub: 'Would open a pull request. Needs sign-in and access to the repository.',
  GitLab: 'Would open a merge request. Needs sign-in and access to the project.',
  Bitbucket: 'Would open a pull request. Needs sign-in and access to the repository.',
} as const;
export type Provider = keyof typeof PROVIDERS;

export interface Draft {
  title: string;
  description: string;
  provider: Provider;
}

interface Props {
  initial: Draft;
  compared: ComparedRequest[];
  busy: boolean;
  onShare: (draft: Draft) => void;
  onBack: () => void;
}

export function ShareDraft({ initial, compared, busy, onShare, onBack }: Props) {
  const [draft, setDraft] = useState(initial);
  const [copied, setCopied] = useState('');
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${draft.title}\n\n${draft.description}`);
      setCopied('Copied.');
    } catch {
      setCopied('Copying is blocked. Select the text instead.');
    }
  }

  return (
    <section className="page-panel" aria-labelledby="share-heading">
      <h2 id="share-heading" tabIndex={-1} ref={(node) => node?.focus()}>
        Share for review
      </h2>
      <p className="hint">
        The title and description are a suggestion, written by simple rules in your browser. Edit them as you like.
      </p>

      <label htmlFor="review-title">Title</label>
      <input id="review-title" value={draft.title} onChange={(e) => set({ title: e.target.value })} />

      <label htmlFor="review-description">Description</label>
      <textarea
        id="review-description"
        rows={Math.min(18, draft.description.split('\n').length + 1)}
        value={draft.description}
        onChange={(e) => set({ description: e.target.value })}
      />

      <h3>What changed</h3>
      {compared.map(({ id, after, before }) => (
        <table key={id} className="changes">
          <caption>{after.name}</caption>
          <thead>
            <tr>
              <th scope="col">Field</th>
              <th scope="col">Before</th>
              <th scope="col">After</th>
            </tr>
          </thead>
          <tbody>
            {diffRequest(before, after).map((change) => (
              <tr key={change.field}>
                <th scope="row">{change.field}</th>
                <td>{change.kind === 'added' ? <em>not there</em> : change.before}</td>
                <td>{change.kind === 'removed' ? <em>removed</em> : change.after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}

      <label htmlFor="provider">Where your team reviews</label>
      <select id="provider" value={draft.provider} onChange={(e) => set({ provider: e.target.value as Provider })}>
        {Object.keys(PROVIDERS).map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
      <p className="hint">{PROVIDERS[draft.provider]} This prototype does not connect to it.</p>

      <div className="actions">
        <button type="button" className="primary" disabled={busy || !draft.title.trim()} onClick={() => onShare(draft)}>
          Share for review (simulated)
        </button>
        <button type="button" onClick={copy}>
          Copy text
        </button>
        <button type="button" onClick={onBack}>
          Back to editing
        </button>
        <span aria-live="polite" className="hint">
          {copied}
        </span>
      </div>
    </section>
  );
}
