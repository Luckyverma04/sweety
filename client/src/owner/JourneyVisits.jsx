import { ChevronRight } from 'lucide-react';
import { describeDetail, describeEvent, isTrouble } from './eventWords.js';
import { describeDevice, formatTime, formatWhen } from './format.js';
import { SOURCES } from './journeyWords.js';
import { useOwner } from './useOwner.js';
import { describeSeconds } from './visits.js';

function describeTimeOnPage(seconds) {
  if (seconds === null) return 'Time on the page not known';
  return `${describeSeconds(seconds)} on the page (estimated)`;
}

function Step({ step, timeZone }) {
  return (
    <li className="flex gap-3 px-4 py-2">
      <span className="w-12 shrink-0 text-ink-soft tabular-nums">
        {formatTime(step.at, timeZone)}
      </span>
      <span className="min-w-0">
        <span className={isTrouble(step.name) ? 'font-semibold text-danger' : 'font-semibold'}>
          {describeEvent(step.name)}
        </span>
        {step.detail && `: ${describeDetail(step.detail)}`}
        <span className="block text-sm text-ink-soft">
          {SOURCES[step.source]}
          {step.name === 'page_viewed' && ` · ${describeTimeOnPage(step.estimatedSeconds)}`}
        </span>
      </span>
    </li>
  );
}

function Visit({ visit, timeZone }) {
  const length =
    visit.estimatedSeconds === null
      ? 'One action'
      : `${describeSeconds(visit.estimatedSeconds)} (estimated)`;
  const ended = `ended on ${describeDetail(visit.exitPage)}`;
  let path = 'Pages not observed';
  if (visit.entryPage) path = `Started on ${describeDetail(visit.entryPage)}, ${ended}`;
  else if (visit.startedEarlier) {
    path = visit.exitPage ? `Started earlier, ${ended}` : 'Started earlier';
  }
  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-surface">
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-start gap-2 px-4 py-3 hover:bg-quiet">
          <ChevronRight
            className="mt-1 size-4 shrink-0 transition-transform group-open:rotate-90"
            aria-hidden="true"
          />
          <span className="min-w-0">
            <span className="block">
              <span className="font-semibold">{formatWhen(visit.startedAt, timeZone)}</span>
              {` · ${length}`}
              {visit.isReturn && ' · Returning visit'}
            </span>
            <span className="block text-ink-soft">{path}</span>
            {visit.isFormLeft && (
              <span className="block font-semibold">Reading form left unsaved</span>
            )}
            <span className="block text-sm text-ink-soft">
              {visit.devices.map(describeDevice).join(' and ')}
            </span>
          </span>
        </summary>
        <ol className="divide-y divide-line border-t border-line">
          {visit.steps.map((step) => (
            <Step key={step.id} step={step} timeZone={timeZone} />
          ))}
        </ol>
        {visit.moreSteps > 0 && (
          <p className="border-t border-line px-4 py-2 text-ink-soft">
            And {visit.moreSteps} more, which are not listed.
          </p>
        )}
      </details>
    </li>
  );
}

export default function JourneyVisits({ visits }) {
  const { timeZone } = useOwner();
  return (
    <ul className="grid gap-3">
      {visits.map((visit) => (
        <Visit key={visit.id} visit={visit} timeZone={timeZone} />
      ))}
    </ul>
  );
}
