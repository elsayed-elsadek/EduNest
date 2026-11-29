import { describe, expect, it } from 'vitest';

// Migrated private-flow source files, loaded as raw text so the guard inspects
// the actual code rather than a mocked runtime.
import assimentDetails from '../pages/student-pages/studentLearning/assimentSubmission/AssimentDetailsPanel.tsx?raw';
import studentSubmissionStatus from '../pages/student-pages/studentLearning/assimentSubmission/StudentSubmissionStatus.tsx?raw';
import projectDetailsPanel from '../pages/student-pages/studentLearning/projectSubmission/components/ProjectDetailsPanel.tsx?raw';
import projectSubmissionStatus from '../pages/student-pages/studentLearning/projectSubmission/components/ProjectSubmissionStatus.tsx?raw';
import taskDetail from '../pages/mentor-pages/mentorship-tasks/TaskDetail.tsx?raw';
import gradeModal from '../pages/mentor-pages/mentorship-tasks/components/GradeModal.tsx?raw';
import projectOverview from '../pages/mentor-pages/mentorship-projects/components/ProjectOverview.tsx?raw';

const MIGRATED_FLOWS: Array<{ name: string; source: string; expectedKind: string }> = [
  { name: 'AssimentDetailsPanel', source: assimentDetails, expectedKind: "kind: 'task-attachment'" },
  { name: 'ProjectDetailsPanel', source: projectDetailsPanel, expectedKind: "kind: 'project-attachment'" },
  { name: 'ProjectSubmissionStatus', source: projectSubmissionStatus, expectedKind: "kind: 'project-submission'" },
  { name: 'TaskDetail', source: taskDetail, expectedKind: "kind: 'task-attachment'" },
  { name: 'GradeModal', source: gradeModal, expectedKind: "kind: 'task-submission'" },
  { name: 'ProjectOverview', source: projectOverview, expectedKind: "kind: 'project-attachment'" },
];

describe('BC-10 architecture guard — migrated private file flows', () => {
  it.each(MIGRATED_FLOWS)('$name uses the correct private resource kind', ({ source, expectedKind }) => {
    expect(source).toContain('FileViewer');
    expect(source).toContain(expectedKind);
  });

  it.each(MIGRATED_FLOWS)('$name does not pass a private path through the deprecated url prop', ({ source }) => {
    // A migrated flow must never render FileViewer with url={...uploaded...} or
    // url={getFileUrl()} / url={getFileUrl()} style private-path fallbacks.
    expect(source).not.toMatch(/FileViewer\s*\n?\s*url=\{[^}]*uploaded[^}]*\}/);
    expect(source).not.toContain('url={getFileUrl()}');
    expect(source).not.toContain('url={getFileUrl()}');
  });

  it.each(MIGRATED_FLOWS)('$name does not use unauthenticated fetch for private files', ({ source }) => {
    expect(source).not.toContain('fetchWithTimeout');
  });

  it.each(MIGRATED_FLOWS)('$name does not use the legacy arbitrary-path endpoint', ({ source }) => {
    expect(source).not.toContain('/files?filePath=');
    expect(source).not.toContain("files?filePath");
  });

  it.each(MIGRATED_FLOWS)('$name does not construct a private /uploads URL for FileViewer', ({ source }) => {
    // buildFullFileUrl/getAssetUrl are still allowed for genuine external links,
    // but must not be fed to FileViewer for private files.
    expect(source).not.toMatch(/FileViewer[^>]*url=\{[^}]*buildFullFileUrl[^}]*uploaded/);
    expect(source).not.toMatch(/FileViewer[^>]*url=\{[^}]*getAssetUrl[^}]*uploaded/);
  });

  it('StudentSubmissionStatus uses the task-submission resource when submissionId exists', () => {
    expect(studentSubmissionStatus).toContain("kind: 'task-submission'");
    expect(studentSubmissionStatus).toContain('FileViewer');
  });
});
