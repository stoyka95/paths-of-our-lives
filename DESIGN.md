# DESIGN.md: vizuální, 3D a UX specifikace

## 1. Hlavní myšlenka

**Život jako jeden den na cestě.** Mapa vypadá jako skutečný slunný region viděný z dronu. Kdo vyjíždí z kampusu, jede ranním světlem; centrum má dopoledne, předměstí poledne, venkov pozdní odpoledne a na pobřeží do důchodu dojíždí při západu slunce. Čas dne je zároveň ukazatel postupu životem.

Z toho plynou tři pravidla:

1. **Svět je slunný a veselý, hráči jsou nejvýraznější.** Krajina a domy mají živé, ale skutečné barvy. Nejsytější zůstávají vozidla, políčka a UI, aby se v obraze neztratily.
2. **Rozhraní je sklo nad světem.** Průsvitné desky, pod kterými se rozmazává mapa, čisté systémové písmo, kapsle místo rámečků a jediný modrý akcent; vzorem jsou současné systémy Applu a moderní webové aplikace (uživatel 23. 12. 2026). Žádné kreslené obrázky ani plastická tlačítka.
3. **Odvážné je světlo, zbytek je klidný.** Krása vzniká světlem, materiály, kompozicí a živým městem, ne množstvím efektů. Každý efekt musí nést informaci nebo oživovat mapu.

Laťka: kterýkoli snímek hry má obstát jako obrázek na titulní stránce. Vzorem jsou slunné hry o městech a autech (GTA V, NFS Payback): skutečné proporce, povrchy s reliéfem, odrazy oblohy. Hračkový vzhled z fází 2 až 9 uživatel 23. 12. 2026 opustil.

Čemu se vyhnout: neony, sklo ve skle (deska smí ležet jen na mapě nebo na pozadí), tmavý režim jako výchozí vzhled, stažené textury a modely (všechno vzniká kódem), drobné dekorace bez významu, emoji místo ikon.

## 2. Barvy

### Základ

| Token         | Hodnota   | Použití                                 |
| :------------ | :-------- | :-------------------------------------- |
| `ink`         | `#101828` | text, tmavé ikony                       |
| `ink-soft`    | `#475467` | vedlejší text; čitelný i na skle nad nejtmavším místem mapy (test) |
| `pane`        | bílá 66 % | volby a řádky na skle                   |
| `fill`        | šedomodrá 14 % | políčka, prohlubeň přepínače, kulatá tlačítka |
| `line`        | `ink` 11 % | dělicí linky                           |
| `accent`      | `#0A66F5` | jediný akcent: hlavní krok, výběr, kdo je na tahu |
| `gold`        | `#C4860C` | jen vedoucí hráč, vítěz a slunce        |
| `token`       | `#955A05` | žetony                                  |

### Sklo

Deska (`.glass`) je bílý přechod s krytím 86 až 77 %, pod kterým se mapa rozmaže o 28 px a mírně zesytí. Nahoře má světlou hranu, kolem jemný lem a měkký stín. Karta (`.card`) má v levém horním rohu slabou záři v barvě tématu. Znaky vypadají jako ikony aplikací: barva tématu s přechodem a světlou hranou.

- Rozmazání stojí na integrované grafice asi půl milisekundy na snímek (měřeno 23. 12. 2026 s kartou, lištou, čtyřmi štítky a panelem).
- Kdo si v systému vypnul průhlednost, a zařízení v kvalitě `low` dostanou stejné tvary bez rozmazání, téměř neprůsvitné.
- Obrazovky bez mapy (telefon, úvod na mobilu, načítání) mají pozadí `.page`: měkké barevné světlo. Na telefonu ho barví hráč (`--aura`).

### Tóny karet

Barvu tématu nese jen znak karty a záře v rohu; stejný tón má políčko na mapě. Znak ho má o něco sytější a světlejší. Bílý znak má na všech kontrast aspoň 4,5. Obojí hlídá `tones.test.ts`.

| Token         | Hodnota   | Použití                         |
| :------------ | :-------- | :------------------------------ |
| `tone-sky`    | `#265F9E` | cesta, akce                     |
| `tone-home`   | `#8F5A2B` | nemovitosti                     |
| `tone-family` | `#B5402F` | rodina, svatba                  |
| `tone-work`   | `#4D6580` | kariéra                         |
| `tone-money`  | `#22714C` | výplata                         |
| `tone-study`  | `#6449A8` | studium, sen                    |
| `tone-free`   | `#17707A` | volný čas, setkání, mazlíčci    |
| `tone-sunset` | `#A5551C` | důchod, pauza, výsledky         |
| `tone-bill`   | `#46525F` | výdaje, půjčky                  |
| `tone-luck`   | `#8D3F72` | loterie                         |
| `tone-duel`   | `#80590C` | kostky, souboj                  |

### Pilíře

Každá oblast má barvu, ikonu a slovo, nikdy jen barvu. Pilíř Štěstí tvoří Láska a Odpočinek; kde se mluví o celém pilíři (cíle, stavba na mapě), má srdce.

| Pilíř     | Token       | Hodnota   | Kontrast na bílé | Ikona |
| :-------- | :---------- | :-------- | ---------------: | :---- |
| Bohatství | `wealth`    | `#1F7A4D` |              5,3 | mince |
| Láska     | `love`      | `#C2412D` |              5,1 | srdce |
| Odpočinek | `rest`      | `#0C7680` |              5,4 | slunečník |
| Znalosti  | `knowledge` | `#6B46B8` |              6,6 | kniha |

### Hráči

Barva je vždy doplněná číslem a tvarem, aby byla rozlišitelná i při poruše barvocitu. **Tvar patří k místu u stolu, ne k barvě:** kruh, čtverec, trojúhelník, kosočtverec, pětiúhelník, šestiúhelník, kapka, hvězda (`SEAT_SHAPES`). Barev proto může být víc než hráčů a dva hráči nikdy nemají stejný štítek. Stejný tvar má vlajka u domu.

| Barva | Hodnota | Text na barvě | | Barva | Hodnota | Text na barvě |
| :---- | :------ | :------------ | :-- | :---- | :------ | :------------ |
| červená | `#D42B3A` | bílá | | černá | `#2C333C` | bílá |
| modrá | `#1D6FE0` | bílá | | bílá | `#F4F6F8` | `ink`, štítek má šedý obrys |
| žlutá | `#F5BD1F` | `ink` | | limetková | `#A3D133` | `ink` |
| zelená | `#1C9A5B` | `ink`, jen 24 px a víc | | tmavě modrá | `#213F8C` | bílá |
| fialová | `#7C45D6` | bílá | | vínová | `#8C1D3F` | bílá |
| oranžová | `#EE6C1A` | `ink` | | nebeská | `#62BDF2` | `ink` |
| tyrkysová | `#0B9FA8` | `ink` | | bronzová | `#94602F` | bílá |
| růžová | `#E560A8` | `ink` | | levandulová | `#BCA7F0` | `ink` |

