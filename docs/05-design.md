# 5. Design (schválený)

Zdroj: mockupy v `design/*.dc.html` (návrhové plátno v Claude). Tento dokument je závazná specifikace pro implementaci.

## Paleta – pastelové odstíny
**Od v1.2 je aplikace vždy světlá** (bílé pozadí, ignoruje `prefers-color-scheme` i `data-theme`). Sloupec „Tmavý“ zůstává jen pro případný návrat tmavého režimu.

| Token | Světlý | Tmavý | Použití |
|---|---|---|---|
| `--bg` | `#ffffff` | `#1d3b2f` | pozadí |
| `--ink` | `#1d3b2f` | `#eef3f0` | text, tmavá tlačítka |
| `--mute` | `#5a5a5a` | `#a9b8b0` | sekundární text |
| `--tint` | `#d6f1e4` | `#24463a` | hlavička, velké plochy |
| `--mint` | `#a8e0c5` | `#b5ecd2` | štítky „rychlý“, „hned“, OK tlačítko, aktivní záložka |
| `--card` | `#eef8f3` | `#24463a` | karty, sekundární tlačítka |
| `--rule` | `#e2ece7` | `#2c5244` | linky |
| `--pink` | `#fbdde6` | `#4a2a35` | co čeká na mě: k potvrzení, kolize, stárnoucí review |
| `--pinki` | `#8a3550` | `#fbdde6` | text na růžové |
| `--link` | `#2f7a58` | `#b5ecd2` | odkazy |

Písmo: **Schibsted Grotesk** 400/600/800 (Google Fonts). Nadpis 44 px / 800, sekce 20 px / 800, text 16 px, metadata 13 px.
Bez stínů, bez zaoblení, bez gradientů. Plochy jsou ploché barevné bloky.

## Obrazovky
1. **Dnes** (`design/Main.dc.html`)
   - Hlavička (tint): název, datum + „sprint končí za N dní“, tři čísla (dnes · rychlé · k potvrzení – růžově).
   - Pole „Nový úkol…“ + Přidat.
   - Záložky: Dnes · K potvrzení · Týden · Sprint · Později · Rutiny (počty v odznáčcích; K potvrzení růžově).
   - Obsah: sekce **Rychlé · do 15 minut** (hned + rychlé), **Dnes**, šedý box **Až bude čas: z týdne** (3 položky jedním řádkem).
   - Pravý panel (340 px): Porady dnes (kolize růžově) · box „N úkolů čeká na potvrzení“ s tlačítkem Projít · Review fronta (odkazy).
2. **K potvrzení** (`design/Potvrdit.dc.html`)
   - Růžová hlavička „N úkoly k potvrzení“ + „Potvrdit vše (A)“.
   - Karty: název, zdroj + stáří, citace zdroje, návrh (horizont · velikost · cíl), akce OK (Enter) · výběr horizontu · → Linear (L) · → JPD (J) · Zahodit (X). Aktivní karta má 2px rámeček.
   - Panel: nápověda kláves (J/K, Enter, 1–6, Q, L, X), „Odkud přišly“ (pruhy podle zdroje).
3. **Týden a sprint** (`design/Tyden.dc.html`)
   - Tmavá hlavička, průběh sprintu (pruh).
   - Čtyři sloupce: Tento týden · Sprint (Linear, jen čtení) · Review fronta (čeká > 7 dní = růžově) · Rutiny + Příští sprint.
4. **Mobil** (`design/Mobil.dc.html`) – Dnes na 390 px, pole pro zachycení dole. Mockup je v tmavém režimu; od v1.2 se používá světlé provedení.
5. **Vše** (bez mockupu, doplněno ve v1.1) – všechny otevřené úkoly v sekcích podle horizontu (Hned → Dlouhodobě, s počty), řádky stejné jako v ostatních seznamech. Hotové a zrušené ne.
6. **Popis úkolu** (bez mockupu, v1.3) – klik na název úkolu (v K potvrzení tlačítko Popis nebo `E`) rozbalí pod řádkem detail: popis jako text se zachovanými řádky, Upravit (víceřádkové pole, Ctrl+Enter uloží, Esc zruší), „Udělat z toho kroky“ (Claude přepíše na číslované kroky; návrh se ukáže v rámečku mint a uloží se až po „Použít“). Úkol s popisem má štítek „popis“. Od v1.5 je v detailu nahoře řádek **#N · Zdroj (výběr) · Odkaz (https://, uloží Enter nebo opuštění pole) · Kopírovat #N** (zkopíruje „#N Název“).
7. **Rychlé zachycení** (`design/Zachyceni.dc.html`) – malé okno: textarea, návrh od Claude (štítky), Upravit / Uložit (Enter). Esc zavře.
8. **Hledání** (bez mockupu, v1.4) – pole „Hledat…“ v liště záložek (na mobilu pod nimi). Při psaní obsah ukáže výsledky místo pohledu: „Hledání: N úkolů“, sekce Otevřené a Hotové (zrušené ne), řádky stejné jako jinde. Hledá v názvu, popisu, poznámce a zdroji, bez diakritiky a velikosti písmen, všechna slova musí sedět. Shoda jen v popisu/poznámce ukáže pod názvem úryvek. Žádná záložka není zvýrazněná; ✕, Esc nebo přepnutí záložky hledání zruší.
9. **Čísla úkolů** (v1.5) – každý úkol má číslo `#N` (tučně na začátku metadat řádku, v kartě K potvrzení před zdrojem). Zdroj je v metadatech jako text, s odkazem jako „Slack ↗“. Hledání `#N` najde právě tento úkol.

## Klávesy
| Kde | Klávesa | Akce |
|---|---|---|
| všude | `N` | fokus do „Nový úkol“ |
| všude | `/` | fokus do „Hledat“ (Esc v poli hledání zruší) |
| všude | `G` pak `D/P/T/S/V` | přepnout pohled (V = Vše) |
| K potvrzení | `J`/`K` | další/předchozí |
| K potvrzení | `Enter` | OK |
| K potvrzení | `1`–`6` | horizont hned…dlouhodobě |
| K potvrzení | `Q` | přepnout „rychlý“ |
| K potvrzení | `L` / `X` | → Linear / zahodit |
| K potvrzení | `E` | popis aktivní karty |
| popis | `Ctrl+Enter` / `Esc` | uložit / zrušit úpravu (Esc mimo pole zavře detail) |
| K potvrzení | `A` | potvrdit vše |
