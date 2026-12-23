export type PlayerId = string;
export type NodeId = string;
/** Celé číslo v tisících: 50 znamená 50K. */
export type Thousands = number;

export type NodeType =
  | 'START'
  | 'PAYDAY'
  | 'ACTION'
  | 'HOUSE'
  | 'CAREER'
  | 'CLINIC'
  | 'SHELTER'
  | 'DUEL'
  | 'LOTTERY'
  | 'EXPENSE'
  | 'STOP';
export type StopKind =
  'GRADUATION' | 'WEDDING' | 'ROUTE' | 'LEARNING' | 'SECOND_ROUTE' | 'CELEBRATION' | 'RETIREMENT';
export type SegmentId =
  | 'JOB'
  | 'COURSE'
  | 'UNI'
  | 'CITY1'
  | 'CITY2'
  | 'FAMILY'
  | 'URBAN'
  | 'MID'
  | 'STUDY'
  | 'WORK'
  | 'COUNTRY'
  | 'COAST'
  | 'ISLAND'
  | 'CROSS'
  | 'LAKE'
  | 'WIND';

export interface BoardNode {
  id: NodeId;
  segment: SegmentId | 'START';
  type: NodeType;
  stop: StopKind | null;
  bonusKnowledge: number;
  isJunction: boolean;
  /** Prázdné = konec trasy, dvě a víc = rozhoduje volba na zastávce. */
  next: readonly NodeId[];
}

export interface Board {
  nodes: Readonly<Record<NodeId, BoardNode>>;
  order: readonly NodeId[];
  start: NodeId;
}

export type PetId = 'dog' | 'cat' | 'parrot' | 'turtle';
export type FieldId =
  | 'DIRECT'
  | 'CRAFT'
  | 'GASTRO'
  | 'RESCUE'
  | 'MED'
  | 'TECH'
  | 'ENG'
  | 'ECON'
  | 'LAW'
  | 'ART'
  | 'SCI'
  | 'EDU';
/** Jak moc firmě kolísají tržby (RULES.md kap. 10). */
export type FirmRisk = 'STEADY' | 'NORMAL' | 'WILD';
export type FirmYear = 'CRISIS' | 'WEAK' | 'NORMAL' | 'GREAT';
export type StyleTag = 'SAVER' | 'WORK' | 'ADVENTURE' | 'SOCIAL';
export type WorkMode = 'FULL' | 'FLEX_REST' | 'FLEX_TOKEN';
export type Renovation = 'SOLAR' | 'GARDEN' | 'LIBRARY';
export type VehicleKind =
  | 'ev'
  | 'wagon'
  | 'van'
  | 'coupe'
  | 'scooter'
  | 'sport'
  | 'muscle'
  | 'offroad'
  | 'pickup'
  | 'mini'
  | 'limo'
  | 'classic';
export type PlayerColor =
  | 'red'
  | 'blue'
  | 'yellow'
  | 'green'
  | 'purple'
  | 'orange'
  | 'teal'
  | 'pink'
  | 'black'
  | 'white'
  | 'lime'
  | 'navy'
  | 'burgundy'
  | 'sky'
  | 'bronze'
  | 'lavender';
export type AvatarLook =
  | 'crop'
  | 'fringe'
  | 'bun'
  | 'curls'
  | 'afro'
  | 'ponytail'
  | 'braids'
  | 'mohawk'
  | 'beard'
  | 'glasses'
  | 'moustache'
  | 'cap'
  | 'beanie'
  | 'hat'
  | 'headphones'
  | 'scarf'
  | 'chef'
  | 'pirate'
  | 'astronaut'
  | 'robot';
export type SkinTone = 'porcelain' | 'light' | 'honey' | 'olive' | 'brown' | 'deep';
export type HairTone =
  'black' | 'brown' | 'chestnut' | 'ginger' | 'blond' | 'silver' | 'rose' | 'azure';
