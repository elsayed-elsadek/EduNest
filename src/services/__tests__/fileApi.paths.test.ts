import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../config/env';
import {
  InvalidFileResourceIdError,
  buildPrivateFilePath,
  isValidFileResourceId,
  resolvePrivateFileUrl,
  type FileResourceId,
  type PrivateFileResource,
} from '../fileApi';

const UUID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';

describe('buildPrivateFilePath', () => {
  it('builds all four documented resource-ID endpoints', () => {
    expect(buildPrivateFilePath({ kind: 'task-submission', submissionId: 41 })).toBe(
      '/files/task-submissions/41',
    );
    expect(buildPrivateFilePath({ kind: 'project-submission', submissionId: 42 })).toBe(
      '/files/project-submissions/42',
    );
    expect(buildPrivateFilePath({ kind: 'task-attachment', taskId: 43 })).toBe(
      '/files/tasks/43/attachment',
    );
    expect(buildPrivateFilePath({ kind: 'project-attachment', projectId: 44 })).toBe(
      '/files/projects/44/attachment',
    );
  });

  it('selects the identifier that belongs to each resource kind', () => {
    // Extra fields prove the builder reads only the identifier declared by the
    // discriminated union, never a same-named field from another resource.
    const taskSubmission = {
      kind: 'task-submission',
      submissionId: 11,
      taskId: 99,
    } as unknown as PrivateFileResource;
    const projectSubmission = {
      kind: 'project-submission',
      submissionId: 22,
      projectId: 99,
    } as unknown as PrivateFileResource;
    const taskAttachment = {
      kind: 'task-attachment',
      taskId: 33,
      submissionId: 99,
    } as unknown as PrivateFileResource;
    const projectAttachment = {
      kind: 'project-attachment',
      projectId: 44,
      submissionId: 99,
    } as unknown as PrivateFileResource;

    expect(buildPrivateFilePath(taskSubmission)).toBe('/files/task-submissions/11');
    expect(buildPrivateFilePath(projectSubmission)).toBe('/files/project-submissions/22');
    expect(buildPrivateFilePath(taskAttachment)).toBe('/files/tasks/33/attachment');
    expect(buildPrivateFilePath(projectAttachment)).toBe('/files/projects/44/attachment');
  });

  it('percent-encodes identifiers so they stay a single path segment', () => {
    expect(
      buildPrivateFilePath({
        kind: 'task-submission',
        submissionId: 'sub mission/2026?x=1#frag',
      }),
    ).toBe('/files/task-submissions/sub%20mission%2F2026%3Fx%3D1%23frag');

    expect(
      buildPrivateFilePath({ kind: 'project-attachment', projectId: 'a&b=c' }),
    ).toBe('/files/projects/a%26b%3Dc/attachment');
  });

  it('trims surrounding whitespace before encoding', () => {
    expect(buildPrivateFilePath({ kind: 'task-submission', submissionId: '  42  ' })).toBe(
      '/files/task-submissions/42',
    );
  });

  it('accepts numeric IDs without casting', () => {
    expect(buildPrivateFilePath({ kind: 'project-submission', submissionId: 12345 })).toBe(
      '/files/project-submissions/12345',
    );
  });

  it('accepts UUID-like string IDs without casting', () => {
    expect(buildPrivateFilePath({ kind: 'project-submission', submissionId: UUID })).toBe(
      `/files/project-submissions/${UUID}`,
    );
  });

  it('omits the download query for previews', () => {
    const resource: PrivateFileResource = { kind: 'task-attachment', taskId: 7 };

    const preview = buildPrivateFilePath(resource);
    const explicitPreview = buildPrivateFilePath(resource, { mode: 'preview' });

    expect(preview).toBe('/files/tasks/7/attachment');
    expect(explicitPreview).toBe(preview);
    expect(preview).not.toContain('?');
    expect(preview).not.toContain('download');
  });

  it('adds exactly download=true for downloads', () => {
    const download = buildPrivateFilePath(
      { kind: 'task-attachment', taskId: 7 },
      { mode: 'download' },
    );

    expect(download).toBe('/files/tasks/7/attachment?download=true');
    expect(download.split('?')).toHaveLength(2);
    expect(download).not.toContain('download=false');
  });

  it('never generates the legacy /files?filePath= endpoint', () => {
    const resources: PrivateFileResource[] = [
      { kind: 'task-submission', submissionId: 1 },
      { kind: 'project-submission', submissionId: 2 },
      { kind: 'task-attachment', taskId: 3 },
      { kind: 'project-attachment', projectId: 4 },
    ];

    for (const resource of resources) {
      for (const mode of ['preview', 'download'] as const) {
        const path = buildPrivateFilePath(resource, { mode });

        expect(path.startsWith('/files/')).toBe(true);
        expect(path).not.toContain('filePath');
        expect(path).not.toMatch(/^\/files(\?|$)/);
      }
    }
  });
});

