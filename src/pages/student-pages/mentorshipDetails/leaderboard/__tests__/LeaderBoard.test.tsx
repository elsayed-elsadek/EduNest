import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { MentorshipLeaderboardPayload } from '../../../../../types/student-role-types/mentorshipLeaderboardTypes';

const { useLeaderboardMock, routeParams } = vi.hoisted(() => ({
  useLeaderboardMock: vi.fn(),
  routeParams: { mentorshipId: '4e94db37-c724-4beb-a7a5-4136aa64b7d9' as string | undefined },
}));

vi.mock('../../../../../services/student-roleService/mentorshipLeaderboard.api', () => ({
  useMentorshipLeaderboard: useLeaderboardMock,
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useParams: () => routeParams,
  };
});

import LeaderBoard from '../LeaderBoard';

const VALID_MENTORSHIP_ID = '4e94db37-c724-4beb-a7a5-4136aa64b7d9';

const makePayload = (page: number): MentorshipLeaderboardPayload => ({
  leaderboard: {
    content: [
      { studentFullName: 'Alex Lee', totalPoints: 125 },
      { studentFullName: 'Alex Lee', totalPoints: 100 },
    ],
    page,
    size: 2,
    totalElements: 5,
    totalPages: 3,
  },
  totalStudents: 5,
  userRank: page === 1 ? 4 : 1,
});

const makeEmptyPayload = (): MentorshipLeaderboardPayload => ({
  leaderboard: {
    content: [],
    page: 0,
    size: 10,
    totalElements: 0,
    totalPages: 0,
  },
  totalStudents: 0,
  userRank: null,
});

const renderLeaderboard = () => render(
  <MemoryRouter initialEntries={[`/mentorships/${VALID_MENTORSHIP_ID}/leaderboard`]}>
    <Routes>
      <Route path="/mentorships/:mentorshipId/leaderboard" element={<LeaderBoard />} />
    </Routes>
  </MemoryRouter>,
);

describe('Leaderboard UUID validation', () => {
  beforeEach(() => {
    routeParams.mentorshipId = VALID_MENTORSHIP_ID;
    useLeaderboardMock.mockImplementation((_id: string, _enabled: boolean, page: number) => ({
      data: makePayload(page),
      isLoading: false,
    }));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('preserves a valid UUID and enables the leaderboard query', () => {
    renderLeaderboard();

    expect(useLeaderboardMock).toHaveBeenCalledWith(VALID_MENTORSHIP_ID, true, 0, 10);
    expect(screen.getByText('Scholarly Excellence Leaderboard')).toBeInTheDocument();
  });

  it('renders an empty leaderboard state for a valid UUID with no contributors', () => {
    useLeaderboardMock.mockReturnValue({
      data: makeEmptyPayload(),
      isLoading: false,
    });

    renderLeaderboard();

    expect(screen.getByText('No contributors yet')).toBeInTheDocument();
  });

  it('keeps the loading state for a valid UUID', () => {
    useLeaderboardMock.mockReturnValue({ data: undefined, isLoading: true });

    renderLeaderboard();

    expect(screen.getByText('Loading leaderboard...')).toBeInTheDocument();
    expect(useLeaderboardMock).toHaveBeenCalledWith(VALID_MENTORSHIP_ID, true, 0, 10);
  });

  it('renders minimal rows with global ranks, only highlights userRank on the displayed page, and uses unique keys', () => {
    renderLeaderboard();

    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[1].textContent).toContain('01');
    expect(rows[2].textContent).toContain('02');
    expect(rows[1].className).toContain('bg-[var(--primary-500)]');
    expect(rows[2].className).not.toContain('bg-[var(--primary-500)]');
    // React reports duplicate keys through console.error during development renders.
    // eslint-disable-next-line no-console
    expect(console.error).not.toHaveBeenCalledWith(expect.stringContaining('same key'));
  });

  it('uses page * size + index + 1 and highlights the matching top-level userRank on another page', () => {
    useLeaderboardMock.mockImplementation((_id: string, _enabled: boolean, page: number) => ({
      data: makePayload(page),
      isLoading: false,
    }));
    renderLeaderboard();

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(useLeaderboardMock).toHaveBeenLastCalledWith(VALID_MENTORSHIP_ID, true, 1, 10);
    const rows = screen.getAllByRole('row');
    expect(rows[1].textContent).toContain('03');
    expect(rows[2].textContent).toContain('04');
    expect(rows[1].className).not.toContain('bg-[var(--primary-500)]');
    expect(rows[2].className).toContain('bg-[var(--primary-500)]');
  });

  it('does not highlight a row when userRank belongs to a different page', () => {
    useLeaderboardMock.mockImplementation((_id: string, _enabled: boolean, page: number) => ({
      data: { ...makePayload(page), userRank: 1 },
      isLoading: false,
    }));
    renderLeaderboard();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

    const rows = screen.getAllByRole('row');
    expect(rows[1].className).not.toContain('bg-[var(--primary-500)]');
    expect(rows[2].className).not.toContain('bg-[var(--primary-500)]');
  });

  it.each([
    { name: 'missing', value: undefined },
    { name: 'empty', value: '' },
    { name: 'malformed', value: 'not-a-uuid' },
  ])('shows the invalid-ID UI and disables the query for a $name ID', ({ value }) => {
    routeParams.mentorshipId = value;

    renderLeaderboard();

    expect(screen.getByText('Invalid mentorship ID')).toBeInTheDocument();
    expect(useLeaderboardMock).toHaveBeenCalledWith(value ?? '', false, 0, 10);
  });
});
