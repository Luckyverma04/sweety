import { RadioGroup } from 'radix-ui';
import { useSyncExternalStore } from 'react';
import { changeTheme, readTheme, subscribeTheme } from '../theme.js';
import { THEMES } from './themes.js';

// The theme as 3 large choices, for the Settings page. The menu in the header has the same ones.
export default function ThemeChoice() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme);

  return (
    <RadioGroup.Root
      className="grid gap-2 sm:grid-cols-3"
      aria-label="Theme"
      value={theme}
      onValueChange={changeTheme}
    >
      {THEMES.map(({ value, label, Icon }) => (
        <RadioGroup.Item
          key={value}
          value={value}
          className={
            'flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border ' +
            'border-line-strong px-2 py-3 text-center font-semibold hover:bg-quiet ' +
            'data-[state=checked]:border-accent data-[state=checked]:bg-accent-soft ' +
            'data-[state=checked]:ring-1 data-[state=checked]:ring-accent'
          }
        >
          <Icon className="size-5 text-accent" aria-hidden="true" />
          {label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
