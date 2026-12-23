import { DUEL, THROW_OPTIONS } from './constants.ts';
import {
  addStyle,
  ask,
  type Context,
  change,
  others,
  playerById,
  rollDice,
  success,
} from './context.ts';
import { payNumbers } from './numbers.ts';
import { teamsOf } from './scoring.ts';
import type { DecisionOption, Interaction, Player } from './types.ts';

type Duel = Extract<Interaction, { kind: 'DUEL' }>;

/** Poražený platí jen z hotovosti, souboj nikoho nedostane do dluhů. */
const stakeOf = (loser: Player) => Math.min(DUEL.STAKE, loser.cash);

/** Vyzvat jde každého, kdo ještě jede a nehraje ve stejném týmu. */
function rivalsOf(ctx: Context, player: Player): Player[] {
  const ids = ctx.state.players.map(({ id }) => id);
  const team = teamsOf(ids, ctx.state.config.teams).find((group) => group.includes(player.id));
  return others(ctx, player).filter(
    (rival) => rival.retirement === null && !team?.includes(rival.id),
  );
}

export function duelTile(ctx: Context, player: Player): void {
  const rivals = rivalsOf(ctx, player);
  if (rivals.length === 0) return watch(ctx, player);
  const options = rivals.map(
    (rival): DecisionOption => ({
      id: rival.id,
      params: { playerId: rival.id, gain: stakeOf(rival) + DUEL.PRIZE },
    }),
  );
  options.push({ id: 'watch', preview: { rest: DUEL.WATCHING_REST } });
  ask(ctx, player, 'DUEL', options, 'watch', { price: DUEL.STAKE });
}

function watch(ctx: Context, player: Player): void {
  change(ctx, player, { rest: DUEL.WATCHING_REST }, 'duel');
}

export function decideDuel(ctx: Context, player: Player, optionId: string): void {
  if (optionId === 'watch') return watch(ctx, player);
  addStyle(ctx, player, 'ADVENTURE');
  ctx.state.interactions.push({
    kind: 'DUEL',
    ownerId: player.id,
    rivalId: optionId,
    thrown: {},
  });
}

const FORCES: readonly DecisionOption[] = Object.entries(THROW_OPTIONS).map(([id, force]) => ({
  id,
  params: { force },
}));

/** Vyzvaný hází druhý, takže už ví, kolik musí přehodit. */
export function askThrow(ctx: Context, duel: Duel, playerId: string): void {
  const fromId = playerId === duel.ownerId ? duel.rivalId : duel.ownerId;
  const rolled = duel.thrown[fromId];
  ask(ctx, playerById(ctx.state, playerId), 'DUEL_THROW', [...FORCES], 'spin', {
    fromId,
    price: DUEL.STAKE,
    ...(rolled === undefined ? {} : { rolled }),
  });
}

export function decideThrow(ctx: Context, player: Player, optionId: string): void {
  const duel = ctx.state.currentInteraction;
  if (duel?.kind !== 'DUEL') return;
  const force = THROW_OPTIONS[optionId as keyof typeof THROW_OPTIONS];
  const sum = rollDice(ctx, player, force, 'DUEL');
  duel.thrown[player.id] = sum;
  payNumbers(ctx, sum);
}

/**
 * Vrátí souboj zpět, dokud nehodil i vyzvaný. Vyzyvatel hází naslepo, proto bere remízu
 * a jen jemu k výhře přidá banka.
 */
export function turnDuel(ctx: Context, duel: Duel): Interaction | null {
  const own = duel.thrown[duel.ownerId];
  const other = duel.thrown[duel.rivalId];
  if (own === undefined || other === undefined) {
    askThrow(ctx, duel, duel.rivalId);
    return duel;
  }
  const owner = playerById(ctx.state, duel.ownerId);
  const rival = playerById(ctx.state, duel.rivalId);
  const isOwnerBetter = own >= other;
  const [winner, loser] = isOwnerBetter ? [owner, rival] : [rival, owner];
  const stake = stakeOf(loser);
  ctx.events.push({
    type: 'DUEL_WON',
    winnerId: winner.id,
    loserId: loser.id,
    high: Math.max(own, other),
    low: Math.min(own, other),
  });
  change(ctx, winner, { cash: stake + (isOwnerBetter ? DUEL.PRIZE : 0) }, 'duel');
  change(ctx, loser, { cash: -stake }, 'duel');
  success(ctx, winner);
  return null;
}
