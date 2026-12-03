/**
 * BC-10 Batch 2 — authenticated private file transport.
 *
 * These tests use the real shared Axios instance and its real interceptors.
 * Only the token source and refresh transport are mocked, matching the
 * existing api.session / api.auth401 test conventions.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InternalAxiosRequestConfig } from 'axios';

const { getAuthTokenMock, handleSessionExpiredMock, refreshAccessTokenMock, getAuthGenerationMock } =
  vi.hoisted(() => ({
    getAuthTokenMock: vi.fn(() => ''),
    handleSessionExpiredMock: vi.fn(),
    refreshAccessTokenMock: vi.fn(),
    getAuthGenerationMock: vi.fn(() => 0),
  }));

vi.mock('../../config/env', () => ({
  API_BASE_URL: 'https://api.example.com/api/v1',
  IS_DEVELOPMENT: false,
  IS_PRODUCTION: false,
  IS_STRIPE_ENABLED: false,
  CHATBOT_API_URL: '',
  appConfig: {},
  getAssetUrl: () => undefined,
}));

vi.mock('../../store/authStore', () => ({
  getAuthToken: () => getAuthTokenMock(),
  getAuthGeneration: () => getAuthGenerationMock(),
  handleSessionExpired: (...args: unknown[]) => handleSessionExpiredMock(...args),
}));

vi.mock('../authRefresh', () => ({
  refreshAccessToken: (...args: unknown[]) => refreshAccessTokenMock(...args),
}));

import api from '../api';
import { InvalidFileResourceIdError, type PrivateFileResource } from '../fileApi';
import { PrivateFileRequestError, getPrivateFileBlob } from '../privateFileTransport';

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function makeToken(payload: Record<string, unknown>): string {
  return [
    toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' })),
    toBase64Url(JSON.stringify(payload)),
    'signature',
  ].join('.');
}

const TOKEN = makeToken({ sub: '1' });
const ROTATED_TOKEN = makeToken({ sub: '2' });

interface AdapterReply {
  status: number;
  data?: unknown;
}

interface CapturedRequest {
  url?: string;
  auth?: string;
  responseType?: string;
  withCredentials?: boolean;
}

function jsonBlob(value: unknown): Blob {
  return new Blob([JSON.stringify(value)], { type: 'application/json' });
}

function axiosError(config: InternalAxiosRequestConfig, status: number, data: unknown): Error {
  const response = {
    data,
    status,
    statusText: 'Error',
    headers: {},
    config,
  };

  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    code: 'ERR_BAD_REQUEST',
    config,
    response,
  });
}

/** Swaps the shared instance's adapter and records each dispatched config. */
function stubAdapter(
  handler: (config: InternalAxiosRequestConfig, seenCalls: number) => AdapterReply,
): CapturedRequest[] {
  const calls: CapturedRequest[] = [];

  api.defaults.adapter = ((config: InternalAxiosRequestConfig) => {
    calls.push({
      url: config.url,
      auth:
        typeof config.headers?.Authorization === 'string'
          ? config.headers.Authorization
          : undefined,
      responseType: config.responseType,
      withCredentials: config.withCredentials,
    });

    const seenCalls = calls.filter((call) => call.url === config.url).length;
    const reply = handler(config, seenCalls);
    const response = {
      data: reply.data,
      status: reply.status,
      statusText: reply.status >= 400 ? 'Error' : 'OK',
      headers: {},
      config,
    };

    if (reply.status >= 200 && reply.status < 300) return Promise.resolve(response);
    return Promise.reject(axiosError(config, reply.status, reply.data));
  }) as never;

  return calls;
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  getAuthTokenMock.mockReset().mockReturnValue('');
  getAuthGenerationMock.mockReset().mockReturnValue(0);
  handleSessionExpiredMock.mockClear();
  refreshAccessTokenMock.mockReset();
  api.defaults.adapter = undefined as never;
});

afterEach(() => {
  api.defaults.adapter = undefined as never;
  vi.restoreAllMocks();
});

const RESOURCE_CASES: Array<{ resource: PrivateFileResource; path: string }> = [
  { resource: { kind: 'task-submission', submissionId: 41 }, path: '/files/task-submissions/41' },
  {
    resource: { kind: 'project-submission', submissionId: 42 },
    path: '/files/project-submissions/42',
  },
  { resource: { kind: 'task-attachment', taskId: 43 }, path: '/files/tasks/43/attachment' },
  {
    resource: { kind: 'project-attachment', projectId: 44 },
    path: '/files/projects/44/attachment',
  },
];

