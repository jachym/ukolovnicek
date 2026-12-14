# 1. Analýza

## Diagnóza

### Kontext
- Role: manažer produktového týmu, zároveň product owner několika produktů.
- Porady: 1–10 denně. Externí porady se nahrávají, interní částečně (Claude Meetings).
- Sprint: 2 týdny, pátek ráno → čtvrtek večer.
- Primárně řeším vlastní úkoly. Shrnutí porady pro tým je vítaný bonus.

### Typy úkolů
- Ad-hoc úkoly z porad a chatů.
- Produktová práce ve sprintu (issue tracker).
- Review práce členů týmu.
- Opakované rutiny:
  - měsíčně: vyplnit a zkontrolovat OKR a KPI tabulky, 1:1 a evaluace členů týmu, evaluace dokončených epiců,
  - každý sprint: revize nápadů v Jira Product Discovery.
- Dlouhodobé věci: strategie, průzkum trhu, nápady.

### Kde se úkoly ztrácejí
| Fáze | Příčina |
|---|---|
| Zachycení | Na poradě musím dávat pozor, nemůžu psát. Sliby v chatech nikam nezapisuju. |
| Třídění | Netřídím. Úkoly nemají horizont ani velikost. |
| Návrat | Špatná prioritizace: zasekne mě první velký úkol, místo abych udělal rychlé věci a pokračoval velkými. |

Dřívější řešení (papír) fungovalo jen pro zachycení. Třídit se na něm nedalo a návrat záležel na disciplíně.

## Inventura zdrojů

Data z nástrojů k polovině prosince 2026, anonymizovaná.

### Linear (issue tracker)
- Přiřazeno mně: 4× Todo, 6× In Review, 17× Backlog, Triage prázdná. Za 30 dní dokončen 1 issue.
- Priorita, termín a odhad velikosti se skoro nepoužívají, takže nejde vybrat rychlé úkoly.
- Část issues visí ve stavu In Review měsíce.
- Úkoly zachycené ve spěchu mají jen titulek, bez kontextu. Bez lepšího místa skončily v příštím sprintu, i když šlo o úkol typu „přečíst a pochopit“ na tento týden.
- **Skrytá fronta**: review práce kolegů se značí labelem a v pohledu „moje issues“ není vidět. Typicky 3–5 otevřených položek.
- Žádné opakované issues pro rutiny.

### Slack
- Uložené zprávy ani připomínky nepoužívám.
- Zprávy sobě: jen automatický týdenní digest.
- **Sliby ve vláknech** („předám to dál“, „podívám se na to ještě jednou“) nejsou nikde zapsané.

### Google Chat
- Úkoly od nadřízeného i ze skupin kolegů.
- Claude k němu nemá přístup (konektor neexistuje, přes Gmail se chaty dohledat nedají). Zachycení proto musí být ruční, jedním gestem.

### Claude Meetings
- Už teď běží na části interních porad a automaticky vytahuje action items i se jmény.
- Action items ale nikam dál nevedou: úkoly z porad zůstávají „open“ a do seznamu se nedostanou.
- Ověřeno: z porady jde udělat shrnutí pro tým a vytáhnout vlastní úkoly.

### Jira Product Discovery
- Zhruba 150 otevřených nápadů, kde jsem autor nebo řešitel. Nové insighty se k nim nelinkují.
- Funguje jako archiv, ne jako místo, kam se vracím.

## Závěry
1. Úkoly přicházejí z **5 zdrojů**: porady, přiřazené issues, review fronta, sliby ve Slacku, sliby v Google Chatu. Na jednom místě je vidět jen jeden.
2. Issue tracker pokrývá horizont „sprint“. Pro **hned / dnes / týden** chybí vrstva.
3. Chybí **velikost úkolu**, takže nejde vybírat rychlé úkoly.
4. Zachycení z porad technicky funguje. Chybí krok **„action items → můj seznam“**.
5. Zachycení musí jít jedním gestem i ze zdrojů, které automatika nevidí.
6. Nápady a strategie nejsou úkoly s termínem. Zachytávají se stejně, při třídění se odkloní do JPD.