describe('identifier validation', () => {
  it.each([null, undefined, '', '   ', '\t\n', '.', '..', ' .. '] as const)(
    'rejects unusable identifier %j',
    (id) => {
      expect(() =>
        buildPrivateFilePath({
          kind: 'task-submission',
          submissionId: id as FileResourceId,
        }),
      ).toThrow(InvalidFileResourceIdError);
    },
  );

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1.5] as const)(
    'rejects non-integer numeric identifier %s',
    (id) => {
      expect(() =>
        buildPrivateFilePath({ kind: 'task-attachment', taskId: id }),
      ).toThrow(InvalidFileResourceIdError);
    },
  );

  it('reports the offending descriptor field', () => {
    const cases: Array<{ resource: PrivateFileResource; field: string }> = [
      { resource: { kind: 'task-submission', submissionId: '' }, field: 'submissionId' },
      { resource: { kind: 'project-submission', submissionId: '  ' }, field: 'submissionId' },
      { resource: { kind: 'task-attachment', taskId: '' }, field: 'taskId' },
      { resource: { kind: 'project-attachment', projectId: '' }, field: 'projectId' },
    ];

    for (const { resource, field } of cases) {
      let caught: unknown;
      try {
        buildPrivateFilePath(resource);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(InvalidFileResourceIdError);
      expect((caught as InvalidFileResourceIdError).field).toBe(field);
      expect((caught as InvalidFileResourceIdError).resourceKind).toBe(resource.kind);
    }
  });

  it('validates numeric and UUID-like identifiers', () => {
    expect(isValidFileResourceId(12345)).toBe(true);
    expect(isValidFileResourceId(UUID)).toBe(true);
    expect(isValidFileResourceId(' 42 ')).toBe(true);
  });

  it('rejects null, undefined, empty, whitespace-only, dot-segment and non-integer values', () => {
    const invalidValues: unknown[] = [
      null,
      undefined,
      '',
      '   ',
      '.',
      '..',
      Number.NaN,
      1.5,
      true,
      {},
    ];

    for (const value of invalidValues) {
      expect(isValidFileResourceId(value)).toBe(false);
    }
  });
});

describe('resolvePrivateFileUrl', () => {
  const resource: PrivateFileResource = {
    kind: 'project-submission',
    submissionId: 'abc',
  };

  it('keeps /files at the host root with a host-only base URL', () => {
    expect(resolvePrivateFileUrl(resource, { baseUrl: 'https://api.example.com' })).toBe(
      'https://api.example.com/files/project-submissions/abc',
    );
  });

  it('keeps /files at the host root when the base URL contains /api/v1', () => {
    expect(
      resolvePrivateFileUrl(resource, { baseUrl: 'https://api.example.com/api/v1' }),
    ).toBe('https://api.example.com/files/project-submissions/abc');

    expect(
      resolvePrivateFileUrl(resource, { baseUrl: 'https://api.example.com/api/v1/' }),
    ).toBe('https://api.example.com/files/project-submissions/abc');
  });

  it('preserves the download query when resolved', () => {
    expect(
      resolvePrivateFileUrl(resource, {
        baseUrl: 'https://api.example.com/api/v1',
        mode: 'download',
      }),
    ).toBe('https://api.example.com/files/project-submissions/abc?download=true');
  });

  it('uses the configured API_BASE_URL by default', () => {
    const expected = new URL('/files/project-submissions/abc', `${API_BASE_URL}/`).toString();

    expect(resolvePrivateFileUrl(resource)).toBe(expected);
  });
});
