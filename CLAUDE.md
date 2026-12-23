# CLAUDE.md: provozní manuál

**Paths of Our Lives** je 3D webová desková hra pro 2 až 8 hráčů. Hraje se na jedné mapě moderního regionu, vítěze určují tři pilíře (Bohatství, Štěstí, Znalosti) a tajný životní sen. Hrát jde na jednom zařízení, online, nebo na televizi s mobily jako ovladači.

## Co musí hra splnit

Požadavek uživatele, který má přednost před rychlostí vývoje:

1. **Krásná.** Atraktivní 3D grafika. Funkční, ale ošklivá scéna není hotová (`DESIGN.md` kap. 4, 5 a 10).
2. **Vyvážená.** Žádná cesta ani strategie nesmí být jasně nejlepší (`RULES.md` kap. 16).
3. **Optimalizovaná.** Limity z `ARCHITECTURE.md` kap. 9 platí od fáze 2, ne až na konci.
4. **Zajímavá.** Každé rozhodnutí má dvě rozumné možnosti a výsledek je dlouho otevřený.

Jdou-li krása a výkon proti sobě, najdi levnější způsob, jak dosáhnout téhož vzhledu. Když neexistuje, rozhodne uživatel.

## Dokumenty

| Soubor                                         | Kdy ho číst                            |
| :--------------------------------------------- | :------------------------------------- |
| [PROGRESS.md](PROGRESS.md)                     | vždy jako první, říká, kde se skončilo |
| [TASKS.md](TASKS.md)                           | vždy, najdi první nezaškrtnutý úkol    |
| [RULES.md](RULES.md)                           | herní logika, čísla, obsah             |
| [ARCHITECTURE.md](ARCHITECTURE.md)             | složky, typy, protokol, testy          |
| [DESIGN.md](DESIGN.md)                         | cokoli, co hráč vidí                   |
| [REVIEW.md](REVIEW.md)                         | fáze 6 a 8: nálezy revizí a pořadí prací    |
| [paths_of_our_lives.md](paths_of_our_lives.md) | původní zadání; needituje se           |

Čti jen kapitoly, které úkol potřebuje. Při rozporu platí: pokyn uživatele, `RULES.md`, `ARCHITECTURE.md` a `DESIGN.md`, `TASKS.md`, původní zadání. Rozpor mezi dokumenty nahlas a oprav v dokumentu, neřeš ho potichu v kódu.

## Začátek práce (i po `/clear`)

1. Přečti `PROGRESS.md` a najdi úkol v `TASKS.md`.
2. Spusť `git status` a `pnpm check`. Nefunguje-li výchozí stav, oprav nejdřív ten a zapiš to.
3. Přečti kapitoly, na které úkol odkazuje.
4. Pracuj na tomto jediném úkolu.

## Pravidla vývoje

1. **Jeden úkol naráz.** Další začíná až po splnění checklistu níže.
2. **Žádné rozšiřování zadání.** Nápad patří do `PROGRESS.md`, část Nápady.
3. **Žádné refaktory mimo úkol.** Překáží-li něco, zapiš to jako známý problém. Je-li to nutné pro úkol, udělej nejmenší možnou změnu a zmiň ji.
4. **Pravidla se nevymýšlejí v kódu.** Chybí-li v `RULES.md` odpověď, zvol nejjednodušší řešení v duchu pravidel, doplň ho do `RULES.md` a zapiš do rozhodnutí v `PROGRESS.md`. Mění-li to herní zážitek, zeptej se.
5. **Nová závislost** jen tehdy, je-li v `ARCHITECTURE.md` kap. 2, nebo po schválení uživatelem.
6. **Kontrolní bod (KB)**: ověř stav, zapiš ho, slouč fázi do `main` a pokračuj další fází. Uživatel 22. 12. 2026 schválil dokončení všech fází bez čekání.
7. **Zastav se i tehdy**, když tentýž problém nevyřeší tři různé pokusy. Popiš, co víš.
8. Nikdy neoslabuj, nepřeskakuj ani nemaž test, aby prošel. Je-li test špatně, vysvětli proč.

## Neporušitelné zásady kódu

- `packages/engine` je čistý: žádný React, Three.js, síť, čas, `Math.random` ani `Date`. Náhoda jen přes `rng.ts`.
- Stav hry se mění jen přes `apply()`. Stav je čistý JSON a vstup se nemutuje.
- 3D scéna a UI nikdy nerozhodují o pravidlech, jen přehrávají události a nabízejí `Decision`.
- Tajné údaje (sny, náhoda, balíček) opouštějí server jen přes `viewFor()`.
- Čísla a obsah patří do `packages/content`, texty do `apps/web/src/i18n` (devět jazyků, vzorem je `cs.ts`), barvy a velikosti do tokenů. Žádné magické hodnoty v komponentách.
- Modely se vkládají jen přes `<Model id>` a `manifest.ts`.
- Poloha ve scéně se mění přes ref v `useFrame`, ne přes React stav.
- TypeScript bez `any`, bez `@ts-ignore` a bez přetypování naslepo.
- Názvy v kódu anglicky, texty pro hráče ve všech devíti jazycích (cs, en, uk, de, fr, sk, pl, it, es), vždy všechny ve stejném úkolu. Komentář vysvětluje proč, ne co.

