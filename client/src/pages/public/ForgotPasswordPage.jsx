import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { KeyRound, MailCheck } from 'lucide-react';
import { authApi } from '../../api/authApi';
import { extractErrorMessage } from '../../api/axiosInstance';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await authApi.forgotPassword(email);
      toast.success(data.message || 'Password reset email sent');
      setSent(true);
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to process request'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="card p-6 sm:p-8">
        {sent ? (
          <div className="text-center">
            <MailCheck className="mx-auto h-12 w-12 text-emerald-600" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">Check Your Inbox</h1>
            <p className="mt-2 text-sm text-slate-600">
              If an account exists for <strong>{email}</strong>, we have sent a password reset
              link that expires in 30 minutes.
            </p>
            <Link to="/login" className="btn-primary mt-6 w-full">
              Back to Login
            </Link>
          </div>
        ) : (
          <>
            <div className="text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
                <KeyRound className="h-5 w-5" />
              </div>
              <h1 className="mt-4 text-2xl font-bold text-slate-900">Forgot Password</h1>
              <p className="mt-1 text-sm text-slate-500">
                Enter your registered email to receive a password reset link
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-field"
                />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-600">
              Remembered your password?{' '}
              <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
                Sign In
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
