import { Navigate, Route, Routes } from 'react-router-dom';
import AuthLayout from './components/AuthLayout.jsx';
import LoadError from './components/LoadError.jsx';
import Logo from './components/Logo.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { useAuth } from './context/useAuth.js';
import Dashboard from './pages/Dashboard.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import Readings from './pages/Readings.jsx';
import Register from './pages/Register.jsx';
import Reports from './pages/Reports.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';

export default function App() {
  const { isLoading, isSlow, loadError } = useAuth();

  // Until /me answers, nobody knows if the user is logged in, so no page may show yet.
  if (isLoading || loadError) {
    return (
      <main className="mx-auto grid max-w-md gap-6 px-4 py-24">
        <title>Sweety</title>
        <h1>
          <Logo />
        </h1>
        {loadError ? (
          <LoadError error={{ message: loadError }} onRetry={() => window.location.reload()} />
        ) : (
          <p className="text-ink-soft" role="status">
            {isSlow ? 'The server is waking up. This can take a minute.' : 'Loading…'}
          </p>
        )}
      </main>
    );
  }

  return (
    <Routes>
      {/* Login sends a logged-in user on to the Dashboard. */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/readings" element={<Readings />} />
        <Route path="/reports/:type?" element={<Reports />} />
      </Route>
      <Route
        path="*"
        element={
          <main>
            <NotFound />
          </main>
        }
      />
    </Routes>
  );
}
