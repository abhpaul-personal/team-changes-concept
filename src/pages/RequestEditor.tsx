import { type ApiRequest, type Header, METHODS, type Method, type Operator, OPERATORS } from '../format/reqfile';

interface Props {
  draft: ApiRequest;
  path: string;
  onChange: (draft: ApiRequest) => void;
  onUndo?: () => void;
}

export function RequestEditor({ draft, path, onChange, onUndo }: Props) {
  const set = (patch: Partial<ApiRequest>) => onChange({ ...draft, ...patch });
  const setHeader = (index: number, patch: Partial<Header>) =>
    set({ headers: draft.headers.map((header, i) => (i === index ? { ...header, ...patch } : header)) });
  const check = draft.assertion;

  return (
    <section className="request" aria-labelledby="request-name">
      <div className="request-title">
        <h2 id="request-name">{draft.name}</h2>
        {onUndo && (
          <button type="button" onClick={onUndo}>
            Undo unsaved edits
          </button>
        )}
      </div>

      <div className="urlline">
        <select aria-label="Method" value={draft.method} onChange={(e) => set({ method: e.target.value as Method })}>
          {METHODS.map((method) => (
            <option key={method}>{method}</option>
          ))}
        </select>
        <input aria-label="URL" value={draft.url} spellCheck={false} onChange={(e) => set({ url: e.target.value })} />
      </div>

      <h3>Headers</h3>
      {draft.headers.map((header, index) => (
        <div className="row" key={index}>
          <input
            aria-label={`Header ${index + 1} name`}
            placeholder="Name"
            autoFocus={header.name === ''}
            spellCheck={false}
            value={header.name}
            onChange={(e) => setHeader(index, { name: e.target.value })}
          />
          <input
            aria-label={`Header ${index + 1} value`}
            placeholder="Value"
            spellCheck={false}
            value={header.value}
            onChange={(e) => setHeader(index, { value: e.target.value })}
          />
          <button
            type="button"
            aria-label={`Remove header ${header.name || index + 1}`}
            onClick={() => set({ headers: draft.headers.filter((_, i) => i !== index) })}
          >
            Remove
          </button>
        </div>
      ))}
      <button type="button" onClick={() => set({ headers: [...draft.headers, { name: '', value: '' }] })}>
        Add header
      </button>

      <h3 id="body-label">Body</h3>
      <textarea
        aria-labelledby="body-label"
        rows={Math.max(4, draft.body.split('\n').length + 1)}
        spellCheck={false}
        value={draft.body}
        onChange={(e) => set({ body: e.target.value })}
      />

      <h3>Check</h3>
      {check ? (
        <div className="row">
          <input
            aria-label="What to check"
            spellCheck={false}
            value={check.target}
            onChange={(e) => set({ assertion: { ...check, target: e.target.value } })}
          />
          <select
            aria-label="Comparison"
            value={check.operator}
            onChange={(e) => set({ assertion: { ...check, operator: e.target.value as Operator } })}
          >
            {OPERATORS.map((operator) => (
              <option key={operator}>{operator}</option>
            ))}
          </select>
          <input
            aria-label="Expected value"
            spellCheck={false}
            value={check.value}
            onChange={(e) => set({ assertion: { ...check, value: e.target.value } })}
          />
          <button type="button" aria-label="Remove check" onClick={() => set({ assertion: null })}>
            Remove
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => set({ assertion: { target: 'status', operator: 'equals', value: '200' } })}>
          Add check
        </button>
      )}

      <p className="empty filepath">Stored as {path}</p>
    </section>
  );
}
