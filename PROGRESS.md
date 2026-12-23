# PROGRESS.md: provozní log

Slouží k návratu do práce po `/clear`. Drž ho krátký: část **Teď** se přepisuje, log se doplňuje nahoru. Po dokončení fáze se její záznamy zkrátí na jeden odstavec.

## Teď

- **Fáze:** 15 (devět jazyků, nová hudba a zvuky) je hotová a sloučená do `main`
- **Další úkol:** žádný otevřený; o nálezech auditu (`REVIEW.md`, čtvrtá revize) a dvou nálezech v části Nápady rozhodne uživatel
- **Stav `pnpm check`:** prochází, 613 testů (jeden přeskočený platí jen pro latinku, ukrajinštinu hlídá vlastní); `pnpm balance` 32 z 32 ukazatelů v pásmu (naposledy ve fázi 12, pravidla se od té doby nezměnila)
- **Co potřebuje vědět další session:**
  1. Celé partie dohrají skripty `pnpm play`, `pnpm online map 2 1 80` a `pnpm online tv 2 6 80`; stavy místnosti fotí `pnpm rooms cs`.
  2. Návod pro hráče je v `README.md`.
  3. Hudbu a zvuky posoudí uživatel poslechem; `pnpm sounds` je vykreslí do WAV. Překlady ještě nečetl rodilý mluvčí.
  4. Na skutečném telefonu a s lidmi hru ověří uživatel (T3.12, KB2 až KB4).

## Přání uživatele

- 2026-12-22: Hra musí být velmi hezká, s hezkou 3D grafikou, vyrovnaná, optimalizovaná, zajímavá a atraktivní. Promítnuto do `CLAUDE.md`, `DESIGN.md`, `ARCHITECTURE.md` kap. 9 a úkolů T2.16 až T2.18.
- 2026-12-22: Repozitář veřejný, hra česky a anglicky, běh jen v místní síti, složka `paths-of-our-lives`.
- 2026-12-22: Dokončit všechny fáze bez zastavování; hra má vypadat jako od profesionálního týmu programátorů a grafiků.
- 2026-12-22: Karty rozhodnutí modernější a hezčí; místo kola dvě 3D kostky, kolo jen pro zvláštní akce. Hotovo.
- 2026-12-22: Hlídat limit využití, kolem 95 až 99 % se zastavit a po obnovení pokračovat až do dokončení.
- 2026-12-22: Po dokončení všeho projít grafiku, animace, přehlednost a zážitek, sepsat plán vylepšení na profesionální úroveň a pokračovat podle něj (T6.0).
- 2026-12-23: Jediná délka hry, dlouhá, na větší mapě; Turbo a volba délky ze hry zmizely.
- 2026-12-23: Velmi bohatá a krásná grafika (fáze 8) a ukrajinština jako třetí jazyk (fáze 7); plán, fáze, úkoly a pokračovat.

- 2026-12-23: 3D svět hezčí, modernější a bližší skutečnosti (GTA V, NFS Payback), realističtější hod kostkami, hezčí a veselejší barvy. Nic se nestahuje, vše vzniká kódem, a hra musí běžet na každém počítači i na mobilech (fáze 10).
- 2026-12-23: V loterii točí kolem ten, kdo na ni přijel, dokud někdo nevyhraje; zážitek jako The Game of Life 2 s více možnostmi; přehled, co mám a vlastním; vážnější a modernější vzhled; kostky mají stálé místo na mapě (fáze 11).
- 2026-12-23: Vidět, kde se rodí děti a berou mazlíčci; body za vzdělání, lásku a odpočinek s penězi pro nejlepšího na konci; delší cesta na větší mapě; vymyslet, čím hru udělat zajímavější; síla hodu kostkami (T11.7 až T11.11).
- 2026-12-23: Více studijních oborů a profesí; povýšení od začátečníka až po vysokou pozici, kam se nedostane každý; podnikání v různých oborech, někdy lepší než zaměstnání, někdy horší; platy podobné skutečným, z evropských zdrojů, ne jen českých, a zjednodušené pro hru. Televize s mobily přehlednější: lišta s tím, kdo je na tahu, a signál, že má hrát majitel telefonu (fáze 12).
- 2026-12-23: Audit hry (čtvrtá revize v `REVIEW.md`) a po něm lepší a větší výběr aut, víc barev a figurek na výběr (fáze 13).
- 2026-12-23: Design víc jako moderní webové aplikace a Apple, skleněný efekt, moderně technologicky (fáze 14); ruší dřívější tmavý lak a mosaz.
- 2026-12-23: Další jazyky (němčina, francouzština, slovenština, polština, italština, španělština) a kontrola, že všechny texty odpovídají skutečným pravidlům; zajímavější a přitažlivější zvuky a melodie (fáze 15).

## Otevřené otázky pro uživatele

| Č.  | Otázka                                                                     | Výchozí, nerozhodne-li uživatel | Nejpozději |
| :-- | :------------------------------------------------------------------------- | :------------------------------ | :--------- |
| O4  | Vyřešeno T11.10: partie 5 až 8 hráčů vychází odhadem na 22 minut (zadání chce aspoň 20) | ověří se hraním | – |

## Známé problémy

