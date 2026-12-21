/**
 * Three-way merge of one request, one field at a time.
 * Fields: name, method, URL, each header by name, body and check.
 */
import type { ApiRequest, Header } from './reqfile';

export type Side = 'yours' | 'theirs';

export interface FieldConflict {
  key: string;
  label: string;
  /** null means the field is absent on that side. */
  base: string | null;
  yours: string | null;
  theirs: string | null;
}

export interface MergeResult {
  /** Unanswered conflicts keep your value until they are answered. */
  merged: ApiRequest;
  conflicts: FieldConflict[];
  /** Labels of fields that came from the other side without needing a question. */
  fromTheirs: string[];
}

const headerKey = (header: Header) => `header:${header.name.toLowerCase()}`;

function fields(request: ApiRequest): Map<string, { label: string; value: string }> {
  const map = new Map([
    ['name', { label: 'name', value: request.name }],
    ['method', { label: 'method', value: request.method as string }],
    ['url', { label: 'URL', value: request.url }],
  ]);
  for (const header of request.headers) {
    map.set(headerKey(header), { label: `header ${header.name}`, value: header.value });
  }
  if (request.body !== '') map.set('body', { label: 'body', value: request.body });
  if (request.assertion) {
    const { target, operator, value } = request.assertion;
    map.set('check', { label: 'check', value: `${target} ${operator} ${value}` });
  }
  return map;
}

export function mergeRequest(
  base: ApiRequest,
  yours: ApiRequest,
  theirs: ApiRequest,
  choices: Record<string, Side> = {},
): MergeResult {
  const [b, y, t] = [fields(base), fields(yours), fields(theirs)];
  const sources = new Map<string, ApiRequest>();
  const conflicts: FieldConflict[] = [];
  const fromTheirs: string[] = [];

  for (const key of new Set([...b.keys(), ...y.keys(), ...t.keys()])) {
    const was = b.get(key)?.value ?? null;
    const mine = y.get(key)?.value ?? null;
    const other = t.get(key)?.value ?? null;
    const label = (y.get(key) ?? t.get(key) ?? b.get(key))!.label;

    if (mine === other || other === was) {
      sources.set(key, yours);
    } else if (mine === was) {
      sources.set(key, theirs);
      fromTheirs.push(label);
    } else {
      conflicts.push({ key, label, base: was, yours: mine, theirs: other });
      sources.set(key, choices[key] === 'theirs' ? theirs : yours);
    }
  }

  const from = (key: string) => sources.get(key) ?? yours;
  const headers: Header[] = [];
  for (const key of new Set([...yours.headers, ...theirs.headers].map(headerKey))) {
    const header = from(key).headers.find((candidate) => headerKey(candidate) === key);
    if (header) headers.push({ ...header });
  }

  return {
    merged: {
      name: from('name').name,
      order: yours.order,
      method: from('method').method,
      url: from('url').url,
      headers,
      body: from('body').body,
      assertion: from('check').assertion,
    },
    conflicts,
    fromTheirs,
  };
}