/** Postava hráče. Na hru nemá vliv, engine ji jen předává dál. */
export interface Avatar {
  look: AvatarLook;
  skin: SkinTone;
  hair: HairTone;
}
export type TrendId = 'HOUSING_BOOM' | 'TECH_LEAP' | 'WELLNESS_YEAR' | 'TAX_HOLIDAY' | 'INFLATION';
export type BotLevel = 'EASY' | 'NORMAL' | 'HARD';
export type Control = 'HUMAN' | 'BOT';
export type CareerBonus =
  | 'NONE'
  | 'PAYDAY_REST'
  | 'PAYDAY_K'
  | 'PROMO_LOVE'
  | 'PROMO_K'
  | 'TOKEN_3'
  | 'VOLATILE'
  | 'EXPENSE_HALF'
  | 'HOUSE_10';
export type District =
  'campus' | 'center' | 'finance' | 'suburb' | 'techpark' | 'countryside' | 'coast';
export type DreamId =
  | 'magnate'
  | 'threejobs'
  | 'bigfamily'
  | 'twodegrees'
  | 'debtfree'
  | 'top'
  | 'flexlife'
  | 'zoo'
  | 'networker'
  | 'million'
  | 'polymath'
  | 'fullhouse'
  | 'early'
  | 'collector';

export interface Effect {
  cash?: Thousands;
  love?: number;
  rest?: number;
  knowledge?: number;
  tokens?: number;
}

// ---- Obsah hry (data z packages/content) ----

/** Zaměstnání, nebo vlastní firma: ta má místo platu tržby, které závisí na tom, jaký byl rok. */
export interface CareerDef {
  id: string;
  field: FieldId;
  /** Plat na úrovních 1 až 6. */
  pay: readonly [Thousands, Thousands, Thousands, Thousands, Thousands, Thousands];
  bonus: CareerBonus;
  firm: { price: Thousands; risk: FirmRisk } | null;
}

export interface CardOption {
  effect: Effect;
  style: StyleTag;
  leisure: boolean;
}

export type Card =
  | { kind: 'CHOICE'; id: string; options: readonly [CardOption, CardOption] }
  | { kind: 'PROJECT'; id: string; cost: Thousands; reward: Effect }
  | { kind: 'HOBBY'; id: string }
  | { kind: 'TEASE'; id: string; effect: 'COFFEE' | 'SHORTCUT' | 'BILL' };

export interface ExpenseDef {
  id: string;
  fixed: Thousands;
  salaryPercent: number;
  perChild: Thousands;
}

export interface HouseDef {
  id: string;
  district: District;
  price: Thousands;
  rest: number;
  knowledge: number;
}

export interface HobbyDef {
  id: string;
  effect: Effect;
  everyPayday: boolean;
}

export interface DreamDef {
  id: DreamId;
  points: number;
}

export type GoalId =
  | 'homes'
  | 'toplevel'
  | 'savings'
  | 'fullcar'
  | 'joy'
  | 'balance'
  | 'wisdom'
  | 'degrees'
  | 'careers';

/** Veřejný cíl, o který se hráči závodí (RULES.md kap. 18). */
export interface GoalDef {
  id: GoalId;
  pillar: Pillar;
  target: number;
}

export interface SegmentDef {
  id: SegmentId;
  /** Kódy políček z RULES.md kap. 3 oddělené mezerou. */
  tiles: string;
  next: readonly SegmentId[];
}

/** Mazlíček z útulku; povaha je to, co hráči přinese. */
export interface PetDef {
  id: PetId;
  effect: Effect;
}

export interface Content {
  segments: readonly SegmentDef[];
  tuition: Readonly<Record<FieldId, Thousands>>;
  careers: readonly CareerDef[];
  cards: readonly Card[];
  teaseCards: readonly Card[];
  expenses: readonly ExpenseDef[];
  houses: readonly HouseDef[];
  hobbies: readonly HobbyDef[];
  pets: readonly PetDef[];
  dreams: readonly DreamDef[];
  goals: readonly GoalDef[];
}

// ---- Stav hry ----

export interface Loan {
  takenAtRound: number;
}

