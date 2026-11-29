import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PaymentReturn from '../PaymentReturn';

vi.mock('../../../../services/student-roleService/checkoutReturn', () => ({
  getStoredCheckoutMentorshipId: () => ({ status: 'missing', value: null }),
}));

vi.mock('../../../../components/student-components/common/Navbar/Navbar', () => ({
  default: () => <div>Navbar</div>,
}));

vi.mock('../../../../components/student-components/common/Footer/Footer', () => ({
  default: () => <div>Footer</div>,
}));

describe('PaymentReturn (no stored mentorship id)', () => {
  it('renders no checkout reference found', () => {
    render(
      <MemoryRouter initialEntries={['/?payment=success']}>
        <PaymentReturn />
      </MemoryRouter>,
    );

    expect(screen.getByText(/No checkout reference found/i)).toBeInTheDocument();
  });
});
