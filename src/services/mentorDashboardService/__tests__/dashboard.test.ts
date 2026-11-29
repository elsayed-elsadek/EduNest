import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));
vi.mock('../../api', () => ({ default: { get: getMock } }));

import { getDashboardRevenueChart } from '../dashboard';

describe('mentor dashboard revenue chart request', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMock.mockReset();
  });

  it('forwards months and an AbortSignal to the documented endpoint', async () => {
    getMock.mockResolvedValue({
      data: { apiResponse: { 'sales-chart': [] } },
    });
    const controller = new AbortController();

    await getDashboardRevenueChart(3, controller.signal);

    expect(getMock).toHaveBeenCalledWith('api/v1/dashboard/revenue-chart', {
      params: { months: 3 },
      signal: controller.signal,
    });
  });
});
