# Úkol 01: Redesign podle návrhu + testovací základ

Branch: `feat/redesign-v1`

## Cíl
Přestavět `app/index.html` (prototyp v0) podle `docs/05-design.md` a položit testovací základ. Rozsah fáze F0 – bez Linearu, Slacku a desktopových funkcí.

## Kroky
1. Přečti `CLAUDE.md`, `docs/04-plan.md`, `docs/05-design.md` a mockupy v `design/`.
2. Navrhni plán (krátce) a ukaž ho, než začneš psát kód.
3. Vytáhni čisté funkce z `app/index.html` do `app/logic.js`:
   `filterView(tasks, view)`, `sortTasks`, `groupToday`, `counts`, `isStale(task, now)`, `fmtDue`, `newTask(input, now)`.
4. Jednotkové testy `tests/unit/logic.test.js` (`node --test`).
5. Přestav UI: paleta a typografie z návrhu, pohledy Dnes · K potvrzení · Týden · Sprint · Později · Hotovo, pravý panel na Dnes (porady zatím vynech, box „K potvrzení“ a review fronta z úkolů s `source` obsahujícím „review“), klávesové zkratky z tabulky.
6. E2E: `tests/e2e/` – Playwright, lokální statický server, mock `claude.use("db")` v `tests/e2e/mock-claude.js` (injektovaný přes `page.addInitScript`). Scénáře:
   - prázdná databáze → prázdný stav,
   - přidat úkol → objeví se v Dnes,
   - potvrdit navržený (klik i Enter) → zmizí z K potvrzení,
   - změnit horizont → přesune se do Týdne,
   - odškrtnout → je v Hotovo,
   - `claude.use` vrátí `null` → hláška, žádná chyba v konzoli,
   - mobil 390 px + tmavý režim → screenshot.
7. `package.json` se skripty `test:unit`, `test:e2e`, `test`.
8. `.github/workflows/test.yml` – obě sady na každý PR.
9. PR do `main` s popisem a screenshoty (`tests/e2e/screenshots/`).

## Hotovo když
- `npm test` je zelený.
- Stávající data v databázi (pole podle `CLAUDE.md`) se zobrazí bez úprav.
- PR je otevřený.
