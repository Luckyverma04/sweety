import Scene from './Scene.jsx';

// The top of a page: a banner with its picture, and the name of the page in the browser's tab too.
// isPending hides a subtitle that is not true yet, but keeps its room: on a narrow phone it can
// take two lines. children are the controls of the page.
export default function PageHeader({ title, tabTitle = title, subtitle, isPending, art, children }) {
  return (
    <div className="tile relative mb-4 overflow-hidden sm:flex print:mb-2">
      <title>{`${tabTitle} – Sweety`}</title>
      <Scene name={art} className="scene-fade-left h-20 w-full sm:order-2 sm:h-auto sm:w-[38%] sm:max-w-md print:hidden" />
      <div className="min-w-0 flex-1 bg-linear-to-r from-surface to-gold/40 p-4 sm:p-6 print:bg-none print:p-0">
        <h1 className="title wrap-anywhere">{title}</h1>
        <p className={`mt-1 min-h-7 text-ink-soft ${isPending ? 'invisible' : ''}`}>{subtitle}</p>
        {children && <div className="mt-3">{children}</div>}
      </div>
    </div>
  );
}
