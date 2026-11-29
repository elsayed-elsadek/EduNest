import { beforeEach, describe, expect, it, vi } from 'vitest';

const { warnMock } = vi.hoisted(() => ({ warnMock: vi.fn() }));

vi.mock('../../../../utils/logger', () => ({
  default: {
    warn: warnMock,
    error: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    log: vi.fn(),
  },
}));

import { getErrorMessage } from '../hooks/helpers';
import { mapRevenueChart, mapReviews, mapSessions } from '../utils/mappers';

describe('mentor dashboard error and data mapping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the normalized 500 message instead of an axios technical error', () => {
    const message = 'An unexpected system error occurred. Please try again.';

    expect(getErrorMessage({
      response: {
        status: 500,
        data: { errorCode: 'ERR_INTERNAL_SYSTEM', message },
      },
    })).toBe(message);
    expect(getErrorMessage({
      errorCode: 'ERR_INTERNAL_SYSTEM',
      status: 500,
      message,
    })).toBe(message);
  });

  it('maps backend session field aliases', () => {
    const [session] = mapSessions([{
      id: 'session-1',
      title: 'Live coaching',
      scheduledAt: '2026-11-28T10:30:00Z',
      mentorshipId: 'mentorship-1',
    }]);

    expect(session).toMatchObject({
      id: 'session-1',
      title: 'Live coaching',
      mentorshipId: 'mentorship-1',
      date: '2026-11-28',
    });
    expect(session.startTime).toBeTruthy();
  });

  it('maps public review field aliases', () => {
    const [review] = mapReviews([{
      id: 'review-1',
      userName: 'Sara',
      feedback: 'Excellent sessions',
      mentorshipTitle: 'React Foundations',
      rating: 5,
      createdAt: '2026-11-01T00:00:00Z',
    }]);

    expect(review).toMatchObject({
      id: 'review-1',
      studentName: 'Sara',
      comment: 'Excellent sessions',
      courseTitle: 'React Foundations',
      rating: 5,
      date: '2026-11-01T00:00:00Z',
    });
  });

  it('maps the combined dashboard revenue chart under either key', () => {
    const expected = [
      { month: 'Jan', value: 120 },
      { month: 'Feb', value: 240 },
    ];

    expect(mapRevenueChart({
      salesChart: [{ month: 'Jan', totalRevenue: 120 }, { month: 'Feb', totalRevenue: 240 }],
    })).toEqual(expected);

    expect(mapRevenueChart({
      apiResponse: {
        dashboard: {
          'sales-chart': [{ month: 'Jan', totalRevenue: 120 }, { month: 'Feb', totalRevenue: 240 }],
        },
      },
    })).toEqual(expected);
  });

  it('treats empty dashboard sections as normal state without warnings', () => {
    expect(mapSessions({ sessions: { content: [] } })).toEqual([]);
    expect(mapReviews({ reviews: { content: [] } })).toEqual([]);
    expect(mapRevenueChart({ salesChart: [] })).toEqual([]);
    expect(warnMock).not.toHaveBeenCalled();
  });
});
