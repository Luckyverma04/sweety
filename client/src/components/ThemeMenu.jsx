import { Check } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useState, useSyncExternalStore } from 'react';
import { changeTheme, readTheme, subscribeTheme } from '../theme.js';
import Menu, { MENU_ITEM } from './Menu.jsx';
import { THEMES } from './themes.js';

export default function ThemeMenu() {
  // public/theme.js has already read the saved choice.
  const theme = useSyncExternalStore(subscribeTheme, readTheme);
  const { Icon: CurrentIcon } = THEMES.find((one) => one.value === theme);
  // The icon turns when the theme changes, and not each time a page opens.
  const [hasChanged, setHasChanged] = useState(false);

  function handleChange(newTheme) {
    changeTheme(newTheme);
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
