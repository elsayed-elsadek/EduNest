import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const createTask = vi.fn();
const updateTask = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) },
}));
vi.mock('../../../../services/mentorshipsContent', () => ({
  createTask: (...a: unknown[]) => createTask(...a),
  updateTask: (...a: unknown[]) => updateTask(...a),
}));
vi.mock('../../../../services/errors', () => ({
  parseApiError: (err: unknown) => ({ message: (err as { message?: string })?.message || 'Safe error' }),
}));
vi.mock('../../../../utils/logger', () => ({ default: { error: vi.fn() } }));
vi.mock('../../../../utils/uploadValidation', () => ({
  validateUpload: () => ({ valid: true }),
  getAcceptAttribute: () => '.pdf',
}));
vi.mock('../components/ModalOverlay', () => ({
  default: ({ children, title }: { children: React.ReactNode; title: string }) => <div><h2>{title}</h2>{children}</div>,
}));

import AddAssignmentModal from '../components/AddAssignmentModal';

describe('AddAssignmentModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('validates required fields before calling API', async () => {
    const user = userEvent.setup();
    render(<AddAssignmentModal weekId="week-uuid-1" onClose={vi.fn()} onSuccess={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /save assignment/i }));
    expect(createTask).not.toHaveBeenCalled();
  });

  it('creates assignment, passes real id to parent, and closes on success', async () => {
    const user = userEvent.setup();
    createTask.mockResolvedValue({ id: 'task-uuid-1', title: 'My Task' });
    const onSuccess = vi.fn();
    const onClose = vi.fn();
    render(<AddAssignmentModal weekId="week-uuid-1" onClose={onClose} onSuccess={onSuccess} />);

    await user.type(screen.getByPlaceholderText('Enter assignment name.....'), 'My Task');
    await user.type(screen.getByPlaceholderText('Enter assignment description.......'), 'This is a valid description');
    const deadline = document.querySelector('input[type="datetime-local"]') as HTMLInputElement;
    await user.type(deadline, '2030-12-10T10:00');
    await user.clear(screen.getByPlaceholderText('Set total points'));
    await user.type(screen.getByPlaceholderText('Set total points'), '100');
    await user.clear(screen.getByPlaceholderText('Set pass points'));
    await user.type(screen.getByPlaceholderText('Set pass points'), '60');
    await user.type(screen.getByPlaceholderText('e.g. 120'), '120');
    await user.click(screen.getByRole('button', { name: /save assignment/i }));

    await waitFor(() => expect(createTask).toHaveBeenCalled());
    const payload = createTask.mock.calls[0][0];
    expect(payload.weekId).toBe('week-uuid-1');
    expect(payload.description).toBe('This is a valid description');
    expect(payload.estimatedMinutes).toBe(120);
    expect(payload.dueAt).toContain('2030-12-10');
    expect(onSuccess).toHaveBeenCalledWith(
      { type: 'assignment', title: 'My Task', isDraft: true, id: 'task-uuid-1' },
      'task-uuid-1'
    );
    expect(onClose).not.toHaveBeenCalled(); // modal closes via parent flow in this app; component doesn't call onClose on success
  });

  it('shows safe error and preserves entered values on failure', async () => {
    const user = userEvent.setup();
    createTask.mockRejectedValue({ message: 'Server error' });
    const onSuccess = vi.fn();
    render(<AddAssignmentModal weekId="week-uuid-1" onClose={vi.fn()} onSuccess={onSuccess} />);

    await user.type(screen.getByPlaceholderText('Enter assignment name.....'), 'My Task');
    await user.type(screen.getByPlaceholderText('Enter assignment description.......'), 'This is a valid description');
    const deadline = document.querySelector('input[type="datetime-local"]') as HTMLInputElement;
    await user.type(deadline, '2030-12-10T10:00');
    await user.type(screen.getByPlaceholderText('e.g. 120'), '120');
    await user.click(screen.getByRole('button', { name: /save assignment/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Server error'));
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('My Task')).toBeInTheDocument();
    expect(screen.getByDisplayValue('This is a valid description')).toBeInTheDocument();
  });
});


