import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, CheckCircle, GraduationCap, Loader2 } from 'lucide-react';
import Navbar from '../../../components/student-components/common/Navbar/Navbar';
import Footer from '../../../components/student-components/common/Footer/Footer';
import { useCheckoutEnrollmentPolling } from '../../../hooks/student-roleHooks/useCheckoutEnrollmentPolling';
import { useJoinMentorship } from '../../../services/student-roleService/enrollMentorship';
import { CHECKOUT_MENTORSHIP_ID_KEY } from '../../../services/student-roleService/joinOutcome';
import { JOIN_OUTCOME_MESSAGES } from '../../../services/student-roleService/joinOutcome';
import { LEARNING_KEYS } from '../../../hooks/student-roleHooks/Usemylearning';
import { STUDENT_PROFILE_KEY } from '../../../hooks/student-roleHooks/Usestudentprofile';
import { queryKeys } from '../../../lib/queryClient';
import { useAuthStore } from '../../../store/authStore';
import { clearStoredCheckoutMentorshipId, getStoredCheckoutMentorshipId, isValidMentorshipId } from '../../../services/student-roleService/checkoutReturn';
import { mentorshipOverviewKeys } from '../../../services/student-roleService/mentorshipOverview.api';
import { mentorshipDetailsKeys } from '../../../services/student-roleService/mentorshipDetails.api';

/**
 * BC-09/BC-10 Batch 2 — Stripe success confirmation landing.
 *
 * Reuses the existing enrollment polling infrastructure. The redirect query
 * parameter is never treated as proof of enrollment; only the enrollment status
 * API confirms it.
 */
