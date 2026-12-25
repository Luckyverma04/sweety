import { useState } from 'react';
import FormField from '../components/FormField.jsx';

// The code from the phone, or one of the recovery codes on paper. Both are sent as "code".
export default function CodeInput() {
  const [isRecovery, setIsRecovery] = useState(false);

  return (
    <div>
      <FormField
        key={String(isRecovery)}
        label={isRecovery ? 'Recovery code' : 'Code from your phone'}
        name="code"
        autoComplete={isRecovery ? 'off' : 'one-time-code'}
        inputMode={isRecovery ? 'text' : 'numeric'}
      />
      <p className="mt-1.5 text-sm text-ink-soft">
        {isRecovery
          ? '16 characters. Each recovery code works once.'
          : '6 digits. A phone with a wrong clock shows codes that are refused.'}
      </p>
      <button
        className="min-h-11 font-semibold text-accent underline underline-offset-4"
        type="button"
        onClick={() => setIsRecovery(!isRecovery)}
      >
        {isRecovery ? 'Use the code from the phone' : 'Use a recovery code'}
      </button>
    </div>
  );
}
