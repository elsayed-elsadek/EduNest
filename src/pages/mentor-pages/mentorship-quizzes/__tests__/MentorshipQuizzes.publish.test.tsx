import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const getMentorshipQuizzesOverview = vi.fn();
const deleteQuiz = vi.fn();
const updateQuiz = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();
const navigate = vi.fn();

vi.mock('react-router-dom', () => ({
  useParams: () => ({ id: 'm1' }),
  useNavigate: () => navigate,
}));
vi.mock('../../../../store/authStore', () => ({
  useAuthStore: (sel: (s: { token: string }) => unknown) => sel({ token: 't' }),
}));
vi.mock('../../../../services/mentorshipsContent/quiz', () => ({
  getMentorshipQuizzesOverview: (...a: unknown[]) => getMentorshipQuizzesOverview(...a),
  deleteQuiz: (...a: unknown[]) => deleteQuiz(...a),
  updateQuiz: (...a: unknown[]) => updateQuiz(...a),
}));
vi.mock('react-hot-toast', () => ({ default: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) } }));
vi.mock('../../../../services/errors', () => ({ parseApiError: (err: unknown) => ({ message: (err as { message?: string })?.message || 'err' }) }));
vi.mock('../../../../components/layout/Dash-layout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('../../../../loadingApp/GlobalLoadingOverlay', () => ({ default: () => <div>loading</div> }));
vi.mock('../components/EditQuizModal', () => ({ default: () => null }));
vi.mock('../components/ConfirmDeleteModal', () => ({ default: () => null }));
vi.mock('../components/PublishQuizModal', () => ({
  default: ({ isOpen, quizTitle, quizId }: { isOpen: boolean; quizTitle: string; quizId: string | null }) => isOpen ? <div data-testid="publish-modal">{quizId}:{quizTitle}</div> : null,
}));

import MentorshipQuizzes from '../MentorshipQuizzes';

const overview = {
  quizDashboardDTO: { totalQuizzes: 2, publishedCount: 1, draftCount: 1, averageScore: 50 },
  quizOverviewDtoPageResponse: {
    content: [
      { id: 'q-draft', title: 'Draft Quiz', status: 'DRAFT', submissions: 0, averageScore: 0 },
      { id: 'q-pub', title: 'Published Quiz', status: 'PUBLISHED', submissions: 1, averageScore: 90 },
    ],
    page: 0, size: 10, totalElements: 2, totalPages: 1,
  },
};

describe('MentorshipQuizzes publish action', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows Publish only for DRAFT and opens publish modal', async () => {
    const user = userEvent.setup({ delay: null });
    getMentorshipQuizzesOverview.mockResolvedValue(overview);

    render(<MentorshipQuizzes />);

    expect(await screen.findByText('Draft Quiz')).toBeInTheDocument();

    const rows = screen.getAllByRole('row');
    const draftRow = rows.find((r) => within(r).queryByText('Draft Quiz')) as HTMLElement;
    const pubRow = rows.find((r) => within(r).queryByText('Published Quiz')) as HTMLElement;

    const draftMore = draftRow.querySelector('.action-dropdown-container > button') as HTMLButtonElement;
    await user.click(draftMore);
    expect(within(draftRow).getByRole('button', { name: /Publish/i })).toBeInTheDocument();
    expect(within(draftRow).getByRole('button', { name: /Edit/i })).toBeInTheDocument();
    expect(within(draftRow).getByRole('button', { name: /Delete/i })).toBeInTheDocument();

    const pubMore = pubRow.querySelector('.action-dropdown-container > button') as HTMLButtonElement;
    await user.click(pubMore);
    expect(within(pubRow).queryByRole('button', { name: /^Publish$/i })).not.toBeInTheDocument();

    await user.click(draftMore);
    await user.click(within(draftRow).getByRole('button', { name: /Publish/i }));
    expect(await screen.findByTestId('publish-modal')).toHaveTextContent('q-draft:Draft Quiz');
  }, 15000);

  it('renders CLOSED as Closed (not Draft), filters CLOSED only, and hides Publish for CLOSED', async () => {
    const user = userEvent.setup({ delay: null });
    getMentorshipQuizzesOverview.mockResolvedValue({
      quizDashboardDTO: { totalQuizzes: 3, publishedCount: 1, draftCount: 1, averageScore: 50 },
      quizOverviewDtoPageResponse: {
        content: [
          { id: 'q-draft', title: 'Draft Quiz', status: 'DRAFT', submissions: 0, averageScore: 0 },
          { id: 'q-pub', title: 'Published Quiz', status: 'PUBLISHED', submissions: 1, averageScore: 90 },
          { id: 'q-closed', title: 'Closed Quiz', status: 'CLOSED', submissions: 2, averageScore: 70 },
        ],
        page: 0, size: 10, totalElements: 3, totalPages: 1,
      },
    });

    render(<MentorshipQuizzes />);
    expect(await screen.findByText('Closed Quiz')).toBeInTheDocument();

    const rows = screen.getAllByRole('row');
    const closedRow = rows.find((r) => within(r).queryByText('Closed Quiz')) as HTMLElement;
    expect(within(closedRow).getByText('Closed')).toBeInTheDocument();
    expect(within(closedRow).queryByText('Draft')).not.toBeInTheDocument();

    const closedMore = closedRow.querySelector('.action-dropdown-container > button') as HTMLButtonElement;
    await user.click(closedMore);
    expect(within(closedRow).queryByRole('button', { name: /^Publish$/i })).not.toBeInTheDocument();
    expect(within(closedRow).getByRole('button', { name: /Edit/i })).toBeInTheDocument();
    expect(within(closedRow).getByRole('button', { name: /Delete/i })).toBeInTheDocument();

    await user.selectOptions(screen.getByDisplayValue('Filter Status'), 'CLOSED');
    expect(screen.getByText('Closed Quiz')).toBeInTheDocument();
    expect(screen.queryByText('Draft Quiz')).not.toBeInTheDocument();
    expect(screen.queryByText('Published Quiz')).not.toBeInTheDocument();
  });
});

