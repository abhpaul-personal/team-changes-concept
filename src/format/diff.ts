/** Field-by-field differences between two forms of a request. */
import type { ApiRequest } from './reqfile';

export interface FieldChange {
  /** Plain label such as "URL" or "header X-Client". */
  field: string;
  kind: 'added' | 'removed' | 'changed';
  before: string;
  after: string;
}

function fields(request: ApiRequest): Map<string, string> {
  const map = new Map<string, string>([
    ['name', request.name],
    ['method', request.method],
    ['URL', request.url.trim()],
  ]);
  for (const header of request.headers) map.set(`header ${header.name.trim()}`, header.value.trim());
  if (request.body !== '') map.set('body', request.body);
  if (request.assertion) {
    const { target, operator, value } = request.assertion;
    map.set('check', `${target} ${operator} ${value.trim()}`);
  }
  return map;
}

export function diffRequest(before: ApiRequest, after: ApiRequest): FieldChange[] {
  const old = fields(before);
  const next = fields(after);
  const changes: FieldChange[] = [];
  for (const field of new Set([...old.keys(), ...next.keys()])) {
    const a = old.get(field);
    const b = next.get(field);
    if (a === b) continue;
    const kind = a === undefined ? 'added' : b === undefined ? 'removed' : 'changed';
    changes.push({ field, kind, before: a ?? '', after: b ?? '' });
  }
  return changes;
}

const VERBS = { added: 'add', removed: 'remove', changed: 'change' } as const;

/** A starting point for a version message. Rules only, the person can edit it. */
export function suggestMessage(edits: { name: string; changes: FieldChange[] }[]): string {
  const edited = edits.filter((edit) => edit.changes.length > 0);
  if (edited.length === 0) return 'Update requests';
  if (edited.length > 1) return `Update ${edited.map((edit) => edit.name).join(', ')}`;
  const [{ name, changes }] = edited;
  const parts = changes.slice(0, 2).map((change) => `${VERBS[change.kind]} ${change.field}`);
  const rest = changes.length - parts.length;
  if (rest > 0) parts.push(`${rest} more`);
  return `${name}: ${parts.join(', ')}`;
}
