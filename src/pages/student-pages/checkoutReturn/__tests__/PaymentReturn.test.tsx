import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import PaymentReturn from '../PaymentReturn';



vi.mock('../../../../services/student-roleService/checkoutReturn', () => ({
  getStoredCheckoutMentorshipId: () => ({ status: 'valid', id: '11111111-2222-3333-4444-555555555555' }),
}));

vi.mock('../../../../components/student-components/common/Navbar/Navbar', () => ({
  default: () => <div>Navbar</div>,
}));

vi.mock('../../../../components/student-components/common/Footer/Footer', () => ({
  default: () => <div>Footer</div>,
}));

describe('PaymentReturn', () => {
  it('renders success landing with session_id reference', () => {
    render(
      <MemoryRouter initialEntries={['/?payment=success&session_id=cs_test_123']}>
        <PaymentReturn />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Payment received/i)).toBeInTheDocument();
    expect(screen.getByText(/cs_test_123/)).toBeInTheDocument();
    expect(screen.getByText(/11111111-2222-3333-4444-555555555555/)).toBeInTheDocument();
  });

  it('renders success landing without session_id', () => {
    render(
      <MemoryRouter initialEntries={['/?payment=success']}>
        <PaymentReturn />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Payment received/i)).toBeInTheDocument();
    expect(screen.queryByText(/Payment reference:/i)).toBeNull();
  });

  it('renders cancelled landing', () => {
    render(
      <MemoryRouter initialEntries={['/?payment=cancelled&session_id=cs_test_456']}>
        <PaymentReturn />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Payment was not completed/i)).toBeInTheDocument();
    expect(screen.getByText(/cs_test_456/)).toBeInTheDocument();
  });

  it('returns null for unknown payment value', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/?payment=foo']}>
        <PaymentReturn />
      </MemoryRouter>,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
