import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';

// What a page with a code needs to know. It is kept in the browser's history, so a refresh does not
// lose it, and the wait goes on. So a password must never be in it.
export function getCodeState(email, { resendInSeconds }) {
  return { email, resendAt: Date.now() + resendInSeconds * 1000 };
}

// Opens the page for the code of a new account.
export function useCodePage() {
  const { rememberPassword } = useAuth();
  const navigate = useNavigate();

  return ({ email, password }, answer) => {
    rememberPassword({ email, password });
    navigate('/verify-email', { state: getCodeState(email, answer) });
  };
}
