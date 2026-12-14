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

## Vývojový proces (agentní vývoj)

Každá fáze (F0–F3) prochází stejnou pipeline. Každý krok dělá agent, mezi kroky je schvalovací brána (✋), kde rozhoduje člověk.

```
 1. Design ──✋──► 2. Kód ──► 3. Testy ──✋──► 4. Deploy ──► 5. Ověření v provozu
```

### 1. Návrh designu
- **Kdo**: Claude, typ artefaktu *Design* (plátno s obrazovkami).
- **Vstup**: pohledy a datový model z tohoto plánu.
- **Výstup**: mockupy pohledů Dnes, K potvrzení, Týden/Sprint, Rutiny + stav na mobilu a v tmavém režimu. Popis interakcí (klávesové zkratky, potvrzování).
- **✋ Brána**: výběr a schválení návrhu.

### 2. Vývoj kódu
- **Kdo**: Claude Code nad tímto repozitářem (lokálně nebo v cloudu).
- **Pravidla** v `CLAUDE.md`: jedna HTML stránka `app/index.html` bez build kroku; logika v čistých funkcích; data jen přes `claude.use("db")`; žádné klíče ani osobní data v repozitáři.
- **Postup**: větev na fázi → malé commity → pull request s popisem a screenshoty.

### 3. Testy
- **Jednotkové**: čisté funkce (řazení, filtry pohledů, horizonty, velikosti) v `app/logic.js`, testy `node --test`.
- **End-to-end**: Playwright otevře `app/index.html` s náhradou `claude.use("db")` (in-memory databáze) a projde scénáře: přidat úkol, potvrdit navržený, přesunout horizont, odškrtnout, prázdný stav, chyba načtení.
- **Vizuální kontrola**: screenshot ve skutečném prohlížeči artefaktů (světlý/tmavý režim, 360 px).
- **CI**: GitHub Actions spustí obě sady testů na každý pull request.
- **✋ Brána**: zelené testy + review pull requestu.

### 4. Deploy
- **Aplikace**: po merge do `main` Claude publikuje `app/index.html` do artefaktu (nová verze; starší verze zůstávají v historii artefaktu → rollback).
- **Databáze**: změny schématu jen zpětně kompatibilní; případná migrace jako samostatný skript, který Claude spustí přes db API.
- **Plánované úlohy**: jejich zadání (prompty) leží v `sync/*.md`; deploy = aktualizace plánovaných úloh podle těchto souborů.
- **Verze**: tag `vX.Y` v gitu + číslo verze v patičce aplikace.

### 5. Ověření v provozu
- Den používání, pak krátké retro: co funguje, co upravit → další iterace.

### Struktura repozitáře
```
app/index.html      aplikace (artefakt)
app/logic.js        čisté funkce (sdílené s testy)
tests/unit/         node --test
tests/e2e/          Playwright + mock db
sync/               zadání plánovaných úloh
docs/               analýza, kritéria, varianty, plán
CLAUDE.md           pravidla pro agenty
```

## Pilot
- Jeden pracovní týden, včetně konce a začátku sprintu (otestuje i sprintový rituál).
- Na retru se měří: co propadlo, kterou fázi jsem vynechával, kolik úkolů zůstalo „navrženo“ déle než den.
