import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import ChoiceButtons from './ChoiceButtons.jsx';
import TextLink from './TextLink.jsx';

// Someone who said yes before Sweety counted more is told what is new.
const TEXTS = {
  ask: {
    question: 'May Sweety count which pages and features you use?',
    about:
      'The owner of this site sees it with your name: your path through the pages, about how long ' +
      'each was open, which features you used, and that you turned reminders on or off, marked one ' +
      'as read, dismissed it or put it off. What is in your readings is never part of it.',
  },
  // For a yes to any earlier list, so it does not say which of these that person has not seen.
  again: {
    question: 'May Sweety count more of what you use?',
    about:
      'Sweety counts more than before: your path through the pages, about how long each was open, ' +
      'when you open or close the reading form, when you change the theme, and when you turn ' +
      'reminders on or off, mark one as read, dismiss it or put it off. Nothing is counted until ' +
      'you say yes. No also deletes what was counted before.',
  },
};

// Asked once for each list, when there is an owner. Nothing is counted until the answer is Yes. It
// is part of the page and not a box over it, so nobody has to answer to go on.
export default function UsageQuestion({ notify }) {
  const { usage, chooseUsage } = useAuth();
  const { pathname } = useLocation();
  const text = TEXTS[usage];
  // The privacy and the settings page ask by themselves.
  if (!text || pathname === '/privacy' || pathname === '/settings') return null;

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
          {text.question}
        </h2>
        <p className="text-ink-soft">
          {text.about}{' '}
          <TextLink to="/privacy">What is stored</TextLink>
        </p>
      </div>
      <ChoiceButtons onChoose={choose} />
    </section>
  );
}
