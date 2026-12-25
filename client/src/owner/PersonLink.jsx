import { Link } from 'react-router-dom';

export default function PersonLink({ id, name }) {
  return (
    <Link
      className={
        'inline-flex min-h-11 items-center font-semibold text-accent underline ' +
        'underline-offset-4 wrap-anywhere lg:min-h-8'
      }
      to={`/owner/users/${id}`}
    >
      {name}
    </Link>
  );
}