Levých osm se od sebe liší nejvíc, proto je hra rozdává sama; zbylé si hráč vybere.

**Postavy.** Hráč si volí jednu z 20 postav (`AvatarLook`), 6 odstínů pleti a 8 barev vlasů. Odstíny jsou v `ui/avatars.ts`, protože je potřebuje scéna i rozhraní. Tatáž postava řídí auto na mapě (`scene/vehicles/figures.ts`) a je na portrétu u jména. Rodina v autě má pleť a vlasy podle řidiče.

**Obrázky aut a postav v rozhraní** nejsou kreslené zvlášť: fotí je `pnpm portraits` ze skutečných modelů v ateliéru `/dev/portraits` a ukládá do `public/portraits`. Každý soubor má pod sebou vrstvy: bílé díly k přebarvení (karoserie; pleť a vlasy) a navrch vše ostatní i s odlesky. Přebarvuje je `ui/Layered.tsx` pouhým CSS, takže telefon nepotřebuje Three.js. Po změně modelu je nutné spustit `pnpm portraits` znovu.

### Políčka na silnici

| Typ       | Barva desky | Ikona                                |
| :-------- | :---------- | :----------------------------------- |
| `PAYDAY`  | `#22714C`   | mince                                |
| `ACTION`  | `#265F9E`   | karta                                |
| `HOUSE`   | `#8F5A2B`   | dům                                  |
| `CAREER`  | `#4D6580`   | kufřík                               |
| `CLINIC`  | `#B5402F`   | dítě                                 |
| `SHELTER` | `#17707A`   | tlapka                               |
| `DUEL`    | `#80590C`   | kostky                               |
| `LOTTERY` | `#8D3F72`   | kolo štěstí                          |
| `EXPENSE` | `#46525F`   | účtenka                              |
| `STOP`    | `#B3262F`   | osmiúhelník přes celou šířku silnice |

Okraj desky je světle šedý (`TILE_RIM`), bílý na slunci přezářil znak. Bonus `A1` a `A2` ukazuje malá kniha s číslem na desce.

Porodnice a útulek mají u svého políčka i stavbu ve stejné barvě: bílý dům se srdcem a nízký dřevěný dům s tlapkou a výběhem (`world/family.ts`). Mazlíčci v autě i ve výběhu mají stejný tvar (`vehicles/pets.ts`).

### Krajina a čtvrti

Platné odstíny terénu a dlažby jsou v `palette.ts` (`GROUND`, `PAVEMENT`), fasád a střech v `buildings.ts` (`WALLS`, `ROOFS`). Tabulka určuje ráz čtvrti: kampus a příměstí jsou z červených cihel, centrum střídá cihlu a barevnou omítku, předměstí má omítku a obložení pod červenou taškou, venkov dřevo a plech.

| Čtvrť              | Úseky                  | Terén     | Budovy                       | Poznávací znak              |
| :----------------- | :--------------------- | :-------- | :--------------------------- | :-------------------------- |
| Kampus             | `JOB`, `COURSE`, `UNI` | `#7F9A62` | `#F1E4DC` cihlový nádech     | knihovna s věží, hřiště     |
| Centrum            | `CITY1`                | `#CFCCC4` | `#F3F5F6`                    | radnice, tramvaj            |
| Finanční čtvrť     | `CITY2`                | `#C3C6C6` | `#DCE7EE` sklo               | tři věže                    |
| Předměstí          | `FAMILY`               | `#7A9859` | `#F6EFE3`, střechy `#D9A38F` | řadové domky, park          |
| Technologický park | `URBAN`                | `#85A06B` | `#E6EEF0`                    | nízké haly, solární střechy |
| Příměstí           | `MID`, `STUDY`, `WORK` | `#879C61` | `#EFEFEA`                    | škola, nádraží              |
| Venkov             | `CROSS`, `LAKE`, `WIND`, `COUNTRY` | `#A0A567` | `#F4EBDD`                    | pole, stodola, větrník      |
| Pobřeží            | `COAST`                | `#9AA870` | `#FFFFFF`                    | maják, molo, voda `#1FA9C4` |
| Ostrov             | `ISLAND`               | `#7D9F61` | `#F6F5F0` a sklo `#5F8FA6`   | obloukový most, hotel Plachta, přístav |

Silnice `#5B5E63`, čáry `#FFFFFF`, parkovací stání světlá dlažba `#94989B`; tmavá stání dělala ze silnice řadu křížů.

Okolí silnice (`streets.ts`): ve městě sahá dlažba až k obrubníku, v ostatních čtvrtích je mezi silnicí a chodníkem pruh trávy, na venkově místo chodníku dřevěné ohrady. Mezi políčky odbočují vedlejší ulice se zaparkovanými auty obyvatel, ve čtvrtích s chodci jsou přechody. Od dveří první řady domů vede k chodníku cesta.

## 3. Písmo

Písmo zařízení: na Applu San Francisco, ve Windows Segoe UI Variable, na Androidu Roboto. Nic se nestahuje a všechna umějí všech devět jazyků hry. Nadpisy mají těsnější rozpal (−0,02 až −0,04 em). Do plátna ve scéně totéž píše `scene/kit/font.ts`. Čísla vždy `tabular-nums`.

| Role            | Hlavní obrazovka (1080p) | Mobil            | Řez |
| :-------------- | :----------------------- | :--------------- | :-- |
| Výsledek hodu   | 160 px                   | 96 px            | 700 |
| Slavnostní nadpis | 80 px                  | 44 px            | 700 |
| Nadpis karty    | 44 px                    | 28 px            | 700 |
| Volba, tlačítko | 30 px                    | 20 px            | 700 |
| Hodnoty hráče   | 26 px                    | 22 px            | 600 |
| Text            | 28 px                    | 17 px, řádek 1,5 | 400 |

Na hlavní obrazovce není nic menší než 24 px, na mobilu nic menší než 15 px. Texty se píší běžnou větou, bez verzálek. Řádek textu má nejvýš 60 znaků.

## 4. Světlo a stíny

