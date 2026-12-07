import { useState, type FC, useEffect } from 'react';
import toast from 'react-hot-toast';
import { createLiveSession, getLiveSessionById, updateLiveSession, type UpdateLiveSessionPayload } from '../../../../services/mentorshipsContent';
import ModalOverlay from './ModalOverlay';
import type { ContentItem } from '../types';
import { parseApiError } from '../../../../services/errors';
import logger from '../../../../utils/logger';

interface ScheduleSessionModalProps {
  weekId: string | null;
  editingItem?: ContentItem | null;
  onClose: () => void;
  onSuccess: (title: string, id?: number | string) => void;
}

function parseLocalDateTime(value: string | undefined | null): { date: string; hour: number; minute: number } | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const normalized = value.trim().replace(' ', 'T');
  const match = normalized.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  if (!match) return null;
  const hour = Number(match[2]);
  const minute = Number(match[3]);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return null;
  return { date: match[1], hour, minute };
}

const ScheduleSessionModal: FC<ScheduleSessionModalProps> = ({ weekId, editingItem, onClose, onSuccess }) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [hour, setHour] = useState(12);
  const [minute, setMinute] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [detailsLoadedFor, setDetailsLoadedFor] = useState<string | null>(null);

  const editingId = editingItem?.id ? String(editingItem.id) : null;
  const isEditing = !!editingId;

  useEffect(() => {
    let cancelled = false;

    if (!isEditing || !editingId) {
      setLoadingDetails(false);
      setDetailsError(null);
      setDetailsLoadedFor(null);
      setTitle(editingItem?.title || '');
      setDate('');
      setHour(12);
      setMinute(0);
      return;
    }

    // Reset stale values when switching to a different session.
    setTitle('');
    setDate('');
    setHour(12);
    setMinute(0);
    setDetailsError(null);
    setDetailsLoadedFor(null);
    setLoadingDetails(true);

    (async () => {
      try {
        const details = await getLiveSessionById(editingId);
        if (cancelled) return;
        const parsed = parseLocalDateTime(details.sessionStartDate);
        setTitle(details.sessionTitle || editingItem?.title || '');
        if (parsed) {
          setDate(parsed.date);
          setHour(parsed.hour);
          setMinute(parsed.minute);
        } else {
          // Do not fabricate current date; require user to pick.
          setDate('');
          setHour(12);
          setMinute(0);
          setDetailsError('Session date/time could not be loaded. Please re-enter the schedule.');
        }
        setDetailsLoadedFor(editingId);
      } catch (err) {
        if (cancelled) return;
        logger.error('Failed to load live session details:', err);
        setDetailsError(parseApiError(err).message || 'Failed to load session details.');
      } finally {
        if (!cancelled) setLoadingDetails(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [editingId, editingItem?.title, isEditing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (weekId === null || !title.trim() || !date) {
      toast.error('Missing required fields');
      return;
    }

    if (isEditing && (loadingDetails || detailsLoadedFor !== editingId)) {
      toast.error('Please wait for session details to load before saving.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing && editingId) {
        const payload: UpdateLiveSessionPayload = {
          title: title.trim(),
          date: date.toString(),
          time: {
            hour: Number(hour),
            minute: Number(minute),
            second: 0,
          },
        };
        await updateLiveSession(String(editingId), payload);
        toast.success('Session updated successfully');
        onSuccess(title.trim(), editingId);
      } else {
        const created = await createLiveSession({
          title: title.trim(),
          date: date.toString(),
          weekId: String(weekId),
          time: {
            hour: Number(hour),
            minute: Number(minute),
            second: 0,
            nano: 0,
          },
        });
        const createdId = created?.sessionId ? String(created.sessionId) : undefined;
        if (!createdId) {
          throw new Error('Session was created but the response did not include an ID.');
        }
        toast.success('Session scheduled successfully');
        onSuccess(created.sessionTitle?.trim() || title.trim(), createdId);
      }
      onClose();
    } catch (err: unknown) {
      const message = parseApiError(err).message || 'Invalid data sent to server';
      toast.error(message);
      logger.error('Live session save error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalOverlay onClose={onClose} title={isEditing ? 'Edit Session' : 'Schedule Session'}>
      <p className="text-sm text-gray-500 mb-4">
        {isEditing ? 'Update session details below.' : 'Set session details below.'}
      </p>
      {isEditing && loadingDetails && (
        <p className="text-sm text-gray-500 mb-4" role="status">Loading session details...</p>
      )}
      {isEditing && detailsError && (
        <p className="text-sm text-red-600 mb-4" role="alert">{detailsError}</p>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="live-session-title" className="block text-xs font-semibold text-gray-500 mb-1">* SESSION TITLE</label>
          <input
            id="live-session-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            placeholder="Enter session title..."
            maxLength={50}
            required
            disabled={isEditing && loadingDetails}
          />
        </div>
        <div>
          <label htmlFor="live-session-date" className="block text-xs font-semibold text-gray-500 mb-1">* DATE</label>
          <input
            id="live-session-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
            required
            disabled={isEditing && loadingDetails}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="live-session-hour" className="block text-xs font-semibold text-gray-500 mb-1">HOUR</label>
            <input
              id="live-session-hour"
              type="number"
              min={0}
              max={23}
              value={hour}
              onChange={(e) => setHour(Number(e.target.value) || 0)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
              disabled={isEditing && loadingDetails}
            />
          </div>
          <div>
            <label htmlFor="live-session-minute" className="block text-xs font-semibold text-gray-500 mb-1">MINUTE</label>
            <input
              id="live-session-minute"
              type="number"
              min={0}
              max={59}
              value={minute}
              onChange={(e) => setMinute(Number(e.target.value) || 0)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--primary-from)]"
              disabled={isEditing && loadingDetails}
            />
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 font-medium">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || (isEditing && (loadingDetails || detailsLoadedFor !== editingId))}
            className="flex-1 py-2.5 rounded-xl bg-[var(--primary-from)] text-white font-medium disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEditing ? 'Update Session' : 'Schedule'}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
};

export default ScheduleSessionModal;

