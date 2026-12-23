import type { GameRecord, PlayerRecord } from './game.ts';
import { COUNTS, DUELS, FOCUSES } from './jobs.ts';
import type { Focus } from './strategies.ts';

/** Volby, které mají být v duelu rovnocenné: název kontroly a povolená odchylka od poloviny. */
const BANDS: Readonly<Record<string, readonly [string, number]>> = {
  path: ['Startovní cesta', 0.07],
  field: ['Univerzitní obor', 0.1],
  course: ['Odborný kurz', 0.1],
  learning: ['Vzdělávání', 0.1],
};
const FOCUS_NAMES: Readonly<Record<Focus, string>> = {
  WEALTH: 'jen peníze',
  HAPPINESS: 'jen štěstí',
  KNOWLEDGE: 'jen znalosti',
};

const mean = (values: readonly number[]) =>
  values.length === 0 ? Number.NaN : values.reduce((a, b) => a + b, 0) / values.length;
const num = (value: number) => (Number.isNaN(value) ? '—' : value.toFixed(1).replace('.', ','));
const percent = (share: number) => (Number.isNaN(share) ? '—' : `${num(share * 100)} %`);

const ratioText = (value: number) => value.toFixed(2).replace('.', ',');

function quantile(values: readonly number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.round(q * (sorted.length - 1))] ?? Number.NaN;
}

function table(title: string, head: string[], rows: string[][]): void {
  const widths = head.map((cell, i) =>
    Math.max(cell.length, ...rows.map((row) => row[i]?.length ?? 0)),
  );
  const line = (cells: string[]) =>
    cells
      .map((cell, i) => (i === 0 ? cell.padEnd(widths[i] ?? 0) : cell.padStart(widths[i] ?? 0)))
      .join('  ');
  console.log(`\n${title}`);
  console.log(line(head));
  console.log(widths.map((width) => '-'.repeat(width)).join('  '));
  for (const row of rows) console.log(line(row));
}

export interface Check {
  name: string;
  value: string;
  band: string;
  ok: boolean;
}

