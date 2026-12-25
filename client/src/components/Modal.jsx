import { Dialog } from 'radix-ui';

// A box over the page, after the Dialog and Alert Dialog of shadcn/ui (MIT). Radix keeps the focus
// inside, closes it with Escape and hides the page behind it from screen readers.
// kind is Radix's Dialog or its AlertDialog, which does not close with a click outside.
export default function Modal({ kind: Kind = Dialog, title, description, onClose, children }) {
  return (
    <Kind.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Kind.Portal>
        <Kind.Overlay className="fixed inset-0 z-40 animate-appear bg-shade" />
        <Kind.Content
          className={
            'fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[calc(100dvh-2rem)] max-w-md ' +
            '-translate-y-1/2 animate-appear overflow-y-auto rounded-3xl bg-raised p-6 ' +
            // A long name without spaces must not leave the box.
            'wrap-anywhere shadow-float'
          }
        >
          <Kind.Title className="text-[1.375rem] leading-8 font-semibold">{title}</Kind.Title>
          <Kind.Description className="mt-1 mb-5 text-ink-soft">{description}</Kind.Description>
          {children}
        </Kind.Content>
      </Kind.Portal>
    </Kind.Root>
  );
}
