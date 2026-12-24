import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p>This address does not exist.</p>
      <p>
        <Link to="/">Go to the start page</Link>
      </p>
    </>
  );
}
