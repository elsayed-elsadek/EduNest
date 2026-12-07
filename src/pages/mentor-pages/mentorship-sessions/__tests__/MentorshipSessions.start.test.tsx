import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const getAllLiveSessionsForMentorship = vi.fn();
const startLiveSession = vi.fn();
const endLiveSession = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock('react-router-dom', () => ({
  useParams: () => ({ id: 'm1' }),
  Link: ({ children }: { children: React.ReactNode }) => <a href="/test">{children}</a>,
}));
vi.mock('../../../../store/authStore', () => ({
  useAuthStore: (sel: (s: { token: string }) => unknown) => sel({ token: 't' }),
}));
vi.mock('../../../../services/mentorshipsContent/liveSession', () => ({
  getAllLiveSessionsForMentorship: (...a: unknown[]) => getAllLiveSessionsForMentorship(...a),
  startLiveSession: (...a: unknown[]) => startLiveSession(...a),
  endLiveSession: (...a: unknown[]) => endLiveSession(...a),
}));
vi.mock('react-hot-toast', () => ({
  default: { error: (...a: unknown[]) => toastError(...a), success: (...a: unknown[]) => toastSuccess(...a) },
}));
vi.mock('../../../../components/layout/Dash-layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('../../../../loadingApp/GlobalLoadingOverlay', () => ({ default: () => <div>loading</div> }));
vi.mock('../components/LiveSessionPrejoin', () => ({ default: () => <div>prejoin</div> }));
vi.mock('../components/JitsiMeetingFrame', () => ({ default: () => <div>meeting</div> }));
vi.mock('../../../../components/mentor-components/mentor-dash-com/Pagination/Pagination', () => ({ default: () => null }));
vi.mock('../../../../utils/logger', () => ({ default: { error: vi.fn(), log: vi.fn() } }));

import MentorshipSessions from '../MentorshipSessions';

const sessionsPage = {
  content: [
    {
      id: 'sess-1',
      title: 'Session One',
      mentorshipTitle: 'M',
      weekTitle: 'W1',
      sessionStartDate: '2026-12-08T12:00:00',
    },
  ],
  currentPage: 0,
  page: 0,
  size: 5,
  totalElements: 1,
  totalPages: 1,
};

describe('MentorshipSessions start session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAllLiveSessionsForMentorship.mockResolvedValue(sessionsPage);
  });

  it('shows actual backend error message when start fails (EB-12 envelope)', async () => {
    const user = userEvent.setup();
    startLiveSession.mockRejectedValue({
      response: { status: 400, data: { errorCode: 'ERR_BUSINESS_RULE', message: 'Session cannot be started before scheduled time' } },
      message: 'Request failed with status code 400',
    });

    render(<MentorshipSessions />);
    await screen.findByText('Session One');
    await user.click(screen.getByRole('button', { name: /start session/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Session cannot be started before scheduled time'));
    expect(screen.queryByText('prejoin')).not.toBeInTheDocument();
  });

  it('uses safe fallback when no backend message exists', async () => {
    const user = userEvent.setup();
    startLiveSession.mockRejectedValue({ code: 'ERR_NETWORK' });

    render(<MentorshipSessions />);
    await screen.findByText('Session One');
    await user.click(screen.getByRole('button', { name: /start session/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(String(toastError.mock.calls[0][0])).toMatch(/network|connection|try again/i);
    expect(screen.queryByText('prejoin')).not.toBeInTheDocument();
  });

  it('enters prejoin only after backend confirms start', async () => {
    const user = userEvent.setup();
    startLiveSession.mockResolvedValue({
      sessionId: 'sess-1',
      sessionTitle: 'Session One',
      sessionStartDate: '2026-12-08T12:00:00',
      sessionStatus: 'LIVE',
      meetingUrl: 'https://meet.example',
    });

    render(<MentorshipSessions />);
    await screen.findByText('Session One');
    await user.click(screen.getByRole('button', { name: /start session/i }));

    await waitFor(() => expect(screen.getByText('prejoin')).toBeInTheDocument());
    expect(toastError).not.toHaveBeenCalled();
  });
});
