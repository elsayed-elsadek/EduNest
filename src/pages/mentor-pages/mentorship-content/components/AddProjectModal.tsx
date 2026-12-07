import { useState, type FC, useEffect } from 'react';
import toast from 'react-hot-toast';
import { createProject, updateProject, type UpdateProjectPayload } from '../../../../services/mentorshipsContent';
import { formatDateTimeLocal } from '../../../../utils/helpers';
import ModalOverlay from './ModalOverlay';
import type { ContentItem } from '../types';
import logger from '../../../../utils/logger';
import { validateUpload, getAcceptAttribute } from '../../../../utils/uploadValidation';
import { parseApiError } from '../../../../services/errors';

interface AddProjectModalProps {
  weekId: string | null;
  editingItem?: ContentItem | null;
  onClose: () => void;
  onSuccess: (title: string, id?: number | string) => void;
}

const AddProjectModal: FC<AddProjectModalProps> = ({ weekId, editingItem, onClose, onSuccess }) => {
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState('');
  const [brief, setBrief] = useState('');
  const [descriptionUrl, setDescriptionUrl] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [points, setPoints] = useState(100);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingItem) {
      setTitle(editingItem.title || '');
    }
  }, [editingItem]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedGoal = goal.trim();
    const trimmedBrief = brief.trim();
    const trimmedDescriptionUrl = descriptionUrl.trim();

    if (!weekId || !trimmedTitle || !trimmedGoal || !trimmedBrief || !startAt || !endAt) {
      toast.error('Please fill required fields');
      return;
    }
    if (trimmedTitle.length < 3 || trimmedTitle.length > 150) {
      toast.error('Project name must be between 3 and 150 characters');
      return;
    }
    if (trimmedGoal.length < 5 || trimmedGoal.length > 255) {
      toast.error('Project goal must be between 5 and 255 characters');
      return;
    }
    if (trimmedBrief.length < 10 || trimmedBrief.length > 10000) {
      toast.error('Project brief must be between 10 and 10000 characters');
      return;
    }
    if (!Number.isFinite(points) || points < 1 || points > 1000) {
      toast.error('Total points must be between 1 and 1000');
      return;
    }
    const formattedStartAt = formatDateTimeLocal(startAt);
    const formattedEndAt = formatDateTimeLocal(endAt);
    if (new Date(endAt).getTime() < new Date(startAt).getTime()) {
      toast.error('End date must be after start date');
      return;
    }
    if (attachmentFile) {
      const validation = validateUpload(attachmentFile, 'project-attachment');
      if (!validation.valid) {
        toast.error(validation.error ?? 'Invalid file.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editingItem && editingItem.id) {
        // Update mode
        const payload: UpdateProjectPayload = {
          title: trimmedTitle,
          goal: trimmedGoal,
          brief: trimmedBrief,
          descriptionUrl: trimmedDescriptionUrl || undefined,
          startAt: formattedStartAt,
          endAt: formattedEndAt,
          points,
        };
        await updateProject(String(editingItem.id), payload, attachmentFile || undefined);
        toast.success('Project updated successfully');
        onSuccess(trimmedTitle, editingItem.id);
      } else {
        // Create mode
        const created = await createProject({
          weekId,
          title: trimmedTitle,
          goal: trimmedGoal,
          brief: trimmedBrief,
          descriptionUrl: trimmedDescriptionUrl || undefined,
          startAt: formattedStartAt,
          endAt: formattedEndAt,
          points,
          status: 'DRAFT',
        }, attachmentFile || undefined);

        const createdId = created?.id ? String(created.id) : '';
        if (!createdId) {
          throw new Error('Project was created but the response did not include an ID.');
        }

        toast.success('Project added successfully');
        onSuccess(created.title || trimmedTitle, createdId);
      }
    } catch (err) {
      logger.error('Project save error', err);
      toast.error(parseApiError(err).message || 'Failed to save project');
    } finally {
      setSubmitting(false);
    }
  };

  const isEditing = !!editingItem?.id;

  return (
    <ModalOverlay onClose={onClose} title={isEditing ? 'Edit Project' : 'Add Project'}>
      <p className="text-sm text-gray-500 mb-4">
        {isEditing ? 'Update project info below.' : 'Please add project info below.'}
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="project-title" className="block text-xs font-semibold text-gray-500 mb-1">* PROJECT NAME</label>
          <input id="project-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            placeholder="Enter project name........"
            maxLength={150}
            required
          />
        </div>
        <div>
          <label htmlFor="project-goal" className="block text-xs font-semibold text-gray-500 mb-1">* PROJECT GOAL</label>
          <input id="project-goal"
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            placeholder="Briefly explain the main goal of the project........"
            maxLength={255}
            required
          />
        </div>
        <div>
          <label htmlFor="project-brief" className="block text-xs font-semibold text-gray-500 mb-1">* PROJECT BRIEF</label>
          <input id="project-brief"
            type="text"
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            placeholder="Write a brief overview of project's goals and scope"
            maxLength={10000}
            required
          />
        </div>
        <div>
          <label htmlFor="project-description-url" className="block text-xs font-semibold text-gray-500 mb-1">PROJECT DESCRIPTION LINK OR ATTACHMENT</label>
          <div className="space-y-2">
            <input id="project-description-url"
              type="url"
              value={descriptionUrl}
              onChange={(e) => {
                setDescriptionUrl(e.target.value);
                if (e.target.value) setAttachmentFile(null);
              }}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
              placeholder="Paste PDF/Google Docs link......"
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
                      const result = validateUpload(file, 'project-attachment');
                      if (!result.valid) {
                        toast.error(result.error ?? 'Invalid file.');
                        e.target.value = '';
                        return;
                      }
                      setAttachmentFile(file);
                      setDescriptionUrl('');
                    }
                  }}
                  className="hidden"
                  accept={getAcceptAttribute('project-attachment')}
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
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="project-start-date" className="block text-xs font-semibold text-gray-500 mb-1">* START DATE</label>
            <input id="project-start-date"
              type="date"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
              required
            />
          </div>
          <div>
            <label htmlFor="project-end-date" className="block text-xs font-semibold text-gray-500 mb-1">* END DATE</label>
            <input id="project-end-date"
              type="date"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
              required
            />
          </div>
        </div>
        <div>
          <label htmlFor="project-points" className="block text-xs font-semibold text-gray-500 mb-1">* TOTAL POINTS</label>
          <input id="project-points"
            type="number"
            min={1}
            max={1000}
            value={points}
            onChange={(e) => setPoints(Number(e.target.value) || 0)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            placeholder="Set total points"
            required
          />
        </div>
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 font-medium">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="flex-1 py-2.5 rounded-xl bg-primary text-white font-medium disabled:opacity-60">
            {submitting ? 'Saving...' : isEditing ? 'Update Project' : 'Save Project'}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
};

export default AddProjectModal;
