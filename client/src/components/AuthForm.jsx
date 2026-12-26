// The title and the form of one page before the login, inside AuthLayout.
export default function AuthForm({ title, children }) {
  return (
    <>
      <title>{`${title} – Sweety`}</title>
      <h1 className="title mb-6">{title}</h1>
      {children}
    </>
  );
}
