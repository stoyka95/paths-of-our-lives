# RULES.md: přesná pravidla hry

Tento dokument je jediný zdroj pravdy pro herní logiku. Vychází z `paths_of_our_lives.md`; kde se liší nebo ho doplňuje, je to vypsáno v kapitole 17. Kód v `packages/engine` a data v `packages/content` musí odpovídat tomuto textu. Změna pravidla začíná vždy tady.

## 1. Konvence

- Peníze jsou celá čísla v tisících (`50` znamená 50K). Láska (L), Odpočinek (O), Znalosti (K) a žetony jsou celá čísla.
- **Štěstí** je pilíř složený z Lásky a Odpočinku: `H = L + O`. Lásku přinášejí lidé a zvířata, odpočinek domov, koníčky a volno.
- Procenta se počítají jedinou funkcí: `pct(x, p) = floor((x * p + 50) / 100)`. Více úprav se aplikuje postupně v uvedeném pořadí a po každé se zaokrouhlí.
- `spin()` je kolo štěstí: celé číslo 1 až 10 s rovnoměrným rozdělením. Točí se jen ve zvláštních chvílích (povýšení, dítě, loterie, důchod, náhodné bonusy).
- `dice()` je součet dvou šestistěnných kostek, tedy 2 až 12, nejčastěji 7. Určuje pohyb po mapě; jak jistý hod je, volí hráč silou (kap. 5).
- **Kolo** (`round`) je úsek, ve kterém každý hráč odehraje právě jeden tah.
- **Komorní režim** platí pro 2 až 4 hráče, **párty režim** pro 5 až 8. `n` je počet hráčů, boti se počítají.
- „Zisk K" vždy prochází funkcí `gainK`, která ho při trendu Technologický skok zdvojnásobí. L a O se nikdy nenásobí.
- L, O a K nemohou klesnout. Hotovost po dokončení každé platby není nikdy záporná (kapitola 7).
- Hráč, který nerozhodne včas, dostane **výchozí volbu**. V tabulkách je označena „(výchozí)".

## 2. Příprava hry

1. Každý hráč má 50K, 3 žetony plánování, 0 L, 0 O, 0 K, žádnou půjčku.
2. Každý dostane 2 karty snů a tajně si nechá jednu. Výchozí: první z nich. Karty se rozdávají bez opakování mezi hráči, dokud stačí balíček (14 karet); při 8 hráčích se po rozdání 7 párů balíček zamíchá znovu a stejný sen smí mít nejvýš 2 hráči.
3. Každý zvolí startovní cestu:

| Cesta                 |               Školné | Trasa      | Co hráč získá                                                              |
| :-------------------- | -------------------: | :--------- | :------------------------------------------------------------------------- |
| Práce `JOB` (výchozí) | 0 | 10 políček | ihned profese z oboru `DIRECT` (výběr ze 2) na úrovni 1, +1 žeton, +3 L, +3 O |
| Odborný kurz `COURSE` | podle oboru (kap. 9) | 10 políček | na konci +4 K a profese ze zvoleného oboru (výběr ze 2) na úrovni 2 |
| Univerzita `UNI`      | podle oboru (kap. 9) | 14 políček | na konci +5 K, titul a profese ze zvoleného oboru (výběr ze 2) na úrovni 1 |
| Podnikání `FIRM`      | založení firmy (kap. 10) | 10 políček (úsek `JOB`) | ihned vlastní firma z oboru `DIRECT` na úrovni 1, +1 žeton, +5 K |

Školné i založení první firmy, na které nestačí hotovost, se pokryjí půjčkami podle kapitoly 7.

4. Pořadí hráčů je pořadí míst v lobby. V párty režimu se pořadí vyhodnocování každé kolo posune o jednoho hráče: začíná místo `(round - 1) mod n`.

## 3. Herní plán

Plán je orientovaný graf. Trasa je zapsaná po úsecích, zleva doprava. Kódy políček:

| Kód | Typ (`NodeType`) | Políčko                                                            |
| :-- | :--------------- | :----------------------------------------------------------------- |
| P   | `PAYDAY`         | Výplatní den                                                       |
| A   | `ACTION`         | Akční políčko; `A1` a `A2` navíc dávají +1 nebo +2 K při zastavení |
| H   | `HOUSE`          | Nemovitost                                                         |
| C   | `CAREER`         | Kariéra a rekvalifikace                                            |
| B   | `CLINIC`         | Porodnice                                                          |
| Z   | `SHELTER`        | Útulek                                                             |
| D   | `DUEL`           | Souboj v aréně                                                     |
| L   | `LOTTERY`        | Velká loterie                                                      |
| E   | `EXPENSE`        | Výdaje a daně                                                      |
| S   | `STOP`           | Povinná zastávka; druhé písmeno určuje druh                        |

| Úsek      | Název                              | Počet | Políčka                               | Pokračuje         |
| :-------- | :--------------------------------- | ----: | :------------------------------------ | :---------------- |
| `JOB`     | Práce                              |    10 | `P A E A C P A H P L`                 | CITY1             |
| `COURSE`  | Odborný kurz                       |    10 | `A1 P A1 E A1 H A1 P A1 Sg`           | CITY1             |
| `UNI`     | Univerzita                         |    14 | `A1 A2 E A1 P A2 Z A1 L A2 P A1 E Sg` | CITY1             |
| `CITY1`   | Centrum města                      |    20 | `A H P C A E A A P L B H C A E P A H C Sw` | CITY2             |
| `CITY2`   | Finanční čtvrť                     |    11 | `P A E H D Z C P A L Sr`              | FAMILY nebo URBAN |
| `FAMILY`  | Rodinné předměstí                  |    19 | `B A H P Z A E B A P H Z A L B A P H A` | MID               |
| `URBAN`   | Městský okruh a technologický park |    19 | `C A P L A C E A P C A H E A C A P H A` | MID               |
| `MID`     | Příměstí                           |     9 | `P A H E D C P A Sl`                  | STUDY nebo WORK   |
| `STUDY`   | Pozdní studium                     |     8 | `A1 A2 P A1 E A2 A1 Sg`               | CROSS             |
| `WORK`    | Pokračování v práci                |     5 | `A P C A E`                           | CROSS             |
| `CROSS`   | Rozcestí                           |     3 | `A C Sv`                              | LAKE nebo WIND    |
| `LAKE`    | Jezerní kraj                       |    24 | `Z A H E A B A1 A D Z H A E A B L A P H A Z E A So` | COUNTRY |
| `WIND`    | Větrná farma                       |    24 | `C A1 A H E A P A2 C D A A1 A L H A E P C A A2 A A So` | COUNTRY |
| `COUNTRY` | Venkov                             |    21 | `A P Z H A E A C P L A H B A E A D E P H A` | COAST             |
| `COAST`   | Pobřeží                            |    13 | `P A H Z A C P A L E D A1 A`          | ISLAND            |
| `ISLAND`  | Ostrov                             |    32 | `A1 P E A D A1 Z A H C A P B A2 H L A D A Z E A1 P A H C A A2 P A H Sx` | konec |

Zastávky: `Sg` promoce (`GRADUATION`), `Sw` svatba (`WEDDING`), `Sr` volba okruhu (`ROUTE`), `Sl` celoživotní vzdělávání (`LEARNING`), `Sv` druhá cesta (`SECOND_ROUTE`), `So` oslava (`CELEBRATION`), `Sx` důchod (`RETIREMENT`).

```text
             JOB (10) ------------+
START ------ COURSE (10) ---------+--> CITY1 (20) --> CITY2 (11) --+
             UNI (14) ------------+                                |
                                                                   |
        +------------------------- ROUTE --------------------------+
        |
        +--> FAMILY (19) --+--> MID (9) --> LEARNING --+--> STUDY (8) --+--> CROSS (3) --+
        +--> URBAN (19) ---+                           +--> WORK (5) ---+                |
                                                                                         |
        +------------------------------ SECOND_ROUTE ------------------------------------+
        |
        +--> LAKE (24) --+--> COUNTRY (21) --> COAST (13) --> ISLAND (32) = důchod
        +--> WIND (24) --+
```

Nejkratší cesta má 167 políček, nejdelší 174. Celý graf má 242 políček a uzel `START`, který nic nedělá.

**Křižovatka** je každý `STOP` a každé první políčko úseku, kde se cesty spojují (`CITY1`, `MID`, `CROSS`, `COUNTRY`). Pojem používá perk Dobrodruh.

## 4. Stavový automat

Komorní i párty režim používají **stejný automat**. Liší se jen velikostí dávky: v komorním režimu má dávka (`batch`) jednoho hráče, v párty režimu všechny hráče najednou.

```text
SETUP                 tajný sen, startovní cesta, obor; pak první profese (všichni najednou)
  -> začátek kola     trendy, rozdělení na dávky
  -> PREP             tempo práce, nákupy před hodem (kap. 4.1), hod dvěma kostkami, volitelný žeton; hráč v důchodu volí svěřence
  -> pohyb            všechna auta dávky a efekty průjezdu (bez vstupu hráče)
  -> RESOLVE          rozhodnutí na políčku, u každého hráče v dávce nezávisle
  -> INTERACT         fronta událostí mezi hráči: projekt, prodej domu, loterie, souboj, setkání
  -> další dávka -> PREP, nebo konec kola
  -> konec kola       Závěrečná rovinka, kontrola konce -> nové kolo, FORCED_RETIREMENT, nebo FINISHED
```

Hod i žeton patří do `PREP`, aby hráč viděl svůj hod hned a nečekal na ostatní.

Pravidla automatu:

