import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LogIn, MailCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../api/authApi';
import { extractErrorMessage } from '../../api/axiosInstance';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setNeedsVerification(false);
    try {
      const loggedInUser = await login({ email, password });
      toast.success(`Welcome back, ${loggedInUser.name}!`);
      const redirectTo =
        location.state?.from?.pathname ||
        (loggedInUser.role === 'admin' ? '/admin/dashboard' : '/customer/dashboard');
      navigate(redirectTo, { replace: true });
    } catch (error) {
      const msg = extractErrorMessage(error, 'Invalid credentials');
      toast.error(msg);
      if (error?.response?.data?.errors?.some((err) => err.message === 'EMAIL_NOT_VERIFIED')) {
        setNeedsVerification(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email) {
      toast.error('Please enter your email address first');
      return;
    }
    setResending(true);
    try {
      const { data } = await authApi.resendVerification(email);
      toast.success(data.message || 'Verification email sent');
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Could not resend verification email'));
    } finally {
      setResending(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setNeedsVerification(false);
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-12">
      <div className="card p-6 sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
            <LogIn className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Sign In</h1>
          <p className="mt-1 text-sm text-slate-500">
            Access your SmartStock customer or admin account
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-field"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {needsVerification && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <p className="font-semibold">Your email address is not verified yet.</p>
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resending}
              className="mt-2 inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline"
            >
              <MailCheck className="h-4 w-4" />
              {resending ? 'Sending...' : 'Resend Verification Email'}
            </button>
          </div>
        )}

        {/* Demo Credentials Helper */}
        <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
          <p className="font-semibold text-slate-800">Demo Accounts (Click to Autofill):</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('customer@smartinventory.com', 'Customer@123456')}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-left hover:border-blue-500"
            >
              <span className="block font-semibold text-slate-800">Customer Demo</span>
              <span className="block truncate text-[11px] text-slate-500">customer@smartinventory.com</span>
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin@smartinventory.com', 'Admin@123456')}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-left hover:border-blue-500"
            >
              <span className="block font-semibold text-slate-800">Admin Demo</span>
              <span className="block truncate text-[11px] text-slate-500">admin@smartinventory.com</span>
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
