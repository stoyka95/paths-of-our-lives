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
| Písmo             | systémové (San Francisco, Segoe UI, Roboto)  |                  | nic se nestahuje, diakritika všech devíti jazyků je všude                   |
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
        types.ts  constants.ts   typy a čísla z RULES.md
        rng.ts  money.ts  context.ts
        board.ts                 graf políček a pohyb
        machine.ts               automat fází
        setup, payday, careers, houses, tiles, interactions, retirement
        dreams.ts  scoring.ts    sny a vyúčtování
        view.ts                  viewFor(): skrytí tajných údajů
        bots.ts                  rozhodování botů nad GameView
        index.ts                 jediný veřejný vstup
      test/
    content/                     data z RULES.md: profese, domy, karty, sny, úseky mapy
    protocol/                    Zod schémata zpráv, převod událostí na scény (beats) a jejich délky
  apps/
    web/
      src/
        client/                  GameClient, LocalClient, Room, EventPlayer, stageDriver, store
        game/                    popisy rozhodnutí a zpráv, konečné pořadí, uložená hra
        scene/                   vše pro R3F: road, world, tiles, houses, vehicles, dice, life, stage
        assets3d/                manifest a <Model>
        screens/                 local, room, table, lobby (výběr vzhledu) a úvod
        ui/                      sdílené komponenty a tokeny
        i18n/                    cs.ts (vzor), osm dalších jazyků, výběr
      public/models/             modely .glb a LICENSES.md
    server/
      src/                       main, server, room, game, messages, limits, snapshots, lan
  tools/
    balance/                     simulace vyvážení nad skutečným enginem
    screenshots/                 Playwright scénáře a výstup shots/
    assets/                      výroba a kontrola modelů .glb
```

**Povolené závislosti:** `content -> engine (jen typy)`, testy enginu smějí číst `content`, `protocol -> engine (jen typy)`, `server -> engine, content, protocol`, `web -> engine, content, protocol`. Engine nezávisí na ničem; obsah dostává parametrem. Biome hlídá zakázané importy, zvlášť `three` a `react` mimo `apps/web`.

## 4. Datové modely

Typy jsou na jednom místě v `packages/engine/src/types.ts` a tento dokument je neopisuje. Význam hodnot určuje `RULES.md`. Závazné zásady:

| Typ                 | K čemu je                                                                                                                                                                     |
| :------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Content`           | všechna data hry z `packages/content`; engine je dostává parametrem                                                                                                          |
| `Board`             | graf políček; id má tvar `CITY1:04`. Engine nezná souřadnice, polohu drží `apps/web/src/scene/road/layout.ts`                                                                 |
| `GameState`         | celý stav partie jako čistý JSON: žádné třídy, `Map`, `Date` ani funkce. Jde uložit, poslat i porovnat                                                                       |
| `Decision`          | jediný způsob, jak se hráče na něco zeptat. UI, boti i časovače pracují jen s ním                                                                                            |
| `DecisionOption`    | `params` jsou hodnoty pro text, `preview` jistý výsledek, `locked` volba, na kterou hráč nemá                                                                                |
| `Action`            | `DECIDE` od hráče; `TIMEOUT` a `SET_CONTROL` jen od serveru                                                                                                                  |
| `GameEvent`         | co se stalo, v pořadí, v jakém se to má ukázat                                                                                                                               |
| `Milestone`         | významné okamžiky života; ze `state.milestones` vzniká časová osa v závěru                                                                                                   |
| `GameView`          | stav bez `rng` a `actionDeck`; `dream` cizích hráčů je `null`, z cizího tajného rozhodnutí zbývá `HiddenDecision`                                                            |

- Rozhodnutí `PREP` a `HOUSE` se opakují: po dílčí volbě (splátka, žeton, renovace) přijde nové `Decision`, dokud hráč nehodí nebo nezvolí „Hotovo". `NUMBER` a `RENOVATE` jsou podotázky k `PREP` a vracejí se do něj.
- Hotovost, body a žetony se mění jen funkcí `change` v `context.ts`; ta hlídá půjčky, strop žetonů a trendy.
- Výplaty mezi hráči (dary) a fronta setkání se vyhodnotí až při uzavření fáze v pevném pořadí. Proto nezáleží na tom, kdo klikl dřív.
- **Texty** nejsou v datech enginu, ale v `apps/web/src/i18n`, pro každý jazyk soubor rozhraní a obsahu. Čeština je vzor a záloha, je vždy v balíčku; dalších osm jazyků se stahuje na požádání (`loadLanguage`), aby se mobilní balíček vešel do limitu. Musí mít stejné klíče, jinak neprojde kontrola typů. Server posílá jen id a parametry, takže každý hráč může mít na mobilu jiný jazyk než televize.

