import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const getQuizDetails = vi.fn();
const updateQuiz = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) },
}));
vi.mock('../../../../../services/mentorshipsContent/quiz', () => ({
  getQuizDetails: (...a: unknown[]) => getQuizDetails(...a),
  updateQuiz: (...a: unknown[]) => updateQuiz(...a),
}));
vi.mock('../../../../../services/errors', () => ({
  parseApiError: (err: unknown) => ({ message: (err as { message?: string })?.message || 'Safe error' }),
}));

import EditQuizModal from '../EditQuizModal';

const baseQuiz = {
  id: 'quiz-1',
  title: 'Draft Quiz',
  description: 'Desc',
  durationMinutes: 20,
  status: 'DRAFT' as const,
  submissions: 0,
  averageScore: 0,
  closeAt: '2026-12-10T09:30:00',
};

describe('EditQuizModal (Q3-B)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads and prefills draft details including closeAt (datetime-local)', async () => {
    getQuizDetails.mockResolvedValue(baseQuiz);
    render(<EditQuizModal isOpen quizId="quiz-1" onClose={vi.fn()} onSuccess={vi.fn()} />);

    expect(await screen.findByDisplayValue('Draft Quiz')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Desc')).toBeInTheDocument();
    expect(screen.getByDisplayValue('20')).toBeInTheDocument();
    expect((screen.getByLabelText('Status') as HTMLSelectElement).value).toBe('DRAFT');
    expect((screen.getByLabelText(/Closing Date & Time/i) as HTMLInputElement).value).toBe('2026-12-10T09:30');
  });

  it('ordinary draft edit does not unintentionally publish', async () => {
    const user = userEvent.setup();
    getQuizDetails.mockResolvedValue(baseQuiz);
    updateQuiz.mockResolvedValue({ ...baseQuiz, title: 'Updated' });
    const onSuccess = vi.fn();

    render(<EditQuizModal isOpen quizId="quiz-1" onClose={vi.fn()} onSuccess={onSuccess} />);

    const title = await screen.findByLabelText('Quiz Title');
    await user.clear(title);
    await user.type(title, 'Updated');
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => expect(updateQuiz).toHaveBeenCalled());
    expect(updateQuiz).toHaveBeenCalledWith('quiz-1', {
      title: 'Updated',
      description: 'Desc',
      durationMinutes: 20,
      status: 'DRAFT',
      closeAt: '2026-12-10T09:30:00',
    });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('rejects publishing without closeAt and rejects past closeAt', async () => {
    const user = userEvent.setup();
    getQuizDetails.mockResolvedValue({ ...baseQuiz, closeAt: null });
    const onSuccess = vi.fn();
    const { container } = render(<EditQuizModal isOpen quizId="quiz-1" onClose={vi.fn()} onSuccess={onSuccess} />);
    await screen.findByDisplayValue('Draft Quiz');
    const form = container.querySelector('form') as HTMLFormElement;

    await user.selectOptions(screen.getByLabelText('Status'), 'PUBLISHED');
    fireEvent.submit(form);
    expect(updateQuiz).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Closing date is required when publishing a quiz');

    fireEvent.change(screen.getByLabelText(/Closing Date & Time/i), { target: { value: '2000-01-01T10:00' } });
    fireEvent.submit(form);
    expect(updateQuiz).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Closing date must be in the future');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('publishes with future closeAt sending status and ISO local closeAt together', async () => {
    const user = userEvent.setup();
    getQuizDetails.mockResolvedValue({ ...baseQuiz, closeAt: null });
    updateQuiz.mockResolvedValue({ ...baseQuiz, status: 'PUBLISHED', closeAt: '2099-12-10T10:30:00' });
    const onSuccess = vi.fn();

    render(<EditQuizModal isOpen quizId="quiz-1" onClose={vi.fn()} onSuccess={onSuccess} />);
    await screen.findByDisplayValue('Draft Quiz');

    await user.selectOptions(screen.getByLabelText('Status'), 'PUBLISHED');
    fireEvent.change(screen.getByLabelText(/Closing Date & Time/i), { target: { value: '2099-12-10T10:30' } });
    await user.click(screen.getByRole('button', { name: 'Publish Quiz' }));

    await waitFor(() => expect(updateQuiz).toHaveBeenCalledTimes(1));
    expect(updateQuiz).toHaveBeenCalledWith('quiz-1', {
      title: 'Draft Quiz',
      description: 'Desc',
      durationMinutes: 20,
      status: 'PUBLISHED',
      closeAt: '2099-12-10T10:30:00',
    });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('API failure preserves entered values and does not call onSuccess', async () => {
    const user = userEvent.setup();
    getQuizDetails.mockResolvedValue(baseQuiz);
    updateQuiz.mockRejectedValue({ message: 'Server error' });
    const onSuccess = vi.fn();

    render(<EditQuizModal isOpen quizId="quiz-1" onClose={vi.fn()} onSuccess={onSuccess} />);
    const title = await screen.findByLabelText('Quiz Title');
    await user.clear(title);
    await user.type(title, 'Changed');
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Server error'));
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('Changed')).toBeInTheDocument();
  });

  it('published and closed quizzes do not expose invalid editing/publishing actions', async () => {
    getQuizDetails.mockResolvedValue({ ...baseQuiz, status: 'PUBLISHED' });
    const { rerender } = render(<EditQuizModal isOpen quizId="quiz-1" onClose={vi.fn()} onSuccess={vi.fn()} />);

    await screen.findByDisplayValue('Draft Quiz');
    expect(screen.getByText(/cannot be edited/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
    expect(screen.queryByLabelText(/Closing Date & Time/i)).not.toBeInTheDocument();
    expect((screen.getByLabelText('Status') as HTMLSelectElement).value).toBe('PUBLISHED');

    getQuizDetails.mockResolvedValue({ ...baseQuiz, status: 'CLOSED' });
    rerender(<EditQuizModal isOpen quizId="quiz-2" onClose={vi.fn()} onSuccess={vi.fn()} />);
    await waitFor(() => expect((screen.getByLabelText('Status') as HTMLSelectElement).value).toBe('CLOSED'));
    expect(screen.getByText(/cannot be edited/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
  });

  it('loading prevents premature submission', async () => {
    let resolve!: (v: unknown) => void;
    getQuizDetails.mockReturnValue(new Promise((r) => { resolve = r; }));
    render(<EditQuizModal isOpen quizId="quiz-1" onClose={vi.fn()} onSuccess={vi.fn()} />);

    expect(screen.queryByRole('button', { name: 'Save Changes' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Quiz Title')).not.toBeInTheDocument();

    resolve(baseQuiz);
    expect(await screen.findByRole('button', { name: 'Save Changes' })).toBeInTheDocument();
  });
});

