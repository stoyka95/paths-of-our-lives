import { content } from '@paths/content';
import { careerDef, type GameEvent, type GameView, type Reason } from '@paths/engine';
import type { NewsItem } from '@paths/protocol';
import { cardKey, keyOf, type Text } from '../i18n/index.ts';
import { money } from '../ui/format.ts';
import type { IconName } from '../ui/icons.ts';
import { rankName } from './career.ts';

export interface NewsText {
  title: string;
  detail?: string;
  icon: IconName;
  /** Jednou za život: dostane slavnostní animaci. */
  isBig: boolean;
}

const REASON_ICONS: Partial<Record<Reason, IconName>> = {
  topLevel: 'briefcase',
  studentBonus: 'cap',
  tuition: 'cap',
  startJob: 'briefcase',
  hobby: 'leaf',
  career: 'briefcase',
  interview: 'briefcase',
  course: 'book',
  business: 'briefcase',
  fullCar: 'family',
  babysitting: 'child',
  volunteering: 'pet',
  gift: 'heart',
  lottery: 'wheel',
  single: 'star',
  work: 'briefcase',
  retirement: 'sunset',
  retirementSpin: 'sunset',
  projectDeclined: 'handshake',
};

/** Text zprávy na ceduli. Neznámý důvod změny má aspoň své jméno a minci. */
export function describeNews(text: Text, view: GameView, { event, count }: NewsItem): NewsText {
  const nameOf = (id: string | null) => view.players.find((player) => player.id === id)?.name ?? '';
  const careerIn = (id: string) =>
    view.players.find((player) => player.id === id)?.career?.careerId ?? null;
  const named = (ids: readonly string[]) => ids.map(nameOf).join(', ');
  const say = (title: string, icon: IconName, detail?: string, isBig = false): NewsText => ({
    title,
    icon,
    isBig,
    ...(detail ? { detail } : {}),
  });

  switch (event.type) {
    case 'CHANGED':
      return say(text(keyOf('reason', event.reason)), REASON_ICONS[event.reason] ?? 'coin');
    case 'PROMOTED': {
      const career = careerIn(event.playerId);
      const rank = career ? rankName(text, career, event.level) : String(event.level);
      const isFirm = career !== null && careerDef(content, career).firm !== null;
      const title = text(isFirm ? 'news.PROMOTED.firm' : 'news.PROMOTED', { rank });
      return say(title, isFirm ? 'trend' : 'medal', undefined, true);
    }
    case 'CAREER_SET': {
      const isFirm = careerDef(content, event.careerId).firm !== null;
      const career = text(keyOf('career', event.careerId));
      return say(
        text(isFirm ? 'news.CAREER_SET.firm' : 'news.CAREER_SET', { career }),
        'briefcase',
        rankName(text, event.careerId, event.level),
      );
    }
    case 'FIRM_YEAR': {
      const id = careerIn(event.playerId);
      const how = {
        career: id ? text(keyOf('career', id)) : '',
        rank: id ? rankName(text, id, event.level) : '',
      };
      const key = keyOf('news', 'FIRM_YEAR', event.year);
      const icon = event.year === 'GREAT' ? 'trend' : 'receipt';
      return say(text(key), icon, text(keyOf(key, 'how'), how));
    }
    case 'GRADUATED':
      return say(
        text(event.isDoctorate ? 'news.DOCTORATE' : 'news.GRADUATED', {
          field: text(keyOf('field', event.field)),
        }),
        'cap',
        undefined,
        true,
      );
    case 'CARD_DRAWN':
      return say(text(cardKey(event.cardId)), 'card');
    case 'EXPENSE_DRAWN':
      return say(text(keyOf('expense', event.expenseId)), 'receipt');
    case 'EXPENSE_WAIVED':
      return say(text('news.EXPENSE_WAIVED'), 'receipt', text('trend.TAX_HOLIDAY'));
    case 'HOUSE_BOUGHT':
      return say(
        text('news.HOUSE_BOUGHT', { house: text(keyOf('house', event.houseId)) }),
        'house',
      );
    case 'HOUSE_SOLD':
      return say(
        text('news.HOUSE_SOLD', { house: text(keyOf('house', event.houseId)) }),
        'house',
        event.buyerId
          ? text('news.HOUSE_SOLD.how', { name: nameOf(event.buyerId) })
          : text('news.HOUSE_SOLD.bank'),
      );
    case 'HOUSE_RENOVATED':
      return say(
        text('news.HOUSE_RENOVATED', {
          renovation: text(keyOf('renovation', event.renovation)),
          house: text(keyOf('house', event.houseId)),
        }),
        'house',
      );
    case 'PASSENGER_ADDED':
      return passengerNews(event, count);
    case 'HOBBY_SET':
      return say(text('news.HOBBY_SET', { hobby: text(keyOf('hobby', event.hobbyId)) }), 'leaf');
    case 'PROJECT_DONE':
      return say(
        text('news.PROJECT_DONE', { card: text(cardKey(event.cardId)) }),
        'handshake',
        named([event.ownerId, event.guestId]),
      );
    case 'PROJECT_DECLINED':
      return say(text('news.PROJECT_DECLINED', { card: text(cardKey(event.cardId)) }), 'handshake');
    case 'TEASED':
      return say(
        text(cardKey(event.cardId)),
        'card',
        text('news.TEASED.how', { owner: nameOf(event.ownerId), target: nameOf(event.targetId) }),
      );
    case 'PERK_UNLOCKED':
      return say(
        text('news.PERK_UNLOCKED', { perk: text(keyOf('perk', event.perk)) }),
        'star',
        text(keyOf('perk', event.perk, 'how')),
        true,
      );
    case 'LOTTERY_DRAWN':
      return say(
        text('news.LOTTERY_DRAWN', { numbers: event.numbers.join(', ') }),
        'wheel',
        text('news.LOTTERY_DRAWN.how', {
          names: named(event.winners.map((winner) => winner.playerId)),
        }),
      );
    case 'NUMBER_BOUGHT':
      return say(
        text('news.NUMBER_BOUGHT', { number: event.number }),
        'dice',
        text('news.NUMBER_BOUGHT.how', { pay: money(event.pay) }),
      );
    case 'DUEL_WON':
      return say(
        text('news.DUEL_WON', { name: nameOf(event.winnerId) }),
        'dice',
        text('news.DUEL_WON.how', {
          high: event.high,
          low: event.low,
          name: nameOf(event.loserId),
        }),
      );
    case 'MET':
      return say(text(keyOf('news', event.outcome)), 'handshake', named(event.playerIds));
    case 'GOAL_REACHED':
      return say(
        text('news.GOAL_REACHED', { goal: text(keyOf('goal', event.goalId)) }),
        'flag',
        text('news.GOAL_REACHED.how', { points: event.points }),
        true,
      );
    case 'RETIRED':
      return say(
        event.rank === null
          ? text('news.RETIRED')
          : text('news.RETIRED.rank', { rank: event.rank }),
        'sunset',
        undefined,
        true,
      );
    case 'FINAL_STRETCH_STARTED':
      return say(
        text('news.FINAL_STRETCH_STARTED'),
        'flag',
        text('news.FINAL_STRETCH_STARTED.how'),
      );
    case 'TREND_STARTED':
      return say(
        text(keyOf('trend', event.trend)),
        'trend',
        text(keyOf('trend', event.trend, 'how')),
      );
    case 'TREND_ENDED':
      return say(text('news.TREND_ENDED', { trend: text(keyOf('trend', event.trend)) }), 'trend');
    default:
      // Zbylé události mají vlastní scénu a zprávou se nikdy nestanou (toBeats).
      throw new Error(`Událost ${event.type} nemá zprávu.`);
  }

  function passengerNews(
    added: Extract<GameEvent, { type: 'PASSENGER_ADDED' }>,
    howMany: number,
  ): NewsText {
    if (added.passenger === 'PARTNER') return say(text('news.PARTNER'), 'rings', undefined, true);
    if (added.passenger !== 'CHILD') {
      const pet = text(keyOf('pet', added.passenger));
      return say(text('news.PET', { pet }), 'pet', undefined, true);
    }
    return say(text(howMany > 1 ? 'news.TWINS' : 'news.CHILD'), 'child', undefined, true);
  }
}
