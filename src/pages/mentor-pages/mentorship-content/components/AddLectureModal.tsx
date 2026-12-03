import { useState, type FC, useEffect } from 'react';
import toast from 'react-hot-toast';
import { createLecture, updateLecture, type UpdateLecturePayload } from '../../../../services/mentorshipsContent';
import ModalOverlay from './ModalOverlay';
import { fetchLecture } from '../../../../services/student-roleService/lecture.api';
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

  useEffect(() => {
    if (editingItem) {
      setTitle(editingItem.title || '');
      // If the editing item includes a lecture URL, populate the field
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const existing = (editingItem as any).lectureUrl;
      if (existing) {
        setLectureUrl(existing);
      } else if (editingItem.id) {
        // fetch lecture details from API if available
        void (async () => {
          try {
            const data = await fetchLecture(String(editingItem.id));
            const url = data?.apiResponse?.lecture?.lectureUrl;
            if (url) setLectureUrl(url);
          } catch (error) {
            // don't block editing on fetch failure
            void error;
          }
        })();
      } else {
        setLectureUrl('');
      }
    }
  }, [editingItem]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weekId || !title.trim() || !lectureUrl.trim()) {
      toast.error('Enter lecture name and video URL');
      return;
    }
    setSubmitting(true);
    try {
        if (editingItem && editingItem.id) {
        // Update mode
        const payload: UpdateLecturePayload = {
          title: title.trim(),
          lectureUrl: lectureUrl.trim(),
        };
        await updateLecture(String(editingItem.id), payload);
        toast.success('Lecture updated successfully');
        onSuccess(title.trim(), editingItem.id, lectureUrl.trim());
      } else {
        // Create mode
        await createLecture({ weekId: String(weekId), title: title.trim(), lectureUrl: lectureUrl.trim() });
        toast.success('Lecture added successfully');
        onSuccess(title.trim(), undefined, lectureUrl.trim());
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save lecture');
    } finally {
      setSubmitting(false);
    }
  };

  const isEditing = !!editingItem?.id;

  return (
    <ModalOverlay onClose={onClose} title={isEditing ? 'Edit Lecture' : 'Add Lecture File'}>
      <p className="text-sm text-gray-500 mb-4">
        {isEditing ? 'Update lesson content' : 'Add lesson content below.'}
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">* LECTURE NAME</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)] focus:border-transparent"
            placeholder="Enter lecture name..."
            maxLength={50}
            required
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">* VIDEO SOURCE</label>
          <input
            type="url"
            value={lectureUrl}
            onChange={(e) => setLectureUrl(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)] focus:border-transparent"
            placeholder="Enter link of video"
            required
          />
        </div>
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 font-medium">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="flex-1 py-2.5 rounded-xl bg-primary text-white font-medium disabled:opacity-60">
            {submitting ? 'Saving...' : isEditing ? 'Update Lecture' : 'Save Lecture'}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
};

export default AddLectureModal;



