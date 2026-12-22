import type { Content } from '@paths/engine';
import { cards, teaseCards } from './cards.ts';
import { careers } from './careers.ts';
import { dreams, expenses, hobbies, houses } from './items.ts';
import { segments } from './segments.ts';

export const content: Content = {
  segments,
  tuition: { DIRECT: 0, COURSE: 40, MED: 180, TECH: 120, ECON: 140, ART: 140, SCI: 140 },
  careers,
  cards,
  teaseCards,
  expenses,
  houses,
  hobbies,
  dreams,
};
