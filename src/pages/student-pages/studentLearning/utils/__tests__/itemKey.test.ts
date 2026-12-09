import { describe, expect, it } from 'vitest';
import {
  ITEM_KEY_SEPARATOR,
  buildItemKey,
  parseItemKey,
} from '../itemKey';

const WEEK_ID = '550e8400-e29b-41d4-a716-446655440000';
const ITEM_ID = '660e8400-e29b-41d4-a716-446655440001';
const CONTENT_TYPES = ['LECTURE', 'QUIZ', 'SESSION', 'TASK', 'PROJECT'] as const;

describe('itemKey', () => {
  it('uses a delimiter that cannot appear in a UUID', () => {
    expect(ITEM_KEY_SEPARATOR).toBe('::');
  });

  it('builds and parses a key containing UUID week and item IDs', () => {
    const key = buildItemKey(WEEK_ID, 'LECTURE', ITEM_ID);

    expect(key).toBe(`${WEEK_ID}::LECTURE::${ITEM_ID}`);
    expect(parseItemKey(key)).toEqual({
      weekId: WEEK_ID,
      type: 'LECTURE',
      id: ITEM_ID,
    });
  });

  it('preserves every UUID hyphen exactly', () => {
    const parsed = parseItemKey(buildItemKey(WEEK_ID, 'QUIZ', ITEM_ID));

    expect(parsed?.weekId).toBe(WEEK_ID);
    expect(parsed?.id).toBe(ITEM_ID);
    expect(parsed?.weekId.split('-')).toHaveLength(5);
    expect(parsed?.id.split('-')).toHaveLength(5);
  });

  it.each(CONTENT_TYPES)('round-trips content type %s', (type) => {
    const parsed = parseItemKey(buildItemKey(WEEK_ID, type, ITEM_ID));

    expect(parsed).toEqual({ weekId: WEEK_ID, type, id: ITEM_ID });
  });

  it('keeps numeric and legacy string IDs intact for compatibility', () => {
    expect(parseItemKey(buildItemKey('123', 'TASK', '456'))).toEqual({
      weekId: '123',
      type: 'TASK',
      id: '456',
    });

    expect(parseItemKey(buildItemKey('week-1', 'PROJECT', 'project-42'))).toEqual({
      weekId: 'week-1',
      type: 'PROJECT',
      id: 'project-42',
    });
  });

  it('returns null when the week ID is missing', () => {
    expect(parseItemKey(`::LECTURE::${ITEM_ID}`)).toBeNull();
  });

  it('returns null when the type is missing', () => {
    expect(parseItemKey(`${WEEK_ID}::::${ITEM_ID}`)).toBeNull();
  });

  it('returns null when the item ID is missing', () => {
    expect(parseItemKey(`${WEEK_ID}::LECTURE::`)).toBeNull();
  });

  it('returns null for keys with fewer than three segments', () => {
    expect(parseItemKey(`${WEEK_ID}::LECTURE`)).toBeNull();
    expect(parseItemKey(WEEK_ID)).toBeNull();
  });

  it('returns null for keys with extra segments', () => {
    expect(
      parseItemKey(`${WEEK_ID}::LECTURE::${ITEM_ID}::extra`),
    ).toBeNull();
  });

  it('returns null for an empty key', () => {
    expect(parseItemKey('')).toBeNull();
  });
});
