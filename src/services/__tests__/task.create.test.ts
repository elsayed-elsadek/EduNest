import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();

vi.mock('../api', () => ({
  default: { post: (...args: unknown[]) => post(...args) },
}));

vi.mock('../mentorshipsContent/utils', () => ({
  handleRequest: async (p: Promise<{ data: unknown }>) => (await p).data,
}));

import { createTask } from '../mentorshipsContent/task';

describe('createTask', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends multipart req JSON with required fields and UUID weekId; extracts real id', async () => {
    post.mockResolvedValue({ data: { apiResponse: { message: 'task created successfully', task: { id: 'task-uuid-1', title: 'Task 1' } } } });

    const result = await createTask({
      title: 'Task 1',
      weekId: '11111111-1111-1111-1111-111111111111',
      description: 'This is a valid description',
      points: 100,
      passPoints: 60,
      estimatedMinutes: 120,
      dueAt: '2026-12-10 10:00:00',
      status: 'DRAFT',
    });

    expect(post).toHaveBeenCalledTimes(1);
    const [url, formData] = post.mock.calls[0] as [string, FormData];
    expect(url).toBe('api/v1/task');
    expect(formData).toBeInstanceOf(FormData);
    const reqBlob = formData.get('req') as Blob;
    expect(reqBlob).toBeInstanceOf(Blob);
    const reqJson = JSON.parse(await reqBlob.text());
    expect(reqJson).toEqual({
      title: 'Task 1',
      weekId: '11111111-1111-1111-1111-111111111111',
      description: 'This is a valid description',
      points: 100,
      passPoints: 60,
      estimatedMinutes: 120,
      dueAt: '2026-12-10 10:00:00',
      attachmentUrl: undefined,
      status: 'DRAFT',
    });
    expect(typeof reqJson.weekId).toBe('string');
    expect(formData.get('file')).toBeNull();
    expect(result.id).toBe('task-uuid-1');
  });

  it('appends file and throws when response has no usable id', async () => {
    post.mockResolvedValue({ data: { apiResponse: { message: 'task created successfully', task: { title: 'No id' } } } });
    const file = new File(['hello'], 'a.pdf', { type: 'application/pdf' });

    await expect(createTask({
      title: 'Task 1',
      weekId: '11111111-1111-1111-1111-111111111111',
      description: 'This is a valid description',
      points: 100,
      passPoints: 60,
      estimatedMinutes: 120,
      dueAt: '2026-12-10 10:00:00',
      status: 'DRAFT',
    }, file)).rejects.toThrow(/did not include an ID/i);

    const [, formData] = post.mock.calls[0] as [string, FormData];
    expect(formData.get('file')).toBe(file);
  });
});
