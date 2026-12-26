import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StudentMentorshipContent from '../StudentMentorshipContent';
import type { Week } from '../../../../types/student-role-types/studentMentorshipTypes';
import {
  useMentorshipContent,
  useWeekContent,
} from '../../../../services/student-roleService/mentorshipDetails.api';

vi.mock('../../../../services/student-roleService/mentorshipDetails.api', () => ({
  useMentorshipContent: vi.fn(),
  useWeekContent: vi.fn(),
}));

vi.mock('../../../../services/student-roleService/liveSession.api', () => ({
  joinLiveSession: vi.fn(),
}));

vi.mock('../../../../components/student-components/common/Navbar/Navbar', () => ({
  default: () => <nav data-testid="navbar" />,
}));

vi.mock('../../../../components/student-components/common/Footer/Footer', () => ({
  default: () => <footer data-testid="footer" />,
}));

vi.mock('../../../../components/common/ContentTypeBadge', () => ({
  default: ({ type }: { type: string }) => (
    <span data-testid="content-type-badge">{type}</span>
  ),
}));

vi.mock('../../../../utils/logger', () => ({
  default: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('../components/LectureSection', () => ({
  default: ({
    lectureId,
    fallbackTitle,
  }: {
    lectureId: string;
    fallbackTitle: string;
  }) => (
    <div data-testid="lecture-renderer" data-id={lectureId}>
      {fallbackTitle}
    </div>
  ),
}));

vi.mock('../components/QuizSubmission', () => ({
  default: ({
    quizId,
    mentorshipId,
    weekId,
  }: {
    quizId: string;
    mentorshipId?: string | null;
    weekId?: string | null;
  }) => (
    <div
      data-testid="quiz-renderer"
      data-id={quizId}
      data-mentorship-id={mentorshipId ?? ''}
      data-week-id={weekId ?? ''}
    />
  ),
}));

vi.mock('../components/JoinLiveSession', () => ({
  default: ({ item }: { item: { id: string } }) => (
    <div data-testid="session-renderer" data-id={item.id} />
  ),
}));

vi.mock('../assimentSubmission/AssignmentSubmission', () => ({
  default: ({
    taskId,
    mentorshipId,
    weekId,
  }: {
    taskId: string;
    mentorshipId?: string | null;
    weekId?: string | null;
  }) => (
    <div
      data-testid="assignment-renderer"
      data-id={taskId}
      data-mentorship-id={mentorshipId ?? ''}
      data-week-id={weekId ?? ''}
    />
  ),
}));

vi.mock('../projectSubmission/ProjectSubmission', () => ({
  default: ({
    projectId,
    mentorshipId,
    weekId,
  }: {
    projectId: string;
    mentorshipId?: string | null;
    weekId?: string | null;
  }) => (
    <div
      data-testid="project-renderer"
      data-id={projectId}
      data-mentorship-id={mentorshipId ?? ''}
      data-week-id={weekId ?? ''}
    />
  ),
}));

const MENTORSHIP_ID = '0a0e8400-e29b-41d4-a716-446655440000';
const WEEK_1_ID = '11111111-1111-4111-8111-111111111111';
const WEEK_2_ID = '22222222-2222-4222-8222-222222222222';
const LECTURE_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const QUIZ_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SESSION_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const TASK_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const PROJECT_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const NEW_MENTORSHIP_ID = '99999999-9999-4999-8999-999999999999';
const NEW_WEEK_ID = '88888888-8888-4888-8888-888888888888';
const NEW_LECTURE_ID = '77777777-7777-4777-8777-777777777777';

const PLACEHOLDER = 'Please select a lesson to begin.';

const buildWeeks = (): Week[] => [
  {
    weekId: WEEK_1_ID,
    weekTitle: 'Week 1',
    items: [
      {
        type: 'LECTURE',
        id: LECTURE_ID,
        title: 'Introduction Lecture',
        createdAt: '2026-01-01 10:00:00',
        completed: false,
      },
      {
        type: 'QUIZ',
        id: QUIZ_ID,
        title: 'Quiz One',
        createdAt: '2026-01-01 10:00:00',
        completed: false,
      },
    ],
  },
  {
    weekId: WEEK_2_ID,
    weekTitle: 'Week 2',
    items: [
      {
        type: 'SESSION',
        id: SESSION_ID,
        title: 'Live Session One',
        createdAt: '2026-01-02 10:00:00',
        completed: false,
      },
      {
        type: 'TASK',
        id: TASK_ID,
        title: 'Task One',
        createdAt: '2026-01-02 10:00:00',
        completed: false,
      },
      {
        type: 'PROJECT',
        id: PROJECT_ID,
        title: 'Project One',
        createdAt: '2026-01-02 10:00:00',
        completed: false,
      },
    ],
  },
];

const mockedUseMentorshipContent = vi.mocked(useMentorshipContent);
const mockedUseWeekContent = vi.mocked(useWeekContent);

interface LocationState {
  weekId?: string;
  itemId?: string;
  itemKey?: string;
}

const setMentorshipResult = (result: { data?: unknown; isLoading?: boolean }) => {
  mockedUseMentorshipContent.mockReturnValue({
    data: result.data,
    isLoading: result.isLoading ?? false,
  } as unknown as ReturnType<typeof useMentorshipContent>);
};

const pageElement = (state?: LocationState, id = MENTORSHIP_ID) => (
  <MemoryRouter
    initialEntries={[
      { pathname: `/student/learning/${id}`, state },
    ]}
  >
    <Routes>
      <Route
        path="/student/learning/:mentorshipId"
        element={<StudentMentorshipContent />}
      />
    </Routes>
  </MemoryRouter>
);

const renderPage = (state?: LocationState, id = MENTORSHIP_ID) =>
  render(pageElement(state, id));

const weekHeader = (title: string) =>
  screen.getByRole('button', { name: new RegExp(`^${title}`) });

const itemButton = (title: string) =>
  screen.getByRole('button', { name: new RegExp(title) });

beforeEach(() => {
  mockedUseWeekContent.mockReturnValue({
    data: undefined,
    isLoading: false,
  } as unknown as ReturnType<typeof useWeekContent>);
});

describe('StudentMentorshipContent UUID item selection', () => {
  it('auto-selects the first item on initial load', async () => {
    setMentorshipResult({ data: { weeks: buildWeeks() } });

    renderPage();

    expect(await screen.findByTestId('lecture-renderer')).toHaveAttribute(
      'data-id',
      LECTURE_ID,
    );
    expect(
      screen.getAllByText('Introduction Lecture').length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
    expect(weekHeader('Week 1')).toHaveClass('ring-2');
  });

  it('opens a lecture with the exact UUID and keeps the week UUID intact', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    renderPage();

    await user.click(itemButton('Quiz One'));
    expect(await screen.findByTestId('quiz-renderer')).toHaveAttribute(
      'data-id',
      QUIZ_ID,
    );

    await user.click(itemButton('Introduction Lecture'));

    expect(screen.getByTestId('lecture-renderer')).toHaveAttribute(
      'data-id',
      LECTURE_ID,
    );
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
    expect(weekHeader('Week 1')).toHaveClass('ring-2');
  });

  it('opens a quiz with the exact UUID', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    renderPage();

    await user.click(itemButton('Quiz One'));

    expect(await screen.findByTestId('quiz-renderer')).toHaveAttribute(
      'data-id',
      QUIZ_ID,
    );
    expect(screen.getByTestId('quiz-renderer')).toHaveAttribute(
      'data-mentorship-id',
      MENTORSHIP_ID,
    );
    expect(screen.getByTestId('quiz-renderer')).toHaveAttribute(
      'data-week-id',
      WEEK_1_ID,
    );
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
  });

  it('preserves a sidebar-selected quiz after the weeks query refetches', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    const view = renderPage();

    await user.click(itemButton('Quiz One'));
    expect(await screen.findByTestId('quiz-renderer')).toHaveAttribute('data-id', QUIZ_ID);

    setMentorshipResult({
      data: {
        weeks: buildWeeks().map((week) => ({
          ...week,
          items: week.items.map((item) =>
            item.id === QUIZ_ID ? { ...item, completed: true } : item,
          ),
        })),
      },
    });
    view.rerender(pageElement());

    expect(screen.getByTestId('quiz-renderer')).toHaveAttribute('data-id', QUIZ_ID);
    expect(screen.getByTestId('quiz-renderer')).toHaveAttribute('data-week-id', WEEK_1_ID);
  });

  it('preserves a sidebar-selected task after the weeks query refetches', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    const view = renderPage();

    await user.click(weekHeader('Week 2'));
    await user.click(itemButton('Task One'));
    expect(await screen.findByTestId('assignment-renderer')).toHaveAttribute('data-id', TASK_ID);

    setMentorshipResult({ data: { weeks: buildWeeks() } });
    view.rerender(pageElement());

    expect(screen.getByTestId('assignment-renderer')).toHaveAttribute('data-id', TASK_ID);
  });

  it('preserves a sidebar-selected project after the weeks query refetches', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    const view = renderPage();

    await user.click(weekHeader('Week 2'));
    await user.click(itemButton('Project One'));
    expect(await screen.findByTestId('project-renderer')).toHaveAttribute('data-id', PROJECT_ID);

    setMentorshipResult({ data: { weeks: buildWeeks() } });
    view.rerender(pageElement());

    expect(screen.getByTestId('project-renderer')).toHaveAttribute('data-id', PROJECT_ID);
  });

  it('falls back when the currently selected item is removed after refetch', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    const view = renderPage();

    await user.click(itemButton('Quiz One'));
    expect(await screen.findByTestId('quiz-renderer')).toBeInTheDocument();

    setMentorshipResult({
      data: {
        weeks: [{ ...buildWeeks()[0], items: [buildWeeks()[0].items[0]] }, buildWeeks()[1]],
      },
    });
    view.rerender(pageElement());

    expect(await screen.findByTestId('lecture-renderer')).toHaveAttribute('data-id', LECTURE_ID);
  });

  it('keeps identical item IDs in different weeks distinguishable', async () => {
    const weeks = buildWeeks();
    weeks[1].items.push({
      type: 'QUIZ',
      id: QUIZ_ID,
      title: 'Quiz One in Week 2',
      createdAt: '2026-01-02 10:00:00',
      completed: false,
    });
    setMentorshipResult({ data: { weeks } });

    renderPage({ weekId: WEEK_2_ID, itemId: QUIZ_ID });

    expect(await screen.findByTestId('quiz-renderer')).toHaveAttribute('data-id', QUIZ_ID);
    expect(screen.getByTestId('quiz-renderer')).toHaveAttribute('data-week-id', WEEK_2_ID);
    expect(screen.getAllByText('Quiz One in Week 2').length).toBeGreaterThan(0);
  });

  it('initializes the new mentorship selection when the mentorship changes', async () => {
    const user = userEvent.setup({ delay: null });
    const newWeeks: Week[] = [{
      weekId: NEW_WEEK_ID,
      weekTitle: 'New Week',
      items: [{
        type: 'LECTURE',
        id: NEW_LECTURE_ID,
        title: 'New Lecture',
        createdAt: '2026-01-03 10:00:00',
        completed: false,
      }],
    }];

    mockedUseMentorshipContent.mockImplementation((id) => ({
      data: { weeks: id === NEW_MENTORSHIP_ID ? newWeeks : buildWeeks() },
      isLoading: false,
    } as unknown as ReturnType<typeof useMentorshipContent>));

    const SwitchMentorship = () => {
      const navigate = useNavigate();
      return <button onClick={() => navigate(`/student/learning/${NEW_MENTORSHIP_ID}`)}>Switch mentorship</button>;
    };

    render(
      <MemoryRouter initialEntries={[`/student/learning/${MENTORSHIP_ID}`]}>
        <Routes>
          <Route
            path="/student/learning/:mentorshipId"
            element={<><SwitchMentorship /><StudentMentorshipContent /></>}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Switch mentorship' }));

    expect(await screen.findByTestId('lecture-renderer')).toHaveAttribute('data-id', NEW_LECTURE_ID);
    expect(screen.getAllByText('New Lecture').length).toBeGreaterThan(0);
  });

  it('opens a live session with the exact UUID', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    renderPage();

    await user.click(weekHeader('Week 2'));
    await user.click(itemButton('Live Session One'));

    expect(await screen.findByTestId('session-renderer')).toHaveAttribute(
      'data-id',
      SESSION_ID,
    );
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
    expect(weekHeader('Week 2')).toHaveClass('ring-2');
    expect(weekHeader('Week 1')).not.toHaveClass('ring-2');
    expect(itemButton('Live Session One')).toHaveClass(
      'bg-[var(--primary-500)]/10',
    );
  });

  it('opens an assignment with the exact UUID', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    renderPage();

    await user.click(weekHeader('Week 2'));
    await user.click(itemButton('Task One'));

    expect(await screen.findByTestId('assignment-renderer')).toHaveAttribute(
      'data-id',
      TASK_ID,
    );
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
    expect(weekHeader('Week 2')).toHaveClass('ring-2');
  });

  it('opens a project with the exact UUID', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    renderPage();

    await user.click(weekHeader('Week 2'));
    await user.click(itemButton('Project One'));

    expect(await screen.findByTestId('project-renderer')).toHaveAttribute(
      'data-id',
      PROJECT_ID,
    );
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
    expect(weekHeader('Week 2')).toHaveClass('ring-2');
  });

  it('switches between items in the same week', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    renderPage();

    await user.click(itemButton('Introduction Lecture'));
    expect(await screen.findByTestId('lecture-renderer')).toHaveAttribute(
      'data-id',
      LECTURE_ID,
    );

    await user.click(itemButton('Quiz One'));
    expect(await screen.findByTestId('quiz-renderer')).toHaveAttribute(
      'data-id',
      QUIZ_ID,
    );

    await user.click(itemButton('Introduction Lecture'));
    expect(await screen.findByTestId('lecture-renderer')).toHaveAttribute(
      'data-id',
      LECTURE_ID,
    );
    expect(weekHeader('Week 1')).toHaveClass('ring-2');
  });

  it('switches between weeks and keeps selection state synchronized', async () => {
    const user = userEvent.setup({ delay: null });
    setMentorshipResult({ data: { weeks: buildWeeks() } });
    renderPage();

    expect(await screen.findByTestId('lecture-renderer')).toHaveAttribute(
      'data-id',
      LECTURE_ID,
    );

    await user.click(weekHeader('Week 2'));
    await user.click(itemButton('Task One'));

    expect(await screen.findByTestId('assignment-renderer')).toHaveAttribute(
      'data-id',
      TASK_ID,
    );
    expect(weekHeader('Week 2')).toHaveClass('ring-2');
    expect(weekHeader('Week 1')).not.toHaveClass('ring-2');

    await user.click(weekHeader('Week 1'));
    await user.click(itemButton('Quiz One'));

    expect(await screen.findByTestId('quiz-renderer')).toHaveAttribute(
      'data-id',
      QUIZ_ID,
    );
    expect(weekHeader('Week 1')).toHaveClass('ring-2');
    expect(weekHeader('Week 2')).not.toHaveClass('ring-2');
  });

  it('resolves a legacy PROJECT-<uuid> location-state key', async () => {
    setMentorshipResult({ data: { weeks: buildWeeks() } });

    renderPage({ itemKey: `PROJECT-${PROJECT_ID}` });

    expect(await screen.findByTestId('project-renderer')).toHaveAttribute(
      'data-id',
      PROJECT_ID,
    );
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
    expect(weekHeader('Week 2')).toHaveClass('ring-2');
  });

  it('resolves structured { weekId, itemId } location state', async () => {
    setMentorshipResult({ data: { weeks: buildWeeks() } });

    renderPage({ weekId: WEEK_2_ID, itemId: TASK_ID });

    expect(await screen.findByTestId('assignment-renderer')).toHaveAttribute(
      'data-id',
      TASK_ID,
    );
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
    expect(weekHeader('Week 2')).toHaveClass('ring-2');
  });

  it('resolves Timeline-style state with a hyphen itemKey and structured ids', async () => {
    setMentorshipResult({ data: { weeks: buildWeeks() } });

    renderPage({
      weekId: WEEK_2_ID,
      itemId: SESSION_ID,
      itemKey: `${WEEK_2_ID}-SESSION-${SESSION_ID}`,
    });

    expect(await screen.findByTestId('session-renderer')).toHaveAttribute(
      'data-id',
      SESSION_ID,
    );
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
  });

  it('falls back to the first item for an invalid location-state key', async () => {
    setMentorshipResult({ data: { weeks: buildWeeks() } });

    renderPage({ itemKey: 'not-a-valid-key' });

    expect(await screen.findByTestId('lecture-renderer')).toHaveAttribute(
      'data-id',
      LECTURE_ID,
    );
    expect(screen.getByTestId('navbar')).toBeInTheDocument();
  });

  it('does not crash for an unknown structured item id', async () => {
    setMentorshipResult({ data: { weeks: buildWeeks() } });

    renderPage({ weekId: WEEK_1_ID, itemId: 'ffffffff-ffff-4fff-8fff-ffffffffffff' });

    expect(await screen.findByTestId('lecture-renderer')).toHaveAttribute(
      'data-id',
      LECTURE_ID,
    );
  });

  it('renders the empty state when no weeks exist', () => {
    setMentorshipResult({ data: { weeks: [] } });

    renderPage();

    expect(screen.getByText('No Content Available')).toBeInTheDocument();
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
  });

  it('keeps the existing placeholder for a week without items', () => {
    setMentorshipResult({
      data: {
        weeks: [
          { weekId: WEEK_1_ID, weekTitle: 'Week 1', items: [] },
          ...buildWeeks().slice(1),
        ],
      },
    });

    renderPage();

    expect(screen.getByText(PLACEHOLDER)).toBeInTheDocument();
    expect(screen.getByTestId('navbar')).toBeInTheDocument();
  });

  it('keeps the existing loading skeleton while content is loading', () => {
    setMentorshipResult({ data: undefined, isLoading: true });

    renderPage();

    expect(document.querySelector('.animate-pulse')).not.toBeNull();
    expect(screen.queryByText(PLACEHOLDER)).not.toBeInTheDocument();
  });

  it('keeps the existing empty state for an API error payload', () => {
    setMentorshipResult({ data: { error: 'You are not enrolled in this mentorship' } });

    renderPage();

    expect(screen.getByText('No Content Available')).toBeInTheDocument();
  });
});
