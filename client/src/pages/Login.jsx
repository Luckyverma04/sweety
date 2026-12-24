import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { buttonClass } from '../components/buttonClass.js';
import ErrorMessage from '../components/ErrorMessage.jsx';
import FormField from '../components/FormField.jsx';
import PasswordField from '../components/PasswordField.jsx';
import { useAuth } from '../context/useAuth.js';

export default function Login() {
  const { user, logIn } = useAuth();
  // Sent by the page that led here: where to go after the login, and a message to show.
  const { from, message } = useLocation().state ?? {};
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setError(null);
    try {
      await logIn(details);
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
        New here?{' '}
        <Link
          className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
          to="/register"
        >
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
