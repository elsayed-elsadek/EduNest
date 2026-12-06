import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InternalAxiosRequestConfig } from 'axios';

const getAuthToken = vi.fn(() => '');
const handleSessionExpired = vi.fn();

vi.mock('../../store/authStore', () => ({
  getAuthToken: () => getAuthToken(),
  getAuthGeneration: () => 0,
  handleSessionExpired: () => handleSessionExpired(),
  getStoredAuth: () => ({ token: '', refreshToken: '' }),
  notifyAuthPeers: () => undefined,
}));

vi.mock('../../config/env', () => ({
  API_BASE_URL: 'https://api.example.test',
  IS_DEVELOPMENT: false,
  IS_PRODUCTION: false,
  IS_TEST: true,
}));

import api from '../api';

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

const VALID_TOKEN = makeToken({ sub: '1' });

async function capturedConfig(request: () => Promise<unknown>): Promise<InternalAxiosRequestConfig> {
  let captured: InternalAxiosRequestConfig | undefined;
  api.defaults.adapter = ((config: InternalAxiosRequestConfig) => {
    captured = config;
    return Promise.resolve({
      data: {},
      status: 200,
      statusText: 'OK',
      config,
      headers: {},
    });
  }) as never;

  try {
    await request();
  } finally {
    api.defaults.adapter = undefined as never;
  }

  expect(captured).toBeDefined();
  return captured as InternalAxiosRequestConfig;
}

function headerValue(config: InternalAxiosRequestConfig, name: string): unknown {
  const headers = config.headers as unknown as {
    get?: (k: string) => unknown;
    [key: string]: unknown;
  };
  return headers.get?.(name) ?? headers[name] ?? headers[name.toLowerCase()];
}

describe('api request interceptor - FormData/JSON Content-Type handling', () => {
  beforeEach(() => {
    getAuthToken.mockReset();
    getAuthToken.mockReturnValue('');
    handleSessionExpired.mockClear();
  });

  it('removes JSON Content-Type for FormData so browser/axios can set multipart boundary', async () => {
    getAuthToken.mockReturnValue(VALID_TOKEN);
    const form = new FormData();
    form.append('image', new File(['avatar'], 'avatar.png', { type: 'image/png' }));

    const config = await capturedConfig(() => api.patch('mentor/profile/image', form));

    expect(config.data).toBeInstanceOf(FormData);
    const contentType = headerValue(config, 'Content-Type');
    // Must not keep the instance default JSON content type; boundary must be browser/axios-generated.
    expect(String(contentType ?? '').toLowerCase()).not.toBe('application/json');
    // In Node adapter axios may normalize differently; in browser this is unset/multipart with boundary.
    // The critical regression is: never force JSON for FormData.
    expect(String(contentType ?? '').toLowerCase()).not.toContain('application/json');
  });

  it('preserves Authorization for protected FormData requests', async () => {
    getAuthToken.mockReturnValue(VALID_TOKEN);
    const form = new FormData();
    form.append('image', new File(['avatar'], 'avatar.png', { type: 'image/png' }));

    const config = await capturedConfig(() => api.patch('mentor/profile/image', form));

    expect(headerValue(config, 'Authorization')).toBe(`Bearer ${VALID_TOKEN}`);
  });

  it('keeps JSON Content-Type behavior for JSON requests', async () => {
    getAuthToken.mockReturnValue(VALID_TOKEN);

    const config = await capturedConfig(() => api.patch('mentor/profile', { firstName: 'Mina' }));

    const contentType = String(headerValue(config, 'Content-Type') ?? '');
    expect(contentType.toLowerCase()).toContain('application/json');
  });
});
