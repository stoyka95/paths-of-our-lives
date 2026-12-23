export interface Scenario {
  path: string;
  sizes: readonly Size[];
  /** U 3D scén se čeká na window.__sceneReady a kontroluje se plátno. */
  scene: boolean;
  /** Prvek, který se objeví až po odkrývání. */
  waitFor?: string;
  /** Na co klepnout před snímkem. */
  click?: string;
  /** Slavnostní efekty se při omezeném pohybu nekreslí. */
  isMoving?: boolean;
  /** Celá stránka po jednotlivých oknech, ne jen začátek. */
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

const party = (kind: string, fixture: string, time: number): Scenario => ({
  path: `/dev/scene?fixture=${fixture}&party=${kind}&time=${time}&quality=high`,
  sizes: ['table'],
  scene: true,
  isMoving: true,
});

export const scenarios: Readonly<Record<string, Scenario>> = {
  home: { path: '/', sizes: ['table'], scene: true },
  'party-confetti': party('confetti', 'follow-center', 0.8),
  'party-hearts': party('hearts', 'follow-suburb', 1.1),
  landings: {
    path: '/dev/scene?fixture=follow-country&land&time=0.55&quality=high',
    sizes: ['table'],
    scene: true,
    isMoving: true,
  },
  fireworks: party('none', 'finish', 2.1),
  'look-avatar': {
    path: '/dev/ui?part=look',
    sizes: ['table'],
    scene: false,
    click: 'button:has-text("Postava")',
  },
  'look-avatar-phone': {
    path: '/dev/ui?part=look&phone&lang=cs',
    sizes: ['phone'],
    scene: false,
    click: 'button:has-text("Postava")',
  },
  'look-car': {
    path: '/dev/ui?part=look',
    sizes: ['table'],
    scene: false,
    click: 'button:has-text("Auto")',
  },
  'look-car-phone': {
    path: '/dev/ui?part=look&phone&lang=uk',
    sizes: ['phone'],
    scene: false,
    click: 'button:has-text("Авто")',
  },
  'look-color': {
    path: '/dev/ui?part=look',
    sizes: ['table'],
    scene: false,
    click: 'button:has-text("Barva")',
  },
  'look-color-phone': {
    path: '/dev/ui?part=look&phone&lang=en',
    sizes: ['phone'],
    scene: false,
    click: 'button:has-text("Colour")',
  },
  'home-phone': { path: '/', sizes: ['phone'], scene: false },
  'ui-parts': { path: '/dev/ui?part=parts', sizes: ['table'], scene: false },
  'ui-dice': { path: '/dev/ui?part=dice', sizes: ['table'], scene: false },
  lottery: { path: '/dev/ui?part=lottery', sizes: ['table'], scene: false },
  'lottery-phone': { path: '/dev/ui?part=lottery&phone&lang=uk', sizes: ['phone'], scene: false },
  'results-uk': { path: '/dev/ui?part=results&seats=8&lang=uk', sizes: ['table'], scene: false },
  'stories-uk': {
    path: '/dev/ui?part=results&seats=4&stories&lang=uk',
    sizes: ['table'],
    scene: false,
  },
  'results-4': { path: '/dev/ui?part=results&seats=4', sizes: ['table'], scene: false },
  'results-8': { path: '/dev/ui?part=results&seats=8', sizes: ['table'], scene: false },
  'stories-4': { path: '/dev/ui?part=results&seats=4&stories', sizes: ['table'], scene: false },
  'stories-8': { path: '/dev/ui?part=results&seats=8&stories', sizes: ['table'], scene: false },
  'result-phone': {
    path: '/dev/ui?part=results&seats=4&phone=p1',
    sizes: ['phone'],
    scene: false,
    waitFor: 'dl',
  },
  goals: { path: '/dev/ui?part=goals', sizes: ['table', 'phone'], scene: false },
  'goals-uk': { path: '/dev/ui?part=goals&seats=8&lang=uk', sizes: ['table'], scene: false },
  'watch-cs': { path: '/dev/ui?part=watch&lang=cs', sizes: ['phone'], scene: false },
  'watch-en': { path: '/dev/ui?part=watch&round=14&lang=en', sizes: ['phone'], scene: false },
  'watch-uk': { path: '/dev/ui?part=watch&round=14&lang=uk', sizes: ['phone'], scene: false },
  'results-teams': { path: '/dev/ui?part=results&seats=8&teams', sizes: ['table'], scene: false },
  'results-teams-4': { path: '/dev/ui?part=results&seats=4&teams', sizes: ['table'], scene: false },
  'longest-cs': { path: '/dev/ui?part=longest&lang=cs', sizes: ['table'], scene: false },
  'longest-en': { path: '/dev/ui?part=longest&lang=en', sizes: ['table'], scene: false },
  'longest-uk': { path: '/dev/ui?part=longest&lang=uk', sizes: ['table'], scene: false },
  'longest-card-cs': {
    path: '/dev/ui?part=longest&kind=CARD_CHOICE&lang=cs',
    sizes: ['table'],
    scene: false,
  },
  'longest-phone-cs': {
    path: '/dev/ui?part=longest&phone&lang=cs',
    sizes: ['phone'],
    scene: false,
  },
  'longest-phone-en': {
    path: '/dev/ui?part=longest&phone&lang=en',
    sizes: ['phone'],
    scene: false,
  },
  'longest-phone-uk': {
    path: '/dev/ui?part=longest&phone&lang=uk',
    sizes: ['phone'],
    scene: false,
  },
  'longest-card-phone-cs': {
    path: '/dev/ui?part=longest&phone&kind=CARD_CHOICE&lang=cs',
    sizes: ['phone'],
    scene: false,
  },
  'longest-card-phone-en': {
    path: '/dev/ui?part=longest&phone&kind=CARD_CHOICE&lang=en',
    sizes: ['phone'],
    scene: false,
  },
  'longest-card-phone-uk': {
    path: '/dev/ui?part=longest&phone&kind=CARD_CHOICE&lang=uk',
    sizes: ['phone'],
    scene: false,
  },
  'ui-decisions': { path: '/dev/ui?part=decisions', sizes: ['table'], scene: false, isFull: true },
  'ui-decisions-en': {
    path: '/dev/ui?part=decisions&lang=en',
    sizes: ['table'],
    scene: false,
    isFull: true,
  },
  'ui-decisions-uk': {
    path: '/dev/ui?part=decisions&lang=uk',
    sizes: ['table'],
    scene: false,
    isFull: true,
  },
  ...Object.fromEntries(
    ['de', 'fr', 'sk', 'pl', 'it', 'es'].flatMap((lang) => {
      const screen = (part: string, sizes: readonly Size[], isFull = false): Scenario => ({
        path: `/dev/ui?part=${part}&lang=${lang}`,
        sizes,
        scene: false,
        isFull,
      });
      return [
        [`ui-decisions-${lang}`, screen('decisions', ['table'], true)],
        [`longest-${lang}`, screen('longest', ['table'])],
        [`longest-phone-${lang}`, screen('longest&phone', ['phone'])],
        [`look-${lang}`, screen('look&phone', ['phone'])],
        [`watch-${lang}`, screen('watch&round=14', ['phone'])],
        [`results-${lang}`, screen('results&seats=4', ['table'])],
        [`stories-${lang}`, screen('results&seats=4&stories', ['table'])],
      ];
    }),
  ),
  lobby: { path: '/local', sizes: ['table'], scene: true },
  'lobby-rules': { path: '/local', sizes: ['table', 'phone'], scene: true, click: 'summary' },
  'overview-8': scene('overview-8'),
  'overview-start': scene('overview-start'),
  'overview-middle': scene('overview-middle'),
  ...Object.fromEntries(
    ['tower', 'wheel', 'observatory'].flatMap((name) =>
      [0, 1, 2, 3, 4].map((level) => [`${name}-${level}`, scene(`${name}-${level}`)]),
    ),
  ),
  'same-tile-8': scene('same-tile-8'),
  'follow-morning': scene('follow-morning'),
  'follow-center': scene('follow-center'),
  'follow-finance': scene('follow-finance'),
  'follow-outskirts': scene('follow-outskirts'),
  'follow-suburb': scene('follow-suburb'),
  'follow-tech': scene('follow-tech'),
  'follow-country': scene('follow-country'),
  'follow-lake': scene('follow-lake'),
  'follow-wind': scene('follow-wind'),
  'follow-party': scene('follow-party'),
  'junction-second': scene('junction-second'),
  'follow-evening': scene('follow-evening'),
  bridge: scene('bridge'),
  'follow-island': scene('follow-island'),
  'island-evening': scene('island-evening'),
  'soft-center': scene('follow-center&quality=medium&soft'),
  'young-center': scene('follow-center&young'),
  'young-suburb': scene('follow-suburb&young'),
  'young-tile': scene('same-tile-8&young'),
  'young-finance': scene('follow-finance&young'),
  meet: scene('meet'),
  'junction-route': scene('junction-route'),
  clinic: scene('clinic'),
  'clinic-evening': scene('clinic-evening'),
  'clinic-city': scene('clinic-city'),
  shelter: scene('shelter'),
  'shelter-lake': scene('shelter-lake'),
  'dice-air': scene('arena&dice=blue-6-3-0.62'),
  'dice-wait': scene('arena&dice=yellow'),
  'dice-result': scene('arena-evening&dice=red-6-3'),
  'dice-tall': scene('arena&dice=green-2-4', ['phone']),
  vehicles: scene('vehicles'),
  'vehicles-crew': scene('vehicles-crew'),
  finish: scene('finish'),
  title: scene('title'),
  'houses-1': scene('houses-1'),
  'houses-2': scene('houses-2'),
  'houses-3': scene('houses-3'),
  'houses-4': scene('houses-4'),
  'houses-5': scene('houses-5'),
  'houses-evening': scene('houses-evening'),
  'houses-map': scene('houses-map'),
  'house-family': scene('house-family'),
  'house-family-sale': scene('house-family-sale'),
  'house-loft': scene('house-loft'),
  'house-penthouse': scene('house-penthouse'),
  'house-villa-evening': scene('house-villa-evening'),
};

/** Schválně rozbité scény. Spouštějí se jen jménem a musí skončit chybou. */
export const brokenScenarios: Readonly<Record<string, Scenario>> = {
  'broken-blank': scene('broken-blank'),
  'broken-console': scene('broken-console'),
  'broken-access': { path: '/dev/ui?part=broken', sizes: ['phone'], scene: false },
};
