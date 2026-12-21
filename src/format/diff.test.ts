import { describe, expect, it } from 'vitest';
import { SEED_REQUESTS } from '../git/seed';
import { diffRequest, suggestMessage } from './diff';

const login = SEED_REQUESTS['log-in'];

describe('field differences', () => {
  it('is empty for equal requests', () => {
    expect(diffRequest(login, structuredClone(login))).toEqual([]);
  });

  it('reports each changed, added and removed field', () => {
    const after = {
      ...login,
      url: '{{baseUrl}}/v2/login',
      headers: [login.headers[0], { name: 'X-Client', value: 'qa' }],
      assertion: null,
    };
    expect(diffRequest(login, after).map((change) => `${change.kind} ${change.field}`)).toEqual([
      'changed URL',
      'removed header Accept',
      'removed check',
      'added header X-Client',
    ]);
  });

  it('suggests a short message', () => {
    const changes = diffRequest(login, { ...login, url: '/a', method: 'PUT', body: '' });
    expect(suggestMessage([{ name: 'Log in', changes }])).toBe('Log in: change method, change URL, 1 more');
  });
});
