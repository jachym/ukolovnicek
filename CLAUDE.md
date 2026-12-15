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
Volitelná pole: `description` (delší víceřádkový text – popis, návod; od v1.3). `note` zůstává krátká citace ze zdroje.
`num` (celé číslo ≥ 1, od v1.5) – číslo úkolu `#N` pro odkazování; nový úkol (i ze synchronizace) dostane `max(num) + 1`, staré bez čísla očísluje aplikace podle `created_at`. `source`: `ručně | slack | porada | linear | e-mail | google-chat` (starší jiné hodnoty zůstávají platné), `link` = odkaz na původní zprávu/issue.
Nová pole jen jako volitelná. Existující data musí dál fungovat.

## Omezení prostředí artefaktu
- Skripty jen inline, vlastní soubory nebo cdnjs/jsdelivr/unpkg. Žádný `fetch` na cizí hosty.
- Žádné `alert/confirm/prompt`, žádné stahování, `localStorage` jen pro drobnosti (zapamatovaný pohled).
- Klávesové zkratky jen když fokus není v inputu.

## Design
- Řiď se `docs/05-design.md`. Paleta, písmo a pohledy odtamtud; žádné jiné barvy.
- Funguje od 360 px šířky. Vždy světlý režim (bílé pozadí), i když systém nebo claude.ai (`data-theme` na `<html>`) chce tmavý – rozhodnutí v1.2.
- Ovládací prvky ≥ 44 px, viditelný focus, kontrast textu ≥ 4.5:1.

## Prostředí
- Node.js 22 (LTS). V `package.json` uveď `"engines": {"node": ">=22"}`, CI běží na Node 22.
- Žádné další runtime závislosti aplikace; dev závislosti jen pro testy (Playwright, statický server).

## Testy (povinné před každým PR)
- Jednotkové: `npm run test:unit` (= `node --test "tests/unit/*.test.js"`; samotný adresář Node 22 neumí) – každá funkce v `logic.js`.
- E2E: `npx playwright test` – otevírá `app/index.html` přes lokální statický server, `claude.use("db")` nahrazuje mock z `tests/e2e/mock-claude.js` (in-memory, s `onSnapshot`).
- Nový kód = nový test. Rozbitý test se opravuje, ne maže.

## Git
- Větev na úkol (`feat/...`, `fix/...`), malé commity, pull request s popisem a screenshoty (Playwright).
- Do `main` jen přes PR.
- Nikdy necommituj: klíče, tokeny, `.env`, jména lidí, název firmy, reálné úkoly. Ukázková data jsou vymyšlená.

## Deploy
- Deploy dělá Claude s přístupem k artefaktům (publikace `app/*` do artefaktu „Úkolovníček“). Agent v repozitáři jen připraví merge do `main` a tag `vX.Y`.
- Aplikace v artefaktu je **kopie** souborů `app/`. Reload stránky novou verzi nenačte, dokud není publikovaná.
- Každá změna v `app/` zvýší `VERSION` v `app/index.html` (patch `vX.Y.Z` pro opravy, minor `vX.Y` pro novou funkci).

### Povinné zakončení každého PR, který mění `app/`
Po merge do `main` vypiš uživateli přesně tento blok (vyplněný), aby ho mohl vložit do Claude:

```
nasaď vX.Y
- commit: <krátký hash merge commitu>
- změny: <1–3 odrážky, co uvidím v aplikaci>
- datový model: beze změny | nové volitelné pole <název>
- testy: npm test zelené (<počet> unit, <počet> e2e)
```

Pokud se mění datový model nebo je potřeba migrace dat, napiš to do bloku na samostatný řádek `MIGRACE: …` a nic nenasazuj, dokud to uživatel nepotvrdí.
