import { useState, type FC, useEffect } from 'react';
import toast from 'react-hot-toast';
import { createQuiz, updateQuiz, type UpdateQuizPayload } from '../../../../services/mentorshipsContent';
import ModalOverlay from './ModalOverlay';
import type { ContentItem } from '../types';
import { parseApiError } from '../../../../services/errors';

interface AddQuizModalProps {
  weekId: string | null;
  editingItem?: ContentItem | null;
  onClose: () => void;
  onSuccess: (title: string, id?: number | string, status?: 'DRAFT' | 'PUBLISHED') => void;
}

function toLocalDateTimeString(value: string): string {
  // datetime-local gives YYYY-MM-DDTHH:mm (or with seconds). Backend Quiz DTO expects LocalDateTime.
  // Swagger documents format date-time; existing live-session payload uses ISO local "YYYY-MM-DDTHH:mm:ss".
  const match = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return '';
  const [, date, hh, mm, ss] = match;
  return `${date}T${hh}:${mm}:${ss ?? '00'}`;
}

const AddQuizModal: FC<AddQuizModalProps> = ({ weekId, editingItem, onClose, onSuccess }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED'>('DRAFT');
  const [closeAt, setCloseAt] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingItem) {
      setTitle(editingItem.title || '');
    }
  }, [editingItem]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    if (!weekId || !trimmedTitle) {
      toast.error('Enter quiz title');
      return;
    }
    if (!trimmedDescription) {
      toast.error('Quiz description is required');
      return;
    }
    if (!Number.isFinite(durationMinutes) || durationMinutes < 1) {
      toast.error('Duration must be at least 1 minute');
      return;
    }

    const normalizedCloseAt = toLocalDateTimeString(closeAt);
    if (status === 'PUBLISHED') {
      if (!closeAt) {
        toast.error('Closing date is required when publishing a quiz');
        return;
      }
      if (!normalizedCloseAt || Number.isNaN(new Date(closeAt).getTime())) {
        toast.error('Closing date is invalid');
        return;
      }
      if (new Date(closeAt).getTime() <= Date.now()) {
        toast.error('Closing date must be in the future');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editingItem && editingItem.id) {
        // Update mode (publish controls handled in a later batch)
        const payload: UpdateQuizPayload = {
          title: trimmedTitle,
          description: trimmedDescription,
          durationMinutes: durationMinutes || 1,
        };
        const updated = await updateQuiz(String(editingItem.id), payload);
        toast.success('Quiz updated successfully');
        onSuccess(updated.title || trimmedTitle, updated.id || editingItem.id);
      } else {
        // Create mode
        const created = await createQuiz({
          weekId: String(weekId),
          title: trimmedTitle,
          description: trimmedDescription,
          durationMinutes: durationMinutes || 1,
          status,
          ...(status === 'PUBLISHED' ? { closeAt: normalizedCloseAt } : {}),
        });
        const createdId = created?.id ? String(created.id) : '';
        if (!createdId) {
          throw new Error('Quiz was created but the response did not include an ID.');
        }
        toast.success('Quiz created successfully');
        onSuccess(created.title || trimmedTitle, createdId, created.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT');
      }
    } catch (err) {
      toast.error(parseApiError(err).message || 'Failed to save quiz');
    } finally {
      setSubmitting(false);
    }
  };

  const isEditing = !!editingItem?.id;

  return (
    <ModalOverlay onClose={onClose} title={isEditing ? 'Edit Quiz' : 'Create Quiz'}>
      <p className="text-sm text-gray-500 mb-4">
        {isEditing ? 'Update quiz details' : 'Add questions and set correct answers'}
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="quiz-title" className="block text-xs font-semibold text-gray-500 mb-1">* QUIZ TITLE</label>
          <input id="quiz-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            placeholder="Enter quiz name ......"
            maxLength={50}
            required
          />
        </div>
        <div>
          <label htmlFor="quiz-description" className="block text-xs font-semibold text-gray-500 mb-1">QUIZ DESCRIPTION</label>
          <textarea id="quiz-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            placeholder="Enter quiz description ......"
            required
          />
        </div>
        <div>
          <label htmlFor="quiz-duration" className="block text-xs font-semibold text-gray-500 mb-1">* TIME DURATION (minutes)</label>
          <input id="quiz-duration"
            type="number"
            min={1}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value) || 1)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            placeholder="Set time duration"
            required
          />
        </div>
        {!isEditing && (
          <>
            <div>
              <label htmlFor="quiz-status" className="block text-xs font-semibold text-gray-500 mb-1">* STATUS</label>
              <select
                id="quiz-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'PUBLISHED')}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)] bg-white"
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </select>
            </div>
            {status === 'PUBLISHED' && (
              <div>
                <label htmlFor="quiz-close-at" className="block text-xs font-semibold text-gray-500 mb-1">* CLOSING DATE &amp; TIME</label>
                <input
                  id="quiz-close-at"
                  type="datetime-local"
                  value={closeAt}
                  onChange={(e) => setCloseAt(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
                  required
                />
                <p className="mt-1 text-xs text-gray-500">Required when publishing. Must be in the future.</p>
              </div>
            )}
          </>
        )}
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 font-medium">
            {isEditing ? 'Cancel' : 'Cancel'}
          </button>
          <button type="submit" disabled={submitting} className="flex-1 py-2.5 rounded-xl bg-primary text-white font-medium disabled:opacity-60">
            {submitting ? 'Saving...' : isEditing ? 'Update Quiz' : 'Save'}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
};

export default AddQuizModal;
