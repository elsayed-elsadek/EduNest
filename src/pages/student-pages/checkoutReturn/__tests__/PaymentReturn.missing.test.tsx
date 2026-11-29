import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PaymentReturn from '../PaymentReturn';

vi.mock('../../../services/student-roleService/checkoutReturn', () => ({
  getStoredCheckoutMentorshipId: () => ({ status: 'missing', value: null }),
}));

vi.mock('../../../../components/student-components/common/Navbar/Navbar', () => ({
  default: () => <div>Navbar</div>,
}));

vi.mock('../../../../components/student-components/common/Footer/Footer', () => ({
  default: () => <div>Footer</div>,
}));

vi.mock('../../../services/student-roleService/mentorshipOverview.api', () => ({
  fetchMentorshipEnrollmentStatus: vi.fn(),
  mentorshipOverviewKeys: { enrollmentStatus: (id: string) => ['enrollment', id], detail: (id: string) => ['detail', id] },
}));

vi.mock('../../../services/student-roleService/mentorshipDetails.api', () => ({
  mentorshipDetailsKeys: { detail: (id: string) => ['mdetail', id] },
}));

vi.mock('../../../store/authStore', () => ({
  useAuthStore: (selector: (s: { userEmail: string }) => unknown) => selector({ userEmail: 'test@example.com' }),
}));

const queryClient = new QueryClient();

describe('PaymentReturn (no stored mentorship id)', () => {
  it('renders no checkout reference found', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/?payment=success']}>
          <PaymentReturn />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText(/No checkout reference found/i)).toBeInTheDocument();
  });
});
