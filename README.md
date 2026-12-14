# Úkolovníček

Osobní systém pro správu úkolů manažera, který dostává práci z mnoha směrů najednou: porady, issue tracker, review fronta, Slack, Google Chat.

Mozkem systému je Claude: sbírá úkoly ze zdrojů, navrhuje jejich zařazení a připomíná se. Uživatel jen potvrzuje.

## Problém

Úkoly se ztrácejí ve třech fázích:

1. **Zachycení**: na poradě nejde psát a zároveň dávat pozor; sliby v chatech se nikam nezapíšou.
2. **Třídění**: zapsané úkoly nikdy nedostanou horizont ani velikost.
3. **Návrat**: chybí pohled „co dnes“, takže první velký úkol zablokuje drobné rychlé věci.

## Řešení v kostce

- **Zachycení bez psaní**: porady nahrává a vyhodnocuje Claude; z chatů jedno gesto (zpráva sobě ve Slacku, globální klávesová zkratka).
- **Třídění navrhuje Claude** třikrát denně (8:15, 13:30, 17:00); uživatel jen potvrdí.
- **Jeden seznam** v aplikaci v Claude, s pohledem „Dnes“ (rychlé úkoly nahoře).
- **Tři cíle**: produktová práce → Linear, osobní/manažerské věci → Úkolovníček, nápady a strategie → Jira Product Discovery.

## Dokumentace

| Dokument | Obsah |
|---|---|
| [docs/01-analyza.md](docs/01-analyza.md) | Diagnóza a inventura zdrojů úkolů |
| [docs/02-kriteria.md](docs/02-kriteria.md) | Schválená kritéria řešení |
| [docs/03-varianty.md](docs/03-varianty.md) | Zvažované varianty a proč vyhrála ta zvolená |
| [docs/04-plan.md](docs/04-plan.md) | Architektura, datový model, fáze vývoje, rozhodnutí |
| [docs/05-design.md](docs/05-design.md) | Schválený design: paleta, obrazovky, klávesy |
| [CLAUDE.md](CLAUDE.md) | Pravidla pro agenty |
| [tasks/](tasks/) | Zadání pro agentní kola |

## Vývoj

Aplikace jsou statické soubory v `app/` bez build kroku. Testy (Node.js 22):

```sh
npm install
npx playwright install chromium
npm test            # jednotkové (node --test) + E2E (Playwright)
npm run serve       # app/ na http://127.0.0.1:4173 (bez databáze)
```

## Stav

- [x] Diagnóza, inventura, kritéria, výběr varianty
- [x] Plán schválen
- [x] F0 prototyp: aplikace s databází, pohledy Dnes a K potvrzení (`app/index.html`)
- [x] Redesign podle návrhu, jednotkové a E2E testy, CI (`tasks/01`)
- [ ] Vývojová pipeline: design → kód → testy → deploy (viz [plán](docs/04-plan.md#vývojový-proces-agentní-vývoj))
- [ ] F1: plánované synchronizace a souhrn do Slacku
- [ ] F2: živý Linear, tlačítko „Do Linearu“, rutiny, desktopová instalace
- [ ] F3: třídění přímo v aplikaci, diktování
- [ ] Retro po týdenním pilotu

## Postup, kterým řešení vzniklo

1. Diagnóza: kde přesně se úkoly ztrácejí.
2. Inventura: kde úkoly reálně leží (data z nástrojů, ne dojmy).
3. Kritéria: měřitelné požadavky, podle kterých se hodnotí varianty.
4. Varianty a týdenní pilot.
5. Retrospektiva, teprve potom automatizace.
