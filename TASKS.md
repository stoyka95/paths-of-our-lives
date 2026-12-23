# TASKS.md: backlog

## Jak s tímto souborem pracovat

- Pracuje se vždy na jednom úkolu, shora dolů. Úkol smí začít, až jsou hotové úkoly v řádku „Závisí".
- Hotovo znamená splněné **DoD** daného úkolu a společný checklist z `CLAUDE.md`.
- Číslo úkolu je jen název. Platí pořadí v souboru.
- Nápady mimo zadání patří do `PROGRESS.md`, část Nápady, ne do kódu.
- Na konci každé fáze je kontrolní bod (KB). Po něm se čeká na souhlas uživatele.

Značky řešitele: **[A]** architekt (hlavní model), **[S]** Sonnet, **[H]** Haiku.
Odkaz `R 7` znamená kapitolu 7 v `RULES.md`, `D` je `DESIGN.md`, `AR` je `ARCHITECTURE.md`.

---

## Fáze 0: Základ projektu

- [x] **T0.1 [A] Repozitář a workspaces.** `git init`, `.gitignore`, `.editorconfig`, `.nvmrc`, pnpm workspaces, `tsconfig.base.json` se `strict`, `noUncheckedIndexedAccess` a `exactOptionalPropertyTypes`, prázdné balíčky podle AR 3.
  - DoD: `pnpm install` a `pnpm typecheck` skončí bez chyby na čistém klonu.
- [x] **T0.2 [S] Biome.** Formát, lint, zákaz `any`, zákaz importů proti směru závislostí z AR 3. Závisí: T0.1.
  - DoD: `pnpm lint` projde; dočasný `import 'three'` v `packages/engine` lint shodí (vyzkoušet a vrátit).
- [x] **T0.3 [S] Vitest.** Konfigurace pro všechny balíčky, `fast-check`. Závisí: T0.1.
  - DoD: `pnpm test` spustí aspoň jeden skutečný test v `engine`, `content` i `server`.
- [x] **T0.4 [S] Kostra webu.** Vite, React, Tailwind 4 s tokeny z D 2 a D 3, písmo Overpass, prázdné adresy z AR 6, čeština a angličtina podle AR 4. Závisí: T0.1.
  - DoD: `pnpm dev` zobrazí úvod; „Příliš žluťoučký kůň" se vykreslí písmem Overpass (ověřeno snímkem).
- [x] **T0.5 [A] Zkušební 3D scéna.** `/dev/scene` s plochou, krychlí, sluncem, stínem a `window.__sceneReady`. Závisí: T0.4.
  - DoD: scéna běží v prohlížeči bez chyb v konzoli.
- [x] **T0.6 [A] Skript na snímky.** `pnpm shots [scénář]` podle AR 8: Playwright, softwarové WebGL, zmrazený čas, složka `shots/`. Závisí: T0.5.
  - DoD: vznikne PNG 1920×1080 i 390×844; skript skončí chybou při chybě v konzoli nebo jednobarevném plátně (vyzkoušet na schválně rozbité scéně).
- [x] **T0.7 [S] Kostra serveru.** Socket.IO, `GET /health`, web i server spouští `pnpm dev`. Závisí: T0.4.
  - DoD: test se připojí klientem a dostane potvrzení na `ping`.
- [x] **T0.8 [S] Společná kontrola a CI.** `pnpm check` = typy, lint, testy. GitHub Actions spouští totéž. Závisí: T0.2, T0.3, T0.7.
  - DoD: `pnpm check` projde lokálně; po založení repozitáře projde i CI.
- [x] **KB0.** Ukázat strukturu, snímek zkušební scény a výsledek `pnpm check`.

---

## Fáze 1: Herní jádro

Obsah v této fázi: **startovní sada** (4 profese na obor, aby v komorním režimu vyšla na každého, 4 domy, 8 karet Volba, 2 projekty, všechny výdaje, sny `threejobs`, `twodegrees`, `fullhouse`). Zbytek doplní fáze 4.

- [x] **T1.1 [A] Typy enginu.** Všechny modely z AR 4. Závisí: KB0.
  - DoD: typy se zkompilují, `index.ts` vyváží jen veřejné rozhraní.
- [x] **T1.2 [S] Peníze a náhoda.** `pct`, `sfc32`, oddělené proudy, `spin()`. Závisí: T1.1.
  - DoD: testy `pct` včetně hranic zaokrouhlení; 100 000 hodů, každé číslo 9,5 až 10,5 %; stejný seed dá stejnou řadu.
- [x] **T1.3 [S] Startovní obsah.** Data startovní sady a úseky mapy z R 3. Závisí: T1.1.
  - DoD: test jedinečných id a shody čísel s tabulkami v `RULES.md`.
- [x] **T1.4 [S] Stavba grafu.** Sestavení `Board` z úseků, křižovatky, turbo varianta. Závisí: T1.3.
  - DoD: 159 políček a `START`; nejkratší cesta 108, nejdelší 115; každé políčko vede do cíle.
- [x] **T1.5 [A] Kostra automatu.** Fáze z R 4, `apply`, `Decision`, `TIMEOUT`, dávky pro oba režimy, rozhodnutí zatím prázdná. Závisí: T1.4.
  - DoD: partie 2 i 8 hráčů projde koly jen přes `TIMEOUT`; neplatná akce vrátí `RuleError` a stav nezmění.
- [x] **T1.6 [S] Pohyb a žetony.** R 5, `previewMoves`. Závisí: T1.5.
  - DoD: testy: STOP zastaví pohyb, -1 z hodu 1 nejde, +1 z hodu 10 dá 11, nejvýš 1 žeton za tah, strop 6.
