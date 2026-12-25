import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';
import { changeTheme } from '../theme.js';
import Menu, { MENU_ITEM } from './Menu.jsx';

const THEMES = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'Same as device', Icon: Monitor },
];

export default function ThemeMenu() {
  // public/theme.js has already read the saved choice.
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? 'system');
  const { Icon: CurrentIcon } = THEMES.find((one) => one.value === theme);
  // The icon turns when the theme changes, and not each time a page opens.
  const [hasChanged, setHasChanged] = useState(false);

  function handleChange(newTheme) {
    changeTheme(newTheme);
    setTheme(newTheme);
    setHasChanged(true);
  }

  return (
    <Menu
      label="Theme"
      trigger={<CurrentIcon key={theme} className={`size-5 ${hasChanged ? 'animate-turn' : ''}`} />}
    >
      <DropdownMenu.RadioGroup value={theme} onValueChange={handleChange}>
        {THEMES.map(({ value, label, Icon }) => (
          <DropdownMenu.RadioItem key={value} value={value} className={MENU_ITEM}>
            <Icon className="size-4 text-ink-soft" />
            {label}
            <DropdownMenu.ItemIndicator className="ml-auto">
              <Check className="size-4 text-accent" />
            </DropdownMenu.ItemIndicator>
          </DropdownMenu.RadioItem>
        ))}
      </DropdownMenu.RadioGroup>
    </Menu>
  );
}
