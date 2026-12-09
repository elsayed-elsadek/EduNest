import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import ContentSidebar from '../ContentSidebar';
import { buildItemKey } from '../../utils/itemKey';

vi.mock('../../../../../components/common/ContentTypeBadge', () => ({
  default: ({ type }: { type: string }) => <span>{type}</span>,
}));

const renderSidebar = (weeks: Parameters<typeof ContentSidebar>[0]['weeks']) =>
  render(
    <MemoryRouter>
      <ContentSidebar
        weeks={weeks}
        mentorshipId="m-1"
        selectedWeekId={null}
        selectedItemKey={null}
        onSelect={vi.fn()}
      />
    </MemoryRouter>
  );

const renderSelectedSidebar = (
  weeks: Parameters<typeof ContentSidebar>[0]['weeks'],
  selectedWeekId: string | null,
  selectedItemKey: string | null,
  onSelect = vi.fn()
) =>
  render(
    <MemoryRouter>
      <ContentSidebar
        weeks={weeks}
        mentorshipId="m-1"
        selectedWeekId={selectedWeekId}
        selectedItemKey={selectedItemKey}
        onSelect={onSelect}
      />
    </MemoryRouter>
  );

const item = (id: string, completed: boolean) => ({
  type: 'LECTURE',
  id,
  title: `Item ${id}`,
  createdAt: '2026-01-01',
  completed,
});