| Č.  | Popis       | Dopad | Úkol |
| :-- | :---------- | :---- | :--- |
| P1 | Node 24.15 na Windows občas sám spadne s kódem 3221226505 nebo 0xC0000409, i v testech (`Worker exited unexpectedly`) | test se pustí znovu; server má zálohy | T5.8 |
| P2 | Úvodní mapa se v novém prohlížeči ukáže v `medium` za 2,5 až 2,7 s, v `high` za 4,3 až 6,2 s; limit jsou 3 s | `medium` limit plní; v `high` funguje nabídka hned, čeká jen obraz za ní | KB8, KB11 |
| P3 | Na integrované grafice v plném rozlišení má předměstí 14,4 až 15,4 ms, aréna 14,5, cíl 14,4 a centrum 14,1 ms; cíl je 14 ms. Nepomohlo méně vzorků stínu ani nižší ostrost povrchů | 60 snímků/s se vejde (16,7 ms); když ne, hra sama ubere rozlišení na 85 % (9 až 12 ms) | KB10, KB11 |
| P4 | `pnpm online map 2 6 80` jednou z pěti běhů skončil chybou; příčina se nezachytila a pád se už nezopakoval ani v KB11 | celé partie se jinak dohrávají | KB10 |
| P4 | Časy snímků v záznamech do 2026-12-23 (T2.17, T5.4 až KB6) jsou nízké, `pnpm perf` měřil chybně. Skutečnost před opravou byla 15,6 až 20,9 ms | opraveno, platí jen tabulka níže od řádku „Časovač karty“ | KB8 |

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

Nálezy z kontroly textů (T15.2), které nejsou v textech, ale v chování:

- Nabídka říká „hra počká, než hlavní obrazovku otevřeš“, i divákovi; jeho odchod hru nezastaví.
- Kdo zve do společného projektu, nevidí na kartě, jaká je odměna; pozvaný ji vidí.

## Naměřené hodnoty

| Datum | Co  | Hodnota | Podmínky |
| :---- | :-- | :------ | :------- |
| 2026-12-22 | Hlavní balíček webu bez Three.js | 71 KB | po kompresi, `vite build` |
| 2026-12-22 | Mobilní ovladač | 143 KB | po kompresi, `bundle.test.ts` |
| 2026-12-22 | Zpráva `view` pro 8 hráčů | průměr 10,5 KB, nejvýš 16,7 KB | JSON bez komprese |
| 2026-12-22 | Balíček zkušební 3D scény | 250 KB | po kompresi, `vite build` |
| 2026-12-22 | `pnpm shots`, 4 snímky | 12 s | softwarové WebGL |
| 2026-12-22 | První zobrazení mapy, kvalita `high` / `medium` | 3,5 s / 3,0 s (dřív 7,3 s / 5,0 s), nejdelší zásek stránky 1,3 s (dřív 6,5 s) | nový profil prohlížeče, `vite build` |
| 2026-12-22 | Kolo 8 hráčů v párty režimu | průměr 24 s, nejvýš 31 s | `pace.test.ts` |
| 2026-12-22 | Přehled mapy, 8 aut, kvalita `medium` | 87 volání, 296 tisíc trojúhelníků, 11 ms | Intel UHD, 1920×1080 |
| 2026-12-22 | Sledování auta, kvalita `medium` | 39 až 51 volání, 6 až 7 ms | Intel UHD, 1920×1080 |
| 2026-12-22 | T5.4 přehled mapy, `medium`, před a po | 15,3 ms → 10 až 12 ms | Intel UHD, 1920×1080, po zlevnění ptáků |
| 2026-12-22 | T5.4 ostatní scény, `medium` | 7,3 až 12,4 ms, nejvýš 113 volání a 284 tisíc trojúhelníků | Intel UHD |
| 2026-12-22 | T5.4 `low` / `high` na Intel UHD | 7 až 9 ms / 33 ms | `high` se na ní sama nezvolí |
| 2026-12-22 | T5.4 `high`, výkonná karta | 4,8 ms | RTX 5060 Laptop, `pnpm perf high silna` |
| 2026-12-23 | KB6 scény v kvalitě `medium` | 9 až 14,6 ms, nejvýš 121 volání a 281 tisíc trojúhelníků | Intel UHD, 1920×1080; `same-tile-8` a `finish` 0,6 ms nad limitem |
| 2026-12-23 | KB6 první zobrazení mapy, `medium` / `high` | 4,2 až 5,1 s / 5,5 až 7,7 s | nový profil prohlížeče, `vite build`; limit 3 s nesplněn, úkol KB8 |
| 2026-12-23 | Časovač karty: šest scén v `medium`, před opravou a po ní | přehled 20,4 → 13,6 ms, osm aut 17,5 → 11,8, centrum 20,9 → 14,5, předměstí 15,6 → 10,9, křižovatka 18,1 → 12,8, cíl 17,7 → 12,4 | Intel UHD, 1920×1080; nejvýš 122 volání a 296 tisíc trojúhelníků |
| 2026-12-23 | První mapa, `medium` / `high` | 2,4 až 2,7 s / 3,8 až 5,7 s | nový profil prohlížeče, `vite build` |
| 2026-12-23 | KB10 první mapa, `medium` / `high` | fáze 9: 4,8 / 8,4 s; fáze 10 před opravou 14,2 / 18,7 s, po ní 4,8 / 7,3 s | stejné podmínky, počítač zároveň vytížený jinou prací |
| 2026-12-23 | KB10 `medium`, šest scén | 12,3 až 14,9 ms, nejvýš 122 volání a 289 tisíc trojúhelníků | Intel UHD, 1920×1080 |
| 2026-12-23 | KB10 `low` na displeji telefonu | 2,2 až 4,1 ms, nejvýš 89 volání a 221 tisíc trojúhelníků | Intel UHD, 390×844 s dvojnásobnou hustotou; skutečný telefon nezměřen |
| 2026-12-23 | KB11 první mapa, `medium` / `high` | 2,5 až 2,7 s / 4,3 až 6,2 s | čtyři běhy, vždy nový prohlížeč |
| 2026-12-23 | KB11 `medium`, sedm scén | 12,1 až 15,4 ms, nejvýš 128 volání a 299 516 trojúhelníků | Intel UHD, 1920×1080 |
| 2026-12-23 | KB11 `low` na displeji telefonu | 1,6 až 2,5 ms, nejvýš 89 volání a 246 tisíc trojúhelníků | Intel UHD, 390×844 s dvojnásobnou hustotou; skutečný telefon nezměřen |
| 2026-12-23 | KB11 celé partie | `play 2 2` 155 kliknutí, `online map 2 6 80` 157, `online tv 2 1 80` 143 | dohrané do výsledků |
| 2026-12-23 | KB12 celé partie | `play 2 2` 151 kliknutí, `online map 2 6 80` 141, `online tv 2 1 80` 177 | dohrané do výsledků |

