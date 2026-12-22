# ARCHITECTURE.md: technická architektura

Pravidla hry jsou v `RULES.md`, vzhled v `DESIGN.md`. Tento dokument říká, kde co žije, jak se části domlouvají a proč.

## 1. Hlavní zásady

1. **Engine je čistá funkce.** `apply(state, action)` vrátí nový stav a seznam událostí. Žádný čas, síť, `Math.random`, DOM ani Three.js.
2. **Server má pravdu.** Klient posílá záměry, nikdy výsledky. V lokální hře hraje roli serveru stejný engine v prohlížeči.
3. **Renderer jen přehrává.** 3D scéna dostává události („auto jelo z A do B") a animuje je. Nikdy nerozhoduje o pravidlech.
4. **Tajnosti neopouštějí server.** Každý klient dostane pohled ořezaný pro něj.
5. **Obsah jsou data.** Přidání profese nebo karty nevyžaduje změnu enginu.

## 2. Technologie

Verze ověřené v npm 22. 12. 2026. Fáze 0 je zapíše do lockfile.

| Oblast            | Volba                                        | Verze            | Poznámka                                                                   |
| :---------------- | :------------------------------------------- | :--------------- | :------------------------------------------------------------------------- |
| Běh               | Node.js                                      | 24               | je na stroji                                                               |
| Balíčky           | pnpm workspaces                              | 12               | bez Turborepa, projekt je malý                                             |
| Jazyk             | TypeScript, `strict`                         | 7.1              |                                                                            |
| UI                | React                                        | 19.3             | `@react-three/fiber` povoluje `<19.4`, proto držet `~19.3`                 |
| Sestavení         | Vite                                         | 8.4              |                                                                            |
| 3D                | three, @react-three/fiber, @react-three/drei | 0.188, 9.8, 10.7 | zastínění koutů a vyhlazení přes @react-three/postprocessing 3.2 od fáze 2 |
| Styly             | Tailwind CSS                                 | 4.3              | tokeny z `DESIGN.md` v `@theme`                                            |
| Stav klienta      | Zustand                                      | 5.1              |                                                                            |
| Validace zpráv    | Zod                                          | 4.6              | jen na hranici sítě                                                        |
| Server            | Socket.IO                                    | 4.8              |                                                                            |
| Testy             | Vitest, fast-check                           | 5.1, 5.0         |                                                                            |
| Vizuální kontrola | @playwright/test                             | 1.66             |                                                                            |
| Lint a formát     | Biome                                        | 2.6              | `typescript-eslint` zatím podporuje jen TypeScript `<6.1`                  |
| Písmo             | @fontsource-variable/overpass                | 5.3              | obsahuje českou diakritiku (`latin-ext`)                                   |
| QR                | qrcode.react                                 | 4.2              |                                                                            |

### Proč Node.js + Socket.IO, a ne PartyKit

| Kritérium                                  | Socket.IO                                               | PartyKit            |
| :----------------------------------------- | :------------------------------------------------------ | :------------------ |
| Hra na gauči bez internetu                 | server běží na notebooku, mobily přes Wi-Fi             | cílí na Cloudflare  |
| Znovupřipojení, potvrzení zpráv, místnosti | vestavěné                                               | z části vlastní kód |
| Testy                                      | běžný proces v testu                                    | potřebuje emulátor  |
| Škálování                                  | jeden proces unese stovky místností, víc až s adaptérem | automatické         |

Rozhodla hra na gauči. Transport je schovaný za rozhraním `GameClient` (kap. 6), takže pozdější přechod nezasáhne engine ani UI.

## 3. Struktura složek

```text
paths-of-our-lives/
  CLAUDE.md  RULES.md  DESIGN.md  ARCHITECTURE.md  TASKS.md  PROGRESS.md
  paths_of_our_lives.md          původní zadání, needituje se
  package.json  pnpm-workspace.yaml  tsconfig.base.json  biome.json
  packages/
    engine/                      čistá logika, nulové běhové závislosti
      src/
        types/                   GameState, Player, Action, GameEvent
        rng.ts  money.ts  loans.ts
        board/                   stavba grafu, pohyb, náhled cílů
        phases/                  jeden soubor na fázi automatu
        tiles/                   jeden soubor na typ políčka
        scoring/                 vyúčtování, sny, ocenění
        view.ts                  viewFor(): skrytí tajných údajů
        bots/                    rozhodování botů nad GameView
        index.ts                 jediný veřejný vstup
      test/
    content/                     data z RULES.md: profese, domy, karty, sny, úseky mapy
    protocol/                    Zod schémata zpráv a z nich odvozené typy
  apps/
    web/
      src/
        client/                  GameClient, LocalClient, SocketClient
        store/                   Zustand: pohled, fronta událostí, stav UI
        scene/                   vše pro R3F: road, vehicles, city, camera, light, wheel
        assets3d/                manifest, AssetLoader, procedural/
        screens/                 home, lobby, table, controller, results
        ui/                      sdílené komponenty a tokeny
        i18n/                    cs.ts, en.ts, výběr jazyka
      public/models/             budoucí .glb
    server/
      src/                       index, rooms, timers, sessions, snapshots
  tools/
    balance/                     simulace vyvážení nad skutečným enginem
    screenshots/                 Playwright scénáře a výstup shots/
```

**Povolené závislosti:** `content -> engine (jen typy)`, `protocol -> engine (jen typy)`, `server -> engine, content, protocol`, `web -> engine, content, protocol`. Engine nezávisí na ničem; obsah dostává parametrem. Biome hlídá zakázané importy, zvlášť `three` a `react` mimo `apps/web`.

## 4. Datové modely

Zkrácené, ale závazné. Přesný význam hodnot určuje `RULES.md`.

```ts
export type PlayerId = string & { readonly __brand: 'PlayerId' };
export type NodeId = string; // "CITY1:04"
export type Thousands = number; // celé číslo, 50 = 50K

export type NodeType =
  'START' | 'PAYDAY' | 'ACTION' | 'HOUSE' | 'CAREER' | 'FAMILY' | 'LOTTERY' | 'EXPENSE' | 'STOP';
export type StopKind = 'GRADUATION' | 'WEDDING' | 'ROUTE' | 'LEARNING' | 'RETIREMENT';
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
  | 'COAST';

export interface BoardNode {
  id: NodeId;
  segment: SegmentId | 'START';
  type: NodeType;
  stop?: StopKind;
  bonusKnowledge?: 1 | 2;
  isJunction: boolean;
  next: readonly NodeId[]; // prázdné = konec, 2 a víc = volba na zastávce
}

export interface Board {
  nodes: Readonly<Record<NodeId, BoardNode>>;
  start: NodeId;
}
```

Engine nezná souřadnice. Polohu políček drží `apps/web/src/scene/road/layout.ts` podle `NodeId`.

```ts
export type FieldId = 'DIRECT' | 'COURSE' | 'MED' | 'TECH' | 'ECON' | 'ART' | 'SCI';
export type StyleTag = 'SAVER' | 'WORK' | 'ADVENTURE' | 'SOCIAL';
export type WorkMode = 'FULL' | 'FLEX_HAPPINESS' | 'FLEX_TOKEN';
export type Renovation = 'SOLAR' | 'GARDEN' | 'LIBRARY';

export interface Loan {
  takenAtRound: number;
}
export interface OwnedHouse {
  houseId: string;
  paidPrice: Thousands;
  boughtAtRound: number;
  renovation: Renovation | null;
}

export interface Player {
  id: PlayerId;
  seat: number;
  name: string;
  color: PlayerColor;
  vehicle: VehicleKind;
  control: 'HUMAN' | 'BOT';

  cash: Thousands;
  happiness: number;
  knowledge: number;
  tokens: number;
  loans: Loan[];
  everLoan: boolean;

  position: NodeId;
  nextNode: NodeId | null; // určeno volbou na zastávce
  studying: FieldId | null;
  degrees: FieldId[]; // dokončené obory včetně COURSE
  career: { careerId: string; level: 1 | 2 | 3 | 4 | 5 | 6 } | null;
  careersHeld: string[];
  workMode: WorkMode;
  paydays: number;
  flexPaydays: number;

  partner: boolean;
  children: number;
  pets: number;
  houses: OwnedHouse[];
  hobbyId: string | null;
  hasBusiness: boolean;
  projectsDone: number;

  stylePoints: Record<StyleTag, number>;
  perk: StyleTag | null;
  dream: { offered: string[]; chosen: string | null }; // tajné

  lastMeetingRound: number | null;
  retirement: {
    round: number;
    rank: number | null; // null = vynucený odchod v Závěrečné rovince
    style: 'RESORT' | 'VILLA';
    menteeId: PlayerId | null;
  } | null;
}
```

```ts
export type Phase =
  | 'LOBBY'
  | 'SETUP'
  | 'ROUND_START'
  | 'PREP'
  | 'SPIN'
  | 'ADJUST'
  | 'MOVE'
  | 'RESOLVE'
  | 'INTERACT'
  | 'BATCH_END'
  | 'ROUND_END'
  | 'SCORING'
  | 'FINISHED';

export interface GameConfig {
  mode: 'INTIMATE' | 'PARTY';
  teams: boolean;
  houseRules: { turbo: boolean; hardEconomy: boolean; chaos: boolean; teasing: boolean };
  timers: 'STANDARD' | 'OFF';
}

export interface GameState {
  schemaVersion: 1;
  config: GameConfig;
  phase: Phase;
  round: number;
  players: Player[]; // podle seat
  batch: PlayerId[]; // kdo je právě na tahu; párty = všichni
  batchQueue: PlayerId[][]; // zbylé dávky kola
  spins: Record<PlayerId, SpinState>;
  pending: Decision[]; // na co se čeká
  interactions: Interaction[]; // fronta fáze INTERACT
  trend: { id: TrendId; endsAfterRound: number } | null;
  nextTrendRound: number;
  lastTrend: TrendId | null;
  actionDeck: { draw: string[]; discard: string[] }; // tajné
  finalStretch: { roundsLeft: number } | null;
  result: FinalResult | null;
  rng: RngState; // tajné
}

export interface SpinState {
  rolled: number;
  adjusted: number;
  tokenUsed: boolean;
}
```

`GameState` je čistý JSON: žádné třídy, `Map`, `Date` ani funkce. Díky tomu jde uložit, poslat i porovnat v testu.

### Karty

```ts
export interface Effect {
  cash?: Thousands;
  happiness?: number;
  knowledge?: number;
  tokens?: number;
}

export type Card =
  | { kind: 'CHOICE'; id: string; options: readonly [CardOption, CardOption] }
  | { kind: 'PROJECT'; id: string; cost: Thousands; reward: Effect }
  | { kind: 'HOBBY'; id: string }
  | { kind: 'TEASE'; id: string; effect: 'COFFEE' | 'SHORTCUT' | 'BILL' };

export interface CardOption {
  effect: Effect;
  style: StyleTag;
  leisure: boolean;
}
```

Texty karet nejsou v datech enginu, ale v `apps/web/src/i18n/cs.ts` a `en.ts` pod klíčem `card.<id>.title`, `.a`, `.b`.

**Jazyky:** hra je česky a anglicky. Čeština je vzor, `en.ts` musí mít přesně stejné klíče, jinak neprojde kontrola typů. Server a engine posílají jen klíče a parametry, nikdy hotové věty, takže každý hráč může mít na mobilu jiný jazyk než televize.

### Rozhodnutí a akce

Vše, na co se hráče ptáme, je `Decision`. UI i boti pracují jen s ním, proto nová karta nepotřebuje nový kód rozhraní, pokud používá existující druh.

```ts
export interface Decision {
  id: string; // jednoznačné v partii, chrání před dvojklikem
  playerId: PlayerId;
  kind: DecisionKind;
  options: DecisionOption[]; // jen právě povolené volby
  defaultOptionId: string; // použije TIMEOUT
  secret: boolean; // obsah vidí jen playerId
}

export type DecisionKind =
  | 'DREAM'
  | 'START_PATH'
  | 'FIELD'
  | 'CAREER_OFFER'
  | 'PREP'
  | 'ADJUST'
  | 'CARD_CHOICE'
  | 'PROJECT_INVITE'
  | 'PROJECT_REPLY'
  | 'HOBBY_OFFER'
  | 'HOBBY_SWAP'
  | 'HOUSE'
  | 'HOUSE_BID'
  | 'CAREER_TILE'
  | 'FAMILY'
  | 'LOTTERY'
  | 'WEDDING'
  | 'ROUTE'
  | 'LEARNING'
  | 'RETIREMENT_STYLE'
  | 'MENTEE'
  | 'TEASE_TARGET';

export interface DecisionOption {
  id: string;
  labelKey: string;
  params?: Record<string, string | number>;
  preview?: Effect; // co se stane, pokud to není náhodné
}

export type Action =
  | { type: 'DECIDE'; playerId: PlayerId; decisionId: string; optionId: string }
  | { type: 'TIMEOUT'; decisionId: string } // jen server
  | { type: 'SET_CONTROL'; playerId: PlayerId; control: 'HUMAN' | 'BOT' }; // jen server
```

Rozhodnutí `PREP` a `HOUSE` se opakují: po dílčí volbě (splátka, renovace) engine nabídne nové `Decision` se zbylými volbami, dokud hráč nezvolí „Roztočit" nebo „Hotovo".

### Události

Události popisují, co se stalo, v pořadí, v jakém se to má ukázat.

```ts
export type GameEvent =
  | { type: 'ROUND_STARTED'; round: number }
  | { type: 'TREND_STARTED' | 'TREND_ENDED'; trend: TrendId }
  | { type: 'SPUN'; playerId: PlayerId; value: number }
  | { type: 'SPIN_ADJUSTED'; playerId: PlayerId; value: number }
  | { type: 'MOVED'; playerId: PlayerId; path: NodeId[] } // včetně počátku
  | { type: 'CHANGED'; playerId: PlayerId; effect: Effect; reason: ReasonKey; atNode?: NodeId }
  | { type: 'LOAN_TAKEN' | 'LOAN_REPAID'; playerId: PlayerId; count: number }
  | { type: 'CARD_DRAWN'; playerId: PlayerId; cardId: string }
  | { type: 'PROMOTED'; playerId: PlayerId; level: number }
  | { type: 'CAREER_SET'; playerId: PlayerId; careerId: string; level: number }
  | { type: 'HOUSE_BOUGHT' | 'HOUSE_SOLD' | 'HOUSE_RENOVATED'; playerId: PlayerId; houseId: string }
  | { type: 'PASSENGER_ADDED'; playerId: PlayerId; passenger: 'PARTNER' | 'CHILD' | 'PET' }
  | { type: 'PERK_UNLOCKED'; playerId: PlayerId; perk: StyleTag }
  | { type: 'LOTTERY_DRAWN'; numbers: number[]; winners: PlayerId[] }
  | { type: 'MET'; playerIds: PlayerId[]; nodeId: NodeId; outcome: 'COFFEE' | 'REFERRAL' | 'SWAP' }
  | { type: 'RETIRED'; playerId: PlayerId; rank: number | null }
  | { type: 'FINAL_STRETCH_STARTED' }
  | { type: 'GAME_FINISHED'; result: FinalResult };
```

Časová osa života v závěru vzniká z téhož seznamu událostí, není potřeba samostatná evidence.

### Pomocné typy

```ts
export type VehicleKind = 'ev' | 'wagon' | 'van' | 'coupe' | 'scooter';
export type PlayerColor =
  'red' | 'blue' | 'yellow' | 'green' | 'purple' | 'orange' | 'teal' | 'pink';
export type TrendId = 'HOUSING_BOOM' | 'TECH_LEAP' | 'WELLNESS_YEAR' | 'TAX_HOLIDAY' | 'INFLATION';
export type BotLevel = 'EASY' | 'NORMAL' | 'HARD';
export type ReasonKey = string; // klíč textu, např. "reason.payday"
export type RngState = Record<'world' | `seat:${number}`, [number, number, number, number]>;

export type Interaction =
  | { kind: 'PROJECT'; ownerId: PlayerId; guestId: PlayerId; cardId: string }
  | {
      kind: 'HOUSE_SALE';
      sellerId: PlayerId;
      houseId: string;
      price: Thousands;
      bidders: PlayerId[];
    }
  | { kind: 'LOTTERY'; landedIds: PlayerId[]; picks: Record<PlayerId, number[]> }
  | { kind: 'MEETING'; nodeId: NodeId; playerIds: PlayerId[] };

export interface FinalResult {
  players: Record<
    PlayerId,
    {
      netWorth: Thousands;
      wealthPoints: number;
      happiness: number;
      knowledge: number;
      awards: { pillar: 'WEALTH' | 'HAPPINESS' | 'KNOWLEDGE'; points: number }[];
      dreamId: string;
      dreamDone: boolean;
      dreamPoints: number;
      total: number;
    }
  >;
  winners: PlayerId[]; // víc při sdíleném vítězství, dvojice v týmech
}
```

`GameView` je `GameState` bez `rng` a `actionDeck`; `dream` cizích hráčů je `null` a u cizích tajných rozhodnutí zbývá jen `playerId` a `kind`. `ServerUpdate` je sjednocení zpráv ze serveru z kapitoly 7.

### Veřejné rozhraní enginu

```ts
createGame(content: Content, config: GameConfig, seats: SeatInput[], seed: string): Step
apply(content: Content, state: GameState, action: Action): Result<Step, RuleError>
viewFor(state: GameState, viewer: PlayerId | 'TABLE'): GameView
previewMoves(content: Content, view: GameView, playerId: PlayerId): Record<'-1' | '0' | '+1', NodeId>
chooseForBot(content: Content, view: GameView, decision: Decision, level: BotLevel, seed: string): string

interface Step { state: GameState; events: GameEvent[] }
```

Po každé akci engine sám projde všemi fázemi, které nečekají na hráče.

### Náhoda

- Generátor `sfc32`, stav uložen ve `state.rng`.
- Oddělené proudy: `world` (trendy, balíčky, loterie, setkání) a jeden proud pro každé místo (`seat:0` až `seat:7`: hody, nabídky, náhodné bonusy). Souběžné akce hráčů se tak navzájem neovlivňují.
- Stejný seed a stejné akce hráčů dají stejný výsledek, i když v jedné souběžné fázi dorazí v jiném pořadí. Hlídá to property test.

## 5. Server

Jeden proces Node.js. Místnosti jsou v paměti, místnost je `{ code, hostToken, state, seats, sockets, timers, version }`.

- **Fronta akcí:** akce jedné místnosti se zpracují po jedné, takže nevzniká souběh.
- **Časovače:** server po každém kroku spočítá, jak dlouho klient přehrává události (tabulka délek v `packages/protocol`), a teprve pak spustí limit pro `pending`. Limit posílá jako absolutní `deadline` spolu s `serverNow`, klient si opraví posun hodin.
- **Boti:** po náhodné prodlevě 500 až 1200 ms. Rozhodují nad `viewFor(...)`, takže nemohou podvádět.
- **Zálohy:** po každém kole a při ukončení procesu (`SIGTERM`) se stav zapíše do `data/rooms/<code>.json`, po restartu se načte. Úklid po 24 hodinách.
- **Limity:** kód místnosti má 5 znaků z abecedy bez zaměnitelných znaků (`0O1IL`), nejvýš 20 pokusů o připojení za minutu z jedné IP, nejvýš 10 zpráv za sekundu ze soketu, zpráva nejvýš 4 KB. Prázdná místnost zanikne po 30 minutách.

## 6. Klient

```ts
interface GameClient {
  subscribe(listener: (update: ServerUpdate) => void): () => void;
  send(action: ClientAction): Promise<Ack>;
  close(): void;
}
```

- `LocalClient` spouští engine v prohlížeči: hra na jednom zařízení a proti botům, bez serveru (fáze 2).
- `SocketClient` mluví se serverem (fáze 3). UI rozdíl nepozná.

**Tok na hlavní obrazovce:** zpráva → fronta událostí → `EventPlayer` přehrává animace → teprve po dokončení se do store zapíše nový `view`. Čísla na HUD se proto nezmění dřív, než auto dojede. Když se fronta zpozdí o víc než 6 sekund nebo je karta prohlížeče skrytá, zbytek se přeskočí a rovnou se ukáže cílový stav.

**Pravidla pro výkon:** poloha aut a kamery se mění v `useFrame` přes ref, nikdy přes React stav. Store se čte selektory. Ovladač v mobilu nesmí načíst Three.js: `screens/table` je samostatný dynamický import a kontroluje se velikost balíčku.

**Adresy:**

| Adresa                   | Obrazovka                             |
| :----------------------- | :------------------------------------ |
| `/`                      | úvod: nová hra, připojit se           |
| `/local`                 | hra na jednom zařízení                |
| `/table/:code`           | hlavní obrazovka, TV nebo PC          |
| `/play/:code`            | mobilní ovladač; sem vede QR kód      |
| `/dev/scene?fixture=...` | pevné stavy pro snímky, jen ve vývoji |

V online hře bez společné televize má hráč na počítači obrazovku stolu i svůj ovladač v jednom okně.

## 7. Síťový protokol

Všechny zprávy validuje Zod a nesou `v: 1`. Klient s jinou verzí dostane `VERSION_MISMATCH` a nabídku obnovit stránku.

### Klient → server (každá zpráva má potvrzení)

| Zpráva            | Obsah                                                          | Kdo                     |
| :---------------- | :------------------------------------------------------------- | :---------------------- |
| `room:create`     | `{ config }` → `{ code, hostToken }`                           | hlavní obrazovka        |
| `room:watch`      | `{ code, hostToken? }`                                         | hlavní obrazovka, divák |
| `room:join`       | `{ code, name, color, vehicle }` → `{ playerId, playerToken }` | hráč                    |
| `room:resume`     | `{ code, playerToken }` → `{ playerId }`                       | hráč po odpojení        |
| `lobby:update`    | `{ color?, vehicle?, name?, ready? }`                          | hráč                    |
| `lobby:configure` | `{ config?, bots? }`                                           | hostitel                |
| `lobby:kick`      | `{ playerId }`                                                 | hostitel                |
| `game:start`      | `{}`                                                           | hostitel                |
| `game:decide`     | `{ decisionId, optionId }`                                     | hráč                    |
| `game:pause`      | `{ paused }`                                                   | hostitel                |

Hráče server pozná podle soketu. `playerId` uvnitř zprávy nikdy nepřijímá. Akce `TIMEOUT` a `SET_CONTROL` z klienta poslat nejdou.

Hostitel je ten, kdo má `hostToken`. Hraje-li se bez televize, má ho zakládající hráč.

### Server → klient

| Zpráva        | Obsah                                                               |
| :------------ | :------------------------------------------------------------------ |
| `lobby:state` | hráči, barvy, připravenost, konfigurace                             |
| `game:update` | `{ version, events, view, timer: { deadline, serverNow } \| null }` |
| `game:sync`   | `{ version, view, timer }` bez událostí, po připojení               |
| `presence`    | `{ playerId, status: 'ONLINE' \| 'AWAY' \| 'BOT' }`                 |
| `room:closed` | `{ reason }`                                                        |

Potvrzení je `{ ok: true, ... }` nebo `{ ok: false, code }`. Kódy: `VERSION_MISMATCH`, `ROOM_NOT_FOUND`, `ROOM_FULL`, `COLOR_TAKEN`, `GAME_RUNNING`, `BAD_TOKEN`, `NOT_HOST`, `STALE_DECISION`, `ILLEGAL_OPTION`, `RATE_LIMITED`.

Server posílá vždy celý ořezaný `view`, ne rozdíl. Očekávaná velikost je jednotky KB, což se ověří ve fázi 3; rozdílové zprávy by přidaly složitost bez znatelného přínosu. `version` roste o 1. Chybí-li klientovi číslo, požádá o `game:sync`.

### Co kdo vidí

| Údaj                                 | Vlastník | Ostatní hráči | Hlavní obrazovka |
| :----------------------------------- | :------- | :------------ | :--------------- |
| hotovost, H, K, dluhy, domy, profese | ano      | ano           | ano              |
| zvolený sen a jeho postup            | ano      | až v závěru   | až v závěru      |
| nabídnuté karty snu                  | ano      | ne            | ne               |
| volby rozhodnutí s `secret: true`    | ano      | jen „vybírá"  | jen „vybírá"     |
| stav náhody, pořadí balíčku          | ne       | ne            | ne               |

Test projde celou partii a ověří, že se v `view` cizího hráče nikdy neobjeví tajný údaj.

### Připojení mobilu přes QR

1. Hlavní obrazovka vytvoří místnost a ukáže QR s adresou `<origin>/play/<CODE>` a tentýž kód čitelně.
2. Při lokálním serveru je `<origin>` adresa počítače v síti (např. `http://192.168.1.20:3000`), ne `localhost`. Server ji zjistí z `os.networkInterfaces()`; při více adresách je hostitel může přepnout.
3. Mobil se připojí a uloží `playerToken` do `localStorage` pod klíčem místnosti. Token nikdy není v adrese ani v QR.

### Odpojení a návrat

| Situace                           | Chování                                                                                |
| :-------------------------------- | :------------------------------------------------------------------------------------- |
| Krátký výpadek do 2 minut         | Socket.IO obnoví spojení, server pošle `game:sync`                                     |
| Zavřený nebo obnovený prohlížeč   | `room:resume` s uloženým tokenem, platí celou partii                                   |
| Hráč je pryč během rozhodnutí     | platí běžný limit, pak výchozí volba                                                   |
| Hráč je pryč 60 sekund            | stav `BOT`, hraje za něj bot; po návratu okamžitě hraje sám                            |
| Druhé zařízení se stejným tokenem | nové převezme řízení, staré se odpojí s vysvětlením                                    |
| Odpojená hlavní obrazovka         | hra se po 10 sekundách pozastaví, pokud na ni hráči spoléhají; návrat přes `hostToken` |
| Restart serveru                   | místnost se načte ze zálohy posledního kola                                            |

`playerToken` a `hostToken` jsou 128 bitů z kryptografického generátoru. Server ukládá jen jejich otisk SHA-256.

## 8. Testování

| Vrstva                  | Nástroj                    | Co ověřuje                                                                                               |
| :---------------------- | :------------------------- | :------------------------------------------------------------------------------------------------------- |
| Jednotkové testy enginu | Vitest                     | každé pravidlo z `RULES.md`; název testu začíná číslem kapitoly, např. `7 půjčka: schodek 51 = 2 půjčky` |
| Vlastnosti enginu       | fast-check                 | hotovost není nikdy záporná, H a K neklesají, partie vždy skončí, stejný seed dá stejný výsledek         |
| Partie botů             | Vitest                     | 200 partií v každém režimu bez chyby                                                                     |
| Vyvážení                | `tools/balance`            | pásma z `RULES.md` kap. 16; spouští se ručně a při změně čísel                                           |
| Obsah                   | Vitest                     | platná data, jedinečná id, existující texty                                                              |
| Server                  | Vitest, `socket.io-client` | místnosti, návrat, tajnosti, limity                                                                      |
| 3D a UI                 | Playwright                 | snímky pevných stavů, kontrola nečerného plátna a chyb v konzoli                                         |

**Snímky:** `pnpm shots [scénář]` otevře `/dev/scene` s pevným stavem, zmrazeným časem a seedem, počká na `window.__sceneReady` a uloží PNG do `tools/screenshots/shots/`. Headless Chromium používá softwarové vykreslování, snímky proto slouží ke kontrole kompozice, ne výkonu.

`pnpm shots` skončí chybou při chybě v konzoli, výjimce nebo jednobarevném plátně. Dokazují to scénáře `broken-blank` a `broken-console`, které se spouštějí jen jménem. Nový scénář se přidává do `tools/screenshots/src/scenarios.ts`, nový stav scény do `apps/web/src/scene/dev/fixtures.tsx`.

## 9. Výkonové cíle

| Zařízení                                                      | Cíl                                                                                  |
| :------------------------------------------------------------ | :----------------------------------------------------------------------------------- |
| Notebook s integrovanou grafikou, 1080p                       | 60 snímků/s, nejvýš 150 vykreslovacích volání, 300 tisíc trojúhelníků                |
| Notebook s integrovanou grafikou, zastínění koutů a vyhlazení | dohromady do 3 ms na snímek, jinak se samy vypnou                                    |
| Načtení hry                                                   | první obraz mapy do 3 s na běžném připojení (20 Mb/s), do 5 MB dat před prvním tahem |
| Starší telefon jako hlavní obrazovka                          | 30 snímků/s v nízké kvalitě                                                          |
| Mobilní ovladač                                               | do 200 KB JavaScriptu po kompresi                                                    |

Prostředky: instancované stavby a stromy, jedna směrová lampa se stínem, silnice jako jedna geometrie, úrovně kvality `low`, `medium`, `high`. Kvalita se volí automaticky podle naměřené rychlosti prvních 5 sekund a hráč ji může změnit. Výkon se hlídá od fáze 2: `pnpm perf` vypíše počet vykreslovacích volání a trojúhelníků pro povinné scénáře a skončí chybou při překročení limitu. Rychlost snímků se měří na skutečném zařízení.

## 10. Nasazení

- **Vývoj:** `pnpm dev` spustí Vite a server zároveň.
- **Hra na gauči:** `pnpm host` sestaví web a spustí server, který ho i podává, na jednom portu v místní síti.
- **Internet:** podle rozhodnutí uživatele se hra nenasazuje, běží jen v místní síti. Kdyby se to změnilo, stačí tentýž proces v kontejneru na hostingu s trvalým spojením WebSocket.

## 11. Záznam rozhodnutí

| Č.  | Rozhodnutí                                    | Zamítnuto                           | Důvod                                    |
| :-- | :-------------------------------------------- | :---------------------------------- | :--------------------------------------- |
| A1  | jeden automat s dávkou hráčů                  | zvláštní logika pro simultánní tahy | pravidla by existovala dvakrát           |
| A2  | Socket.IO                                     | PartyKit                            | hra na gauči bez internetu               |
| A3  | celý `view` v každé zprávě                    | rozdílové zprávy                    | malý stav, jednodušší návrat             |
| A4  | Biome                                         | ESLint                              | podpora TypeScriptu 7                    |
| A5  | pnpm workspaces                               | Turborepo                           | málo balíčků                             |
| A6  | `Decision` jako jediný způsob dotazu na hráče | zvláštní zpráva pro každé políčko   | sdílí ho UI, boti i časovače             |
| A8  | jen místní síť                                | veřejný hosting                     | rozhodnutí uživatele 22. 12. 2026        |
| A9  | čeština a angličtina od začátku               | dodatečný překlad                   | rozhodnutí uživatele 22. 12. 2026        |
| A7  | zálohy do souboru                             | databáze                            | partie trvá minuty, účty nejsou v zadání |
