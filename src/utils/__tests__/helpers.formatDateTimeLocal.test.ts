import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDateTimeLocal } from '../helpers';

describe('formatDateTimeLocal', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Local time: 2026-05-13 10:30:45
    vi.setSystemTime(new Date(2026, 4, 13, 10, 30, 45));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('formats date-only value for a future date as stable midnight (no UTC shift)', () => {
    expect(formatDateTimeLocal('2026-05-14')).toBe('2026-05-14 00:00:00');
  });

  it('formats date-only value for today using current local time (FutureOrPresent-safe)', () => {
    expect(formatDateTimeLocal('2026-05-13')).toBe('2026-05-13 10:30:45');
  });

  it('formats datetime-local value without Date parsing/shift', () => {
    expect(formatDateTimeLocal('2026-05-13T09:15')).toBe('2026-05-13 09:15:00');
    expect(formatDateTimeLocal('2026-05-13T09:15:30')).toBe('2026-05-13 09:15:30');
  });

  it('formats Date objects using local components', () => {
    expect(formatDateTimeLocal(new Date(2026, 4, 13, 1, 2, 3))).toBe('2026-05-13 01:02:03');
  });
});