## Log

### 2026-12-23  T15.10, KB15  Hudba a zvuky

Celá zvuková část je nová. Jeden hlavní motiv se vrací v devíti čtvrtích, pokaždé v jiné tónině, tempu a nástrojích; nástroje (el. piano, kytara, kalimba, marimba, vibrafon, dechy, smyčce, bicí) se počítají kódem. Zvuků je 29 místo 14: každá životní událost má vlastní, ladí do tóniny hudby a při velké chvíli hudba ustoupí. Takty míchá worker do jednoho zvuku, takže hlavní vlákno stojí takt asi půl milisekundy a výpočet zvuku je čtyřikrát levnější než dřív. Hudba -25 až -26 LUFS ve všech čtvrtích, špička všeho naplno -3,3 dBFS. `pnpm perf medium` beze změny (12,1 až 14,5 ms, nejvýš 299 782 trojúhelníků). Celé partie dohrané na jednom zařízení, na televizi s mobily i online.

### 2026-12-23  T15.1 až T15.9  Devět jazyků

Slovníky se stahují až na požádání; mobilní balíček tím klesl ze 192 na 162 KB. Kontrola 997 textů proti enginu opravila v češtině 55 vět (čtyři cesty místo tří, kdo může pokračovat po pauze, co přesně dělají obory a rysy), stejně v angličtině a ukrajinštině; v `RULES.md` se opravilo šest rozporů s kódem. Němčinu, francouzštinu, slovenštinu a polštinu přečetl celé někdo jiný než překladatel, italštinu a španělštinu také (67 oprav). Číslo se nově drží i slova s velkým písmenem, kvůli němčině. Snímky místnosti a karet prohlédnuté ve všech šesti nových jazycích.

### 2026-12-23  T14.1, T14.2  Skleněné rozhraní

Tmavý lak a mosaz nahradily průsvitné desky, pod kterými se rozmazává mapa, systémové písmo, kapsle, přepínače a jediný modrý akcent. Změnily se všechny obrazovky, telefon má plovoucí lišty na pozadí v barvě hráče. Overpass zmizel ze závislostí, telefon nestahuje žádné písmo. Rozmazání stojí na Intel UHD asi půl milisekundy na snímek; kvalita `low` a vypnutá průhlednost ho nemají. Všechny snímky rozhraní ve třech jazycích prošly kontrolou přístupnosti.

### 2026-12-23  T13.1 až T13.4  Auta, barvy a postavy

12 aut (sedm nových: supersport, muscle car, teréňák, pickup, mini, limuzína, veterán), 16 barev a 20 postav se 6 odstíny pleti a 8 barvami vlasů. Tvar štítku i vlajky patří k místu u stolu, ne k barvě, takže barev může být víc než hráčů. Vzhled se vybírá v jednom okně se třemi záložkami; na počítači u toho kamera zblízka ukazuje vlastní auto, na telefonu je nahoře náhled. Auta a postavy v rozhraní fotí `pnpm portraits` ze skutečných modelů po vrstvách, přebarvuje je CSS a telefon nestahuje Three.js. `pnpm perf medium` beze změny (11 až 14,5 ms, nejvýš 299 782 trojúhelníků). Nezávislá kontrola našla deset rozdílů proti zbytku rozhraní, hlavně chybějící zaměření klávesnicí; opraveno. Rozehrané partie z dřívějška se neotevřou (`schemaVersion` 6, protokol 2).

### 2026-12-23  KB12  Obory, kariéra a podnikání

Hotovo: celá fáze 12, partie dohrané na jednom zařízení, online i na televizi s telefony. 3D scéna se neměnila, rychlost je stejná jako v KB11.

### 2026-12-23  T12.5, T12.6  Vyvážení, telefon při hře na televizi

