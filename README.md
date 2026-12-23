# Paths of Our Lives

3D desková hra o životě pro 2 až 8 hráčů, která běží v prohlížeči. Hraje se na jednom počítači, online v domácí síti, nebo na televizi s mobily jako ovladači. Vyhrává nejlepší součet Bohatství, Štěstí a Znalostí a každý má navíc tajný životní sen. Hra umí devět jazyků: češtinu, angličtinu, ukrajinštinu, němčinu, francouzštinu, slovenštinu, polštinu, italštinu a španělštinu. Každý mobil může mít jiný.

_[English](#english) a [Українська](#українська)_

## Spuštění

Potřebuješ [Node.js 24](https://nodejs.org) a [pnpm 12](https://pnpm.io/installation).

```powershell
pnpm install
pnpm host
```

Okno vypíše dvě adresy. První (`http://localhost:3000`) otevři na počítači, druhá je pro ostatní zařízení ve stejné síti.

## Tři způsoby hraní

| Způsob | Jak začít |
| :----- | :-------- |
| Na jednom zařízení | „Hrát na tomto zařízení“. Hráči se u něj střídají a tajné volby si předávají. |
| Televize a mobily | Na počítači připojeném k televizi zvol „Hrát na televizi s mobily“. Hráči namíří mobil na QR kód. |
| Každý u svého počítače | „Hrát online bez televize“ a pošli ostatním kód místnosti. |

Chybějící hráče doplní boti.

## Ovládání a ukládání

Na počítači stačí klávesnice: mezerník hází kostkami, čísla vybírají volbu a Tab s Enterem projdou všechno ostatní. Zvuk ztlumíš jedním klepnutím v horní liště, hlasitost zvuků a hudby je v nabídce.

Hra se ukládá po každém tahu. Zavřeš-li okno nebo se počítač restartuje, spusť znovu `pnpm host` a na televizi i mobilech obnov stránku. Partie pokračuje tam, kde skončila. Hra na jednom zařízení se ukládá v prohlížeči.

## Když se mobil nepřipojí

1. Mobil musí být na stejné Wi-Fi jako počítač, ne na mobilních datech ani v síti pro hosty.
2. Při prvním spuštění se Windows zeptá, jestli smí Node.js komunikovat v síti. Povol to pro soukromé sítě.
3. Má-li počítač víc síťových adres, jde v lobby pod QR kódem vybrat jiná.
4. Obsazený port změníš takto: `$env:PORT = 3100; pnpm host`

Displej mobilu během hry sám zhasíná podle nastavení telefonu. Prohlížeče dovolují nechat ho svítit jen na zabezpečené adrese, a tou domácí síť není. Po rozsvícení se ovladač vrátí tam, kde byl.

## Pro vývojáře

Začni v [CLAUDE.md](CLAUDE.md), pravidla hry jsou v [RULES.md](RULES.md) a návrh v [ARCHITECTURE.md](ARCHITECTURE.md). `pnpm dev` spustí vývoj, `pnpm check` všechny kontroly.

---

## English

A 3D board game about life for 2 to 8 players that runs in the browser. Play on one computer, over your home network, or on a TV with phones as controllers. The best total of Wealth, Happiness and Knowledge wins, and everyone also has a secret life dream. The game speaks nine languages: Czech, English, Ukrainian, German, French, Slovak, Polish, Italian and Spanish. Each phone can use a different one.

### Start

You need [Node.js 24](https://nodejs.org) and [pnpm 12](https://pnpm.io/installation).

```powershell
pnpm install
pnpm host
```

The window prints two addresses. Open the first one (`http://localhost:3000`) on the computer; the second one is for other devices on the same network. The home screen switches the game to English.

### Three ways to play

| Way | How to start |
| :-- | :----------- |
| One device | “Play on this device”. Players take turns and pass it on for secret choices. |
| TV and phones | On the computer connected to the TV, choose “Play on a TV with phones”. Players point their phones at the QR code. |
| Everyone at their own computer | “Play online without a TV”, then send the room code to the others. |

Bots fill the empty seats.

### Controls and saving

A keyboard is enough on a computer: the space bar rolls the dice, numbers pick an option, and Tab with Enter reaches everything else. One tap in the top bar mutes the sound; the menu has separate volumes for effects and music.

The game saves after every move. If you close the window or the computer restarts, run `pnpm host` again and refresh the page on the TV and the phones. The game continues where it stopped. A game on one device is saved in the browser.

### If a phone cannot connect

1. The phone has to be on the same Wi-Fi as the computer, not on mobile data or a guest network.
2. On first start Windows asks whether Node.js may use the network. Allow it for private networks.
3. If the computer has several network addresses, pick another one under the QR code in the lobby.
4. To change a port that is taken: `$env:PORT = 3100; pnpm host`

The phone screen turns off according to the phone's own settings. Browsers only allow keeping it on at a secure address, which a home network is not. When you turn it back on, the controller returns to where it was.

---

## Українська

Настільна 3D-гра про життя для 2–8 гравців, що працює в браузері. Грати можна на одному комп’ютері, у домашній мережі або на телевізорі з телефонами замість пультів. Перемагає найкраща сума Статків, Щастя і Знань, а ще в кожного є таємна життєва мрія. Гра розмовляє дев’ятьма мовами: чеською, англійською, українською, німецькою, французькою, словацькою, польською, італійською та іспанською. На кожному телефоні мова може бути інша.

### Запуск

Потрібні [Node.js 24](https://nodejs.org) і [pnpm 12](https://pnpm.io/installation).

```powershell
pnpm install
pnpm host
```

У вікні з’являться дві адреси. Першу (`http://localhost:3000`) відкрий на комп’ютері, друга для інших пристроїв у тій самій мережі. Українську мову обери на початковому екрані.

### Три способи грати

| Спосіб | Як почати |
| :----- | :-------- |
| Один пристрій | «Грати на цьому пристрої». Гравці ходять по черзі й передають пристрій для таємного вибору. |
| Телевізор і телефони | На комп’ютері, під’єднаному до телевізора, обери «Грати на телевізорі з телефонами». Гравці наводять телефони на QR-код. |
| Кожен за своїм комп’ютером | «Грати онлайн без телевізора» і надішли іншим код кімнати. |

Вільні місця займуть боти.

### Керування і збереження

На комп’ютері досить клавіатури: пробіл кидає кубики, цифри обирають варіант, а Tab з Enter відкривають усе інше. Гра зберігається після кожного ходу. Якщо вікно закрилося, знову запусти `pnpm host` і онови сторінку на телевізорі й телефонах.

### Якщо телефон не під’єднується

1. Телефон має бути в тій самій мережі Wi-Fi, що й комп’ютер, а не в мобільній чи гостьовій мережі.
2. Під час першого запуску Windows запитає, чи може Node.js працювати в мережі. Дозволь це для приватних мереж.
3. Якщо комп’ютер має кілька адрес, іншу можна обрати під QR-кодом.
