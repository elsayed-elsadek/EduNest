import type { QueryClient } from '@tanstack/react-query';
import { mentorshipDetailsKeys } from '../../../../services/student-roleService/mentorshipDetails.api';
import { LEARNING_KEYS } from '../../../../hooks/student-roleHooks/Usemylearning';

export interface LearningProgressScope {
  /** Mentorship whose content/overview may contain the completed item. */
  mentorshipId?: string | null;
  /** Week whose cached content may contain the completed item. */
  weekId?: string | null;
}

/**
 * Refreshes the caches affected by a successful student completion.
 *
 * Call this only from a mutation's success path: the backend derives both the
 * item `completed` flags and the MyLearning aggregates, so cached reads are
 * stale until they are invalidated and refetched.
 */
export const invalidateLearningProgress = (
  queryClient: QueryClient,
  { mentorshipId, weekId }: LearningProgressScope = {},
): void => {
  if (mentorshipId) {
    void queryClient.invalidateQueries({
      queryKey: mentorshipDetailsKeys.content(mentorshipId),
    });
    void queryClient.invalidateQueries({
      queryKey: mentorshipDetailsKeys.overview(mentorshipId),
    });
  }

  if (weekId) {
    void queryClient.invalidateQueries({
      queryKey: mentorshipDetailsKeys.weekContent(weekId),
    });
  }

  void queryClient.invalidateQueries({ queryKey: LEARNING_KEYS.statsRoot });
  void queryClient.invalidateQueries({ queryKey: LEARNING_KEYS.mentorshipsRoot });
};
