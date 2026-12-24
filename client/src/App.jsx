import { useAuth } from './context/useAuth.js';

export default function App() {
  const { isLoading, loadError } = useAuth();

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
    <main>
      <h1>Sweety</h1>
      <p>Record your blood glucose readings and see your reports.</p>
    </main>
  );
}
