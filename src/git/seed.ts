import type { ApiRequest } from '../format/reqfile';

/** A fictional API. `.example` is a reserved domain that never resolves. */
export const BASE_URL = 'https://api.petstore.example';

const json = (value: unknown) => JSON.stringify(value, null, 2);
const accept = { name: 'Accept', value: 'application/json' };
const contentType = { name: 'Content-Type', value: 'application/json' };
const auth = { name: 'Authorization', value: 'Bearer {{token}}' };
const status = (value: string) => ({ target: 'status', operator: 'equals' as const, value });

export const SEED_REQUESTS: Record<string, ApiRequest> = {
  'log-in': {
    name: 'Log in',
    order: 1,
    method: 'POST',
    url: '{{baseUrl}}/auth/login',
    headers: [contentType, accept],
    body: json({ username: 'demo-user', password: '{{password}}' }),
    assertion: status('200'),
  },
  'list-pets': {
    name: 'List pets',
    order: 2,
    method: 'GET',
    url: '{{baseUrl}}/pets?status=available&limit=20',
    headers: [accept, auth],
    body: '',
    assertion: status('200'),
  },
  'get-pet': {
    name: 'Get a pet',
    order: 3,
    method: 'GET',
    url: '{{baseUrl}}/pets/42',
    headers: [accept, auth],
    body: '',
    assertion: { target: 'body.name', operator: 'equals', value: 'Biscuit' },
  },
  'create-pet': {
    name: 'Create pet',
    order: 4,
    method: 'POST',
    url: '{{baseUrl}}/pets',
    headers: [contentType, accept, auth],
    body: json({ name: 'Biscuit', species: 'dog', age: 3 }),
    assertion: status('201'),
  },
  'update-pet': {
    name: 'Update pet',
    order: 5,
    method: 'PATCH',
    url: '{{baseUrl}}/pets/42',
    headers: [contentType, auth],
    body: json({ status: 'adopted' }),
    assertion: status('200'),
  },
  'delete-pet': {
    name: 'Delete pet',
    order: 6,
    method: 'DELETE',
    url: '{{baseUrl}}/pets/42',
    headers: [auth],
    body: '',
    assertion: status('204'),
  },
};
