import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const updateMentorshipStatus = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}));

vi.mock('../../../../../services/mentorshipsContent/mentorship', () => ({
  updateMentorshipStatus: (...args: unknown[]) => updateMentorshipStatus(...args),
}));

import StatusChangeModal from '../StatusChangeModal';

describe('StatusChangeModal - update mentorship status', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses actual backend success message and syncs status only after success', async () => {
    const user = userEvent.setup();
    updateMentorshipStatus.mockResolvedValue({
      apiResponse: { status: 'Status updated successfully' },
    });
    const onStatusChange = vi.fn();
    const onClose = vi.fn();

    render(
      <StatusChangeModal
        isOpen
        onClose={onClose}
        currentStatus="DRAFT"
        mentorshipId="m-1"
        onStatusChange={onStatusChange}
      />,
    );

    // select a different status than current (DRAFT) before confirming
    await user.click(screen.getByRole('button', { name: /^ACTIVE/ }));
    await user.click(screen.getByRole('button', { name: /Confirm/i }));

    await waitFor(() => expect(updateMentorshipStatus).toHaveBeenCalledWith('m-1', 'ACTIVE'));
    expect(toastSuccess).toHaveBeenCalledWith('Status updated successfully');
    expect(onStatusChange).toHaveBeenCalledWith('ACTIVE');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('handles success response without message using a safe fallback (no crash)', async () => {
    const user = userEvent.setup();
    updateMentorshipStatus.mockResolvedValue({ apiResponse: {} });
    const onStatusChange = vi.fn();
    const onClose = vi.fn();

    render(
      <StatusChangeModal
        isOpen
        onClose={onClose}
        currentStatus="DRAFT"
        mentorshipId="m-1"
        onStatusChange={onStatusChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^ACTIVE/ }));
    await user.click(screen.getByRole('button', { name: /Confirm/i }));

    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    expect(String(toastSuccess.mock.calls[0][0])).toMatch(/status updated/i);
    expect(onStatusChange).toHaveBeenCalledWith('ACTIVE');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows actual backend error message and does not show false success', async () => {
    const user = userEvent.setup();
    updateMentorshipStatus.mockRejectedValue({
      response: {
        status: 400,
        data: {
          timestamp: '2026-12-07T19:00:00',
          status: 400,
          error: 'Bad Request',
          errorCode: 'ERR_BUSINESS_RULE',
          message: "you can't change status to draft after be published",
          path: '/api/v1/mentorship/update-status/m-1',
        },
      },
    });
    const onStatusChange = vi.fn();
    const onClose = vi.fn();

    render(
      <StatusChangeModal
        isOpen
        onClose={onClose}
        currentStatus="ACTIVE"
        mentorshipId="m-1"
        onStatusChange={onStatusChange}
      />,
    );

    // select DRAFT (a transition backend rejects for an already-published/started mentorship)
    await user.click(screen.getByRole('button', { name: /DRAFT/i }));
    await user.click(screen.getByRole('button', { name: /Confirm/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError).toHaveBeenCalledWith("you can't change status to draft after be published");
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(onStatusChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('uses safe fallback on network/server failure without false success', async () => {
    const user = userEvent.setup();
    updateMentorshipStatus.mockRejectedValue({ code: 'ERR_NETWORK', message: 'Network Error' });
    const onStatusChange = vi.fn();
    const onClose = vi.fn();

    render(
      <StatusChangeModal
        isOpen
        onClose={onClose}
        currentStatus="DRAFT"
        mentorshipId="m-1"
        onStatusChange={onStatusChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^ACTIVE/ }));
    await user.click(screen.getByRole('button', { name: /Confirm/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(String(toastError.mock.calls[0][0])).toMatch(/network|connection|try again/i);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(onStatusChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

