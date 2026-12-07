import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();

vi.mock('../api', () => ({
  default: { post: (...args: unknown[]) => post(...args) },
}));

vi.mock('../mentorshipsContent/utils', () => ({
  handleRequest: async (p: Promise<{ data: unknown }>) => (await p).data,
}));

import { createProject } from '../mentorshipsContent/project';

describe('createProject', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends multipart req JSON with UUID weekId string (not number) and extracts real id', async () => {
    post.mockResolvedValue({ data: { apiResponse: { message: 'project created successfully', project: { id: 'proj-uuid-1', title: 'Project 1' } } } });

    const result = await createProject({
      weekId: '22222222-2222-2222-2222-222222222222',
      title: 'Project 1',
      goal: 'Build something useful',
      brief: 'A sufficiently long brief',
      startAt: '2026-12-10 00:00:00',
      endAt: '2026-12-20 00:00:00',
      points: 100,
      status: 'DRAFT',
    });

    const [url, formData] = post.mock.calls[0] as [string, FormData];
    expect(url).toBe('api/v1/project');
    const reqJson = JSON.parse(await (formData.get('req') as Blob).text());
    expect(reqJson.weekId).toBe('22222222-2222-2222-2222-222222222222');
    expect(typeof reqJson.weekId).toBe('string');
    expect(reqJson).toMatchObject({
      title: 'Project 1',
      goal: 'Build something useful',
      brief: 'A sufficiently long brief',
      startAt: '2026-12-10 00:00:00',
      endAt: '2026-12-20 00:00:00',
      points: 100,
      status: 'DRAFT',
    });
    expect(reqJson).not.toHaveProperty('descriptionUrl');
    expect(result.id).toBe('proj-uuid-1');
  });

  it('appends file and throws when response has no usable id', async () => {
    post.mockResolvedValue({ data: { apiResponse: { project: { title: 'No id' } } } });
    const file = new File(['hello'], 'brief.pdf', { type: 'application/pdf' });

    await expect(createProject({
      weekId: '22222222-2222-2222-2222-222222222222',
      title: 'Project 1',
      goal: 'Build something useful',
      brief: 'A sufficiently long brief',
      startAt: '2026-12-10 00:00:00',
      endAt: '2026-12-20 00:00:00',
      points: 100,
      status: 'DRAFT',
    }, file)).rejects.toThrow(/did not include an ID/i);

    const [, formData] = post.mock.calls[0] as [string, FormData];
    expect(formData.get('file')).toBe(file);
  });
});
