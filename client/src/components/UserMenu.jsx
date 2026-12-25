import {
  ChevronDown,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth.js';
import FeedbackDialog from './FeedbackDialog.jsx';
import Menu, { MENU_ITEM } from './Menu.jsx';

export default function UserMenu({ notify }) {
  const { user, logOut, canSendFeedback } = useAuth();
  const [isWriting, setIsWriting] = useState(false);
  const menuButton = useRef(null);

  // The item that opened the dialog is gone with the menu, so the keyboard goes back to the menu.
  function closeFeedback() {
    setIsWriting(false);
    setTimeout(() => menuButton.current?.focus());
  }

  async function handleLogOut() {
    try {
      await logOut();
    } catch (error) {
      // The cookie is still there, so the user is still logged in.
      notify(error.message, true);
    }
  }

  const trigger = (
    <>
      <span
        className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent"
        aria-hidden="true"
      >
        {/* Spread into characters, because [0] on the text would cut an emoji in half. */}
        {[...user.name][0].toUpperCase()}
      </span>
      <span className="sr-only">Account of </span>
      <span className="max-w-40 truncate max-lg:sr-only">{user.name}</span>
      <ChevronDown className="hidden size-4 lg:block" />
    </>
  );

  return (
    <>
      <Menu trigger={trigger} triggerRef={menuButton}>
        <DropdownMenu.Label className="max-w-64 border-b border-line mb-1.5 px-3 pt-1.5 pb-3">
          <span className="block truncate font-semibold">{user.name}</span>
          <span className="block truncate text-ink-soft">{user.email}</span>
        </DropdownMenu.Label>
        {user.isOwner && (
          <DropdownMenu.Item className={MENU_ITEM} asChild>
            <Link to="/owner">
              <SlidersHorizontal className="size-4 text-ink-soft" />
              Control Center
            </Link>
          </DropdownMenu.Item>
        )}
        <DropdownMenu.Item className={MENU_ITEM} asChild>
          <Link to="/settings">
            <Settings className="size-4 text-ink-soft" />
            Settings
          </Link>
        </DropdownMenu.Item>
        <DropdownMenu.Item className={MENU_ITEM} asChild>
          <Link to="/privacy">
            <ShieldCheck className="size-4 text-ink-soft" />
            Privacy
          </Link>
        </DropdownMenu.Item>
        {canSendFeedback && (
          <DropdownMenu.Item className={MENU_ITEM} onSelect={() => setIsWriting(true)}>
            <MessageSquare className="size-4 text-ink-soft" />
            Send feedback
          </DropdownMenu.Item>
        )}
        <DropdownMenu.Item className={MENU_ITEM} onSelect={handleLogOut}>
          <LogOut className="size-4 text-ink-soft" />
          Log out
        </DropdownMenu.Item>
      </Menu>
      {isWriting && <FeedbackDialog notify={notify} onClose={closeFeedback} />}
    </>
  );
}
