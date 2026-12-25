import { describe, expect, it } from 'vitest';
import { resolveSessionState } from '../sessionStatus';

describe('resolveSessionState', () => {
  it.each([
    ['SCHEDULED', 'UPCOMING'],
    ['LIVE', 'LIVE'],
    ['ENDED', 'ENDED'],
    ['CANCELLED', 'CANCELLED'],
  ])('maps %s to %s', (status, expected) => {
    expect(resolveSessionState(status)).toBe(expected);
  });

  it('normalizes supported status casing and whitespace', () => {
    expect(resolveSessionState(' live ')).toBe('LIVE');
  });

  it.each([undefined, null, '', 'UNKNOWN', 'PAUSED'])('returns UNKNOWN for unsupported status %s', (status) => {
    expect(resolveSessionState(status)).toBe('UNKNOWN');
  });
});
