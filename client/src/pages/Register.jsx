import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import AuthLayout from '../components/AuthLayout.jsx';
import { buttonClass } from '../components/buttonClass.js';
import ErrorMessage from '../components/ErrorMessage.jsx';
import FormField from '../components/FormField.jsx';
import PasswordField from '../components/PasswordField.jsx';
import TextLink from '../components/TextLink.jsx';
import { useAuth } from '../context/useAuth.js';
import { useCodePage } from '../hooks/useCodePage.js';

export default function Register() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const openCodePage = useCodePage();
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setError(null);
    try {
      const answer = await api('/api/auth/register', { method: 'POST', body: details });
      // Without a user in the answer, the account still needs the code from the email.
      if (answer.user) {
        navigate('/login', { state: { message: 'Your account is ready. Please log in.' } });
      } else {
        openCodePage(details, answer);
      }
    } catch (failure) {
      setError(failure);
      setIsSending(false);
    }
  }

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <AuthLayout title="Create your account">
      <form className="grid gap-5" onSubmit={handleSubmit} noValidate>
        {error && !error.field && <ErrorMessage>{error.message}</ErrorMessage>}
        <FormField label="Name" name="name" autoComplete="name" error={error} />
        <FormField label="Email" name="email" type="email" autoComplete="email" error={error} />
        <PasswordField
          label="Password (at least 8 characters)"
          autoComplete="new-password"
          error={error}
        />
        <button className={buttonClass('primary')} type="submit" disabled={isSending}>
          {isSending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-3">
        Already have an account? <TextLink to="/login">Log in</TextLink>
      </p>
    </AuthLayout>
  );
}
