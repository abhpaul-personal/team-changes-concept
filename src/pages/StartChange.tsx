import { type FormEvent, useState } from 'react';

export function StartChange({ onStart, onCancel, busy }: { onStart: (text: string) => void; onCancel: () => void; busy: boolean }) {
  const [text, setText] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim()) onStart(text);
  }

  return (
    <form className="panel" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <label htmlFor="change-description">What are you changing?</label>
      <input
        id="change-description"
        autoFocus
        placeholder="login test"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className="primary" disabled={busy || !text.trim()}>
        Start
      </button>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
      <span className="hint">You get your own copy. The team’s copy stays as it is.</span>
    </form>
  );
}
