import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import MentorshipCard from '../MentorshipCard';
import type { Mentorship } from '../../../../../types/student-role-types/learning.types';

const MENTORSHIP_ID = '0a0e8400-e29b-41d4-a716-446655440000';

function buildMentorship(overrides: Partial<Mentorship['stats']['lect']> = {}): Mentorship {
  return {
    id: MENTORSHIP_ID,
    title: 'Advanced React',
    subtitle: 'Build production UIs',
    thumbnail: '',
    level: 'INTERMEDIATE',
    category: 'Frontend',
    progress: 42,
    currentWeek: 1,
    statusLabel: '42% done',
    statusType: 'UPCOMING',
    status: 'ACTIVE',
    stats: {
      tasks: { done: 3, total: 5 },
      quiz: { done: 2, total: 4 },
      proj: { done: 1, total: 2 },
      lect: { done: null, total: 8, ...overrides },
    },
  };
}

describe('MentorshipCard progress display', () => {
  it('renders unknown lecture completion as an em dash with the total', () => {
    render(<MentorshipCard mentorship={buildMentorship()} onContinue={vi.fn()} />);

    const lectureStat = screen.getByText('—/8');
    expect(lectureStat).toBeInTheDocument();
    expect(lectureStat).toHaveAttribute(
      'aria-label',
      'Completed lecture count unavailable; 8 lectures total'
    );
    expect(lectureStat).toHaveAttribute(
      'title',
      'Completed lecture count unavailable; 8 lectures total'
    );
    expect(screen.queryByText('0/8')).not.toBeInTheDocument();
  });

  it('keeps task, quiz and project fractions unchanged', () => {
    render(<MentorshipCard mentorship={buildMentorship()} onContinue={vi.fn()} />);

    expect(screen.getByText('3/5')).toBeInTheDocument();
    expect(screen.getByText('2/4')).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();
  });

  it('renders a numeric lecture completion as done over total', () => {
    render(
      <MentorshipCard
        mentorship={buildMentorship({ done: 4 })}
        onContinue={vi.fn()}
      />
    );

    expect(screen.getByText('4/8')).toBeInTheDocument();
    expect(screen.queryByText('—/8')).not.toBeInTheDocument();
  });

  it('uses the supplied backend progress for the label and progress bar width', () => {
    const { container } = render(
      <MentorshipCard mentorship={buildMentorship()} onContinue={vi.fn()} />
    );

    expect(screen.getByText('42%')).toBeInTheDocument();
    const progressBar = container.querySelector('div[style*="width: 42%"]');
    expect(progressBar).not.toBeNull();
  });
});
