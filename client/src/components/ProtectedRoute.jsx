import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import Layout from './Layout.jsx';

export default function ProtectedRoute() {
  const { user, hasLoggedOut } = useAuth();
  const { pathname, search } = useLocation();

  // The key gives another account fresh pages, so nothing of the last person's stays on them.
  if (user) return <Layout key={user.id} />;

  // Someone who pressed Log out did not ask for this page, so Login gets no message and no address.
  const state = hasLoggedOut
    ? null
    : { from: pathname + search, message: 'Please log in to continue.' };
  return <Navigate to="/login" replace state={state} />;
}