- Jedna směrová lampa (slunce) se stínem, jedna `hemisphereLight` jako výplň, žádná další světla.
- Stavby, stromy a auta mají matný materiál. Okna nejsou průhledná, odrážejí oblohu spočítanou v `skyShader.ts`; stejnou oblohu odráží i hladina. Skutečné odrazy okolí by byly příliš drahé.
- Obraz: vlastní převod jasu v `kit/grade.ts` (křivka Khronos Neutral, mírný kontrast, sytost, chladné stíny a teplá světla). Je součástí převodu barev, takže ho má i kvalita `medium` a nestojí další kreslení. Kvalita `high` přidává zastínění koutů, vyhlazení hran, jemnou záři světel a ztmavené okraje.
- **Povrchy kreslí shader, ne trojúhelníky.** Ploše se v `Kit` dá `surface`: omítka, cihla, prkna, tašky, kámen, plech. Vzory jsou v textuře se třinácti vrstvami, kterou si karta upeče při startu (`kit/surfaces.ts`; každá vrstva má vlastní krátký předpis, aby se překládaly souběžně): každá má reliéf, světlost a lesk. Nic se nestahuje. Reliéf sklání normálu, takže spáry a zrna vrhají stín podle slunce; odlesk slunce mají jen v kvalitě `high`. Z přehledu mapy (`uNear` 0) se povrch nečte.
- **Silnice** má uprostřed každého pruhu dvě tmavší stopy kol, u krajnice světlý prach a čáry, kterými prosvítá zrno asfaltu.
- **Okna** (`hasRoom`) mají za sklem pokoj, do kterého je vidět podle úhlu pohledu, záclony nebo žaluzie, rám a odraz oblohy. Všechno je jeden čtyřúhelník.
- **Čtení textury ve shaderu:** uvnitř větve jen s pevnou úrovní (`textureLod`). Automatická úroveň překladači pro Direct3D zakáže větev přeskočit a integrovaná karta pak počítá všechny (stálo to 2 ms na snímek).
- **Domy ve městě** mají nárožní pilíře, dvoustupňovou římsu, parapety, překlady a balkony (`facades.ts`), okno ukazuje pokoj za sklem.
- **Auta** mají lak (`surface: 'gloss'`): odraz oblohy, silnější po hranách, pod obzorem tmavší pruh jako od silnice, a odlesk slunce. Karoserie se kreslí v původních mírách a `SLIM` ji zúží a protáhne; to platí i pro sedadla a kola. Auta obyvatel vznikají z průřezů (`sedanBody`). Reflektory a koncová světla (`lamp`) se večer rozzáří. Modely ze souboru dostanou při načtení stejný materiál jako svět a barvu hráče ve vrcholech.
- **Malá místa** (`corners.ts`) vyplňují prázdná místa mezi domy a silnicí: kavárna, zastávka, kašna, trh, park, slunečnice, úly, člun. Každá čtvrť má svůj seznam a místa se otáčejí čelem ke kameře. Kreslí se jen zblízka.
- **Koruny stromů, jehličí a tráva** jsou zblízka z větviček (`Kit.sprig`, `leafMaterial`): kresba s obrysem upečená mezi povrchy, kterou shader rozevře a natočí ke kameře. Pod listím je tmavé jádro, které vrhá stín. Dál od kamery než 95 zbývají hladké shluky. Listnáče jsou tři: dub, bříza a topol; topol roste jen daleko od silnice, protože by zakryl auta.
- Stíny se obnovují v každém druhém snímku, z přehledu mapy v každém čtvrtém. Zem se kreslí až po stavbách, aby se nepočítalo, co je zakryté.
- Stín: mapa 1536 (`high` 4096), měkký okraj zblízka a ostrý z přehledu mapy, obnova v každém třetím snímku (z přehledu v osmém), stínová kamera sleduje cíl hlavní kamery. V nízké kvalitě jen kruhový stín pod autem.
- Obloha přechází od oparu na obzoru do modré nad hlavou a plují po ní mraky. Opar v krajině má barvu oblohy za daným místem, proto skryje okraj mapy a vzdálené hory zmodrají.
- Kolem pat staveb leží zblízka měkký tmavší lem (`contact.ts`), protože zastínění koutů má jen kvalita `high`.
- **Roční období jde s životem hráče:** do `t` 0,3 jaro s rozkvetlými korunami a okvětními lístky ve vzduchu, pak léto, od 0,55 podzim se zlatým listím. Mění se listnáče, keře a odstín trávy, jehličnany a palmy ne. Listí se v modelu značí `leaf: true`.
- Rostliny kreslí `Flora.tsx`: jen ty v záběru a vzdálené jednodušším tvarem.

Čas dne se plynule prolíná podle postupu sledovaného hráče `t` (0 start, 1 důchod):

|  `t` | Hodina | Výška slunce | Barva slunce | Obloha    |
| ---: | :----- | -----------: | :----------- | :-------- |
| 0,00 | 7:00 | 34° | `#FFD9A6` | `#4F9BE8`, opar `#F8DFC6` |
| 0,25 | 10:00 | 43° | `#FFF0D2` | `#2F8BEA`, opar `#CBE6FA` |
| 0,50 | 13:00 | 56° | `#FFF5DE` | `#2380EA`, opar `#C3E3FB` |
| 0,75 | 16:30 | 34° | `#FFD592` | `#4590E4`, opar `#F6E0BD` |
| 1,00 | 19:30 | 15° | `#FF9A5C` | `#5470C8`, opar `#FFB084` |

Přehled mapy má vždy světlo 13:00. V párty režimu se bere průměr `t` aktivních hráčů. Změna nikdy netrvá méně než 1,5 s. Slunce vychází na východě (+x) a zapadá na západě (-x) nad mořem.

## 5. 3D mapa

### Souřadnice a měřítko

`x` na východ, `z` na jih, `y` nahoru. Mapa zabírá přibližně 280 × 220 jednotek. Auto je dlouhé 1,45 a široké 0,7 (plánovač jízdy počítá s 0,75). Přízemní domek má výšku asi 2, věž nejvýš 18.

```text
 z=30                                              FAMILY (předměstí)
                          CITY2 (finanční)        .-----------.
                        .-------------.          /             \
      UNI              /               \--ROUTE-<               \
   .-------.          |                          \    URBAN     /
  /         \      CITY1                          '-. (techpark)>--.
START-COURSE-+----. (centrum)                        '---------'    \
  \___JOB___/      '--'                                             MID
                                                          WORK ___ /
 moře                                                   .-----' LEARNING
 .-- most --- COAST ----.          .-----.            .-'---STUDY--'
 z=170   záliv            \       ( jezero \----------< SECOND_ROUTE
 |  ISLAND (ostrov) .-.   \        '----.   LAKE       \----.
 |  důchod --------'  |  COUNTRY          \                   WIND (větrná farma)
 z=230 --------------'      '-------------+--- CELEBRATION --'
 x=0                                                                x=260
```

Trasa končí na jihozápadě na ostrově, na dohled od startu: přes záliv je vidět celé město, kde cesta začala.

**Ostrov** `ISLAND` leží ve volném moři, takže delší trasa nezvětšila záběr celé mapy. Vede na něj nízký obloukový most; vysoké pylony a lana kameře zakrývaly auto. Dominantou je hotel ve tvaru plachty na severním břehu, kde nestojí před žádným políčkem, a přístav s jachtami v zálivu (`world/island.ts`).

#### Druhá půlka života

Hra má jednu délku a jednu mapu (rozhodnutí uživatele 23. 12. 2026). Za krátkým `CROSS` se cesta podruhé rozdělí a obě větve se sejdou na louce, kde začíná `COUNTRY`.

