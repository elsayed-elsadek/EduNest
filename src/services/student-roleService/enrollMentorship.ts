import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../api';
import { appConfig } from '../../config/env';
import { parseApiError } from '../errors';
import type { JoinMentorshipSuccessResponse } from '../../types/student-role-types/studentMentorshipTypes';
import {
  decideJoinOutcome,
  JOIN_OUTCOME_MESSAGES,
  type JoinOutcome,
} from './joinOutcome';

// ------------------------------------------------------------------
// API Function
// ------------------------------------------------------------------

/** The full `apiResponse` payload from a successful join request. */
export type JoinMentorshipResult = JoinMentorshipSuccessResponse['apiResponse'];

/**
 * Sends a POST request to join a mentorship.
 * @param mentorshipId - The public mentorship id (UUID string).
 * @returns The backend `apiResponse`, including an optional `checkoutUrl`.
 * @throws Error with a descriptive message on failure.
 */
export const joinMentorship = async (
  mentorshipId: string | number
): Promise<JoinMentorshipResult> => {
  const { data } = await api.post<JoinMentorshipSuccessResponse>(
    `/api/v1/mentorship/${mentorshipId}/join`
  );

  return data.apiResponse;
};

// ------------------------------------------------------------------
// React Query Mutation Hook
// ------------------------------------------------------------------

export interface UseJoinMentorshipOptions {
  /** Verified paid/free status from mentorship details; null when unknown. */
  isPaid?: boolean | null;
  /** Callback fired after any successful join response with its decision. */
  onSuccess?: (outcome: JoinOutcome, result: JoinMentorshipResult) => void;
  /** Callback fired after an error */
  onError?: (message: string) => void;
}

/**
 * Custom hook for joining a mentorship.
 * Wraps a mutation with toast notifications and cache invalidation.
 * Checkout redirects and paid/free mismatches are never treated as enrollment.
 */
export const useJoinMentorship = (options?: UseJoinMentorshipOptions) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: joinMentorship,

    // POST /join is non-idempotent: a retry can create a duplicate join or a
    // second Stripe Checkout Session. Disable retries only for this mutation.
    retry: false,

    onSuccess: (result) => {
      const outcome = decideJoinOutcome({
        stripeEnabled: appConfig.stripeEnabled,
        isPaid: options?.isPaid ?? null,
        checkoutUrl: result.checkoutUrl,
      });

      // Enrollments are only confirmed for the legacy/free path. A checkout
      // redirect must not invalidate caches as though the student joined.
      if (outcome.kind === 'direct-enroll') {
        toast.success(result.message || 'Mentorship joined successfully');

        queryClient.invalidateQueries({ queryKey: ['my-learning'] });
        queryClient.invalidateQueries({ queryKey: ['student-profile'] });
        queryClient.invalidateQueries({ queryKey: ['mentorships'] });
      } else if (outcome.kind === 'error') {
        toast.error(JOIN_OUTCOME_MESSAGES[outcome.reason]);
      }

      options?.onSuccess?.(outcome, result);
    },

    onError: (error: unknown) => {
      // The api interceptor already normalizes EB-12 envelopes; parseApiError
      // also covers services that throw the raw response body. Never surface
      // axios technical text such as "Request failed with status code 500".
      const backendMessage = parseApiError(error).message || 'Failed to join mentorship. Please try again.';

      toast.error(backendMessage);
      options?.onError?.(backendMessage);
    },
  });
};
