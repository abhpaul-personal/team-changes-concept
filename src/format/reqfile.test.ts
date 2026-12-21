import { describe, expect, it } from 'vitest';
import { type ApiRequest, ParseError, parseRequest, serializeRequest } from './reqfile';

const login: ApiRequest = {
  name: 'Log in',
  order: 1,
  method: 'POST',
  url: '{{baseUrl}}/auth/login',
  headers: [{ name: 'Content-Type', value: 'application/json' }],
  body: '{\n  "username": "demo"\n}',
  assertion: { target: 'status', operator: 'equals', value: '200' },
};

describe('the .req format', () => {
  it('round trips a full request', () => {
    expect(parseRequest(serializeRequest(login))).toEqual(login);
  });

  it('round trips a request with no headers, body or assertion', () => {
    const bare: ApiRequest = { ...login, method: 'GET', headers: [], body: '', assertion: null };
    expect(parseRequest(serializeRequest(bare))).toEqual(bare);
  });

  it('keeps blank lines and closing braces inside a body', () => {
    const request = { ...login, body: '{\n\n  "a": {\n  }\n}\n}' };
    expect(parseRequest(serializeRequest(request)).body).toBe(request.body);
  });

  it('keeps colons in header values and spaces in assertion values', () => {
    const request: ApiRequest = {
      ...login,
      headers: [{ name: 'Referer', value: 'https://example.com:8080/a' }],
      assertion: { target: 'body.message', operator: 'contains', value: 'not found here' },
    };
    expect(parseRequest(serializeRequest(request))).toEqual(request);
  });

  it('reads Windows line endings', () => {
    expect(parseRequest(serializeRequest(login).replace(/\n/g, '\r\n'))).toEqual(login);
  });

  it.each([
    ['an unclosed block', 'meta {\n  name: x\n', /never closed/],
    ['an unknown block', 'script {\n}\n', /unknown block/],
    ['unindented content', 'meta {\nname: x\n}\n', /indented/],
    ['a missing block', 'meta {\n  name: x\n}\n', /missing block "request"/],
    ['a bad method', 'meta {\n  name: x\n}\nrequest {\n  method: FETCH\n  url: /\n}\n', /method must be/],
  ])('rejects %s', (_label, source, message) => {
    expect(() => parseRequest(source)).toThrow(ParseError);
    expect(() => parseRequest(source)).toThrow(message);
  });

  it('reports the line of a duplicate header', () => {
    const source = serializeRequest(login).replace(
      '  Content-Type: application/json',
      '  Content-Type: application/json\n  content-type: text/plain',
    );
    expect(() => parseRequest(source)).toThrow(/appears twice/);
  });

  it('refuses to write values that would break the file', () => {
    expect(() => serializeRequest({ ...login, url: 'a\n}' })).toThrow(/single line/);
    expect(() => serializeRequest({ ...login, headers: [{ name: 'a:b', value: '' }] })).toThrow(/Invalid header/);
  });
});