- [x] **T1.7 [S] Půjčky.** R 7 včetně náročnější ekonomiky. Závisí: T1.5.
  - DoD: schodek 50 = 1 půjčka, 51 = 2; splátka po 5 kolech 70K; property test: hotovost nikdy záporná.
- [x] **T1.8 [S] Příprava hry.** R 2: sny, cesty, školné, obor, první profese. Závisí: T1.7.
  - DoD: test každé cesty; rozdání snů 8 hráčům podle pravidla o opakování (se zkušebním balíčkem 14 karet).
- [x] **T1.9 [A] Výplata, povýšení, tempo práce.** R 6 v přesném pořadí. Závisí: T1.8.
  - DoD: test každého kroku výpočtu; zastavení vyplatí starý plat a pak povýší; úroveň 6 dá 20K.
- [x] **T1.10 [S] Bonusy oborů a profesí.** R 9 a R 10. Závisí: T1.9.
  - DoD: aspoň jeden test na každý bonus, `VOLATILE` a `ART` s pevným hodem.
- [x] **T1.11 [S] Akční karty.** R 8.2 typ Volba, balíček a zamíchání. Závisí: T1.9.
  - DoD: test výchozí volby a vyčerpání balíčku.
- [x] **T1.12 [S] Výdaje a rodina.** R 8.5 a R 8.7. Závisí: T1.9.
  - DoD: testy dvojčat, plného auta, darů v obou režimech a pořadí slev.
- [x] **T1.13 [A] Nemovitosti bez renovací.** Nákup, tržní cena, prodej bance i hráči, R 8.3. Závisí: T1.9.
  - DoD: test růstu ceny se stropem, limitu 6 půjček, výběru kupce podle jmění a shody.
- [x] **T1.14 [S] Kariérní políčko.** R 8.4 včetně firmy. Závisí: T1.10.
  - DoD: test každé volby i jejích podmínek; obsazená profese se v komorním režimu nenabídne.
- [x] **T1.15 [S] Zastávky.** Promoce, svatba, okruh, vzdělávání, R 8.8. Závisí: T1.14.
  - DoD: test obou voleb každé zastávky a návaznosti trasy.
- [x] **T1.16 [A] Události mezi hráči.** Fronta `INTERACT`: projekty, loterie, setkání, R 8.2, 8.6, 8.9. Závisí: T1.12, T1.13.
  - DoD: testy shody v loterii, odmítnutí projektu, setkání tří hráčů; pořadí doručení akcí nemění výsledek.
- [x] **T1.17 [S] Důchod a konec hry.** Styl, pořadí, důchodové kolo, mentor, Závěrečná rovinka, R 13. Závisí: T1.15, T1.16.
  - DoD: testy 4 hráčů i 8 hráčů; rovinka trvá přesně 3 kola s dvojnásobným pohybem.
- [x] **T1.18 [S] Vyúčtování.** R 15, startovní sny, ocenění, rozhodnutí shody. Závisí: T1.17.
  - DoD: příklad z R 15 dá W 41, H 44, K 30; testy shody u hvězd i medailí.
- [x] **T1.19 [A] Skrytí tajností.** `viewFor` podle AR 7. Závisí: T1.18.
  - DoD: test celé partie: v cizím `view` není sen, náhoda ani pořadí balíčku.
- [x] **T1.20 [A] Boti.** Tři úrovně, rozhodují nad `GameView`. Závisí: T1.19.
  - DoD: těžký bot porazí lehkého v duelu aspoň v 60 % z 1000 partií; rozhodnutí do 5 ms.
- [x] **T1.21 [S] Zátěžové testy.** 200 partií botů v každém režimu a s každým pravidlem, property testy z AR 8. Závisí: T1.20.
  - DoD: žádná chyba, žádná partie nad 60 kol, běh do 60 s.
- [x] **KB1.** Výpis jedné partie botů v terminálu, přehled testů proti kapitolám `RULES.md`.

---

## Fáze 2: 3D svět a lokální hra

- [x] **T2.1 [A] Silnice.** Křivky z D 5, geometrie, čáry, stání, výpočet středů políček. Závisí: KB1.
  - DoD: test rozvržení (rozteč 6 až 9, poloměr, odstup úseků); snímek celé mapy.
- [x] **T2.2 [S] Desky políček.** Barvy a ikony z D 2, instancované. Závisí: T2.1.
  - DoD: snímek zblízka, ikony 5 nejbližších políček čitelné.
- [x] **T2.3 [A] Asset Loader.** Manifest, `<Model>`, náhradní procedurální verze, D 9. Závisí: T2.1.
  - DoD: test: neexistující `.glb` ukáže procedurální model a hra pokračuje; záměna jednoho záznamu vymění model.
- [x] **T2.4 [S] Pět vozidel.** Procedurální modely s kotvami, barvou a cestujícími. Závisí: T2.3.
  - DoD: snímek všech 5 vozidel v 8 barvách, prázdných i plných.
- [x] **T2.16 [A] Vizuální vzor.** Jedna čtvrť (pobřeží) v konečné kvalitě: světlo při západu slunce, materiály, zkosené hrany, zastínění koutů, voda, stromy, silnice a dvě auta. Závisí: T2.2, T2.4.
  - DoD: tři snímky prošly všemi body D 10; limity z AR 9 dodržené; uživatel 22. 12. 2026 schválil dokončení bez mezikroků.
- [x] **T2.17 [S] Hlídání výkonu.** `pnpm perf` podle AR 9. Závisí: T2.16.
  - DoD: vypíše volání a trojúhelníky; schválně přetížená scéna skončí chybou.
- [x] **T2.5 [A] Plánovač jízdy.** `planMoves`, stání, pruhy, odstupy. Závisí: T2.1.
  - DoD: 1000 náhodných kol bez protnutí obrysů aut; snímek `same-tile-8`.
