import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PaymentReturn from '../PaymentReturn';

vi.mock('../../../../services/student-roleService/checkoutReturn', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    getStoredCheckoutMentorshipId: () => ({ status: 'valid', id: '11111111-2222-3333-4444-555555555555' }),
  };
});

vi.mock('../../../../components/student-components/common/Navbar/Navbar', () => ({
  default: () => <div>Navbar</div>,
}));

vi.mock('../../../../components/student-components/common/Footer/Footer', () => ({
  default: () => <div>Footer</div>,
}));

vi.mock('../../../../services/student-roleService/mentorshipOverview.api', () => ({
  fetchMentorshipEnrollmentStatus: vi.fn().mockResolvedValue({ isEnrolled: false }),
  mentorshipOverviewKeys: { enrollmentStatus: (id: string) => ['enrollment', id], detail: (id: string) => ['detail', id] },
}));

vi.mock('../../../../services/student-roleService/mentorshipDetails.api', () => ({
  mentorshipDetailsKeys: { detail: (id: string) => ['mdetail', id] },
}));

vi.mock('../../../store/authStore', () => ({
  useAuthStore: (selector: (s: { userEmail: string }) => unknown) => selector({ userEmail: 'test@example.com' }),
}));

const queryClient = new QueryClient();

describe('PaymentReturn', () => {
  it('renders success landing with session_id reference', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/?payment=success&session_id=cs_test_123']}>
          <PaymentReturn />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Payment received/i)).toBeInTheDocument();
    expect(screen.getByText(/cs_test_123/)).toBeInTheDocument();
  });

  it('renders success landing without session_id', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/?payment=success']}>
          <PaymentReturn />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Payment received/i)).toBeInTheDocument();
  });

  it('renders cancelled landing', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/?payment=cancelled&session_id=cs_test_456']}>
          <PaymentReturn />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Payment was not completed/i)).toBeInTheDocument();
    expect(screen.getByText(/cs_test_456/)).toBeInTheDocument();
  });

  it('returns null for unknown payment value', () => {
    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/?payment=foo']}>
          <PaymentReturn />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
