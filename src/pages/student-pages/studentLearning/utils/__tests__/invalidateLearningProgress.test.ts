import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { invalidateLearningProgress } from '../invalidateLearningProgress';
import { mentorshipDetailsKeys } from '../../../../../services/student-roleService/mentorshipDetails.api';
import { LEARNING_KEYS } from '../../../../../hooks/student-roleHooks/Usemylearning';

const MENTORSHIP_ID = '0a0e8400-e29b-41d4-a716-446655440000';
const WEEK_ID = '11111111-1111-4111-8111-111111111111';

function makeClient() {
  const queryClient = new QueryClient();
  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
  return { queryClient, invalidateSpy };
}

describe('invalidateLearningProgress', () => {
  it('invalidates the mentorship content, overview, week content and MyLearning roots', async () => {
    const { queryClient, invalidateSpy } = makeClient();

    await invalidateLearningProgress(queryClient, {
      mentorshipId: MENTORSHIP_ID,
      weekId: WEEK_ID,
    });

    expect(invalidateSpy).toHaveBeenCalledTimes(5);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: mentorshipDetailsKeys.content(MENTORSHIP_ID),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: mentorshipDetailsKeys.overview(MENTORSHIP_ID),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: mentorshipDetailsKeys.weekContent(WEEK_ID),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: LEARNING_KEYS.statsRoot,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: LEARNING_KEYS.mentorshipsRoot,
    });
  });

  it('still refreshes MyLearning when no mentorship/week scope is known', async () => {
    const { queryClient, invalidateSpy } = makeClient();

    await invalidateLearningProgress(queryClient);

    expect(invalidateSpy).toHaveBeenCalledTimes(2);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: LEARNING_KEYS.statsRoot,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: LEARNING_KEYS.mentorshipsRoot,
    });
  });

  it('skips identifiers that were not provided', async () => {
    const { queryClient, invalidateSpy } = makeClient();

    await invalidateLearningProgress(queryClient, { weekId: WEEK_ID });

    expect(invalidateSpy).toHaveBeenCalledTimes(3);
    expect(invalidateSpy).not.toHaveBeenCalledWith({
      queryKey: mentorshipDetailsKeys.content(MENTORSHIP_ID),
    });
    expect(invalidateSpy).not.toHaveBeenCalledWith({
      queryKey: mentorshipDetailsKeys.overview(MENTORSHIP_ID),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: mentorshipDetailsKeys.weekContent(WEEK_ID),
    });
  });
});
