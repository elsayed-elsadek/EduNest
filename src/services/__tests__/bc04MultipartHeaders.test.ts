import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
  get: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('../api', () => ({ default: apiMock }));

import { updateAdminImage } from '../admin-role-service/Adminsettingsservice';
import { updateMentorProfileImage } from '../Mentorprofileservice';
import { changeMentorshipCoverImage } from '../mentorDashboardService/mentorship';
import { createTask, updateTask } from '../mentorshipsContent/task';
import { updateRoomImage } from '../Roomchatservice';
import { updateStudentProfileImage } from '../student-roleService/Studentprofileservice';
import { submitProject } from '../student-roleService/submitProject';
import { submitTask } from '../student-roleService/submitTask';

function expectNoManualMultipartHeader(mockFn: ReturnType<typeof vi.fn>, callIndex = -1) {
  const call = callIndex === -1 ? mockFn.mock.calls.at(-1) : mockFn.mock.calls[callIndex];
  expect(call).toBeDefined();
  const config = call?.[2] as { headers?: Record<string, unknown> } | undefined;
  const contentType = config?.headers?.['Content-Type'] ?? config?.headers?.['content-type'];
  expect(contentType).not.toBe('multipart/form-data');
}

describe('BC-04 multipart Content-Type regression', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMock.post.mockResolvedValue({ data: { apiResponse: { submission: {}, Image_URL: 'https://img' } } });
    apiMock.patch.mockResolvedValue({ data: { apiResponse: { profileImageUrl: 'https://img', status: 'ok' } } });
    apiMock.put.mockResolvedValue({ data: { apiResponse: { status: 'ok' } } });
  });

  it('does not force multipart Content-Type on verified upload wrappers', async () => {
    const file = new File(['content'], 'avatar.png', { type: 'image/png' });

    await submitTask('10', { file });
    expectNoManualMultipartHeader(apiMock.post);

    await submitProject('20', { file });
    expectNoManualMultipartHeader(apiMock.post);

    await updateStudentProfileImage(file);
    expectNoManualMultipartHeader(apiMock.patch);

    await updateRoomImage('30', file);
    expectNoManualMultipartHeader(apiMock.put);

    await createTask({ title: 'T', weekId: '1', points: 10, passPoints: 5 }, file);
    expectNoManualMultipartHeader(apiMock.post);

    await updateTask('40', { title: 'T2' }, file);
    expectNoManualMultipartHeader(apiMock.patch);

    await updateMentorProfileImage(file);
    expectNoManualMultipartHeader(apiMock.patch);

    await changeMentorshipCoverImage(50, file);
    expectNoManualMultipartHeader(apiMock.post);

    await updateAdminImage(file);
    expectNoManualMultipartHeader(apiMock.patch);
  });
});