- [x] **T2.6 [S] Čtvrti a budovy.** Generátor s pevným seedem, 8 čtvrtí, poznávací znaky, v kvalitě schváleného vzoru. Závisí: T2.16.
  - DoD: žádná stavba blíž než 5 od osy silnice (test); snímek každé čtvrti.
- [x] **T2.7 [A] Světlo dne.** Průběh podle `t`, stíny, mlha, D 4. Závisí: T2.6.
  - DoD: snímky `follow-morning` a `follow-evening`, zřetelně odlišné a čitelné.
- [x] **T2.18 [S] Živé město.** Vítr, voda, tramvaj, větrník, mraky, večerní okna, D 5. Závisí: T2.6, T2.7.
  - DoD: snímky ve všech úrovních kvality; `pnpm perf` v limitu; pohyb neodvádí pozornost od auta na tahu.
- [x] **T2.8 [A] Kamera.** `CameraDirector` a stavy z D 6. Závisí: T2.5.
  - DoD: snímek každého stavu; auto na tahu je v záběru a větší než 60 px; omezený pohyb funguje.
- [x] **T2.9 [S] Prvky rozhraní.** `Sign`, `ChoiceButton`, `Stat`, `PlayerPlate`, `Timer`, `DayArc`, `Gantry`. Závisí: KB1.
  - DoD: stránka `/dev/ui` se všemi stavy; snímek; ovládání klávesnicí.
- [x] **T2.10 [S] Kolo štěstí.** Točení tahem, tlačítkem i mezerníkem, dojede na předem daný výsledek. Závisí: T2.9.
  - DoD: test: výsledná výseč odpovídá hodnotě pro všech 10 čísel; varianta pro omezený pohyb.
- [x] **T2.11 [A] Klient a přehrávač událostí.** `GameClient`, `LocalClient`, store, `EventPlayer`, AR 6. Závisí: T2.8.
  - DoD: partie botů se přehraje od začátku do konce; HUD se nemění před dojezdem auta; skrytá karta doběhne do správného stavu.
- [x] **T2.12 [S] Obrazovky rozhodnutí.** Zobrazení každého druhu `Decision` ze startovní sady. Závisí: T2.9, T2.11.
  - DoD: `/dev/ui` ukáže každý druh; test, že žádný druh nemá prázdné zobrazení.
- [x] **T2.13 [S] Lokální lobby a příprava.** Jména, barvy, vozidla, boti, domácí pravidla, sen s předáním zařízení. Závisí: T2.12.
  - DoD: Playwright založí hru 2 lidí a 2 botů a dojde k prvnímu hodu.
- [x] **T2.14 [S] Výsledky.** Postupné vyúčtování a pořadí. Závisí: T2.12.
  - DoD: snímek pro 4 i 8 hráčů; součty odpovídají enginu.
- [x] **T2.15 [A] Průchod celou hrou.** Oprava všeho, co brání dohrání. Závisí: T2.13, T2.14.
  - DoD: Playwright dohraje celou partii přes UI bez chyby v konzoli; všechny povinné snímky prošly kontrolou z D 10.
- [ ] **KB2: hratelné lokální MVP.** Uživatel si zahraje; jeho poznámky se zapíšou jako úkoly.

---

## Fáze 3: Multiplayer a mobilní ovladač

- [x] **T3.1 [S] Protokol.** Zod schémata všech zpráv z AR 7, `v: 1`. Závisí: KB2.
  - DoD: test platných i neplatných zpráv každého typu.
- [x] **T3.2 [A] Místnosti a sezení.** Kódy, tokeny, hostitel, lobby, limity. Závisí: T3.1.
  - DoD: testy plné místnosti, obsazené barvy, cizího tokenu, překročení limitu.
- [x] **T3.3 [A] Hra na serveru.** Fronta akcí, `game:update`, ořezané pohledy, časovače, boti. Závisí: T3.2.
  - DoD: 8 testovacích klientů dohraje partii; žádný nedostal cizí tajný údaj; změřená velikost `view` je zapsaná v `PROGRESS.md`.
- [x] **T3.4 [S] `SocketClient`.** Stejné rozhraní jako `LocalClient`, posun hodin, `game:sync`. Závisí: T3.3.
  - DoD: stejná sada testů projde pro oba klienty.
- [x] **T3.5 [S] Lobby na TV a QR.** Místní adresa, přepnutí adresy, kód. Závisí: T3.4.
  - DoD: snímek; přečtený QR dá správnou adresu, nikdy `localhost`.
- [x] **T3.6 [S] Připojení z mobilu.** Kód, jméno, barva, vozidlo, chybové stavy. Závisí: T3.5.
  - DoD: snímky 390×844 všech stavů z D 7.
- [x] **T3.7 [A] Mobilní ovladač.** Kolo, rozhodnutí, Můj život, Sen, vibrace, Wake Lock. Závisí: T3.6.
  - DoD: snímky; ovládací balíček do 200 KB po kompresi a bez Three.js (test velikosti).
- [x] **T3.8 [A] Párty režim na TV.** Simultánní jízda, přehled rozhodování, 8 značek, loterie. Závisí: T3.7.
  - DoD: snímky `overview-8` a `table-party-resolve`; kolo 8 botů trvá do 45 s.
- [x] **T3.9 [A] Odpojení a návrat.** Všechny řádky tabulky z AR 7. Závisí: T3.3.
  - DoD: test každého řádku včetně restartu serveru.
- [x] **T3.10 [S] Online hra bez TV.** Stůl i ovladač v jednom okně. Závisí: T3.7.
  - DoD: dva prohlížeče v Playwrightu dohrají partii.
- [x] **T3.11 [S] Týmový mód.** R 15. Závisí: T3.8.
  - DoD: test součtů; výsledky ukazují dvojice.
