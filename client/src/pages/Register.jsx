import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import FormField from '../components/FormField.jsx';
import { useAuth } from '../context/useAuth.js';

export default function Register() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setError(null);
    try {
      await api('/api/auth/register', { method: 'POST', body: details });
      navigate('/login', { state: { message: 'Your account is ready. Please log in.' } });
    } catch (failure) {
      setError(failure);
      setIsSending(false);
    }
  }

  if (user) return <Navigate to="/readings" replace />;

  return (
    <div className="auth">
      <p className="brand">Sweety</p>
      <h1>Create your account</h1>
      {error && !error.field && (
        <p className="message message-error" role="alert">
          {error.message}
        </p>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <FormField label="Name" name="name" autoComplete="name" error={error} />
        <FormField label="Email" name="email" type="email" autoComplete="email" error={error} />
        <FormField
          label="Password (at least 8 characters)"
          name="password"
          type="password"
          autoComplete="new-password"
          error={error}
        />
        <button className="button" type="submit" disabled={isSending}>
          {isSending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  );
}
