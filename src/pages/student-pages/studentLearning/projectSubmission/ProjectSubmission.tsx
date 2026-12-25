import { useState, useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getBackendErrorMessage } from '../../../../services/student-roleService/apiResponseHelpers';
import { getStudentProjectDetails, type StudentProjectDetails, submitProject } from '../../../../services/student-roleService/submitProject';
import { AxiosError } from 'axios';
import ProjectDetailsPanel from './components/ProjectDetailsPanel';
import ProjectSubmissionStatus from './components/ProjectSubmissionStatus';
import ProjectSubmissionForm from './components/ProjectSubmissionForm';
import logger from '../../../../utils/logger';
import { validateUpload } from '../../../../utils/uploadValidation';
import { invalidateLearningProgress } from '../utils/invalidateLearningProgress';

interface ProjectSubmissionProps {
  projectId: string;
  mentorshipId?: string | null;
  weekId?: string | null;
}

const ProjectSubmission = ({ projectId, mentorshipId, weekId }: ProjectSubmissionProps) => {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [projectDetails, setProjectDetails] = useState<StudentProjectDetails | null>(null);
  const [isLoadingProject, setIsLoadingProject] = useState(true);

  const loadProjectDetails = useCallback(async () => {
    try {
      setIsLoadingProject(true);
      const details = await getStudentProjectDetails(projectId);
      setProjectDetails(details);
    } catch (error) {
      logger.error('Error loading project details:', error);
      toast.error('Failed to load project details');
    } finally {
      setIsLoadingProject(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProjectDetails();
  }, [loadProjectDetails]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const result = validateUpload(selectedFile, 'project-submission');
      if (!result.valid) {
        toast.error(result.error ?? 'Invalid file.');
        e.target.value = '';
        return;
      }
      setFile(selectedFile);
      // Keep fileUrl if set - allow both file and URL
    }
  };

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileUrl(e.target.value);
    // Keep file if set - allow both file and URL
  };

  const handleSubmit = async () => {
    if (!file && !fileUrl.trim()) {
      toast.error('Please select a file or provide a URL');
      return;
    }

    if (file) {
      const validation = validateUpload(file, 'project-submission');
      if (!validation.valid) {
        toast.error(validation.error ?? 'Invalid file.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload = {
        file: file || undefined,
        fileUrl: fileUrl.trim() || undefined,
      };

      const result = await submitProject(projectId, payload);
      await loadProjectDetails(); // Refresh all details naturally
      toast.success(result.message ?? 'Project submitted successfully!');
      
      // Clear form after successful submit
      setFile(null);
      setFileUrl('');
      await invalidateLearningProgress(queryClient, { mentorshipId, weekId });
    } catch (error) {
      logger.error('Submission error:', error);
      const err = error as AxiosError<{ errorMessages?: { error?: string } }>;
      const errorMessage = getBackendErrorMessage(err, 'Failed to submit project');
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingProject) {
    return (
      <div className="bg-white rounded-3xl p-6 shadow-lg">
        <div className="animate-pulse">
          <div className="h-6 bg-slate-200 rounded mb-4"></div>
          <div className="h-4 bg-slate-200 rounded mb-2"></div>
          <div className="h-4 bg-slate-200 rounded mb-6 w-3/4"></div>
          <div className="h-32 bg-slate-200 rounded-2xl"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Project Details - Left Side */}
      <div className="space-y-6">
        {projectDetails && <ProjectDetailsPanel projectDetails={projectDetails} />}
      </div>

      {/* Submission Section - Right Side */}
      <div className="space-y-6">
        {isLoadingProject ? (
          <div className="bg-white rounded-3xl p-6 shadow-lg">
            <div className="animate-pulse">
              <div className="h-6 bg-slate-200 rounded mb-4"></div>
              <div className="h-20 bg-slate-200 rounded mb-4"></div>
              <div className="h-16 bg-slate-200 rounded"></div>
            </div>
          </div>
        ) : (
          projectDetails && <ProjectSubmissionStatus projectDetails={projectDetails} />
        )}

        <ProjectSubmissionForm
          file={file}
          fileUrl={fileUrl}
          isSubmitting={isSubmitting}
          onFileChange={handleFileChange}
          onUrlChange={handleUrlChange}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
};

export default ProjectSubmission;