- [ ] **T3.12 [S] Spuštění hry na gauči.** `pnpm host`, jeden port, návod v `README.md`. Závisí: T3.8.
  - DoD: skutečný telefon na stejné Wi-Fi se připojí přes QR (ověří uživatel).
- [x] **T3.13 [A] Bezpečnostní kontrola serveru.** Vstupy, tokeny, limity, závislosti. Závisí: T3.9.
  - DoD: zapsané nálezy, závažné opravené s testem.
- [x] **KB3.** Partie na TV s telefony v místní síti.

---

## Fáze 4: Obsah

- [x] **T4.1 [H] Všechny profese.** Zbylých 12 ze 40. Závisí: KB3.
  - DoD: test shody s tabulkami R 10; texty v `cs.ts` i `en.ts`.
- [x] **T4.2 [H] Všechny karty voleb, projekty a domy.** R 14. Závisí: KB3.
  - DoD: 24 voleb, 5 projektů, 12 domů; test úplnosti textů v obou jazycích; nejdelší karta v obou jazycích se vejde na TV i mobil (snímek).
- [x] **T4.3 [S] Koníčky.** Karta, bonusy, výměna při setkání. Závisí: T4.2.
  - DoD: test každého koníčku a výměny s odmítnutím.
- [x] **T4.4 [S] Renovace v enginu.** R 8.3, sleva oboru `SCI`. Závisí: T4.2.
  - DoD: test tří typů, ceny a prodeje renovovaného domu jinému hráči.
- [x] **T4.5 [S] Domy a renovace ve 3D.** 12 typů, tři vylepšení, vlajka hráče. Závisí: T4.4.
  - DoD: snímek všech domů ve čtyřech stavech.
- [x] **T4.6 [S] Všechny sny.** 14 podmínek a průběžný postup. Závisí: T4.4.
  - DoD: test splnění i nesplnění každého snu.
- [x] **T4.7 [S] Osobnostní rysy.** Body stylu a 4 perky. Závisí: T4.2.
  - DoD: test získání, jedinečnosti a účinku.
- [x] **T4.8 [S] Globální trendy.** 5 trendů, časování, chaos mód, zobrazení. Závisí: T4.4.
  - DoD: test účinku každého trendu a intervalu 6 až 8 kol; závěrečné vyúčtování trend ignoruje.
- [x] **T4.9 [S] Domácí pravidla.** Turbo, náročnější ekonomika, škádlivé karty. Závisí: T4.8.
  - DoD: partie botů s každou kombinací; turbo skončí průměrně do 22 kol.
- [x] **T4.10 [A] Vyvážení nad skutečným enginem.** `tools/balance`, pásma z R 16. Závisí: T4.6, T4.7, T4.8.
  - DoD: `pnpm balance` vypíše tabulku; hodnoty v pásmech vyvážení i napínavosti; případné změny čísel nejdřív v `RULES.md`.
- [x] **T4.11 [S] Časová osa života.** Vtipná rekapitulace z událostí partie. Závisí: T4.6.
  - DoD: 20 náhodných partií dá česky i anglicky správné věty bez prázdných míst.
- [x] **T4.12 [S] Korektura textů.** Všechny texty v obou jazycích podle D 7. Závisí: T4.11.
  - DoD: jednotné názvy tlačítek a pojmů; uživatel může kdykoli upravit kterýkoli text.
- [x] **KB4.** Uživatel odehraje celou partii s plným obsahem.

---

## Fáze 5: Vzhled, zvuk, výkon

- [x] **T5.1 [A] Vizuální revize.** Projít všechny snímky podle D 10 a sepsat opravy. Závisí: KB4.
  - DoD: seznam nálezů jako nové úkoly, nejvýš 10.
- [x] **T5.1a [A] Povrchy zblízka.** Tráva a dlažba jsou v záběru za autem jen ploché barvy: jemná kresba trávy, spáry dlažby, zrno asfaltu. Závisí: T5.1.
  - DoD: `follow-*` bez prázdných ploch, z přehledu mapy žádné moaré, `pnpm perf` v limitech.
- [x] **T5.1b [S] Večerní lampy.** Lampy večer svítí a mají pod sebou teplou louži světla. Závisí: T5.1.
  - DoD: snímky `follow-evening`, `finish` a `title`; ve dne nic nesvítí.
- [x] **T5.1c [S] Odznak bonusu na políčku.** Knížka s číslem je useknutá a nečitelná. Závisí: T5.1.
  - DoD: číslo i znak čitelné ve `follow-morning` zmenšeném na 480 px.
- [x] **T5.1d [H] Pravidla v lobby.** Rozbalení má výchozí trojúhelník prohlížeče místo znaku hry. Závisí: T5.1.
  - DoD: snímek lobby zavřeného i otevřeného.
- [x] **T5.2 [S] Slavnostní okamžiky.** Povýšení, nový člen rodiny, splněný sen, závěr. Závisí: T5.1.
  - DoD: délky podle D 8; varianta pro omezený pohyb.
- [x] **T5.3 [S] Zvuky.** Správce zvuku, hlasitost, ztlumení, seznam zdrojů a licencí. Závisí: KB4.
  - DoD: hra funguje bez zvukových souborů; každý soubor má uvedenou licenci.
- [x] **T5.4 [A] Výkon.** Měření na skutečném zařízení, úrovně kvality, AR 9. Závisí: T5.1.
  - DoD: naměřené hodnoty před a po v `PROGRESS.md`; cíle splněné, nebo popsaná odchylka.
- [x] **T5.5 [S] Kontrola `.glb`.** `pnpm assets:check`, komprese, návod na výměnu. Závisí: T2.3.
  - DoD: skript zachytí špatný rozměr, chybějící kotvu a překročený limit.
