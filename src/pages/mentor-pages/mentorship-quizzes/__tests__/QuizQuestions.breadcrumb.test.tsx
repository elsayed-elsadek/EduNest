import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const navigate = vi.fn();
const routeParams = { id: 'm1', quizId: 'q1' };
const mentorshipTitle = vi.fn(() => 'Frontend Engineering');

vi.mock('react-router-dom', () => ({
  useParams: () => routeParams,
  useNavigate: () => navigate,
}));
vi.mock('../../../../store/authStore', () => ({
  useAuthStore: (selector: (state: { token: string }) => unknown) => selector({ token: 'token' }),
}));
vi.mock('../hooks/useQuizQuestions', () => ({
  useQuizQuestions: () => ({
    mentorshipId: routeParams.id,
    quizId: routeParams.quizId,
    questions: [],
    filteredQuestions: [],
    loading: false,
    error: null,
    searchQuery: '',
    setSearchQuery: vi.fn(),
    isModalOpen: false,
    editingQuestion: null,
    submitting: false,
    formData: {},
    setFormData: vi.fn(),
    openCreateModal: vi.fn(),
    openEditModal: vi.fn(),
    closeModal: vi.fn(),
    handleSubmit: vi.fn(),
    handleDelete: vi.fn(),
  }),
}));
vi.mock('../hooks/useMentorshipBreadcrumb', () => ({
  useMentorshipBreadcrumb: () => ({ mentorshipTitle: mentorshipTitle() }),
}));
vi.mock('../../../../components/layout/Dash-layout', () => ({
  default: ({ children, pageTitle }: { children: React.ReactNode; pageTitle: string }) => (
    <div data-testid="dash-layout" data-page-title={pageTitle}>{children}</div>
  ),
}));
vi.mock('../components/QuestionCard', () => ({ default: () => null }));
vi.mock('../components/QuestionModal', () => ({ default: () => null }));
vi.mock('../components/EmptyQuestionsState', () => ({ default: () => <div>No questions</div> }));

import QuizQuestions from '../QuizQuestions';

describe('QuizQuestions mentorship breadcrumb', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routeParams.id = 'm1';
  });

  it('uses the mentorship title from the route mentorship', () => {
    render(<QuizQuestions />);

    expect(screen.getByTestId('dash-layout')).toHaveAttribute(
      'data-page-title',
      'My Mentorships / Frontend Engineering / Quizzes / Questions',
    );
    expect(screen.getByTestId('dash-layout')).not.toHaveAttribute(
      'data-page-title',
      expect.stringContaining('Design Systems'),
    );
  });

  it('omits the mentorship segment when its title is unavailable', () => {
    mentorshipTitle.mockReturnValueOnce('');

    render(<QuizQuestions />);

    expect(screen.getByTestId('dash-layout')).toHaveAttribute(
      'data-page-title',
      'My Mentorships / Quizzes / Questions',
    );
  });

  it('uses a different title when navigating to a different mentorship', () => {
    mentorshipTitle.mockImplementation(() => (
      routeParams.id === 'm1' ? 'Frontend Engineering' : 'Data Science'
    ));

    const { rerender } = render(<QuizQuestions />);
    expect(screen.getByTestId('dash-layout')).toHaveAttribute(
      'data-page-title',
      'My Mentorships / Frontend Engineering / Quizzes / Questions',
    );

    routeParams.id = 'm2';
    rerender(<QuizQuestions />);

    expect(screen.getByTestId('dash-layout')).toHaveAttribute(
      'data-page-title',
      'My Mentorships / Data Science / Quizzes / Questions',
    );
  });
});
