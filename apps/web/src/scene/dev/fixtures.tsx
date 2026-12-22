import type { ComponentType } from 'react';
import { TestCube } from './TestCube.tsx';

export interface FixtureProps {
  /** Čas scény v sekundách; null znamená, že běží normálně. */
  frozenTime: number | null;
}

function BrokenBlank() {
  return null;
}

function BrokenConsole(props: FixtureProps) {
  console.error('Schválně vyvolaná chyba pro ověření skriptu na snímky.');
  return <TestCube {...props} />;
}

const fixtures: Readonly<Record<string, ComponentType<FixtureProps>>> = {
  'test-cube': TestCube,
  // Na těchto dvou se ověřuje, že skript na snímky opravdu pozná rozbitou scénu.
  'broken-blank': BrokenBlank,
  'broken-console': BrokenConsole,
};

export function findFixture(name: string): ComponentType<FixtureProps> | undefined {
  return Object.hasOwn(fixtures, name) ? fixtures[name] : undefined;
}
