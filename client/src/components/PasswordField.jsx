import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import FormField from './FormField.jsx';

export default function PasswordField(fieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeOff : Eye;

  return (
    <FormField
      {...fieldProps}
      name="password"
      type={isVisible ? 'text' : 'password'}
      className="h-12 pr-12"
      end={
        <button
          type="button"
          className="grid size-11 place-items-center rounded-xl text-ink-soft hover:text-ink"
          aria-label={isVisible ? 'Hide password' : 'Show password'}
          onClick={() => setIsVisible(!isVisible)}
        >
          <Icon className="size-5" />
        </button>
      }
    />
  );
}
