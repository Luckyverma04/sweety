import { useOutletContext } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import ChoiceButtons from './ChoiceButtons.jsx';
import Panel from './Panel.jsx';

// The answer to the usage question, to change at any time. Only for someone who can choose: a
// logged in user of a server that counts.
export default function UsageChoice({ className, stays = 'The security entries above stay.' }) {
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
    <Panel title="Your choice" className={className}>
      <p className="mb-1 font-semibold">May Sweety count which pages and features you use?</p>
      <p className="mb-4 text-ink-soft">
        {usage === 'on' && 'You said yes. '}
        {usage === 'off' && 'You said no. '}
        {usage === 'ask' && 'You have not answered, so nothing is counted. '}
        {(usage === 'again' || usage === 'old') &&
          'You said yes before Sweety began to count more, so nothing is counted until you say yes again. '}
        No deletes at once what was counted about your use. {stays}
      </p>
      <ChoiceButtons
        chosen={usage === 'on' || usage === 'off' ? usage === 'on' : null}
        onChoose={choose}
      />
    </Panel>
  );
}
