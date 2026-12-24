import FormField from './FormField.jsx';

// One field and not six boxes: pasting, correcting and a screen reader work without extra code, and
// phones offer the code from the email.
export default function CodeField({ error }) {
  return (
    <FormField
      label="6-digit code"
      name="code"
      className="h-14 text-2xl font-bold tracking-[0.25em]"
      inputMode="numeric"
      autoComplete="one-time-code"
      autoFocus
      error={error}
    />
  );
}