export function report(records: readonly GameRecord[]): Check[] {
  const groups = new Map<string, GameRecord[]>();
  for (const record of records) {
    const list = groups.get(record.group);
    if (list) list.push(record);
    else groups.set(record.group, [record]);
  }
  const of = (group: string) => groups.get(group) ?? [];
  const main: [string, GameRecord[]][] = [
    ...COUNTS.map((n): [string, GameRecord[]] => [`${n} hráči`, of(`base:${n}`)]),
  ];
  const checks: Check[] = [];
  const check = (
    name: string,
    value: number,
    min: number,
    max: number,
    unit: 'pct' | 'num' | 'ratio',
  ) => {
    const show = unit === 'pct' ? percent : unit === 'num' ? num : ratioText;
    const band = min === -Infinity ? `≤ ${show(max)}` : `${show(min)} až ${show(max)}`;
    checks.push({ name, value: show(value), band, ok: value >= min && value <= max });
  };

  const players = (games: readonly GameRecord[]) => games.flatMap((game) => game.players);
  const columns = main.map(([name]) => name);
  const metric = (label: string, value: (games: GameRecord[]) => string) => [
    label,
    ...main.map(([, games]) => value(games)),
  ];
  const avg = (key: (player: PlayerRecord) => number) => (games: GameRecord[]) =>
    num(mean(players(games).map(key)));
  const behind = (key: 'behind12' | 'behind18') => (games: GameRecord[]) => {
    const known = games.flatMap((game) => {
      const value = game[key];
      return value === null ? [] : [value ? 1 : 0];
    });
    return `${percent(mean(known))}${known.length < games.length ? '*' : ''}`;
  };

  table(
    'Partie',
    ['Ukazatel', ...columns],
    [
      metric('Počet partií', (games) => String(games.length)),
      metric('Kol průměr', (games) => num(mean(games.map((game) => game.rounds)))),
      metric('Kol 5. percentil', (games) =>
        String(
          quantile(
            games.map((g) => g.rounds),
            0.05,
          ),
        ),
      ),
      metric('Kol 95. percentil', (games) =>
        String(
          quantile(
            games.map((g) => g.rounds),
            0.95,
          ),
        ),
      ),
      metric(
        'Body Bohatství',
        avg((p) => p.wealth),
      ),
      metric(
        'Body Lásky',
        avg((p) => p.love),
      ),
      metric(
        'Body Odpočinku',
        avg((p) => p.rest),
      ),
      metric(
        'Body Znalostí',
        avg((p) => p.knowledge),
      ),
      metric(
        'Ceny',
        avg((p) => p.prizes),
      ),
      metric(
        'Body za sen',
        avg((p) => p.dreamPoints),
      ),
      metric(
        'Výsledné skóre',
        avg((p) => p.total),
      ),
      metric('Náskok 1. před 2.', (games) => num(mean(games.map((game) => game.spread)))),
      metric('První dva do 10 bodů', (games) =>
        percent(mean(games.map((game) => (game.spread <= 10 ? 1 : 0)))),
      ),
      metric('Vítěz nevedl po 12. kole', behind('behind12')),
      metric('Vítěz nevedl po 18. kole', behind('behind18')),
      metric('Hráči s půjčkou', (games) =>
        percent(mean(players(games).map((p) => (p.everLoan ? 1 : 0)))),
      ),
      metric(
        'Konečná pozice (1 až 6)',
        avg((p) => p.level),
      ),
      metric('Vysoká pozice (5 a víc)', (games) =>
        percent(mean(players(games).map((p) => (p.topLevel >= 5 ? 1 : 0)))),
      ),
      metric('Vrchol (pozice 6)', (games) =>
        percent(mean(players(games).map((p) => (p.topLevel >= 6 ? 1 : 0)))),
      ),
      metric('Měli vlastní firmu', (games) =>
        percent(mean(players(games).map((p) => (p.hadFirm ? 1 : 0)))),
      ),
    ],
  );
  console.log('(* jen z partií, které do toho kola došly)');

  /** Průměrný podíl na vítězství hráčů s danou vlastností; férový je 1 / počet hráčů. */
  const winTable = (title: string, keys: (player: PlayerRecord) => readonly string[]) => {
    const perCount = COUNTS.map((n) => {
      const found = new Map<string, number[]>();
      for (const player of players(of(`base:${n}`))) {
        for (const key of keys(player)) {
          const list = found.get(key);
          if (list) list.push(player.win);
          else found.set(key, [player.win]);
        }
      }
      return found;
    });
    const names = [...new Set(perCount.flatMap((found) => [...found.keys()]))].sort();
    table(
      `Výhry podle: ${title}`,
      [title, ...COUNTS.flatMap((n) => [`${n} hr.`, `n(${n})`])],
      names.map((name) => [
        name,
        ...perCount.flatMap((found) => {
          const wins = found.get(name) ?? [];
          return [percent(mean(wins)), String(wins.length)];
        }),
      ]),
    );
  };
  console.log('\nFérový podíl: 2 hráči 50 %, 4 hráči 25 %, 8 hráčů 12,5 %.');
  winTable('startovní cesty (volná hra)', (p) => [p.path]);
  winTable('firmy', (p) => [p.hadFirm ? 'podnikal' : 'nepodnikal']);
  winTable('nejvyšší pozice', (p) => [`pozice ${p.topLevel}`]);
  winTable('pořadí místa', (p) => [`místo ${p.seat + 1}`]);
  winTable('snu', (p) => [p.dream]);
  table(
    'Splnění snů (volná hra, všechny počty hráčů)',
    ['Sen', 'Splněno', 'Zvolen'],
    (() => {
      const all = players(COUNTS.flatMap((n) => of(`base:${n}`)));
      return [...new Set(all.map((p) => p.dream))].sort().map((dream) => {
        const mine = all.filter((p) => p.dream === dream);
        return [dream, percent(mean(mine.map((p) => (p.dreamDone ? 1 : 0)))), String(mine.length)];
      });
    })(),
  );
  winTable('domu (koupil ho)', (p) => (p.houses.length > 0 ? p.houses : ['(žádný)']));
  winTable('perku', (p) => [p.perk ?? '(žádný)']);
  winTable('okruhu', (p) => (p.route ? [p.route] : []));
  winTable('druhé cesty', (p) => (p.secondRoute ? [p.secondRoute] : []));

  table(
    'Splnění společných cílů (podíl hráčů)',
    ['Cíl', 'Splněno', 'Vylosován'],
    (() => {
      const all = COUNTS.flatMap((n) => of(`base:${n}`)).flatMap((game) => game.goals);
      return [...new Set(all.map((goal) => goal.id))].sort().map((id) => {
        const mine = all.filter((goal) => goal.id === id);
        return [id, percent(mean(mine.map((goal) => goal.reached))), String(mine.length)];
      });
    })(),
  );

  table(
    'Strategie jednoho pilíře proti vyrovnaným botům (podíl výher)',
    ['Strategie', ...COUNTS.map((n) => `${n} hr.`)],
    FOCUSES.map((focus) => [
      FOCUS_NAMES[focus],
      ...COUNTS.map((n) => {
        // Zaměřený hráč sedí na místě, které se mezi partiemi střídá.
        const games = of(`focus:${focus}:${n}`);
        const share = mean(games.map((game, i) => game.players[i % n]?.win ?? 0));
        if (n === 2) check(`Strategie ${FOCUS_NAMES[focus]} (duel)`, share, -Infinity, 0.57, 'pct');
        return percent(share);
      }),
    ]),
  );

  for (const duel of DUELS) {
    const rows = duel.variants.map((mine) => {
      const shares: number[] = [];
      const against = duel.variants.map((other) => {
        if (other.id === mine.id) return '—';
        const forward = of(`duel:${duel.id}:${mine.id}:${other.id}`);
        const games = forward.length ? forward : of(`duel:${duel.id}:${other.id}:${mine.id}`);
        const first = forward.length > 0;
        // Lichá partie má místa prohozená.
        const share = mean(
          games.map((game, i) => game.players[(i % 2 === 0) === first ? 0 : 1]?.win ?? 0),
        );
        shares.push(share);
        return percent(share);
      });
      const total = mean(shares);
      const band = BANDS[duel.id];
      if (band)
        check(`${band[0]} ${mine.label} (duel)`, total, 0.5 - band[1], 0.5 + band[1], 'pct');
      return [mine.label, percent(total), ...against];
    });
    table(
      `Vynucené volby v duelu: ${duel.title} (podíl výher řádku)`,
      ['Volba', 'celkem', ...duel.variants.map((v) => `proti ${v.label}`)],
      rows,
    );
  }

  for (const n of COUNTS) {
    const games = of(`base:${n}`);
    const all = players(games);
    const top = mean(all.map((p) => (p.topLevel >= 6 ? 1 : 0)));
    check(`Vrchol kariéry, ${n} hráči`, top, 0.15, 0.4, 'pct');
    const pillars = [
      mean(all.map((p) => p.wealth)),
      mean(all.map((p) => p.love + p.rest)),
      mean(all.map((p) => p.knowledge)),
    ];
    const ratio = Math.max(...pillars) / Math.min(...pillars);
    check(`Poměr největšího a nejmenšího pilíře, ${n} hráči`, ratio, -Infinity, 2, 'ratio');
    check(`Délka partie, ${n} hráči (kol)`, mean(games.map((g) => g.rounds)), 22, 33, 'num');
  }
  for (const [n, min, max] of [
    [2, 0.3, 0.5],
    [4, 0.5, 0.75],
  ] as const) {
    const known = of(`base:${n}`).flatMap((g) => (g.behind12 === null ? [] : [g.behind12 ? 1 : 0]));
    check(`Napínavost: vítěz nevedl po 12. kole, ${n} hráči`, mean(known), min, max, 'pct');
  }

  table(
    'Přijatelná pásma (RULES.md kap. 16)',
    ['Kontrola', 'Hodnota', 'Pásmo', 'Výsledek'],
    checks.map((c) => [c.name, c.value, c.band, c.ok ? 'OK' : 'MIMO']),
  );
  return checks;
}
