import { type Language, type TextKey, useLanguage, useText } from '../../i18n/index.ts';
import type { Quality } from '../../scene/stage/quality.ts';
import { useStage } from '../../scene/stage/store.ts';
import { Dialog } from '../../ui/Dialog.tsx';
import { Segmented } from '../../ui/Segmented.tsx';

const LANGUAGES: readonly { id: Language; label: string }[] = [
  { id: 'cs', label: 'Čeština' },
  { id: 'en', label: 'English' },
];

interface MenuDialogProps {
  onClose: () => void;
  onLeave: () => void;
  /** Co se s hrou stane po odchodu. */
  leaveHow?: TextKey | undefined;
  onPause?: (() => void) | undefined;
}

const BUTTON =
  'min-h-14 cursor-pointer rounded-button bg-sign-blue px-6 pt-1 font-semibold text-body text-paper hover:bg-ink';

export function MenuDialog(props: MenuDialogProps) {
  const { onClose, onLeave, leaveHow = 'menu.leave.how', onPause } = props;
  const text = useText();
  const { language, setLanguage } = useLanguage();
  const quality = useStage((stage) => (stage.isQualityAuto ? 'auto' : stage.quality));
  const setQuality = (next: Quality | 'auto') =>
    useStage.setState(
      next === 'auto' ? { isQualityAuto: true } : { quality: next, isQualityAuto: false },
    );
  return (
    <Dialog title={text('menu.title')} onClose={onClose}>
      <div className="flex flex-col gap-6">
        <Segmented
          label={text('home.language')}
          options={LANGUAGES}
          value={language}
          onChange={setLanguage}
        />
        <Segmented
          label={text('menu.quality')}
          value={quality}
          onChange={setQuality}
          options={[
            { id: 'auto', label: text('menu.quality.auto') },
            { id: 'low', label: text('menu.quality.low') },
            { id: 'medium', label: text('menu.quality.medium') },
            { id: 'high', label: text('menu.quality.high') },
          ]}
        />
        {onPause && (
          <button type="button" onClick={onPause} className={`self-start ${BUTTON}`}>
            {text('menu.pause')}
          </button>
        )}
        <div className="flex flex-wrap items-center gap-4 border-sky border-t-2 pt-6">
          <button type="button" onClick={onLeave} className={BUTTON}>
            {text('menu.leave')}
          </button>
          <p className="flex-1 text-detail text-ink-soft">{text(leaveHow)}</p>
        </div>
      </div>
    </Dialog>
  );
}
