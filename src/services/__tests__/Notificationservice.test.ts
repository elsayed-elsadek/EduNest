import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('../api', () => ({ default: apiMock }));

import {
  getAllNotifications,
  getUnreadCount,
  getUnreadNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../Notificationservice';

const barePageResponse = {
  content: [
    {
      id: '550e8400-e29b-41d4-a716-446655440000',
      title: 'New assignment',
      content: 'You have a new assignment',
      type: 'ASSIGNMENT',
      read: false,
      time: '2026-11-29T10:00:00Z',
    },
  ],
  page: 2,
  size: 20,
  totalElements: 41,
  totalPages: 3,
};

describe('BC-06 Batch 1 - Notificationservice bare response contracts', () => {
  beforeEach(() => {
    apiMock.get.mockReset();
    apiMock.patch.mockReset();
    apiMock.delete.mockReset();
  });

  it('GET notifications returns a bare PageResponse and preserves pagination', async () => {
    apiMock.get.mockResolvedValue({ data: barePageResponse });

    const result = await getAllNotifications(2, 20);

    expect(apiMock.get).toHaveBeenCalledWith('api/v1/notifications', {
      params: { page: 2, size: 20 },
    });
    expect(result).toEqual(barePageResponse);
    expect(result).not.toHaveProperty('apiResponse');
    expect(result.page).toBe(2);
    expect(result.size).toBe(20);
    expect(result.totalElements).toBe(41);
    expect(result.totalPages).toBe(3);
    expect(result.content).toHaveLength(1);
  });

  it('GET unread notifications returns a bare PageResponse', async () => {
    const unreadPage = {
      ...barePageResponse,
      page: 0,
      totalElements: 1,
      totalPages: 1,
    };
    apiMock.get.mockResolvedValue({ data: unreadPage });

    const result = await getUnreadNotifications(0, 20);

    expect(apiMock.get).toHaveBeenCalledWith('api/v1/notifications/unread', {
      params: { page: 0, size: 20 },
    });
    expect(result).toEqual(unreadPage);
    expect(result).not.toHaveProperty('apiResponse');
  });

  it('GET unread count returns a bare number', async () => {
    apiMock.get.mockResolvedValue({ data: 5 });

    const result = await getUnreadCount();

    expect(apiMock.get).toHaveBeenCalledWith('api/v1/notifications/unread/count');
    expect(result).toBe(5);
  });

  it('unread count 0 is preserved correctly', async () => {
    apiMock.get.mockResolvedValue({ data: 0 });

    const result = await getUnreadCount();

    expect(apiMock.get).toHaveBeenCalledWith('api/v1/notifications/unread/count');
    expect(result).toBe(0);
  });
});

describe('BC-06 Batch 2 - mark-read empty-body handling', () => {
  beforeEach(() => {
    apiMock.get.mockReset();
    apiMock.patch.mockReset();
    apiMock.delete.mockReset();
  });

  it('mark one notification read succeeds when Axios resolves with HTTP 200 and an empty body', async () => {
    apiMock.patch.mockResolvedValue({ data: '', status: 200 });

    await expect(markNotificationRead('notif-uuid-1')).resolves.toBeUndefined();

    expect(apiMock.patch).toHaveBeenCalledWith('api/v1/notifications/notif-uuid-1/mark-read');
  });

  it('mark all notifications read succeeds with an empty body', async () => {
    apiMock.patch.mockResolvedValue({ data: '', status: 200 });

    await expect(markAllNotificationsRead()).resolves.toBeUndefined();

    expect(apiMock.patch).toHaveBeenCalledWith('api/v1/notifications/mark-all-read');
  });

  it('mark-read service methods resolve as Promise<void> and do not depend on response data', async () => {
    apiMock.patch
      .mockResolvedValueOnce({ data: undefined, status: 200 })
      .mockResolvedValueOnce({ data: null, status: 200 });

    const singleResult = await markNotificationRead('notif-uuid-2');
    const allResult = await markAllNotificationsRead();

    expect(singleResult).toBeUndefined();
    expect(allResult).toBeUndefined();
  });

  it('rejected mark-read requests still propagate errors correctly', async () => {
    const responseError = {
      response: { status: 500, data: { message: 'Server error' } },
      message: 'Request failed',
    };
    apiMock.patch.mockRejectedValueOnce(responseError);
    apiMock.patch.mockRejectedValueOnce(new Error('Network down'));

    await expect(markNotificationRead('notif-uuid-3')).rejects.toEqual({ message: 'Server error' });
    await expect(markAllNotificationsRead()).rejects.toBe('Network down');
  });
});
