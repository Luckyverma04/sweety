import { useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { buttonClass } from '../components/buttonClass.js';
import CodeField from '../components/CodeField.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import PasswordField from '../components/PasswordField.jsx';
import ResendCode from '../components/ResendCode.jsx';
import TextLink from '../components/TextLink.jsx';
import { useAuth } from '../context/useAuth.js';
import { getCodeState } from '../hooks/useCodePage.js';

// Register and Login lead here when a new account still needs the code from the email.
export default function VerifyEmail() {
  const { user, typed, logIn } = useAuth();
  const { email, resendAt } = useLocation().state ?? {};
  const navigate = useNavigate();
  const formRef = useRef(null);
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);
  // After a refresh the password is no longer known, and the form asks for it.
  const knownPassword = typed?.email === email ? typed?.password : undefined;

  function readDetails() {
    const fields = Object.fromEntries(new FormData(formRef.current));
    return { email, password: knownPassword, ...fields };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSending(true);
    setError(null);
    try {
      await logIn(readDetails(), '/api/auth/verify-email');
    } catch (failure) {
      setError(failure);
      setIsSending(false);
    }
  }

  // The server sends a new code when someone tries to log in to an unfinished account.
  async function resend() {
    setError(null);
    try {
      const answer = await logIn(readDetails());
      if (!answer.user) navigate('.', { replace: true, state: getCodeState(email, answer) });
      return true;
    } catch (failure) {
      setError(failure);
      return false;
    }
  }

  if (user) return <Navigate to="/dashboard" replace />;
  if (!email) return <Navigate to="/login" replace />;

  return (
    <AuthLayout title="Check your email">
      <p className="-mt-3 mb-6">
        We have sent an email to <strong className="wrap-anywhere">{email}</strong>. Enter the code
        from it to finish your account.
      </p>
      <form className="grid gap-5" ref={formRef} onSubmit={handleSubmit} noValidate>
        {error && !error.field && <ErrorMessage>{error.message}</ErrorMessage>}
        <CodeField error={error} />
        {knownPassword === undefined && (
          <PasswordField label="Your password" autoComplete="current-password" error={error} />
        )}
        <button className={buttonClass('primary')} type="submit" disabled={isSending}>
          {isSending ? 'Checking…' : 'Verify email'}
        </button>
      </form>
      <ResendCode resendAt={resendAt} onResend={resend} />
      <p className="mt-3">
        Wrong address? <TextLink to="/register">Start again</TextLink>
      </p>
    </AuthLayout>
  );
}
