import { FileText, Calendar, Clock, Award, ExternalLink } from 'lucide-react';
import { getAssetUrl } from '../../../../config/env';
import type { StudentTaskDetails } from '../../../../services/student-roleService/submitTask';
import FileViewer from '../../../../components/common/FileViewer';
import { isValidFileResourceId } from '../../../../services/fileApi';
import { isSafeExternalUrl } from '../../../../utils/safeExternalUrl';

interface AssimentDetailsPanelProps {
  taskDetails: StudentTaskDetails;
}

const AssimentDetailsPanel = ({ taskDetails }: AssimentDetailsPanelProps) => {
  // Build URL helper
  const buildUrl = (candidate?: string | null): string => {
    if (!candidate) return '';
    const trimmed = String(candidate).trim();
    if (!trimmed) return '';
    const clean = trimmed.replace(/^\/?app\//, '');
    return getAssetUrl(clean) ?? '';
  };

  // Separate functions for file and link
  const getLinkUrl = () => buildUrl(taskDetails?.attachmentUrl);
  const hasFile = !!taskDetails?.uploadedAttachmentPath;
  const hasLink = !!taskDetails?.attachmentUrl;
  const hasValidTaskId = isValidFileResourceId(taskDetails?.taskId);

  return (
    <div className="bg-white rounded-3xl p-6 shadow-lg">
      <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
        <FileText className="w-5 h-5" />
        Assignment Details
      </h3>

      <div className="space-y-4">
        {/* Description */}
        {taskDetails.description && (
          <div>
            <h4 className="font-semibold text-slate-800 mb-2">Description</h4>
            <p className="text-slate-600 bg-slate-50 p-3 rounded-xl">{taskDetails.description}</p>
          </div>
        )}

        {/* Task Info Grid */}
        <div className="grid grid-cols-1 gap-4">
          {/* Points */}
          {taskDetails.points && (
            <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-xl">
              <Award className="w-4 h-4 text-blue-600" />
              <div>
                <p className="text-sm text-slate-500">Points</p>
                <p className="font-semibold text-blue-800">{taskDetails.points}</p>
              </div>
            </div>
          )}

          {/* Due Date */}
          {taskDetails.dueAt && (
            <div className="flex items-center gap-2 p-3 bg-red-50 rounded-xl">
              <Calendar className="w-4 h-4 text-red-600" />
              <div>
                <p className="text-sm text-slate-500">Due Date</p>
                <p className="font-semibold text-red-800">
                  {new Date(taskDetails.dueAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>
            </div>
          )}

          {/* Estimated Time */}
          {taskDetails.estimatedMinutes && (
            <div className="flex items-center gap-2 p-3 bg-purple-50 rounded-xl">
              <Clock className="w-4 h-4 text-purple-600" />
              <div>
                <p className="text-sm text-slate-500">Estimated Time</p>
                <p className="font-semibold text-purple-800">{taskDetails.estimatedMinutes} minutes</p>
              </div>
            </div>
          )}
        </div>
        
        {/* Resources Section */}
        {(hasFile || hasLink) && (
          <div className="mt-6">
            <h4 className="font-semibold text-slate-800 mb-3">Resources</h4>
            <div className="space-y-3">
              {/* Link Resource */}
              {getLinkUrl() && (
                <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl">
                  <div className="flex items-center gap-2">
                    <ExternalLink className="w-5 h-5 text-amber-600" />
                    <div>
                      <p className="text-sm font-semibold text-slate-800">Resource Link</p>
                      <p className="text-xs text-slate-500">External resource</p>
                    </div>
                  </div>

                  <a
                    href={isSafeExternalUrl(getLinkUrl()) ? getLinkUrl() : undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-sm bg-amber-600 text-white px-3 py-1.5 rounded-lg hover:bg-amber-700 font-medium transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    View Link
                  </a>
                </div>
              )}

              {/* File Resource */}
              {hasFile && (
                <div className="flex flex-col p-4 bg-slate-50 rounded-xl gap-4">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-slate-600" />
                    <div>
                      <p className="text-sm font-semibold text-slate-800">File</p>
                      <p className="text-xs text-slate-500">Mentor provided file</p>
                    </div>
                  </div>

                  <div className="w-full">
                    {hasValidTaskId ? (
                      <FileViewer
                        resource={{ kind: 'task-attachment', taskId: taskDetails.taskId }}
                        height="h-[300px]"
                      />
                    ) : (
                      <div className="p-4 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg">
                        This file is not available in the viewer yet.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* No resources message */}
        {!hasFile && !hasLink && (
          <div className="flex flex-col p-4 bg-slate-50 rounded-xl gap-2 mt-4 text-sm text-slate-600">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-slate-400" />
              <span className="font-semibold text-slate-800">Resources</span>
            </div>
            <p>No resources provided.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AssimentDetailsPanel;