- **Jezerní kraj** `LAKE` (západní oblouk): jezero s molem a loďkami, dřevěné chaty, tábořiště.
- **Větrná farma** `WIND` (východní oblouk): velké větrné turbíny, solární pole, výzkumná stanice s kopulí. Stožár smí před silnicí stát jen mezi políčky, aby nezakryl auto (hlídá test).
- **Oslava**: louka se stanem, slunečníky a girlandou s praporky mezi oběma cestami.
- Železnice vede východně od farmy a břeh ustupuje na jihovýchod.
- **Společné cíle** jsou tři piktogramy v barvě pilíře vedle čísla kola; klepnutí ukáže podmínku a kdo ji splnil. Splněný cíl má u piktogramu fajfku. Pod cíli jsou **ceny na konci hry**: v čem, za kolik a kdo teď vede; na štítku má vedoucí hráč nad ikonou zlatou korunku (`game/prizes.ts`). Na telefonu jsou na obrazovce čekání i s vlastním pokrokem.

### Silnice jako křivky

Každý úsek je `CatmullRomCurve3` typu `centripetal` s těmito body `[x, z]`:

| Úsek      | Políček | Řídicí body                                                          |
| :-------- | ------: | :------------------------------------------------------------------- |
| `JOB`     |      10 | [14,120] [30,138] [54,139] [74,120]                                  |
| `COURSE`  |      10 | [14,120] [34,116] [54,116] [74,120]                                  |
| `UNI`     |      14 | [14,120] [10,94] [32,80] [60,86] [74,120]                            |
| `CITY1`   |      20 | [74,120] [96,126] [114,114] [110,92] [92,78] [94,58] [112,46]        |
| `CITY2`   |      11 | [112,46] [134,38] [154,46] [164,66]                                  |
| `FAMILY`  |      19 | [164,66] [176,44] [198,30] [222,30] [238,46] [236,66] [226,84]       |
| `URBAN`   |      19 | [164,66] [150,84] [148,104] [164,119] [186,116] [202,100] [226,84]   |
| `MID`     |       9 | [226,84] [246,92] [256,110] [250,130]                                |
| `STUDY`   |       8 | [250,130] [257,146] [244,158] [228,161] [212,152]                    |
| `WORK`    |       5 | [250,130] [232,136] [212,152]                                        |
| `CROSS` | 3 | [212,152] [205,161] [205,174] |
| `LAKE` | 24 | [205,174] [199,184] [187,188.5] [176,179] [166,160] [150,154] [137,166] [138,184] [152,195] [172,198] [185,208] [186,224] |
| `WIND` | 24 | [205,174] [212,184] [226,190] [244,184] [259,192] [262,208] [252,222] [236,225] [220,219] [204,226] [186,224] |
| `COUNTRY` | 21 | [186,224] [168,229] [150,220] [136,208] [123,196] [119,180] [116,164] [102,152] [86,158] |
| `COAST`   |      13 | [86,158] [66,166] [44,160] [24,166] [6,162]                          |
| `ISLAND`  |      32 | [6,162] [-5,166] [-9,177] [-8,192] [0,207] [3,222] [15,234] [36,239] [58,236] [76,238] [92,232] [94,217] [80,208] [68,209] [56,215] [40,219] [26,214] |

Tyto body jsou spočítané: rozteč políček vychází 6,2 až 9 jednotek, nejmenší poloměr zatáčky 6 a úseky, které na sebe nenavazují, mají mezi osami víc než 13 jednotek. Test rozvržení hlídá rozteč 6 až 9, poloměr nejméně 6 a odstup nejméně 12.

Středy políček leží na křivce ve stejné vzdálenosti podle délky oblouku. Poslední políčko úseku je na jeho konci. Uzel `START` leží v [14,120].

### Průřez silnice a místa pro 8 aut

```text
   parkování 1,6 | jízdní pruhy 2 x 1,2 | parkování 1,6      celkem 5,6
   [1][3][5][7]      -->        -->       [2][4][6][8]
```

- Na každém políčku je 8 kolmých stání: 4 vlevo, 4 vpravo, každé široké 1,0 a hluboké 1,6. Řada zabere 4 jednotky, políčko má nejméně 6.
- Každý hráč má **pevné stání podle svého místa**. Kolize stojících aut proto nemůže nastat.
- Jízdní pruhy zůstávají vždy volné. Deska políčka s ikonou leží v nich, auta ji nezakrývají.
- V komorním režimu se kreslí jen potřebná stání, geometrie se nemění.

- Deska je kulatá s bílým lemem, `STOP` má červený osmiúhelník. V přehledu mapy se desky zvětší 1,5krát, aby ikony zůstaly čitelné.
- Auta jsou otevřená, posádka je proto vidět i shora. Kreslí se 1,14krát větší, než počítá plánovač.

### Pohyb aut

1. Výjezd ze stání do pruhu 0,35 s, jízda, zajetí do stání 0,35 s.
2. Rychlost 14 jednotek/s s rozjezdem a brzděním, celá jízda 1,2 až 4 s. Při delší dráze se rychlost zvýší.
3. Při průjezdu `PAYDAY` auto nezastaví, jen nad ním vyskočí částka.
4. **Simultánní jízda:** lichá místa jedou levým pruhem, sudá pravým. V každém pruhu vyjíždí první to auto, které je nejdál, další po 250 ms. Plánovač předem spočítá časy a drží mezi auty v pruhu odstup nejméně 2 jednotky; hrozí-li menší, zpozdí start zadního.
5. Plánovač je čistá funkce `planMoves(moves) -> timelines`. Test vzorkuje 1000 náhodných kol po 50 ms a ověřuje, že se obrysy aut nikdy neprotnou.
6. Kola se točí, karoserie se v zatáčce naklání nejvýš o 3°. Cestující jsou vidět jako jednoduché figurky.

### Budovy

- Stavby generuje pevný seed. Nesmějí zasahovat blíž než 5 jednotek od osy silnice.
- Mezi kamerou a silnicí stojí jen nízké stavby (do výšky 3), vysoké jsou na odvrácené straně.
- Hrany budov a vozidel mají zkosení 0,03 až 0,08 jednotky, aby zachytily světlo. Ostrá krychle bez detailu je jen dočasná náhrada.
- Každá stavba má aspoň tři úrovně tvaru: hmota, členění (okna, římsa, střecha), drobnost (komín, markýza, anténa).
- Hmota a členění se kreslí vždy (`Building.draw`), drobnosti jen do 48 jednotek od kamery (`Building.detail`, tvary v `facades.ts`). Leží v blocích 32 × 32 a nevrhají stín.
- Stromy mají tři tvary: do 42, do 95 a dál (`plants.ts`). Koruna je z několika shluků, ne z jedné koule.
- Koupený dům hráče se objeví jako stavba s vlajkou v barvě hráče u políčka, kde ho koupil. Renovace je na něm vidět: panely, zahrada, nebo prosklená pracovna.

### Živé město

Mapa nesmí působit jako nehybná maketa. Všechno se počítá ve vertex shaderu nebo instancovaně, bez nových světel.

