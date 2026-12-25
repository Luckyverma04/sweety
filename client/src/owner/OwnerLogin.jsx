import { useState } from 'react';
import { Link } from 'react-router-dom';
import { confirmOwnerCookie } from '../api.js';
import ErrorMessage from '../components/ErrorMessage.jsx';
import Logo from '../components/Logo.jsx';
import PasswordField from '../components/PasswordField.jsx';
import SubmitButton from '../components/SubmitButton.jsx';
import CodeInput from './CodeInput.jsx';
import { ownerApi } from './ownerApi.js';

// The second step: the password again and a code from the phone. Title is the heading to draw,
// which over a page is the one of the dialog.
export default function OwnerLogin({ onOpen, Title }) {
  const [error, setError] = useState(null);
  const [isSending, setIsSending] = useState(false);

  const heading = <h1 className="owner-title mt-8">Confirm that it is you</h1>;

  async function handleSubmit(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setError(null);
    try {
      const opened = await ownerApi('/login', { method: 'POST', body });
      await confirmOwnerCookie();
      onOpen(opened);
    } catch (failure) {
      setError(failure);
    }
    setIsSending(false);
  }

  // A card, so that the words never lie on the pictures of the world behind them.
  return (
    <div className="tile w-full max-w-100 p-5 sm:p-8">
      <title>Control Center – Sweety</title>
      <Logo />
      {Title ? <Title asChild>{heading}</Title> : heading}
      <form className="mt-6 grid gap-5" onSubmit={handleSubmit} noValidate>
        {error && <ErrorMessage>{error.message}</ErrorMessage>}
        <PasswordField label="Password" autoComplete="current-password" />
        <CodeInput />
        <SubmitButton isSending={isSending} sendingText="Opening…">
          Open the Control Center
        </SubmitButton>
      </form>
      <p className="mt-3">
        <Link
          className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
          to="/dashboard"
        >
          Back to my diary
        </Link>
      </p>
    </div>
  );
}
