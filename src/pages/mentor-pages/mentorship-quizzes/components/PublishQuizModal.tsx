import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import { updateQuiz } from '../../../../services/mentorshipsContent/quiz';
import { parseApiError } from '../../../../services/errors';

interface PublishQuizModalProps {
    isOpen: boolean;
    quizId: string | null;
    quizTitle: string;
    onClose: () => void;
    onSuccess: () => void;
}

function toIsoLocalDateTime(value: string): string {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!match) return '';
    const [, date, hh, mm, ss] = match;
    return `${date}T${hh}:${mm}:${ss ?? '00'}`;
}

const PublishQuizModal: React.FC<PublishQuizModalProps> = ({ isOpen, quizId, quizTitle, onClose, onSuccess }) => {
    const [closeAt, setCloseAt] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (isOpen) setCloseAt('');
    }, [isOpen, quizId]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!quizId || submitting) return;

        if (!closeAt) {
            toast.error('Closing date is required when publishing a quiz');
            return;
        }
        const normalizedCloseAt = toIsoLocalDateTime(closeAt);
        if (!normalizedCloseAt || Number.isNaN(new Date(closeAt).getTime())) {
            toast.error('Closing date is invalid');
            return;
        }
        if (new Date(closeAt).getTime() <= Date.now()) {
            toast.error('Closing date must be in the future');
            return;
        }

        try {
            setSubmitting(true);
            await updateQuiz(quizId, { status: 'PUBLISHED', closeAt: normalizedCloseAt });
            toast.success('Quiz published successfully');
            onSuccess();
            onClose();
        } catch (err) {
            toast.error(parseApiError(err).message || 'Failed to publish quiz');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden relative">
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <h3 className="text-xl font-bold text-gray-900">Publish Quiz</h3>
                    <button
                        onClick={onClose}
                        disabled={submitting}
                        className="text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
                        aria-label="Close"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <p className="text-sm text-gray-600">
                        Set a closing date to publish <span className="font-semibold text-gray-900">{quizTitle}</span>.
                    </p>
                    <div>
                        <label htmlFor="publish-quiz-close-at" className="block text-sm font-medium text-gray-700 mb-1">Closing Date &amp; Time</label>
                        <input
                            id="publish-quiz-close-at"
                            type="datetime-local"
                            value={closeAt}
                            onChange={(e) => setCloseAt(e.target.value)}
                            className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none focus:border-blue-500 transition-colors"
                            required
                        />
                        <p className="mt-1 text-xs text-gray-500">Must be a future date and time.</p>
                    </div>

                    <div className="pt-2 flex items-center justify-end gap-3">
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
                            disabled={submitting}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-[var(--primary-dark)] rounded-lg transition-colors disabled:opacity-50"
                        >
                            {submitting ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                    Publishing...
                                </>
                            ) : (
                                'Publish'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default PublishQuizModal;
