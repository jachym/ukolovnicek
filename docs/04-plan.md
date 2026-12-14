# 4. Plán (schválený)

## Rozhodnutí
- Synchronizace: po–pá 8:15, 13:30, 17:00.
- Upozornění: souhrn do Slacku + desktopová notifikace aplikace.
- Do Linearu: jen tlačítkem, žádný automatický zápis.
- Nápady: revize v JPD jednou za sprint.
- Vývoj: aplikace jako artefakt v Claude, plánované úlohy v Claude; tento repozitář drží analýzu, plán a zdrojové kódy.

## Architektura

```
  Zdroje                         Claude                          Výstupy
  ──────                         ──────                          ───────
  Claude Meetings ─┐
  Slack (DM sobě, ─┤   plánované úlohy        ┌──────────────┐
   uložené zprávy) ├─► 8:15 / 13:30 / 17:00 ─►│  databáze    │◄─► aplikace Úkolovníček
  Linear review   ─┤   (sběr + návrh          │  úkolů       │     (Dnes / K potvrzení /
   fronta          │    zařazení)             └──────────────┘      Týden / Rutiny)
  Ruční zachycení ─┘                                │                    │
   (zkratka, chat)                                  ▼                    ▼
                                          souhrn do Slacku      tlačítko „Do Linearu“
                                                                 živý pohled na Linear
```

- **Aplikace**: artefakt v Claude, instalovatelný jako desktopová aplikace na Linuxu (vlastní okno, ikona v liště, notifikace, globální klávesová zkratka pro rychlé zachycení).
- **Data**: databáze artefaktu je jediné místo pravdy. Čte a zapisuje ji aplikace i plánované úlohy.
- **Linear živě**: aplikace načítá přes konektor uživatele issues v aktuálním sprintu a review frontu. Nekopíruje je.
- **Slack**: vstup a souhrn po synchronizaci.

## Datový model úkolu

| Pole | Hodnoty |
|---|---|
| `title` | text |
| `source` | porada / slack / google-chat / linear / ručně |
| `link` | URL na zdroj |
| `target` | linear / osobní / jpd |
| `horizon` | hned / dnes / týden / sprint / příští-sprint / dlouhodobě |
| `size` | rychlý (≤ 15 min) / střední / velký |
| `status` | navrženo / ok / hotovo / zrušeno |
| `due` | datum (volitelně) |
| `note` | text |
| `linear_id` | identifikátor po přenosu do Linearu |
| `created_at`, `updated_at` | časové značky |

## Pohledy
1. **Dnes**: hned + dnes, rychlé úkoly nahoře, dnešní porady z kalendáře.
2. **K potvrzení**: stav „navrženo“; tlačítka OK / změnit horizont / → JPD / zahodit.
3. **Týden · Sprint**: včetně živých Linear issues a review fronty.
4. **Rutiny**: měsíční a sprintové opakované úkoly.

## Fáze
- **F0**: aplikace s databází, pohledy Dnes a K potvrzení, ruční úpravy a rychlé přidání.
- **F1**: plánované úlohy po–pá 8:15 / 13:30 / 17:00 (porady, Slack, review fronta → „navrženo“ + souhrn do Slacku); pátek 8:00 přehled sprintu + revize JPD.
- **F2**: živý Linear v aplikaci, tlačítko „Do Linearu“, rutiny, desktopová instalace s notifikacemi a zkratkou.
- **F3** (volitelně): „Navrhni třídění“ přímo v aplikaci, diktování.
- **Retro** po týdenním pilotu.

## Pilot
- Jeden pracovní týden, včetně konce a začátku sprintu (otestuje i sprintový rituál).
- Na retru se měří: co propadlo, kterou fázi jsem vynechával, kolik úkolů zůstalo „navrženo“ déle než den.
