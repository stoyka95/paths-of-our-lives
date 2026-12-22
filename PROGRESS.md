# PROGRESS.md: provozní log

Slouží k návratu do práce po `/clear`. Drž ho krátký: část **Teď** se přepisuje, log se doplňuje nahoru. Po dokončení fáze se její záznamy zkrátí na jeden odstavec.

## Teď

- **Fáze:** 2, 3D svět a lokální hra
- **Další úkol:** T2.9
- **Rozpracováno:** nic
- **Stav `pnpm check`:** prochází, 121 testů
- **Co potřebuje vědět další session:** engine je hotový včetně celého obsahu z R 14; z úkolů fáze 4 zbývá zobrazení, vyvážení a texty.

## Přání uživatele

- 2026-12-22: Hra musí být velmi hezká, s hezkou 3D grafikou, vyrovnaná, optimalizovaná, zajímavá a atraktivní. Promítnuto do `CLAUDE.md`, `DESIGN.md`, `ARCHITECTURE.md` kap. 9 a úkolů T2.16 až T2.18.
- 2026-12-22: Repozitář veřejný, hra česky a anglicky, běh jen v místní síti, složka `paths-of-our-lives`.
- 2026-12-22: Dokončit všechny fáze bez zastavování; hra má vypadat jako od profesionálního týmu programátorů a grafiků.

## Otevřené otázky pro uživatele

| Č.  | Otázka                                                                     | Výchozí, nerozhodne-li uživatel | Nejpozději |
| :-- | :------------------------------------------------------------------------- | :------------------------------ | :--------- |
| O4  | Partie 8 hráčů vychází odhadem na 17 minut, zadání chce aspoň 20. Vadí to? | nevadí, ověří se hraním         | KB3        |

## Známé problémy

| Č.  | Popis       | Dopad | Úkol |
| :-- | :---------- | :---- | :--- |
| zatím žádné | | | |

## Technická rozhodnutí

Zásadní rozhodnutí z návrhu jsou v `ARCHITECTURE.md` kap. 11 a `RULES.md` kap. 17. Sem patří ta, která vzniknou při vývoji.

| Datum | Úkol | Rozhodnutí | Důvod |
| :---- | :--- | :--------- | :---- |
| 2026-12-22 | T0.1 | Balíčky vyvážejí přímo zdrojový TypeScript, bez sestavení | Node 24 i Vite ho umí číst |
| 2026-12-22 | T0.4 | Vlastní malé `routes.ts` místo knihovny | jen pět adres, žádná nová závislost |
| 2026-12-22 | T0.5 | `NeutralToneMapping` místo AgX | AgX na snímku zašedlo barvy palety |
| 2026-12-22 | T2.17 | Zastínění koutů jen v kvalitě `high` | na Intel UHD stojí přes 30 ms na snímek |
| 2026-12-22 | T2.17 | Materiál Lambert, okna a čáry nevrhají stín, stín jednostranný | snímek 34 ms → 11 ms bez viditelné změny |
| 2026-12-22 | T2.8 | Kamera stále od jihu místo jízdy za autem | ikony jsou vždy vzhůru, budovy nezakrývají cestu |
| 2026-12-22 | T2.17 | Snímky a měření běží v Edge na grafické kartě, v CI softwarově | rychlejší a měří skutečný výkon |

## Nápady (mimo zadání)

- zatím žádné

## Naměřené hodnoty

| Datum | Co  | Hodnota | Podmínky |
| :---- | :-- | :------ | :------- |
| 2026-12-22 | Hlavní balíček webu bez Three.js | 71 KB | po kompresi, `vite build` |
| 2026-12-22 | Balíček zkušební 3D scény | 250 KB | po kompresi, `vite build` |
| 2026-12-22 | `pnpm shots`, 4 snímky | 12 s | softwarové WebGL |
| 2026-12-22 | Přehled mapy, 8 aut, kvalita `medium` | 87 volání, 296 tisíc trojúhelníků, 11 ms | Intel UHD, 1920×1080 |
| 2026-12-22 | Sledování auta, kvalita `medium` | 39 až 51 volání, 6 až 7 ms | Intel UHD, 1920×1080 |

## Log

### Šablona záznamu

```text
### RRRR-MM-DD  Tx.y  Název
Hotovo: co teď funguje, jedna až tři věty.
Ověřeno: které testy a snímky, s výsledkem.
Odchylky: co je jinak než v zadání a proč; jinak "žádné".
Dál: co by měl vědět další úkol.
```

### 2026-12-22  T2.1 až T2.8, T2.16 až T2.18  3D svět
Hotovo: silnice, políčka, pět vozidel s posádkou, osm čtvrtí, voda, denní světlo, tramvaj, vlak, lodě, chodci, kamera, tři úrovně kvality, `pnpm perf`.
Ověřeno: 11 testů scény včetně 1000 náhodných kol bez srážky; prohlédnuté snímky všech čtvrtí, záběrů a vozidel; `pnpm perf` prošel a schválně přetížená scéna skončila chybou.
Odchylky: úkoly jsou v jednom commitu, protože sdílejí stavebnici tvarů a materiály. Vzhled schvaluje uživatel až na hotové hře.
Dál: T2.9; scénu řídí `useStage` a `Traffic`.

### 2026-12-22  T1.1 až T1.21  Herní engine
Hotovo: celá pravidla včetně turba, chaosu, náročnější ekonomiky, škádlivých karet a týmů; boti tří úrovní; obsah vygenerovaný přímo z tabulek v `RULES.md`.
Ověřeno: 121 testů; partie 2 až 8 botů se dohrají; pořadí souběžných akcí nemění výsledek; těžký bot poráží lehkého ve více než 60 % z 1000 duelů.
Odchylky: rovnou plný obsah místo startovní sady; fáze `ADJUST` a `SPIN` sloučené do `PREP` (R 4). Fáze 1 je v jednom commitu.
Dál: T2.1.

### 2026-12-22  T0.1 až T0.8  Základ projektu
Hotovo: workspaces, Biome, Vitest, web ve dvou jazycích, zkušební 3D scéna, `pnpm shots`, server se Socket.IO, `pnpm check`, CI.
Ověřeno: `pnpm check` lokálně, na čistém klonu i v CI; 12 testů; lint odmítl `three`, `node:fs` a `@paths/content` v enginu, `react` a `any` na serveru; snímky jsou při opakování bitově shodné; obě rozbité scény skončily chybou; česká diakritika se kreslí písmem Overpass.
Odchylky: úkoly fáze 0 jsou v jednom commitu, protože sdílejí `package.json` a lockfile. První běh CI selhal na formátování tabulek v Markdownu; Biome teď dokumenty vynechává.
Dál: T1.1, typy enginu.

### 2026-12-22  Návrh projektu

Hotovo: `CLAUDE.md`, `RULES.md`, `DESIGN.md`, `ARCHITECTURE.md`, `TASKS.md`, `PROGRESS.md`.
Ověřeno: vyvážení simulací (výsledky v `RULES.md` kap. 16), délky a odstupy silnic výpočtem, kontrast barev výpočtem, verze a kompatibilita balíčků v npm.
Odchylky: viz `RULES.md` kap. 17.
Dál: po souhlasu začít T0.1.
