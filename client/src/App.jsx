import { Navigate, Route, Routes } from 'react-router-dom';
import Header from './components/Header.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { useAuth } from './context/useAuth.js';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';
import Readings from './pages/Readings.jsx';
import Register from './pages/Register.jsx';
import Reports from './pages/Reports.jsx';

export default function App() {
  const { user, isLoading, loadError } = useAuth();

  // Until /me answers, nobody knows if the user is logged in, so no page may show yet.
  if (isLoading) {
    return (
      <main>
        <p>Loading…</p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main>
        <h1>Sweety</h1>
        <p className="message message-error" role="alert">
          {loadError}
        </p>
        <button className="button" type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
      </main>
    );
  }

  return (
    <>
      {user && <Header />}
      <main>
        <Routes>
          {/* Login sends a logged-in user on to Readings. */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/readings" element={<Readings />} />
            <Route path="/reports/:type?" element={<Reports />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}
