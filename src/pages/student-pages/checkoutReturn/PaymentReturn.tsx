import { useSearchParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import Navbar from '../../../components/student-components/common/Navbar/Navbar';
import Footer from '../../../components/student-components/common/Footer/Footer';
import {
  getStoredCheckoutMentorshipId,
} from '../../../services/student-roleService/checkoutReturn';

/**
 * BC-09/BC-10 Batch 1 — Stripe browser return detection foundation.
 *
 * The backend currently redirects to `/?payment=success` or
 * `/?payment=cancelled` (Stripe appends `session_id`). This component is the
 * minimal landing shell for those query parameters. It does NOT poll, retry,
 * or re-call join: those behaviors belong to later batches.
 *
 * The redirect query parameter is never treated as proof of enrollment.
 */
const PaymentReturn = () => {
  const [params] = useSearchParams();
  const payment = params.get('payment');
  const sessionId = params.get('session_id');
  const stored = getStoredCheckoutMentorshipId();
  const mentorshipId = stored.status === 'valid' ? stored.id : null;

  const isSuccess = payment === 'success';
  const isCancelled = payment === 'cancelled';

  if (!isSuccess && !isCancelled) {
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          {isSuccess ? (
            <>
              <h1 className="text-xl font-semibold text-slate-900">
                Payment received — confirming your enrollment.
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                We are confirming your enrollment. Please keep this page open.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-xl font-semibold text-slate-900">
                Payment was not completed.
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Your payment was cancelled or did not finish. You can retry the payment.
              </p>
            </>
          )}

          {sessionId && (
            <p className="mt-4 text-xs text-slate-500">
              Payment reference: <span className="font-mono">{sessionId}</span>
            </p>
          )}

          {mentorshipId ? (
            <p className="mt-2 text-xs text-slate-500">
              Mentorship reference: <span className="font-mono">{mentorshipId}</span>
            </p>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              No checkout reference found.
            </p>
          )}

          <div className="mt-6">
            <Link
              to="/student/learning"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary-500)] hover:underline"
            >
              Back to My Learning
            </Link>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default PaymentReturn;