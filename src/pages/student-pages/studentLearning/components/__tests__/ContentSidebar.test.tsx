import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import ContentSidebar from '../ContentSidebar';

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
