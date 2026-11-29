import { describe, expect, it } from 'vitest';

import {
  getOptionalApiResponseKey,
  getRequiredApiResponseKey,
} from '../apiResponseKeys';

describe('apiResponseKeys', () => {
  describe('getRequiredApiResponseKey', () => {
    it('extracts an exact key with spaces', () => {
      const source = { 'Quiz Questions': [{ id: 1 }] };

      const value = getRequiredApiResponseKey<Array<{ id: number }>>(source, 'Quiz Questions');

      expect(value).toEqual([{ id: 1 }]);
    });

    it('extracts an exact key with hyphens', () => {
      const source = { 'Mentor-Profile-Information': { id: 'mentor-1' } };

      const value = getRequiredApiResponseKey<{ id: string }>(
        source,
        'Mentor-Profile-Information',
      );

      expect(value).toEqual({ id: 'mentor-1' });
    });

    it('extracts a full-sentence key', () => {
      const source = { 'Joined session successfully': { meetingUrl: 'https://meet.example' } };

      const value = getRequiredApiResponseKey<{ meetingUrl: string }>(
        source,
        'Joined session successfully',
      );

      expect(value).toEqual({ meetingUrl: 'https://meet.example' });
    });

    it('extracts a PascalCase key and preserves the extracted value/type shape', () => {
      const source = { Image_URL: 'https://cdn.example/image.png' };

      const value = getRequiredApiResponseKey<string>(source, 'Image_URL');

      expect(value).toBe('https://cdn.example/image.png');
      expect(typeof value).toBe('string');
    });

    it('throws a contextual error for a missing required key', () => {
      const source = { present: true };

      expect(() =>
        getRequiredApiResponseKey(source, 'Missing Key', 'live session apiResponse'),
      ).toThrowError('Missing required key "Missing Key" in live session apiResponse');
    });

    it('throws a contextual error for null input', () => {
      expect(() =>
        getRequiredApiResponseKey(null, 'Quiz Questions', 'quiz apiResponse'),
      ).toThrowError(
        'Expected quiz apiResponse to be an object when reading required key "Quiz Questions"',
      );
    });

    it('throws a contextual error for undefined input', () => {
      expect(() =>
        getRequiredApiResponseKey(undefined, 'Quiz Questions', 'quiz apiResponse'),
      ).toThrowError(
        'Expected quiz apiResponse to be an object when reading required key "Quiz Questions"',
      );
    });

    it('throws a contextual error for primitive input', () => {
      expect(() =>
        getRequiredApiResponseKey('not-an-object', 'Quiz Questions', 'quiz apiResponse'),
      ).toThrowError(
        'Expected quiz apiResponse to be an object when reading required key "Quiz Questions"',
      );
    });

    it('throws a contextual error for array input', () => {
      expect(() =>
        getRequiredApiResponseKey([{ 'Quiz Questions': [] }], 'Quiz Questions', 'quiz apiResponse'),
      ).toThrowError(
        'Expected quiz apiResponse to be an object when reading required key "Quiz Questions"',
      );
    });

    it('throws a contextual error for malformed apiResponse input', () => {
      expect(() =>
        getRequiredApiResponseKey(new Date(), 'Quiz Questions', 'quiz apiResponse'),
      ).toThrowError(
        'Expected quiz apiResponse to be an object when reading required key "Quiz Questions"',
      );

      expect(() =>
        getRequiredApiResponseKey({ other: 'value' }, 'Quiz Questions', 'quiz apiResponse'),
      ).toThrowError('Missing required key "Quiz Questions" in quiz apiResponse');
    });

    it('preserves nullish extracted values when the key exists', () => {
      const source = { 'Session ended successfully': null };

      const value = getRequiredApiResponseKey<null>(source, 'Session ended successfully');

      expect(value).toBeNull();
    });
  });

  describe('getOptionalApiResponseKey', () => {
    it('returns undefined for a missing optional key', () => {
      const source = { present: true };

      expect(getOptionalApiResponseKey(source, 'missing')).toBeUndefined();
    });

    it('returns undefined for null and undefined input', () => {
      expect(getOptionalApiResponseKey(null, 'any')).toBeUndefined();
      expect(getOptionalApiResponseKey(undefined, 'any')).toBeUndefined();
    });

    it('returns undefined for primitive and array input', () => {
      expect(getOptionalApiResponseKey(42, 'any')).toBeUndefined();
      expect(getOptionalApiResponseKey(['any'], '0')).toBeUndefined();
    });

    it('preserves extracted optional value', () => {
      const source = { 'Quiz Questions': ['q1'] };

      const value = getOptionalApiResponseKey<string[]>(source, 'Quiz Questions');

      expect(value).toEqual(['q1']);
    });
  });
});