Školné, platy a tržby doladěné simulací, 32 z 32 ukazatelů v pásmu; kontroluje se nově i každý obor a podíl hráčů, kteří se dostanou na vrchol. Telefon má stálou lištu s tím, kdo hraje a kdo přijde po něm, a signál přes celý displej se zvoněním a vibrací, když je na řadě jeho majitel. Čekající hráč vidí jednou větou, co se děje; cíle a ceny se přestěhovaly na záložku Cíle.
Ověřeno: partie televize se dvěma telefony dohraná do konce, snímky telefonů ve všech stavech; ovladač zůstal bez Three.js (hlídá test). Vibraci a zvuk na skutečném telefonu ověří uživatel; iPhone webovým stránkám vibrovat nedovolí.

### 2026-12-23  T12.1 až T12.4  Obory, pohovory, vlastní firmy

11 oborů (3 kurzy, 8 univerzitních), 78 profesí s vlastní platovou křivkou, 14 firem se třemi druhy rizika, doktorát. Povýšení je pohovor se šancí z praxe, znalostí a diplomu; vrcholu dosáhne v simulaci asi pětina hráčů, dřív skoro všichni. Platy vycházejí z Eurostatu, StepStone a Eurydice, zdroje jsou v `RULES.md` kap. 10. Rozehrané partie z dřívějška se neotevřou (`schemaVersion` 5).
Ověřeno: 521 testů, tabulky v pravidlech hlídá test proti obsahu; všechny karty prohlédnuté česky; `pnpm balance` 32 z 32 ukazatelů v pásmu.

### Šablona záznamu

```text
### RRRR-MM-DD  Tx.y  Název
Hotovo: co teď funguje, jedna až tři věty.
Ověřeno: které testy a snímky, s výsledkem.
Odchylky: co je jinak než v zadání a proč; jinak "žádné".
Dál: co by měl vědět další úkol.
```

### 2026-12-23  KB11  Hra jako zážitek

Hotovo: celá fáze 11. Partie se dohrály na jednom zařízení, online s mapou i na televizi s telefony; vyvážení má 14 ze 14 ukazatelů v pásmu.
Odchylky: čtyři scény jsou o 0,1 až 1,4 ms nad cílem 14 ms (P3), první mapa v `high` nad 3 s (P2). Skutečný telefon, zvuk a hru s lidmi ověří uživatel.

### 2026-12-23  T11.12  Nový návrh kostek

Uživateli vadily díry v rozích kostek na telefonu. Vznikaly ze šesti plochých stěn se zaoblenými rohy. Kostku teď kreslí malý shader jako jedno zaoblené těleso s důlky, lakem a stínem, bez Three.js; stejně vypadá i na kartě televize, kde se dřív střídaly ploché obrázky. Bez WebGL zůstávají ploché kostky.
Ověřeno: test, že po hodu je k hráči stěna, která padla; snímky karet a arény.
Oprava z téhož dne: tlačítko hodu bylo na telefonu pod okrajem karty, když bylo víc možností před hodem; teď je vždy vidět. `pnpm online` má delší limit, protože trasa je delší.

### 2026-12-23  T11.4  Vážnější a modernější vzhled

Karty, lišty, okna, úvod i mobil mají tmavý lak, jeden mosazný akcent a klidné světlé plochy; stejné materiály má kolo a stůl na kostky. Zmizely kreslené obrázky na kartách (`ui/pictures/`, 850 řádků), barevná záhlaví, modrá lišta a tlačítka s hranou. Barvy témat jsou tlumenější a políčko na mapě má přesně tutéž barvu jako znak na kartě. Test `picture.test.ts` hlídal obrázky, které už nejsou; nahradil ho `tones.test.ts`, který hlídá kontrast a shodu barev s mapou. Tráva je méně křiklavá. Odhad délky partie v lobby počítá s delší trasou.

### 2026-12-23  T11.10  Delší cesta a ostrov

Trasa má 167 až 174 políček (dřív 135 až 142) a končí na novém ostrově ve volném moři, takže celá mapa zůstala v záběru stejně velká. Přibyl obloukový most, hotel ve tvaru plachty a přístav. První verze mostu s pylony a lany zakrývala auto, proto je nízký. Delší hra zvedla Bohatství na 88 bodů a univerzitu na 61 % duelů; dorovnaly to řidší výplaty na konci trasy, nové školné, dražší svatba, čtyři karty ve prospěch Znalostí a menší ceny za Lásku a Odpočinek. `pnpm balance`: poprvé od T11.9 všech 14 ukazatelů v pásmu, 28 až 29 kol (pásmo je nově 22 až 33). Uložené hry ze starší verze se zahodí (`schemaVersion` 4). Větší mapa přetáhla limit trojúhelníků (307 tisíc), vzdálený les je proto řidší: přehled mapy má 299,5 tisíce a 13,4 ms na Intel UHD. `pnpm play 2 2` partii dohrál.

### 2026-12-23  T11.5 a T11.6  Možnosti před hodem, průchod kartami

Před hodem jde koupit číslo 2 až 12 (padne-li komukoli, majitel vydělá; v průměru 5K za kolo), žeton za 30K a vylepšení domu. Výnosy se vyplácejí po hodech celé dávky, protože v párty režimu by jinak rozhodovalo pořadí kliknutí; to našel test nezávislosti na pořadí. U zamčených voleb je napsané, kolik peněz chybí, a test hlídá, že žádná nemlčí. Limit na přípravu je delší (45 s, v párty 15 s). `pnpm balance`: 5 ze 14 těsně mimo (UNI 57,3 %, COURSE 42,3 %, pilíře 2,04 až 2,06); T11.5 se zaškrtne po vyvážení v T11.10.

