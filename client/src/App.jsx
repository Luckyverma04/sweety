import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AuthLayout from './components/AuthLayout.jsx';
import LoadError from './components/LoadError.jsx';
import Logo from './components/Logo.jsx';
import PrivacyFrame from './components/PrivacyFrame.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import World from './components/World.jsx';
import { useAuth } from './context/useAuth.js';
import { usePageViews } from './hooks/usePageViews.js';
import Dashboard from './pages/Dashboard.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import Privacy from './pages/Privacy.jsx';
import Readings from './pages/Readings.jsx';
import Register from './pages/Register.jsx';
import Reports from './pages/Reports.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Settings from './pages/Settings.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';

// The Control Center is a file of its own, which only the owner's browser ever asks for.
const OwnerApp = lazy(() => import('./owner/OwnerApp.jsx'));

function Pages() {
  const { user, isLoading, isSlow, loadError } = useAuth();
  usePageViews();

  // Until /me answers, nobody knows if the user is logged in, so no page may show yet.
  if (isLoading || loadError) {
    return (
      <main className="mx-auto max-w-md px-4 py-24">
        <div className="tile grid gap-6 p-6">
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
        </div>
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
      <Route element={<PrivacyFrame />}>
        <Route path="/privacy" element={<Privacy />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/readings" element={<Readings />} />
        <Route path="/reports/:type?" element={<Reports />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      {/* For anyone else this is an address like any other that does not exist. */}
      {user?.isOwner && (
        <Route
          path="/owner/*"
          element={
            <Suspense fallback={<p className="px-4 py-24 text-center" role="status">Loading…</p>}>
              <OwnerApp />
            </Suspense>
          }
        />
      )}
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

// The world lies behind every page, also before anyone is logged in.
export default function App() {
  return (
    <>
      <World />
      <Pages />
    </>
  );
}
