import Panel from './Panel.jsx';

// Every line here has to be true for the code. facts is the answer of /api/privacy.
function Lines({ children }) {
  return <ul className="grid list-disc gap-2 pl-5">{children}</ul>;
}

function Diary({ isCollecting }) {
  return (
    <Panel title="Your diary">
      <Lines>
        <li>
          Your name, your email address and your password. The password is stored only as a hash,
          from which it cannot be read back.
        </li>
        <li>Your readings: each value, its slot and date, and when it was saved and changed.</li>
        <li>They are kept until you delete a reading or your account.</li>
        <li>
          The website shows your readings only to you.
          {isCollecting && ' The Control Center of the site’s owner never reads them.'}
        </li>
      </Lines>
    </Panel>
  );
}

function Reminders({ sendsEmails }) {
  return (
    <Panel title="Reminders, only if you turn them on">
      <Lines>
        <li>
          Your choices: which times of day, whether by email, and your time zone. They are kept until
          you delete your account.
        </li>
        <li>
          The reminders made for you: the date, the time of day, and whether you read, dismissed or
          put off each one. They are deleted after 30 days, at the next clean-up.
        </li>
        {sendsEmails && (
          <li>
            A reminder email names the time of day, such as “After lunch”, and nothing else about
            you. Anyone who can read your inbox can see it. Each one has a link that turns these
            emails off.
          </li>
        )}
        <li>The website shows your reminders only to you.</li>
      </Lines>
    </Panel>
  );
}

function Running({ sendsEmails, isCollecting }) {
  return (
    <Panel title="To keep you logged in and safe">
      <Lines>
        <li>
          One cookie keeps you logged in, for at most 7 days. There are no cookies for advertising
          or tracking. Your choice of theme is kept in your browser{isCollecting && ', and if you say yes to counting, a change of it is also counted'}.
        </li>
        <li>
          After you log out, the id of that login is kept until it would have expired, so that
          nobody can use it again.
        </li>
        <li>
          Your internet address is counted in the server’s memory for 15 minutes, to stop the
          guessing of passwords. Sweety does not store it.
        </li>
        {sendsEmails && (
          <li>
            Codes, notices and reminders are emailed by Brevo. An email never holds a reading or your
            name. Only a keyed hash of a code is stored. When a code confirmed your address is kept
            with your account. An account that is not confirmed is deleted after a day, at the next
            clean-up: the server cleans up when it starts and then twice a day.
          </li>
        )}
        <li>
          The companies that host this site can keep technical logs of their own, and a backup of
          the database for a while, also after something was deleted. Whoever runs the database can
          read everything in it.
        </li>
      </Lines>
    </Panel>
  );
}

function Statistics({ usageDays, accountDays, sendsEmails, isCountingOn = true }) {
  return (
    <>
      <Panel title="Security entries, kept without asking">
        <p className="mb-3">
          For {accountDays} days: that an account was made or its email confirmed, a login, a failed
          login, a log out, a refused code, a new password, a limit that was reached, and a deleted
          account. Each has the time and the kind of browser, system and device.
        </p>
        <Lines>
          <li>A failed login with an address that has no account is kept without the address.</li>
          <li>
            A list of your logins, with browser, system, kind of device, start and last use, until
            each one expires after 7 days.
          </li>
        </Lines>
      </Panel>
      <Panel title="Usage, only if you say yes">
        {!isCountingOn && (
          <p className="mb-3 font-semibold">Counting is switched off at the moment.</p>
        )}
        <p className="mb-3">
          For {usageDays} days: which pages you open and in what order, which reports you view and
          save as a file, that you added, changed or deleted a reading or sent a message, that you
          opened the reading form or closed it without saving, that you changed the theme and to
          which one, that you turned reminders on or off, and marked one as read, dismissed it or put
          it off, that a page had an error and of what kind, and how long the app took to open. Each has the time
          and the kind of browser, system and device.
        </p>
        <Lines>
          <li>
            Never a glucose value, the date or slot of a reading, what you type, a password, a code,
            an internet address, a recording of your screen, or anything made to recognise your
            device.
          </li>
          <li>
            Nothing of this is added until you say yes. A No deletes what was kept. If you said yes
            before this list grew, nothing is added until you say yes again.
          </li>
        </Lines>
      </Panel>
      <Panel title="Messages and numbers about the server">
        <Lines>
          <li>
            A message that you send with “Send feedback” is kept with your name for {accountDays}{' '}
            days. Numbers written in digits are replaced by “#” before it is stored. Numbers written
            as words stay.
          </li>
          <li>
            Without saying who, for {usageDays} days: how many requests each part of the server had
            in an hour and how long they took, and where the server failed.
          </li>
          {sendsEmails && (
            <li>
              Without the address, for {usageDays} days: what kind of email was sent or failed,
              and when.
            </li>
          )}
        </Lines>
      </Panel>
      <Panel title="What the owner of this site sees">
        <Lines>
          <li>
            Your name, your address shortened, when you joined and were last active, whether you
            said yes to counting, your logins, and the entries and messages above. The whole address
            is shown only on request, which is recorded.
          </li>
          <li>
            From the times of these entries the owner sees your visits, the pages in their order,
            about how long a page was open (an estimate) and what you started and did not finish.
          </li>
          <li>
            If you enter a reading right after you measure, the time of the entry “a reading was
            added” tells roughly when you measured.
          </li>
          <li>
            The owner can end your logins and disable your account, but cannot open your diary, log
            in as you or set your password.
          </li>
          <li>
            What the owner does is kept in a log for at least a year. After you delete your account
            it holds only your old user number.
          </li>
          <li>
            Old entries are deleted when the server starts and then twice a day, so one can stay a
            little longer than said here.
          </li>
        </Lines>
      </Panel>
    </>
  );
}

export default function PrivacyFacts({ facts }) {
  const { isCollecting, contact } = facts;
  return (
    <>
      <Diary isCollecting={isCollecting} />
      <Running sendsEmails={facts.sendsEmails} isCollecting={isCollecting} />
      <Reminders sendsEmails={facts.sendsEmails} />
      {isCollecting ? (
        <Statistics
          usageDays={facts.usageDays}
          accountDays={facts.accountDays}
          isCountingOn={facts.isCountingOn}
          sendsEmails={facts.sendsEmails}
        />
      ) : (
        <Panel title="Statistics">
          <p>This server collects no usage statistics.</p>
        </Panel>
      )}
      <Panel title="Questions">
        <p className="wrap-anywhere">
          {contact ? (
            <>
              Write to{' '}
              <a
                className="font-semibold text-accent underline underline-offset-4"
                href={`mailto:${contact}`}
              >
                {contact}
              </a>
              .
            </>
          ) : (
            'Ask the person who gave you the address of this site.'
          )}
        </p>
      </Panel>
    </>
  );
}
