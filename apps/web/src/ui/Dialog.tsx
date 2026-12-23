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
      className="m-auto max-h-[92dvh] w-[min(46rem,94vw)] glass overflow-hidden rounded-[2rem] p-0 text-ink"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex items-center gap-4 px-7 pt-6 pb-2">
          {badge}
          <h2 className="min-w-0 flex-1 truncate font-bold text-title">{title}</h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label={text('life.close')}
            className="flex size-touch shrink-0 cursor-pointer items-center justify-center rounded-full bg-fill text-ink hover:bg-pane"
          >
            <Icon name="close" className="size-6" />
          </button>
        </header>
        <div className="overflow-y-auto px-7 pt-3 pb-7">{children}</div>
      </div>
    </dialog>
  );
}