describe('getPrivateFileBlob — successful transport', () => {
  it.each(RESOURCE_CASES)(
    'requests $path through the shared Axios client',
    async ({ resource, path }) => {
      getAuthTokenMock.mockReturnValue(TOKEN);
      const blob = new Blob(['file-bytes'], { type: 'application/pdf' });
      const calls = stubAdapter(() => ({ status: 200, data: blob }));

      const result = await getPrivateFileBlob(resource);

      expect(result).toBe(blob);
      expect(calls).toHaveLength(1);
      expect(calls[0]).toMatchObject({
        url: `https://api.example.com${path}`,
        responseType: 'blob',
        auth: `Bearer ${TOKEN}`,
      });
      expect(calls[0].withCredentials).toBeFalsy();
      expect(calls[0].url).not.toContain('/api/v1');
    },
  );

  it('returns the response Blob and its bytes', async () => {
    getAuthTokenMock.mockReturnValue(TOKEN);
    const blob = new Blob(['pdf-bytes'], { type: 'application/pdf' });
    stubAdapter(() => ({ status: 200, data: blob }));

    const result = await getPrivateFileBlob({
      kind: 'project-submission',
      submissionId: 'abc',
    });

    expect(result).toBeInstanceOf(Blob);
    expect(result.type).toBe('application/pdf');
    await expect(result.text()).resolves.toBe('pdf-bytes');
  });

  it('dispatches through the shared Axios instance with responseType blob', async () => {
    getAuthTokenMock.mockReturnValue(TOKEN);
    const getSpy = vi.spyOn(api, 'get');
    stubAdapter(() => ({ status: 200, data: new Blob(['x']) }));

    await getPrivateFileBlob({ kind: 'task-attachment', taskId: 7 });

    expect(getSpy).toHaveBeenCalledWith(
      'https://api.example.com/files/tasks/7/attachment',
      { responseType: 'blob' },
    );
  });

  it('omits download for preview and appends download=true for download', async () => {
    getAuthTokenMock.mockReturnValue(TOKEN);
    const calls = stubAdapter(() => ({ status: 200, data: new Blob(['x']) }));

    await getPrivateFileBlob({ kind: 'task-attachment', taskId: 7 });
    await getPrivateFileBlob({ kind: 'task-attachment', taskId: 7 }, { mode: 'download' });

    expect(calls[0].url).toBe('https://api.example.com/files/tasks/7/attachment');
    expect(calls[0].url).not.toContain('?');
    expect(calls[1].url).toBe(
      'https://api.example.com/files/tasks/7/attachment?download=true',
    );
    expect(calls[1].url).not.toContain('download=false');
  });
});

describe('getPrivateFileBlob — shared authentication', () => {
  it('reuses the shared Bearer interceptor without adding a raw token', async () => {
    getAuthTokenMock.mockReturnValue(TOKEN);
    const calls = stubAdapter(() => ({ status: 200, data: new Blob(['x']) }));

    await getPrivateFileBlob({ kind: 'task-submission', submissionId: 1 });

    expect(getAuthTokenMock).toHaveBeenCalled();
    expect(calls[0].auth).toBe(`Bearer ${TOKEN}`);
    expect(calls[0].auth).not.toBe(TOKEN);
    expect(calls[0].auth?.split('Bearer ').length).toBe(2);
  });

  it('does not enable credentialed browser cookies on the shared transport', async () => {
    getAuthTokenMock.mockReturnValue(TOKEN);
    const calls = stubAdapter(() => ({ status: 200, data: new Blob(['x']) }));

    await getPrivateFileBlob({ kind: 'task-submission', submissionId: 1 });

    expect(api.defaults.withCredentials).toBeFalsy();
    expect(calls[0].withCredentials).toBeFalsy();
  });

  it('sends no Authorization header when the interceptor has no token', async () => {
    getAuthTokenMock.mockReturnValue('');
    const calls = stubAdapter(() => ({ status: 200, data: new Blob(['x']) }));

    await getPrivateFileBlob({ kind: 'task-submission', submissionId: 1 });

    expect(calls[0].auth).toBeUndefined();
  });
});