- [x] **T5.6 [A] První skutečný model.** Jedno vozidlo v `.glb` přes manifest. Závisí: T5.5.
  - DoD: změna jen v `manifest.ts` a `public/models`; snímek; licence zapsaná.
- [x] **T5.7 [S] Přístupnost.** Klávesnice, kontrast, čtečka na ovladači. Závisí: T5.1.
  - DoD: celá partie na ovladači jde odehrát klávesnicí; automatická kontrola bez závažných chyb.
- [x] **T5.8 [S] Vydání pro místní síť.** Spuštění jedním příkazem, zálohy na disk, `README.md` česky a anglicky. Závisí: T5.4.
  - DoD: na čistém klonu se hra spustí podle návodu; restart partii nezničí.
- [x] **KB5.** Verze 1.0.

---

## Fáze 6: Velká verze

Přání uživatele z 22. 12. 2026: po dokončení verze 1.0 špičková grafika (vzory Cities: Skylines, Manor Lords, The Game of Life 2) a rozsáhlejší, delší hra. Ovládání zůstane stejně jednoduché. Hra běží v prohlížeči na integrované grafice, proto se vzorům blíží stylem, světlem a detaily, ne počtem polygonů.

- [x] **T6.0 [A] Revize a plán vylepšení.** Projít celou hru (grafika, animace, přehlednost, zážitek) na TV, mobilu i jednom zařízení a sepsat plán na profesionální úroveň. Závisí: KB5.
  - DoD: nálezy se snímky a prioritou, z nich nové úkoly fáze 6; pokračuje se bez čekání.
- [x] **T6.6 [A] Kamera a tempo.** Nižší úhel s obzorem při jízdě, auto na tahu vždy v záběru, překážky v popředí zmizí, příprava hry ukazuje hráče, který volí. Závisí: T6.0.
  - DoD: film partie po sekundách nemá snímek bez hráče na tahu; testy polohy kamery; `pnpm perf` drží limity.
- [x] **T6.2 [A] Světlo a materiály.** Prostředí pro odrazy, měkčí stíny, obloha s mraky, počasí a roční doby, bohatší povrchy. Závisí: T6.6.
  - DoD: snímky před a po; `pnpm perf` drží limity v kvalitě `medium`, novinky navíc jsou v `high`.
- [x] **T6.7 [A] Okolí silnice.** Chodníky, vedlejší ulice, ploty, zahrady a členitý povrch; parkovací kapsy zapadnou do silnice. Závisí: T6.2.
  - DoD: snímky všech čtvrtí před a po; 8 aut na políčku se stále vejde; limity platí.
- [x] **T6.4 [S] Detailní modely.** Budovy, vozidla a postavy s víc detaily a úrovněmi podle vzdálenosti. Závisí: T6.2.
  - DoD: snímky zblízka i z přehledu; limity platí.
- [x] **T6.3 [A] Živé město.** Provoz, chodci s cílem, stavby, které během hry rostou podle voleb hráčů. Závisí: T6.2.
  - DoD: město v posledním kole vypadá znatelně jinak než v prvním; limity platí.
- [x] **T6.8 [S] Čekání na mobilu.** Kdo nehraje, vidí na telefonu, kdo je na tahu, svůj další cíl a pokrok ke snu. Závisí: T6.0.
  - DoD: snímky v obou jazycích, `pnpm rooms` bez nálezů, tajné údaje jiných hráčů se neukážou.
- [x] **T6.1 [A] Návrh velké verze.** Co se prodlouží a čím (větší mapa, víc životních etap, nové události), jak dlouhá má partie být a jak zůstane jednoduchá. Závisí: KB5.
  - DoD: nové kapitoly v `RULES.md` a `DESIGN.md`, vyvážení ověřené simulací, uživatel návrh schválil 23. 12. 2026 s tím, že hra má jedinou délku, dlouhou, na větší mapě.
- [x] **T6.5 [A] Delší hra.** Pravidla z T6.1 v enginu, obsah a boti. Závisí: T6.1.
  - DoD: `pnpm balance` v pásmech; hotové partie všech velikostí v prohlížeči.
- [x] **KB6.** Velká verze.

## Fáze 7: Ukrajinština

Přání uživatele z 23. 12. 2026. Větev `phase-7`. Čeština zůstává vzorem klíčů, ukrajinština se píše přirozeně, ne slovo od slova.

- [x] **T7.1 [A] Třetí jazyk v základu.** `uk` ve výběru jazyka, rozpoznání podle prohlížeče, pevné mezery u ukrajinských jednopísmenných slov, přepínač pro tři jazyky na úvodu, v nabídce hry i na mobilu. Závisí: KB6.
  - DoD: chybějící ukrajinský text neprojde kontrolou typů; písmo má všechna písmena včetně ґ, є, і, ї; ovladač do 200 KB.
- [x] **T7.2 [A] Texty.** Rozhraní, pravidla, karty, povolání, domy, sny, cíle a životní příběhy v ukrajinštině. Závisí: T7.1.
  - DoD: stejné klíče a parametry ve všech třech jazycích, žádné písmeno, které v ukrajinštině není, jednotné názvosloví.
- [x] **T7.3 [S] Kontrola na obrazovkách.** Nejdelší texty, cedule, mobil, výsledky a místnosti ukrajinsky. Závisí: T7.2.
  - DoD: `pnpm rooms uk` a snímky nejdelších textů bez přetečení; návod v `README.md` zmiňuje tři jazyky.
- [x] **KB7.** Hra česky, anglicky a ukrajinsky.

## Fáze 8: Bohatá grafika

Přání uživatele z 23. 12. 2026: velmi bohatá a krásná grafika. Větev `phase-8`. Důvody a snímky jsou v `REVIEW.md`, část Druhá revize.