### 2026-12-23  T11.11  Souboj v aréně

Nové políčko `D`: hráč vyzve soupeře, oba hodí v aréně a vyšší součet bere 40K z hotovosti soupeře; vyhraje-li vyzyvatel, přidá banka 60K. Vyzvaný hází druhý a podle toho si volí sílu, vyzyvatel bere remízu, takže má šanci 48 %. Kdo nechce riskovat, dívá se a má +1 odpočinku. Zatím leží na šesti místech trasy, konečné rozložení udělá T11.10. `pnpm balance`: poměr Bohatství ke Znalostem 2,01 při mezi 2,00, dorovná se po T11.5 a T11.10.

### 2026-12-23  T11.9  Láska, odpočinek, vzdělání

Štěstí se rozpadlo na Lásku (lidé a zvířata) a Odpočinek (domov, koníčky, volno). Nejlepší v majetku, lásce, odpočinku a vzdělání dostane na konci 150K, v párty režimu 150K, 100K a 50K prvním třem. Kdo právě vede, má na štítku korunku; přehled cen je pod společnými cíli. `pnpm balance`: 0 ze 14 mimo pásmo, průměr lásky 25 a odpočinku 21 bodů. K doladění po dalších změnách pravidel: MED 59 % a pozdní studium 59 % v duelu.

### 2026-12-23  T11.8  Porodnice a útulek

Políčko Rodina se rozdělilo na dvě a každé má na mapě vlastní stavbu. V útulku se vybírá ze dvou ze čtyř mazlíčků, kteří mají jiný přínos i podobu v autě. Kdo rodinu nerozšíří, může pomoct za 15K nebo žeton. Stav hry má nové `schemaVersion` 3, rozehrané partie ze starší verze se nenačtou.

### 2026-12-23  T11.7  Síla hodu

Tlačítko se podrží a pustí. Zlehka a vší silou vybírá ze dvou dvojic kostek podle vzdálenosti od 7, průměr zůstává 7. Síla vybírá i spočítaný let kostek.

### 2026-12-23  T11.1 až T11.3  Loterie, aréna, přehled majetku

V loterii se točí, dokud někdo nevyhraje. Kostky mají stálou arénu uprostřed mapy. Vlevo je vidět, co hráč na tahu má a vlastní, štítky ukazují domy a rodinu.

### 2026-12-23  Oprava  Karta nemovitostí
Hotovo: uživatel nerozuměl kartě po koupi domu. Věta teď říká jen to, co jde právě udělat (koupit, vylepšit, nebo že na vylepšení chybí peníze), vylepšení nového domu je první a „Jet dál“ zůstává viditelné dole.
Ověřeno: 478 testů, z toho nový na texty karty; snímky karty na televizi a mobilu česky a ukrajinsky, před poslední úpravou i anglicky.

### 2026-12-23  KB10  Skutečnější svět
Hotovo: fáze 10 ověřená a sloučená. Při kontrole se našlo, že pečení povrchů zdrželo start o devět sekund; předpisy se teď překládají odděleně a souběžně a město se skládá o pětinu rychleji se stejným rozmístěním.
Ověřeno: 477 testů; `pnpm play` 2+2 (dvakrát), 1+2 a 2+6; `pnpm online tv 2 1` a `map 2 6`; `pnpm rooms cs`; výkon a první mapa v části Naměřené hodnoty; kostky a centrum na výšku telefonu.
Odchylky: centrum města je 0,9 ms nad cílem (P3) a jeden pád online partie zůstal nevysvětlený (P4).

### 2026-12-23  T10.6  Auta
Hotovo: auta jsou užší a delší, mají větší kola s dvojitými paprsky a brzdou, úzké světlomety, spáry dveří, tmavé prahy a v laku odraz obzoru. Auta obyvatel jsou sedany z průřezů s kulatými koly místo kvádrů.
Ověřeno: 477 testů; `pnpm assets:check` bez chyby (nejvýš 2877 trojúhelníků); snímky přehlídky vozidel, plného políčka, centra, předměstí a křižovatky.
Odchylky: závazný obal vozidla se změnil na 0,7 × 1,43 a délka auta v plánovači na 1,45, protože původní míry neodpovídaly proporcím skutečného auta.

### 2026-12-23  T10.5  Domy
Hotovo: nárožní pilíře, druhý stupeň římsy a překlady nad okny; okna s pokojem za sklem přišla už s T10.2.
Ověřeno: 477 testů; snímky centra a křižovatky; `pnpm perf medium` 12,3 až 14,9 ms, nejvýš 122 volání a 289 tisíc trojúhelníků.
Odchylky: žádné.

### 2026-12-23  T10.4  Stromy a tráva
Hotovo: koruny, smrkové větve i tráva jsou z větviček natočených ke kameře místo koulí a kuželů. Trávy je u silnice dvakrát víc a neroste na chodníku.
Ověřeno: 477 testů; snímky předměstí, venkova a kampusu v `high` i `medium`; `pnpm perf medium` 12,2 až 14,9 ms, nejvýš 122 volání a 287 tisíc trojúhelníků.
Odchylky: žádné. Strom má zblízka méně trojúhelníků než dřív, proto většina scén zrychlila.

