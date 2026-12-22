import { type TextKey, useText } from '../i18n/index.ts';

interface PlaceholderScreenProps {
  title: TextKey;
  code?: string;
}

/** Dočasný obsah adres, které dostanou obrazovku až v pozdějších fázích. */
export function PlaceholderScreen({ title, code }: PlaceholderScreenProps) {
  const text = useText();
  return (
    <main className="flex min-h-dvh flex-col items-start justify-center gap-6 p-6 lg:p-16">
      <h1 className="font-bold text-3xl lg:text-5xl">{text(title, code ? { code } : {})}</h1>
      {title !== 'screen.notFound' && <p className="text-xl">{text('screen.unfinished')}</p>}
      <a href="/" className="font-semibold text-sign-blue text-xl underline underline-offset-4">
        {text('screen.back')}
      </a>
    </main>
  );
}
