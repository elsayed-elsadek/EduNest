import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const createLecture = vi.fn();
const getLectureById = vi.fn();
const updateLecture = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) },
}));
vi.mock('../../../../services/mentorshipsContent', () => ({
  createLecture: (...a: unknown[]) => createLecture(...a),
  getLectureById: (...a: unknown[]) => getLectureById(...a),
  updateLecture: (...a: unknown[]) => updateLecture(...a),
}));
vi.mock('../../../../services/errors', () => ({
  parseApiError: (err: unknown) => ({ message: (err as { message?: string })?.message || 'Request failed' }),
}));

import AddLectureModal from '../components/AddLectureModal';

describe('AddLectureModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates lecture using real response id and url', async () => {
    const user = userEvent.setup();
    createLecture.mockResolvedValue({ id: 'lec-uuid-1', title: 'Intro', lectureUrl: 'https://video.example/1' });
    const onSuccess = vi.fn();

    render(<AddLectureModal weekId="week-1" onClose={vi.fn()} onSuccess={onSuccess} />);

    await user.type(screen.getByLabelText('* LECTURE NAME'), 'Intro');
    await user.type(screen.getByLabelText('* VIDEO SOURCE'), 'https://video.example/1');
    await user.click(screen.getByRole('button', { name: /save lecture/i }));

    await waitFor(() => expect(createLecture).toHaveBeenCalledWith({
      weekId: 'week-1',
      title: 'Intro',
      lectureUrl: 'https://video.example/1',
    }));
    expect(onSuccess).toHaveBeenCalledWith('Intro', 'lec-uuid-1', 'https://video.example/1');
  });

  it('does not call onSuccess when create response has no id', async () => {
    const user = userEvent.setup();
    createLecture.mockResolvedValue({ id: '', title: 'Intro', lectureUrl: 'https://video.example/1' });
    const onSuccess = vi.fn();

    render(<AddLectureModal weekId="week-1" onClose={vi.fn()} onSuccess={onSuccess} />);
    await user.type(screen.getByLabelText('* LECTURE NAME'), 'Intro');
    await user.type(screen.getByLabelText('* VIDEO SOURCE'), 'https://video.example/1');
    await user.click(screen.getByRole('button', { name: /save lecture/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('fetches lecture details on edit and prefills title/url', async () => {
    getLectureById.mockResolvedValue({ id: 'lec-1', title: 'Fetched Title', lectureUrl: 'https://video.example/fetched' });
    render(<AddLectureModal weekId="week-1" editingItem={{ id: 'lec-1', title: 'Old', type: 'lecture' }} onClose={vi.fn()} onSuccess={vi.fn()} />);

    expect(screen.getByRole('status')).toHaveTextContent(/loading lecture details/i);
    await waitFor(() => expect(getLectureById).toHaveBeenCalledWith('lec-1'));
    await waitFor(() => expect(screen.getByDisplayValue('Fetched Title')).toBeInTheDocument());
    expect(screen.getByDisplayValue('https://video.example/fetched')).toBeInTheDocument();
  });

  it('blocks submit while details loading and shows safe error on failure', async () => {
    let resolve!: (v: unknown) => void;
    getLectureById.mockReturnValue(new Promise((r) => { resolve = r; }));
    const { rerender } = render(<AddLectureModal weekId="week-1" editingItem={{ id: 'lec-1', title: 'Old', type: 'lecture' }} onClose={vi.fn()} onSuccess={vi.fn()} />);

    const submit = screen.getByRole('button', { name: /update lecture/i });
    expect(submit).toBeDisabled();
    resolve({ id: 'lec-1', title: 'Fetched', lectureUrl: 'https://video.example/fetched' });
    await waitFor(() => expect(submit).not.toBeDisabled());

    getLectureById.mockRejectedValueOnce({ message: 'No access' });
    rerender(<AddLectureModal weekId="week-1" editingItem={{ id: 'lec-2', title: 'Old2', type: 'lecture' }} onClose={vi.fn()} onSuccess={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No access'));
    expect(screen.getByRole('button', { name: /update lecture/i })).toBeDisabled();
  });

  it('prevents stale detail response from overwriting current lecture', async () => {
    let resolveFirst!: (v: unknown) => void;
    getLectureById.mockImplementation((id: string) => {
      if (id === 'lec-1') return new Promise((r) => { resolveFirst = r; });
      return Promise.resolve({ id: 'lec-2', title: 'Second', lectureUrl: 'https://video.example/2' });
    });

    const { rerender } = render(<AddLectureModal weekId="week-1" editingItem={{ id: 'lec-1', title: 'Old1', type: 'lecture' }} onClose={vi.fn()} onSuccess={vi.fn()} />);
    rerender(<AddLectureModal weekId="week-1" editingItem={{ id: 'lec-2', title: 'Old2', type: 'lecture' }} onClose={vi.fn()} onSuccess={vi.fn()} />);

    await waitFor(() => expect(screen.getByDisplayValue('Second')).toBeInTheDocument());
    resolveFirst({ id: 'lec-1', title: 'First Late', lectureUrl: 'https://video.example/1' });
    await waitFor(() => expect(screen.getByDisplayValue('Second')).toBeInTheDocument());
    expect(screen.queryByDisplayValue('First Late')).not.toBeInTheDocument();
  });

  it('updates lecture with correct payload and preserves url', async () => {
    const user = userEvent.setup();
    getLectureById.mockResolvedValue({ id: 'lec-1', title: 'Fetched Title', lectureUrl: 'https://video.example/fetched' });
    updateLecture.mockResolvedValue({ id: 'lec-1', title: 'Updated', lectureUrl: 'https://video.example/updated' });
    const onSuccess = vi.fn();

    render(<AddLectureModal weekId="week-1" editingItem={{ id: 'lec-1', title: 'Old', type: 'lecture' }} onClose={vi.fn()} onSuccess={onSuccess} />);
    await waitFor(() => expect(screen.getByDisplayValue('Fetched Title')).toBeInTheDocument());

    await user.clear(screen.getByLabelText('* LECTURE NAME'));
    await user.type(screen.getByLabelText('* LECTURE NAME'), 'Updated');
    await user.clear(screen.getByLabelText('* VIDEO SOURCE'));
    await user.type(screen.getByLabelText('* VIDEO SOURCE'), 'https://video.example/updated');
    await user.click(screen.getByRole('button', { name: /update lecture/i }));

    await waitFor(() => expect(updateLecture).toHaveBeenCalledWith('lec-1', {
      title: 'Updated',
      lectureUrl: 'https://video.example/updated',
    }));
    expect(onSuccess).toHaveBeenCalledWith('Updated', 'lec-1', 'https://video.example/updated');
  });
});
