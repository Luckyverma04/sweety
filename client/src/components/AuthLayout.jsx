import DayArt from './DayArt.jsx';
import Logo from './Logo.jsx';
import ThemeMenu from './ThemeMenu.jsx';

// The frame of every page for people who are not logged in: a picture on one side, the form on the
// other. On a phone the picture is a band above the form.
export default function AuthLayout({ title, children }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] bg-surface md:grid-cols-2 md:grid-rows-1">
      <title>{`${title} – Sweety`}</title>
      <header className="relative h-52 overflow-hidden bg-art text-art-ink md:h-auto">
        <DayArt />
        <Logo className="absolute top-5 left-5 [&_svg]:text-art-dot md:top-10 md:left-10" />
        <div className="absolute inset-x-8 bottom-8 xl:bottom-16 text-center max-md:hidden">
          <p className="text-3xl leading-[1.1] font-bold tracking-tight lg:text-5xl">
            A day has
            <br />
            four moments.
          </p>
          <p className="mx-auto mt-4 max-w-60 max-lg:hidden xl:max-w-sm">
            In the morning, and after breakfast, lunch and dinner. Write down your glucose at each
            one, and see how your month looks.
          </p>
        </div>
      </header>
      <main className="relative flex p-5 md:p-8">
        <div className="absolute top-7 right-3 md:top-8 md:right-8">
          <ThemeMenu />
        </div>
        <div className="mx-auto w-full max-w-sm pt-3 md:my-auto">
          <h1 className="mb-7 text-3xl font-bold tracking-tight max-md:pr-12">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