| Prvek                                                   | Kde                                | Nízká kvalita        |
| :------------------------------------------------------ | :--------------------------------- | :------------------- |
| stromy a pole se vlní ve větru                          | všude                              | stojí                |
| voda s pomalými vlnami, pěnou u břehu a odleskem slunce | pobřeží                            | jednobarevná s pěnou |
| tramvaj, vlak, větrník, loď u mola                      | centrum, příměstí, venkov, pobřeží | tramvaj a větrník    |
| chodci a ptáci                                          | kampus, centrum, pobřeží           | vypnuto              |
| stíny mraků plynoucí po krajině                         | celá mapa                          | vypnuto              |
| okna a lampy se rozsvěcují při `t` nad 0,85             | celá mapa                          | ano                  |

#### Růst města

Kraj na začátku hry není hotový. Co v něm přibude, určují životy hráčů (`client/growth.ts`); scéna dostane jen hotové stupně (`stage/growth.ts`). Nic se nikdy nezbourá.

| Co roste                          | Podle čeho                                                                  | Stupně |
| :-------------------------------- | :-------------------------------------------------------------------------- | :----- |
| domy ve čtvrti                    | průměrný postup životem a volby, které ke čtvrti patří (tituly, děti, domy) | 2      |
| věž ve finanční čtvrti            | průměrné bohatství                                                          | 4      |
| ruské kolo u pobřeží              | průměrné štěstí                                                             | 4      |
| hvězdárna nad kampusem            | průměrné znalosti                                                           | 4      |

Dokud na místě domu ve čtvrti nic nestojí, je tam zahrádka nebo připravené staveniště; leží uvnitř půdorysu, takže je hotový dům schová.

Prázdná parcela má ohradu a ceduli v barvě pilíře, rozestavěná stavba jeřáb. Meze jsou odladěné podle simulace tak, aby poslední stupeň dokončila jen úspěšná parta.

Auta obyvatel jezdí v každé druhé vedlejší ulici a zastaví před chodníkem. Chodci mají na své trase čtyři cíle a u každého se zastaví čelem k domům.

Pohyb v okolí je vždy pomalejší a méně sytý než auta hráčů. Okolní provoz nikdy nejezdí po herní silnici.

### Úrovně kvality

Hra začne podle grafické karty na `medium` nebo `high`, 5 s měří rychlost a pod 45 snímků za sekundu přejde o stupeň níž. Je-li rychlost mezi 45 a 56 snímky, ubere jen rozlišení 3D scény na 85 %, nejvýš na 75 %; texty zůstanou ostré. Když to nepomůže, brzdí displej (televize s 50 Hz) a rozlišení se vrátí. Volba hráče má přednost.

| Úroveň   | Pro koho                  | Vykreslení                                                                  |
| :------- | :------------------------ | :-------------------------------------------------------------------------- |
| `high`   | samostatná grafická karta | zastínění koutů N8AO, SMAA, vinětace, stíny 4096                            |
| `medium` | integrovaná grafika       | přímé vykreslení s vyhlazením hran, stíny 1536, stejná scéna                |
| `low`    | starý telefon             | rozlišení 0,75, stíny 1024, bez chodců, ptáků, trávy a drobností u chodníku |

Zastínění koutů stojí na integrované grafice přes 30 ms na snímek. Paty staveb jsou proto ztmavené přímo v barvách vrcholů a `medium` vypadá téměř stejně.

## 6. Kamera

Perspektivní, zorný úhel 35°. Stavy řídí jediný `CameraDirector` podle fáze hry, komponenty kamerou samy nehýbou.

| Stav       | Kdy                                           | Chování                                                                                        |
| :--------- | :-------------------------------------------- | :--------------------------------------------------------------------------------------------- |
| `OVERVIEW` | lobby, začátek kola v párty režimu, klávesa M | celá mapa, sklon 55°, dopočítá vzdálenost podle poměru stran s okrajem 6 %                     |
| `FOLLOW`   | tah jednoho hráče                             | nízko za autem, vzdálenost 21, za jízdy 25, sklon od 21°, pohled zvednutý k obzoru             |
| `MEET`     | příprava hry                                  | zblízka hráč, který si vybírá nebo právě vybral, pomalý oblouk                                 |
| `GROUP`    | simultánní pohyb                              | rámuje všechna jedoucí auta; je-li potřebný záběr větší než 140 jednotek, přejde do `OVERVIEW` |
| `JUNCTION` | rozhodnutí na zastávce s volbou trasy         | sklon 42°, obě větve v záběru, na nich ukazatele                                              |
| `TILE`     | vyhodnocení políčka                           | přiblížení na 19, sklon od 26°, políčko v levé třetině, vpravo je cedule                                     |
| `DICE`     | než hráč na tahu hodí a než kostky dopadnou   | přelet do arény uprostřed mapy, stůl mezi panelem majetku a kartou; po výsledku zpět k autu    |
| `WHEEL`    | loterie a rozstřel                            | scéna zůstává, kolo štěstí se vysune s kartou                                                  |
| `FINISH`   | vyhlášení                                     | cíl na ostrově při západu slunce, pomalý oblouk; za ním hotel, most a město                                                       |

Pravidla:

- Přechod trvá 0,6 až 1,2 s, přes tlumenou pružinu bez překmitu. Kamera nikdy neklesne pod sklon 14°. Přejezd delší než 24 jednotek vede obloukem nad mapou.
- **Auto na tahu nesmí nic zakrýt.** `sight.ts` spočítá z půdorysů a výšek staveb nejnižší sklon, ze kterého je auto vidět, a kamera se nad překážku zvedne včas podle trasy jízdy. Test projde všechna stání na mapě.
- Stromy blíž než 10 jednotek od kamery se složí k zemi, aby nezakryly popředí.
- Hráč smí v `OVERVIEW` a `FOLLOW` přiblížit a otočit pohled. Po 4 s nečinnosti nebo s další událostí se kamera vrátí.
- Při `prefers-reduced-motion` se místo přejezdu použije prolnutí 200 ms.
- Sledované auto musí být v každém stavu kromě `OVERVIEW` větší než 60 px na výšku při 1080p.
- Kamera se dívá stále zhruba od jihu, natočí se nejvýš o 20°. Ikony proto nikdy nejsou vzhůru nohama a mapa působí jako jedno diorama.
- V `OVERVIEW` má každé auto štítek stálé velikosti s číslem a tvarem hráče. Překrývající se štítky se seskupí do sloupku.

## 7. Uživatelské rozhraní

### Společné prvky

