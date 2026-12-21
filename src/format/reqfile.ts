/**
 * The `.req` format: one request per file, plain text, one field per line.
 * Blocks open with `name {` and close with `}` at the start of a line.
 * Block content is indented two spaces, so braces in a JSON body never close a block.
 */

export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export type Method = (typeof METHODS)[number];

export const OPERATORS = ['equals', 'contains'] as const;
export type Operator = (typeof OPERATORS)[number];

export interface Header {
  name: string;
  value: string;
}

export interface Assertion {
  /** `status` or `body.<path>` */
  target: string;
  operator: Operator;
  value: string;
}

export interface ApiRequest {
  name: string;
  order: number;
  method: Method;
  url: string;
  headers: Header[];
  body: string;
  assertion: Assertion | null;
}

export class ParseError extends Error {
  constructor(message: string, readonly line: number) {
    super(`Line ${line}: ${message}`);
    this.name = 'ParseError';
  }
}

const BLOCKS = ['meta', 'request', 'headers', 'body', 'assert'] as const;
type BlockName = (typeof BLOCKS)[number];

interface Line {
  text: string;
  number: number;
}

function readBlocks(source: string): Map<BlockName, Line[]> {
  const blocks = new Map<BlockName, Line[]>();
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let open: { name: BlockName; lines: Line[]; number: number } | null = null;

  lines.forEach((text, index) => {
    const number = index + 1;

    if (!open) {
      if (text.trim() === '') return;
      const match = /^(\w+) \{$/.exec(text);
      if (!match) throw new ParseError(`expected a block such as "meta {"`, number);
      const name = match[1] as BlockName;
      if (!BLOCKS.includes(name)) throw new ParseError(`unknown block "${name}"`, number);
      if (blocks.has(name)) throw new ParseError(`block "${name}" appears twice`, number);
      open = { name, lines: [], number };
      return;
    }

    if (text === '}') {
      blocks.set(open.name, open.lines);
      open = null;
      return;
    }

    if (text !== '' && !text.startsWith('  ')) {
      throw new ParseError(`lines inside "${open.name}" must be indented two spaces`, number);
    }
    open.lines.push({ text: text.slice(2), number });
  });

  // TypeScript cannot follow assignments made inside the callback.
  const unclosed = open as { name: BlockName; number: number } | null;
  if (unclosed) throw new ParseError(`block "${unclosed.name}" is never closed`, unclosed.number);
  return blocks;
}

function readPairs(lines: Line[]): { key: string; value: string; number: number }[] {
  return lines
    .filter((line) => line.text.trim() !== '')
    .map(({ text, number }) => {
      const colon = text.indexOf(':');
      if (colon < 1) throw new ParseError('expected "name: value"', number);
      return { key: text.slice(0, colon).trim(), value: text.slice(colon + 1).trim(), number };
    });
}

export function parseRequest(source: string): ApiRequest {
  const blocks = readBlocks(source);
  const required = (name: BlockName) => {
    const lines = blocks.get(name);
    if (!lines) throw new ParseError(`missing block "${name}"`, 1);
    return new Map(readPairs(lines).map((pair) => [pair.key, pair.value]));
  };

  const meta = required('meta');
  const request = required('request');

  const name = meta.get('name');
  if (!name) throw new ParseError('meta needs a name', 1);
  const order = Number(meta.get('order') ?? 0);
  if (!Number.isFinite(order)) throw new ParseError('order must be a number', 1);

  const method = request.get('method') as Method;
  if (!METHODS.includes(method)) throw new ParseError(`method must be one of ${METHODS.join(', ')}`, 1);
  const url = request.get('url');
  if (url === undefined) throw new ParseError('request needs a url', 1);

  const headers: Header[] = [];
  for (const { key, value, number } of readPairs(blocks.get('headers') ?? [])) {
    if (headers.some((header) => header.name.toLowerCase() === key.toLowerCase())) {
      throw new ParseError(`header "${key}" appears twice`, number);
    }
    headers.push({ name: key, value });
  }

  const body = (blocks.get('body') ?? []).map((line) => line.text).join('\n');

  const assertLines = (blocks.get('assert') ?? []).filter((line) => line.text.trim() !== '');
  let assertion: Assertion | null = null;
  if (assertLines.length > 1) throw new ParseError('only one assertion is supported', assertLines[1].number);
  if (assertLines.length === 1) {
    const { text, number } = assertLines[0];
    const match = /^(\S+) (\S+) (.*)$/.exec(text.trim());
    if (!match || !OPERATORS.includes(match[2] as Operator)) {
      throw new ParseError(`expected "target equals value" or "target contains value"`, number);
    }
    assertion = { target: match[1], operator: match[2] as Operator, value: match[3] };
  }

  return { name, order, method, url, headers, body, assertion };
}

function singleLine(label: string, value: string): string {
  if (/[\r\n]/.test(value)) throw new Error(`${label} must be a single line`);
  return value.trim();
}

function block(name: BlockName, lines: string[]): string {
  return `${name} {\n${lines.map((line) => `  ${line}`).join('\n')}\n}\n`;
}

/** Writes the canonical form, so that equal requests produce identical files. */
export function serializeRequest(request: ApiRequest): string {
  const parts = [
    block('meta', [`name: ${singleLine('Name', request.name)}`, `order: ${request.order}`]),
    block('request', [`method: ${request.method}`, `url: ${singleLine('URL', request.url)}`]),
  ];

  if (request.headers.length > 0) {
    const seen = new Set<string>();
    parts.push(
      block(
        'headers',
        request.headers.map((header) => {
          const name = singleLine('Header name', header.name);
          if (!name || name.includes(':')) throw new Error(`Invalid header name "${header.name}"`);
          if (seen.has(name.toLowerCase())) throw new Error(`Header "${name}" appears twice`);
          seen.add(name.toLowerCase());
          return `${name}: ${singleLine('Header value', header.value)}`;
        }),
      ),
    );
  }

  if (request.body !== '') parts.push(block('body', request.body.replace(/\r\n/g, '\n').split('\n')));

  if (request.assertion) {
    const { target, operator, value } = request.assertion;
    if (!target || /\s/.test(target)) throw new Error('The assertion target cannot contain spaces');
    parts.push(block('assert', [`${target} ${operator} ${singleLine('Assertion value', value)}`]));
  }

  return parts.join('\n');
}