### 2026-12-23  T10.2, T10.3  Povrchy s reliéfem, veselejší barvy
Hotovo: asfalt, cihly, omítka, dlažba, tašky, tráva a další se při startu upečou na grafické kartě do deseti vrstev s reliéfem a hra z nich jen čte. Okna mají za sklem pokoj, záclony a rám. Silnice má stopy kol, užší obrubníky a neutrální barvu. Obloha je azurová, fasády živější a večer není fialový.
Ověřeno: 477 testů, z toho 2 nové; snímky deseti míst ve všech denních dobách proti stavu před úkolem.
Odchylky: centrum města je v `medium` o 0,5 ms pomalejší (15,0 proti 14,5 ms), proto T10.2 zůstává nezaškrtnutý. První verze stála 17,1 ms: čtení textury s automatickou úrovní zakázalo překladači přeskakovat větve. Odlesk slunce na površích (1,5 ms) má jen `high`.

### 2026-12-23  T10.1  Skutečný hod kostkami
Hotovo: kostky padají do dřevěného podnosu podle fyziky tuhých těles, narážejí do sebe i do okraje a doklepou se. Průběh je z 64 předpočítaných hodů, výsledek dál určuje engine. Zvuk nárazů vychází ze stejného výpočtu.
Ověřeno: 475 testů; film hodu ve dvanácti okamžicích; celá partie `pnpm play 2 0`.
Odchylky: žádné.

### 2026-12-23  T9.1  Loterie bez opakování
Hotovo: sázky se jen odečtou na tabulkách hráčů, ceduli má až výsledek losování. Dřív se stejná cedule ukázala až čtyřikrát a kamera mezi hráči přelétala.
Ověřeno: 473 testů, z toho 1 nový; film partie v normální rychlosti. Sedm celých partií (`pnpm play`, `pnpm online`), `pnpm rooms` a `pnpm balance` prošlo na stavu KB8, před touto změnou.
Odchylky: žádné.

### 2026-12-23  KB8  Skutečná rychlost scény
Hotovo: `pnpm perf` měří časovačem grafické karty. Dřívější čísla kolem 12 ms byla špatně, scéna ve skutečnosti brala 16 až 21 ms a 60 snímků nestíhala. Teď bere 11 až 14,5 ms při stejném vzhledu: šum se čte z malé textury, mraky a opar se počítají ve vrcholech, stín má levnější filtr a obnovuje se řidčeji. Hra navíc umí ubrat jen rozlišení scény místo celé kvality.
Ověřeno: 472 testů, z toho 6 nových; snímky osmi scén v `medium` a porovnání před a po. Moře z přehledu už netvoří mřížku.
Odchylky: centrum města je o 0,5 ms nad cílem 14 ms (P3), první mapa v `high` nad 3 s (P2).

### 2026-12-23  T8.8  Obrázky na cedulích
Hotovo: 21 barevných obrázků místo jednobarevných siluet, na televizi i na mobilu. Dlouhé cedule obrázek samy schovají. Doplněk T8.5: parcely, na kterých dům teprve vyroste, mají zahrádku nebo staveniště. V prvních kolech tam byla holá dlažba; snímky to neukázaly, protože zkušební scény měly vždy dostavěné město. Nové scény `young-*` ukazují první kolo.
Ověřeno: `ui-decisions` ve třech jazycích, `longest-*`, `lobby`, film partie; ovladač má 169 KB.

### 2026-12-23  T7.1 až T7.3, KB7  Ukrajinština
Hotovo: třetí jazyk v celé hře, výběr na úvodu i v nabídce, rozpoznání podle prohlížeče, ukrajinský návod v `README.md`. Seznam jazyků je jen v `i18n/index.ts`. Jména hráčů se neskloňují, proto ukrajinské věty vystačí s prvním pádem. Test hlídá cizí písmena a latinku zamíchanou do azbuky.
Ověřeno: `pnpm rooms uk`, `longest-uk`, `longest-phone-uk`, `longest-card-phone-uk`, `watch-uk`, `results-uk`, `stories-uk`. Opraveno: tlačítko jazyka přetékalo na mobilu, název elektromobilu se nevešel na kartu.
Zbývá: texty by měl přečíst rodilý mluvčí.

### 2026-12-23  KB6  Velká verze
Hotovo: delší hra na větší mapě je v `main`. Hladina má vlastní shader s mělčinou, proudy a pěnou.
Ověřeno: `pnpm check`, partie všech velikostí na jednom zařízení i přes server, `pnpm rooms` v obou jazycích, `pnpm perf`.
Zjištěno: úprava `MeshStandardMaterial` u vody se na Windows překládala 3 s. Shadery se teď zadávají k překladu dřív, než se skládá mapa (`Warmup.tsx`).
Zbývá: první načtení je nad limitem 3 s, brzdí ho skládání města (1,7 s) a první snímek. Mapu změní fáze 8, proto se limit dorovná v KB8.

