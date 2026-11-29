/**
 * BC-10 Batch 1 — private file resource descriptors and endpoint paths.
 *
 * The backend exposes four resource-ID endpoints for private files:
 *
 *   GET /files/task-submissions/{submissionId}
 *   GET /files/project-submissions/{submissionId}
 *   GET /files/tasks/{taskId}/attachment
 *   GET /files/projects/{projectId}/attachment
 *
 * This module is deliberately transport-free: it validates identifiers and
 * builds URLs only. Authentication (Bearer token vs raw JWT) and the actual
 * request belong to a later batch; nothing here performs network I/O.
 *
 * Identifier contract: the migration guide and Swagger disagree about whether
 * IDs are numeric or UUID strings. Until the backend confirms, the boundary
 * accepts both. Domain DTO types are intentionally NOT normalised here.
 */

import { API_BASE_URL } from '../config/env';

/**
 * Boundary type for a backend resource identifier.
 *
 * Existing repository DTOs use numbers while Swagger documents UUID strings,
 * so both are accepted. Callers must pass their DTO value as-is — no cast is
 * needed or expected.
 */
export type FileResourceId = string | number;

/** The four private file resources documented by the backend. */
export type PrivateFileResourceKind =
  | 'task-submission'
  | 'project-submission'
  | 'task-attachment'
  | 'project-attachment';

/**
 * Discriminated union of private file descriptors.
 *
 * Submission routes can only be built from `submissionId`; attachment routes
 * can only be built from `taskId` / `projectId`. Passing the wrong identifier
 * is a compile-time error, not a runtime surprise.
 */
export type PrivateFileResource =
  | { kind: 'task-submission'; submissionId: FileResourceId }
  | { kind: 'project-submission'; submissionId: FileResourceId }
  | { kind: 'task-attachment'; taskId: FileResourceId }
  | { kind: 'project-attachment'; projectId: FileResourceId };

/**
 * `preview` omits the download flag entirely; `download` appends exactly
 * `download=true`. There is intentionally no way to request `download=false`.
 */
export type PrivateFileMode = 'preview' | 'download';

/** Field that carries the identifier for a given resource kind. */
export type FileResourceIdField = 'submissionId' | 'taskId' | 'projectId';

export interface PrivateFilePathOptions {
  /** Defaults to `preview`. */
  mode?: PrivateFileMode;
}

export interface PrivateFileUrlOptions extends PrivateFilePathOptions {
  /**
   * Base URL used to resolve the root-relative path. Defaults to the
   * configured `API_BASE_URL`.
   *
   * The path always starts with `/files/…`, so a base URL containing a path
   * such as `/api/v1` still resolves against the backend host root.
   */
  baseUrl?: string;
}

/** Thrown when a descriptor carries an unusable identifier. */
export class InvalidFileResourceIdError extends Error {
  readonly resourceKind: PrivateFileResourceKind;
  readonly field: FileResourceIdField;

  constructor(resourceKind: PrivateFileResourceKind, field: FileResourceIdField) {
    super(
      `Invalid ${field} for private file resource "${resourceKind}". ` +
        'Expected a non-empty string or a safe integer.',
    );
    this.name = 'InvalidFileResourceIdError';
    this.resourceKind = resourceKind;
    this.field = field;
  }
}

/**
 * True for identifiers that can be safely represented as a path segment.
 *
 * - strings must contain at least one non-whitespace character;
 * - numbers must be safe integers (rejects NaN, Infinity and fractions);
 * - `.` and `..` are rejected because `encodeURIComponent` leaves them intact
 *   and URL parsers would collapse them as dot segments.
 */
export function isValidFileResourceId(value: unknown): value is FileResourceId {
  if (typeof value === 'number') return Number.isSafeInteger(value);
  if (typeof value !== 'string') return false;

  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed !== '.' && trimmed !== '..';
}

/** Validates and percent-encodes an identifier as one URL path segment. */
function encodeResourceId(
  id: unknown,
  resourceKind: PrivateFileResourceKind,
  field: FileResourceIdField,
): string {
  if (!isValidFileResourceId(id)) {
    throw new InvalidFileResourceIdError(resourceKind, field);
  }

  const raw = typeof id === 'number' ? String(id) : id.trim();

  try {
    return encodeURIComponent(raw);
  } catch {
    // `encodeURIComponent` throws on malformed surrogate pairs. Treat such
    // values exactly like every other unusable identifier.
    throw new InvalidFileResourceIdError(resourceKind, field);
  }
}

/** Exhaustiveness guard for the discriminated union. */
function assertNever(value: never): never {
  throw new Error(`Unsupported private file resource: ${JSON.stringify(value)}`);
}

/** Builds the root-relative path for a descriptor, without query handling. */
function buildResourcePath(resource: PrivateFileResource): string {
  switch (resource.kind) {
    case 'task-submission':
      return `/files/task-submissions/${encodeResourceId(
        resource.submissionId,
        resource.kind,
        'submissionId',
      )}`;
    case 'project-submission':
      return `/files/project-submissions/${encodeResourceId(
        resource.submissionId,
        resource.kind,
        'submissionId',
      )}`;
    case 'task-attachment':
      return `/files/tasks/${encodeResourceId(
        resource.taskId,
        resource.kind,
        'taskId',
      )}/attachment`;
    case 'project-attachment':
      return `/files/projects/${encodeResourceId(
        resource.projectId,
        resource.kind,
        'projectId',
      )}/attachment`;
    default:
      return assertNever(resource);
  }
}

/**
 * Builds a root-relative private file path.
 *
 * @example
 * buildPrivateFilePath({ kind: 'task-submission', submissionId: 12 })
 * // → '/files/task-submissions/12'
 *
 * buildPrivateFilePath(
 *   { kind: 'project-attachment', projectId: '3fa85f64-…' },
 *   { mode: 'download' },
 * )
 * // → '/files/projects/3fa85f64-…/attachment?download=true'
 */
export function buildPrivateFilePath(
  resource: PrivateFileResource,
  options: PrivateFilePathOptions = {},
): string {
  const path = buildResourcePath(resource);
  return options.mode === 'download' ? `${path}?download=true` : path;
}

/**
 * Resolves a private file path to an absolute backend URL.
 *
 * Resolution is root-relative on purpose: a configured base URL such as
 * `https://api.example.com/api/v1` still produces
 * `https://api.example.com/files/…`, never
 * `https://api.example.com/api/v1/files/…`.
 */
export function resolvePrivateFileUrl(
  resource: PrivateFileResource,
  options: PrivateFileUrlOptions = {},
): string {
  const { baseUrl = API_BASE_URL, mode } = options;
  const trimmedBase = baseUrl.trim();
  const base = trimmedBase.endsWith('/') ? trimmedBase : `${trimmedBase}/`;

  return new URL(buildPrivateFilePath(resource, { mode }), base).toString();
}
