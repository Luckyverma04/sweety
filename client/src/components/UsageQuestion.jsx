import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import ChoiceButtons from './ChoiceButtons.jsx';
import TextLink from './TextLink.jsx';

// Asked once, when there is an owner. Nothing is counted until the answer is Yes. It is part of
// the page and not a box over it, so nobody has to answer to go on.
export default function UsageQuestion({ notify }) {
  const { usage, chooseUsage } = useAuth();
  const { pathname } = useLocation();
  // The privacy page asks by itself.
  if (usage !== 'ask' || pathname === '/privacy') return null;

  async function choose(share) {
    try {
      await chooseUsage(share);
      notify('Saved. You can change this on the Privacy page.');
    } catch (error) {
      notify(error.message, true);
    }
  }

  return (
    <section
      className={
        'mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-card ' +
        'border border-line bg-surface p-4 shadow-card sm:px-6 print:hidden'
      }
      aria-labelledby="usage-question"
    >
      <div className="max-w-prose">
        <h2 className="font-semibold" id="usage-question">
          May Sweety count which pages and features you use?
        </h2>
        <p className="text-ink-soft">
          It helps to improve the app. What is in your readings is never part of it.{' '}
          <TextLink to="/privacy">What is stored</TextLink>
        </p>
      </div>
      <ChoiceButtons onChoose={choose} />
    </section>
  );
}
