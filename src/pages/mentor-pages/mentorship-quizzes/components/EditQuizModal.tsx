import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getQuizDetails, updateQuiz } from '../../../../services/mentorshipsContent/quiz';
import type { QuizStatus, UpdateQuizPayload } from '../../../../services/mentorshipsContent/quiz';
import toast from 'react-hot-toast';
import { parseApiError } from '../../../../services/errors';

interface EditQuizModalProps {
    isOpen: boolean;
    onClose: () => void;
    quizId: string | null;
    onSuccess: () => void;
}

function toDateTimeLocalValue(value: string | null | undefined): string {
    if (typeof value !== 'string' || !value.trim()) return '';
    const normalized = value.trim().replace(' ', 'T');
    const match = normalized.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::\d{2})?/);
    return match ? match[1] : '';
}

function toIsoLocalDateTime(value: string): string {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!match) return '';
    const [, date, hh, mm, ss] = match;
    return `${date}T${hh}:${mm}:${ss ?? '00'}`;
}

const EditQuizModal: React.FC<EditQuizModalProps> = ({ isOpen, onClose, quizId, onSuccess }) => {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [durationMinutes, setDurationMinutes] = useState(15);
    const [status, setStatus] = useState<QuizStatus>('DRAFT');
    const [originalStatus, setOriginalStatus] = useState<QuizStatus>('DRAFT');
    const [closeAt, setCloseAt] = useState('');

    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!isOpen || !quizId) return;

        let active = true;
        const fetchDetails = async () => {
            try {
                setLoading(true);
                const data = await getQuizDetails(quizId);
                if (active) {
                    setTitle(data.title || '');
                    setDescription(data.description || '');
                    setDurationMinutes(data.durationMinutes || 15);
                    const nextStatus: QuizStatus = data.status === 'PUBLISHED' || data.status === 'CLOSED' ? data.status : 'DRAFT';
                    setStatus(nextStatus);
                    setOriginalStatus(nextStatus);
                    setCloseAt(toDateTimeLocalValue(data.closeAt));
                }
            } catch (err) {
                if (active) {
                    toast.error(parseApiError(err).message || 'Failed to load quiz details');
                    onClose();
                }
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchDetails();

        return () => {
            active = false;
        };
    }, [isOpen, quizId, onClose]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!quizId || loading || submitting) return;
        if (originalStatus !== 'DRAFT') return;

        const trimmedTitle = title.trim();
        const trimmedDescription = description.trim();
        if (!trimmedTitle) {
            toast.error('Quiz title is required');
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

        const normalizedCloseAt = toIsoLocalDateTime(closeAt);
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
        } else if (closeAt && (!normalizedCloseAt || Number.isNaN(new Date(closeAt).getTime()))) {
            toast.error('Closing date is invalid');
            return;
        }

        try {
            setSubmitting(true);
            const payload: UpdateQuizPayload = {
                title: trimmedTitle,
                description: trimmedDescription,
                durationMinutes,
                status: status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
                ...(normalizedCloseAt ? { closeAt: normalizedCloseAt } : {}),
            };
            await updateQuiz(quizId, payload);
            toast.success(status === 'PUBLISHED' ? 'Quiz published successfully' : 'Quiz updated successfully');
            onSuccess();
            onClose();
        } catch (err) {
            toast.error(parseApiError(err).message || 'Failed to update quiz');
        } finally {
            setSubmitting(false);
        }
    };

    if (!isOpen) return null;

    const isReadOnly = originalStatus !== 'DRAFT';
    const isPublishing = status === 'PUBLISHED' && originalStatus === 'DRAFT';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden relative">
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <h3 className="text-xl font-bold text-gray-900">Edit Quiz</h3>
                    <button
                        onClick={onClose}
                        disabled={submitting}
                        className="text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
                        aria-label="Close"
                    >
                        <X size={20} />
                    </button>
                </div>

                {loading ? (
                    <div className="p-12 flex justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 space-y-4">
                        {isReadOnly && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                                This quiz is {originalStatus.toLowerCase()} and cannot be edited.
                            </div>
                        )}
                        <div>
                            <label htmlFor="edit-quiz-title" className="block text-sm font-medium text-gray-700 mb-1">Quiz Title</label>
                            <input
                                id="edit-quiz-title"
                                required
                                type="text"
                                value={title}
                                maxLength={50}
                                onChange={e => setTitle(e.target.value)}
                                disabled={isReadOnly}
                                className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none focus:border-blue-500 transition-colors disabled:bg-gray-50"
                            />
                        </div>

                        <div>
                            <label htmlFor="edit-quiz-description" className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                            <textarea
                                id="edit-quiz-description"
                                value={description}
                                onChange={e => setDescription(e.target.value)}
                                rows={3}
                                maxLength={150}
                                disabled={isReadOnly}
                                className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none focus:border-blue-500 transition-colors resize-none disabled:bg-gray-50"
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="edit-quiz-duration" className="block text-sm font-medium text-gray-700 mb-1">Duration (minutes)</label>
                                <input
                                    id="edit-quiz-duration"
                                    required
                                    type="number"
                                    max="9999"
                                    min="1"
                                    value={durationMinutes}
                                    onChange={e => setDurationMinutes(parseInt(e.target.value, 10) || 1)}
                                    disabled={isReadOnly}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none focus:border-blue-500 transition-colors disabled:bg-gray-50"
                                />
                            </div>
                            <div>
                                <label htmlFor="edit-quiz-status" className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                                <select
                                    id="edit-quiz-status"
                                    value={status}
                                    onChange={e => setStatus(e.target.value as QuizStatus)}
                                    disabled={isReadOnly}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none focus:border-blue-500 transition-colors bg-white disabled:bg-gray-50"
                                >
                                    <option value="DRAFT">Draft</option>
                                    <option value="PUBLISHED">Published</option>
                                    {originalStatus === 'CLOSED' && <option value="CLOSED">Closed</option>}
                                </select>
                            </div>
                        </div>

                        {originalStatus === 'DRAFT' && (
                            <div>
                                <label htmlFor="edit-quiz-close-at" className="block text-sm font-medium text-gray-700 mb-1">
                                    Closing Date &amp; Time {isPublishing ? '(required to publish)' : '(optional)'}
                                </label>
                                <input
                                    id="edit-quiz-close-at"
                                    type="datetime-local"
                                    value={closeAt}
                                    onChange={e => setCloseAt(e.target.value)}
                                    required={isPublishing}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none focus:border-blue-500 transition-colors"
                                />
                                <p className="mt-1 text-xs text-gray-500">
                                    {isPublishing ? 'Must be in the future when publishing.' : 'Set a future closing date if you plan to publish this quiz.'}
                                </p>
                            </div>
                        )}

                        <div className="pt-4 flex items-center justify-end gap-3 border-t border-gray-100 mt-6">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={submitting}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitting || loading || isReadOnly}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-[var(--primary-dark)] rounded-lg transition-colors disabled:opacity-50"
                            >
                                {submitting ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    isPublishing ? 'Publish Quiz' : 'Save Changes'
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default EditQuizModal;