1. Fáze skončí, až když nečeká žádné rozhodnutí (`pending` je prázdné). Fáze bez rozhodnutí proběhne okamžitě.
2. Engine nezná čas. Vypršení limitu je akce `TIMEOUT` od serveru, která provede výchozí volbu.
3. Rozhodnutí jednoho hráče v `RESOLVE` smí měnit jen jeho vlastní stav. Vše, co se týká dvou a více hráčů, patří do `INTERACT`. Výjimkou jsou pevné dary (kap. 8.5 a 8.8), které se provedou při uzavření fáze.
4. Karty a nabídky pro celou dávku se losují najednou při vstupu do `RESOLVE` v pořadí vyhodnocování. Výsledek proto nezávisí na tom, kdo klikl dřív.
5. Události v `INTERACT` se řeší po jedné v pořadí vyhodnocování.
6. Hráč v důchodu se účastní dávky také, ale místo `PREP` až `RESOLVE` má důchodové kolo (kap. 13).

| Časový limit                        | Komorní | Párty |        
| :---------------------------------- | ------: | ------------: |
| `SETUP`                             |    60 s |          45 s |
| `PREP` s nákupy a hodem              |    45 s |          15 s |
| `ADJUST`                            |    15 s |           6 s |
| `RESOLVE`                           |    45 s |          20 s |
| Pozvánka k projektu, výměna koníčků |    15 s |          10 s |
| Nabídka domu ostatním               |     5 s |           5 s |
| Loterie, sázka                      |    15 s |          10 s |
| Loterie, roztočení kola             |    10 s |           6 s |
| Souboj, hod                         |    15 s |           8 s |

Limity platí jen na serveru, na jednom zařízení se hraje bez nich. Opakovaná volba v `PREP` (i výběr čísla a vylepšení) nebo u nemovitosti limit neprodlouží, platí původní konec.

### 4.1 Co jde zařídit před hodem

V `PREP` může hráč před hodem udělat cokoli z tohoto, v libovolném pořadí. Nic z toho se nedá pořídit na půjčku a výchozí volba je rovnou hodit.

- **Koupit číslo** za 60K, jednou za život. Hráč si vybere součet 2 až 12. Kdykoli ten součet padne na dvou kostkách komukoli, v tahu i v souboji, i při hodu, který hráč za žeton zahodil, banka majiteli vyplatí `round(180 / (počet hráčů * počet způsobů))`, kde způsobů je `6 - |7 - součet|`. Úprava hodu za žeton číslo nemění. V průměru tak každé číslo vydělá 5K za kolo; časté číslo po menších částkách, vzácné zřídka a hodně. V komorním režimu má číslo nejvýš jednoho majitele, v párty režimu ho může mít víc hráčů. Vyplácí se až po hodech celé dávky, takže nezáleží na tom, kdo klikl dřív.

  | Součet      |   7 | 6, 8 | 5, 9 | 4, 10 | 3, 11 | 2, 12 |
  | :---------- | --: | ---: | ---: | ----: | ----: | ----: |
  | 2 hráči     | 15K |  18K |  23K |   30K |   45K |   90K |
  | 4 hráči     |  8K |   9K |  11K |   15K |   23K |   45K |
  | 8 hráčů     |  4K |   5K |   6K |    8K |   11K |   23K |

- **Koupit žeton** za 30K, dokud jich hráč nemá 6.
- **Vylepšit dům**, který vylepšený ještě není; ceny a účinky jsou v kapitole 8.3.
- **Splatit půjčku** (kap. 7) a **změnit tempo práce** (kap. 6).

## 5. Pohyb

1. `krok = dice()`. Hráč si volí sílu hodu; mění jistotu, ne průměr, ten je vždy 7:

   | Síla              | Jak se hází                                                  | Součet 5 až 9 |
   | :---------------- | :----------------------------------------------------------- | ------------: |
   | Zlehka `SOFT`     | losují se dvě dvojice kostek, platí ta blíž k součtu 7       |          89 % |
   | Normálně (výchozí) | jedna dvojice                                               |          67 % |
   | Vší silou `HARD`  | losují se dvě dvojice, platí ta dál od součtu 7              |          44 % |

   Při stejné vzdálenosti platí první dvojice. Vidět je jen platný hod. Nový hod za žeton má stejnou sílu.
2. Za 1 žeton může hráč výsledek změnit o +1 nebo -1 (na 1 až 13), nebo jednou hodit znovu. V jednom tahu lze utratit nejvýš 1 žeton. Po novém hodu už výsledek upravit nejde. Výchozí: beze změny.
3. V Závěrečné rovince (kap. 13) se výsledek po úpravě násobí dvěma.
4. Vozidlo jede po jednom políčku. Průjezd i zastavení na `PAYDAY` vyplatí výplatu (kap. 6).
5. Na políčku `STOP` pohyb vždy končí a zbylé kroky propadají.
6. Úsek za rozcestím určuje volba učiněná na zastávce, takže při pohybu se nikdy nerozhoduje.
7. Žetonů může mít hráč nejvýš 6, další propadají.

Žeton se tedy utrácí až po odhalení hodu, ale před pohybem. Klient hráči ukáže cílová políčka pro -1, 0 a +1.

## 6. Výplata a povýšení

### Výplata (každý průjezd nebo zastavení na `PAYDAY`)

`plat` je číslo z tabulky v kapitole 10 podle úrovně. Podnikatel místo něj bere tržby podle toho, jaký byl rok (kap. 10). Student bez profese dostává stipendium 20K a na jeho výplatu se tempo práce nevztahuje.

Pořadí výpočtu:

1. `paydays += 1`.
2. Flexibilní tempo: `plat = pct(plat, 80)`, u oboru `TECH` `pct(plat, 90)`, a odměna podle volby hráče: buď +1 O, nebo +1 žeton za každou třetí výplatu ve flexibilním tempu.
3. Trend Inflační vlna: `plat = pct(plat, 120)`.
4. Přičíst plat. Odečíst 5K za každé dítě.
5. Bonus oboru (kap. 9), bonus profese (kap. 10), koníček (kap. 11).
6. Praxe na současné pozici `practice += 1`.

### Povýšení

Pohovor o povýšení se koná při přímém zastavení na `PAYDAY` a na políčku `CAREER`, když si o něj hráč řekne. Točí se kolem a šance závisí na tom, co má hráč za sebou:

`šance = základ + 10 * min(4, praxe) + 10 * min(3, floor(K / 12)) + diplom`, nejméně 10 % a nejvýš 90 %. Uspěje `spin() > 10 - šance / 10`.

| Na úroveň | 2 | 3 | 4 | 5 | 6 |
| :-------- | --: | --: | --: | --: | --: |
| Základ v % | 60 | 40 | 10 | -30 | -50 |

- **Praxe** je počet výplat na současné pozici. Každý neúspěšný pohovor tedy příště zvýší šanci, protože praxe běží dál.
- **Diplom** v oboru současné profese přidá 10, doktorát 20 (místo 10). Kdo šel rovnou do práce, diplom ve svém oboru mít nemůže.
- Úspěch: úroveň +1, praxe od nuly, +2 K a jednorázový bonus 50K v plném nasazení, 10K ve flexibilním tempu. Perk Workoholik bonus násobí `pct(bonus, 150)`.
- Neúspěch: +1 K.
- Na úrovni 6 už se pohovor nekoná a hráč dostane +20K. Student bez profese také.
- Firma roste stejně, jen se místo pohovoru rozhoduje, jestli se rozšíří.

Pořadí na políčku: nejdřív výplata podle staré úrovně, potom pohovor.

### Tempo práce

Přepíná se zdarma v `PREP`, tedy před každým hodem. Volí se `FULL` (výchozí po nástupu), `FLEX_REST` nebo `FLEX_TOKEN`.

## 7. Půjčky

Povinná platba `x` se provede takto:

```text
cash -= x
while cash < 0:  cash += 50;  loans.push({ takenAtRound: round })
```

Počet nových půjček je tedy `ceil(schodek / 50)`.

- **Povinné platby** (výdaje, děti, dary, loterie, karta bez levnější volby, školné) půjčky vytvářejí bez limitu. Bankrot neexistuje.
- **Nákup nemovitosti** na půjčku je povolen, pokud hráč po nákupu nebude mít víc než 6 půjček.
- **Renovace, firma založená během hry, odborný kurz na políčku `CAREER` a příspěvek na projekt přijatý z pozvánky** se na půjčku pořídit nedají.
- **Splátka** jedné půjčky stojí 60K, kdykoli v `PREP`, libovolný počet. Hráč v důchodu může splácet také.
- **Náročnější ekonomika:** splátka stojí `60 + 10 * floor((round - takenAtRound) / 5)`. Úrok přestává růst odchodem do důchodu.
- V závěru se odečte splátka všech zbývajících půjček. Čisté jmění může být záporné.
- Příznak `everLoan` se nastaví první půjčkou a zůstává.

## 8. Vyhodnocení políček

### 8.1 Výplatní den

Povýšení podle kapitoly 6.

### 8.2 Akce

Připočte se bonus K políčka. Lízne se vrchní karta z balíčku akcí (kap. 14); prázdný balíček se zamíchá z odhozených.

- **Volba** (`CHOICE`): hráč vybere jednu ze dvou možností. Výchozí je ta, která nic nestojí; stojí-li nebo nestojí-li obě, druhá.
- **Projekt** (`PROJECT`): vlastník karty pozve k projektu z karty jednoho hráče. Oba musí mít celý vklad v hotovosti. Vklad je 20K na osobu. Přijme-li pozvaný (a má 20K), oba zaplatí a oba dostanou odměnu. Odmítne-li, vlastník dostane 10K a karta končí. Výchozí odpověď pozvaného je odmítnutí, výchozí volba vlastníka je nikoho nezvat (10K).
- **Koníček** (`HOBBY`): výběr ze 2 náhodných koníčků, nebo ponechat dosavadní a vzít si 20K. Výchozí: bez koníčku první nabídnutý, s koníčkem 20K.

