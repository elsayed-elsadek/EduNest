import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));

vi.mock('../../api', () => ({ default: { get: getMock } }));

import { fetchMentorshipDetails } from '../mentorshipDetails.api';
import { fetchMentorshipOverview } from '../mentorshipOverview.api';

const MENTORSHIP_ID = '4e94db37-c724-4beb-a7a5-4136aa64b7d9';

describe('BC-08 Batch 5 - pricing and pagination contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMock.mockReset();
  });

  it('parses before-enroll overview finalPrice and summary priceAfterDiscount per DTO contract', async () => {
    getMock.mockResolvedValue({
      data: {
        apiResponse: {
          mentorship: {
            beforeEnroll: {
              id: MENTORSHIP_ID,
              price: 100,
              discountPercentage: 20,
              finalPrice: 80,
              topMentorMentorships: [
                {
                  id: '26a24c4a-f2f5-4cb1-92af-111ac540ddc2',
                  price: 200,
                  discountPercentage: 10,
                  priceAfterDiscount: 180,
                },
              ],
            },
          },
        },
      },
    });

    const details = await fetchMentorshipDetails(MENTORSHIP_ID);

    expect(details.finalPrice).toBe(80);
    expect(details.priceAfterDiscount).toBe(80);
    expect(details.topMentorMentorships[0].priceAfterDiscount).toBe(180);
  });

  it('preserves existing fallback behavior when optional pricing fields are missing', async () => {
    getMock.mockResolvedValue({
      data: {
        apiResponse: {
          mentorship: {
            beforeEnroll: {
              id: MENTORSHIP_ID,
              price: 100,
              discountPercentage: 25,
              topMentorMentorships: [
                {
                  id: '26a24c4a-f2f5-4cb1-92af-111ac540ddc2',
                  price: 200,
                  discountPercentage: 50,
                },
              ],
            },
          },
        },
      },
    });

    const details = await fetchMentorshipDetails(MENTORSHIP_ID);

    expect(details.finalPrice).toBe(75);
    expect(details.priceAfterDiscount).toBe(75);
    expect(details.topMentorMentorships[0].priceAfterDiscount).toBe(100);
  });

  it('keeps overview request query params as UpcomingPage/UpcomingSize', async () => {
    getMock.mockResolvedValue({
      data: {
        apiResponse: {
          mentorship: {
            beforeEnroll: null,
            afterEnroll: {
              id: MENTORSHIP_ID,
              upcomingItems: {
                content: [],
                page: 0,
                size: 5,
                totalElements: 0,
                totalPages: 0,
              },
            },
          },
        },
      },
    });

    await fetchMentorshipOverview(MENTORSHIP_ID);

    expect(getMock).toHaveBeenCalledWith(
      `/api/v1/student/mentorships/${MENTORSHIP_ID}/overview`,
      {
        params: { topMentorshipsLimit: 0, UpcomingPage: 0, UpcomingSize: 5 },
        signal: undefined,
      },
    );
  });

  it('parses upcomingItems pagination fields from response without renaming', async () => {
    getMock.mockResolvedValue({
      data: {
        apiResponse: {
          mentorship: {
            beforeEnroll: null,
            afterEnroll: {
              id: MENTORSHIP_ID,
              upcomingItems: {
                content: [
                  {
                    id: 1,
                    title: 'Session 1',
                    type: 'SESSION',
                    dueDate: '2026-11-30T10:00:00Z',
                    mentorshipId: MENTORSHIP_ID,
                    mentorshipTitle: 'Mentorship',
                    weekId: 2,
                    weekTitle: 'Week 1',
                    points: null,
                  },
                ],
                page: 1,
                size: 5,
                totalElements: 6,
                totalPages: 2,
              },
            },
          },
        },
      },
    });

    const overview = await fetchMentorshipOverview(MENTORSHIP_ID);

    expect(overview.upcomingItems).toEqual({
      content: [
        {
          id: '1',
          title: 'Session 1',
          type: 'SESSION',
          dueDate: '2026-11-30T10:00:00Z',
          mentorshipId: MENTORSHIP_ID,
          mentorshipTitle: 'Mentorship',
          weekId: '2',
          weekTitle: 'Week 1',
          points: null,
        },
      ],
      page: 1,
      size: 5,
      totalElements: 6,
      totalPages: 2,
    });
  });
});
