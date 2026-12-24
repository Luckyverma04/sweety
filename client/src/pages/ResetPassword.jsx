import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import AuthLayout from '../components/AuthLayout.jsx';
import { buttonClass } from '../components/buttonClass.js';
import CodeField from '../components/CodeField.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import PasswordField from '../components/PasswordField.jsx';
import ResendCode from '../components/ResendCode.jsx';
import TextLink from '../components/TextLink.jsx';
import { useAuth } from '../context/useAuth.js';
import { getCodeState } from '../hooks/useCodePage.js';

export default function ResetPassword() {
  const { user } = useAuth();
  const { email, resendAt } = useLocation().state ?? {};
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setError(null);
    try {
      await api('/api/auth/reset-password', { method: 'POST', body: { email, ...fields } });
      navigate('/login', { state: { message: 'Your password was changed. Please log in.' } });
    } catch (failure) {
      setError(failure);
      setIsSending(false);
    }
  }

  async function resend() {
    setError(null);
    try {
      const answer = await api('/api/auth/forgot-password', { method: 'POST', body: { email } });
      navigate('.', { replace: true, state: getCodeState(email, answer) });
      return true;
    } catch (failure) {
      setError(failure);
      return false;
    }
  }

  if (user) return <Navigate to="/dashboard" replace />;
  if (!email) return <Navigate to="/forgot-password" replace />;

  return (
    <AuthLayout title="New password">
      {/* "If", because this page must not tell a stranger who has an account. */}
      <p className="-mt-3 mb-6">
        If <strong className="wrap-anywhere">{email}</strong> has an account, we have sent a code to
        it.
      </p>
      <form className="grid gap-5" onSubmit={handleSubmit} noValidate>
        {error && !error.field && <ErrorMessage>{error.message}</ErrorMessage>}
        <CodeField error={error} />
        <PasswordField
          label="New password (at least 8 characters)"
          autoComplete="new-password"
          error={error}
        />
        <button className={buttonClass('primary')} type="submit" disabled={isSending}>
          {isSending ? 'Saving…' : 'Change password'}
        </button>
      </form>
      <ResendCode resendAt={resendAt} onResend={resend} />
      <p className="mt-3">
        Wrong address? <TextLink to="/forgot-password">Start again</TextLink>
      </p>
    </AuthLayout>
  );
}
