/**
 * BC-10 Batch 2 — authenticated transport for private file resources.
 *
 * Every request goes through the shared Axios instance in `api.ts`, so the
 * existing request interceptor supplies `Authorization: Bearer <jwt>` and the
 * existing response interceptor keeps its single 401 refresh-and-replay
 * behaviour. This module never reads a token, builds an Authorization header,
 * or performs a `fetch` call.
 *
 * Batch 1 remains the single source of truth for descriptor validation and
 * root-relative URL construction. Errors are mapped by HTTP status because the
 * backend does not document a file-specific error schema.
 */

import api from './api';
import {
  resolvePrivateFileUrl,
  type PrivateFileMode,
  type PrivateFileResource,
} from './fileApi';

export interface PrivateFileRequestOptions {
  /** Defaults to `preview`. */
  mode?: PrivateFileMode;
}

/**
 * Structured failure for a private file request.
 *
 * `status` is the HTTP status when a response arrived, or `0` when no response
 * arrived (network failure / timeout). `message` is always a safe, fixed,
 * user-facing string; it never contains a backend body, HTML or a stack trace.
 *
 * `details` is the decoded JSON error object when the backend sent one. It is
 * diagnostic only — callers must not render it directly.
 */
export class PrivateFileRequestError extends Error {
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(status: number, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'PrivateFileRequestError';
    this.status = status;
    this.details = details;
  }
}

const SAFE_MESSAGES = {
  unauthorized: 'Your session has expired. Please log in again.',
  forbidden: "You don't have access to this file.",
  notFound: 'File not found.',
  conflict: 'This file request conflicts with the current state. Please try again.',
  network: 'Unable to load the file. Please check your connection and try again.',
  generic: 'Unable to load the file. Please try again.',
} as const;

/**
 * Errors produced by the shared refresh path when the original 401 cannot be
 * recovered. `api.ts` rejects with the refresh error, which has no `response`,
 * so these codes are the only signal that the failure was authentication.
 */
const AUTH_FAILURE_CODES = new Set([
  'SESSION_EXPIRED',
  'AUTH_STATE_CHANGED',
  'REFRESH_AMBIGUOUS',
  'REFRESH_RATE_LIMITED',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getHttpStatus(error: unknown): number | undefined {
  if (!isRecord(error) || !isRecord(error.response)) return undefined;

  const status = error.response.status;
  return typeof status === 'number' ? status : undefined;
}

function isAuthFailure(error: unknown): boolean {
  return (
    isRecord(error) &&
    typeof error.code === 'string' &&
    AUTH_FAILURE_CODES.has(error.code)
  );
}

/** Reads a JSON object from a Blob without ever throwing. */
async function decodeErrorDetails(
  data: unknown,
): Promise<Record<string, unknown> | undefined> {
  if (!(data instanceof Blob) || data.size === 0) return undefined;

  let text: string;
  try {
    text = await data.text();
  } catch {
    return undefined;
  }

  const trimmed = text.trim();
  if (!trimmed) return undefined;

  try {
    const parsed: unknown = JSON.parse(trimmed);
    // Only structured JSON objects are retained. A JSON string, number or
    // array is not useful as error metadata and must not become user-facing.
    return isRecord(parsed) ? parsed : undefined;
  } catch {
    // Invalid JSON (including raw HTML/proxy pages) is intentionally discarded.
    return undefined;
  }
}

function safeMessageFor(status: number): string {
  switch (status) {
    case 401:
      return SAFE_MESSAGES.unauthorized;
    case 403:
      return SAFE_MESSAGES.forbidden;
    case 404:
      return SAFE_MESSAGES.notFound;
    case 409:
      return SAFE_MESSAGES.conflict;
    case 0:
      return SAFE_MESSAGES.network;
    default:
      return SAFE_MESSAGES.generic;
  }
}

/**
 * Converts any Axios/refresh failure into a structured error.
 *
 * The HTTP status always wins when a response is available. If the shared
 * refresh flow rejected with an auth failure instead of the original 401, the
 * error is reported as 401. Error-body parsing cannot change either outcome.
 */
async function toPrivateFileRequestError(error: unknown): Promise<PrivateFileRequestError> {
  const responseStatus = getHttpStatus(error);
  const status = responseStatus ?? (isAuthFailure(error) ? 401 : 0);
  const data = isRecord(error) && isRecord(error.response) ? error.response.data : undefined;
  const details = await decodeErrorDetails(data);

  return new PrivateFileRequestError(status, safeMessageFor(status), details);
}

/**
 * Requests one private file through the shared authenticated Axios client.
 *
 * The URL is resolved from Batch 1's root-relative path, so it targets the
 * backend host root even when `API_BASE_URL` contains a path such as
 * `/api/v1`. The request uses `responseType: 'blob'` and returns the Blob.
 *
 * Batch 1 validation errors (`InvalidFileResourceIdError`) propagate unchanged
 * and no request is sent for an invalid descriptor.
 */
export async function getPrivateFileBlob(
  resource: PrivateFileResource,
  options: PrivateFileRequestOptions = {},
): Promise<Blob> {
  const url = resolvePrivateFileUrl(resource, { mode: options.mode });

  try {
    const response = await api.get<Blob>(url, { responseType: 'blob' });
    return response.data;
  } catch (error) {
    throw await toPrivateFileRequestError(error);
  }
}
