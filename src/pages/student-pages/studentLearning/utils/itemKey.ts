/**
 * Shared, UUID-safe key helpers for student-learning content selection.
 *
 * Week IDs and content IDs are UUIDs, which contain hyphens. Using `-` as the
 * composite-key delimiter therefore corrupts the parsed fields. `::` cannot
 * appear in a UUID, so it is safe here.
 */
export const ITEM_KEY_SEPARATOR = '::';

export interface ParsedItemKey {
  weekId: string;
  type: string;
  id: string;
}

export const buildItemKey = (weekId: string, type: string, id: string): string =>
  `${weekId}${ITEM_KEY_SEPARATOR}${type}${ITEM_KEY_SEPARATOR}${id}`;

export const parseItemKey = (itemKey: string): ParsedItemKey | null => {
  if (typeof itemKey !== 'string' || itemKey.length === 0) return null;

  const segments = itemKey.split(ITEM_KEY_SEPARATOR);
  if (segments.length !== 3) return null;

  const [weekId, type, id] = segments;
  if (!weekId || !type || !id) return null;

  return { weekId, type, id };
};
