import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';
import Menu, { MENU_ITEM } from './Menu.jsx';

const THEMES = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'Same as device', Icon: Monitor },
];

// index.css reads data-theme. Without it, the colours follow the device.
function applyTheme(theme) {
  if (theme === 'system') {
    delete document.documentElement.dataset.theme;
    localStorage.removeItem('sweety-theme');
  } else {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('sweety-theme', theme);
  }
}

export default function ThemeMenu() {
  // public/theme.js has already read the saved choice.
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? 'system');
  const { Icon: CurrentIcon } = THEMES.find((one) => one.value === theme);

  function handleChange(newTheme) {
    applyTheme(newTheme);
    setTheme(newTheme);
  }

  return (
    <Menu label="Theme" trigger={<CurrentIcon className="size-5" />}>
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
