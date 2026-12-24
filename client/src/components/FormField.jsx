import { useEffect, useRef } from 'react';

// error is the last error of the whole form. It shows here only when this field is to blame.
export default function FormField({ label, name, error, ...inputProps }) {
  const inputRef = useRef(null);
  const hasError = error?.field === name;
  const messageId = `${name}-message`;

  useEffect(() => {
    if (hasError) inputRef.current.focus();
  }, [hasError]);

  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        {...inputProps}
        ref={inputRef}
        id={name}
        name={name}
        aria-invalid={hasError}
        aria-describedby={hasError ? messageId : undefined}
      />
      {hasError && (
        <p className="field-message" id={messageId}>
          {error.message}
        </p>
      )}
    </div>
  );
}
