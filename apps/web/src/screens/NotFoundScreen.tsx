import { useText } from '../i18n/index.ts';

export function NotFoundScreen() {
  const text = useText();
  return (
    <main className="flex min-h-dvh flex-col items-start justify-center gap-6 p-6 lg:p-16">
      <h1 className="font-bold text-3xl lg:text-5xl">{text('screen.notFound')}</h1>
      <a href="/" className="font-semibold text-sign-blue text-xl underline underline-offset-4">
        {text('screen.back')}
      </a>
    </main>
  );
}
