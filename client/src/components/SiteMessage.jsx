import { Info } from 'lucide-react';
import { useAuth } from '../context/useAuth.js';

// What the owner tells everyone, such as planned maintenance. Plain text.
export default function SiteMessage() {
  const { settings } = useAuth();
  if (!settings?.message) return null;

  return (
    <p className="mb-6 flex items-start gap-3 rounded-card border border-line bg-surface p-4 wrap-anywhere sm:px-6 print:hidden">
      <Info className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
      {settings.message}
    </p>
  );
}
