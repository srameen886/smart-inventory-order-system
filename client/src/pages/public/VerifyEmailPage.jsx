import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { authApi } from '../../api/authApi';
import { extractErrorMessage } from '../../api/axiosInstance';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState('verifying'); // verifying | success | error
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token is missing from the URL.');
      return;
    }

    const verify = async () => {
      try {
        const { data } = await authApi.verifyEmail(token);
        setStatus('success');
        setMessage(
          data.message ||
            'Your email has been verified and a confirmation email has been sent to your inbox.'
        );
      } catch (error) {
        setStatus('error');
        setMessage(extractErrorMessage(error, 'Verification link is invalid or expired.'));
      }
    };

    verify();
  }, [token]);

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card p-8 text-center">
        {status === 'verifying' && (
          <>
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-blue-600" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">Verifying Email</h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">Email Verified!</h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <Link to="/login" className="btn-primary mt-6 w-full">
              Proceed to Login
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle className="mx-auto h-12 w-12 text-red-600" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">Verification Failed</h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
            <Link to="/login" className="btn-secondary mt-6 w-full">
              Back to Login
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