export interface OwnedHouse {
  houseId: string;
  paidPrice: Thousands;
  boughtAtRound: number;
  renovation: Renovation | null;
}

export interface CareerState {
  careerId: string;
  level: number;
  /** Výplaty na současné pozici; zvyšují šanci na povýšení. */
  practice: number;
}

export type RetirementStyle = 'RESORT' | 'VILLA';

export interface RetirementState {
  round: number;
  /** null = vynucený odchod v Závěrečné rovince. */
  rank: number | null;
  style: RetirementStyle | null;
  menteeId: PlayerId | null;
  /** Mentor už za tohoto svěřence bod dostal. */
  menteeRewarded: boolean;
}

export interface Player {
  id: PlayerId;
  seat: number;
  name: string;
  color: PlayerColor;
  vehicle: VehicleKind;
  avatar: Avatar;
  control: Control;
  botLevel: BotLevel;

  cash: Thousands;
  /** Láska a Odpočinek dohromady tvoří Štěstí. */
  love: number;
  rest: number;
  knowledge: number;
  tokens: number;
  loans: Loan[];
  everLoan: boolean;

  position: NodeId;
  /** Určeno volbou na zastávce. */
  nextNode: NodeId | null;
  studying: FieldId | null;
  degrees: FieldId[];
  doctorates: FieldId[];
  career: CareerState | null;
  careersHeld: string[];
  workMode: WorkMode;
  paydays: number;
  flexPaydays: number;

  partner: boolean;
  children: number;
  pets: PetId[];
  houses: OwnedHouse[];
  hobbyId: string | null;
  /** Součet kostek, který hráči vydělává, ať padne komukoli. */
  number: number | null;
  projectsDone: number;

  stylePoints: Record<StyleTag, number>;
  perk: StyleTag | null;
  dream: { offered: DreamId[]; chosen: DreamId | null };

  lastMeetingRound: number | null;
  retirement: RetirementState | null;
}

export type Phase = 'SETUP' | 'PREP' | 'RESOLVE' | 'INTERACT' | 'FORCED_RETIREMENT' | 'FINISHED';

export interface HouseRules {
  hardEconomy: boolean;
  chaos: boolean;
  teasing: boolean;
}

export interface GameOptions {
  teams: boolean;
  houseRules: HouseRules;
}

export interface GameConfig extends GameOptions {
  mode: 'INTIMATE' | 'PARTY';
}

/** Síla hodu: zlehka padají spíš střední součty, naplno spíš krajní. */
export type ThrowForce = 'SOFT' | 'NORMAL' | 'HARD';

export interface SpinState {
  rolled: number;
  adjusted: number;
  force: ThrowForce;
  /** Všechny součty tahu včetně hodu, který hráč za žeton zahodil; každý někomu vydělá. */
  sums: number[];
}

export type RngStream = 'world' | `seat:${number}`;
export type RngState = Record<string, [number, number, number, number]>;

export type Interaction =
  | { kind: 'TEASE'; ownerId: PlayerId; targetId: PlayerId; cardId: string }
  | { kind: 'PROJECT'; ownerId: PlayerId; guestId: PlayerId; cardId: string; accepted: boolean }
  | {
      kind: 'HOUSE_SALE';
      ownerId: PlayerId;
      houseId: string;
      price: Thousands;
      bidders: PlayerId[];
    }
  | {
      kind: 'LOTTERY';
      ownerId: PlayerId;
      landedIds: PlayerId[];
      picks: Record<PlayerId, number[]>;
      /** Čísla, která už na kole padla a nikdo na ně nevsadil. */
      drawn: number[];
    }
  | {
      kind: 'DUEL';
      ownerId: PlayerId;
      rivalId: PlayerId;
      /** Součty, které už v aréně padly. */
      thrown: Record<PlayerId, number>;
    }
  | {
      kind: 'MEETING';
      ownerId: PlayerId;
      nodeId: NodeId;
      playerIds: PlayerId[];
      agreed: PlayerId[];
    };

