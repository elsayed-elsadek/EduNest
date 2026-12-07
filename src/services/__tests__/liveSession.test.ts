import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('../api', () => ({ default: apiMock }));

import {
  createLiveSession,
  endLiveSession,
  joinLiveSession as joinMentorLiveSession,
  startLiveSession,
} from '../mentorshipsContent/liveSession';
import { joinLiveSession as joinStudentLiveSession } from '../student-roleService/liveSession.api';

const sessionInfo = {
  sessionId: 42,
  sessionTitle: 'Live Session',
  sessionStartDate: '2026-11-29T10:00:00Z',
  sessionStatus: 'LIVE',
  meetingUrl: 'https://meet.example/room',
};

describe('BC-08 Batch 4 - live session dynamic key extraction', () => {
  beforeEach(() => {
    apiMock.get.mockReset();
    apiMock.post.mockReset();
    apiMock.patch.mockReset();
    apiMock.delete.mockReset();
  });

  it('start extracts "Live session has been started"', async () => {
    apiMock.post.mockResolvedValue({
      data: { apiResponse: { 'Live session has been started': sessionInfo } },
    });

    const result = await startLiveSession('42');

    expect(apiMock.post).toHaveBeenCalledWith('api/v1/liveSession/start/42');
    expect(result).toEqual(sessionInfo);
  });

  it('mentor join extracts "Joined session successfully"', async () => {
    apiMock.get.mockResolvedValue({
      data: { apiResponse: { 'Joined session successfully': sessionInfo } },
    });

    const result = await joinMentorLiveSession('42');

    expect(apiMock.get).toHaveBeenCalledWith('api/v1/liveSession/join/42');
    expect(result).toEqual(sessionInfo);
  });

  it('student join extracts "Joined session successfully"', async () => {
    apiMock.get.mockResolvedValue({
      data: { apiResponse: { 'Joined session successfully': sessionInfo } },
    });

    const result = await joinStudentLiveSession('42');

    expect(apiMock.get).toHaveBeenCalledWith('/api/v1/liveSession/join/42');
    expect(result).toEqual(sessionInfo);
  });

  it('end recognizes "Session ended successfully" even when its value is null', async () => {
    apiMock.post.mockResolvedValue({
      data: { apiResponse: { 'Session ended successfully': null } },
    });

    const result = await endLiveSession('42');

    expect(apiMock.post).toHaveBeenCalledWith('api/v1/liveSession/end/42');
    expect(result).toBeNull();
  });

  it('throws contextual error when required success key is missing', async () => {
    apiMock.post.mockResolvedValue({
      data: { apiResponse: { 'Wrong key': sessionInfo } },
    });

    await expect(startLiveSession('42')).rejects.toThrow(
      'Missing required key "Live session has been started" in live session start apiResponse',
    );
  });

  it('handles malformed apiResponse safely with contextual error', async () => {
    apiMock.get.mockResolvedValue({ data: { apiResponse: [] } });

    await expect(joinMentorLiveSession('42')).rejects.toThrow(
      'Expected live session join apiResponse to be an object when reading required key "Joined session successfully"',
    );
  });

  it('preserves existing API failures for mentorship content service', async () => {
    apiMock.post.mockRejectedValue({
      response: { data: { message: 'Session already started' } },
      message: 'Request failed',
    });

    await expect(startLiveSession('42')).rejects.toEqual({ message: 'Session already started' });
  });

  it('preserves existing API failures for student join service', async () => {
    const error = new Error('Network down');
    apiMock.get.mockRejectedValue(error);

    await expect(joinStudentLiveSession('42')).rejects.toBe(error);
  });

  it('serializes create scheduledAt as local datetime without timezone/offset shift', async () => {
    apiMock.post.mockResolvedValue({
      data: { apiResponse: { 'Session created successfully': { sessionId: 's1', sessionTitle: 'T', sessionStartDate: '2026-12-08T12:00:00' } } },
    });

    await createLiveSession({
      weekId: 'w1',
      title: 'Local Session',
      date: '2026-12-08',
      time: { hour: 12, minute: 0, second: 0, nano: 0 },
    });

    expect(apiMock.post).toHaveBeenCalledWith('api/v1/liveSession/create', {
      title: 'Local Session',
      scheduledAt: '2026-12-08T12:00:00',
      weekId: 'w1',
    });
  });
});
