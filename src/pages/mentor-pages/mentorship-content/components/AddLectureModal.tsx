import { useState, type FC, useEffect } from 'react';
import toast from 'react-hot-toast';
import { createLecture, getLectureById, updateLecture, type UpdateLecturePayload } from '../../../../services/mentorshipsContent';
import { parseApiError } from '../../../../services/errors';
import ModalOverlay from './ModalOverlay';
import type { ContentItem } from '../types';

interface AddLectureModalProps {
  weekId: string | null;
  editingItem?: ContentItem | null;
  onClose: () => void;
  onSuccess: (title: string, id?: number | string, lectureUrl?: string) => void;
}

const AddLectureModal: FC<AddLectureModalProps> = ({ weekId, editingItem, onClose, onSuccess }) => {
  const [title, setTitle] = useState('');
  const [lectureUrl, setLectureUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [detailsLoadedFor, setDetailsLoadedFor] = useState<string | null>(null);

  const editingId = editingItem?.id ? String(editingItem.id) : null;
  const isEditing = !!editingId;

  useEffect(() => {
    let cancelled = false;
    const item = editingItem;

    if (!isEditing || !editingId) {
      setLoadingDetails(false);
      setDetailsError(null);
      setDetailsLoadedFor(null);
      setTitle(item?.title || '');
      setLectureUrl(item?.lectureUrl || '');
      return;
    }

    const existingUrl = item?.lectureUrl || '';
    const existingTitle = item?.title || '';

    // Reset stale values when switching lectures.
    setTitle(existingTitle);
    setLectureUrl(existingUrl);
    setDetailsError(null);
    setDetailsLoadedFor(existingUrl ? editingId : null);

    // If URL is already known from mapping/state, no fetch needed.
    if (existingUrl) {
      setLoadingDetails(false);
      return;
    }

    setLoadingDetails(true);
    (async () => {
      try {
        const lecture = await getLectureById(editingId);
        if (cancelled) return;
        setTitle(lecture.title || existingTitle);
        setLectureUrl(lecture.lectureUrl || '');
        setDetailsLoadedFor(editingId);
        if (!lecture.lectureUrl) {
          setDetailsError('Lecture URL could not be loaded. Please enter it before saving.');
        }
      } catch (err) {
        if (cancelled) return;
        setDetailsError(parseApiError(err).message || 'Failed to load lecture details.');
      } finally {
        if (!cancelled) setLoadingDetails(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [editingId, editingItem, isEditing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weekId || !title.trim() || !lectureUrl.trim()) {
      toast.error('Enter lecture name and video URL');
      return;
    }
    if (isEditing && (loadingDetails || detailsLoadedFor !== editingId)) {
      toast.error('Please wait for lecture details to load before saving.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing && editingId) {
        const payload: UpdateLecturePayload = {
          title: title.trim(),
          lectureUrl: lectureUrl.trim(),
        };
        const updated = await updateLecture(editingId, payload);
        toast.success('Lecture updated successfully');
        onSuccess(updated.title || title.trim(), editingId, updated.lectureUrl || lectureUrl.trim());
      } else {
        const created = await createLecture({ weekId: String(weekId), title: title.trim(), lectureUrl: lectureUrl.trim() });
        const createdId = created?.id ? String(created.id) : '';
        if (!createdId) {
          throw new Error('Lecture was created but the response did not include an ID.');
        }
        toast.success('Lecture added successfully');
        onSuccess(created.title || title.trim(), createdId, created.lectureUrl || lectureUrl.trim());
      }
    } catch (err) {
      toast.error(parseApiError(err).message || 'Failed to save lecture');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalOverlay onClose={onClose} title={isEditing ? 'Edit Lecture' : 'Add Lecture File'}>
      <p className="text-sm text-gray-500 mb-4">
        {isEditing ? 'Update lesson content' : 'Add lesson content below.'}
      </p>
      {isEditing && loadingDetails && (
        <p className="text-sm text-gray-500 mb-4" role="status">Loading lecture details...</p>
      )}
      {isEditing && detailsError && (
        <p className="text-sm text-red-600 mb-4" role="alert">{detailsError}</p>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="lecture-title" className="block text-xs font-semibold text-gray-500 mb-1">* LECTURE NAME</label>
          <input
            id="lecture-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)] focus:border-transparent"
            placeholder="Enter lecture name..."
            maxLength={50}
            required
            disabled={isEditing && loadingDetails}
          />
        </div>
        <div>
          <label htmlFor="lecture-url" className="block text-xs font-semibold text-gray-500 mb-1">* VIDEO SOURCE</label>
          <input
            id="lecture-url"
            type="url"
            value={lectureUrl}
            onChange={(e) => setLectureUrl(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)] focus:border-transparent"
            placeholder="Enter link of video"
            required
            disabled={isEditing && loadingDetails}
          />
        </div>
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 font-medium">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || (isEditing && (loadingDetails || detailsLoadedFor !== editingId))}
            className="flex-1 py-2.5 rounded-xl bg-primary text-white font-medium disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEditing ? 'Update Lecture' : 'Save Lecture'}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
};

export default AddLectureModal;