Úpravy ceny volby: Rok pohody `pct(cena, 50)` u voleb označených „volný čas"; Inflační vlna `pct(cena, 125)` u všech.

### 8.3 Nemovitost

Hráč může v jednom zastavení provést v libovolném pořadí každou z těchto akcí: jeden nákup, jeden prodej, a renovaci každého vlastněného domu, který renovaný není. Dům koupený v tomto zastavení v něm nejde hned prodat. Výchozí: nic.

- **Nákup:** nabídnou se 2 karty domů. Cena = cena z tabulky, bonus `HOUSE_10` `pct(cena, 90)`, trend Realitní boom `pct(cena, 125)`. Hráč ihned získá O a K uvedené u domu. Uloží se `paidPrice` a `boughtAtRound`.
- **Renovace:** stojí `pct(cena z tabulky, 20)`, každý dům jednou. Solární panely: +`pct(cena z tabulky, 40)` k prodejní ceně (obor `ENG` platí za panely `pct(cena renovace, 50)`). Zahrada nebo bazén: +4 O. Pracovna nebo knihovna: +4 K.
- **Tržní cena:** `pct(paidPrice, 100 + min(25, 2 * (round - boughtAtRound)))`, plus hodnota panelů, a při Realitním boomu nakonec `pct(cena, 125)`.
- **Prodej:** dům se 5 sekund nabízí ostatním za tržní cenu. Zájemce musí mít celou částku v hotovosti. Přihlásí-li se jich víc, kupuje ten s nejnižším čistým jměním, při shodě dřívější v pořadí vyhodnocování. Rychlost klikání nerozhoduje. Bez zájemce kupuje banka; obor `ECON` dostane od banky `pct(cena, 110)`.
- Kupující od hráče dostane O a K domu jako při běžném nákupu, `paidPrice` je zaplacená cena, renovace zůstává. Prodávající o body O a K nepřijde.

### 8.4 Kariéra a rekvalifikace

Hráč s profesí nebo firmou dostane +1 K a vybere jednu možnost:

| Volba | Podmínka | Efekt |
| :--- | :--- | :--- |
| Požádat o povýšení (výchozí) | úroveň menší než 6 | pohovor podle kapitoly 6; hráč předem vidí svou šanci |
| Změnit profesi | existuje jiná nabídka | 2 profese z oboru `DIRECT`, z vystudovaných oborů a z oboru současné profese. Ve svém oboru hráč úroveň neztratí, jinde začíná o jednu níž (nejméně 1). Praxe začíná od nuly. Hráč může obě odmítnout a dostane +1 K |
| Začít podnikat | nemá firmu a má hotovost aspoň 80K | nabídne firmy z vystudovaných oborů a z oboru současné profese, doplní je do 3 firmami z oboru `DIRECT`; dražší, než na co má, jsou zamčené. Firma začíná na úrovni `max(1, úroveň - 1)`. Hráč si to může rozmyslet a dostane +1 K |
| Odborný kurz | 20K v hotovosti | -20K, +3 K |

Podnikatel se stejnou cestou vrací do zaměstnání: volba Změnit profesi mu firmu zavře. Na úrovni 6 je výchozí Odborný kurz, bez peněz +1 K. Student bez profese dostane +3 K a nevybírá.

### 8.5 Porodnice a útulek

Cestujících kromě partnera může být nejvýš 6. Je-li auto plné, hráč dostane na obou políčkách +2 L.

**Porodnice** (`CLINIC`):

- **Dítě:** `spin()`: 10 znamená dvojčata (je-li místo pro dvě). Za každé dítě +4 L a stálý náklad 5K při výplatě. Za událost (ne za každé dítě) dá každý soupeř 5K v komorním a 2K v párty režimu.
- **Pohlídat děti kamarádům** (výchozí): +15K.

**Útulek** (`SHELTER`) nabídne dva náhodné, ale různé mazlíčky:

| Id       | Mazlíček | Povaha                 | Efekt               |
| :------- | :------- | :--------------------- | :------------------ |
| `dog`    | Pes      | věrný, chce hodně péče | -20K, +4 L          |
| `cat`    | Kočka    | samostatná             | -10K, +3 L          |
| `parrot` | Papoušek | zvědavý                | -10K, +2 L, +1 K    |
| `turtle` | Želva    | klidná                 | -5K, +2 L, +1 žeton |

- **Pomoct v útulku** (výchozí): +1 žeton.

### 8.6 Velká loterie

Hraje celý stůl včetně hráčů v důchodu. Kdo chce, vsadí 10K na číslo 1 až 10; hráč, který na políčku zastavil, vybírá dvě čísla za jednu sázku. Výchozí: vsadit na náhodné číslo, má-li hráč 10K, jinak nehrát.

- Bank = 10K za každého sázejícího + 40K v komorním, + 80K v párty režimu.
- Kolem točí hráč, který na políčku zastavil, i když sám nevsadil. Zastavilo-li jich víc, točí první z nich.
- Padne-li číslo, na které nikdo nevsadil, zhasne, bank vzroste o 10K a točí se znovu. Zhaslé číslo už padnout nemůže, takže loterie vždycky skončí výhrou.
- Kdo vsadil na číslo, které padlo, bere celý bank a +1 O. Je-li výherců víc, bank si rozdělí, zaokrouhleno dolů.
- V párty režimu proběhne nejvýš jedna loterie za kolo; druhé číslo mají všichni, kdo toho kola na políčku loterie zastavili. V komorním režimu proběhne při každém zastavení.
- Nevsadí-li nikdo, loterie odpadá.

### 8.7 Výdaje a daně

Lízne se karta výdaje (kap. 14). `částka = pevná + pct(plat, % platu) + za dítě * počet dětí`, kde `plat` je bez vlivu tempa práce a trendu. Pak perk Minimalista `pct(částka, 75)`, pak bonus `EXPENSE_HALF` `pct(částka, 50)`. Při trendu Daňové prázdniny se neplatí nic a karta se nelíže.

### 8.8 Zastávky

| Zastávka                       | Volby                                                                                                         |
| :----------------------------- | :------------------------------------------------------------------------------------------------------------ |
| Promoce po `COURSE`            | +4 K, vyučení ve zvoleném oboru, výběr ze 2 profesí, úroveň 2 |
| Promoce po `UNI`               | +5 K, titul, výběr ze 2 profesí oboru, úroveň 1 |
| Promoce po `STUDY`, nový obor  | +6 K, titul nového oboru, výběr ze 2 profesí s úrovní `max(1, úroveň - 1)`, nebo ponechat dosavadní (výchozí) |
| Promoce po `STUDY`, doktorát   | +9 K, doktorát; profese se nemění |
| Svatba: ano                    | -40K, partner v autě, +5 L, dar od každého soupeře 10K v komorním a 4K v párty režimu                         |
| Svatba: ne (výchozí)           | +40K, +2 K, +1 žeton                                                                                          |
| Okruh                          | `FAMILY` (Rodinné předměstí), nebo `URBAN` (Městský okruh). Výchozí: `URBAN`                                  |
| Vzdělávání: studovat           | školné 180K (i na půjčku), volba univerzitního oboru, který hráč ještě nemá, nebo doktorátu ve vystudovaném oboru; pokračuje na `STUDY` |
| Vzdělávání: podnikat           | jen zaměstnanec s hotovostí aspoň 80K; +2 K, nabídka firem jako v kapitole 8.4, pokračuje na `WORK` |
| Vzdělávání: pracovat (výchozí) | +80K, +2 K, pokračuje na `WORK`                                                                               |
| Druhá cesta                    | `LAKE` (Jezerní kraj), nebo `WIND` (Větrná farma). Výchozí: `WIND`                                            |
| Oslava: velká rodinná          | -20K, +4 L a +1 L za každé dítě                                                                               |
| Oslava: společné kurzy         | -20K, +3 K a +1 K za každé dítě                                                                               |
| Oslava: ušetřit (výchozí)      | +70K                                                                                                          |
| Důchod                         | kapitola 13                                                                                                   |

Dary soupeřů jsou povinné platby. Během úseku `STUDY` hráč dál pobírá plat své profese nebo tržby firmy.

### 8.9 Setkání na políčku

Po vyhodnocení celé dávky: stojí-li na stejném políčku dva a více aktivních hráčů, z nichž aspoň jeden tam v této dávce dojel, a políčko není `START` ani `STOP`, proběhne jedno setkání. Účastní se ho ti, kdo v tomto kole ještě žádné neměli; musí být aspoň dva.

| `spin()` | Efekt                                                                                                                        |
| -------: | :--------------------------------------------------------------------------------------------------------------------------- |
|   1 až 5 | Kafe u cesty: každý +1 L                                                                                                     |
|   6 až 9 | Pracovní doporučení: každý +10K                                                                                              |
|       10 | Výměna inspirace: jsou-li dva a oba mají koníček, mohou si ho po vzájemném souhlasu vyměnit; jinak platí Pracovní doporučení |

### 8.10 Souboj v aréně

Hráč vyzve soupeře, který ještě není v důchodu (v týmovém módu nikoho z vlastního týmu), nebo se jen dívá a má **+1 odpočinku**. Není-li koho vyzvat, dívá se vždy.

