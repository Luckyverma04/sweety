import { MessageSquare, ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { buttonClass } from '../components/buttonClass.js';
import DeleteAccount from '../components/DeleteAccount.jsx';
import FeedbackDialog from '../components/FeedbackDialog.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import RemindersSettings from '../components/RemindersSettings.jsx';
import ThemeChoice from '../components/ThemeChoice.jsx';
import UsageChoice from '../components/UsageChoice.jsx';
import { useAuth } from '../context/useAuth.js';

function Feedback({ notify }) {
  const [isWriting, setIsWriting] = useState(false);
  const button = useRef(null);

  // The dialog has no Radix trigger, so the keyboard would be left at the top of the page.
  function close() {
    setIsWriting(false);
    setTimeout(() => button.current?.focus());
  }

  return (
    <Panel title="Feedback">
      <p className="mb-3 text-ink-soft">Tell the owner of this site about a problem or an idea.</p>
      <button
        ref={button}
        className={buttonClass('outline')}
        type="button"
        onClick={() => setIsWriting(true)}
      >
        <MessageSquare className="size-4" />
        Send feedback
      </button>
      {isWriting && <FeedbackDialog notify={notify} onClose={close} />}
    </Panel>
  );
}

function Profile({ user }) {
  return (
    <Panel title="Your profile" className="lg:col-span-2">
      <div className="flex items-center gap-4">
        <span
          className="grid size-16 shrink-0 place-items-center rounded-full bg-accent-soft text-2xl font-bold text-accent"
          aria-hidden="true"
        >
          {[...user.name][0].toUpperCase()}
        </span>
        <dl className="grid min-w-0 gap-2 wrap-anywhere">
          <div>
            <dt className="text-sm text-ink-soft">Name</dt>
            <dd className="text-lg font-semibold">{user.name}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-soft">Email</dt>
            <dd>{user.email}</dd>
          </div>
        </dl>
      </div>
    </Panel>
  );
}

export default function Settings() {
  const { user, usage, canSendFeedback } = useAuth();
  const { notify } = useOutletContext();

  return (
    <>
      <PageHeader title="Settings" art="settings" subtitle="Your account and how Sweety looks." />
      <div className="grid gap-4 lg:grid-cols-3">
        <Profile user={user} />
        <Panel title="Privacy">
          <p className="mb-3 text-ink-soft">What is stored about you, why, and for how long.</p>
          <Link className={buttonClass('outline')} to="/privacy">
            <ShieldCheck className="size-4" />
            Read about privacy
          </Link>
        </Panel>
        <Panel title="Theme" className="lg:col-span-2">
          <ThemeChoice />
        </Panel>
        {canSendFeedback && <Feedback notify={notify} />}
        {/* The owner is never reminded. */}
        {!user.isOwner && <RemindersSettings className="lg:col-span-3" />}
        {usage && (
          <UsageChoice
            className="lg:col-span-2"
            stays="The security entries stay, as the privacy page says."
          />
        )}
        {!user.isOwner && <DeleteAccount />}
      </div>
    </>
  );
}
