import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const createLiveSession = vi.fn();
const getLiveSessionById = vi.fn();
const updateLiveSession = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}));

vi.mock('../../../../services/mentorshipsContent', () => ({
  createLiveSession: (...args: unknown[]) => createLiveSession(...args),
  getLiveSessionById: (...args: unknown[]) => getLiveSessionById(...args),
  updateLiveSession: (...args: unknown[]) => updateLiveSession(...args),
}));

vi.mock('../../../../services/errors', () => ({
  parseApiError: (err: unknown) => {
    const e = err as { message?: string; response?: { data?: { message?: string } } };
    return { message: e?.response?.data?.message || e?.message || 'Request failed' };
  },
}));

vi.mock('../../../../utils/logger', () => ({ default: { error: vi.fn(), log: vi.fn() } }));

import ScheduleSessionModal from '../components/ScheduleSessionModal';

describe('ScheduleSessionModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads existing session details for edit and populates fields', async () => {
    getLiveSessionById.mockResolvedValue({
      sessionId: 'sess-uuid-1',
      sessionTitle: 'Existing Session',
      sessionStartDate: '2026-12-10T14:30:00',
    });
    const onSuccess = vi.fn();
    const onClose = vi.fn();
    render(
      <ScheduleSessionModal
        weekId="week-1"
        editingItem={{ id: 'sess-uuid-1', title: 'Fallback', type: 'session' }}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent(/loading session details/i);
    await waitFor(() => expect(getLiveSessionById).toHaveBeenCalledWith('sess-uuid-1'));
    await waitFor(() => expect(screen.getByDisplayValue('Existing Session')).toBeInTheDocument());
    expect(screen.getByDisplayValue('2026-12-10')).toBeInTheDocument();
    expect(screen.getByDisplayValue('14')).toBeInTheDocument();
    expect(screen.getByDisplayValue('30')).toBeInTheDocument();
  });

  it('prevents premature submit while details are loading', async () => {
    let resolve!: (v: unknown) => void;
    getLiveSessionById.mockReturnValue(new Promise((r) => { resolve = r; }));
    render(
      <ScheduleSessionModal
        weekId="week-1"
        editingItem={{ id: 'sess-uuid-1', title: 'Fallback', type: 'session' }}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );
    const submit = screen.getByRole('button', { name: /update session/i });
    expect(submit).toBeDisabled();
    // resolve to clean up
    resolve({ sessionId: 'sess-uuid-1', sessionTitle: 'Existing Session', sessionStartDate: '2026-12-10T14:30:00' });
    await waitFor(() => expect(submit).not.toBeDisabled());
  });

  it('shows safe error when detail fetch fails', async () => {
    getLiveSessionById.mockRejectedValue({ response: { data: { message: 'Not found' } } });
    render(
      <ScheduleSessionModal
        weekId="week-1"
        editingItem={{ id: 'sess-uuid-1', title: 'Fallback', type: 'session' }}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Not found'));
    expect(screen.getByRole('button', { name: /update session/i })).toBeDisabled();
  });

  it('sends update payload with LocalDateTime format', async () => {
    const user = userEvent.setup();
    getLiveSessionById.mockResolvedValue({ sessionId: 'sess-uuid-1', sessionTitle: 'Existing Session', sessionStartDate: '2026-12-10T14:30:00' });
    updateLiveSession.mockResolvedValue({});
    const onSuccess = vi.fn();
    render(
      <ScheduleSessionModal
        weekId="week-1"
        editingItem={{ id: 'sess-uuid-1', title: 'Fallback', type: 'session' }}
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />
    );
    await waitFor(() => expect(screen.getByDisplayValue('Existing Session')).toBeInTheDocument());
    const title = screen.getByDisplayValue('Existing Session');
    await user.clear(title);
    await user.type(title, 'Updated Session');
    await user.click(screen.getByRole('button', { name: /update session/i }));

    await waitFor(() => expect(updateLiveSession).toHaveBeenCalled());
    expect(updateLiveSession).toHaveBeenCalledWith('sess-uuid-1', {
      title: 'Updated Session',
      date: '2026-12-10',
      time: { hour: 14, minute: 30, second: 0 },
    });
    expect(onSuccess).toHaveBeenCalledWith('Updated Session', 'sess-uuid-1');
  });

  it('create flow passes returned session id to onSuccess', async () => {
    const user = userEvent.setup();
    createLiveSession.mockResolvedValue({ sessionId: 'new-sess-1', sessionTitle: 'New Session', sessionStartDate: '2026-12-12T09:00:00' });
    const onSuccess = vi.fn();
    render(
      <ScheduleSessionModal
        weekId="week-1"
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    await user.type(screen.getByPlaceholderText('Enter session title...'), 'New Session');
    const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
    await user.type(dateInput, '2026-12-12');
    // hour/minute default 12:0
    await user.click(screen.getByRole('button', { name: /schedule/i }));

    await waitFor(() => expect(createLiveSession).toHaveBeenCalled());
    expect(createLiveSession).toHaveBeenCalledWith({
      title: 'New Session',
      date: '2026-12-12',
      weekId: 'week-1',
      time: { hour: 12, minute: 0, second: 0, nano: 0 },
    });
    expect(onSuccess).toHaveBeenCalledWith('New Session', 'new-sess-1');
    expect(getLiveSessionById).not.toHaveBeenCalled();
  });

  it('does not show stale details when switching sessions', async () => {
    getLiveSessionById.mockImplementation((id: string) => {
      if (id === 's1') return Promise.resolve({ sessionId: 's1', sessionTitle: 'Session 1', sessionStartDate: '2026-01-01T01:00:00' });
      return Promise.resolve({ sessionId: 's2', sessionTitle: 'Session 2', sessionStartDate: '2026-02-02T02:00:00' });
    });

    const { rerender } = render(
      <ScheduleSessionModal weekId="week-1" editingItem={{ id: 's1', title: 'x', type: 'session' }} onClose={vi.fn()} onSuccess={vi.fn()} />
    );
    await waitFor(() => expect(screen.getByDisplayValue('Session 1')).toBeInTheDocument());
    expect(screen.getByDisplayValue('2026-01-01')).toBeInTheDocument();

    rerender(
      <ScheduleSessionModal weekId="week-1" editingItem={{ id: 's2', title: 'y', type: 'session' }} onClose={vi.fn()} onSuccess={vi.fn()} />
    );
    await waitFor(() => expect(screen.getByDisplayValue('Session 2')).toBeInTheDocument());
    expect(screen.getByDisplayValue('2026-02-02')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Session 1')).not.toBeInTheDocument();
  });
});

