import { useAuth } from '../context/useAuth.js';

export default function Readings() {
  const { today } = useAuth();

  return (
    <>
      <h1>Readings</h1>
      <p>Your readings for {today} will show here.</p>
    </>
  );
}
