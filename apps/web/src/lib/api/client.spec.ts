import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildQueryString, getAccessToken, setAccessToken } from './client';

describe('Web API client helpers', () => {
  it('stores access token strictly in memory', () => {
    setAccessToken('in-memory-token');
    assert.equal(getAccessToken(), 'in-memory-token');
    setAccessToken(null);
    assert.equal(getAccessToken(), null);
  });

  it('builds clean query strings omitting empty params', () => {
    assert.equal(
      buildQueryString({
        search: ' design ',
        status: '',
        priority: 'HIGH',
        page: 1,
        limit: 10,
        unused: undefined,
      }),
      '?search=design&priority=HIGH&page=1&limit=10',
    );
  });
});
