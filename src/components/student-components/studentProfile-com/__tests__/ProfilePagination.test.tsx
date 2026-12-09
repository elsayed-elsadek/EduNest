import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AcademicAchievements from '../AcademicAchievements/AcademicAchievements';
import ActiveProjects from '../ActiveProjects/ActiveProjects';

vi.mock('../AcademicAchievements/BadgeCard', () => ({
  default: ({ badge }: { badge: { title: string } }) => <div>{badge.title}</div>,
}));

vi.mock('../ActiveProjects/ProjectItem', () => ({
  default: ({ project }: { project: { title: string } }) => <div>{project.title}</div>,
}));

describe('Student profile pagination UI', () => {
  it('hides badges pagination when the list is empty', () => {
    render(
      <AcademicAchievements
        badges={[]}
        currentPage={1}
        totalPages={1}
        onPageChange={vi.fn()}
      />
    );

    expect(screen.queryByRole('button', { name: /next/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /previous/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/page 1 of/i)).not.toBeInTheDocument();
  });

  it('shows badges pagination for a non-empty list', () => {
    render(
      <AcademicAchievements
        badges={[{ id: 'b1', title: 'Badge', description: 'd', icon: 'award', date: '2026-01-01' } as never]}
        currentPage={1}
        totalPages={1}
        onPageChange={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /previous/i })).toBeInTheDocument();
  });

  it('hides projects pagination when the list is empty', () => {
    render(
      <ActiveProjects
        projects={[]}
        currentPage={1}
        totalPages={1}
        onPageChange={vi.fn()}
      />
    );

    expect(screen.queryByText('Page 1 of 0')).not.toBeInTheDocument();
    expect(screen.queryByText('Page 1 of 1')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /next/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /prev/i })).not.toBeInTheDocument();
  });

  it('shows correct projects pagination for non-empty lists', () => {
    const { rerender } = render(
      <ActiveProjects
        projects={[{ id: 'p1', title: 'Project', subtitle: 's', mentorshipId: 'm1', type: 'PROJECT' } as never]}
        currentPage={1}
        totalPages={1}
        onPageChange={vi.fn()}
      />
    );

    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();

    rerender(
      <ActiveProjects
        projects={[{ id: 'p1', title: 'Project', subtitle: 's', mentorshipId: 'm1', type: 'PROJECT' } as never]}
        currentPage={2}
        totalPages={3}
        onPageChange={vi.fn()}
      />
    );

    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument();
  });
});
