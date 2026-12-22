export interface Scenario {
  path: string;
  sizes: readonly Size[];
  /** U 3D scén se čeká na window.__sceneReady a kontroluje se plátno. */
  scene: boolean;
  /** Snímek celé stránky, ne jen okna. */
  isFull?: boolean;
}

export type Size = keyof typeof SIZES;

export const SIZES = {
  table: { width: 1920, height: 1080 },
  phone: { width: 390, height: 844 },
} as const;

const scene = (fixture: string, sizes: readonly Size[] = ['table']): Scenario => ({
  path: `/dev/scene?fixture=${fixture}&time=1&quality=${process.env.SHOT_QUALITY ?? 'high'}`,
  sizes,
  scene: true,
});

export const scenarios: Readonly<Record<string, Scenario>> = {
  home: { path: '/', sizes: ['table'], scene: true },
  'home-phone': { path: '/', sizes: ['phone'], scene: false },
  'ui-parts': { path: '/dev/ui?part=parts', sizes: ['table'], scene: false },
  'ui-decisions': { path: '/dev/ui?part=decisions', sizes: ['table'], scene: false, isFull: true },
  lobby: { path: '/local', sizes: ['table'], scene: true },
  'overview-8': scene('overview-8'),
  'same-tile-8': scene('same-tile-8'),
  'follow-morning': scene('follow-morning'),
  'follow-center': scene('follow-center'),
  'follow-finance': scene('follow-finance'),
  'follow-outskirts': scene('follow-outskirts'),
  'follow-suburb': scene('follow-suburb'),
  'follow-tech': scene('follow-tech'),
  'follow-country': scene('follow-country'),
  'follow-evening': scene('follow-evening'),
  'junction-route': scene('junction-route'),
  vehicles: scene('vehicles'),
  finish: scene('finish'),
  title: scene('title'),
};

/** Schválně rozbité scény. Spouštějí se jen jménem a musí skončit chybou. */
export const brokenScenarios: Readonly<Record<string, Scenario>> = {
  'broken-blank': scene('broken-blank'),
  'broken-console': scene('broken-console'),
};