export type MilestoneType =
  | 'CAREER'
  | 'PROMOTED'
  | 'DEGREE'
  | 'DOCTORATE'
  | 'WEDDING'
  | 'SINGLE'
  | 'CHILD'
  | 'TWINS'
  | 'PET'
  | 'HOUSE'
  | 'HOUSE_SOLD'
  | 'BUSINESS'
  | 'HOBBY'
  | 'PROJECT'
  | 'LOTTERY'
  | 'LOAN'
  | 'PERK'
  | 'LATE_STUDY'
  | 'WINDFALL'
  | 'GOAL'
  | 'RETIRED';

export interface Milestone {
  round: number;
  playerId: PlayerId;
  type: MilestoneType;
  /** Id obsahu, ke kterému se záznam váže (profese, dům, koníček...). */
  ref: string | null;
}

export interface GameState {
  schemaVersion: 6;
  config: GameConfig;
  phase: Phase;
  /** V přípravě: false = sny a cesty, true = první profese. */
  setupCareers: boolean;
  round: number;
  players: Player[];
  batch: PlayerId[];
  batchQueue: PlayerId[][];
  spins: Record<PlayerId, SpinState>;
  pending: Decision[];
  decisionSeq: Record<PlayerId, number>;
  /** Dary se vyplatí až při uzavření fáze, aby nezáleželo na pořadí kliknutí. */
  gifts: { toId: PlayerId; amount: Thousands; from: 'RIVALS' | 'BANK' }[];
  interactions: Interaction[];
  currentInteraction: Interaction | null;
  meetingsQueued: boolean;
  arrivedIds: PlayerId[];
  trend: { id: TrendId; endsAfterRound: number } | null;
  nextTrendRound: number;
  lastTrend: TrendId | null;
  actionDeck: { draw: string[]; discard: string[] };
  finalStretch: { roundsLeft: number } | null;
  milestones: Milestone[];
  goals: { id: GoalId; reached: { playerId: PlayerId; points: number }[] }[];
  result: FinalResult | null;
  rng: RngState;
}

// ---- Rozhodnutí a akce ----

export type DecisionKind =
  | 'DREAM'
  | 'START_PATH'
  | 'FIELD'
  | 'CAREER_OFFER'
  | 'PREP'
  | 'NUMBER'
  | 'RENOVATE'
  | 'ADJUST'
  | 'CARD_CHOICE'
  | 'PROJECT_INVITE'
  | 'PROJECT_REPLY'
  | 'HOBBY_OFFER'
  | 'HOBBY_SWAP'
  | 'HOUSE'
  | 'HOUSE_BID'
  | 'CAREER_TILE'
  | 'CLINIC'
  | 'SHELTER'
  | 'DUEL'
  | 'DUEL_THROW'
  | 'LOTTERY'
  | 'LOTTERY_SPIN'
  | 'WEDDING'
  | 'ROUTE'
  | 'LEARNING'
  | 'SECOND_ROUTE'
  | 'CELEBRATION'
  | 'RETIREMENT_STYLE'
  | 'MENTEE'
  | 'TEASE_TARGET';

export type CareerOfferReason = 'START' | 'COURSE' | 'DEGREE' | 'STUDY' | 'CHANGE' | 'FIRM';

/** Souvislosti rozhodnutí pro rozhraní i pro pokračování v enginu. */
export interface DecisionData {
  cardId?: string;
  reason?: CareerOfferReason | 'START_FIELD' | 'LATE_FIELD';
  offers?: string[];
  bought?: string;
  selling?: string;
  houseId?: string;
  fromId?: PlayerId;
  price?: Thousands;
  rolled?: number;
  picks?: number[];
  lottery?: LotteryTable;
}

/** Co je na kole loterie vidět: kdo na co vsadil, co už zhaslo a o kolik se hraje. */
export interface LotteryTable {
  bets: Record<PlayerId, number[]>;
  drawn: number[];
  bank: Thousands;
}

