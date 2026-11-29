import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, CheckCircle, GraduationCap, Loader2 } from 'lucide-react';
import Navbar from '../../../components/student-components/common/Navbar/Navbar';
import Footer from '../../../components/student-components/common/Footer/Footer';
import { useCheckoutEnrollmentPolling } from '../../../hooks/student-roleHooks/useCheckoutEnrollmentPolling';
import { LEARNING_KEYS } from '../../../hooks/student-roleHooks/Usemylearning';
import { STUDENT_PROFILE_KEY } from '../../../hooks/student-roleHooks/Usestudentprofile';
import { queryKeys } from '../../../lib/queryClient';
import { useAuthStore } from '../../../store/authStore';
import { clearStoredCheckoutMentorshipId, getStoredCheckoutMentorshipId } from '../../../services/student-roleService/checkoutReturn';
import { mentorshipOverviewKeys } from '../../../services/student-roleService/mentorshipOverview.api';
import { mentorshipDetailsKeys } from '../../../services/student-roleService/mentorshipDetails.api';

const STUDENT_AREA_PATH = '/student/learning';

/**
 * BC-09 Batch 3 — Stripe browser return target.
 *
 * The backend must configure its Checkout Session `success_url` to this route.
 * Arrival here is NOT enrollment; only the overview API's `afterEnroll !== null`
 * confirms it. No Join POST, checkout creation or payment retry happens here.
 */
const CheckoutReturn = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userEmail = useAuthStore((state) => state.userEmail) ?? '';

  // Read once: the value is written by Batch 2 before the Stripe redirect.
  const [stored] = useState(getStoredCheckoutMentorshipId);
  const mentorshipId = stored.status === 'valid' ? stored.id : null;
  const { phase } = useCheckoutEnrollmentPolling(mentorshipId);

  const confirmedHandled = useRef(false);

  useEffect(() => {
    if (phase !== 'confirmed' || !mentorshipId || confirmedHandled.current) return;
    confirmedHandled.current = true;

    // Only now is the hand-off value safe to discard.
    clearStoredCheckoutMentorshipId();

    // Verified query keys from the existing learning/profile/catalog consumers.
    void queryClient.invalidateQueries({ queryKey: LEARNING_KEYS.stats(userEmail).slice(0, 2) });
    void queryClient.invalidateQueries({
      queryKey: LEARNING_KEYS.mentorships(userEmail, 0, 10).slice(0, 2),
    });
    void queryClient.invalidateQueries({ queryKey: [STUDENT_PROFILE_KEY, userEmail] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.mentorships });
    void queryClient.invalidateQueries({ queryKey: mentorshipOverviewKeys.detail(mentorshipId) });
    void queryClient.invalidateQueries({ queryKey: mentorshipDetailsKeys.detail(mentorshipId) });

    // UUID stays a string end-to-end; never Number(mentorshipId).
    navigate(`/student/learning/${mentorshipId}`);
  }, [phase, mentorshipId, navigate, queryClient, userEmail]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        {phase === 'checking' && (
          <div role="status" className="rounded-3xl border border-blue-200 bg-blue-50 p-8 text-blue-900 shadow-sm">
            <div className="flex items-start gap-4">
              <Loader2 className="h-7 w-7 animate-spin text-blue-500 flex-shrink-0" />
              <div>
                <h1 className="text-xl font-semibold">Confirming your enrollment</h1>
                <p className="mt-2 text-sm text-blue-900">
                  Returning from checkout. We&apos;re confirming your enrollment status.
                </p>
                <p className="mt-1 text-sm text-blue-800/80">
                  Please keep this page open for a moment. Do not pay again.
                </p>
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
                  Your payment/enrollment confirmation is still processing. Please wait and check again later. Do not pay again.
                </p>
                <Link
                  to={STUDENT_AREA_PATH}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-yellow-900 hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to My Learning
                </Link>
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
                  to={STUDENT_AREA_PATH}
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

export default CheckoutReturn;
