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
