# Úkolovníček – pravidla pro agenty

Osobní aplikace na správu úkolů. Kontext a rozhodnutí jsou v `docs/` (začni `docs/04-plan.md`), vizuální návrh v `docs/05-design.md` a `design/`.

## Architektura
- Aplikace běží jako **artefakt v Claude**: statické soubory `app/` (žádný build krok, žádný bundler, žádný backend).
- `app/index.html` – stránka (markup, styly, UI kód).
- `app/logic.js` – **čisté funkce** bez DOM a bez `claude.*` (filtry pohledů, řazení, horizonty, velikosti, formátování dat). Načítá se v `index.html` přes `<script src="logic.js">` a v testech přes `require`/`import`. Export: `globalThis.UkLogic = {...}` a zároveň `module.exports` když existuje.
- Data jen přes `const db = await claude.use("db")`, kolekce `tasks`, jeden dokument na úkol (`tasks/<id>`). `claude.use` může vrátit `null` – aplikace se musí vykreslit i bez něj.
- Hodnoty z databáze nikdy nevkládej jako HTML: escapuj nebo `textContent`. Odkazy jen `https://`.

## Datový model (`tasks/<id>`) – nesmí se rozbít
`title, horizon (hned|dnes|tyden|sprint|pristi|pozdeji), size (rychly|stredni|velky), status (navrzeno|ok|hotovo|zruseno), source, target (linear|osobni|jpd), link, note, due (YYYY-MM-DD|""), created_at, updated_at (ISO)`.
Nová pole jen jako volitelná. Existující data musí dál fungovat.

## Omezení prostředí artefaktu
- Skripty jen inline, vlastní soubory nebo cdnjs/jsdelivr/unpkg. Žádný `fetch` na cizí hosty.
- Žádné `alert/confirm/prompt`, žádné stahování, `localStorage` jen pro drobnosti (zapamatovaný pohled).
- Klávesové zkratky jen když fokus není v inputu.

## Design
- Řiď se `docs/05-design.md`. Paleta, písmo a pohledy odtamtud; žádné jiné barvy.
- Funguje od 360 px šířky, ve světlém i tmavém režimu (`prefers-color-scheme` + `data-theme` na `<html>`).
- Ovládací prvky ≥ 44 px, viditelný focus, kontrast textu ≥ 4.5:1.

## Prostředí
- Node.js 22 (LTS). V `package.json` uveď `"engines": {"node": ">=22"}`, CI běží na Node 22.
- Žádné další runtime závislosti aplikace; dev závislosti jen pro testy (Playwright, statický server).

## Testy (povinné před každým PR)
- Jednotkové: `node --test tests/unit` – každá funkce v `logic.js`.
- E2E: `npx playwright test` – otevírá `app/index.html` přes lokální statický server, `claude.use("db")` nahrazuje mock z `tests/e2e/mock-claude.js` (in-memory, s `onSnapshot`).
- Nový kód = nový test. Rozbitý test se opravuje, ne maže.

## Git
- Větev na úkol (`feat/...`, `fix/...`), malé commity, pull request s popisem a screenshoty (Playwright).
- Do `main` jen přes PR.
- Nikdy necommituj: klíče, tokeny, `.env`, jména lidí, název firmy, reálné úkoly. Ukázková data jsou vymyšlená.

## Deploy
- Deploy dělá Claude s přístupem k artefaktům (publikace `app/*` do artefaktu „Úkolovníček“). Agent v repozitáři jen připraví merge do `main` a tag `vX.Y`.
