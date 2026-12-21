import { useState } from 'react';
import { mergeRequest, type Side } from '../format/merge';
import type { MergePlan } from '../git/repo';

interface Props {
  plan: MergePlan;
  busy: boolean;
  onFinish: (choices: Record<string, Record<string, Side>>) => void;
  onCancel: () => void;
}

const show = (value: string | null) => (value === null ? <em>removed or not there</em> : <code>{value}</code>);

export function Resolve({ plan, busy, onFinish, onCancel }: Props) {
  const [choices, setChoices] = useState<Record<string, Record<string, Side>>>({});
  const files = plan.files.map((file) => ({ file, ...mergeRequest(file.base, file.yours, file.theirs) }));
  const open = files.reduce(
    (total, { file, conflicts }) => total + conflicts.filter((c) => !choices[file.id]?.[c.key]).length,
    0,
  );

  return (
    <section className="page-panel" aria-labelledby="resolve-heading">
      <h2 id="resolve-heading" tabIndex={-1} ref={(node) => node?.focus()}>
        Your teammate changed this too
      </h2>
      <p>
        You and Sam changed the same {files.length === 1 ? 'request' : 'requests'}. Pick a value wherever you disagree.
        Everything else is combined for you.
      </p>

      {files.map(({ file, conflicts, fromTheirs }) => (
        <div key={file.id}>
          <h3>{file.yours.name}</h3>
          {conflicts.map((conflict) => (
            <fieldset key={conflict.key} className="conflict">
              <legend>{conflict.label}</legend>
              <p className="hint">Before either of you: {show(conflict.base)}</p>
              {(['yours', 'theirs'] as const).map((side) => (
                <label key={side} className={choices[file.id]?.[conflict.key] === side ? 'chosen' : undefined}>
                  <input
                    type="radio"
                    name={`${file.id}/${conflict.key}`}
                    checked={choices[file.id]?.[conflict.key] === side}
                    onChange={() => setChoices({ ...choices, [file.id]: { ...choices[file.id], [conflict.key]: side } })}
                  />
                  <span>{side === 'yours' ? 'Yours' : 'Sam’s'}</span>
                  {show(conflict[side])}
                </label>
              ))}
            </fieldset>
          ))}
          {fromTheirs.length > 0 && <p className="hint">Also coming in from Sam: {fromTheirs.join(', ')}.</p>}
        </div>
      ))}

      <div className="actions">
        <button type="button" className="primary" disabled={busy || open > 0} onClick={() => onFinish(choices)}>
          Finish combining
        </button>
        <button type="button" onClick={onCancel}>
          Not now
        </button>
        <span className="hint" aria-live="polite">
          {open > 0 ? `${open} left to choose.` : 'All chosen.'} Nothing changes until you finish.
        </span>
      </div>
    </section>
  );
}
