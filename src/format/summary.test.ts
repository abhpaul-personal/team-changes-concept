import { describe, expect, it } from 'vitest';
import { SEED_REQUESTS } from '../git/seed';
import { diffRequest } from './diff';
import { suggestReview } from './summary';

const login = SEED_REQUESTS['log-in'];

describe('the suggested review text', () => {
  it('lists every changed field and nothing else', () => {
    const changes = diffRequest(login, { ...login, url: '/v2', body: '{}' });
    const { description } = suggestReview([
      { name: 'Log in', changes },
      { name: 'List pets', changes: [] },
    ]);
    expect(description).toBe(
      'This changes 1 request.\n\nLog in\n* URL changed from "{{baseUrl}}/auth/login" to "/v2".\n* Body changed.',
    );
  });

  it('is empty when nothing differs', () => {
    expect(suggestReview([])).toEqual({ title: '', description: '' });
  });
});
