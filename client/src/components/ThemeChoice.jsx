import { RadioGroup } from 'radix-ui';
import { useSyncExternalStore } from 'react';
import { changeTheme, readTheme, subscribeTheme } from '../theme.js';
import { THEMES } from './themes.js';

// The theme as 3 large choices, for the Settings page. The menu in the header has the same ones.
export default function ThemeChoice() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme);

  return (
    <RadioGroup.Root
      className="grid grid-cols-3 gap-2"
      aria-label="Theme"
      value={theme}
      onValueChange={changeTheme}
    >
      {THEMES.map(({ value, label, Icon }) => (
        <RadioGroup.Item
          key={value}
          value={value}
          className={
            'flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border ' +
            'border-line-strong px-1 py-2 text-center leading-5 font-semibold max-sm:text-sm ' +
            'hover:bg-quiet sm:min-h-20 ' +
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
