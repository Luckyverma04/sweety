import Scene from './Scene.jsx';

// The picture on top on a phone, and at the side from a tablet on.
const ON_TOP = 'h-28 w-full';
// For a page where the numbers matter more: a phone shows it small, beside the title.
const BESIDE = 'max-sm:absolute max-sm:top-3 max-sm:right-2 max-sm:h-14 max-sm:w-24';

// The top of a page: a banner with its picture, and the name of the page in the browser's tab too.
// isPending hides a subtitle that is not true yet, but keeps its room: on a narrow phone it can
// take two lines. phone is 'beside' or 'none' for a picture that is small or gone on a phone.
// children are the controls of the page.
export default function PageHeader({ title, tabTitle = title, subtitle, isPending, art, phone, children }) {
  const onPhone = { beside: BESIDE, none: 'max-sm:hidden' }[phone] ?? ON_TOP;
  return (
    <div className="tile relative mb-4 overflow-hidden bg-linear-to-r from-surface to-gold/40 sm:flex print:mb-2 print:bg-none">
      <title>{`${tabTitle} – Sweety`}</title>
      <Scene
        name={art}
        isFirst
        className={`${onPhone} sm:order-2 sm:h-auto sm:w-[38%] sm:max-w-md print:hidden`}
      />
      <div className="min-w-0 flex-1 p-4 sm:p-6 print:p-0">
        {/* The small picture stands beside the title, so the line below has the whole width. */}
        <h1 className={`title wrap-anywhere ${phone === 'beside' ? 'max-sm:min-h-12' : ''}`}>
          {title}
        </h1>
        <p className={`mt-1 min-h-7 text-ink-soft ${isPending ? 'invisible' : ''}`}>{subtitle}</p>
        {children && <div className="mt-3">{children}</div>}
      </div>
    </div>
  );
}
