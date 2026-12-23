import { content } from '@paths/content';
import { careerDef, type PlayerView } from '@paths/engine';
import { insideSentence, keyOf, type Text } from '../i18n/index.ts';

/** Název pozice; každý obor má vlastní a firma také. */
export function rankName(text: Text, careerId: string, level: number): string {
  const { field, firm } = careerDef(content, careerId);
  return text(keyOf('rank', firm ? 'FIRM' : field, String(level)));
}

/** „Kuchař, vedoucí provozu“ */
export function careerTitle(text: Text, { careerId, level }: { careerId: string; level: number }) {
  const career = text(keyOf('career', careerId));
  return text('career.title', { career, rank: insideSentence(rankName(text, careerId, level)) });
}

export const ownsFirm = ({ career }: Pick<PlayerView, 'career'>): boolean =>
  career !== null && careerDef(content, career.careerId).firm !== null;
