import { Ban, CircleCheck } from 'lucide-react';

// State as an icon and a word, never a colour alone.
export default function UserStatus({ status }) {
  const isDisabled = status === 'disabled';
  const Icon = isDisabled ? Ban : CircleCheck;
  return (
    <span className={`inline-flex items-center gap-1.5 ${isDisabled ? 'font-semibold text-danger' : ''}`}>
      <Icon className="size-4" aria-hidden="true" />
      {isDisabled ? 'Disabled' : 'Active'}
    </span>
  );
}