- [x] **T8.1 [A] Světlo a hloubka.** Teplé slunce proti chladným stínům, zastínění u země a pod římsami i v kvalitě `medium`, vzdušný opar, jemná záře světel v `high`. Závisí: KB7.
  - DoD: snímky před a po ze stejné kamery; rozdíl je zřejmý na první pohled.
- [x] **T8.2 [A] Obloha a voda.** Plastické mraky, slunce na hladině, vlny, pěna u břehu, průhledná mělčina, odraz oblohy. Závisí: T8.1.
  - DoD: snímky pobřeží, jezera a přehledu ve dne i večer.
- [x] **T8.3 [A] Krajina.** Plné koruny stromů s listím, víc druhů, hustá tráva a květiny u silnice, skály, remízky, pole s plodinami. Závisí: T8.1.
  - DoD: snímky venkova, jezera a předměstí; strom nevypadá jako koule na tyči.
- [x] **T8.4 [A] Město.** Povrchy fasád (cihla, omítka, kámen, sklo), pestřejší barvy domů, výlohy, vývěsky, balkony a střechy; každá čtvrť má vlastní ráz. Závisí: T8.1.
  - DoD: snímky všech čtvrtí; dva sousední domy nevypadají stejně.
- [x] **T8.5 [A] Ulice.** Obrubníky, stromořadí, zaparkovaná auta, kavárny, zastávky, značení a opotřebení silnice, propracovaná políčka. Závisí: T8.3, T8.4.
  - DoD: na žádném snímku jízdy není velká prázdná plocha.
- [x] **T8.6 [A] Auta a postavy.** Lesklý lak s odrazem, světla, vnitřek, tváře a oblečení posádky. Závisí: T8.1.
  - DoD: detail auta obstojí na celé obrazovce.
- [x] **T8.7 [A] Efekty a okamžiky.** Prach, listí, déšť, paprsky, světlušky a vlastní malý efekt pro každý druh políčka. Závisí: T8.2, T8.3.
  - DoD: film partie; efekt nikdy nezakryje auto na tahu ani ceduli.
- [x] **T8.8 [A] Obrázky na cedulích.** Ilustrace v hlavičce rozhodnutí a velkých událostí, stejný styl na televizi i mobilu. Závisí: T8.1.
  - DoD: snímky všech druhů cedulí ve třech jazycích; ovladač do 200 KB.
- [ ] **KB8.** Bohatá grafika. `pnpm perf medium` do 150 volání, 300 tisíc trojúhelníků a 14 ms na integrované grafice, první mapa do 3 s.
  - Stav 23. 12. 2026, sloučeno do `main`: volání, trojúhelníky a první mapa v `medium` splněné. Nezaškrtnuto kvůli centru města, které má 14,5 ms (P3); ostatních pět scén je do 14 ms.

## Fáze 9: Tempo a dojem z hraní

Nálezy třetí revize v `REVIEW.md`.

- [x] **T9.1 Loterie bez opakování.** Sázka se jen odečte u hráče, ceduli a záběr dostane až losování. Závisí: KB8.
  - DoD: film v normální rychlosti; kamera během sázek stojí.

## Fáze 10: Blíž realitě

Zadání uživatele z 23. 12. 2026: svět hezčí, modernější a bližší skutečnosti (vzor GTA V, NFS Payback), realističtější hod kostkami, hezčí a veselejší barvy. Nic se nestahuje, všechno vzniká kódem. Musí běžet na každém počítači i na mobilech, proto má každý úkol i levnou podobu pro `medium` a `low`.

- [x] **T10.1 Skutečný hod kostkami.** Kostky padají do podnosu podle fyziky tuhých těles: odrazy, tření, náraz do sebe i do okraje. Závisí: T9.1.
  - DoD: výsledek určuje dál engine; test, že každá dvojice hodnot skončí správnou stěnou nahoru, kostky leží naplocho a neprotínají se; film hodu.
- [ ] **T10.2 Povrchy s reliéfem.** Asfalt, cihla, omítka, dlažba, tašky, tráva a další se při startu upečou na grafické kartě do textur s reliéfem. Závisí: T10.1.
  - DoD: snímky čtvrtí zblízka; `pnpm perf medium` není horší než před úkolem.
  - Stav: hotovo a prohlédnuto, zbývá výkon. Centrum města kleslo ze 17,1 na 15,0 ms, před úkolem mělo 14,5 ms.
- [x] **T10.3 Veselejší barvy a světlo.** Azurová obloha, teplé slunce, čisté stíny, neutrální asfalt, živé fasády. Závisí: T10.2.
  - DoD: porovnání před a po ve všech denních dobách; políčka a auta zůstanou nejvýraznější.
- [x] **T10.4 Stromy a tráva.** Koruny z listí místo koulí, stébla u silnice. Závisí: T10.2.
- [x] **T10.5 Domy.** Okna s hloubkou a pokojem za sklem, jemnější členění fasád. Závisí: T10.2.
- [x] **T10.6 Auta.** Skutečné proporce, lak s odrazem, světla, disky a skla. Závisí: T10.3.
- [ ] **KB10.** Mapa `medium` do 150 volání, 300 tisíc trojúhelníků a 14 ms na integrované grafice; `low` na rozměru telefonu; celé partie.
  - Stav 23. 12. 2026, sloučeno do `main`: volání, trojúhelníky, telefon (4 ms) i celé partie splněné. Nezaškrtnuto kvůli centru města, které má 14,9 ms (P3); ostatních pět scén je do 14 ms.

## Fáze 11: Hra jako zážitek

