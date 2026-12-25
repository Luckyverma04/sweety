import { Link } from 'react-router-dom';

// A link in a sentence below a form, high enough to hit with a finger.
export default function TextLink(linkProps) {
  return (
    <Link
      className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
      {...linkProps}
    />
  );
}