| Prvek          | Popis                                                                                         |
| :------------- | :-------------------------------------------------------------------------------------------- |
| `Sign`         | skleněná karta: znak v barvě tématu, nadpis, pod ním volby; poloměr 28 |
| `Gantry`       | dvě cesty vedle sebe pro volbu trasy; šipky míří tam, kam cesta opravdu vede   |
| `ChoiceButton` | světlá dlaždice na skle. Vlevo znak, text volby, dopady v kapslích (ikona, znaménko, číslo): zisk je plný, cena jen obrys. Vybraná má modrý kroužek a záři |
| `Stat`         | ikona oblasti, číslo, u vedoucího hráče korunka; změna se na 1,2 s ukáže vedle čísla se znaménkem                         |
| `PlayerPlate`  | štítek hráče: jeho postava na pruhu v jeho barvě, tvar s číslem, jméno, hodnoty |
| `PlayerFace`   | portrét postavy na barvě hráče, v rohu tvar s číslem; záhlaví telefonu, lobby, výsledky a příběhy |
| `LookPicker`   | výběr postavy, auta a barvy ve třech záložkách se stejnou výškou; na telefonu má nahoře náhled, na počítači je náhledem scéna |
| `DayArc`       | oblouk slunce od rána do večera, na něm značky hráčů; ukazuje postup životem                  |
| `Timer`        | ubývající linka na okraji cedule; posledních 5 s i číslo                                      |
| `ThrowButton`  | podržením roste výplň zleva, puštění hodí: zlehka, normálně, vší silou; klepnutí je normální hod |
| `FlatDice`     | dvě zaoblené kostky v barvě hráče (`ui/dice/`, vlastní shader bez Three.js); po dopadu ploché vedle součtu |
| `Segmented`    | přepínač: prohlubeň a v ní bílá kapsle s vybranou možností; zapnuto a vypnuto je `.switch` |
| `Wheel`        | kolo 1 až 10 ze světlého skla; loterie, povýšení, dítě a důchod. Svítí jen dílky, na kterých záleží: v loterii barvou sázejícího hráče, jinde modře. Zhaslá čísla ztmavnou. Točí se tlačítkem uprostřed, mezerníkem i tažením |

Tlačítka jsou kapsle, při stisku se pružně zmenší. Modré tlačítko (`key-main`) je na obrazovce nejvýš jedno: hlavní krok. Poloměry: karta 28, volba 17, štítek hráče 18, tlačítko plná kapsle.

### Hlavní obrazovka (TV, PC)

```text
+------------------------------------------------------------------+
|  DayArc: ráno ----o--o-----------o------------- večer    kolo 8  |
|                                                                  |
|                                              +----------------+  |
|                                              |  Sign          |  |
|             3D scéna                         |  Letní festival|  |
|                                              |  [volba A]     |  |
|                                              |  [volba B]     |  |
|                                              +----------------+  |
|                                                                  |
|  [1 Ema 240K 12 9] [2 Jan ...] [3 ...] [4 ...]     Technol. skok |
+------------------------------------------------------------------+
```

Strom rolí shora dolů:

1. Horní pruh: `DayArc`, číslo kola.
2. Scéna.
3. Cedule vpravo, jen když se něco děje. Při hře s mobily volby pouze ukazuje, při lokální hře jsou to tlačítka.
4. Spodní řada `PlayerPlate` (2 až 8). Štítek je tmavý, hráč na tahu má zlatý obrys. Třetí řádek říká profesi s úrovní, počet domů a spolucestujících. Od 5 hráčů se zkrátí na tvar, jméno, domy s rodinou a tři čísla, ve dvou řadách po čtyřech.
5. Vlevo nahoře `AssetPanel`: co má hráč na tahu (na vlastním zařízení jeho majitel). Práce a plat, kolik políček chybí do výplaty, každý dům s cenou, rodina, dluhy a celkové jmění. Klepnutí otevře celý život; na mobilu je týž panel nahoře na kartě Život.
6. Vpravo dole aktivní trend s počtem zbývajících kol.

V párty fázi `RESOLVE` se místo jedné cedule ukáže přehled všech hráčů: kdo ještě vybírá a kdo je hotový. Obsah tajných voleb se nezobrazuje.

### Mobilní ovladač

Na výšku, ovladatelný jedním palcem, bez 3D scény. Vždy jedna věc na obrazovce.

Pod záhlavím je na všech záložkách **stálá lišta** (`TurnBar`):

- **Hraje někdo jiný:** tmavá lišta, odznak a jméno hráče na tahu, kolik hráčů je před majitelem telefonu a pořadí dalších hráčů; vlastní odznak je v něm zvýrazněný.
- **Jsi na tahu** nebo **Čeká se na tebe** (souboj, projekt, dražba v cizím tahu): lišta je modrá a pulzuje, dokud hráč neodpoví.

**Signál** (`TurnSignal`): na začátku vlastního tahu se celý displej na 1,5 s přebarví barvou hráče s nápisem „Jsi na tahu". K tomu zazvoní tři tóny a dvě dlouhé vibrace; bez odpovědi se zvuk po 12 s zopakuje. Klepnutí signálem projde, hrát jde hned. V cizím tahu stačí lišta, zvuk a vibrace. Zvuk i vibrace vypíná reproduktor v záhlaví.

Kdo zrovna nehraje, vidí jednou větou, co se právě děje na televizi (`describeActivity`), a pod tím, co čeká jeho: nejbližší výplatu a zastávku, pozici se šancí na povýšení a pokrok k tajnému snu. Pokrok je jen proužek bez názvu a čísla, na telefon může někdo nahlédnout.

```text
+----------------------+   +----------------------+   +----------------------+
| (1) Ema              |   | (1) Ema              |   | (1) Ema              |
| 240K   12   9   ooo  |   | 240K   12   9   ooo  |   | 240K   12   9   oo   |
|== Jsi na tahu ==== >>|   |== Jsi na tahu ==== >>|   |== Jsi na tahu ==== >>|
|                      |   | Padlo 6              |   | Letní festival       |
|     [ kostky ]       |   |                      |   |                      |
|                      |   | [5] Výdaje           |   | [ Koupit lístek    ] |
| Tempo: plné nasazení |   | [6] Akce             |   | [ -20K  +3 odpoč.  ] |
| [ Upravit ]          |   | [7] Výplatní den     |   |                      |
|                      |   | [ Hodit znovu ]      |   | [ Prodávat tam     ] |
| [ Hodit kostkami   ] |   | [ Jet o 6 políček  ] |   | [ +35K             ] |
|----------------------|   |----------------------|   |----------------------|
| Hra  Můj život  Cíle |   | Hra  Můj život  Cíle |   | Hra  Můj život  Cíle |
+----------------------+   +----------------------+   +----------------------+
```

Strom rolí: záhlaví s hodnotami a žetony, tělo podle aktuálního `Decision`, tlačítko akce dole, spodní přepínač.

- **Hra:** aktuální rozhodnutí, nebo čekání.
- **Můj život:** profese a plat, dluhy, domy, rodina, koníček, rys. Prázdné položky říkají, jak je získat, například „Zatím bez koníčku. Nabídne ti ho akční karta."
- **Cíle:** sen je zakrytý, odkryje se podržením a ukazuje postup; pod ním společné cíle a ceny na konci hry.

