import { FileText, Calendar, Award, Target, ExternalLink } from 'lucide-react';
import type { StudentProjectDetails } from '../../../../../services/student-roleService/submitProject';
import FileViewer from '../../../../../components/common/FileViewer';
import { isValidFileResourceId } from '../../../../../services/fileApi';
import { isSafeExternalUrl } from '../../../../../utils/safeExternalUrl';

interface ProjectDetailsPanelProps {
  projectDetails: StudentProjectDetails;
}

const ProjectDetailsPanel = ({ projectDetails }: ProjectDetailsPanelProps) => {
  // External resource links only: do not convert private relative paths into /uploads URLs.
  const rawLink = projectDetails?.descriptionUrl?.trim() ?? '';
  const safeExternalLink =
    /^https?:\/\//i.test(rawLink) && isSafeExternalUrl(rawLink) ? rawLink : '';
  const hasFile = !!projectDetails?.attachmentPath;
  const hasLink = !!safeExternalLink;
  const hasValidProjectId = isValidFileResourceId(projectDetails?.projectId);

  return (
    <div className="bg-white rounded-3xl p-6 shadow-lg">
      <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
        <FileText className="w-5 h-5" />
        Project Details
      </h3>

      <div className="space-y-4">
        {/* Brief */}
        {projectDetails.brief && (
          <div>
            <h4 className="font-semibold text-slate-800 mb-2">Brief</h4>
            <p className="text-slate-600 bg-slate-50 p-3 rounded-xl">{projectDetails.brief}</p>
          </div>
        )}

        {/* Goal */}
        {projectDetails.goal && (
          <div>
            <h4 className="font-semibold text-slate-800 mb-2 mt-4 flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-600" />
              Goal
            </h4>
            <p className="text-slate-600 bg-emerald-50 p-3 rounded-xl">{projectDetails.goal}</p>
          </div>
        )}

        {/* Info Grid */}
        <div className="grid grid-cols-1 gap-4 mt-6">
          {/* Points */}
          {projectDetails.points !== null && projectDetails.points !== undefined && (
            <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-xl">
              <Award className="w-4 h-4 text-blue-600" />
              <div>
                <p className="text-sm text-slate-500">Points</p>
                <p className="font-semibold text-blue-800">{projectDetails.points}</p>
              </div>
            </div>
          )}

          {/* Due Date */}
          {projectDetails.endAt && (
            <div className="flex items-center gap-2 p-3 bg-red-50 rounded-xl">
              <Calendar className="w-4 h-4 text-red-600" />
              <div>
                <p className="text-sm text-slate-500">End Date</p>
                <p className="font-semibold text-red-800">
                  {new Date(projectDetails.endAt).toLocaleDateString('en-US', {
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

           {/* Start Date */}
           {projectDetails.startAt && (
            <div className="flex items-center gap-2 p-3 bg-purple-50 rounded-xl">
              <Calendar className="w-4 h-4 text-purple-600" />
              <div>
                <p className="text-sm text-slate-500">Start Date</p>
                <p className="font-semibold text-purple-800">
                  {new Date(projectDetails.startAt).toLocaleDateString('en-US', {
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
        </div>
        
        {/* Resources Section */}
        {(hasFile || hasLink) && (
          <div className="mt-6">
            <h4 className="font-semibold text-slate-800 mb-3">Resources</h4>
            <div className="space-y-3">
              {/* Link Resource */}
              {hasLink && (
                <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl">
                  <div className="flex items-center gap-2">
                    <ExternalLink className="w-5 h-5 text-amber-600" />
                    <div>
                      <p className="text-sm font-semibold text-slate-800">Resource Link</p>
                      <p className="text-xs text-slate-500">External resource</p>
                    </div>
                  </div>

                  <a
                    href={safeExternalLink}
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
                    {hasValidProjectId ? (
                      <FileViewer
                        resource={{ kind: 'project-attachment', projectId: projectDetails.projectId }}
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

export default ProjectDetailsPanel;
