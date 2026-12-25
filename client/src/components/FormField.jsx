import { useEffect, useRef } from 'react';

const FIELD =
  'w-full rounded-xl border-[1.5px] border-line-strong bg-surface px-3 text-ink ' +
  'aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger';

// error is the last error of the whole form. It shows here only when this field is to blame.
// as is the kind of field: 'input' or 'select'. end is shown inside the field, on the right.
// className sets at least the height.
export default function FormField({
  label,
  name,
  error,
  as: Field = 'input',
  end,
  className = 'h-12',
  ...fieldProps
}) {
  const fieldRef = useRef(null);
  const hasError = error?.field === name;
  const messageId = `${name}-message`;

  useEffect(() => {
    if (hasError) fieldRef.current.focus();
  }, [hasError]);

  return (
    <div>
      <label className="mb-1.5 block font-semibold" htmlFor={name}>
        {label}
      </label>
      <div className="relative">
        <Field
          {...fieldProps}
          ref={fieldRef}
          id={name}
          name={name}
          className={`${FIELD} ${className}`}
          aria-invalid={hasError}
          aria-describedby={hasError ? messageId : undefined}
        />
        {end && <div className="absolute inset-y-0 right-0 flex items-center">{end}</div>}
      </div>
      {hasError && (
        <p className="mt-1.5 text-danger" id={messageId}>
          {error.message}
        </p>
      )}
    </div>
  );
}
