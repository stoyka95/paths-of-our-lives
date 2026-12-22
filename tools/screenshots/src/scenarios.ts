export interface Scenario {
  path: string;
  sizes: readonly Size[];
  /** U 3D scén se čeká na window.__sceneReady a kontroluje se plátno. */
  scene: boolean;
}

export type Size = keyof typeof SIZES;

export const SIZES = {
  table: { width: 1920, height: 1080 },
  phone: { width: 390, height: 844 },
} as const;

const scene = (fixture: string, sizes: readonly Size[] = ['table']): Scenario => ({
  path: `/dev/scene?fixture=${fixture}&time=1`,
  sizes,
  scene: true,
});

export const scenarios: Readonly<Record<string, Scenario>> = {
  home: { path: '/', sizes: ['table', 'phone'], scene: false },
  'test-cube': scene('test-cube', ['table', 'phone']),
};

/** Schválně rozbité scény. Spouštějí se jen jménem a musí skončit chybou. */
export const brokenScenarios: Readonly<Record<string, Scenario>> = {
  'broken-blank': scene('broken-blank'),
  'broken-console': scene('broken-console'),
};
