import { useEffect, useRef } from 'react';

// error is the last error of the whole form. It shows here only when this field is to blame.
// as is the kind of field: 'input' or 'select'.
export default function FormField({ label, name, error, as: Field = 'input', ...fieldProps }) {
  const fieldRef = useRef(null);
  const hasError = error?.field === name;
  const messageId = `${name}-message`;

  useEffect(() => {
    if (hasError) fieldRef.current.focus();
  }, [hasError]);

  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <Field
        {...fieldProps}
        ref={fieldRef}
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
