import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const getQuizOverview = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();
const navigate = vi.fn();
const mentorshipTitle = vi.fn(() => 'Frontend Engineering');

vi.mock('react-router-dom', () => ({
  useParams: () => ({ id: 'm1', quizId: 'q-draft' }),
  useNavigate: () => navigate,
}));
vi.mock('../../../../store/authStore', () => ({
  useAuthStore: (sel: (s: { token: string }) => unknown) => sel({ token: 't' }),
}));
vi.mock('../../../../services/mentorshipsContent/quiz', () => ({
  getQuizOverview: (...a: unknown[]) => getQuizOverview(...a),
}));
vi.mock('../hooks/useMentorshipBreadcrumb', () => ({
  useMentorshipBreadcrumb: () => ({ mentorshipTitle: mentorshipTitle() }),
}));
vi.mock('react-hot-toast', () => ({ default: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) } }));
vi.mock('../../../../components/layout/Dash-layout', () => ({
  default: ({ children, pageTitle }: { children: React.ReactNode; pageTitle: string }) => (
    <div data-testid="dash-layout" data-page-title={pageTitle}>{children}</div>
  ),
}));
vi.mock('../../../../loadingApp/GlobalLoadingOverlay', () => ({ default: () => <div>loading</div> }));
vi.mock('../components/EditQuizModal', () => ({ default: () => null }));
vi.mock('../components/PublishQuizModal', () => ({ default: () => null }));

import QuizDetail from '../QuizDetail';

const draftData = {
  quizStatistics: { quizTitle: 'Draft Quiz', status: 'DRAFT', totalStudents: 1, totalSubmissions: 0, averageScore: 0, totalQuestions: 2, totalPoints: 10 },
  submissions: [],
};

describe('QuizDetail publish action', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows Publish for DRAFT quiz and keeps Edit/Create Questions actions', async () => {
    getQuizOverview.mockResolvedValue(draftData);
    render(<QuizDetail />);
    expect(await screen.findByText('Draft Quiz')).toBeInTheDocument();
    expect(screen.getByTitle('Publish Quiz')).toBeInTheDocument();
    expect(screen.getByTitle('Edit Quiz')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Questions/i })).toBeInTheDocument();
  });

  it('does not show Publish for PUBLISHED quiz', async () => {
    getQuizOverview.mockResolvedValue({ ...draftData, quizStatistics: { ...draftData.quizStatistics, status: 'PUBLISHED' } });
    render(<QuizDetail />);
    expect(await screen.findByText('Draft Quiz')).toBeInTheDocument();
    expect(screen.queryByTitle('Publish Quiz')).not.toBeInTheDocument();
    expect(screen.getByTitle('Edit Quiz')).toBeInTheDocument();
  });

  it('renders CLOSED status as Closed (not Draft) and hides Publish', async () => {
    getQuizOverview.mockResolvedValue({
      quizStatistics: { ...draftData.quizStatistics, quizTitle: 'Closed Quiz', status: 'CLOSED' },
      submissions: [],
    });
    render(<QuizDetail />);
    expect(await screen.findByText('Closed Quiz')).toBeInTheDocument();
    expect(screen.getByText('Closed')).toBeInTheDocument();
    expect(screen.queryByText('Draft')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Publish Quiz')).not.toBeInTheDocument();
    expect(screen.getByTitle('Edit Quiz')).toBeInTheDocument();
  });

  it('uses the mentorship title in the breadcrumb and keeps the quiz title', async () => {
    getQuizOverview.mockResolvedValue(draftData);

    render(<QuizDetail />);

    expect(await screen.findByText('Draft Quiz')).toBeInTheDocument();
    expect(screen.getByTestId('dash-layout')).toHaveAttribute(
      'data-page-title',
      'My Mentorships / Frontend Engineering / Quizzes / Draft Quiz',
    );
    expect(screen.getByTestId('dash-layout')).not.toHaveAttribute(
      'data-page-title',
      expect.stringContaining('Design Systems'),
    );
  });
});