export interface DecisionOption {
  id: string;
  /** Hodnoty pro text volby: id profese, domu, hráče, částky. */
  params?: Record<string, string | number>;
  /** Jistý výsledek volby; náhodné výsledky tu nejsou. */
  preview?: Effect;
  /** Volba je vidět, ale hráč na ni nemá. */
  locked?: true;
}

export interface Decision {
  id: string;
  playerId: PlayerId;
  kind: DecisionKind;
  options: DecisionOption[];
  defaultOptionId: string;
  secret: boolean;
  data: DecisionData;
}

export type Action =
  | { type: 'DECIDE'; playerId: PlayerId; decisionId: string; optionId: string }
  | { type: 'TIMEOUT'; decisionId: string }
  | { type: 'SET_CONTROL'; playerId: PlayerId; control: Control };

// ---- Události ----

/** Hází se dvěma kostkami v aréně, o zbytku rozhoduje kolo štěstí. */
export type DicePurpose = 'MOVE' | 'DUEL';
export type WheelPurpose = 'PROMOTION' | 'CHILD' | 'RETIREMENT' | 'BILL' | 'LOTTERY';
export type SpinPurpose = DicePurpose | WheelPurpose;
export type Reason =
  | 'payday'
  | 'promotion'
  | 'interview'
  | 'topLevel'
  | 'studentBonus'
  | 'tuition'
  | 'startJob'
  | 'graduation'
  | 'tile'
  | 'card'
  | 'project'
  | 'projectDeclined'
  | 'hobby'
  | 'house'
  | 'houseSale'
  | 'renovation'
  | 'career'
  | 'course'
  | 'business'
  | 'family'
  | 'fullCar'
  | 'babysitting'
  | 'volunteering'
  | 'gift'
  | 'lottery'
  | 'lotteryExact'
  | 'expense'
  | 'wedding'
  | 'single'
  | 'work'
  | 'celebration'
  | 'meeting'
  | 'mentee'
  | 'mentor'
  | 'retirement'
  | 'retirementSpin'
  | 'loanRepay'
  | 'token'
  | 'adventure'
  | 'techLeap'
  | 'tease'
  | 'duel'
  | 'number';

export type GameEvent =
  | { type: 'ROUND_STARTED'; round: number }
  | { type: 'TURN_STARTED'; playerIds: PlayerId[] }
  | { type: 'TREND_STARTED'; trend: TrendId }
  | { type: 'TREND_ENDED'; trend: TrendId }
  /** `dice` jsou oka obou kostek; má je hod na pohyb a v souboji, ostatní hody jsou kolo štěstí. */
  | {
      type: 'SPUN';
      playerId: PlayerId;
      value: number;
      purpose: SpinPurpose;
      dice?: [number, number];
      force?: ThrowForce;
      lottery?: LotteryTable;
      /** Od kterého čísla pohovor vyjde. */
      need?: number;
    }
  | { type: 'SPIN_ADJUSTED'; playerId: PlayerId; value: number }
  | { type: 'MOVED'; playerId: PlayerId; path: NodeId[] }
  | { type: 'CHANGED'; playerId: PlayerId; effect: Effect; reason: Reason; atNode?: NodeId }
  | { type: 'LOAN_TAKEN'; playerId: PlayerId; count: number }
  | { type: 'LOAN_REPAID'; playerId: PlayerId; count: number }
  | { type: 'CARD_DRAWN'; playerId: PlayerId; cardId: string }
  | { type: 'EXPENSE_DRAWN'; playerId: PlayerId; expenseId: string; amount: Thousands }
  | { type: 'EXPENSE_WAIVED'; playerId: PlayerId }
  | { type: 'PROMOTED'; playerId: PlayerId; level: number }
  | { type: 'CAREER_SET'; playerId: PlayerId; careerId: string; level: number }
  /** Neobvyklý rok firmy; `level` je úroveň po něm, krize ji sníží. */
  | { type: 'FIRM_YEAR'; playerId: PlayerId; year: FirmYear; level: number }
  | { type: 'GRADUATED'; playerId: PlayerId; field: FieldId; isDoctorate: boolean }
  | { type: 'HOUSE_BOUGHT'; playerId: PlayerId; houseId: string; price: Thousands }
  | {
      type: 'HOUSE_SOLD';
      playerId: PlayerId;
      houseId: string;
      price: Thousands;
      buyerId: PlayerId | null;
    }
  | { type: 'HOUSE_RENOVATED'; playerId: PlayerId; houseId: string; renovation: Renovation }
  | { type: 'PASSENGER_ADDED'; playerId: PlayerId; passenger: 'PARTNER' | 'CHILD' | PetId }
  | { type: 'HOBBY_SET'; playerId: PlayerId; hobbyId: string }
  | { type: 'PROJECT_DONE'; ownerId: PlayerId; guestId: PlayerId; cardId: string }
  | { type: 'PROJECT_DECLINED'; ownerId: PlayerId; guestId: PlayerId; cardId: string }
  | { type: 'TEASED'; ownerId: PlayerId; targetId: PlayerId; cardId: string }
  | { type: 'NUMBER_BOUGHT'; playerId: PlayerId; number: number; pay: Thousands }
  | { type: 'DUEL_WON'; winnerId: PlayerId; loserId: PlayerId; high: number; low: number }
  | { type: 'PERK_UNLOCKED'; playerId: PlayerId; perk: StyleTag }
  | {
      type: 'LOTTERY_DRAWN';
      numbers: number[];
      picks: Record<PlayerId, number[]>;
      winners: { playerId: PlayerId; amount: Thousands }[];
    }
  | {
      type: 'MET';
      playerIds: PlayerId[];
      nodeId: NodeId;
      outcome: 'COFFEE' | 'REFERRAL' | 'INSPIRATION';
    }
  | { type: 'GOAL_REACHED'; playerId: PlayerId; goalId: GoalId; points: number }
  | { type: 'RETIRED'; playerId: PlayerId; rank: number | null }
  | { type: 'FINAL_STRETCH_STARTED' }
  | { type: 'GAME_FINISHED' };

