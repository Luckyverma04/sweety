import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import AuthLayout from '../components/AuthLayout.jsx';
import { buttonClass } from '../components/buttonClass.js';
import ErrorMessage from '../components/ErrorMessage.jsx';
import FormField from '../components/FormField.jsx';
import TextLink from '../components/TextLink.jsx';
import { useAuth } from '../context/useAuth.js';
import { getCodeState } from '../hooks/useCodePage.js';

export default function ForgotPassword() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const { email } = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setError(null);
    try {
      const answer = await api('/api/auth/forgot-password', { method: 'POST', body: { email } });
      navigate('/reset-password', { state: getCodeState(email, answer) });
    } catch (failure) {
      setError(failure);
      setIsSending(false);
    }
  }

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <AuthLayout title="Forgot password?">
      <p className="-mt-3 mb-6">Enter your email. We send you a code to choose a new password.</p>
      <form className="grid gap-5" onSubmit={handleSubmit} noValidate>
        {error && !error.field && <ErrorMessage>{error.message}</ErrorMessage>}
        <FormField label="Email" name="email" type="email" autoComplete="username" error={error} />
        <button className={buttonClass('primary')} type="submit" disabled={isSending}>
          {isSending ? 'Sending…' : 'Send a code'}
        </button>
      </form>
      <p className="mt-3">
        Remembered it? <TextLink to="/login">Log in</TextLink>
      </p>
    </AuthLayout>
  );
}
