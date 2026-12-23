import { type ReactNode, useEffect, useRef } from 'react';
import { useText } from '../i18n/index.ts';
import { Icon } from './Icon.tsx';

interface DialogProps {
  title: string;
  badge?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

/** Okno přes hru. Zavře ho křížek, Escape i klepnutí vedle. */
export function Dialog({ title, badge, onClose, children }: DialogProps) {
  const text = useText();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: klávesnicí se zavírá přes Escape, který řeší prohlížeč
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current?.close()}
      className="m-auto max-h-[92dvh] w-[min(46rem,94vw)] overflow-hidden rounded-sign bg-paper p-0 text-ink backdrop:bg-ink/55"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex items-center gap-4 bg-sign-blue px-6 py-4 text-paper">
          {badge}
          <h2 className="min-w-0 flex-1 truncate pt-1 font-bold text-title">{title}</h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label={text('life.close')}
            className="flex size-touch shrink-0 cursor-pointer items-center justify-center rounded-button bg-paper text-ink hover:bg-sign-yellow"
          >
            <Icon name="close" className="size-6" />
          </button>
        </header>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </dialog>
  );
}
