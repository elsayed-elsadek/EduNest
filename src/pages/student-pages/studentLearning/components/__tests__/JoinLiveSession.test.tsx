import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import JoinLiveSession from '../JoinLiveSession';
import type { ContentItem } from '../../../../../types/student-role-types/studentMentorshipTypes';

const useLiveSessionMock = vi.hoisted(() => vi.fn());
vi.mock('../../../../../services/mentorshipsContent/liveSession', () => ({
  useLiveSession: useLiveSessionMock,
}));
vi.mock('../../../../../utils/safeExternalUrl', () => ({
  isSafeExternalUrl: (url: string) => Boolean(url),
  openExternalUrl: vi.fn(),
}));

const SESSION_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function item(type: string, id = SESSION_ID): ContentItem {
  return {
    type,
    id,
    title: 'Live session',
    createdAt: '2026-12-09 09:00:00',
    completed: false,
  };
}

function renderHero(type = 'SESSION', id = SESSION_ID, onJoinSession = vi.fn()) {
  return render(
    <JoinLiveSession
      item={item(type, id)}
      onJoinSession={onJoinSession}
      onCloseSession={vi.fn()}
      showIframe={false}
      meetingUrl=""
      isJoining={false}
    />
  );
}

describe('JoinLiveSession lifecycle state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useLiveSessionMock.mockReturnValue({
      data: { sessionStatus: 'SCHEDULED' },
      isLoading: false,
      isError: false,
    });
  });

  it('shows Ended and disables Join for an ended session', () => {
    useLiveSessionMock.mockReturnValue({ data: { sessionStatus: 'ENDED' }, isLoading: false, isError: false });
    renderHero();

    expect(screen.getByText('Ended')).toBeInTheDocument();
    expect(screen.queryByText('LIVE NOW')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join Session' })).toBeDisabled();
  });

  it('enables Join only for a LIVE session', async () => {
    const onJoin = vi.fn();
    useLiveSessionMock.mockReturnValue({ data: { sessionStatus: 'LIVE' }, isLoading: false, isError: false });
    renderHero('LIVE', SESSION_ID, onJoin);

    expect(screen.getByText('LIVE NOW')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Join Session' }));
    expect(onJoin).toHaveBeenCalledWith(SESSION_ID);
  });

  it.each([
    ['SCHEDULED', 'Upcoming'],
    ['CANCELLED', 'Cancelled'],
  ])('shows %s as %s and disables Join', (status, label) => {
    useLiveSessionMock.mockReturnValue({ data: { sessionStatus: status }, isLoading: false, isError: false });
    renderHero();

    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByText('LIVE NOW')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join Session' })).toBeDisabled();
  });

  it('fails closed for missing status, loading, and API errors', () => {
    for (const state of [
      { data: {}, isLoading: false, isError: false },
      { data: undefined, isLoading: true, isError: false },
      { data: undefined, isLoading: false, isError: true },
    ]) {
      useLiveSessionMock.mockReturnValue(state);
      const { unmount } = renderHero();
      expect(screen.queryByText('LIVE NOW')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Join Session' })).toBeDisabled();
      unmount();
    }
  });

  it('uses API state for both SESSION and LIVE content types', () => {
    useLiveSessionMock.mockReturnValue({ data: { sessionStatus: 'ENDED' }, isLoading: false, isError: false });
    const { unmount } = renderHero('SESSION');
    expect(screen.getByText('Ended')).toBeInTheDocument();
    unmount();

    renderHero('LIVE');
    expect(screen.getByText('Ended')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join Session' })).toBeDisabled();
  });

  it('does not display the previous session status after switching IDs', () => {
    useLiveSessionMock.mockImplementation((sessionId: string) => ({
      data: { sessionStatus: sessionId === SESSION_ID ? 'LIVE' : 'ENDED' },
      isLoading: false,
      isError: false,
    }));

    const { rerender } = render(
      <JoinLiveSession
        item={item('SESSION', SESSION_ID)}
        onJoinSession={vi.fn()}
        onCloseSession={vi.fn()}
        showIframe={false}
        meetingUrl=""
        isJoining={false}
      />
    );
    expect(screen.getByText('LIVE NOW')).toBeInTheDocument();

    const nextId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    rerender(
      <JoinLiveSession
        item={item('SESSION', nextId)}
        onJoinSession={vi.fn()}
        onCloseSession={vi.fn()}
        showIframe={false}
        meetingUrl=""
        isJoining={false}
      />
    );

    expect(screen.queryByText('LIVE NOW')).not.toBeInTheDocument();
    expect(screen.getByText('Ended')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join Session' })).toBeDisabled();
  });
});
