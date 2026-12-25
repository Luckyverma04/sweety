import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { buttonClass } from '../components/buttonClass.js';
import ErrorMessage from '../components/ErrorMessage.jsx';
import FormField from '../components/FormField.jsx';
import PasswordField from '../components/PasswordField.jsx';
import TextLink from '../components/TextLink.jsx';
import { useAuth } from '../context/useAuth.js';
import { useCodePage } from '../hooks/useCodePage.js';

export default function Login() {
  const { user, logIn } = useAuth();
  // Sent by the page that led here: where to go after the login, and a message to show.
  const { from, message } = useLocation().state ?? {};
  const openCodePage = useCodePage();
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setError(null);
    try {
      const answer = await logIn(details);
      if (!answer.user) openCodePage(details, answer);
    } catch (failure) {
      setError(failure);
      setIsSending(false);
    }
  }

  // True after a login, and also when a logged-in user opens this address.
  if (user) return <Navigate to={from ?? '/dashboard'} replace />;

  return (
    <AuthLayout title="Log in">
      <form className="grid gap-5" onSubmit={handleSubmit} noValidate>
        {message && !error && (
          <p className="rounded-lg bg-accent-soft px-4 py-3" role="status">
            {message}
          </p>
        )}
        {error && !error.field && <ErrorMessage>{error.message}</ErrorMessage>}
        <FormField label="Email" name="email" type="email" autoComplete="username" error={error} />
        <PasswordField label="Password" autoComplete="current-password" error={error} />
        <button className={buttonClass('primary')} type="submit" disabled={isSending}>
          {isSending ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p className="mt-3">
        <TextLink to="/forgot-password">Forgot password?</TextLink>
      </p>
      <p>
        New here? <TextLink to="/register">Create an account</TextLink>
      </p>
    </AuthLayout>
  );
}
