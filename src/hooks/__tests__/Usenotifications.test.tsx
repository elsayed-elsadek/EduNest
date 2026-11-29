import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getAllNotificationsMock,
  getUnreadCountMock,
  markNotificationReadMock,
  markAllNotificationsReadMock,
  deleteNotificationMock,
  deleteAllNotificationsMock,
  wsServiceMock,
} = vi.hoisted(() => ({
  getAllNotificationsMock: vi.fn(),
  getUnreadCountMock: vi.fn(),
  markNotificationReadMock: vi.fn(),
  markAllNotificationsReadMock: vi.fn(),
  deleteNotificationMock: vi.fn(),
  deleteAllNotificationsMock: vi.fn(),
  wsServiceMock: {
    isConnected: false,
    connect: vi.fn(),
    subscribeToNotifications: vi.fn(),
    unsubscribe: vi.fn(),
  },
}));

vi.mock('../../store/authStore', () => ({
  useAuthStore: (
    selector: (state: { token: string | null; isHydrated: boolean }) => unknown,
  ) =>
    selector({
      token: 'test-token',
      isHydrated: true,
    }),
}));

vi.mock('../../services/Websocketservice', () => ({ wsService: wsServiceMock }));

vi.mock('../../services/Notificationservice', () => ({
  getAllNotifications: getAllNotificationsMock,
  getUnreadCount: getUnreadCountMock,
  markNotificationRead: markNotificationReadMock,
  markAllNotificationsRead: markAllNotificationsReadMock,
  deleteNotification: deleteNotificationMock,
  deleteAllNotifications: deleteAllNotificationsMock,
}));

import { useNotifications } from '../Usenotifications';

const barePageResponse = {
  content: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      title: 'First notification',
      content: 'First content',
      type: 'TASK',
      read: false,
      time: '2026-11-29T10:00:00Z',
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      title: 'Second notification',
      content: 'Second content',
      type: 'ANNOUNCEMENT',
      read: true,
      time: '2026-11-29T09:00:00Z',
    },
  ],
  page: 0,
  size: 50,
  totalElements: 2,
  totalPages: 1,
};

const renderNotifications = async () => {
  const rendered = renderHook(() => useNotifications());
  await waitFor(() => {
    expect(rendered.result.current.loading).toBe(false);
  });
  return rendered;
};

beforeEach(() => {
  vi.clearAllMocks();
  wsServiceMock.isConnected = false;
  getAllNotificationsMock.mockResolvedValue(barePageResponse);
  getUnreadCountMock.mockResolvedValue(5);
  markNotificationReadMock.mockResolvedValue(undefined);
  markAllNotificationsReadMock.mockResolvedValue(undefined);
  deleteNotificationMock.mockResolvedValue(undefined);
  deleteAllNotificationsMock.mockResolvedValue(undefined);
});

describe('BC-06 Batch 3 - useNotifications bare response integration', () => {
  it('loads notifications from a bare PageResponse and maps REST DTOs to UI shape', async () => {
    const { result } = await renderNotifications();

    expect(getAllNotificationsMock).toHaveBeenCalledWith(0, 50);
    expect(result.current.notifications).toHaveLength(2);
    expect(result.current.notifications[0]).toMatchObject({
      id: '11111111-1111-4111-8111-111111111111',
      title: 'First notification',
      message: 'First content',
      type: 'task',
      isRead: false,
      isNew: true,
      rawTime: '2026-11-29T10:00:00Z',
    });
    expect(result.current.notifications[1]).toMatchObject({
      id: '22222222-2222-4222-8222-222222222222',
      isRead: true,
      isNew: false,
    });
    expect(result.current.error).toBeNull();
  });

  it('accepts bare unread count number and preserves zero', async () => {
    getUnreadCountMock.mockResolvedValueOnce(5);
    const { result } = await renderNotifications();

    await waitFor(() => {
      expect(result.current.unreadCount).toBe(5);
    });

    vi.clearAllMocks();
    wsServiceMock.isConnected = false;
    getAllNotificationsMock.mockResolvedValue({ ...barePageResponse, content: [] });
    getUnreadCountMock.mockResolvedValue(0);
    markNotificationReadMock.mockResolvedValue(undefined);
    markAllNotificationsReadMock.mockResolvedValue(undefined);
    deleteNotificationMock.mockResolvedValue(undefined);
    deleteAllNotificationsMock.mockResolvedValue(undefined);

    const { result: zeroResult } = await renderNotifications();
    await waitFor(() => {
      expect(zeroResult.current.unreadCount).toBe(0);
    });
    expect(getUnreadCountMock).toHaveBeenCalled();
  });

  it('marks one notification read on empty-body success and preserves optimistic update', async () => {
    getUnreadCountMock.mockResolvedValue(1);
    const { result } = await renderNotifications();
    await waitFor(() => expect(result.current.unreadCount).toBe(1));

    await act(async () => {
      await result.current.handleMarkRead('11111111-1111-4111-8111-111111111111');
    });

    expect(markNotificationReadMock).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111');
    expect(result.current.notifications.find((n) => n.id === '11111111-1111-4111-8111-111111111111')).toMatchObject({
      isRead: true,
      isNew: false,
    });
    expect(result.current.unreadCount).toBe(0);
  });

  it('rolls back mark one read on failure', async () => {
    getUnreadCountMock.mockResolvedValue(1);
    markNotificationReadMock.mockRejectedValueOnce(new Error('mark failed'));
    const { result } = await renderNotifications();
    await waitFor(() => expect(result.current.unreadCount).toBe(1));

    await act(async () => {
      await result.current.handleMarkRead('11111111-1111-4111-8111-111111111111');
    });

    expect(result.current.notifications.find((n) => n.id === '11111111-1111-4111-8111-111111111111')).toMatchObject({
      isRead: false,
      isNew: true,
    });
    expect(result.current.unreadCount).toBe(1);
  });

  it('marks all notifications read on empty-body success', async () => {
    getUnreadCountMock.mockResolvedValue(1);
    const { result } = await renderNotifications();
    await waitFor(() => expect(result.current.unreadCount).toBe(1));

    await act(async () => {
      await result.current.handleMarkAllRead();
    });

    expect(markAllNotificationsReadMock).toHaveBeenCalledTimes(1);
    expect(result.current.notifications.every((n) => n.isRead && !n.isNew)).toBe(true);
    expect(result.current.unreadCount).toBe(0);
  });

  it('rolls back mark all read on failure and refetches unread count', async () => {
    getUnreadCountMock.mockResolvedValue(1);
    markAllNotificationsReadMock.mockRejectedValueOnce(new Error('mark all failed'));
    const { result } = await renderNotifications();
    await waitFor(() => expect(result.current.unreadCount).toBe(1));

    await act(async () => {
      await result.current.handleMarkAllRead();
    });

    await waitFor(() => {
      expect(result.current.notifications.find((n) => n.id === '11111111-1111-4111-8111-111111111111')?.isRead).toBe(false);
    });
    expect(getUnreadCountMock).toHaveBeenCalled();
  });

  it('preserves loading and error behavior when list load fails', async () => {
    getAllNotificationsMock.mockRejectedValueOnce({ message: 'Load failed' });
    getUnreadCountMock.mockResolvedValueOnce(0);

    const { result } = await renderNotifications();

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toEqual(expect.any(String));
    expect(result.current.error).toContain('Load failed');
    expect(result.current.notifications).toEqual([]);
  });
});
