import { useState, type FC, useEffect } from 'react';
import toast from 'react-hot-toast';
import { createTask as createTaskApi, updateTask, type UpdateTaskPayload } from '../../../../services/mentorshipsContent';
import { formatDateTimeLocal } from '../../../../utils/helpers';
import ModalOverlay from './ModalOverlay';
import type { ContentType, ContentItem } from '../types';
import logger from '../../../../utils/logger';
import { validateUpload, getAcceptAttribute } from '../../../../utils/uploadValidation';
import { parseApiError } from '../../../../services/errors';

interface AddAssignmentModalProps {
  weekId: string | null;
  editingItem?: ContentItem | null;
  onClose: () => void;
  onSuccess: (item: { type: ContentType; title: string; isDraft?: boolean; id?: number | string }, id?: number | string) => void;
}

const AddAssignmentModal: FC<AddAssignmentModalProps> = ({ weekId, editingItem, onClose, onSuccess }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [totalPoints, setTotalPoints] = useState(100);
  const [minPassPoints, setMinPassPoints] = useState(60);
  const [estimatedMinutes, setEstimatedMinutes] = useState<number | ''>('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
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
    const trimmedAttachmentUrl = attachmentUrl.trim();

    if (!weekId) {
      toast.error('Invalid module');
      return;
    }
    if (!trimmedTitle) {
      toast.error('Enter assignment name');
      return;
    }
    if (trimmedTitle.length < 3 || trimmedTitle.length > 150) {
      toast.error('Assignment name must be between 3 and 150 characters');
      return;
    }
    if (!trimmedDescription) {
      toast.error('Description is required');
      return;
    }
    if (trimmedDescription.length < 10 || trimmedDescription.length > 10000) {
      toast.error('Description must be between 10 and 10000 characters');
      return;
    }
    if (!deadline) {
      toast.error('Deadline is required');
      return;
    }
    const dueAt = formatDateTimeLocal(deadline);
    if (!dueAt || Number.isNaN(new Date(deadline).getTime())) {
      toast.error('Deadline is invalid');
      return;
    }
    if (new Date(deadline).getTime() <= Date.now()) {
      toast.error('Deadline must be in the future');
      return;
    }
    if (!Number.isFinite(totalPoints) || totalPoints < 0 || totalPoints > 1000) {
      toast.error('Total points must be between 0 and 1000');
      return;
    }
    if (!Number.isFinite(minPassPoints) || minPassPoints < 0 || minPassPoints > 1000) {
      toast.error('Minimum pass points must be between 0 and 1000');
      return;
    }
    if (minPassPoints > totalPoints) {
      toast.error('Minimum pass points must be less than or equal to total points');
      return;
    }
    const minutes = typeof estimatedMinutes === 'number' ? estimatedMinutes : Number(estimatedMinutes);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 100000) {
      toast.error('Estimated minutes must be between 1 and 100000');
      return;
    }
    if (attachmentFile) {
      const validation = validateUpload(attachmentFile, 'task-attachment');
      if (!validation.valid) {
        toast.error(validation.error ?? 'Invalid file.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editingItem && editingItem.id) {
        // Update mode
        const payload: UpdateTaskPayload = {
          title: trimmedTitle,
          description: trimmedDescription,
          points: totalPoints,
          passPoints: minPassPoints,
          estimatedMinutes: minutes,
          dueAt,
          attachmentUrl: trimmedAttachmentUrl || undefined,
        };
        await updateTask(String(editingItem.id), payload, attachmentFile || undefined);
        toast.success('Assignment updated successfully');
        onSuccess({ type: 'assignment', title: trimmedTitle, isDraft: true, id: editingItem.id });
      } else {
        const created = await createTaskApi({
          title: trimmedTitle,
          weekId,
          description: trimmedDescription,
          points: totalPoints,
          passPoints: minPassPoints,
          estimatedMinutes: minutes,
          dueAt,
          attachmentUrl: trimmedAttachmentUrl || undefined,
          status: 'DRAFT',
        }, attachmentFile || undefined);

        const createdId = created?.id ? String(created.id) : '';
        if (!createdId) {
          throw new Error('Assignment was created but the response did not include an ID.');
        }

        toast.success('Assignment created successfully');
        onSuccess({ type: 'assignment', title: created.title || trimmedTitle, isDraft: true, id: createdId }, createdId);
      }
    } catch (err) {
      logger.error('Assignment save error', err);
      toast.error(parseApiError(err).message || 'Failed to save assignment');
    } finally {
      setSubmitting(false);
    }
  };

  const isEditing = !!editingItem?.id;

  return (
    <ModalOverlay onClose={onClose} title={isEditing ? 'Edit Assignment' : 'Add Assignment'}>
      <p className="text-sm text-gray-500 mb-4">
        {isEditing ? 'Update assignment details' : 'Please add assignment contents below.'}
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="assignment-title" className="block text-xs font-semibold text-gray-500 mb-1">* ASSIGNMENT NAME</label>
          <input id="assignment-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            placeholder="Enter assignment name....."
            maxLength={150}
            required
          />
        </div>
        <div>
          <label htmlFor="assignment-description" className="block text-xs font-semibold text-gray-500 mb-1">* ADD DESCRIPTION</label>
          <textarea id="assignment-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            maxLength={10000}
            placeholder="Enter assignment description......."
            required
          />
        </div>
        <div>
          <label htmlFor="assignment-deadline" className="block text-xs font-semibold text-gray-500 mb-1">* DEADLINE</label>
          <input id="assignment-deadline"
            type="datetime-local"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="assignment-total-points" className="block text-xs font-semibold text-gray-500 mb-1">* TOTAL POINTS</label>
            <input id="assignment-total-points"
              type="number"
              min={0}
              max={1000}
              value={totalPoints}
              onChange={(e) => setTotalPoints(Number(e.target.value) || 0)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
              placeholder="Set total points"
              required
            />
          </div>
          <div>
            <label htmlFor="assignment-pass-points" className="block text-xs font-semibold text-gray-500 mb-1">* MINIMUM PASS POINTS</label>
            <input id="assignment-pass-points"
              type="number"
              min={0}
              max={1000}
              value={minPassPoints}
              onChange={(e) => setMinPassPoints(Number(e.target.value) || 0)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
              placeholder="Set pass points"
              required
            />
          </div>
        </div>
        <div>
          <label htmlFor="assignment-minutes" className="block text-xs font-semibold text-gray-500 mb-1">* ESTIMATED MINUTES</label>
          <input id="assignment-minutes"
            type="number"
            min={1}
            max={100000}
            value={estimatedMinutes}
            onChange={(e) => setEstimatedMinutes(e.target.value ? Number(e.target.value) : '')}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            placeholder="e.g. 120"
            required
          />
        </div>
        <div>
          <label htmlFor="assignment-attachment-url" className="block text-xs font-semibold text-gray-500 mb-1">ATTACHMENT (optional)</label>
          <div className="space-y-2">
            <input id="assignment-attachment-url"
              type="url"
              value={attachmentUrl}
              onChange={(e) => {
                setAttachmentUrl(e.target.value);
                if (e.target.value) setAttachmentFile(null);
              }}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
              placeholder="Link to file (e.g., Google Drive)"
            />
            <div className="flex items-center gap-2">
              <div className="flex-1 h-px bg-gray-200"></div>
              <span className="text-xs text-gray-400">OR</span>
              <div className="flex-1 h-px bg-gray-200"></div>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex-1 cursor-pointer">
                <input
                  type="file"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const result = validateUpload(file, 'task-attachment');
                      if (!result.valid) {
                        toast.error(result.error ?? 'Invalid file.');
                        e.target.value = '';
                        return;
                      }
                      setAttachmentFile(file);
                      setAttachmentUrl('');
                    }
                  }}
                  className="hidden"
                  accept={getAcceptAttribute('task-attachment')}
                />
                <span className="flex items-center justify-center w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100 transition-colors">
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  {attachmentFile ? attachmentFile.name : 'Upload File'}
                </span>
              </label>
              {attachmentFile && (
                <button
                  type="button"
                  onClick={() => setAttachmentFile(null)}
                  className="p-2 text-gray-400 hover:text-red-500"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 font-medium hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 py-2.5 rounded-xl bg-primary text-white font-medium disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEditing ? 'Update Assignment' : 'Save Assignment'}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
};

export default AddAssignmentModal;
