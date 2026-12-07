import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const getWeeksByMentorship = vi.fn();
const getWeekContents = vi.fn();
const deleteLiveSession = vi.fn();
const deleteLecture = vi.fn();
const createWeek = vi.fn();
const updateWeekTitle = vi.fn();
const deleteWeek = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) },
}));
vi.mock('../../../../store/authStore', () => ({ useAuthStore: (s: (v: { token: string }) => unknown) => s({ token: 'token' }) }));
vi.mock('../../../../components/layout/Dash-layout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('../../../../components/common/LoadingSpinner', () => ({ LoadingSpinner: () => <div>loading</div> }));
vi.mock('../../../../services/errors', () => ({ parseApiError: (err: unknown) => ({ message: (err as { message?: string })?.message || 'err' }) }));
vi.mock('../../../../services/mentorshipsContent', () => ({
  createWeek: (...a: unknown[]) => createWeek(...a),
  getWeeksByMentorship: (...a: unknown[]) => getWeeksByMentorship(...a),
  getWeekContents: (...a: unknown[]) => getWeekContents(...a),
  updateWeekTitle: (...a: unknown[]) => updateWeekTitle(...a),
  deleteWeek: (...a: unknown[]) => deleteWeek(...a),
  deleteLecture: (...a: unknown[]) => deleteLecture(...a),
  deleteLiveSession: (...a: unknown[]) => deleteLiveSession(...a),
  deleteTask: vi.fn(),
  deleteProject: vi.fn(),
  deleteQuiz: vi.fn(),
}));
vi.mock('../components', () => ({
  AddLectureModal: () => null,
  AddQuizModal: () => null,
  AddProjectModal: () => null,
  ScheduleSessionModal: () => null,
  AddAssignmentModal: () => null,
}));

import MentorshipContent from '../MentorshipContent';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/mentor/mentorships/m1/content']}>
      <Routes>
        <Route path="/mentor/mentorships/:id/content" element={<MentorshipContent />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('MentorshipContent live session deletion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getWeeksByMentorship.mockResolvedValue([{ id: 'w1', title: 'Week 1' }]);
  });

  it('deletes live session using actual UUID and updates UI', async () => {
    const user = userEvent.setup();
    getWeekContents.mockResolvedValue([
      { sessionId: '550e8400-e29b-41d4-a716-446655440000', title: 'Live 1', sessionStartDate: '2026-12-10T10:00:00', type: 'LIVE_SESSION' },
    ]);
    deleteLiveSession.mockResolvedValue(undefined);
    renderPage();

    await screen.findByRole('button', { name: 'Week 1' });
    await user.click(screen.getByRole('button', { name: 'Expand Week 1' }));
    await screen.findByText('Live 1');
    // click delete on the item row
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    // last delete button is the item delete (module delete also has aria-label Delete module)
    await user.click(deleteButtons[deleteButtons.length - 1]);
    await screen.findByText(/Delete Content\?/i);
    // the confirm button is the red one labeled Delete inside the dialog
    const all = screen.getAllByRole('button', { name: 'Delete' });
    await user.click(all[all.length - 1]);

    await waitFor(() => expect(deleteLiveSession).toHaveBeenCalledWith('550e8400-e29b-41d4-a716-446655440000'));
    await waitFor(() => expect(screen.queryByText('Live 1')).not.toBeInTheDocument());
    expect(toastSuccess).toHaveBeenCalled();
  });

  it('shows safe invalid-item error and does not call API when id missing', async () => {
    const user = userEvent.setup();
    // item has no sessionId/id fields; resolveItemId will return undefined
    getWeekContents.mockResolvedValue([
      { title: 'Broken Session', sessionStartDate: '2026-12-10T10:00:00', type: 'LIVE_SESSION' },
    ]);
    renderPage();

    await screen.findByRole('button', { name: 'Week 1' });
    await user.click(screen.getByRole('button', { name: 'Expand Week 1' }));
    await screen.findByText('Broken Session');
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    await user.click(deleteButtons[deleteButtons.length - 1]);
    await screen.findByText(/Delete Content\?/i);
    // the confirm button is the red one labeled Delete inside the dialog
    const all = screen.getAllByRole('button', { name: 'Delete' });
    await user.click(all[all.length - 1]);

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(deleteLiveSession).not.toHaveBeenCalled();
    expect(screen.getByText('Broken Session')).toBeInTheDocument();
  });
});