## Sub-agenti

Uživatel si jejich použití výslovně přeje.

**Hlavní architekt** (hlavní session) plánuje, navrhuje rozhraní, píše složitou logiku (`[A]` v `TASKS.md`), prohlíží snímky 3D scény, kontroluje práci sub-agentů a jako jediný upravuje `TASKS.md`, `PROGRESS.md` a ostatní dokumenty v kořeni.

| Model                    | Vhodné úkoly                                                                            |
| :----------------------- | :-------------------------------------------------------------------------------------- |
| Sonnet (`model: sonnet`) | `[S]`: ohraničená logika podle hotových typů, testy, UI komponenty, procedurální modely |
| Haiku (`model: haiku`)   | `[H]`: přepis tabulek do dat, texty, mechanické úpravy podle vzoru                      |

Pravidla delegování:

1. Deleguj až po ustálení typů a rozhraní, která úkol používá.
2. Zadání obsahuje: číslo úkolu a DoD, přesné kapitoly dokumentů, soubory, které smí měnit, existující vzor k následování a příkazy k ověření.
3. Dva agenti nikdy neupravují stejný soubor. Souběžně běží nejvýš tři.
4. Úkol na pár minut udělej sám, předání by trvalo déle.
5. Zprávě agenta nevěř, dokud neprojdeš diff a nespustíš `pnpm check`.
6. Neuspěje-li agent dvakrát, převezmi úkol sám.

## Příkazy

Příkazy s uvedenou fází vzniknou až v ní. Po prvním `pnpm install` je pro snímky potřeba jednou spustit `pnpm --filter @paths/screenshots exec playwright install chromium --only-shell`.

| Příkaz                | Účel                                  |
| :-------------------- | :------------------------------------ |
| `pnpm dev`            | web a server pro vývoj                |
| `pnpm check`          | typy, lint a testy                    |
| `pnpm format`         | formátování a bezpečné opravy lintu   |
| `pnpm test <cesta>`   | vybrané testy                         |
| `pnpm shots [scénář]` | snímky do `tools/screenshots/shots/`  |
| `pnpm perf`           | kontrola limitů vykreslování          |
| `pnpm play`           | dohraje celou partii na jednom zařízení |
| `pnpm online tv 2 1 40` | partie přes server: `tv` nebo `map`, lidé, boti, zrychlení |
| `pnpm rooms [jazyk]`     | snímky stavů místnosti a ovladače      |
| `pnpm assets:check`   | kontrola modelů `.glb`; `assets:build` vyrobí naše |
| `pnpm portraits`      | vyfotí auta a postavy pro rozhraní; spusť po každé změně modelu |
| `pnpm sounds [cele]`  | vykreslí hudbu a zvuky do WAV ve `shots/` |
| `pnpm balance`        | simulace vyvážení                     |
| `pnpm host`           | hra na gauči v místní síti            |

Vývoj běží na Windows. Skripty v `package.json` musí fungovat i v PowerShellu, proto složitější skripty piš v TypeScriptu, ne v shellu.

## Checklist před označením úkolu za hotový

- [ ] Splněné DoD úkolu, každý bod opravdu ověřený
- [ ] `pnpm typecheck` bez chyb
- [ ] `pnpm lint` bez chyb
- [ ] `pnpm test` prochází a nová logika má testy
- [ ] Změna 3D nebo UI: `pnpm shots`, snímky **otevřené a prohlédnuté** podle `DESIGN.md` kap. 10, nálezy opravené; u 3D také `pnpm perf`, jakmile existuje
- [ ] Žádné chyby v konzoli prohlížeče
- [ ] Diff obsahuje jen to, co patří k úkolu
- [ ] `TASKS.md` zaškrtnutý, `PROGRESS.md` doplněný
- [ ] Dokumenty odpovídají kódu

Nejde-li něco ověřit, úkol se nezaškrtne a důvod se zapíše. Do zprávy uživateli patří skutečný výsledek, ne očekávání.

## Git

- Jeden úkol je jeden commit: `T1.7: půjčky a splátky`. Zpráva vysvětlí proč, není-li to zřejmé.
- Fáze má vlastní větev `phase-0`, `phase-1` atd.; do `main` se slučuje po souhlasu na kontrolním bodě.
- Repozitář je **veřejný** (schváleno 22. 12. 2026). Commity se průběžně odesílají na větev fáze. Před odesláním zkontroluj, že diff neobsahuje klíče, osobní údaje ani místní cesty.
- Commity používají adresu `users.noreply.github.com` nastavenou v repozitáři.
- Do repozitáře nepatří tajné klíče, `data/`, `shots/` ani `node_modules/`.