Dotykové plochy mají nejméně 48 × 48 px s mezerou 8. Kostky se hodí tahem i tlačítkem. Záhlaví, lišta tahu i spodní záložky jsou plovoucí skleněné desky na pozadí v barvě hráče. Další otázku uprostřed vlastního tahu ohlásí jen krátká vibrace. Obrazovka nezhasíná, pokud to prohlížeč dovolí (Wake Lock).

### Další obrazovky

| Obrazovka       | Role shora dolů                                                                                  |
| :-------------- | :----------------------------------------------------------------------------------------------- |
| Úvod            | živý záběr mapy, název, „Nová hra", „Připojit se kódem"                                          |
| Lobby na TV     | QR kód, čitelný kód a adresa, seznam hráčů, nastavení hry, „Začít hru"                           |
| Lobby na mobilu | jméno, náhled, výběr postavy, auta a barvy (obsazené barvy mají zámek), „Jsem připraven/a" |
| Vzhled hráče na počítači | klepnutí na portrét v lobby otevře `LookPicker`; auto stojí samo a kamera (`SHOWCASE`) na něj hledí zblízka zepředu |
| Příprava        | výběr snu, startovní cesty, oboru, profese; každý krok jedna cedule                              |
| Výsledky        | postupné odkrývání: majetek, láska, odpočinek, znalosti, ceny a cíle, sny, pořadí, potom časová osa života každého hráče |

### Stavy, které musí mít každá obrazovka

| Stav                         | Co ukázat                                                                    |
| :--------------------------- | :--------------------------------------------------------------------------- |
| Načítání                     | obrys obsahu, po 3 s text „Načítám mapu"                                     |
| Čekání na ostatní            | kdo ještě vybírá                                                             |
| Ztracené spojení             | „Spojení vypadlo. Připojuji znovu." a stav hry zůstane viditelný             |
| Hraje bot                    | „Teď za tebe hraje bot." a tlačítko „Převzít řízení"                         |
| Neplatný kód                 | „Místnost ABCDE neexistuje. Zkontroluj kód na hlavní obrazovce."             |
| Plná nebo rozehraná místnost | co se děje a možnost sledovat                                                |
| Chybějící WebGL              | „Tento prohlížeč neumí 3D zobrazení." a možnost použít zařízení jako ovladač |

### Texty