describe('ContentSidebar week completion badge', () => {
  it('does not show Completed for an empty week', () => {
    renderSidebar([{ weekId: 'w-empty', weekTitle: 'Week Empty', items: [] }]);

    expect(screen.getByText('Week Empty')).toBeInTheDocument();
    expect(screen.queryByText('Completed')).not.toBeInTheDocument();
    expect(screen.queryByText(/0 of 0 completed/i)).not.toBeInTheDocument();
    expect(screen.queryByTitle(/items completed/i)).not.toBeInTheDocument();
  });

  it('preserves Not Started presentation when no items are completed', () => {
    renderSidebar([
      {
        weekId: 'w1',
        weekTitle: 'Week 1',
        items: [item('1', false), item('2', false), item('3', false)],
      },
    ]);

    const badge = screen.getByText('0 of 3 completed');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('bg-slate-100', 'text-slate-600');
    expect(screen.queryByText('Completed')).not.toBeInTheDocument();
  });

  it('preserves In Progress presentation for partially completed weeks', () => {
    renderSidebar([
      {
        weekId: 'w1',
        weekTitle: 'Week 1',
        items: [item('1', true), item('2', false), item('3', false)],
      },
    ]);

    const badge = screen.getByText('1 of 3 completed');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('bg-sky-100', 'text-sky-700');
  });

  it('preserves Completed presentation when all items are completed', () => {
    renderSidebar([
      {
        weekId: 'w1',
        weekTitle: 'Week 1',
        items: [item('1', true), item('2', true), item('3', true)],
      },
    ]);

    const badge = screen.getByText('Completed');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('bg-emerald-100', 'text-emerald-700');
  });

  it('renders independent statuses for multiple weeks', () => {
    renderSidebar([
      { weekId: 'w-empty', weekTitle: 'Empty Week', items: [] },
      {
        weekId: 'w-done',
        weekTitle: 'Done Week',
        items: [item('1', true), item('2', true)],
      },
    ]);

    expect(screen.getByText('Empty Week')).toBeInTheDocument();
    expect(screen.getByText('Done Week')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.queryByText(/0 of 0 completed/i)).not.toBeInTheDocument();
  });

  it('updates status when a week transitions empty -> populated and populated -> empty', () => {
    const { rerender } = render(
      <MemoryRouter>
        <ContentSidebar
          weeks={[{ weekId: 'w1', weekTitle: 'Week 1', items: [] }]}
          mentorshipId="m-1"
          selectedWeekId={null}
          selectedItemKey={null}
          onSelect={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.queryByText('Completed')).not.toBeInTheDocument();
    expect(screen.queryByTitle(/items completed/i)).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <ContentSidebar
          weeks={[{ weekId: 'w1', weekTitle: 'Week 1', items: [item('1', false), item('2', false)] }]}
          mentorshipId="m-1"
          selectedWeekId={null}
          selectedItemKey={null}
          onSelect={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('0 of 2 completed')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <ContentSidebar
          weeks={[{ weekId: 'w1', weekTitle: 'Week 1', items: [] }]}
          mentorshipId="m-1"
          selectedWeekId={null}
          selectedItemKey={null}
          onSelect={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.queryByText('Completed')).not.toBeInTheDocument();
    expect(screen.queryByText(/0 of 2 completed/i)).not.toBeInTheDocument();
    expect(screen.queryByTitle(/items completed/i)).not.toBeInTheDocument();
  });
});

describe('ContentSidebar UUID item selection', () => {
  const WEEK_ID = '550e8400-e29b-41d4-a716-446655440000';
  const ITEM_ID = '660e8400-e29b-41d4-a716-446655440001';
  const WEEK_2_ID = '770e8400-e29b-41d4-a716-446655440002';
  const QUIZ_ID = '880e8400-e29b-41d4-a716-446655440003';

  const uuidItem = (id: string, type: string, title: string) => ({
    type,
    id,
    title,
    createdAt: '2026-01-01',
    completed: false,
  });

  const uuidWeeks = [
    {
      weekId: WEEK_ID,
      weekTitle: 'Week Alpha',
      items: [uuidItem(ITEM_ID, 'LECTURE', 'Intro Lecture')],
    },
    {
      weekId: WEEK_2_ID,
      weekTitle: 'Week Beta',
      items: [uuidItem(QUIZ_ID, 'QUIZ', 'Quiz Two')],
    },
  ];

  it('calls onSelect with the complete UUID week and item ids', async () => {
    const user = userEvent.setup({ delay: null });
    const onSelect = vi.fn();

    renderSelectedSidebar(uuidWeeks, null, null, onSelect);

    await user.click(screen.getByRole('button', { name: /Week Alpha/ }));
    await user.click(screen.getByRole('button', { name: /Intro Lecture/ }));

    expect(onSelect).toHaveBeenCalledWith(WEEK_ID, ITEM_ID, 'LECTURE');
  });

  it('applies selected styling using the shared :: key', () => {
    renderSelectedSidebar(
      uuidWeeks,
      WEEK_ID,
      buildItemKey(WEEK_ID, 'LECTURE', ITEM_ID)
    );

    expect(screen.getByRole('button', { name: /Intro Lecture/ })).toHaveClass(
      'bg-[var(--primary-500)]/10'
    );
    expect(screen.getByRole('button', { name: /Week Alpha/ })).toHaveClass(
      'ring-2'
    );
  });

  it('keeps only the matching UUID week active and expanded', () => {
    renderSelectedSidebar(
      uuidWeeks,
      WEEK_2_ID,
      buildItemKey(WEEK_2_ID, 'QUIZ', QUIZ_ID)
    );

    const weekAlpha = screen.getByRole('button', { name: /Week Alpha/ });
    const weekBeta = screen.getByRole('button', { name: /Week Beta/ });
    const introButton = screen.getByRole('button', { name: /Intro Lecture/ });
    const quizButton = screen.getByRole('button', { name: /Quiz Two/ });

    expect(weekBeta).toHaveClass('ring-2');
    expect(weekAlpha).not.toHaveClass('ring-2');
    expect(quizButton).toHaveClass('bg-[var(--primary-500)]/10');
    expect(quizButton.closest('.overflow-auto')).toHaveClass('max-h-96');
    expect(introButton.closest('.overflow-auto')).toHaveClass('max-h-0');
  });
});
