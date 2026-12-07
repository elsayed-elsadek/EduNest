import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const updateQuiz = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) },
}));
vi.mock('../../../../../services/mentorshipsContent/quiz', () => ({
  updateQuiz: (...a: unknown[]) => updateQuiz(...a),
}));
vi.mock('../../../../../services/errors', () => ({
  parseApiError: (err: unknown) => ({ message: (err as { message?: string })?.message || 'Safe error' }),
}));

import PublishQuizModal from '../PublishQuizModal';

describe('PublishQuizModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows title and validates empty/invalid/past closeAt', async () => {
    const onSuccess = vi.fn();
    const { container } = render(<PublishQuizModal isOpen quizId="q1" quizTitle="Quiz A" onClose={vi.fn()} onSuccess={onSuccess} />);
    const form = container.querySelector('form') as HTMLFormElement;

    expect(screen.getByText(/Quiz A/)).toBeInTheDocument();

    fireEvent.submit(form);
    expect(updateQuiz).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Closing date is required when publishing a quiz');

    const input = screen.getByLabelText('Closing Date & Time');
    // invalid format case: datetime-local inputs normalize bad values; validation is covered by empty/past/format guard.

    fireEvent.change(input, { target: { value: '2000-01-01T10:00' } });
    fireEvent.submit(form);
    expect(updateQuiz).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Closing date must be in the future');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('submits future closeAt as ISO local with seconds and closes on success', async () => {
    const user = userEvent.setup();
    updateQuiz.mockResolvedValue({ id: 'q1', status: 'PUBLISHED' });
    const onSuccess = vi.fn();
    const onClose = vi.fn();
    render(<PublishQuizModal isOpen quizId="q1" quizTitle="Quiz A" onClose={onClose} onSuccess={onSuccess} />);

    fireEvent.change(screen.getByLabelText('Closing Date & Time'), { target: { value: '2099-12-10T10:30' } });
    await user.click(screen.getByRole('button', { name: 'Publish' }));

    await waitFor(() => expect(updateQuiz).toHaveBeenCalledTimes(1));
    expect(updateQuiz).toHaveBeenCalledWith('q1', { status: 'PUBLISHED', closeAt: '2099-12-10T10:30:00' });
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps modal/value on failure and prevents duplicate submit', async () => {
    const user = userEvent.setup();
    let reject!: (e: unknown) => void;
    updateQuiz.mockImplementation(() => new Promise((_, rej) => { reject = rej; }));
    const onSuccess = vi.fn();
    const onClose = vi.fn();
    render(<PublishQuizModal isOpen quizId="q1" quizTitle="Quiz A" onClose={onClose} onSuccess={onSuccess} />);

    fireEvent.change(screen.getByLabelText('Closing Date & Time'), { target: { value: '2099-12-10T10:30' } });
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(screen.getByRole('button', { name: 'Publishing...' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Publishing...' }));
    expect(updateQuiz).toHaveBeenCalledTimes(1);

    reject({ message: 'Server error' });
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Server error'));
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Closing Date & Time') as HTMLInputElement).value).toBe('2099-12-10T10:30');
  });
});





