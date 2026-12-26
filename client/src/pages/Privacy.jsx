import { useLocation } from 'react-router-dom';
import DeleteAccount from '../components/DeleteAccount.jsx';
import LoadError from '../components/LoadError.jsx';
import PrivacyFacts from '../components/PrivacyFacts.jsx';
import Skeleton from '../components/Skeleton.jsx';
import UsageChoice from '../components/UsageChoice.jsx';
import { useAuth } from '../context/useAuth.js';
import { useApi } from '../hooks/useApi.js';

export default function Privacy() {
  const { user, usage } = useAuth();
  const isDeleted = useLocation().state?.isDeleted;
  const { data, error, reload } = useApi('/api/privacy');

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <title>Privacy – Sweety</title>
      <div className="tile p-5 sm:p-6">
        <h1 className="title">Privacy</h1>
        <p className="mt-2 text-ink-soft">
          What this server stores about you, why, and for how long.
        </p>
      </div>
      {isDeleted && !user && (
        <p className="rounded-card border border-line bg-surface p-5 font-semibold" role="status">
          Your account and your diary have been deleted.
        </p>
      )}
      {error && <LoadError error={error} onRetry={reload} />}
      {!data && !error && <Skeleton className="h-96" />}
      {data && (
        <>
          <PrivacyFacts facts={data} />
          {usage && <UsageChoice />}
          {user && !user.isOwner && <DeleteAccount />}
        </>
      )}
    </div>
  );
}
