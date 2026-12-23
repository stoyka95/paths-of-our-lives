import type { Content } from '@paths/engine';
import { cards, teaseCards } from './cards.ts';
import { careers, tuition } from './careers.ts';
import { dreams, expenses, goals, hobbies, houses, pets } from './items.ts';
import { segments } from './segments.ts';

export const content: Content = {
  segments,
  tuition,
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
