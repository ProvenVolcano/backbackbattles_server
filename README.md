# Item Battles Server

Jednoduchá hra inspirovaná Backpack Battles. Hráč si zadá jméno hrdiny a během 10 kol vybírá vždy dva předměty do svého batohu.
Po každém kole se jeho sestava utká s buildem jiného hráče ze stejného kola. Souboj probíhá automaticky na serveru: předměty se používají samy podle svých cooldownů a vyhraje ten, komu první klesne zdraví na 0.

Tento repozitář popisuje serverovou část. Klient se spouští zvlášť.

## Herní mechaniky

- **Zdraví:** každý bojovník začíná se 100 zdraví (maximum je 100).
- **Štít:** předměty jako Iron Helmet přidávají štít, který pohlcuje poškození dřív než zdraví.
- **Mana:** každý bojovník začíná s 30 many (maximum je 100).
  - Mana Crystal přidává 10 many (nad maximum se nedostane).
  - Fire Staff spotřebuje 10 many a udělí 20 poškození. Bez dostatku many se nic nestane.
- **Cooldowny:** každý předmět se používá automaticky po uplynutí svého cooldownu.
- **Nepřítel:** server si po každém kole uloží build hráče do `builds.json` (pro každé kolo posledních 100 buildů). Nepřítel se vybere náhodně z buildů jiných hráčů ve stejném kole a jmenuje se podle hráče, kterému build patřil.
  - Pokud pro dané kolo zatím žádný build jiného hráče neexistuje, vygeneruje se nepřítel „Evil goblin“ se stejným počtem náhodných předmětů, jako má hráč.
- Pokud souboj trvá déle než 5000 ticků, vyhrává ten, kdo má víc zdraví.

## Požadavky

- [Node.js](https://nodejs.org/) (doporučená aktuální LTS verze)
- npm (je součástí Node.js)

## Spuštění serveru

1. Přejděte do složky se `server.js`.

2. Pokud nemáte `package.json`, vytvořte ho a nainstalujte závislosti:

   ```bash
   npm init -y
   npm install express cors
   ```

3. Spusťte server:

   ```bash
   node server.js
   ```

4. V konzoli se objeví zpráva:

   ```
   Demo server running at http://localhost:3000
   ```

Server poslouchá na portu `3000`. Port lze změnit v konstantě `PORT` v `server.js`. Klient očekává API na adrese `http://localhost:3000/api` (konstanta `API_URL` v `script.js`).

## API

| Metoda | Cesta | Popis |
| ------ | ----- | ----- |
| GET | `/api/items` | Vrátí seznam všech dostupných předmětů. |
| POST | `/api/round` | Přijme `heroName`, `round`, `build` (pole ID předmětů) a `selectedItem`. Odehraje souboj, uloží build hráče a vrátí `enemyName`, `enemyBuild` a `result` (`win` / `loose`). Při chybějícím `build` nebo `round` vrátí 400. |
| GET | `/api/leaderboard` | Vrátí top 10 hráčů podle nejvyššího počtu výher v jedné hře. |


```
