import { useLocation, useOutletContext } from 'react-router-dom';
import ChoiceButtons from '../components/ChoiceButtons.jsx';
import DeleteAccount from '../components/DeleteAccount.jsx';
import LoadError from '../components/LoadError.jsx';
import Panel from '../components/Panel.jsx';
import PrivacyFacts from '../components/PrivacyFacts.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { useAuth } from '../context/useAuth.js';
import { useApi } from '../hooks/useApi.js';

// Only for someone who can choose: a logged in user of a server that counts.
function Choice() {
  const { usage, chooseUsage } = useAuth();
  const { notify } = useOutletContext();

  async function choose(share) {
    try {
      await chooseUsage(share);
      notify(share ? 'Sweety now counts your use.' : 'Nothing is counted about your use.');
    } catch (error) {
      notify(error.message, true);
    }
  }

  return (
    <Panel title="Your choice">
      <p className="mb-1 font-semibold">May Sweety count which pages and features you use?</p>
      <p className="mb-4 text-ink-soft">
        {usage === 'on' && 'You said yes. '}
        {usage === 'off' && 'You said no. '}
        {usage === 'ask' && 'You have not answered, so nothing is counted. '}
        {(usage === 'again' || usage === 'old') &&
          'You said yes before Sweety began to count more, so nothing is counted until you say yes again. '}
        No deletes at once what was counted about your use. The security entries above stay.
      </p>
      <ChoiceButtons
        chosen={usage === 'on' || usage === 'off' ? usage === 'on' : null}
        onChoose={choose}
      />
    </Panel>
  );
}

export default function Privacy() {
  const { user, usage } = useAuth();
  const isDeleted = useLocation().state?.isDeleted;
  const { data, error, reload } = useApi('/api/privacy');

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <title>Privacy – Sweety</title>
      <div>
        <h1 className="title">Privacy</h1>
        <p className="mt-2 text-lg text-ink-soft">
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
          {usage && <Choice />}
          {user && !user.isOwner && <DeleteAccount />}
        </>
      )}
    </div>
  );
}
