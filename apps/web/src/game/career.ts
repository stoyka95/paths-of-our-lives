import { content } from '@paths/content';
import { careerDef, type PlayerView } from '@paths/engine';
import { keyOf, type Text } from '../i18n/index.ts';

/** Název pozice; každý obor má vlastní a firma také. */
export function rankName(text: Text, careerId: string, level: number): string {
  const { field, firm } = careerDef(content, careerId);
  return text(keyOf('rank', firm ? 'FIRM' : field, String(level)));
}

const lowerFirst = (name: string): string => name.charAt(0).toLowerCase() + name.slice(1);

/** „Kuchař, vedoucí provozu“ */
export function careerTitle(text: Text, { careerId, level }: { careerId: string; level: number }) {
  const career = text(keyOf('career', careerId));
  return text('career.title', { career, rank: lowerFirst(rankName(text, careerId, level)) });
}

export const ownsFirm = ({ career }: Pick<PlayerView, 'career'>): boolean =>
  career !== null && careerDef(content, career.careerId).firm !== null;
