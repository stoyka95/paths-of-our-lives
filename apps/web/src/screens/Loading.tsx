import { useEffect, useState } from 'react';
import { useText } from '../i18n/index.ts';
import { Icon } from '../ui/Icon.tsx';

const TEXT_AFTER_MS = 3000;

/** Čekání na mapu; text přijde až tehdy, když to trvá déle. */
export function Loading() {
  const text = useText();
  const [isSlow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), TEXT_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div
      role="status"
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-sky"
    >
      <Icon name="wheel" className="loading-wheel size-24 text-brass-deep" />
      <p className={`font-semibold text-xl ${isSlow ? '' : 'invisible'}`}>
        {text('screen.loading')}
      </p>
    </div>
  );
}
