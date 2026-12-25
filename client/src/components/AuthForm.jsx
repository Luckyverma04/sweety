// The title and the form of one page before the login, inside AuthLayout.
export default function AuthForm({ title, children }) {
  return (
    <>
      <title>{`${title} – Sweety`}</title>
      <h1 className="title mb-7 max-md:pr-12">{title}</h1>
      {children}
    </>
  );
}
