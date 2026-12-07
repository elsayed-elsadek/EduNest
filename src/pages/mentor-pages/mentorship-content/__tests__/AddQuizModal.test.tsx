import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const createQuiz = vi.fn();
const updateQuiz = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) },
}));
vi.mock('../../../../services/mentorshipsContent', () => ({
  createQuiz: (...a: unknown[]) => createQuiz(...a),
  updateQuiz: (...a: unknown[]) => updateQuiz(...a),
}));
vi.mock('../../../../services/errors', () => ({
  parseApiError: (err: unknown) => ({ message: (err as { message?: string })?.message || 'Safe error' }),
}));
vi.mock('../components/ModalOverlay', () => ({
  default: ({ children, title }: { children: React.ReactNode; title: string }) => <div><h2>{title}</h2>{children}</div>,
}));

import AddQuizModal from '../components/AddQuizModal';

describe('AddQuizModal (Q2)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('defaults to DRAFT and creates draft without closeAt, propagates real id', async () => {
    const user = userEvent.setup();
    createQuiz.mockResolvedValue({ id: 'quiz-uuid-1', title: 'My Quiz', status: 'DRAFT' });
    const onSuccess = vi.fn();

    render(<AddQuizModal weekId="week-uuid-1" onClose={vi.fn()} onSuccess={onSuccess} />);

    expect((screen.getByLabelText('* STATUS') as HTMLSelectElement).value).toBe('DRAFT');
    expect(screen.queryByLabelText('* CLOSING DATE & TIME')).not.toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Enter quiz name ......'), 'My Quiz');
    await user.type(screen.getByPlaceholderText('Enter quiz description ......'), 'Quiz desc');
    const duration = screen.getByPlaceholderText('Set time duration');
    await user.clear(duration);
    await user.type(duration, '15');
    // ensure controlled value is 15
    fireEvent.change(duration, { target: { value: '15' } });
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(createQuiz).toHaveBeenCalled());
    expect(createQuiz).toHaveBeenCalledWith({
      weekId: 'week-uuid-1',
      title: 'My Quiz',
      description: 'Quiz desc',
      durationMinutes: 15,
      status: 'DRAFT',
    });
    expect(onSuccess).toHaveBeenCalledWith('My Quiz', 'quiz-uuid-1', 'DRAFT');
  });

  it('requires closeAt for PUBLISHED and rejects invalid/past closeAt', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const { container } = render(<AddQuizModal weekId="week-uuid-1" onClose={vi.fn()} onSuccess={onSuccess} />);
    const form = container.querySelector('form') as HTMLFormElement;

    await user.type(screen.getByPlaceholderText('Enter quiz name ......'), 'My Quiz');
    await user.type(screen.getByPlaceholderText('Enter quiz description ......'), 'Quiz desc');
    await user.selectOptions(screen.getByLabelText('* STATUS'), 'PUBLISHED');

    const closeAt = screen.getByLabelText('* CLOSING DATE & TIME') as HTMLInputElement;
    expect(closeAt).toBeInTheDocument();

    // missing closeAt
    fireEvent.submit(form);
    expect(createQuiz).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Closing date is required when publishing a quiz');

    // past closeAt
    fireEvent.change(closeAt, { target: { value: '2000-01-01T10:00' } });
    fireEvent.submit(form);
    expect(createQuiz).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Closing date must be in the future');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('sends future closeAt for PUBLISHED and propagates real id', async () => {
    const user = userEvent.setup();
    createQuiz.mockResolvedValue({ id: 'quiz-uuid-2', title: 'Pub Quiz', status: 'PUBLISHED' });
    const onSuccess = vi.fn();
    render(<AddQuizModal weekId="week-uuid-1" onClose={vi.fn()} onSuccess={onSuccess} />);

    await user.type(screen.getByPlaceholderText('Enter quiz name ......'), 'Pub Quiz');
    await user.type(screen.getByPlaceholderText('Enter quiz description ......'), 'Quiz desc');
    await user.selectOptions(screen.getByLabelText('* STATUS'), 'PUBLISHED');
    fireEvent.change(screen.getByLabelText('* CLOSING DATE & TIME'), { target: { value: '2099-12-10T10:30' } });
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(createQuiz).toHaveBeenCalled());
    expect(createQuiz).toHaveBeenCalledWith({
      weekId: 'week-uuid-1',
      title: 'Pub Quiz',
      description: 'Quiz desc',
      durationMinutes: 10,
      status: 'PUBLISHED',
      closeAt: '2099-12-10T10:30:00',
    });
    expect(onSuccess).toHaveBeenCalledWith('Pub Quiz', 'quiz-uuid-2', 'PUBLISHED');
  });

  it('preserves input and does not call success on API failure', async () => {
    const user = userEvent.setup();
    createQuiz.mockRejectedValue({ message: 'Server error' });
    const onSuccess = vi.fn();
    render(<AddQuizModal weekId="week-uuid-1" onClose={vi.fn()} onSuccess={onSuccess} />);

    await user.type(screen.getByPlaceholderText('Enter quiz name ......'), 'My Quiz');
    await user.type(screen.getByPlaceholderText('Enter quiz description ......'), 'Quiz desc');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Server error'));
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('My Quiz')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Quiz desc')).toBeInTheDocument();
  });
});