const PaymentReturn = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userEmail = useAuthStore((state) => state.userEmail) ?? '';
  const [searchParams] = useSearchParams();

  const payment = searchParams.get('payment');
  const sessionId = searchParams.get('session_id');

  const [stored] = useState(getStoredCheckoutMentorshipId);
  const mentorshipId = stored.status === 'valid' ? stored.id : null;

  const [retryToken, setRetryToken] = useState(0);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [retryConflict, setRetryConflict] = useState(false);

  const CANCEL_RETRY_CONFLICT_MESSAGE =
    'Complete your pending payment first. The previous Stripe Checkout session may still be open and can expire automatically; after it expires, you can retry joining.';

  const joinMutation = useJoinMentorship({
    isPaid: null,
    onSuccess: (outcome) => {
      setRetryError(null);
      setRetryConflict(false);
      if (outcome.kind === 'redirect') {
        if (mentorshipId) {
          window.sessionStorage.setItem(CHECKOUT_MENTORSHIP_ID_KEY, mentorshipId);
        }
        window.location.assign(outcome.checkoutUrl);
      } else if (outcome.kind === 'direct-enroll') {
        if (mentorshipId) {
          navigate(`/student/learning/${mentorshipId}`);
        }
      } else if (outcome.kind === 'error') {
        setRetryError(JOIN_OUTCOME_MESSAGES[outcome.reason]);
      }
    },
    onError: (message) => {
      setRetryError(message);
    },
    onConflict: () => {
      setRetryConflict(true);
      setRetryError(CANCEL_RETRY_CONFLICT_MESSAGE);
    },
  });

  const { phase } = useCheckoutEnrollmentPolling(mentorshipId, {
    maxAttempts: 3,
    intervalMs: 2000,
    timeoutMs: 6000,
    retryToken,
  });

  const confirmedHandled = useRef(false);

  useEffect(() => {
    if (phase !== 'confirmed' || !mentorshipId || confirmedHandled.current) return;
    confirmedHandled.current = true;

    clearStoredCheckoutMentorshipId();

    void queryClient.invalidateQueries({ queryKey: LEARNING_KEYS.stats(userEmail).slice(0, 2) });
    void queryClient.invalidateQueries({
      queryKey: LEARNING_KEYS.mentorships(userEmail, 0, 10).slice(0, 2),
    });
    void queryClient.invalidateQueries({ queryKey: [STUDENT_PROFILE_KEY, userEmail] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.mentorships });
    void queryClient.invalidateQueries({ queryKey: mentorshipOverviewKeys.detail(mentorshipId) });
    void queryClient.invalidateQueries({ queryKey: mentorshipDetailsKeys.detail(mentorshipId) });

    navigate(`/student/learning/${mentorshipId}`);
  }, [phase, mentorshipId, navigate, queryClient, userEmail]);

  const isSuccess = payment === 'success';
  const isCancelled = payment === 'cancelled';

  if (!isSuccess && !isCancelled) {
    return null;
  }

  if (isCancelled) {
    const hasValidMentorship = isValidMentorshipId(mentorshipId);
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
          <div className="rounded-3xl border border-yellow-200 bg-yellow-50 p-8 text-yellow-900 shadow-sm">
            <h1 className="text-xl font-semibold">Payment not completed</h1>
            <p className="mt-2 text-sm text-yellow-900">
              Your payment was cancelled or did not finish. No enrollment should be assumed from this return.
            </p>
            <p className="mt-2 text-sm text-yellow-900">
              The previous Stripe Checkout session may still be open and can expire automatically. After it expires, you can retry joining.
            </p>
            {retryConflict && (
              <p className="mt-2 text-sm text-yellow-900">
                Complete your pending payment first.
              </p>
            )}
            {retryError && (
              <p className="mt-2 text-sm text-red-700">{retryError}</p>
            )}
            {sessionId && (
              <p className="mt-4 text-xs text-yellow-800">
                Payment reference: <span className="font-mono">{sessionId}</span>
              </p>
            )}
            {mentorshipId ? (
              <p className="mt-2 text-xs text-yellow-800">
                Mentorship reference: <span className="font-mono">{mentorshipId}</span>
              </p>
            ) : (
              <p className="mt-2 text-xs text-yellow-800">No checkout reference found.</p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {hasValidMentorship ? (
                <button
                  type="button"
                  onClick={() => {
                    setRetryError(null);
                    setRetryConflict(false);
                    joinMutation.mutate(mentorshipId as string);
                  }}
                  disabled={joinMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[var(--primary-500)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  {joinMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    'Complete my payment'
                  )}
                </button>
              ) : (
                <p className="text-sm text-yellow-900">
                  We could not find the mentorship linked to this checkout. No payment retry was started.
                </p>
              )}
              <Link
                to="/student/learning"
                className="inline-flex items-center gap-2 text-sm font-semibold text-yellow-900 hover:underline"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to My Learning
              </Link>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  // Success branch
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        {phase === 'checking' && (
          <div role="status" className="rounded-3xl border border-blue-200 bg-blue-50 p-8 text-blue-900 shadow-sm">
            <div className="flex items-start gap-4">
              <Loader2 className="h-7 w-7 animate-spin text-blue-500 flex-shrink-0" />
              <div>
                <h1 className="text-xl font-semibold">Payment received — confirming your enrollment.</h1>
                <p className="mt-2 text-sm text-blue-900">
                  Payment confirmation may take a short time while the backend processes the webhook.
                </p>
                <p className="mt-1 text-sm text-blue-800/80">
                  Please keep this page open. Do not pay again.
                </p>
                {sessionId && (
                  <p className="mt-4 text-xs text-blue-800">
                    Payment reference: <span className="font-mono">{sessionId}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {phase === 'confirmed' && (
          <div role="status" className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-emerald-900 shadow-sm">
            <div className="flex items-start gap-4">
              <CheckCircle className="h-7 w-7 text-emerald-500 flex-shrink-0" />
              <div>
                <h1 className="text-xl font-semibold">Enrollment confirmed</h1>
                <p className="mt-2 text-sm text-emerald-900">
                  Your enrollment is confirmed. Taking you to your learning page...
                </p>
                {mentorshipId && (
                  <Link
                    to={`/student/learning/${mentorshipId}`}
                    className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-900 hover:underline"
                  >
                    <GraduationCap className="h-4 w-4" />
                    Go to My Learning
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        {(phase === 'pending' || phase === 'error') && (
          <div className="rounded-3xl border border-yellow-200 bg-yellow-50 p-8 text-yellow-900 shadow-sm">
            <div className="flex items-start gap-4">
              <AlertTriangle className="h-7 w-7 text-yellow-500 flex-shrink-0" />
              <div>
                <h1 className="text-xl font-semibold">Enrollment confirmation is still processing</h1>
                <p className="mt-2 text-sm text-yellow-900">
                  Your payment was received, but enrollment confirmation is still processing. Please wait and check again. Do not pay again.
                </p>
                {sessionId && (
                  <p className="mt-4 text-xs text-yellow-800">
                    Payment reference: <span className="font-mono">{sessionId}</span>
                  </p>
                )}
                <div className="mt-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setRetryToken((v) => v + 1)}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-yellow-900 hover:underline"
                  >
                    Check again
                  </button>
                  <Link
                    to="/student/learning"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-yellow-900 hover:underline"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to My Learning
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {phase === 'auth-error' && (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-8 text-red-800 shadow-sm">
            <div className="flex items-start gap-4">
              <AlertTriangle className="h-7 w-7 text-red-500 flex-shrink-0" />
              <div>
                <h1 className="text-xl font-semibold">Please sign in again</h1>
                <p className="mt-2 text-sm text-red-800">
                  Your session needs attention before we can confirm enrollment. We have not marked your payment as failed or successful.
                </p>
                <Link
                  to="/login?reason=expired"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-red-800 hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Sign in again
                </Link>
              </div>
            </div>
          </div>
        )}

        {phase === 'invalid' && (
          <div className="rounded-3xl border border-yellow-200 bg-yellow-50 p-8 text-yellow-900 shadow-sm">
            <div className="flex items-start gap-4">
              <AlertTriangle className="h-7 w-7 text-yellow-500 flex-shrink-0" />
              <div>
                <h1 className="text-xl font-semibold">
                  {stored.status === 'invalid' ? 'Invalid checkout reference' : 'No checkout reference found'}
                </h1>
                <p className="mt-2 text-sm text-yellow-900">
                  {stored.status === 'invalid'
                    ? 'The stored checkout reference is not a valid mentorship link. No enrollment check was made.'
                    : 'We could not find the mentorship linked to this checkout. No enrollment check was made.'}
                </p>
                <Link
                  to="/student/learning"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-yellow-900 hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to My Learning
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default PaymentReturn;