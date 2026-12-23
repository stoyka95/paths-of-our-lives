import type { GameView } from '@paths/engine';
import type { Beat } from '@paths/protocol';
import type { ShownChoice } from '../client/gameStore.ts';
import { isThrow } from '../client/shown.ts';
import type { Text } from '../i18n/index.ts';
import type { IconName } from '../ui/icons.ts';
import { describeDecision } from './describe.ts';
import { describeNews } from './news.ts';

export interface Activity {
  icon: IconName;
  title: string;
  detail?: string;
}

/** Jednou větou, co se právě děje na velké obrazovce. */
export function describeActivity(
  text: Text,
  view: GameView,
  beat: Beat | null,
  choice: ShownChoice | null,
): Activity {
  if (choice) {
    const { title, icon, choices } = describeDecision(text, view, choice.decision);
    const chosen = choices.find(({ id }) => id === choice.optionId);
    return { icon, title: chosen?.title ?? title, detail: title };
  }
  switch (beat?.kind) {
    case 'spin':
      return beat.spins.some(({ dice }) => dice)
        ? { icon: 'dice', title: text('activity.dice') }
        : { icon: 'wheel', title: text('activity.wheel') };
    case 'drive':
      return { icon: 'map', title: text('activity.drive') };
    case 'news': {
      const [item] = beat.items;
      if (item) return describeNews(text, view, item);
      break;
    }
    case 'round':
      return { icon: 'flag', title: text('hud.round', { round: beat.round }) };
  }
  const [only] = view.pending;
  if (!only || only.hidden || view.pending.length > 1) {
    return { icon: 'map', title: text('hud.waiting') };
  }
  if (isThrow(only)) return { icon: 'dice', title: text('activity.prep') };
  const { title, icon } = describeDecision(text, view, only);
  return { icon, title: text('activity.choosing'), detail: title };
}
