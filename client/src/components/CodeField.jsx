import FormField from './FormField.jsx';

// One field and not six boxes: pasting, correcting and a screen reader work without extra code, and
// phones offer the code from the email.
export default function CodeField({ error }) {
  return (
    <FormField
      label="6-digit code"
      name="code"
      className="code-lines h-15 text-[1.75rem] font-semibold tracking-[0.3em] tabular-nums"
      inputMode="numeric"
      autoComplete="one-time-code"
      autoFocus
      error={error}
    />
  );
}
