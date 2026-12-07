import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const createWeek = vi.fn();
const getWeeksByMentorship = vi.fn();
const getWeekContents = vi.fn();
const updateWeekTitle = vi.fn();
const deleteWeek = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: { success: (...args: unknown[]) => toastSuccess(...args), error: (...args: unknown[]) => toastError(...args) },
}));
vi.mock('../../../../store/authStore', () => ({ useAuthStore: (s: (v: { token: string }) => unknown) => s({ token: 'token' }) }));
vi.mock('../../../../components/layout/Dash-layout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('../../../../components/common/LoadingSpinner', () => ({ LoadingSpinner: () => <div>loading</div> }));
vi.mock('../../../../services/mentorshipsContent', () => ({
  createWeek: (...a: unknown[]) => createWeek(...a),
  getWeeksByMentorship: (...a: unknown[]) => getWeeksByMentorship(...a),
  getWeekContents: (...a: unknown[]) => getWeekContents(...a),
  updateWeekTitle: (...a: unknown[]) => updateWeekTitle(...a),
  deleteWeek: (...a: unknown[]) => deleteWeek(...a),
  deleteLecture: vi.fn(), deleteLiveSession: vi.fn(), deleteTask: vi.fn(), deleteProject: vi.fn(), deleteQuiz: vi.fn(),
}));
vi.mock('../components', () => ({ AddLectureModal: () => null, AddQuizModal: () => null, AddProjectModal: () => null, ScheduleSessionModal: () => null, AddAssignmentModal: () => null }));

import MentorshipContent from '../MentorshipContent';

function renderPage() {
  return render(<MemoryRouter initialEntries={['/mentor/mentorships/m1/content']}><Routes><Route path="/mentor/mentorships/:id/content" element={<MentorshipContent />} /></Routes></MemoryRouter>);
}

describe('MentorshipContent week management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getWeeksByMentorship.mockResolvedValue([{ id: 'w1', title: 'Week 1' }]);
    getWeekContents.mockResolvedValue([]);
  });

  it('edits title with input outside expand button and preserves typed characters', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('button', { name: 'Week 1' });
    await user.click(screen.getByRole('button', { name: 'Edit module' }));
    const input = screen.getByLabelText('Week title') as HTMLInputElement;
    expect(input.closest('button')).toBeNull();
    await user.clear(input);
    await user.type(input, 'Updated Week Title');
    expect(input.value).toBe('Updated Week Title');
    expect(screen.getByRole('button', { name: /Expand Week 1/i })).toBeInTheDocument();
  });

  it('saves trimmed title and uses API success message', async () => {
    const user = userEvent.setup();
    updateWeekTitle.mockResolvedValue({ week: { id: 'w1', title: 'Updated' }, message: 'week updated successfully' });
    renderPage();
    await screen.findByRole('button', { name: 'Week 1' });
    await user.click(screen.getByRole('button', { name: 'Edit module' }));
    const input = screen.getByLabelText('Week title');
    await user.clear(input);
    await user.type(input, '  Updated  ');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(updateWeekTitle).toHaveBeenCalledWith('w1', 'Updated'));
    expect(toastSuccess).toHaveBeenCalledWith('week updated successfully');
  });

  it('cancel keeps saved title and does not call API', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('button', { name: 'Week 1' });
    await user.click(screen.getByRole('button', { name: 'Edit module' }));
    const input = screen.getByLabelText('Week title');
    await user.clear(input);
    await user.type(input, 'Changed');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(updateWeekTitle).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Week 1' })).toBeInTheDocument();
  });

  it('rejects empty title on edit', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('button', { name: 'Week 1' });
    await user.click(screen.getByRole('button', { name: 'Edit module' }));
    const input = screen.getByLabelText('Week title');
    await user.clear(input);
    await user.type(input, '   ');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(updateWeekTitle).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });

  it('adds week with custom title using default value and API response message/id', async () => {
    const user = userEvent.setup();
    createWeek.mockResolvedValue({ week: { id: 'w2', title: 'Custom Week' }, message: 'week created successfully' });
    renderPage();
    await screen.findByRole('button', { name: 'Week 1' });
    await user.click(screen.getByRole('button', { name: 'Add Week' }));
    const input = screen.getByLabelText('Week title') as HTMLInputElement;
    expect(input.value).toBe('Week 2');
    await user.clear(input);
    await user.type(input, 'Custom Week');
    const form = input.closest('div') as HTMLElement;
    await user.click(within(form).getByRole('button', { name: 'Add Week' }));
    await waitFor(() => expect(createWeek).toHaveBeenCalledWith({ mentorshipId: 'm1', title: 'Custom Week' }));
    expect(toastSuccess).toHaveBeenCalledWith('week created successfully');
    await screen.findByRole('button', { name: 'Custom Week' });
  });

  it('validates min length on add and does not call API', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('button', { name: 'Week 1' });
    await user.click(screen.getByRole('button', { name: 'Add Week' }));
    const input = screen.getByLabelText('Week title');
    await user.clear(input);
    await user.type(input, 'ab');
    const form = input.closest('div') as HTMLElement;
    await user.click(within(form).getByRole('button', { name: 'Add Week' }));
    expect(createWeek).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/between 3 and 150/i);
  });

  it('does not add fake week on API failure and hides raw axios message', async () => {
    const user = userEvent.setup();
    createWeek.mockRejectedValue({ isAxiosError: true, response: { status: 400, data: { errorCode: 'ERR_VALIDATION', message: 'Invalid request.', fields: { title: 'Title is invalid' } } }, message: 'Request failed with status code 400' });
    renderPage();
    await screen.findByRole('button', { name: 'Week 1' });
    await user.click(screen.getByRole('button', { name: 'Add Week' }));
    const input = screen.getByLabelText('Week title');
    const form = input.closest('div') as HTMLElement;
    await user.click(within(form).getByRole('button', { name: 'Add Week' }));
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Week 2' })).not.toBeInTheDocument();
    expect(screen.queryByText('Request failed with status code 400')).not.toBeInTheDocument();
  });
});