export type Pillar = 'WEALTH' | 'HAPPINESS' | 'KNOWLEDGE';

/** V čem se na konci rozdávají peněžní ceny. */
export type Prize = 'WEALTH' | 'LOVE' | 'REST' | 'EDUCATION';

export interface PlayerResult {
  netWorth: Thousands;
  wealthPoints: number;
  love: number;
  rest: number;
  knowledge: number;
  prizes: { prize: Prize; cash: Thousands }[];
  /** Ceny přepočtené na body. */
  prizePoints: number;
  dreamId: DreamId;
  dreamDone: boolean;
  dreamPoints: number;
  goalPoints: number;
  total: number;
}

export interface FinalResult {
  players: Record<PlayerId, PlayerResult>;
  /** Od nejlepšího; v týmovém módu po dvojicích. */
  ranking: PlayerId[];
  winners: PlayerId[];
}

// ---- Pohled pro klienta ----

export interface PlayerView extends Omit<Player, 'dream'> {
  dream: Player['dream'] | null;
}

/** Cizí tajné rozhodnutí: víme jen, že hráč vybírá. */
export interface HiddenDecision {
  id: string;
  playerId: PlayerId;
  kind: DecisionKind;
  hidden: true;
}

export type DecisionView = (Decision & { hidden?: never }) | HiddenDecision;

export interface GameView
  extends Omit<
    GameState,
    'rng' | 'actionDeck' | 'players' | 'pending' | 'decisionSeq' | 'nextTrendRound'
  > {
  players: PlayerView[];
  pending: DecisionView[];
}

export interface SeatInput {
  name: string;
  color: PlayerColor;
  vehicle: VehicleKind;
  /** Bez výběru dostane hráč obyčejnou postavu. */
  avatar?: Avatar;
  control: Control;
  botLevel?: BotLevel;
}

export interface Step {
  state: GameState;
  events: GameEvent[];
}

export type RuleError =
  'STALE_DECISION' | 'ILLEGAL_OPTION' | 'NOT_YOUR_DECISION' | 'UNKNOWN_PLAYER' | 'GAME_FINISHED';

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
