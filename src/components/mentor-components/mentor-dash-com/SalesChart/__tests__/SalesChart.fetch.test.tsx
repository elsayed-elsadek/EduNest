import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { revenueChartMock } = vi.hoisted(() => ({
  revenueChartMock: vi.fn(),
}));

vi.mock('../../../../../services/mentorDashboardService', () => ({
  getDashboardRevenueChart: revenueChartMock,
}));

vi.mock('recharts', () => ({
  BarChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Cell: () => null,
}));

import SalesChart from '../SalesChart';

describe('SalesChart requests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    revenueChartMock.mockResolvedValue({
      apiResponse: {
        'sales-chart': [{ month: 'Jan', year: 2026, totalRevenue: 42 }],
      },
    });
  });

  it('fetches the chart once on mount and passes an AbortSignal', async () => {
    const { unmount } = render(<SalesChart />);

    await waitFor(() => {
      expect(revenueChartMock).toHaveBeenCalledTimes(1);
    });
    expect(revenueChartMock).toHaveBeenCalledWith(6, expect.any(AbortSignal));

    const signal = revenueChartMock.mock.calls[0]?.[1] as AbortSignal;
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it('does not duplicate the dashboard-provided fetch until the period changes', async () => {
    render(<SalesChart data={[{ month: 'Jan', value: 7 }]} />);

    expect(revenueChartMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Last 6 Months/i }));
    fireEvent.click(screen.getByRole('button', { name: /Last 3 Months/i }));

    await waitFor(() => {
      expect(revenueChartMock).toHaveBeenCalledWith(3, expect.any(AbortSignal));
    });
    expect(revenueChartMock).toHaveBeenCalledTimes(1);
  });
});
