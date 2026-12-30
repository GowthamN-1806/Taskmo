import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getInitials, isOverdue, isValidIsoDate, toDateInput } from './format';

describe('Mobile format helpers', () => {
  it('validates YYYY-MM-DD ISO dates accurately', () => {
    assert.equal(isValidIsoDate(''), true);
    assert.equal(isValidIsoDate('2027-01-15'), true);
    assert.equal(isValidIsoDate('2027-02-31'), false);
    assert.equal(isValidIsoDate('15-01-2027'), false);
  });

  it('extracts date input portion from ISO timestamps', () => {
    assert.equal(toDateInput('2027-01-15T00:00:00.000Z'), '2027-01-15');
    assert.equal(toDateInput(null), '');
  });

  it('detects overdue status ignoring completed tasks', () => {
    assert.equal(isOverdue('2020-01-01T00:00:00.000Z', 'PENDING'), true);
    assert.equal(isOverdue('2020-01-01T00:00:00.000Z', 'COMPLETED'), false);
    assert.equal(isOverdue('2099-01-01T00:00:00.000Z', 'PENDING'), false);
  });

  it('computes user initials safely', () => {
    assert.equal(getInitials('Alex Rivera'), 'AR');
    assert.equal(getInitials('Alex'), 'AL');
    assert.equal(getInitials(''), 'U');
  });
});
