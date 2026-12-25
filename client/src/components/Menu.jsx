import { DropdownMenu } from 'radix-ui';
import { buttonClass } from './buttonClass.js';

// The look of one line in a menu.
export const MENU_ITEM =
  'flex h-11 cursor-pointer items-center gap-3 rounded-lg px-3 outline-none ' +
  'data-highlighted:bg-quiet data-disabled:opacity-60';

// A button that opens a list, after the Dropdown Menu of shadcn/ui (MIT). Radix adds the arrow
// keys, Escape and the roles for screen readers. label is only for a trigger without words.
export default function Menu({ label, trigger, triggerRef, children }) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        ref={triggerRef}
        className={buttonClass('ghost', 'min-w-11 px-2')}
        aria-label={label}
      >
        {trigger}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        className="z-30 min-w-48 animate-appear rounded-xl border border-line bg-raised p-1.5 shadow-float"
        align="end"
        sideOffset={8}
        collisionPadding={16}
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
