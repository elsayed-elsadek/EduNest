import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const createProject = vi.fn();
const updateProject = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) },
}));
vi.mock('../../../../services/mentorshipsContent', () => ({
  createProject: (...a: unknown[]) => createProject(...a),
  updateProject: (...a: unknown[]) => updateProject(...a),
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

import AddProjectModal from '../components/AddProjectModal';

describe('AddProjectModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates project with UUID weekId string and passes real id to parent', async () => {
    const user = userEvent.setup();
    createProject.mockResolvedValue({ id: 'proj-uuid-1', title: 'My Project' });
    const onSuccess = vi.fn();

    render(<AddProjectModal weekId="33333333-3333-3333-3333-333333333333" onClose={vi.fn()} onSuccess={onSuccess} />);

    await user.type(screen.getByPlaceholderText('Enter project name........'), 'My Project');
    await user.type(screen.getByPlaceholderText('Briefly explain the main goal of the project........'), 'Build a real app');
    await user.type(screen.getByPlaceholderText("Write a brief overview of project's goals and scope"), 'This brief is long enough');
    const dates = document.querySelectorAll('input[type="date"]');
    await user.type(dates[0] as HTMLInputElement, '2030-12-10');
    await user.type(dates[1] as HTMLInputElement, '2030-12-20');
    await user.click(screen.getByRole('button', { name: /save project/i }));

    await waitFor(() => expect(createProject).toHaveBeenCalled());
    const payload = createProject.mock.calls[0][0];
    expect(payload.weekId).toBe('33333333-3333-3333-3333-333333333333');
    expect(typeof payload.weekId).toBe('string');
    expect(onSuccess).toHaveBeenCalledWith('My Project', 'proj-uuid-1');
  });

  it('shows safe error and preserves values on failure', async () => {
    const user = userEvent.setup();
    createProject.mockRejectedValue({ message: 'Server error' });
    const onSuccess = vi.fn();

    render(<AddProjectModal weekId="33333333-3333-3333-3333-333333333333" onClose={vi.fn()} onSuccess={onSuccess} />);

    await user.type(screen.getByPlaceholderText('Enter project name........'), 'My Project');
    await user.type(screen.getByPlaceholderText('Briefly explain the main goal of the project........'), 'Build a real app');
    await user.type(screen.getByPlaceholderText("Write a brief overview of project's goals and scope"), 'This brief is long enough');
    const dates = document.querySelectorAll('input[type="date"]');
    await user.type(dates[0] as HTMLInputElement, '2030-12-10');
    await user.type(dates[1] as HTMLInputElement, '2030-12-20');
    await user.click(screen.getByRole('button', { name: /save project/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Server error'));
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('My Project')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Build a real app')).toBeInTheDocument();
  });
});
