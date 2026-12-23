# REVIEW.md: revize verze 1.0 a plán na profesionální úroveň

Stav k 22. 12. 2026. Podklady: souvislý film skutečné partie po sekundách, scény z `pnpm shots`, mobil z `pnpm rooms` a zkouška vydání na čistém klonu. Úkoly jsou v `TASKS.md`, fáze 6.

## Co už úroveň má

- Karty rozhodnutí, ikony, barvy a písmo jsou jednotné a čitelné z gauče i na mobilu.
- Kostky, večerní světlo, domy hráčů a závěr hry působí jako hotový produkt.
- Hra běží na integrované grafice do 12 ms na snímek (číslo se později ukázalo jako chybně změřené, viz `PROGRESS.md` P4), vyváženost je v pásmech.

## Nálezy

Priorita 1 je vidět v každém tahu, 2 v každé partii, 3 občas.

| # | P | Nález | Snímek | Řeší |
| :- | :- | :--- | :--- | :--- |
| 1 | 1 | Mezi tahy stojí kamera u prázdného místa a auto na tahu není vidět. | [kamera](docs/review/kamera-bez-auta.jpg) | T6.6 |
| 2 | 1 | Kamera hledí shora. Není vidět obzor ani obloha a krajina ztrácí hloubku. | [venkov](docs/review/venkov.jpg) | T6.6, T6.2 |
| 3 | 1 | Okolí silnice je prázdné: jednolitá tráva nebo dlažba, domy stojí samy bez chodníků a plotů. | [centrum](docs/review/centrum.jpg) | T6.7 |
| 4 | 1 | Parkovací kapsy u každého políčka tvoří řadu stejných křížů a ruší dojem silnice. | [přehled](docs/review/prehled.jpg) | T6.7 |
| 5 | 1 | Skla, laky a voda nic neodrážejí, stíny jsou jednolité a po krajině se nehýbe žádné světlo. | [centrum](docs/review/centrum.jpg) | T6.2 |
| 6 | 2 | Příprava hry ukazuje přes deset sekund tentýž nehybný přehled a není jasné, čí volba právě proběhla. | [příprava](docs/review/priprava.jpg) | T6.6 |
| 7 | 2 | Listí a koruny stromů občas zakryjí spodek obrazu. | [listí](docs/review/listi-v-zaberu.jpg) | T6.6 |
| 8 | 2 | Město se za celou hru skoro nezmění. Výjimkou jsou domy hráčů. | [přehled](docs/review/prehled.jpg) | T6.3 |
| 9 | 2 | Budovy zblízka jsou kvádry s mřížkou oken a brzy se opakují. Kromě kupé jsou i auta jednoduchá. | [centrum](docs/review/centrum.jpg) | T6.4 |
| 10 | 2 | Mobil hráče, který nehraje, ukazuje jen „Čeká se na výběr“ a prázdnou plochu. | | T6.8 |
| 11 | 2 | Partie nabízí jedinou délku a životní etapy se od sebe liší hlavně krajinou. | | T6.1, T6.5 |
| 12 | 3 | Načtení mapy v kvalitě `high` trvá 3,5 s, limit jsou 3 s. | | T6.2 |

## Pořadí a proč

1. **Kamera a tempo (T6.6).** Nejlevnější změna s největším dopadem: tatáž krajina vypadá z nižšího úhlu jako jiná hra. Určí také, co bude v dalších úkolech vůbec vidět.
2. **Světlo a materiály (T6.2)**, potom **okolí silnice (T6.7)**. Detaily má smysl ladit až v konečném světle.
3. **Modely (T6.4) a živé město (T6.3).** Spotřebují rezervu výkonu, proto až po měření předchozích kroků.
4. **Čekání na mobilu (T6.8).**
5. **Návrh delší hry (T6.1) a jeho provedení (T6.5).** Mění pravidla, proto návrh před provedením schvaluje uživatel. Krátká hra zůstane.

## Měřítko úspěchu

- Stejný film partie po sekundách: na žádném snímku nechybí hráč na tahu.
- Stejné scény před a po vedle sebe; rozdíl musí být zřejmý na první pohled.
- `pnpm perf` v kvalitě `medium` drží 150 volání, 300 tisíc trojúhelníků a na integrované grafice nejvýš 14 ms.
- Ovládání zůstává: v tahu jeden hod a jedna volba.

## Druhá revize (23. 12. 2026)

Po velké verzi je hra čistá a čitelná, ale plochá. Uživatel chce velmi bohatou grafiku, proto fáze 8.

| # | P | Nález | Řeší |
| :- | :- | :--- | :--- |
| 13 | 1 | Světlo je rovnoměrné: osvětlené a stinné stěny mají skoro stejný odstín, předměty nesedí na zemi. | T8.1 |
| 14 | 1 | Domy v centru jsou béžové kvádry se stejnou mřížkou oken a bez povrchu. | T8.4 |
| 15 | 1 | Stromy jsou hladké koule na tyči a z dálky tečky v pravidelné síti. | T8.3 |
| 16 | 1 | Chodníky a louky u silnice jsou velké jednolité plochy. | T8.3, T8.5 |
| 17 | 2 | Moře je z výšky jedna modrá plocha bez vln a odlesku. | T8.2 |
| 18 | 2 | Auto na tahu je v záběru malé a jeho lak nic neodráží. | T8.6 |
| 19 | 2 | Zastávka na políčku se kromě karty ničím neprojeví ve světě. | T8.7 |
| 20 | 2 | Cedule rozhodnutí mají ikonu, ale žádný obraz toho, o čem hráč rozhoduje. | T8.8 |