### Veřejné rozhraní enginu

```ts
createGame(content: Content, options: GameOptions, seats: SeatInput[], seed: string): Step
apply(content: Content, state: GameState, action: Action): Result<Step, RuleError>
viewFor(state: GameState, viewer: PlayerId | 'TABLE'): GameView
previewMoves(content: Content, view: GameView, playerId: PlayerId, value: number): Record<'-1' | '0' | '+1', NodeId>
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
- **Původ:** připojí se jen stránka, jejíž `Origin` odpovídá hlavičce `Host`; cizí web spojení nedostane.
- **Prázdná hra:** odejdou-li všechna zařízení, partie stojí a čeká, boti ji sami nedohrají.
- **Limity** (`limits.ts`): kód místnosti má 5 znaků z abecedy bez zaměnitelných znaků (`0O1IL`), nejvýš 20 pokusů o připojení za minutu z jedné IP, nejvýš 10 zpráv za sekundu ze soketu, zpráva nejvýš 4 KB. Prázdná místnost zanikne po 30 minutách.

## 6. Klient

```ts
interface GameClient {
  subscribe(listener: (update: ServerUpdate) => void): () => void;
  send(action: ClientAction): Promise<Ack>;
  close(): void;
}
```

- `LocalClient` spouští engine v prohlížeči: hra na jednom zařízení a proti botům, bez serveru (fáze 2).
- `Room` mluví se serverem (fáze 3). Stejná sada testů běží pro oba klienty, UI rozdíl nepozná.

**Tok na hlavní obrazovce:** zpráva → fronta událostí → `toBeats` je seskupí do scén (`Beat`: jízda, zpráva, přehled) → `EventPlayer` je přehrává jednu po druhé přes `StageDriver` a `applyBeat` po každé posune zobrazený stav → nakonec se zapíše skutečný `view` a pošle se `settled`. Mobil používá `quietDriver`: stejné tempo bez scény, aby neprozradil výsledek dřív než televize. Čísla na HUD se proto nezmění dřív, než auto dojede. Když se fronta zpozdí o víc než 6 sekund nebo je karta prohlížeče skrytá, zbytek se přeskočí a rovnou se ukáže cílový stav.

**Pravidla pro výkon:** poloha aut a kamery se mění v `useFrame` přes ref, nikdy přes React stav. Store se čte selektory. Ovladač v mobilu nesmí načíst Three.js: `screens/table` je samostatný dynamický import a kontroluje se velikost balíčku.

**Načtení mapy.** Svět se staví jednou na hlavním vlákně, proto musí být rychlý: vzdálenost k silnici se hledá v mřížce, ne ve všech bodech. `Picture` nechá všechny shadery přeložit předem na pozadí a do té doby nic nekreslí; jinak by se stránka při prvním otevření na několik sekund zasekla.

**Záběry.** `CameraDirector` řídí kameru podle `shot` ve `stage/store.ts` (celá mapa, sledování auta, křižovatka, parcela domu, titul).

**Adresy:**

| Adresa                   | Obrazovka                             |
| :----------------------- | :------------------------------------ |
| `/`                      | úvod: nová hra, připojit se           |
| `/local`                 | hra na jednom zařízení                |
| `/table/:code`           | hlavní obrazovka, TV nebo PC          |
| `/play/:code`            | mobilní ovladač; sem vede QR kód      |
| `/dev/scene?fixture=...` | pevné stavy pro snímky, jen ve vývoji |
| `/dev/ui?part=...`       | prvky rozhraní, karty, kostky, výsledky; jen ve vývoji |

V online hře bez společné televize má hráč na počítači obrazovku stolu i svůj ovladač v jednom okně.

## 7. Síťový protokol

Všechny zprávy validuje Zod a nesou `v: 1`. Klient s jinou verzí dostane `VERSION_MISMATCH` a nabídku obnovit stránku.

### Klient → server (každá zpráva má potvrzení)

| Zpráva            | Obsah                                                          | Kdo                     |
| :---------------- | :------------------------------------------------------------- | :---------------------- |
| `room:create`     | `{ config }` → `{ code, hostToken }`                           | hlavní obrazovka        |
| `room:watch`      | `{ code, hostToken? }`                                         | hlavní obrazovka, divák |
| `room:join`       | `{ code, name, color, vehicle, avatar }` → `{ playerId, playerToken }` | hráč            |
| `room:resume`     | `{ code, playerToken }` → `{ playerId }`                       | hráč po odpojení        |
| `lobby:update`    | `{ color?, vehicle?, avatar?, name?, ready? }`                 | hráč                    |
| `lobby:configure` | `{ config?, bots? }`                                           | hostitel                |
| `lobby:kick`      | `{ playerId }`                                                 | hostitel                |
| `game:start`      | `{}`                                                           | hostitel                |
| `game:decide`     | `{ decisionId, optionId }`                                     | hráč                    |
| `game:pause`      | `{ paused }`                                                   | hostitel                |
| `game:settled`    | `{ seq }`: animace dohrály, limit může začít běžet             | hlavní obrazovka        |
| `game:sync`       | `{}`: chci celý stav                                           | kdokoli v místnosti     |
| `game:again`      | `{}`: zpět do lobby se stejnými hráči                          | hostitel                |

Hráče server pozná podle soketu. `playerId` uvnitř zprávy nikdy nepřijímá. Akce `TIMEOUT` a `SET_CONTROL` z klienta poslat nejdou.

Hostitel je ten, kdo má `hostToken`. Hraje-li se bez televize, má ho zakládající hráč.

### Server → klient

| Zpráva        | Obsah                                                               |
| :------------ | :------------------------------------------------------------------ |
| `lobby:state` | hráči, barvy, připravenost, konfigurace, `you` (kdo jsem já)        |
| `game:update` | `{ seq, events, view, decided?, timer, isPaused, sync }`; `sync` = celý stav bez událostí, po připojení |
| `presence`    | `{ playerId, status: 'ONLINE' \| 'AWAY' \| 'BOT' }`                 |
| `game:timer`  | `{ timer, isPaused }` beze změny stavu hry                          |
| `room:closed` | `{ reason }`                                                        |

Potvrzení je `{ ok: true, ... }` nebo `{ ok: false, code }`. Dvojice se dají hrát jen ve 4, 6 nebo 8 lidech, jinak `NOT_ENOUGH_PLAYERS`; vyhodit hráče jde jen v lobby. Kódy: `VERSION_MISMATCH`, `ROOM_NOT_FOUND`, `ROOM_FULL`, `COLOR_TAKEN`, `GAME_RUNNING`, `BAD_TOKEN`, `NOT_HOST`, `STALE_DECISION`, `ILLEGAL_OPTION`, `RATE_LIMITED`.

Přesné tvary všech zpráv jsou v `packages/protocol/src/messages.ts`.

**Tempo.** Po každé změně server spočítá délku animací (`toBeats` a `secondsOf`) a limit i tahy botů spustí až po ní. Pošle-li hlavní obrazovka `game:settled` s aktuálním `seq`, začne hned; nepošle-li ho, počká server nejvýš o 2 sekundy déle.

Server posílá vždy celý ořezaný `view`, ne rozdíl. Pro 8 hráčů má průměrně 10,5 KB, nejvýš 16,7 KB; rozdílové zprávy by přidaly složitost bez znatelného přínosu. `seq` roste o 1. Chybí-li klientovi číslo, požádá o `game:sync`.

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

Prostředky: instancované stavby a stromy, jedna směrová lampa se stínem, silnice jako jedna geometrie, úrovně kvality `low`, `medium`, `high`. Kvalita se volí automaticky podle naměřené rychlosti prvních 5 sekund a hráč ji může změnit. Výkon se hlídá od fáze 2: `pnpm perf` vypíše počet vykreslovacích volání a trojúhelníků pro povinné scénáře a skončí chybou při překročení limitu. Práci grafické karty na jednom snímku měří jejím vlastním časovačem (`EXT_disjoint_timer_query_webgl2`); počítat čas mezi snímky nestačí, protože je prohlížeč zpočátku jen řadí do fronty. Na integrované kartě a v kvalitě `medium` je cíl 14 ms, příkaz skončí chybou nad 15 ms v plném rozlišení a nad 14 ms v rozlišení 85 %, na které hra sama přejde. `pnpm perf low telefon` měří na displeji telefonu na výšku.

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
