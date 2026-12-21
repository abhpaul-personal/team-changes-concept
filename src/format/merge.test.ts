import { describe, expect, it } from 'vitest';
import { SEED_REQUESTS } from '../git/seed';
import { mergeRequest } from './merge';
import type { ApiRequest } from './reqfile';

const base = SEED_REQUESTS['log-in'];
const withHeader = (request: ApiRequest, name: string, value: string): ApiRequest => ({
  ...request,
  headers: [...request.headers.filter((header) => header.name !== name), { name, value }],
});

describe('field level merge', () => {
  it('combines changes to different fields without asking', () => {
    const result = mergeRequest(base, { ...base, url: '/mine' }, withHeader(base, 'X-Trace', '1'));
    expect(result.conflicts).toEqual([]);
    expect(result.merged.url).toBe('/mine');
    expect(result.merged.headers.map((header) => header.name)).toEqual(['Content-Type', 'Accept', 'X-Trace']);
    expect(result.fromTheirs).toEqual(['header X-Trace']);
  });

  it('does not ask when both made the same change', () => {
    const same = { ...base, url: '/same' };
    expect(mergeRequest(base, same, structuredClone(same)).conflicts).toEqual([]);
  });

  it('asks when both changed a field differently, and applies the answer', () => {
    const yours = { ...base, url: '/mine' };
    const theirs = { ...base, url: '/sam' };
    expect(mergeRequest(base, yours, theirs).conflicts).toEqual([
      { key: 'url', label: 'URL', base: base.url, yours: '/mine', theirs: '/sam' },
    ]);
    expect(mergeRequest(base, yours, theirs, { url: 'theirs' }).merged.url).toBe('/sam');
    expect(mergeRequest(base, yours, theirs, { url: 'yours' }).merged.url).toBe('/mine');
  });

  it('treats remove against change as a question', () => {
    const yours = { ...base, headers: [base.headers[0]] };
    const theirs = withHeader(base, 'Accept', 'text/plain');
    const result = mergeRequest(base, yours, theirs);
    expect(result.conflicts).toMatchObject([{ key: 'header:accept', yours: null, theirs: 'text/plain' }]);
    expect(result.merged.headers).toHaveLength(1);
    expect(mergeRequest(base, yours, theirs, { 'header:accept': 'theirs' }).merged.headers).toHaveLength(2);
  });

  it('removes a field that only one side removed', () => {
    const result = mergeRequest(base, base, { ...base, assertion: null, body: '' });
    expect(result.merged.assertion).toBeNull();
    expect(result.merged.body).toBe('');
    expect(result.conflicts).toEqual([]);
  });

  it('adds the same header from both sides as one question', () => {
    const result = mergeRequest(base, withHeader(base, 'X-A', '1'), withHeader(base, 'X-A', '2'));
    expect(result.conflicts).toMatchObject([{ key: 'header:x-a', base: null }]);
  });
});