1. Oba hodí v aréně dvěma kostkami, každý si volí sílu hodu (kap. 5). Vyzyvatel hází první, vyzvaný tedy ví, kolik musí přehodit.
2. Vyšší součet vyhrává, remízu bere vyzyvatel. Hraje-li vyzvaný co nejlépe, má vyzyvatel šanci 48 %.
3. Poražený zaplatí vítězi 40K, nejvýš však svou hotovost. Souboj nikoho nedostane do dluhů.
4. Vyhraje-li vyzyvatel, přidá banka 60K.

Přijatá výzva přidá vyzyvateli bod stylu Dobrodružství. Žetony osudu se v souboji nepoužívají. Výchozí volba je dívat se, výchozí hod je normální.

## 9. Studijní obory

Tři obory se učí v odborném kurzu, osm na univerzitě. Kdo jde rovnou do práce, má obor `DIRECT`.

| Obor | Id | Škola | Školné | Trvalý bonus, dokud hráč pracuje v oboru |
| :--- | :--- | :--- | --: | :--- |
| Přímá praxe | `DIRECT` | bez školy | 0 | žádný; náskok dává plat od prvního kola |
| Řemesla a stavba | `CRAFT` | kurz | 40K | melouchy +20K při každé sudé výplatě; vylepšení domu stojí polovinu |
| Gastronomie a služby | `GASTRO` | kurz | 40K | spropitné +15K při každé sudé výplatě |
| Záchrana a doprava | `RESCUE` | kurz | 40K | +1 L při každé výplatě, kde je `paydays` dělitelné 3 |
| Medicína | `MED` | univerzita | 420K | +1 L a +1 K při každé výplatě, kde je `paydays` dělitelné 3 |
| Informatika | `TECH` | univerzita | 220K | flexibilní tempo 90 % platu místo 80 %; +30K na začátku Technologického skoku |
| Technika a strojírenství | `ENG` | univerzita | 260K | solární panely za polovinu; +1 K při každé výplatě, kde je `paydays` dělitelné 3 |
| Ekonomie a management | `ECON` | univerzita | 150K | prodej nemovitostí bance za 110 % |
| Právo | `LAW` | univerzita | 300K | +1 žeton při každé výplatě, kde je `paydays` dělitelné 3 |
| Umění, design a média | `ART` | univerzita | 200K | při výplatě `spin()`: 9 a 10 znamená +50K a +1 L; povýšení +1 O |
| Přírodní vědy | `SCI` | univerzita | 230K | +1 K při každé výplatě, kde `paydays` není dělitelné 3 |
| Pedagogika a psychologie | `EDU` | univerzita | 130K | +1 O při každé sudé výplatě |

Pozdní studium stojí vždy 180K. Vybírá se z univerzitních oborů, které hráč ještě nemá. Obor, který už vystudoval, může prohloubit **doktorátem**. Bonus oboru závisí na oboru **aktuální profese nebo firmy**, ne na počtu titulů.

## 10. Profese a firmy

Každá profese má 6 pozic (úrovní). Sloupce L1 až L6 jsou plat v K. Na L1 a L2 se začíná, L3 a L4 zvládne většina, L5 a L6 jsou vysoké pozice, na které se nedostane každý (kap. 6).

### Odkud jsou platy

Pořadí oborů i to, jak v nich plat roste, vychází z evropských údajů. Rozdíly jsou zmenšené asi na polovinu, aby lékař nevyhrál jen tím, že je lékař; zbytek vyrovnává školné a delší cesta školou.

| Skupina povolání (Eurostat 2022, průměr EU, hrubá roční mzda v tisících PPS) | do 30 let | 30 až 49 | nad 50 | V hře |
| :--- | --: | --: | --: | :--- |
| Služby a prodej | 26 | 28 | 30 | `DIRECT`, `GASTRO`: nízký začátek, výš se dostane až vedoucí |
| Řemesla | 27 | 32 | 33 | `CRAFT` |
| Technici a odborní pracovníci | 32 | 44 | 50 | `RESCUE` |
| Specialisté s vysokou školou | 36 | 51 | 59 | `EDU`, `SCI`, `ART` a nižší pozice ostatních oborů |
| Řídící pracovníci | 39 | 67 | 90 | L5 a L6 ve všech oborech |

- Německo, mediány podle praxe (StepStone 2026): medicína 73 až 133 tisíc eur, inženýři 59 až 93, informatika 53 až 83, finance 49 až 69, média 48 až 73, sociální profese 46 až 63.
- Učitelé (Eurydice 2024/2025): nástup do 17 tisíc eur na Slovensku a v Řecku, 55 až 62 v Lucembursku; na konci kariéry do 22, respektive 97 až 109 tisíc.
- Firmy (Eurostat 2020): pěti let se v EU dožije 46 % nových firem; gastronomie 42 %, maloobchod 41 %, stavebnictví 46 %, doprava 49 %, informatika 50 %, reality 56 %, právo a účetnictví 62 %. Podle toho mají firmy riziko.

### Zaměstnání

