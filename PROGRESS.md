# PROGRESS.md: provozní log

Slouží k návratu do práce po `/clear`. Drž ho krátký: část **Teď** se přepisuje, log se doplňuje nahoru. Po dokončení fáze se její záznamy zkrátí na jeden odstavec.

## Teď

- **Fáze:** 0, nezahájena. Čeká se na souhlas uživatele.
- **Další úkol:** T0.1
- **Rozpracováno:** nic
- **Stav `pnpm check`:** projekt ještě nemá kód
- **Co potřebuje vědět další session:** hotové jsou jen dokumenty. Čísla v `RULES.md` prošla jednorázovou simulací mimo repozitář; skutečný nástroj vznikne v T4.10.

## Přání uživatele

- 2026-12-22: Hra musí být velmi hezká, s hezkou 3D grafikou, vyrovnaná, optimalizovaná, zajímavá a atraktivní. Promítnuto do `CLAUDE.md`, `DESIGN.md`, `ARCHITECTURE.md` kap. 9 a úkolů T2.16 až T2.18.
- 2026-12-22: Repozitář veřejný, hra česky a anglicky, běh jen v místní síti, složka `paths-of-our-lives`.

## Otevřené otázky pro uživatele

| Č. | Otázka | Výchozí, nerozhodne-li uživatel | Nejpozději |
| :-- | :-- | :-- | :-- |
| O4 | Partie 8 hráčů vychází odhadem na 17 minut, zadání chce aspoň 20. Vadí to? | nevadí, ověří se hraním | KB3 |

## Známé problémy

| Č. | Popis | Dopad | Úkol |
| :-- | :-- | :-- | :-- |
| | zatím žádné | | |

## Technická rozhodnutí

Zásadní rozhodnutí z návrhu jsou v `ARCHITECTURE.md` kap. 11 a `RULES.md` kap. 17. Sem patří ta, která vzniknou při vývoji.

| Datum | Úkol | Rozhodnutí | Důvod |
| :-- | :-- | :-- | :-- |
| | | | |

## Nápady (mimo zadání)

- zatím žádné

## Naměřené hodnoty

| Datum | Co | Hodnota | Podmínky |
| :-- | :-- | :-- | :-- |
| | | | |

## Log

### Šablona záznamu

```text
### RRRR-MM-DD  Tx.y  Název
Hotovo: co teď funguje, jedna až tři věty.
Ověřeno: které testy a snímky, s výsledkem.
Odchylky: co je jinak než v zadání a proč; jinak "žádné".
Dál: co by měl vědět další úkol.
```

### 2026-12-22  Návrh projektu
Hotovo: `CLAUDE.md`, `RULES.md`, `DESIGN.md`, `ARCHITECTURE.md`, `TASKS.md`, `PROGRESS.md`.
Ověřeno: vyvážení simulací (výsledky v `RULES.md` kap. 16), délky a odstupy silnic výpočtem, kontrast barev výpočtem, verze a kompatibilita balíčků v npm.
Odchylky: viz `RULES.md` kap. 17.
Dál: po souhlasu začít T0.1.
