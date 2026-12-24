// 4 dots on an arc: the 4 readings of a day. public/favicon.svg draws the same dots.
export default function Logo({ className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 text-xl font-bold tracking-tight ${className}`}
    >
      <svg
        className="h-5 w-7 text-accent"
        viewBox="0 0 28 20"
        fill="currentColor"
        aria-hidden="true"
      >
        <circle cx="3.5" cy="15.5" r="3.5" />
        <circle cx="9.5" cy="4.5" r="3.5" />
        <circle cx="18.5" cy="4.5" r="3.5" />
        <circle cx="24.5" cy="15.5" r="3.5" />
      </svg>
      Sweety
    </span>
  );
}