Zadání uživatele z 23. 12. 2026: v loterii točí kolem ten, kdo na ni přijel, dokud někdo nevyhraje; hra příjemnější a zážitkovější, vzor The Game of Life 2, ale s více možnostmi; na první pohled jasné, co mám a vlastním; logika všude; grafika a barvy vážnější a modernější, ne dětské; kostky mají stálé místo na mapě.

- [x] **T11.1 Loterie s kolem.** Po sázkách točí majitel políčka. Číslo bez sázky zhasne, bank vzroste a točí se znovu, dokud někdo nevyhraje.
  - DoD: `RULES.md` 8.6; testy, že loterie vždy skončí a bank se celý vyplatí; na kole je vidět, kdo na co vsadil; hra na jednom zařízení, na televizi i na mobilu.
- [x] **T11.2 Aréna na kostky.** Stálá stavba na mapě, kam se při hodu přesune záběr. Závisí: T11.1.
  - DoD: podnos už nezakrývá svět; hod čitelný ve dne i večer, na šířku i na výšku; záběr nezdrží tah o víc než vteřinu; `pnpm perf` v limitech.
- [x] **T11.3 Co mám a co vlastním.** Štítky ukazují profesi, domy a rodinu; panel hráče na tahu má plat, domy s cenou, rodinu, dluhy, jmění a příští výplatu.
  - DoD: bez klepnutí je vidět, co vlastním; stejný přehled na mobilu; tři jazyky.
- [x] **T11.4 Vážnější a modernější vzhled.** Tmavá lišta, klidné plochy, jeden akcent, bez kreslených obrázků a bonbonových tlačítek; klidnější políčka a barvy krajiny. Závisí: T11.3.
  - DoD: `DESIGN.md` kap. 2 a 7; kontrast podle `audit.ts`; snímky všech druhů karet na televizi i mobilu.
- [x] **T11.5 Víc možností v tahu.** Před hodem jde koupit číslo (padne-li komukoli, majitel vydělá), žeton a vylepšení domu.
  - DoD: `RULES.md`; test pravidel; `pnpm balance` bez ukazatele mimo pásmo; hráč vidí, komu hod vydělal.
- [x] **T11.6 Průchod všemi kartami.** Každá karta říká, co jde právě udělat, proč je volba zamčená a co se stane.
  - DoD: prohlédnuté všechny druhy rozhodnutí ve více stavech; nálezy opravené.
- [x] **T11.7 Síla hodu.** Tlačítko hodu se podrží a pustí: zlehka, normálně, naplno. Síla mění let kostek i to, jak krajní čísla padají; průměr zůstává 7. Závisí: T11.2.
  - DoD: `RULES.md` kap. 5; test rozdělení a průměru; ovládání myší, prstem i klávesou; prosté klepnutí je normální hod; na telefonu i televizi; boti sílu volí podle cíle.
- [x] **T11.8 Porodnice a útulek.** Děti a mazlíčci mají vlastní políčka a stavby na mapě. V útulku se vybírá ze dvou mazlíčků s různou povahou. Závisí: T11.2.
  - DoD: `RULES.md` 8.5; obě stavby poznat z pohledu za autem; přírůstek do rodiny je vidět na mapě; tři jazyky.
- [x] **T11.9 Láska, odpočinek, vzdělání.** Štěstí se skládá z Lásky a Odpočinku. Na konci dostane nejlepší v každé oblasti peněžní cenu. Závisí: T11.8.
  - DoD: každý zisk říká, do které oblasti patří; ceny vidět v průběhu hry i ve výsledcích; `pnpm balance` v pásmech.
- [x] **T11.10 Delší cesta a větší mapa.** Nová krajina a víc políček, aby hod dvěma kostkami nepřeskočil půl čtvrti. Závisí: T11.8.
  - DoD: `RULES.md` kap. 3; výkon v limitech kap. 9; nová část má vlastní dominantu; délka partie změřená `pnpm balance`.
- [x] **T11.11 Souboj v aréně.** Nové políčko: hráč vyzve soupeře, oba hodí v aréně a vyšší hod bere cenu. Závisí: T11.7.
  - DoD: `RULES.md` 8; žádný hráč neodejde s dluhem; vidět na televizi i mobilu; boti hrají.
- [x] **T11.12 Nový návrh kostek.** Kostky na mobilu a na kartě jako jedno zaoblené těleso bez děr v rozích, se stejným lakem a důlky jako v aréně. Závisí: T11.7.

- [x] **KB11.** Celé partie na všech třech způsobech hraní, výkon, první mapa a sloučení do `main`.

## Fáze 12: Obory, kariéra a podnikání

Přání uživatele z 23. 12. 2026: víc oborů a profesí, povýšení od začátečníka až po vysokou pozici, kam se nedostane každý, podnikání, které je někdy lepší než zaměstnání a někdy ne, platy podle evropských údajů a přehlednější telefony při hře na televizi.

- [x] **T12.1 [A] Platy a pravidla.** Evropské platy podle oborů a praxe, přežití firem, návrh oborů, pohovorů a firem.
  - DoD: `RULES.md` kap. 6, 8.4, 8.8, 9 a 10 se zdroji čísel.
- [x] **T12.2 [A] Obory a profese.** 3 odborné kurzy, 8 univerzitních oborů, 78 profesí s vlastní platovou křivkou a názvy pozic, doktorát. Závisí: T12.1.
  - DoD: obsah odpovídá tabulkám v `RULES.md` (test); texty česky, anglicky a ukrajinsky; výběr oboru se vejde na telefon i televizi.
- [x] **T12.3 [A] Pohovory o povýšení.** Šance z praxe, znalostí a diplomu místo jistého povýšení. Závisí: T12.2.
  - DoD: hráč vidí šanci a z čeho se skládá; úroveň 6 dosáhne v simulaci 15 až 40 % hráčů; testy hranic.
