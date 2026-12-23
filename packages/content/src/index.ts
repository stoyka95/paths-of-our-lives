import type { Content } from '@paths/engine';
import { cards, teaseCards } from './cards.ts';
import { careers } from './careers.ts';
import { dreams, expenses, goals, hobbies, houses, pets } from './items.ts';
import { segments } from './segments.ts';

export const content: Content = {
  segments,
  tuition: { DIRECT: 0, COURSE: 40, MED: 300, TECH: 100, ECON: 80, ART: 190, SCI: 170 },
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
