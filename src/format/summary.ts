/** A suggested review title and description. Rules only; no model and no network. */
import { type FieldChange, suggestMessage } from './diff';

export interface RequestChange {
  name: string;
  changes: FieldChange[];
}

export function describeChange({ field, kind, before, after }: FieldChange): string {
  const label = field.charAt(0).toUpperCase() + field.slice(1);
  if (field === 'body') return `Body ${kind}.`;
  if (kind === 'added') return `${label} added with value "${after}".`;
  if (kind === 'removed') return `${label} removed. It was "${before}".`;
  return `${label} changed from "${before}" to "${after}".`;
}

export function suggestReview(requests: RequestChange[]): { title: string; description: string } {
  const changed = requests.filter((request) => request.changes.length > 0);
  if (changed.length === 0) return { title: '', description: '' };
  const count = changed.length === 1 ? '1 request' : `${changed.length} requests`;
  const sections = changed.map(
    (request) => `${request.name}\n${request.changes.map((change) => `* ${describeChange(change)}`).join('\n')}`,
  );
  return {
    title: suggestMessage(changed),
    description: `This changes ${count}.\n\n${sections.join('\n\n')}`,
  };
}