**Rozpočet.** Přehled mapy je u hranice trojúhelníků (281 z 300 tisíc). Bohatost proto přijde hlavně z povrchů počítaných v shaderu, ze zapečeného zastínění ve vrcholech a z kreslení jen toho, co je v záběru, ne z další geometrie v přehledu.

## Třetí revize (23. 12. 2026)

Podklad: film partie čtyř hráčů v normální rychlosti po sekundách, celé partie přes server i na jednom zařízení, stavy místnosti v ukrajinštině. Auto na tahu je vidět prakticky na každém snímku, chybí jen krátce při přeletu kamery k dalšímu hráči.

| # | P | Nález | Řeší |
| :- | :- | :--- | :--- |
| 21 | 1 | Loterie ukázala stejnou ceduli „Sázka v loterii“ každému hráči zvlášť a kamera mezi nimi přelétala, dohromady kolem deseti sekund. | T9.1, hotovo |
| 22 | 2 | Centrum města má na integrované grafice 14,5 ms místo 14. Úpravy shaderů ani kratší dosah detailů už nepomohly, další krok by ubral z obrazu. | KB8, rozhodne uživatel |
| 23 | 3 | První mapa v kvalitě `high` trvá 3,8 až 5,7 s. | P2 |

Zvuk, plynulost na skutečném telefonu, čitelnost z gauče a zábavnost s lidmi se ze snímků poznat nedají. Další plán má vzniknout až z prvního skutečného hraní.

## Čtvrtá revize (23. 12. 2026)

Podklad: pravidla změřená na enginu (duely po 1200 partiích, ve kterých se od stejného základu liší jediná volba, ±1,5 %; totéž ve čtyřech hráčích), film partie po dvou sekundách v normální rychlosti, scény z `pnpm shots`, telefon a televize z `pnpm online` a `pnpm perf medium`.

V pořádku: 24 až 25 z 28 kol nabídne volbu na políčku, náhodné klikání proti botovi vyhraje 11 % duelů, žádný sen není nesplnitelný (kdo o něj cíleně hraje, splní ho v 33 až 100 % partií), výkon a načtení v `medium`.

| # | P | Nález | Měření |
| :- | :- | :--- | :--- |
| 24 | 1 | Tempo práce není volba: „Víc života“ je skoro vždy lepší než výchozí „Naplno“ a „Víc možností“ je past. | výhry 56 % a 28 %; ve čtyřech 32 % a 10 % proti 22 % základu |
| 25 | 1 | Peníze nemají od poloviny hry na co jít. Dům jde koupit jen na políčku, kam se hráč dostane dvakrát až třikrát za hru. | hotovost 350K po 10. kole, 930K po 25., na konci přes milion |
| 26 | 1 | Koupit dům se vyplatí vždy, i celý na dluh. Půjčka stojí 10K, ať trvá jedno kolo, nebo celou hru. | bez domu 26 % výher; šest půjček 47,5 %, bez půjčky 47,5 % |
| 27 | 1 | Karta se čtyřmi volbami se nevejde: na startu je „Vlastní firma“ uříznutá i v 1920×1080, na telefonu a menším okně také „Hodit znovu“ a „Koupit žeton“. | film, `p-START_PATH`, `p-ADJUST`, `p-PREP` |
| 28 | 1 | Po „Vyrazit“ se 14 sekund přehrávají volby botů, než smí vybrat první člověk. | film, 2 lidé a 2 boti |
| 29 | 2 | Boti kupují žetony, které se jim nevrátí, a neznají klidnější tempo. Prohrávají proto i s jednoduchou strategií a zkreslují `pnpm balance`. | běžný bot 41 %, těžký 48 % proti stejnému hráči bez těchto chyb |
| 30 | 2 | Odmítnutí dítěte, mazlíčka nebo sázky v loterii je skoro vždy horší. Na kartách prohrává volba peněz. | 44 %, 41 %, 41 % a 42 % výher |
| 31 | 2 | Velká výplata přijde beze slova: „šance 1 z 5 na +80K“ a honorář u umění jen změní číslo. | film, 31. až 33. sekunda |
| 32 | 2 | Tabulky hráčů: při osmi hráčích číslo přeteče ven, názvy profesí se krátí, i když je vedle volno, a při trendu se rozložení přeskládá. | `p-LEARNING`, `tv-207` |
| 33 | 2 | Okvětní lístky a listí prolétají těsně před kamerou jako velké plochy; motýli jsou velcí jako hlava postavy a na silnici vypadají jako papírky. | film, `follow-center` |
| 34 | 2 | Hory na přehledu mapy jsou rozmazané bílé šmouhy. | `overview-8` |
| 35 | 3 | Porodnice, útulek a statky mají jednodušší povrch a okna než ostatní domy. | `clinic`, `shelter` |
| 36 | 3 | Auto hráče zabírá asi 6 % šířky obrazu, řada stejných parkovacích míst kolem políček (nález 4) zůstává. | `follow-*` |
| 37 | 3 | Motiv života se na postavách neprojeví: hra nikde neukazuje věk a děti nerostou. | |
| 38 | 3 | `RULES.md` kap. 9 uvádí pozdní studium za 140K, platí 180K (kap. 8.8 i kód). | |

Pořadí: 27, 28, 31 až 34 a 38 jsou opravy bez zásahu do pravidel. Potom 24 až 26 a 30, které mění hru, a s nimi 29, protože vyvážení se bez lepších botů nedá spolehlivě změřit. Nakonec 35 až 37.
