import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import Home from '../Home';

vi.mock('../student-pages/checkoutReturn/PaymentReturn', () => ({
  default: () => <div>Payment Return</div>,
}));

const queryClient = new QueryClient();

describe('Home payment-return detection', () => {
  it('renders normal home when no payment query param', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <Home />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.queryByText(/Payment received/i)).toBeNull();
    expect(screen.queryByText(/Payment not completed/i)).toBeNull();
  }, 15000);

  it('renders payment return for payment=success', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/?payment=success']}>
          <Home />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Payment Return')).toBeInTheDocument();
  });

  it('renders payment return for payment=cancelled', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/?payment=cancelled']}>
          <Home />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Payment Return')).toBeInTheDocument();
  });

  it('renders normal home for unknown payment value', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/?payment=foo']}>
          <Home />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.queryByText(/Payment received/i)).toBeNull();
    expect(screen.queryByText(/Payment not completed/i)).toBeNull();
  }, 15000);
});