### 2026-12-23  T6.1, T6.5  Jedna dlouhá hra na větší mapě
Hotovo: uživatel zvolil jedinou, dlouhou délku. Po druhém rozcestí se jede Jezerním krajem nebo Větrnou farmou, cesty se sejdou na Velké oslavě; tři společné cíle dávají body do závěru. Turbo zmizelo z pravidel, enginu, lobby i testů. Uložené hry mají `schemaVersion` 2, starší se nenabídnou.
Ověřeno: `pnpm balance` 22 000 partií bez ukazatele mimo pásmo; celé partie 2 až 8 hráčů na jednom zařízení a dvě přes server; snímky nové oblasti, cedulí, mobilu a výsledků.
Zjištěno: přepis instancí rotorů v každém snímku stál na Intelu 5 ms, proto jsou listy samostatné modely. Drobnosti u silnic se dělí na čtverce mapy a kreslí se jen v záběru (o 35 tisíc trojúhelníků méně). Růst města je naladěný na delší hru.
Zbývá: `same-tile-8` a `finish` kolem 14,8 ms (limit 14), první načtení nad 3 s; obojí patří do KB6.

### 2026-12-23  T6.8  Čekání na mobilu
Hotovo: kdo nehraje, vidí na telefonu, kdo je na tahu a za jak dlouho přijde sám, nejbližší zastávku a výplatu a pokrok ke snu. Název snu ani cílové číslo se neukazují, na telefon může někdo nahlédnout.
Ověřeno: testy v `test/game/ahead.test.ts`, snímky `watch-cs` a `watch-en`, `pnpm rooms` v obou jazycích a partie `pnpm online tv 2 1 40` bez nálezů. Údaje jdou jen z pohledu hráče samotného (`viewFor`).

### 2026-12-23  T6.3  Živé město
Hotovo: skoro polovina domů přibude až během hry, ve dvou vlnách podle toho, čemu se hráči věnují; tři společné stavby (věž bohatství, kolo štěstí, hvězdárna znalostí) rostou ve čtyřech stupních; v každé druhé vedlejší ulici jezdí auto obyvatel; chodci chodí mezi cíli a u nich se zastaví; kamera se zvedne i nad střechu, která by zakryla spodek obrazu.
Ověřeno: nové testy růstu, provozu a kamery; celá partie natočená v prohlížeči bez chyby v konzoli; první a poslední kolo v `docs/review/T6.3-prvni-a-posledni-kolo.jpg`; `pnpm perf` na Intel UHD nejvýš 115 volání a 256 tisíc trojúhelníků.
Zůstává: záběr cíle má 14,3 ms (cíl 14 ms). Vypnutí jednotlivých předmětů rozdíl nezměnilo, dořeší se v KB6.

### 2026-12-22  T6.4  Detailní modely
Hotovo: stromy ve třech úrovních (koruny ze shluků, cípatá patra jehličnanů); balkony, okenice, římsy, okapy, tašky, zahrádky kaváren a vybavení zahrad; elektromobil, kombi a dodávka jako `.glb` ze společného stavitele `car.ts`; chodci mají ruce, chodí nohama a liší se výškou a doplňky.
Ověřeno: 437 testů, `pnpm assets:check` 4 modely bez chyby; snímky zblízka i z přehledu v `docs/review/T6.4-pred-a-po.jpg`; `pnpm perf` na Intel UHD 9 až 14 ms, nejvýš 98 volání a 267 tisíc trojúhelníků.
Zůstává: skútr je dál procedurální. Osm aut na jednom políčku a cíl jsou na hraně 14 ms, další věci v záběru musí něco nahradit.

### 2026-12-22  T6.7  Okolí silnice
Hotovo: chodníky, vedlejší ulice s točnou, přechody, cesty k domům, ohrady na venkově, světlá stání.
Ověřeno: 431 testů, z toho 3 nové (ulice nekříží silnici, ústí nechají místo stáním i ve zrychlené hře); snímky osmi záběrů v `docs/review/T6.7-pred-a-po.jpg`; `pnpm perf` 7 až 13 ms, nejvýš 92 volání a 253 tisíc trojúhelníků.

### 2026-12-22  T6.2  Světlo a materiály
Hotovo: obloha s mraky, odlesky v oknech a na hladině, opar v barvě oblohy, lem u pat staveb, jaro, léto a podzim podle postupu životem, poletující lístky. Rostliny mimo záběr se nekreslí.
Ověřeno: 428 testů, snímky `docs/review/T6.2-pred-a-po.jpg`; `pnpm perf` na Intel UHD 9 až 12,7 ms, nejvýš 91 volání a 265 tisíc trojúhelníků (dřív 113 a 296 tisíc).
Načtení: shadery efektů se už nepřekládají dvakrát, zásek v `high` klesl z 1,5 na 0,8 s; limit 3 s ale splněný není (P2).
Déšť ani sníh hra nemá: zakrývaly by desku a zimě neodpovídá žádná část života.

### 2026-12-22  T6.6  Kamera
Hotovo: kamera jede nízko a hledí k obzoru; `sight.ts` z půdorysů staveb počítá, kdy se musí zvednout, aby auto nic nezakrylo. Příprava hry ukazuje hráče, který vybírá. Dlouhé přejezdy vedou obloukem.
Ověřeno: 428 testů, z toho jeden projde všechna stání na mapě; film téže partie před a po, auto na tahu je vidět i během jízdy; `pnpm perf` na Intel UHD 7,6 až 13 ms, nejvýš 113 volání a 296 tisíc trojúhelníků.
Dál: z nízkého úhlu jsou vidět hranaté koruny vzdálených stromů a prázdné trávníky (T6.7, T6.4).