- [x] **T12.4 [A] Vlastní firma.** 14 firem se třemi druhy rizika; začít jde na startu, na políčku Kariéra a na zastávce Vzdělávání. Závisí: T12.2.
  - DoD: špatný i skvělý rok je ve hře vidět; `pnpm balance`: podnikání v duelu proti zaměstnání 43 až 57 %.
- [x] **T12.5 [A] Vyvážení.** Školné a platy podle simulace. Závisí: T12.2 až T12.4.
  - DoD: `pnpm balance` v pásmech, i jednotlivé obory v duelu 40 až 60 %; čísla v `RULES.md` kap. 16.
- [x] **T12.6 Telefon při hře na televizi.** Stálá lišta s tím, kdo je na tahu, a výrazný signál, že má hrát majitel telefonu. Závisí: T11.4.
  - DoD: na telefonu je na první pohled jasné, kdo hraje a co se děje; signál obrazem, zvukem a vibrací, jde vypnout; tři jazyky; snímky z partie.
- [x] **KB12.** Celé partie na všech třech způsobech hraní, výkon a sloučení do `main`.

## Fáze 13: Auta, barvy a postavy

Přání uživatele z 23. 12. 2026: lepší a větší výběr autíček, víc barev a figurky (avatary) na výběr.

- [x] **T13.1 [A] Barvy a tvary štítků.** 16 barev; tvar štítku a vlajky patří k místu u stolu.
  - DoD: `DESIGN.md` kap. 2; dva hráči nemají nikdy stejný tvar; text na každé barvě čitelný (test); protokol a uložené hry mají novou verzi.
- [x] **T13.2 [S] Sedm nových aut.** Supersport, muscle car, teréňák, pickup, mini, limuzína a veterán, každé s vlastní siluetou a osmi místy.
  - DoD: `pnpm assets:check`; snímek `vehicles`; výkon v limitech kap. 9.
- [x] **T13.3 [A] Postavy.** 20 postav, 6 odstínů pleti, 8 barev vlasů; tatáž postava řídí auto a je na portrétu. Závisí: T13.1.
  - DoD: `pnpm portraits`; portrét bez Three.js; mobilní balíček do 200 KB.
- [x] **T13.4 [A] Výběr vzhledu.** Jeden výběr pro počítač i telefon s okamžitým náhledem místo klikání dokola. Závisí: T13.2, T13.3.
  - DoD: `DESIGN.md` kap. 7 a 8; tři jazyky; snímky lobby, telefonu a výsledků; celé partie na všech třech způsobech hraní.
- [x] **KB13.** Výkon, celé partie a sloučení do `main`.

## Fáze 14: Skleněné rozhraní

Přání uživatele z 23. 12. 2026: design víc jako moderní webové aplikace a Apple, skleněný efekt, moderně technologicky.

- [x] **T14.1 [A] Základ.** Sklo, systémové písmo, nové barvy, kapsle, přepínače a vypínače. `DESIGN.md` kap. 1 až 3 a 7.
  - DoD: text na skle čitelný i nad tmavou mapou (test); cena rozmazání změřená na integrované grafice; náhrada bez rozmazání.
- [x] **T14.2 [A] Všechny obrazovky.** Úvod, lobby, lišty, karty, štítky, kolo, okna, telefon, výsledky a popisky ve scéně. Závisí: T14.1.
  - DoD: `pnpm shots` všech obrazovek ve třech jazycích bez nálezu přístupnosti; snímky z partie.
- [x] **KB14.** Celé partie na všech třech způsobech hraní a sloučení do `main`.

## Fáze 15: Devět jazyků a nový zvuk

Přání uživatele z 23. 12. 2026: německy, francouzsky, slovensky, polsky, italsky a španělsky, všechny texty přesně podle skutečných pravidel, zajímavější a přitažlivější zvuky a melodie.

- [x] **T15.1 [A] Jazyky na požádání.** Slovník se stahuje, až když ho hráč potřebuje; výběr devíti jazyků v úvodu a v nabídce.
  - DoD: mobilní balíček do 200 KB (test); stránka neproblikne jiným jazykem.
- [x] **T15.2 [A] Texty podle pravidel.** Čeština, angličtina a ukrajinština ověřené proti enginu; názvosloví v `DESIGN.md`. Závisí: T15.1.
  - DoD: každý klíč porovnaný s kódem; rozpory v `RULES.md` opravené.
- [x] **T15.3 [A] Francouzština.** Závisí: T15.2.
  - DoD jednoho jazyka: `i18n.test.ts` (klíče, parametry, čísla, abeceda). Přirozenost a snímky kontroluje T15.9.
- [x] **T15.4 [A] Němčina.** Závisí: T15.2.
- [x] **T15.5 [A] Slovenština.** Závisí: T15.2.
- [x] **T15.6 [A] Polština.** Závisí: T15.2.
- [x] **T15.7 [A] Italština.** Závisí: T15.2.
- [x] **T15.8 [A] Španělština.** Závisí: T15.2.
- [x] **T15.9 [A] Nezávislá kontrola překladů.** Závisí: T15.3 až T15.8.
  - DoD: každý jazyk přečetl někdo jiný než překladatel; prohlédnuté snímky karet, telefonu a výsledků ve všech jazycích; audit přístupnosti bez nálezu.
- [ ] **T15.10 [A] Hudba a zvuky.** Hlavní motiv obměňovaný podle čtvrtí, teplejší nástroje, bohatší a rozlišitelné zvuky. Vše vzniká kódem.
  - DoD: `DESIGN.md` kap. 8; špička pod -1 dBFS; zvuky sedí s animacemi; telefon nestahuje zvukový pult; ukázka pro uživatele.
- [ ] **KB15.** Celé partie na všech třech způsobech hraní, výkon a sloučení do `main`.