Rozhraní mluví devíti jazyky, jazyk se volí na úvodu a na mobilu zvlášť pro každého hráče. Výchozí je jazyk prohlížeče, jinak čeština. Každá obrazovka se musí vejít ve všech jazycích. Všude tyká, používá krátké věty a slovesa. Tlačítko říká, co se stane: „Koupit za 160K", ne „Potvrdit". Peníze se píší `160K`, záporné `-20K`. Texty se rodově vyhýbají minulému času („Povýšení: úroveň 3").

**Jazyky:** čeština (vzor), angličtina, ukrajinština, němčina, francouzština, slovenština, polština, italština a španělština. Čeština je v balíčku vždy, ostatní se stahují až po zvolení; jazyk se vybírá v úvodu a v nabídce. Klíče, parametry, čísla a abecedu hlídá `i18n.test.ts`.

**Názvosloví**, stejné ve všech jazycích: políčko (jedno pole) není zastávka (povinné zastavení). Výplata je událost, plat částka zaměstnance, tržby totéž u firmy. Pozice je stupeň v profesi, praxe počet výplat na ní. Obor je studijní směr, profese zaměstnání. Diplom dává kurz, univerzita i doktorát, titul jen univerzita. Bank je výhra v loterii, banka půjčuje. Jmění je hotovost a domy minus půjčky. Dvojice je tým, partner manžel nebo manželka. Kolo je tah všech, kolo štěstí se točí.

### Přístupnost

- Kontrast textu nejméně 4,5 : 1, velkého 3 : 1.
- Ovládání klávesnicí: mezerník hází, čísla 1 až 4 vybírají volbu, Tab prochází, viditelný obrys 3 px.
- Po volbě přejde zaměření na nadpis nové karty, ne na začátek stránky. Zprávy ohlásí čtečka sama.
- Dotykový cíl má aspoň 44 px (`touch`).
- Každý snímek z `pnpm shots`, `pnpm online` a `pnpm rooms` projde kontrolou `audit.ts`: jména prvků, velikost cílů a kontrast. Celou partii klávesnicí odehraje `pnpm online tv 2 1 60 klavesnice`.
- Informace nikdy nenese jen barva nebo zvuk.
- `prefers-reduced-motion` vypne přejezdy kamery, náklon aut a let kostek i točení kola nahradí rychlým odkrytím.

## 8. Pohyb a zvuk

| Událost                                 |                              Délka |
| :-------------------------------------- | ---------------------------------: |
| Točení kola                             |        1,8 s, v párty režimu 1,2 s |
| Jízda                                   |                         1,2 až 4 s |
| Vysunutí cedule                         |                             0,25 s |
| Změna čísla                             |                              0,6 s |
| Povýšení, nový člen rodiny, splněný sen | 1,5 s, jediné „slavnostní" animace |
| Hod kostkami                            | 2 s let, 1,2 s na výsledek a návrat záběru |

**Kostky** mají stálé místo uprostřed mapy: arénu s hledištěm, vlajkami v barvách hráčů a tmavým stolem s mosaznou linkou (`world/arena.ts`). Poslední hod na stole zůstane ležet. Záběr tam přeletí už na začátku tahu, takže hod nezdrží. Let je simulace tuhých těles (`dice/physics.ts`): zaoblené rohy, tření, odrazy od dna, stěn a druhé kostky. Hra střídá 64 spočítaných hodů, všechny prochází test. Výsledek určuje engine: kostka se předem natočí tak, aby dopadla správnou stěnou nahoru. Zvuk zní přesně při nárazech ze simulace. Kostky mají vlastní světlo a spočítaný stín (`dice/studio.ts`), takže jsou čitelné i večer.

Výsledek kola určuje engine předem, animace k němu jen dojede. Slavnostní okamžik oslaví i mapa: konfety nad autem (povýšení, diplom, výhoda, důchod), srdíčka (nový člen rodiny) a ohňostroj nad pobřežím v závěru. Karta má zlatou medaili. Při omezeném pohybu zůstane jen medaile.

I běžný tah má drobný efekt, a každý něco říká. Deska, na kterou auto dojelo, vyšle kruh v barvě políčka a vyskočí z ní drobnosti podle druhu: mince, karty, domky, šipky, srdíčka, hvězdy, účtenky (`Landings.tsx`). Výplata se ozve i při průjezdu. Za jedoucím autem se zvedá lehký prach. Ve vzduchu poletuje vždy jen to, co patří k době: na jaře květy, v létě motýli, na konci léta krátká přeháňka, na podzim listí, za šera světlušky a reflektory aut (`air/`). Efekty vznikají na políčku vedle auta, takže auto ani ceduli nezakryjí.

**Zvuk.** Hraje společná obrazovka, mobil jen zazvoní hlavním motivem, když je jeho majitel na řadě (`sound/chime.ts`). Vše se skládá v prohlížeči (`apps/web/src/sound`), projekt proto neobsahuje zvukové soubory ani cizí licence.

| Chvíle | Zvuk |
| :----- | :--- |
| tlačítko, volba, otázka, nové kolo | tiché ťuknutí, dva tóny kalimby, dva tóny vibrafonu, hlavička motivu |
| hod, kolo štěstí, jízda | nárazy ze simulace, cvakání podle kolíků kola, motor laděný do hudby |
| zisk, výplata, radost, znalost, ztráta | cinknutí, hrst mincí, vibrafon, jiskra, tři tóny dolů |
| dům, oprava | kladivo a zvonek u dveří, kratší klepání a lesk |
| dítě, svatba, mazlíček | hrací strojek, zvony a harfa, poskoky a hvízdnutí |
| povýšení, diplom, cíl nebo rys | žestě, slavnostní průvod, medaile |
| loterie, souboj, důchod | sprška mincí, dvě rány a žestě, zpomalený motiv |
| trend, poslední kola, konec | znělka, věžní hodiny, celý motiv s ohňostrojem |

Hudba má jeden hlavní motiv (mi re mi sol, do la sol) a každá čtvrť ho hraje po svém: vlastní tónina, tempo, nástroje a druhý díl (`themes.ts`). Po osmi taktech melodie následují čtyři takty oddechu, aby neunavila. Skladba se mění na konci dvojtaktí, nejdřív po čtyřech taktech, a po návratu pokračuje další frází. Zvuky ladí do tóniny hrající hudby a velkým chvílím hudba ustoupí. Hraje-li víc zpráv najednou, ozve se jen nejdůležitější.

Takty míchá worker (`studio.worker.ts`), scénu proto nezdrží; bez něj hudba mlčí a zvuky hrají dál. Špička všeho dohromady zůstává pod -1 dBFS. Výchozí hlasitost je 80 % pro zvuky a 40 % pro hudbu, ztlumení je jedno klepnutí v horní liště. Ukázky k poslechu vyrobí `pnpm sounds`.

## 9. 3D modely a jejich výměna

### Složky

```text
apps/web/
  public/models/
    vehicles/   ev.glb  wagon.glb  van.glb  coupe.glb  scooter.glb
    buildings/  campus/  center/  finance/  suburb/  techpark/  outskirts/  country/  coast/
    houses/     <houseId>.glb
    props/      tree.glb  lamp.glb  sign.glb
  src/assets3d/
    manifest.ts        jediné místo, kde se mění zdroj modelu
    Model.tsx          <Model id="vehicle.ev" ... /> a načítání souborů
  src/scene/vehicles/vehicles.ts   procedurální vozidla
```

### Rozhraní

```ts
export type AssetId = `vehicle.${VehicleKind}`;   // další rodiny přibudou s domy hráčů

export type AssetSource =
  | { kind: 'procedural' }
  | { kind: 'glb'; url: string; scale?: number; rotationY?: number; yOffset?: number };

export interface AssetSpec {
  source: AssetSource;
  build: (params: ProceduralParams) => Object3D;      // náhrada, kterou má každý model
  size: readonly [x: number, y: number, z: number];   // závazný obal
  tintMaterial?: string;                              // materiál přebarvený barvou hráče
}

export const manifest: Readonly<Record<AssetId, AssetSpec>>;
```

### Smlouva pro každý model

- 1 jednotka = 1 jednotka scény, střed na zemi v počátku, přední strana míří do -Z.
- Model se vejde do `size` s odchylkou 5 %.
- Vozidlo má materiál `Body` (přebarvuje se). Posádku přidává scéna. Kola jsou uzly `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR`; skútr má `Wheel_F` a `Wheel_R`.
- Limity: vozidlo 3 tisíce trojúhelníků, budova 1,5 tisíce, dům hráče 4 tisíce. Nad 200 KB komprese Meshopt. Barvy jsou ve vrcholech, textury hra zatím nenačítá.
- Selže-li načtení `.glb`, `<Model>` použije procedurální verzi a zapíše varování. Hra se nikdy nezastaví kvůli modelu.

### Jak vyměnit model

1. Ulož soubor do `apps/web/public/models/vehicles/` a připiš řádek s autorem a licencí do `public/models/LICENSES.md`.
2. V `manifest.ts` změň `source` jediného záznamu na `{ kind: 'glb', url: '/models/vehicles/<soubor>.glb' }`. Nesedí-li měřítko nebo směr, pomůžou `scale`, `rotationY` a `yOffset`.
3. Spusť `pnpm assets:check`. Vypíše všechny odchylky najednou: rozměr, střed, kontakt se zemí, chybějící kola a materiál, trojúhelníky, textury a chybějící licenci. Běží i v CI.
4. Soubor nad 200 KB zmenši: `pnpm dlx @gltf-transform/cli meshopt vstup.glb vystup.glb`.
5. Otevři snímek `pnpm shots vehicles`.
6. Spusť `pnpm portraits`, ať má nový model i obrázek v rozhraní.

Jedenáct aut jsou skutečné modely. Vyrábí je `pnpm assets:build` z `tools/assets/src/fleet.ts`, jsou tedy celé naše. Skútr s vozíkem skládá přímo hra.

## 10. Kontrola vzhledu

Po každé změně 3D nebo UI se pořídí snímky a architekt je projde podle tohoto seznamu:

1. Je auto na tahu na první pohled jasné?
2. Stojí všechna auta na silnici, ve stáních, bez průniku a vznášení?
3. Dají se přečíst ikony nejbližších 5 políček?
4. Nezakrývá budova silnici ani cedule auto?
5. Mají stíny správný směr a nejsou černé?
6. Je text čitelný ve zmenšenině 480 px na šířku? To odpovídá pohledu z gauče.
7. Vejde se nejdelší český text bez oříznutí?
8. Odpovídají barvy tokenům?
9. **Je to hezké?** Má záběr jasný střed zájmu, popředí a pozadí? Nejsou v něm prázdné plochy, hrubé krychle nebo opakující se vzor? Obstál by jako titulní obrázek? Pokud ne, úkol není hotový.

| Povinný scénář                                            | Rozlišení          |
| :-------------------------------------------------------- | :----------------- |
| `overview-8`: celá mapa, 8 aut                            | 1920×1080          |
| `same-tile-8`: 8 aut na jednom políčku                    | 1920×1080          |
| `follow-morning`, `follow-evening`                        | 1920×1080          |
| `junction-route`                                          | 1920×1080          |
| `tile-action` s nejdelší kartou                           | 1920×1080          |
| `table-party-resolve`                                     | 1920×1080          |
| `controller-spin`, `controller-choice`, `controller-life` | 390×844            |
| `lobby-table`, `lobby-controller`, `results`              | 1920×1080, 390×844 |