describe('getPrivateFileBlob — existing 401 refresh flow', () => {
  it('refreshes once and replays the file request with the rotated token', async () => {
    getAuthTokenMock.mockReturnValueOnce(TOKEN).mockReturnValue(ROTATED_TOKEN);
    refreshAccessTokenMock.mockResolvedValue(ROTATED_TOKEN);
    const blob = new Blob(['recovered']);
    const calls = stubAdapter((_config, seenCalls) =>
      seenCalls > 1
        ? { status: 200, data: blob }
        : { status: 401, data: jsonBlob({ errorCode: 'ERR_INVALID_TOKEN' }) },
    );

    const result = await getPrivateFileBlob({ kind: 'task-submission', submissionId: 41 });

    expect(result).toBe(blob);
    expect(refreshAccessTokenMock).toHaveBeenCalledTimes(1);
    expect(refreshAccessTokenMock).toHaveBeenCalledWith(TOKEN);
    expect(calls).toHaveLength(2);
    expect(calls[1].auth).toBe(`Bearer ${ROTATED_TOKEN}`);
    expect(handleSessionExpiredMock).not.toHaveBeenCalled();
  });

  it('maps a failed refresh to a typed 401 error', async () => {
    getAuthTokenMock.mockReturnValue(TOKEN);
    refreshAccessTokenMock.mockRejectedValue(
      Object.assign(new Error('Refresh token rejected'), { code: 'SESSION_EXPIRED' }),
    );
    const calls = stubAdapter(() => ({
      status: 401,
      data: jsonBlob({ errorCode: 'ERR_INVALID_TOKEN' }),
    }));

    const error = await getPrivateFileBlob({
      kind: 'task-submission',
      submissionId: 41,
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PrivateFileRequestError);
    expect(error).toMatchObject({
      status: 401,
      message: 'Your session has expired. Please log in again.',
    });
    expect(refreshAccessTokenMock).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    expect(handleSessionExpiredMock).not.toHaveBeenCalled();
  });

  it('maps a 401 that persists after replay and ends the session once', async () => {
    getAuthTokenMock.mockReturnValueOnce(TOKEN).mockReturnValue(ROTATED_TOKEN);
    refreshAccessTokenMock.mockResolvedValue(ROTATED_TOKEN);
    const calls = stubAdapter(() => ({ status: 401, data: jsonBlob({}) }));

    const error = await getPrivateFileBlob({
      kind: 'task-submission',
      submissionId: 41,
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PrivateFileRequestError);
    expect((error as PrivateFileRequestError).status).toBe(401);
    expect(refreshAccessTokenMock).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(2);
    expect(handleSessionExpiredMock).toHaveBeenCalledTimes(1);
  });
});

const HTTP_ERROR_CASES = [
  { status: 403, message: "You don't have access to this file." },
  { status: 404, message: 'File not found.' },
  { status: 409, message: 'This file request conflicts with the current state. Please try again.' },
  { status: 400, message: 'Unable to load the file. Please try again.' },
  { status: 500, message: 'Unable to load the file. Please try again.' },
  { status: 502, message: 'Unable to load the file. Please try again.' },
] as const;

describe('getPrivateFileBlob — safe status-based errors', () => {
  it.each(HTTP_ERROR_CASES)(
    'maps HTTP $status to a safe typed error',
    async ({ status, message }) => {
      getAuthTokenMock.mockReturnValue(TOKEN);
      const body = {
        errorCode: 'ERR_UNKNOWN_BACKEND_CODE',
        message: '<html>raw backend detail</html>',
      };
      stubAdapter(() => ({ status, data: jsonBlob(body) }));

      const error = await getPrivateFileBlob({
        kind: 'project-attachment',
        projectId: 9,
      }).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(PrivateFileRequestError);
      expect(error).toMatchObject({ status, message, details: body });
      expect((error as PrivateFileRequestError).message).not.toContain('<html>');
    },
  );

  it('handles an empty Blob without breaking status mapping', async () => {
    getAuthTokenMock.mockReturnValue(TOKEN);
    stubAdapter(() => ({ status: 404, data: new Blob([]) }));

    const error = await getPrivateFileBlob({ kind: 'task-attachment', taskId: 1 }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(PrivateFileRequestError);
    expect(error).toMatchObject({ status: 404, message: 'File not found.' });
    expect((error as PrivateFileRequestError).details).toBeUndefined();
  });

  it('discards invalid JSON and never exposes raw HTML', async () => {
    getAuthTokenMock.mockReturnValue(TOKEN);
    const html = '<html><body>stack trace at secret.ts</body></html>';
    stubAdapter(() => ({ status: 500, data: new Blob([html]) }));

    const error = await getPrivateFileBlob({ kind: 'task-attachment', taskId: 1 }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(PrivateFileRequestError);
    expect(error).toMatchObject({
      status: 500,
      message: 'Unable to load the file. Please try again.',
    });
    expect((error as PrivateFileRequestError).details).toBeUndefined();
    expect((error as PrivateFileRequestError).message).not.toContain('stack trace');
  });

  it('handles a whitespace-only Blob', async () => {
    getAuthTokenMock.mockReturnValue(TOKEN);
    stubAdapter(() => ({ status: 409, data: new Blob(['  \n\t']) }));

    const error = await getPrivateFileBlob({ kind: 'task-attachment', taskId: 1 }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(PrivateFileRequestError);
    expect(error).toMatchObject({
      status: 409,
      message: 'This file request conflicts with the current state. Please try again.',
    });
    expect((error as PrivateFileRequestError).details).toBeUndefined();
  });

  it('maps a network failure without a response to status 0', async () => {
    getAuthTokenMock.mockReturnValue(TOKEN);
    api.defaults.adapter = ((config: InternalAxiosRequestConfig) =>
      Promise.reject(
        Object.assign(new Error('Network Error'), {
          code: 'ERR_NETWORK',
          config,
        }),
      )) as never;

    const error = await getPrivateFileBlob({ kind: 'task-attachment', taskId: 1 }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(PrivateFileRequestError);
    expect(error).toMatchObject({
      status: 0,
      message: 'Unable to load the file. Please check your connection and try again.',
    });
  });

  it('propagates Batch 1 validation errors without sending a request', async () => {
    const calls = stubAdapter(() => ({ status: 200, data: new Blob(['x']) }));

    await expect(
      getPrivateFileBlob({ kind: 'task-submission', submissionId: '' }),
    ).rejects.toBeInstanceOf(InvalidFileResourceIdError);

    expect(calls).toHaveLength(0);
  });
});