### 2026-12-22  T6.0  Revize
Hotovo: 12 nálezů se snímky a pořadí prací v `REVIEW.md`, fáze 6 má tři nové úkoly.
Odchylky: úkoly jdou v pořadí, v jakém jsou v `TASKS.md`, ne podle čísel; návrh delší hry je až po grafice.

### 2026-12-22  T5.8, KB5  Verze 1.0
Hotovo: `README.md` popisuje spuštění, ovládání a ukládání česky i anglicky.
Ověřeno: čistý klon z GitHubu se nainstaloval za 13 s a `pnpm host` naběhl za 6 s; po tvrdém ukončení serveru uprostřed partie pokračovala hra na televizi i mobilu se stejnými hodnotami a bez chyb v konzoli.
Odchylky: hru na skutečném telefonu, zvuk na ucho a partii s lidmi musí vyzkoušet uživatel.
Dál: po obnovení stránky stála kamera chvíli u domů a auto nebylo vidět (nález do T6.0).

### 2026-12-22  T5.4 až T5.7  Výkon, první skutečný model a přístupnost
Hotovo: `pnpm assets:check` hlídá modely, kupé je první `.glb` a vyrábí ho vlastní skript. Přehled mapy je o čtvrtinu rychlejší. Kontrola přístupnosti běží při každém snímkování, zaměření po volbě přechází na novou kartu, tlačítka v lobby mají na mobilu 44 px a splněný sen má ve výsledcích fajfku.
Ověřeno: 423 testů; `pnpm perf` na Intel UHD i RTX 5060; celá partie na dvou mobilech jen klávesami (110 voleb, průměrně 3,8 stisku Tab); schválně rozbitá stránka `broken-access` kontrolou neprojde.
Odchylky: zastínění koutů se na integrované grafice do 3 ms nevejde, proto ho má jen `high`. Telefon jako hlavní obrazovka je ověřený jen velikostí okna, ne rychlostí.
Dál: hra zatím neumí `.glb` s texturami.

### 2026-12-22  T5.1 až T5.3  Revize vzhledu, slavnostní okamžiky a zvuk
Hotovo: tráva, dlažba a asfalt mají zblízka kresbu, večer svítí lampy, bonus na políčku je čitelný. Úspěchy oslaví konfety, srdíčka a ohňostroj. Zvuky a hudba osmi čtvrtí se skládají v prohlížeči bez souborů.
Ověřeno: snímky `follow-*`, `party-*`, `fireworks`, `lobby-rules`; 414 testů; `pnpm play 2 2` bez chyb v konzoli; hlasitost všech zvuků změřená mimo reálný čas (nejvyšší špička 0,51). `pnpm perf` nejhůř 112 volání a 282 tisíc trojúhelníků.
Odchylky: jak zvuky působí na ucho, musí posoudit uživatel. Splněný sen se odhaluje až ve vyúčtování, vlastní oslavu na mapě nemá.
Dál: skript pro nabídku a měření zvuku byl jednorázový, v repozitáři není.

### 2026-12-22  T4.1 až T4.12  Celý obsah
Hotovo: časová osa „Naše životy" s přezdívkami na televizi i mobilu, nejdelší karty, korektura textů, trojnásobně rychlejší kopie stavu v enginu.
Ověřeno: 20 partií má v obou jazycích úplné věty; vyvážení 15 z 15 v pásmu; snímky všech domů, nejdelších karet a výsledků prohlédnuté.
Opraveno: ukazatel napínavosti a úvaha bota o dětech počítaly bod Bohatství za 20K místo 25K. Volby na mobilu se mačkaly, teď se seznam posouvá.
Odchylky: výběr karet uživatel neschvaloval jednotlivě, texty může kdykoli změnit.
Dál: fáze 5.

### 2026-12-22  T3.1 až T3.13  Server, místnosti a mobily
Hotovo: místnosti s kódem a QR, mobilní ovladač, online hra bez televize, párty režim pro 8 hráčů, dvojice, odpojení a návrat, zálohy, `pnpm host`, `README.md`.
Ověřeno: celé partie 3 i 8 hráčů přes server ve skutečném prohlížeči bez chyby; 8 klientů v testu a žádný nedostal cizí tajemství; všechny stavy místnosti česky i anglicky prohlédnuté.
Bezpečnost (T3.13): vstupy hlídá Zod, klíče se ukládají jen jako otisk, cizí web se nepřipojí, limity zpráv i pokusů mají testy, `pnpm audit --prod` bez nálezů. Závažný nález žádný.
Odchylky: displej mobilu nejde nechat trvale svítit, prohlížeč to dovolí jen na zabezpečené adrese. `HOST_LEFT` se nikdy neposílá, hra bez hostitele čeká.
Dál: na skutečném telefonu ověří uživatel.

### 2026-12-22  T2.9 až T2.15  Rozhraní a hra na jednom zařízení
Hotovo: karty rozhodnutí, 3D kostky, kolo pro zvláštní chvíle, přehrávač událostí, lobby, výsledky, domy hráčů na mapě.
Ověřeno: celá partie přes rozhraní bez chyby v konzoli; test, že každý druh rozhodnutí má úplný text v obou jazycích.
Odchylky: místo kola se jezdí na dvě kostky (přání uživatele), proto delší plán a 25K za bod.
Dál: fáze 4.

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
