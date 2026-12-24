import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import FormField from '../components/FormField.jsx';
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
  if (user) return <Navigate to={from ?? '/readings'} replace />;

  return (
    <div className="auth">
      <p className="brand">Sweety</p>
      <h1>Log in</h1>
      {message && !error && (
        <p className="message" role="status">
          {message}
        </p>
      )}
      {error && !error.field && (
        <p className="message message-error" role="alert">
          {error.message}
        </p>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <FormField label="Email" name="email" type="email" autoComplete="username" error={error} />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          error={error}
        />
        <button className="button" type="submit" disabled={isSending}>
          {isSending ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p>
        New here? <Link to="/register">Create an account</Link>
      </p>
    </div>
  );
}
