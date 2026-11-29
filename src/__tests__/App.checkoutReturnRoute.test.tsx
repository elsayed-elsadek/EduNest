import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { CHECKOUT_RETURN_PATH } from '../services/student-roleService/checkoutReturn';

vi.mock('../pages/student-pages/checkoutReturn/CheckoutReturn', () => ({
  default: () => <div>checkout return page</div>,
}));

vi.mock('../pages/Login/Login', () => ({
  default: () => <div>login page</div>,
}));

import App from '../App';

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function makeToken(): string {
  return [
    toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' })),
    toBase64Url(JSON.stringify({ sub: 'checkout-return-test' })),
    'signature',
  ].join('.');
}

function renderApp() {
  return render(
    <MemoryRouter initialEntries={[CHECKOUT_RETURN_PATH]}>
      <App />
    </MemoryRouter>
  );
}

describe('checkout return route registration', () => {
  beforeEach(() => {
    useAuthStore.setState({
      isHydrated: true,
      isAuthenticated: true,
      userRole: 'ROLE_STUDENT',
      token: makeToken(),
      refreshToken: '',
    });
  });

  afterEach(() => cleanup());

  it('renders the return page for an authenticated student', async () => {
    renderApp();

    expect(await screen.findByText('checkout return page')).toBeInTheDocument();
    expect(screen.queryByText('login page')).not.toBeInTheDocument();
  });

  it('keeps the return page behind the existing protected route', async () => {
    useAuthStore.setState({ isAuthenticated: false, token: '', userRole: '' });

    renderApp();

    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(screen.queryByText('checkout return page')).not.toBeInTheDocument();
  });
});
