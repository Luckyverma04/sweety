import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';

export default function Header() {
  const { user, logOut } = useAuth();
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogOut() {
    setIsLoggingOut(true);
    setErrorMessage('');
    try {
      await logOut();
    } catch (error) {
      // The cookie is still there, so the user is still logged in.
      setErrorMessage(error.message);
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="header">
      <div className="header-row">
        <span className="brand">Sweety</span>
        <nav aria-label="Main">
          <NavLink to="/readings">Readings</NavLink>
          <NavLink to="/reports">Reports</NavLink>
        </nav>
        <span className="user-name" title={user.name}>
          {user.name}
        </span>
        <button
          className="button button-quiet"
          type="button"
          onClick={handleLogOut}
          disabled={isLoggingOut}
        >
          Log out
        </button>
      </div>
      {errorMessage && (
        <p className="message message-error" role="alert">
          {errorMessage}
        </p>
      )}
    </header>
  );
}