**Přímá praxe (`DIRECT`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `barista` | Barista | 30 | 35 | 45 | 50 | 65 | 80 | `PAYDAY_REST` |
| `shop` | Prodavač | 30 | 35 | 45 | 55 | 65 | 80 | `EXPENSE_HALF` |
| `sales` | Obchodní zástupce | 35 | 40 | 55 | 65 | 80 | 100 | `NONE` |
| `courier` | Kurýr | 30 | 35 | 50 | 55 | 65 | 80 | `TOKEN_3` |
| `trucker` | Řidič kamionu | 40 | 45 | 55 | 60 | 65 | 75 | `NONE` |
| `reception` | Recepční v hotelu | 30 | 35 | 45 | 55 | 65 | 85 | `EXPENSE_HALF` |
| `guide` | Průvodce | 30 | 35 | 45 | 50 | 60 | 75 | `PROMO_LOVE` |
| `trainer` | Osobní trenér | 30 | 35 | 50 | 55 | 65 | 80 | `PAYDAY_REST` |
| `gardener` | Zahradník | 30 | 35 | 45 | 55 | 65 | 75 | `PAYDAY_REST` |
| `influencer` | Tvůrce obsahu | 20 | 25 | 40 | 55 | 85 | 125 | `VOLATILE` |
| `realtor` | Realitní makléř | 30 | 40 | 55 | 65 | 80 | 100 | `HOUSE_10` |
| `photographer` | Fotograf | 30 | 35 | 50 | 60 | 70 | 85 | `PROMO_LOVE` |

**Řemesla a stavba (`CRAFT`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `electrician` | Elektrikář | 40 | 45 | 60 | 65 | 80 | 95 | `NONE` |
| `plumber` | Instalatér | 40 | 45 | 55 | 65 | 80 | 95 | `EXPENSE_HALF` |
| `mechanic` | Automechanik | 35 | 40 | 55 | 65 | 75 | 90 | `EXPENSE_HALF` |
| `carpenter` | Truhlář | 35 | 40 | 55 | 65 | 75 | 90 | `HOUSE_10` |
| `mason` | Zedník | 35 | 45 | 55 | 65 | 80 | 95 | `HOUSE_10` |
| `welder` | Svářeč | 45 | 50 | 60 | 65 | 75 | 85 | `NONE` |

**Gastronomie a služby (`GASTRO`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `chef` | Kuchař | 35 | 40 | 55 | 65 | 80 | 100 | `PROMO_LOVE` |
| `confectioner` | Cukrář | 30 | 35 | 50 | 60 | 70 | 85 | `PAYDAY_REST` |
| `sommelier` | Sommelier | 35 | 40 | 50 | 60 | 70 | 85 | `PAYDAY_K` |
| `hairdresser` | Kadeřník | 30 | 35 | 50 | 60 | 70 | 85 | `PAYDAY_REST` |
| `stylist` | Vizážista | 30 | 35 | 50 | 60 | 75 | 90 | `PROMO_LOVE` |
| `eventer` | Organizátor akcí | 35 | 40 | 55 | 65 | 80 | 100 | `TOKEN_3` |

**Záchrana a doprava (`RESCUE`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `paramedic` | Záchranář | 40 | 45 | 60 | 65 | 75 | 85 | `PROMO_LOVE` |
| `firefighter` | Hasič | 40 | 45 | 55 | 65 | 75 | 90 | `PAYDAY_REST` |
| `police` | Policista | 40 | 45 | 60 | 70 | 80 | 95 | `EXPENSE_HALF` |
| `traindriver` | Strojvedoucí | 45 | 50 | 60 | 65 | 70 | 80 | `TOKEN_3` |
| `drone` | Pilot dronů | 40 | 45 | 60 | 70 | 80 | 95 | `PAYDAY_K` |
| `cabin` | Palubní průvodčí | 35 | 40 | 50 | 60 | 70 | 85 | `PAYDAY_REST` |

**Medicína (`MED`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `surgeon` | Chirurg | 55 | 70 | 85 | 105 | 125 | 150 | `NONE` |
| `stomatologist` | Zubař | 60 | 75 | 90 | 105 | 120 | 140 | `NONE` |
| `doctor` | Praktický lékař | 55 | 65 | 80 | 95 | 110 | 125 | `PROMO_LOVE` |
| `vet` | Veterinář | 45 | 55 | 65 | 80 | 95 | 110 | `PROMO_LOVE` |
| `pharmacist` | Farmaceut | 50 | 60 | 65 | 75 | 90 | 105 | `EXPENSE_HALF` |
| `physio` | Fyzioterapeut | 35 | 45 | 55 | 65 | 75 | 90 | `PAYDAY_REST` |

**Informatika (`TECH`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `swarch` | Softwarový inženýr | 50 | 60 | 70 | 85 | 100 | 120 | `NONE` |
| `aidev` | Vývojář AI | 50 | 65 | 75 | 90 | 105 | 125 | `PROMO_K` |
| `security` | Expert na kyberbezpečnost | 50 | 60 | 70 | 80 | 95 | 115 | `EXPENSE_HALF` |
| `data` | Datový analytik | 45 | 55 | 65 | 80 | 95 | 110 | `PAYDAY_K` |
| `gamedev` | Vývojář her | 40 | 50 | 60 | 75 | 90 | 110 | `PAYDAY_REST` |
| `admin` | Správce sítí | 45 | 50 | 60 | 70 | 80 | 95 | `TOKEN_3` |

**Technika a strojírenství (`ENG`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `civil` | Stavební inženýr | 45 | 55 | 65 | 80 | 95 | 115 | `HOUSE_10` |
| `aero` | Letecký konstruktér | 50 | 60 | 70 | 80 | 95 | 115 | `PAYDAY_K` |
| `robotics` | Konstruktér robotů | 50 | 60 | 70 | 85 | 95 | 115 | `PROMO_K` |
| `power` | Energetik | 50 | 60 | 70 | 80 | 95 | 110 | `EXPENSE_HALF` |
| `cardesign` | Konstruktér aut | 50 | 60 | 70 | 80 | 95 | 115 | `NONE` |
| `transit` | Dopravní inženýr | 45 | 55 | 65 | 75 | 90 | 105 | `TOKEN_3` |

**Ekonomie a management (`ECON`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `analyst` | Finanční analytik | 45 | 55 | 70 | 85 | 105 | 130 | `EXPENSE_HALF` |
| `taxadvisor` | Daňový poradce | 45 | 55 | 65 | 80 | 95 | 120 | `NONE` |
| `banker` | Bankéř | 45 | 55 | 70 | 85 | 110 | 140 | `NONE` |
| `marketer` | Marketér | 40 | 50 | 60 | 75 | 95 | 120 | `PROMO_LOVE` |
| `crisis` | Krizový manažer | 50 | 60 | 75 | 90 | 110 | 135 | `TOKEN_3` |
| `recruiter` | Personalista | 40 | 50 | 55 | 70 | 85 | 110 | `PAYDAY_REST` |

**Právo (`LAW`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `lawyer` | Advokát | 45 | 60 | 75 | 95 | 115 | 140 | `NONE` |
| `judge` | Soudce | 50 | 65 | 80 | 90 | 105 | 120 | `PROMO_K` |
| `notary` | Notář | 45 | 55 | 75 | 95 | 110 | 130 | `EXPENSE_HALF` |
| `diplomat` | Diplomat | 45 | 55 | 65 | 80 | 100 | 125 | `PROMO_LOVE` |
| `prosecutor` | Státní zástupce | 50 | 60 | 70 | 85 | 100 | 115 | `PAYDAY_K` |
| `eurocrat` | Úředník Evropské unie | 50 | 60 | 70 | 80 | 90 | 105 | `PAYDAY_REST` |

**Umění, design a média (`ART`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `architect` | Architekt | 40 | 50 | 60 | 75 | 90 | 115 | `HOUSE_10` |
| `designer` | Grafický designér | 35 | 45 | 55 | 65 | 75 | 90 | `PAYDAY_REST` |
| `director` | Filmový režisér | 30 | 40 | 50 | 65 | 90 | 130 | `VOLATILE` |
| `journalist` | Novinář | 40 | 45 | 55 | 65 | 75 | 90 | `PAYDAY_K` |
| `producer` | Hudební producent | 35 | 45 | 55 | 65 | 85 | 110 | `PROMO_LOVE` |
| `actor` | Herec | 25 | 35 | 45 | 60 | 85 | 130 | `VOLATILE` |

**Přírodní vědy (`SCI`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `climate` | Klimatolog | 40 | 50 | 60 | 70 | 85 | 100 | `NONE` |
| `biotech` | Biotechnolog | 45 | 55 | 65 | 75 | 90 | 110 | `NONE` |
| `astronomer` | Astronom | 40 | 50 | 60 | 70 | 80 | 95 | `PROMO_K` |
| `chemist` | Chemik | 45 | 55 | 65 | 75 | 85 | 105 | `EXPENSE_HALF` |
| `archeologist` | Archeolog | 35 | 45 | 50 | 60 | 75 | 90 | `PAYDAY_REST` |
| `marine` | Mořský biolog | 35 | 45 | 55 | 65 | 75 | 90 | `PROMO_LOVE` |

**Pedagogika a psychologie (`EDU`)**

| Id | Profese | L1 | L2 | L3 | L4 | L5 | L6 | Bonus |
| :--- | :--- | --: | --: | --: | --: | --: | --: | :--- |
| `teacher` | Učitel | 40 | 45 | 55 | 60 | 70 | 85 | `PROMO_LOVE` |
| `professor` | Univerzitní pedagog | 40 | 50 | 60 | 70 | 85 | 105 | `PROMO_K` |
| `psychologist` | Psycholog | 40 | 50 | 60 | 70 | 80 | 95 | `PAYDAY_REST` |
| `speech` | Logoped | 35 | 45 | 50 | 60 | 70 | 85 | `PROMO_LOVE` |
| `kindergarten` | Učitel v mateřské škole | 35 | 40 | 45 | 55 | 65 | 75 | `PAYDAY_REST` |
| `librarian` | Knihovník | 35 | 40 | 50 | 55 | 65 | 80 | `PAYDAY_K` |

| Bonus profese           | Efekt                                                    |
| :---------------------- | :------------------------------------------------------- |
| `NONE`                  | bez bonusu, vyvažuje ho vyšší plat                       |
| `PAYDAY_REST` / `PAYDAY_K` | +1 O / +1 K při každé sudé výplatě (`paydays` je sudé)   |
| `PROMO_LOVE` / `PROMO_K`   | +2 L / +2 K při každém povýšení                          |
| `TOKEN_3`               | +1 žeton při každé výplatě, kde je `paydays` dělitelné 3 |
| `VOLATILE`              | při výplatě `spin()`: 9 a 10 znamená +80K                |
| `EXPENSE_HALF`          | poloviční výdaje na políčku `EXPENSE`                    |
| `HOUSE_10`              | nemovitosti o 10 % levněji                               |

**Dostupnost:** v komorním režimu je každá profese i dům jen jednou; obsazené se nenabízejí a při odchodu se vracejí. V párty režimu jsou profese neomezené a dům může vlastnit víc hráčů, jeden hráč ale stejný typ jen jednou. Nabídka má vždy 2 různé profese, zbývá-li méně, nabídne se zbytek. Stejnou firmu může mít i víc hráčů.

**Názvy pozic** má každý obor vlastní, například v medicíně Stážista, Mladší odborník, Atestovaný odborník, Zástupce vedoucího, Vedoucí oddělení a Ředitel kliniky. Všechny jsou v textech pod klíčem `rank`.

### Vlastní firma

Firma se chová jako profese: má obor, úrovně a tržby místo platu, dědí i bonus oboru a plán u ní roste stejně jako povýšení. Podnikatel nemá zaměstnání, místo platu bere tržby podle toho, jaký byl rok.

| Id | Firma | Obor | Založení | Riziko | L1 | L2 | L3 | L4 | L5 | L6 |
| :--- | :--- | :--- | --: | :--- | --: | --: | --: | --: | --: | --: |
| `eshop` | E-shop | `DIRECT` | 60K | `WILD` | 30 | 50 | 65 | 85 | 110 | 145 |
| `foodtruck` | Pojízdné občerstvení | `DIRECT` | 60K | `WILD` | 35 | 50 | 65 | 80 | 105 | 140 |
| `transport` | Dopravní firma | `DIRECT` | 80K | `NORMAL` | 40 | 55 | 70 | 85 | 105 | 135 |
| `craftshop` | Řemeslná dílna | `CRAFT` | 80K | `NORMAL` | 50 | 60 | 75 | 90 | 115 | 140 |
| `restaurant` | Restaurace | `GASTRO` | 90K | `WILD` | 45 | 60 | 75 | 95 | 130 | 170 |
| `guard` | Bezpečnostní agentura | `RESCUE` | 80K | `NORMAL` | 45 | 55 | 70 | 85 | 110 | 135 |
| `practice` | Soukromá ordinace | `MED` | 150K | `STEADY` | 65 | 80 | 100 | 120 | 145 | 170 |
| `startup` | Technologický startup | `TECH` | 80K | `WILD` | 35 | 55 | 80 | 115 | 160 | 220 |
| `builder` | Stavební firma | `ENG` | 120K | `NORMAL` | 55 | 70 | 85 | 105 | 130 | 160 |
| `consulting` | Poradenská firma | `ECON` | 100K | `STEADY` | 55 | 70 | 85 | 105 | 125 | 150 |
| `lawoffice` | Advokátní kancelář | `LAW` | 110K | `STEADY` | 60 | 75 | 95 | 115 | 135 | 160 |
| `atelier` | Kreativní studio | `ART` | 80K | `NORMAL` | 45 | 55 | 70 | 90 | 115 | 150 |
| `ecofarm` | Ekologická farma | `SCI` | 100K | `NORMAL` | 50 | 60 | 75 | 90 | 110 | 135 |
| `langschool` | Jazyková škola | `EDU` | 80K | `NORMAL` | 45 | 60 | 70 | 85 | 105 | 130 |

Při každé výplatě rozhodne `spin()`, jaký byl rok:

| Riziko   | Krize (0 % a o úroveň níž) | Slabý rok    | Běžný rok (100 %) | Skvělý rok                  | Průměr |
| :------- | :------------------------- | :----------- | :---------------- | :-------------------------- | -----: |
| `STEADY` | nikdy                      | 1, 2: 60 %   | 3 až 8            | 9, 10: 140 %                |  100 % |
| `NORMAL` | 1                          | 2, 3: 50 %   | 4 až 8            | 9, 10: 180 %                |   96 % |
| `WILD`   | 1                          | 2 až 4: 40 % | 5 až 7            | 8, 9: 180 %; 10: 300 %      |  108 % |

Na úrovni 1 už firma níž klesnout nemůže, jen ten rok nic nevydělá.

## 11. Koníčky, perky a trendy

### Koníčky (nejvýš jeden aktivní)

| Id           | Koníček              | Bonus | Kdy                |
| :----------- | :------------------- | :---- | :----------------- |
| `podcast`    | Tvorba podcastu      | +10K  | každá výplata      |
| `garden`     | Městské zahradničení | +1 O  | každá sudá výplata |
| `indie`      | Indie vývoj          | +1 K  | každá sudá výplata |
| `ceramics`   | Výroba keramiky      | +1 O  | každá sudá výplata |
| `tutoring`   | Doučování            | +1 K  | každá sudá výplata |
| `investblog` | Investiční blog      | +10K  | každá výplata      |

### Osobnostní rysy

Každé označené rozhodnutí přidá 1 bod stylu. Jakmile má některý styl 3 body, hráč trvale získá jeho perk. Každý hráč může mít za hru jen jeden perk.

| Styl        | Odkud přicházejí body                             | Perk        | Efekt                                                               |
| :---------- | :------------------------------------------------ | :---------- | :------------------------------------------------------------------ |
| `SAVER`     | volby na kartách                                  | Minimalista | výdaje na políčku `EXPENSE` -25 %                                   |
| `WORK`      | volby na kartách, žádost o povýšení               | Workoholik  | bonus při povýšení +50 %                                            |
| `ADVENTURE` | volby na kartách, změna profese, založení firmy během hry, pozdní studium, přijatý souboj   | Dobrodruh   | +1 O na každé křižovatce (průjezd i zastavení)                      |
| `SOCIAL`    | volby na kartách, dokončený vlastní projekt, dítě nebo mazlíček | Srdcař      | hráčova odměna z projektu `pct(odměna, 150)`, u každé složky zvlášť |

### Globální trendy

První trend začne v kole 6, 7 nebo 8 (náhodně). Trvá 3 kola. Další začne 3 až 5 kol po konci předchozího, tedy 6 až 8 kol po jeho začátku. Stejný trend nenastane dvakrát po sobě.

| Trend              | Id              | Efekt                                                        |
| :----------------- | :-------------- | :----------------------------------------------------------- |
| Realitní boom      | `HOUSING_BOOM`  | nákup i prodej nemovitostí za 125 %                          |
| Technologický skok | `TECH_LEAP`     | zisky K dvojnásobné; hráči s profesí `TECH` jednorázově +30K |
| Rok pohody         | `WELLNESS_YEAR` | volby „volný čas" za polovinu                                |
| Daňové prázdniny   | `TAX_HOLIDAY`   | políčka `EXPENSE` zdarma                                     |
| Inflační vlna      | `INFLATION`     | výplaty 120 %, náklady akčních karet 125 %                   |

**Chaos mód:** první trend v kole 3, trvá 3 kola, další začíná hned následující kolo po jeho konci.

## 12. Tajné životní sny

| Id           | Sen                        | Podmínka na konci hry                                                                          | Body |
| :----------- | :------------------------- | :--------------------------------------------------------------------------------------------- | ---: |
| `magnate`    | Realitní srdce             | vlastní aspoň 3 zrenovované nemovitosti                                                        |   18 |
| `threejobs`  | Tři životy v jednom        | měl během hry aspoň 3 různé profese nebo firmy                                                            |   18 |
| `bigfamily`  | Velká rodina, žádný titul  | má aspoň 3 děti a žádný vysokoškolský titul                                                    |   16 |
| `twodegrees` | Dvojí diplom               | dokončil 2 studia (počítá se i odborný kurz a doktorát)                                              |    8 |
| `debtfree`   | Bez dluhů a s úsměvem      | `everLoan` je nepravda a má nejvyšší Štěstí (v párty režimu nejhůř druhé nejvyšší); shoda se uznává |   18 |
| `top`        | Na vrcholu oboru           | na konci je na úrovni 6                                                                        |   16 |
| `flexlife`   | Život ve vlastním tempu    | dostal aspoň 16 výplat ve flexibilním tempu                                                    |    8 |
| `zoo`        | Zvěřinec                   | má aspoň 3 mazlíčky                                                                            |   14 |
| `networker`  | Společně to dáme           | dokončil aspoň 2 společné projekty                                                             |   10 |
| `million`    | Finanční polštář           | na konci má hotovost aspoň 1000K a žádnou půjčku (před prodejem domů)                           |   10 |
| `polymath`   | Věčný student              | má aspoň 40 K                                                                                  |   12 |
| `fullhouse`  | Plné auto                  | má partnera, aspoň 2 děti a aspoň 1 mazlíčka                                                   |   14 |
| `early`      | První na pláži             | dojel do důchodu první (v párty režimu mezi prvními 2 pořadími)                                |   14 |
| `collector`  | Tři adresy                 | vlastní nemovitosti ve 3 různých čtvrtích                                                      |   14 |

Sen se vyhodnocuje až v závěru. Hráč průběžně vidí postup vlastního snu, soupeři ne.

## 13. Důchod a konec hry

### Příjezd

Hráč zvolí styl:

- **Aktivní cestování** (výchozí): +60K a navíc podle pořadí příjezdu 60K, 40K, 20K, od čtvrtého 0.
- **Venkovské sídlo:** +3 O a +1 L za každého cestujícího (partner, dítě, mazlíček).

V párty režimu sdílejí hráči, kteří dojeli ve stejném kole, lepší pořadí.

### Důchodové kolo a mentor

V každém dalším kole hráč v důchodu:

1. Vybere aktivního hráče, kterému dělá mentora. Ten dostane z banky 5K. Výchozí: poslední na trati.
2. Zatočí: 1 až 4 +20K; 5 až 7 +1 O; 8 a 9 +1 K; 10 +20K a +1 O.
3. Má-li svěřenec do dalšího tahu mentora aspoň jeden **úspěch**, mentor získá +1 L (nejvýš 1 za kolo). Úspěch je povýšení, promoce, koupě domu, nový člen rodiny, dokončený projekt nebo vyhraný souboj.

### Konec v komorním režimu

Hra končí na konci kola, ve kterém do důchodu dojede poslední hráč.

### Závěrečná rovinka (párty režim)

Je-li na konci kola v důchodu aspoň `ceil(n / 2)` hráčů, zbývají 3 kola. Aktivní hráči v nich mají dvojnásobný pohyb. Po třetím kole odejdou zbylí hráči do důchodu z místa, kde stojí: zvolí si styl, ale nedostanou odměnu za pořadí a pro sen o příjezdu se nepočítají.

## 14. Karty

### Akce typu Volba

Balíček tvoří všechny karty Voleb, Projektů a 5 karet Koníček. Sloupec Volný čas označuje volby, na které působí Rok pohody.

| Id            | Situace                    | Volba A                   | Efekt A (styl)                     | Volba B                           | Efekt B (styl)                  | Volný čas |
| :------------ | :------------------------- | :------------------------ | :--------------------------------- | :-------------------------------- | :------------------------------ | :-------- |
| `overtime`    | Projekt před termínem      | Vzít přesčasy             | +45K (`WORK`)                      | Jít domů včas                     | +2 O (`ADVENTURE`)              | ne        |
| `language`    | Jazykový kurz              | Zapsat se                 | -20K, +3 K (`WORK`)                | Učit se zdarma z aplikace         | +2 K (`SAVER`)                  | ne        |
| `festival`    | Letní festival             | Koupit lístek             | -20K, +3 O (`ADVENTURE`)           | Prodávat tam občerstvení          | +35K (`WORK`)                   | A         |
| `friendmove`  | Kamarád se stěhuje         | Pomoct s krabicemi        | +2 L (`SOCIAL`)                    | Půjčit mu dodávku za úplatu       | +35K (`SAVER`)                  | ne        |
| `conference`  | Oborová konference         | Letět osobně              | -25K, +1 L, +3 K (`WORK`)          | Pustit si záznam                  | +2 K (`SAVER`)                  | ne        |
| `marathon`    | Půlmaraton                 | Trénovat a běžet          | +2 O (`ADVENTURE`)                 | Dělat dobrovolníka na trati       | +1 L, +1 K (`SOCIAL`)           | ne        |
| `oldcar`      | Auto zlobí                 | Opravit ho podle videí    | -5K, +2 K (`SAVER`)                | Dát ho do servisu a jet na výlet  | -25K, +3 O (`ADVENTURE`)        | B         |
| `inheritance` | Krabice z půdy             | Prodat sběratelům         | +40K (`SAVER`)                     | Věnovat muzeu                     | +1 L, +1 K (`SOCIAL`)           | ne        |
| `backpack`    | Měsíc s batohem            | Vyrazit                   | -35K, +4 O (`ADVENTURE`)           | Poslat fotky z balkonu a šetřit   | +35K (`SAVER`)                  | A         |
| `mentoring`   | Stážista v týmu            | Věnovat se mu             | +1 L, +1 K (`SOCIAL`)              | Předat mu rutinu a vydělat        | +40K (`WORK`)                   | ne        |
| `library`     | Zavírá místní knihovna     | Zorganizovat sbírku       | -15K, +2 L, +1 K (`SOCIAL`)        | Odkoupit odborné knihy            | -15K, +3 K (`WORK`)             | ne        |
| `investtip`   | Tip na investici           | Nejdřív si nastudovat trh | -5K, +3 K (`WORK`)                 | Uložit peníze na spoření          | +35K (`SAVER`)                  | ne        |
| `neighbour`   | Hádka se sousedy           | Pozvat je na gril         | -15K, +3 L (`SOCIAL`)              | Zavřít okna a číst si             | +2 K (`SAVER`)                  | A         |
| `hackathon`   | Víkendový hackathon        | Programovat 48 hodin      | +3 K (`WORK`)                      | Jít místo toho na hory            | -15K, +3 O (`ADVENTURE`)        | B         |
| `charity`     | Dobročinný běh             | Darovat startovné         | -15K, +2 L, +1 K (`SOCIAL`)        | Zajistit sponzory                 | +35K (`WORK`)                   | ne        |
| `freelance`   | Zakázka bokem              | Přijmout                  | +45K (`WORK`)                      | Doporučit kolegu                  | +10K, +1 L, +1 žeton (`SOCIAL`) | ne        |
| `cooking`     | Kurz vaření                | Vařit s přáteli           | -10K, +2 L, +1 K (`SOCIAL`)        | Vařit do krabiček                 | +35K (`SAVER`)                  | A         |
| `concert`     | Koncert na poslední chvíli | Jet přes půl země         | -20K, +3 O (`ADVENTURE`)           | Prodat lístek dál                 | +35K (`SAVER`)                  | A         |
| `burnout`     | Únava z práce              | Vzít si týden volna       | -10K, +2 O, +1 žeton (`ADVENTURE`) | Zatnout zuby                      | +45K (`WORK`)                   | A         |
| `museum`      | Noc muzeí                  | Projít všechny expozice   | +1 O, +1 K (`ADVENTURE`)           | Dělat průvodce                    | +15K, +1 K (`WORK`)             | ne        |
| `flea`        | Bleší trh                  | Vyklidit sklep            | +35K (`SAVER`)                     | Uspořádat ho pro celou ulici      | +2 L (`SOCIAL`)                 | ne        |
| `thesis`      | Odborný článek             | Publikovat                | +3 K (`WORK`)                      | Napsat ho srozumitelně pro noviny | +25K, +1 K (`SOCIAL`)           | ne        |
| `camper`      | Půjčená obytná dodávka     | Objet pobřeží             | -25K, +2 O, +1 K, +1 žeton (`ADVENTURE`) | Pronajmout ji dál                 | +35K (`SAVER`)                  | A         |
| `volunteer`   | Útulek hledá pomoc         | Venčit psy každý víkend   | +2 L (`SOCIAL`)                    | Navrhnout jim web                 | +1 L, +1 K (`WORK`)             | ne        |

### Projekty

| Id           | Projekt           | Vklad každého | Odměna každého |
| :----------- | :---------------- | ------------: | :------------- |
| `cafe`       | Otevření kavárny  |           20K | +60K, +1 L     |
| `band`       | Společná kapela   |           20K | +2 L, +2 O     |
| `roadtrip`   | Roadtrip          |           20K | +1 L, +2 O, +1 K |
| `commgarden` | Komunitní zahrada |           20K | +1 L, +1 O, +2 K |
| `workshop`   | Sdílená dílna     |           20K | +20K, +3 K     |

### Výdaje

Karty se losují s vracením.

| Id           | Karta                   | Pevná částka | % platu | Za dítě |
| :----------- | :---------------------- | -----------: | ------: | ------: |
| `incometax`  | Daň z příjmu            |           0K |    50 % |      0K |
| `carservice` | Servis auta             |          25K |     0 % |      0K |
| `insurance`  | Pojištění rodiny        |          15K |     0 % |      5K |
| `energy`     | Vyúčtování energií      |          30K |     0 % |      0K |
| `dentist`    | Zubař                   |          20K |     0 % |      5K |
| `backtax`    | Doplatek na dani        |          10K |    30 % |      0K |
| `phone`      | Nový telefon a notebook |          35K |     0 % |      0K |
| `fine`       | Pokuta za parkování     |          15K |     0 % |      0K |

### Nemovitosti

| Id           | Nemovitost                     | Čtvrť          | Cena |   O |   K | Renovace | Panely přidají |
| :----------- | :----------------------------- | :------------- | ---: | --: | --: | -------: | -------------: |
| `studio`     | Startovací garsonka            | centrum        |  80K |   1 |   0 |      16K |            32K |
| `container`  | Kontejnerový minidům           | venkov         |  90K |   1 |   1 |      18K |            36K |
| `coop`       | Družstevní byt 2+kk            | centrum        | 110K |   1 |   1 |      22K |            44K |
| `campusflat` | Byt u kampusu                  | kampus         | 120K |   0 |   2 |      24K |            48K |
| `cottage`    | Chalupa po babičce             | venkov         | 130K |   3 |   0 |      26K |            52K |
| `loft`       | Městský loft                   | centrum        | 160K |   2 |   1 |      32K |            64K |
| `rowhouse`   | Řadový dům                     | předměstí      | 180K |   3 |   0 |      36K |            72K |
| `smart`      | Chytrý byt v tech parku        | techpark       | 200K |   1 |   3 |      40K |            80K |
| `family`     | Rodinný dům na předměstí       | předměstí      | 220K |   4 |   0 |      44K |            88K |
| `farm`       | Ekofarma                       | venkov         | 240K |   3 |   2 |      48K |            96K |
| `penthouse`  | Střešní byt ve finanční čtvrti | finanční čtvrť | 300K |   4 |   1 |      60K |           120K |
| `villa`      | Moderní vila u vody            | pobřeží        | 360K |   6 |   0 |      72K |           144K |

### Škádlivé akce (domácí pravidlo, výchozí vypnuto)

Přidají do balíčku tyto karty. Škoda je vždy nejvýš 10K nebo 1 žeton a nikdy nebere L, O ani K.

| Id               | Karta                 | Efekt                                                     |
| :--------------- | :-------------------- | :-------------------------------------------------------- |
| `tease_coffee`   | Rozlité kafe          | vybraný soupeř zaplatí 10K za čistírnu, ty máš +1 O       |
| `tease_shortcut` | Špatně poslaná poloha | vybraný soupeř ztratí 1 žeton (má-li ho), ty máš +1 O     |
| `tease_bill`     | Kdo platí večeři      | ty i vybraný soupeř točíte, nižší číslo platí druhému 10K |

## 15. Závěrečné vyúčtování

Trendy se v závěru ignorují. Postup:

1. **Majetek:** všechny domy se prodají bance za tržní cenu (obor `ECON` 110 %). `čisté jmění = hotovost + domy - splátky půjček`.
2. **Sny:** vyhodnotí se podmínky z kapitoly 12.
3. **Body pilířů:** `W = floor(čisté jmění / 25)` (i záporné), `H = L + O`, `K = Znalosti`. 1 bod Lásky, Odpočinku nebo Znalostí má tedy hodnotu 25K.
4. **Společné cíle:** body získané během hry podle kapitoly 18.
5. **Ceny** v penězích pro nejlepší ve čtyřech oblastech: Bohatství (čisté jmění), Láska, Odpočinek a Vzdělání (Znalosti).
   - Bohatství a Vzdělání: 150K, tedy 6 bodů. Láska a Odpočinek: 100K, tedy 4 body, protože obě patří k jednomu pilíři.
   - 2 až 4 hráči: celou cenu dostane nejlepší. 5 až 8 hráčů: 150K, 100K a 50K prvním třem, u Lásky a Odpočinku 100K, 50K a 25K. Hodnoty se řadí bez mezer (po dvou prvních následuje druhý).
   - Při shodě dostanou cenu všichni se stejnou hodnotou. Ceny se do čistého jmění nepočítají, body za ně mají vlastní sloupec.
   - Kdo právě vede, je vidět po celou hru.
6. `skóre = W + H + K + ceny / 25 + společné cíle + odměna za splněný sen`.

**Rozhodnutí shody:** vyšší součet cen, pak splněný sen, pak vyšší H. Trvá-li shoda, vítězství se sdílí.

**Týmový mód** (4, 6 nebo 8 hráčů): dvojice sedí na místech `i` a `i + n/2`. Hraje se beze změny, ceny se udělují jednotlivcům a vyhrává dvojice s vyšším součtem skóre.

**Příklad.** Hotovost 640K, dům koupený za 160K před 10 koly se solárními panely, 1 půjčka, L 26, O 18, K 30. Dům: `pct(160, 120) + pct(160, 40) = 192 + 64 = 256`. Čisté jmění `640 + 256 - 60 = 836`, tedy W = 33. H = 26 + 18 = 44. K = 30. Základ je 107 bodů, k němu se přičtou ceny a sen.

## 16. Vyvážení

Čísla hlídá `pnpm balance`: asi 26 000 partií vyrovnaných botů, asi minuta, stejné semínko dá stejný výsledek. Poslední měření s obory, pohovory a firmami (23. 12. 2026):

| Ukazatel                            | 2 hráči | 4 hráči | 8 hráčů |
| :---------------------------------- | ------: | ------: | ------: |
| Průměrný počet kol                  |    28,0 |    29,0 |    28,5 |
| Průměr bodů Bohatství               |    62,5 |    62,3 |    62,9 |
| Průměr bodů Štěstí                  |    42,1 |    46,1 |    46,4 |
| Průměr bodů Znalostí                |    40,6 |    40,3 |    39,9 |
| Průměrné skóre                      |   168,7 |   166,0 |   165,4 |
| Náskok prvního před druhým          |    25,7 |    16,9 |    12,7 |
| První dva dělí nejvýš 10 bodů (%)   |      25 |      42 |      55 |
| Vítěz nevedl po 12. kole (%)        |      37 |      59 |      69 |
| Hráči, kteří si někdy půjčili (%)   |      58 |      58 |      58 |
| Pozice, na které hráč skončí        |     4,7 |     4,7 |     4,7 |
| Dostali se na 5. pozici (%)         |      70 |      70 |      68 |
| Dostali se na vrchol, 6. pozici (%) |      22 |      23 |      21 |
| Měli vlastní firmu (%)              |      44 |      44 |      44 |
| Výhry strategie „jen peníze" (%)    |      34 |      14 |       4 |
| Výhry strategie „jen štěstí" (%)    |      55 |      32 |      15 |
| Výhry strategie „jen znalosti" (%)  |      34 |      13 |       5 |
| Férový podíl výher (%)              |      50 |      25 |    12,5 |

Dopady jednotlivých voleb v duelu, kde je 50 % ideál:

| Volba              | Podíl výher                                        |
| :----------------- | :------------------------------------------------- |
| Start              | práce 45 %, kurz 51 %, univerzita 54 %, vlastní firma 51 % |
| Obor kurzu         | CRAFT 40 %, GASTRO 55 %, RESCUE 55 % |
| Obor na univerzitě | MED 48 %, TECH 47 %, ENG 55 %, ECON 44 %, LAW 56 %, ART 51 %, SCI 49 %, EDU 49 % |
| Svatba             | ano 52 %, ne 48 %                                  |
| Okruh              | předměstí 48 %, město 52 %                         |
| Vzdělávání         | studium 55 %, práce 47 %, firma 48 %               |
| Druhá cesta        | jezero 47 %, větrná farma 53 %                     |
| Oslava             | rodinná 50 %, kurzy 52 %, ušetřit 48 %             |

**Přijatelná pásma**, mimo která `pnpm balance` skončí chybou: v duelu každá startovní cesta 43 až 57 % výher, každý obor a volba na zastávce Vzdělávání 40 až 60 %, žádná strategie zaměřená na jeden pilíř nad 57 %, průměry pilířů se neliší víc než dvojnásobně, délka 22 až 33 kol, na vrchol kariéry se dostane 15 až 40 % hráčů. Napínavost: v duelu vítěz nevedl po 12. kole v 30 až 50 % partií, ve 4 hráčích v 50 až 75 %.

**Odhad délky** (nezměřený, předpokládá průměrný tah 25 s, v párty režimu 45 s na kolo): 2 hráči asi 24 minut, 3 hráči asi 36 minut, 4 hráči asi 49 minut, 5 až 8 hráčů asi 22 minut.

**Na co si dát pozor:** splnění snů se silně liší (dva tituly a flexibilní život skoro vždy, velká rodina kolem 5 %), protože boti některé sny neumějí sledovat. Boti nejsou lidé, takže čísla ověří až skutečné hraní.

## 17. Rozhodnutí nad rámec původního zadání

| Téma                                    | Rozhodnutí                               | Důvod                                    |
| :-------------------------------------- | :--------------------------------------- | :--------------------------------------- |
| Souběžná nabídka domu                   | nerozhoduje rychlost, ale nejnižší jmění | latence sítě by jinak vybírala vítěze    |
| Vlastní číslo a nákupy před hodem       | číslo vydělá v průměru 5K za kolo, ať je jakékoli; k tomu žeton za 30K a vylepšení domu | přání uživatele 23. 12. 2026 (víc možností); hráč sleduje i hody soupeřů a síla hodu dostává další důvod |
| Síla hodu mění jen rozptyl              | průměr 7 zůstává, hráč volí jistotu, nebo risk | přání uživatele 23. 12. 2026; rychlejší pohyb by jinak byl vždy výhodnější nebo nevýhodný |
| Pohyb dvěma kostkami místo kola         | hod je zajímavější, kolo zůstává na zvláštní chvíle | přání uživatele 22. 12. 2026; kvůli rychlejšímu pohybu má plán o 16 políček víc |
| 1 bod Bohatství stojí 25K               | původně 20K                              | s delší cestou je výplat víc a peníze by převážily |
| `JOB` začíná na úrovni 1                | náskok jen v penězích a tempu            | s delším plánem by přímá práce vyhrávala nejčastěji |
| Růst cen domů                           | 2 % za kolo, nejvýš 25 %                 | bez růstu by se brzký nákup nevyplatil   |
| Kurz začíná na úrovni 2                 | náskok oproti univerzitě                 | bez toho vyhrávala univerzita 76 % duelů |
| Děti stojí 5K při výplatě               | trvalý kompromis peníze a Štěstí         | jinak by rodina neměla nevýhodu          |
| Souboj v aréně                          | výzva soupeři na hod kostkami o peníze   | hráči se mají víc potkávat; vyzvaný reaguje silou hodu, takže nejde jen o náhodu |
| Štěstí tvoří Láska a Odpočinek, ceny na konci jsou v penězích | Bohatství a Vzdělání 150K, Láska a Odpočinek 100K | přání uživatele 23. 12. 2026; se čtyřmi stejnými cenami vyhrávala strategie „jen štěstí“ 60 % duelů, protože brala dvě |
| Láska za rodinu se připíše hned         | dřív +1 za každého až v závěru           | čísla ve hře a ve výsledcích se nesmějí lišit |
| Povýšení je pohovor se šancí, ne jistota | rozhoduje praxe, znalosti a diplom | přání uživatele 23. 12. 2026: od začátečníka po vysokou pozici, ale ne každému se to podaří; dřív se na úroveň 6 dostalo 99 % hráčů |
| Platy podle evropských údajů            | pořadí oborů a růst zachované, rozdíly zmenšené | přání uživatele 23. 12. 2026; skutečný poměr 4 : 1 by z medicíny udělal jedinou rozumnou volbu |
| Podnikání místo zaměstnání              | firma je profese s vlastním rizikem      | přání uživatele 23. 12. 2026: někdy lepší než zaměstnání, někdy ne; dřívější firma dávala +15K bez rizika |
| Doktorát                                | druhé studium ve stejném oboru           | kdo je se svou profesí spokojený, má také důvod studovat |
| Porodnice a útulek místo políčka Rodina | dvě políčka s vlastními stavbami na mapě | přání uživatele 23. 12. 2026: má být vidět, kde se rodí děti a berou mazlíčci |
| Kdo rodinu nerozšíří, může pomoct       | 15K nebo žeton místo ničeho              | obě volby mají být rozumné; dítě ani mazlíčka hráč nedostane proti své vůli |
| Křižovatka zahrnuje i spojení cest      | víc příležitostí pro Dobrodruha          | samotných zastávek je málo               |
| Jediná, delší partie na větší mapě      | bez Turba a bez volby délky              | rozhodnutí uživatele 23. 12. 2026        |
| Školné 130K až 420K podle oboru, pozdní studium 180K; třetí výplata v `JOB` | dorovnání podle simulace | bez něj vyhrávala univerzita 71 % duelů a podnikání od začátku 31 % |
| Ostrov za mostem, trasa 167 až 174 políček | dřív 135 až 142 | přání uživatele 23. 12. 2026: hod dvěma kostkami přeskočil příliš velký kus mapy |
| Ostrov má jen čtyři výplaty, Jezerní kraj jednu | výplaty jsou řidší než jinde | každá další výplata zvedala Bohatství o 3 body a ostatní pilíře zaostávaly |
| Svatba 40K, ušetřená oslava 70K | dřív 20K a 50K | obě volby mají mít v duelu 43 až 57 % výher |
| Práce místo studia +80K                 | původně +40K                             | v delší hře se titul vyplácí déle        |
| „Nejvyšší Štěstí" u snu Bez dluhů       | v párty režimu stačí 2. místo            | s 8 hráči by byl sen téměř nesplnitelný  |

## 18. Společné cíle

Na začátku se veřejně vylosuje jeden cíl z každého pilíře. Kontrolují se na konci každého kola. Kdo cíl splní jako první, dostane 6 bodů do závěrečného skóre, každý další 3 body. Splní-li ho poprvé víc hráčů ve stejném kole, mají všichni 6. Získané body už nikdo neztratí, ani když podmínka přestane platit.

| Id         | Cíl                   | Pilíř     | Podmínka                                 |
| :--------- | :-------------------- | :-------- | :--------------------------------------- |
| `homes`    | Dva domovy            | Bohatství | vlastní 2 nemovitosti                    |
| `toplevel` | Vysoká pozice         | Bohatství | je na úrovni 5                           |
| `savings`  | Plná kasička          | Bohatství | má hotovost 500K a žádnou půjčku         |
| `fullcar`  | Veselé auto           | Štěstí    | veze 3 spolucestující (i partnera)       |
| `joy`      | Dobrá nálada          | Štěstí    | má 38 Štěstí (Láska a Odpočinek dohromady) |
| `balance`  | Život není jen práce  | Štěstí    | má partnera a koníček                    |
| `wisdom`   | Chytrá hlava          | Znalosti  | má 32 Znalostí                           |
| `degrees`  | Dva diplomy             | Znalosti  | dokončil 2 studia (i kurz a doktorát)    |
| `careers`  | Změna je život        | Znalosti  | měl během hry 2 různé profese nebo firmy |

V simulaci cíl splní 22 % (`degrees`) až 84 % (`wisdom`) hráčů, kteří o něj hrají.
