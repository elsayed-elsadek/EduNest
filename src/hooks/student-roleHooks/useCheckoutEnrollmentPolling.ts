/**
 * BC-09 — Batch 3: bounded enrollment polling for the checkout return page.
 *
 * Uses React Query's `fetchQuery` so the status lives under a normal query key,
 * but schedules attempts itself. This guarantees:
 *   - one immediate check, then exactly one request per 2s tick;
 *   - no overlapping requests (the next timer starts only after the last settles);
 *   - a hard ~2 minute ceiling and abort on unmount;
 *   - no React Query background retries (global retry=2 would be unsafe here).
 */

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  MAX_POLL_ATTEMPTS,
  POLL_INTERVAL_MS,
  POLL_TIMEOUT_MS,
  type CheckoutEnrollmentPhase,
} from '../../services/student-roleService/checkoutReturn';
import {
  fetchMentorshipEnrollmentStatus,
  mentorshipOverviewKeys,
} from '../../services/student-roleService/mentorshipOverview.api';
import { parseApiError } from '../../services/errors';
import { handleSessionExpired } from '../../store/authStore';

interface PollingErrorClass {
  auth: boolean;
  transient: boolean;
}

/** Network drops, timeouts, throttling and 5xx are retryable within the window. */
export function classifyPollingError(error: unknown): PollingErrorClass {
  const normalized = parseApiError(error);
  const auth =
    normalized.status === 401 ||
    normalized.status === 403 ||
    normalized.errorCode === 'SESSION_EXPIRED';
  const transient =
    normalized.status === 0 ||
    normalized.status === 408 ||
    normalized.status === 429 ||
    normalized.status >= 500;

  return { auth, transient };
}

export interface CheckoutEnrollmentPollingResult {
  phase: CheckoutEnrollmentPhase;
  attempt: number;
}

export interface CheckoutEnrollmentPollingOptions {
  /** Maximum number of polling attempts. Defaults to the existing CheckoutReturn ceiling. */
  maxAttempts?: number;
  /** Delay between attempts in milliseconds. Defaults to the existing 2s tick. */
  intervalMs?: number;
  /** Hard ceiling for the whole polling window in milliseconds. */
  timeoutMs?: number;
  /** Increment to trigger a fresh polling run (manual retry). */
  retryToken?: number;
}

export function useCheckoutEnrollmentPolling(
  mentorshipId: string | null,
  options?: CheckoutEnrollmentPollingOptions
): CheckoutEnrollmentPollingResult {
  const queryClient = useQueryClient();
  const maxAttempts = options?.maxAttempts ?? MAX_POLL_ATTEMPTS;
  const intervalMs = options?.intervalMs ?? POLL_INTERVAL_MS;
  const timeoutMs = options?.timeoutMs ?? POLL_TIMEOUT_MS;
  const retryToken = options?.retryToken ?? 0;

  const [phase, setPhase] = useState<CheckoutEnrollmentPhase>(
    mentorshipId ? 'checking' : 'invalid'
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!mentorshipId) {
      setPhase('invalid');
      setAttempt(0);
      return;
    }

    let cancelled = false;
    const timers: {
      poll?: ReturnType<typeof setTimeout>;
      timeout?: ReturnType<typeof setTimeout>;
    } = {};
    const controller = new AbortController();
    const queryKey = mentorshipOverviewKeys.enrollmentStatus(mentorshipId);
    const startedAt = Date.now();
    let attempts = 0;

    setPhase('checking');
    setAttempt(0);

    const clearTimers = () => {
      if (timers.poll !== undefined) clearTimeout(timers.poll);
      if (timers.timeout !== undefined) clearTimeout(timers.timeout);
    };

    const finish = (nextPhase: CheckoutEnrollmentPhase) => {
      if (cancelled) return;
      clearTimers();
      setPhase(nextPhase);
    };

    // Hard ceiling: even a hanging request cannot keep the page polling past 2 min.
    timers.timeout = setTimeout(() => {
      if (cancelled) return;
      controller.abort();
      finish('pending');
    }, timeoutMs);

    const hasNoAttemptsLeft = () =>
      attempts >= maxAttempts || Date.now() - startedAt >= timeoutMs;

    const scheduleNext = () => {
      if (cancelled) return;
      if (hasNoAttemptsLeft()) {
        finish('pending');
        return;
      }
      timers.poll = setTimeout(() => {
        void runAttempt();
      }, intervalMs);
    };

    const runAttempt = async () => {
      if (cancelled) return;
      if (hasNoAttemptsLeft()) {
        finish('pending');
        return;
      }

      attempts += 1;
      setAttempt(attempts);

      try {
        const status = await queryClient.fetchQuery({
          queryKey,
          queryFn: () => fetchMentorshipEnrollmentStatus(mentorshipId, controller.signal),
          staleTime: 0,
          gcTime: 0,
          retry: false,
        });

        if (cancelled || controller.signal.aborted) return;

        // A Stripe redirect alone is never enrollment. Only this flag is.
        if (status.isEnrolled) {
          finish('confirmed');
          return;
        }
        scheduleNext();
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;

        const { auth, transient } = classifyPollingError(error);
        if (auth) {
          // 401 is already handled by the api interceptor; calling the shared
          // handler is idempotent and also covers a 403 on this protected read.
          handleSessionExpired();
          finish('auth-error');
          return;
        }
        if (!transient) {
          finish('error');
          return;
        }
        scheduleNext();
      }
    };

    void runAttempt();

    return () => {
      cancelled = true;
      clearTimers();
      controller.abort();
    };
  }, [mentorshipId, queryClient, maxAttempts, intervalMs, timeoutMs, retryToken]);

  return { phase, attempt };
}
