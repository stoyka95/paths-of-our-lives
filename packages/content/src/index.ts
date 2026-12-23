import type { Content } from '@paths/engine';
import { cards, teaseCards } from './cards.ts';
import { careers } from './careers.ts';
import { dreams, expenses, goals, hobbies, houses, pets } from './items.ts';
import { segments } from './segments.ts';

export const content: Content = {
  segments,
  tuition: { DIRECT: 0, COURSE: 40, MED: 220, TECH: 90, ECON: 100, ART: 140, SCI: 140 },
  careers,
  cards,
  teaseCards,
  expenses,
  houses,
  hobbies,
  pets,
  dreams,
  goals,
};
