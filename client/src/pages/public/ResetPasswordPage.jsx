import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LockKeyhole, CheckCircle2 } from 'lucide-react';
import { authApi } from '../../api/authApi';
import { extractErrorMessage } from '../../api/axiosInstance';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      toast.error('Reset token is missing from URL');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await authApi.resetPassword({ token, password });
      toast.success(data.message || 'Password reset successfully');
      setCompleted(true);
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Reset link is invalid or expired'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="card p-6 sm:p-8">
        {completed ? (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">Password Updated!</h1>
            <p className="mt-2 text-sm text-slate-600">
              Your password has been changed and a confirmation email has been sent to your inbox.
            </p>
            <Link to="/login" className="btn-primary mt-6 w-full">
              Sign In with New Password
            </Link>
          </div>
        ) : (
          <>
            <div className="text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
                <LockKeyhole className="h-5 w-5" />
              </div>
              <h1 className="mt-4 text-2xl font-bold text-slate-900">Reset Password</h1>
              <p className="mt-1 text-sm text-slate-500">Choose a strong new password</p>
            </div>

            {!token ? (
              <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
                Invalid or missing reset token. Please request a new password reset link.
                <Link to="/forgot-password" className="btn-secondary mt-3 w-full">
                  Request New Link
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="input-field"
                  />
                </div>
                <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                  {submitting ? 'Resetting Password...' : 'Reset Password'}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
