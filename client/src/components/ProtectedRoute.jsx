import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';

export default function ProtectedRoute() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (user) return <Outlet />;

  const state = { from: pathname, message: 'Please log in to continue.' };
  return <Navigate to="/login" replace state={state} />;
}
