import { CircleAlert } from 'lucide-react';

// For an error that belongs to no field. role="alert" makes a screen reader say it at once.
export default function ErrorMessage({ children }) {
  return (
    <p className="flex gap-2.5 rounded-lg bg-danger-soft px-4 py-3 text-danger" role="alert">
      <CircleAlert className="mt-0.5 size-5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
