// @ts-check
const { test, expect } = require("@playwright/test");
const path = require("node:path");

const MOCK = path.join(__dirname, "mock-claude.js");
const SHOTS = path.join(__dirname, "screenshots");
const NOW = new Date("2026-12-14T09:00:00+01:00");
const ago = (days) => new Date(NOW.getTime() - days * 86400000).toISOString();

/** Vymyšlená ukázková data. */
const task = (id, o) => ({ id, title: id, horizon: "dnes", size: "stredni", status: "ok", source: "ručně", target: "osobni", link: "", note: "", due: "", created_at: ago(1), updated_at: ago(1), ...o });
const SEED = [
  task("q1", { title: "Odpovědět, dokdy pošlu podklady k prezentaci", horizon: "hned", size: "rychly", source: "chat" }),
  task("q2", { title: "Potvrdit termín workshopu", size: "rychly", source: "slack" }),
  task("d1", { title: "Projít návrh rozpočtu na příští kvartál", source: "porada", target: "linear", due: "2026-12-15" }),
  task("w1", { title: "Vyzkoušet nové nastavení vydání", horizon: "tyden", due: "2026-12-17" }),
  task("w2", { title: "Sepsat poznámky z retra", horizon: "tyden", size: "rychly" }),
  task("r1", { title: "Úprava exportu do CSV", horizon: "tyden", source: "linear review", link: "https://example.com/review/1", created_at: ago(10) }),
  task("r2", { title: "Oprava řazení v tabulce", horizon: "tyden", source: "linear review", link: "https://example.com/review/2", created_at: ago(2) }),
  task("s1", { title: "Připravit ukázku pro sprint review", horizon: "sprint", size: "velky" }),
  task("p1", { title: "Nápad: tmavý režim v exportech", horizon: "pozdeji", target: "jpd" }),
  task("n1", { title: "Odpovědět na dotaz k plánu vydání", status: "navrzeno", size: "rychly", source: "slack", note: "…kdy proběhnou další kroky?", created_at: ago(12) }),
  task("n2", { title: "Navrhnout strukturu stránek týmu", status: "navrzeno", horizon: "tyden", source: "porada", created_at: ago(3) }),
  task("n3", { title: "Domluvit navazující schůzku", status: "navrzeno", horizon: "tyden", size: "rychly", source: "porada", created_at: ago(3) }),
  task("i1", { title: "Obnovit certifikát na testovacím serveru", horizon: "tyden", description: "přihlásit se na test-01, spustit renew skript\npak restart nginx a zkontrolovat https://example.com" }),
  task("h1", { title: "Objednat nové klávesnice", status: "hotovo", updated_at: ago(1) }),
  task("x1", { title: "Zrušený úkol", status: "zruseno" }),
];

/** Otevře aplikaci s mockem databáze. */
async function open(page, { seed = SEED, nullDb = false, hash = "", sample, sampleErr } = {}) {
  await page.clock.setFixedTime(NOW);
  await page.addInitScript(({ seed, nullDb, sample, sampleErr }) => {
    window.__UK_SEED = seed; window.__UK_DB_NULL = nullDb;
    if (sample !== undefined) window.__UK_SAMPLE = sample;
    if (sampleErr) window.__UK_SAMPLE_ERR = sampleErr;
  }, { seed, nullDb, sample: sample ?? null, sampleErr });
  if (sample === undefined) await page.addInitScript(() => { delete window.__UK_SAMPLE; });
  await page.addInitScript({ path: MOCK });
  await page.goto("/index.html" + hash);
}
const row = (page, title) => page.locator("li.row", { hasText: title });
const dump = (page) => page.evaluate(() => window.__UK_DB.dump());
const tab = (page, name) => page.getByRole("navigation", { name: "Pohledy" }).getByRole("button", { name });

test("prázdná databáze → prázdný stav", async ({ page }) => {
  await open(page, { seed: [] });
  await expect(page.getByText("Na dnes nic.")).toBeVisible();
  await expect(page.getByText("Nic nečeká na potvrzení")).toBeVisible();
  await tab(page, /K potvrzení/).click();
  await expect(page.locator("#content")).toContainText("Nic nečeká na potvrzení.");
});

test("Dnes: sekce, panel a počty", async ({ page }) => {
  await open(page);
  const quick = page.locator("section", { has: page.getByRole("heading", { name: "Rychlé · do 15 minut" }) });
  await expect(quick.locator("li.row")).toHaveCount(3); // q1, q2, n1 (navržený rychlý)
  await expect(page.getByRole("heading", { name: "Dnes", exact: true })).toBeVisible();
  await expect(page.getByText("Až bude čas: z týdne")).toBeVisible();
  await expect(page.locator("aside")).toContainText("3 úkoly čekají na potvrzení");
  await expect(page.locator("aside .rq li")).toHaveCount(2);
  await expect(page.locator("aside .rq li.old")).toContainText("Úprava exportu do CSV");
  await expect(tab(page, /K potvrzení/)).toContainText("3");
  await expect(row(page, "Odpovědět na dotaz k plánu vydání")).toHaveClass(/pend/);
});

test("přidat úkol → objeví se v Dnes a v databázi", async ({ page }) => {
  await open(page);
  await page.getByLabel("Nový úkol").fill("Zavolat kvůli opravě kola");
  await page.getByRole("button", { name: "Přidat" }).click();
  await expect(row(page, "Zavolat kvůli opravě kola")).toBeVisible();
  await expect(page.getByLabel("Nový úkol")).toHaveValue("");
  const dump = await page.evaluate(() => window.__UK_DB.dump());
  const saved = Object.values(dump).find((t) => t.title === "Zavolat kvůli opravě kola");
  expect(saved).toMatchObject({ horizon: "dnes", size: "stredni", status: "ok", source: "ručně", target: "osobni", due: "" });
});

test("přidat úkol Enterem a zkratkou N", async ({ page }) => {
  await open(page);
  await page.locator("body").press("n");
  await expect(page.getByLabel("Nový úkol")).toBeFocused();
  await page.keyboard.type("Koupit baterky");
  await page.keyboard.press("Enter");
  await expect(row(page, "Koupit baterky")).toBeVisible();
});

test("potvrdit navržený klikem → zmizí z K potvrzení", async ({ page }) => {
  await open(page, { hash: "#potvrdit" });
  await expect(page.locator("article.card")).toHaveCount(3);
  await expect(page.locator(".pban")).toContainText("3 úkoly k potvrzení");
  await page.getByRole("button", { name: "OK (Enter)" }).click();
  await expect(page.locator("article.card")).toHaveCount(2);
  await expect(page.locator("article.card", { hasText: "Odpovědět na dotaz k plánu vydání" })).toHaveCount(0);
  await expect(tab(page, /K potvrzení/)).toContainText("2");
  const dump = await page.evaluate(() => window.__UK_DB.dump());
  expect(dump["tasks/n1"].status).toBe("ok");
});

test("potvrdit navržený Enterem → zmizí z K potvrzení", async ({ page }) => {
  await open(page, { hash: "#potvrdit" });
  await expect(page.locator("article.card.on")).toContainText("Odpovědět na dotaz k plánu vydání");
  await page.keyboard.press("Enter");
  await expect(page.locator("article.card")).toHaveCount(2);
  await expect(page.locator("article.card.on")).toContainText("Domluvit navazující schůzku");
});

test("K potvrzení: klávesy J/K, 1–6, Q, X, A", async ({ page }) => {
  await open(page, { hash: "#potvrdit" });
  await page.keyboard.press("j");
  await expect(page.locator("article.card.on")).toContainText("Domluvit navazující schůzku");
  await page.keyboard.press("k");
  await expect(page.locator("article.card.on")).toContainText("Odpovědět na dotaz");
  await page.keyboard.press("6");
  await expect.poll(() => page.evaluate(() => window.__UK_DB.dump()["tasks/n1"].horizon)).toBe("pozdeji");
  // aktivní karta zůstává na stejném úkolu, i když se přeřadil
  await expect(page.locator("article.card.on")).toContainText("Odpovědět na dotaz");
  await page.keyboard.press("q");
  await expect.poll(() => page.evaluate(() => window.__UK_DB.dump()["tasks/n1"].size)).toBe("stredni");
  await page.keyboard.press("x");
  await expect.poll(() => page.evaluate(() => window.__UK_DB.dump()["tasks/n1"].status)).toBe("zruseno");
  await page.keyboard.press("a");
  await expect(page.locator("#content")).toContainText("Nic nečeká na potvrzení.");
});

test("změnit horizont → přesune se do Týdne", async ({ page }) => {
  await open(page);
  await row(page, "Projít návrh rozpočtu").getByLabel("Horizont").selectOption("tyden");
  await expect(row(page, "Projít návrh rozpočtu")).toHaveCount(0);
  await tab(page, /Týden/).click();
  await expect(row(page, "Projít návrh rozpočtu")).toBeVisible();
});

test("odškrtnout → je v Hotovo", async ({ page }) => {
  await open(page);
  await page.getByLabel("Hotovo: Potvrdit termín workshopu").click();
  await expect(row(page, "Potvrdit termín workshopu")).toHaveCount(0);
  await tab(page, /Hotovo/).click();
  await expect(row(page, "Potvrdit termín workshopu")).toHaveClass(/done/);
  await expect(page.locator("li.row").first()).toContainText("Potvrdit termín workshopu");
});

test("klávesy G + D/P/T/S přepínají pohledy", async ({ page }) => {
  await open(page);
  await page.keyboard.press("g"); await page.keyboard.press("t");
  await expect(tab(page, /Týden/)).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("g"); await page.keyboard.press("s");
  await expect(row(page, "Připravit ukázku pro sprint review")).toBeVisible();
  await page.keyboard.press("g"); await page.keyboard.press("p");
  await expect(page.locator("article.card")).toHaveCount(3);
  await page.keyboard.press("g"); await page.keyboard.press("d");
  await expect(page).toHaveURL(/#dnes$/);
});

test("Vše: přehled otevřených úkolů po horizontech", async ({ page }) => {
  await open(page);
  await page.keyboard.press("g"); await page.keyboard.press("v");
  await expect(tab(page, /Vše/)).toHaveAttribute("aria-current", "page");
  await expect(tab(page, /Vše/)).toContainText("13");
  const heads = page.locator("#content h2");
  await expect(heads).toHaveText(["Hned · 1", "Dnes · 3", "Tento týden · 7", "Sprint · 1", "Dlouhodobě · 1"]);
  await expect(row(page, "Objednat nové klávesnice")).toHaveCount(0);
  await expect(row(page, "Zrušený úkol")).toHaveCount(0);
  await row(page, "Připravit ukázku pro sprint review").getByLabel("Horizont").selectOption("dnes");
  await expect(heads).toHaveText(["Hned · 1", "Dnes · 4", "Tento týden · 7", "Dlouhodobě · 1"]);
  await page.screenshot({ path: path.join(SHOTS, "desktop-vse.png"), fullPage: true });
});

test("Vše: prázdná databáze", async ({ page }) => {
  await open(page, { seed: [], hash: "#vse" });
  await expect(page.locator("#content")).toContainText("Žádné otevřené úkoly.");
});

test("stávající data bez nových polí se zobrazí", async ({ page }) => {
  await open(page, { seed: [{ id: "old", title: "Úkol ze staré verze", horizon: "dnes", size: "rychly", status: "ok" }, { id: "older", title: "Úkol úplně bez polí" }] });
  await expect(row(page, "Úkol ze staré verze")).toBeVisible();
  await tab(page, /Později/).click();
  await expect(row(page, "Úkol úplně bez polí")).toBeVisible();
});

test("hodnoty z databáze se nevkládají jako HTML", async ({ page }) => {
  await open(page, { seed: [task("evil", { title: '<img src=x onerror="window.__pwned=1">Zlý', link: "javascript:alert(1)" })] });
  await expect(row(page, "Zlý")).toContainText("<img");
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  await expect(row(page, "Zlý").locator("a")).toHaveCount(0);
});

test("claude.use vrátí null → hláška, žádná chyba v konzoli", async ({ page }) => {
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  await open(page, { nullDb: true });
  await expect(page.getByText("Databáze není dostupná.")).toBeVisible();
  await page.getByLabel("Nový úkol").fill("Něco");
  await page.getByLabel("Nový úkol").press("Enter");
  await expect(page.getByText("úkol nejde uložit")).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe("screenshoty", () => {
  test("desktop světlý – Dnes a K potvrzení", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await open(page);
    await expect(page.locator("li.row").first()).toBeVisible();
    await page.screenshot({ path: path.join(SHOTS, "desktop-dnes.png"), fullPage: true });
    await tab(page, /K potvrzení/).click();
    await expect(page.locator("article.card.on")).toBeVisible();
    await page.screenshot({ path: path.join(SHOTS, "desktop-potvrdit.png"), fullPage: true });
  });

  test("mobil 390 px – i při tmavém systému a data-theme=dark zůstane světlá", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page);
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(page.locator("li.row").first()).toBeVisible();
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(sw).toBeLessThanOrEqual(390);
    await expect(page.locator("form#add")).toHaveCSS("position", "fixed");
    await page.screenshot({ path: path.join(SHOTS, "mobil-dnes.png") });
    await tab(page, /K potvrzení/).click();
    await page.screenshot({ path: path.join(SHOTS, "mobil-potvrdit.png") });
  });

  test("360 px světlý bez vodorovného posunu", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, { hash: "#potvrdit" });
    await expect(page.locator("article.card.on")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});

test.describe("popis úkolu", () => {
  test("napsat popis, uložit, zůstane i po přepnutí pohledu", async ({ page }) => {
    await open(page);
    await row(page, "Potvrdit termín workshopu").getByRole("button", { name: "Potvrdit termín workshopu", exact: true }).click();
    const ta = page.getByLabel("Popis úkolu");
    await expect(ta).toBeFocused();
    await ta.fill("1. Napsat Petře\n2. Zarezervovat sál\n\n");
    await page.getByRole("button", { name: "Uložit (Ctrl+Enter)" }).click();
    await expect(row(page, "Potvrdit termín workshopu").locator(".desc")).toHaveText("1. Napsat Petře\n2. Zarezervovat sál");
    expect((await dump(page))["tasks/q2"].description).toBe("1. Napsat Petře\n2. Zarezervovat sál");
    await expect(row(page, "Potvrdit termín workshopu").locator(".meta")).toContainText("popis");
    await tab(page, /Vše/).click();
    await tab(page, /Dnes/).click();
    await row(page, "Potvrdit termín workshopu").getByRole("button", { name: "Potvrdit termín workshopu", exact: true }).click();
    await expect(row(page, "Potvrdit termín workshopu").locator(".desc")).toContainText("Zarezervovat sál");
  });

  test("Ctrl+Enter uloží, Esc zruší změny", async ({ page }) => {
    await open(page);
    const r = row(page, "Potvrdit termín workshopu");
    await r.getByRole("button", { name: "Potvrdit termín workshopu", exact: true }).click();
    await page.keyboard.type("první verze");
    await page.keyboard.press("Control+Enter");
    await expect(r.locator(".desc")).toHaveText("první verze");
    await r.getByRole("button", { name: "Upravit popis" }).click();
    await page.keyboard.type(" a změna");
    await page.keyboard.press("Escape");
    await expect(r.locator(".desc")).toHaveText("první verze");
    expect((await dump(page))["tasks/q2"].description).toBe("první verze");
    await page.keyboard.press("Escape");
    await expect(r.locator(".detail")).toHaveCount(0);
  });

  test("rozepsaný text přežije změnu dat z databáze", async ({ page }) => {
    await open(page);
    await row(page, "Potvrdit termín workshopu").getByRole("button", { name: "Potvrdit termín workshopu", exact: true }).click();
    await page.keyboard.type("rozepsáno");
    await page.evaluate(() => window.claude.use("db").then((db) => db.doc("tasks/w1").update({ title: "Jiný úkol změněn" })));
    await page.keyboard.type(" dál");
    await expect(page.getByLabel("Popis úkolu")).toHaveValue("rozepsáno dál");
    await expect(page.getByLabel("Popis úkolu")).toBeFocused();
  });

  test("popis se zobrazí jako text, ne HTML", async ({ page }) => {
    await open(page, { seed: [task("e", { title: "Zlý popis", description: '<img src=x onerror="window.__pwned=1">' })] });
    await page.getByRole("button", { name: "Zlý popis", exact: true }).click();
    await expect(page.locator(".desc")).toHaveText('<img src=x onerror="window.__pwned=1">');
    expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  });

  test("Udělat z toho kroky → návrh, Použít uloží", async ({ page }) => {
    await open(page, { hash: "#tyden", sample: "```\n1. Přihlas se na test-01.\n2. Spusť renew skript.\n3. Restartuj nginx.\n4. Zkontroluj https://example.com\n```" });
    const r = row(page, "Obnovit certifikát");
    await r.getByRole("button", { name: "Obnovit certifikát na testovacím serveru", exact: true }).click();
    await r.getByRole("button", { name: "Udělat z toho kroky" }).click();
    const prop = r.getByRole("region", { name: "Návrh od Clauda" });
    await expect(prop.locator(".desc")).toHaveText("1. Přihlas se na test-01.\n2. Spusť renew skript.\n3. Restartuj nginx.\n4. Zkontroluj https://example.com");
    expect((await dump(page))["tasks/i1"].description).toContain("renew skript\npak restart");
    const calls = await page.evaluate(() => window.__UK_SAMPLE_CALLS);
    expect(calls).toHaveLength(1);
    expect(calls[0].input).toContain("Název úkolu: Obnovit certifikát na testovacím serveru");
    expect(calls[0].input).toContain("pak restart nginx");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(SHOTS, "desktop-popis-kroky.png"), fullPage: true });
    await prop.getByRole("button", { name: "Použít" }).click();
    await expect(prop).toHaveCount(0);
    await expect(r.locator(".desc")).toContainText("3. Restartuj nginx.");
    expect((await dump(page))["tasks/i1"].description).toBe("1. Přihlas se na test-01.\n2. Spusť renew skript.\n3. Restartuj nginx.\n4. Zkontroluj https://example.com");
  });

  test("Zahodit návrh nic nezmění; chyba Clauda se ukáže", async ({ page }) => {
    await open(page, { hash: "#tyden", sample: "1. Něco jiného" });
    const r = row(page, "Obnovit certifikát");
    await r.getByRole("button", { name: "Obnovit certifikát na testovacím serveru", exact: true }).click();
    await r.getByRole("button", { name: "Udělat z toho kroky" }).click();
    await r.getByRole("button", { name: "Zahodit návrh" }).click();
    await expect(r.getByRole("region", { name: "Návrh od Clauda" })).toHaveCount(0);
    expect((await dump(page))["tasks/i1"].description).toContain("renew skript");
    await page.evaluate(() => { window.__UK_SAMPLE_ERR = "rate_limited"; });
    await r.getByRole("button", { name: "Udělat z toho kroky" }).click();
    await expect(r.getByRole("alert")).toContainText("vytížený");
  });

  test("bez Clauda (sample = null) tlačítko kroky není", async ({ page }) => {
    await open(page, { hash: "#tyden" });
    const r = row(page, "Obnovit certifikát");
    await r.getByRole("button", { name: "Obnovit certifikát na testovacím serveru", exact: true }).click();
    await expect(r.locator(".desc")).toBeVisible();
    await expect(r.getByRole("button", { name: "Udělat z toho kroky" })).toHaveCount(0);
  });

  test("K potvrzení: E otevře popis aktivní karty", async ({ page }) => {
    await open(page, { hash: "#potvrdit" });
    await page.keyboard.press("e");
    await expect(page.locator("article.card.on").getByLabel("Popis úkolu")).toBeFocused();
    await page.keyboard.type("detail k odpovědi");
    await page.keyboard.press("Control+Enter");
    expect((await dump(page))["tasks/n1"].description).toBe("detail k odpovědi");
    await expect(page.locator("article.card")).toHaveCount(3);
  });
});

test.describe("hledání", () => {
  const SEED_Q = [...SEED, task("u1", { title: "Úklid sdíleného disku", horizon: "pozdeji", description: "smazat staré zálohy" }), task("u2", { title: "Úklid <b>tučně</b>", status: "hotovo", updated_at: ago(2) })];
  const search = (page) => page.getByRole("searchbox", { name: "Hledat úkoly" });

  test("psaní filtruje bez diakritiky, hotové zvlášť, zrušené ne", async ({ page }) => {
    await open(page, { seed: SEED_Q });
    await search(page).fill("uklid");
    await expect(page.getByRole("heading", { name: "Hledání: 2 úkoly" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Otevřené · 1" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Hotové · 1" })).toBeVisible();
    await expect(row(page, "Úklid sdíleného disku")).toBeVisible();
    await expect(row(page, "Úklid <b>tučně</b>")).toBeVisible();
    await expect(page.locator("#content b")).toHaveCount(0);
    await expect(page.locator("#side")).toBeHidden();
    await expect(search(page)).toBeFocused();
    await search(page).fill("zrušený");
    await expect(page.getByText("Nic nenalezeno pro „zrušený“.")).toBeVisible();
  });

  test("shoda v popisu ukáže úryvek, víc slov musí sedět všechna", async ({ page }) => {
    await open(page, { seed: SEED_Q });
    await search(page).fill("NGINX restart");
    await expect(page.locator("li.row")).toHaveCount(1);
    await expect(row(page, "Obnovit certifikát").locator(".snip")).toContainText("restart nginx");
    await search(page).fill("nginx klávesnice");
    await expect(page.locator("li.row")).toHaveCount(0);
  });

  test("klávesa / fokusuje, Esc vymaže a vrátí pohled", async ({ page }) => {
    await open(page, { seed: SEED_Q });
    await expect(page.getByRole("heading", { name: "Rychlé · do 15 minut" })).toBeVisible();
    await page.keyboard.press("/");
    await expect(search(page)).toBeFocused();
    await page.keyboard.type("disk");
    await expect(page.locator("li.row")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(search(page)).toHaveValue("");
    await expect(page.getByRole("heading", { name: "Rychlé · do 15 minut" })).toBeVisible();
  });

  test("odškrtnutí ve výsledcích přesune úkol do Hotové", async ({ page }) => {
    await open(page, { seed: SEED_Q });
    await search(page).fill("disk");
    await row(page, "Úklid sdíleného disku").getByRole("checkbox").click();
    await expect(page.getByRole("heading", { name: "Hotové · 1" })).toBeVisible();
    await expect(row(page, "Úklid sdíleného disku").getByRole("checkbox")).toBeChecked();
    expect((await dump(page))["tasks/u1"].status).toBe("hotovo");
  });

  test("tlačítko ✕ a přepnutí záložky hledání zruší", async ({ page }) => {
    await open(page, { seed: SEED_Q });
    await search(page).fill("disk");
    await expect(tab(page, /Dnes/)).not.toHaveAttribute("aria-current", "page");
    await page.getByRole("button", { name: "Vymazat hledání" }).click();
    await expect(search(page)).toHaveValue("");
    await expect(search(page)).toBeFocused();
    await expect(tab(page, /Dnes/)).toHaveAttribute("aria-current", "page");
    await search(page).fill("disk");
    await tab(page, /Týden/).click();
    await expect(search(page)).toHaveValue("");
    await expect(page.getByRole("heading", { name: "Týden", exact: true })).toBeVisible();
  });

  test("screenshoty a 360 px", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await open(page, { seed: SEED_Q });
    await search(page).fill("úklid");
    await expect(page.locator("li.row")).toHaveCount(2);
    await page.screenshot({ path: path.join(SHOTS, "desktop-hledani.png"), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(SHOTS, "mobil-hledani.png") });
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});

test.describe("čísla a zdroj", () => {
  const SEED_N = [
    task("a1", { title: "Starší bez čísla", horizon: "dnes", created_at: ago(5) }),
    task("a2", { title: "Mladší bez čísla", horizon: "dnes", created_at: ago(2) }),
    task("a3", { title: "Už očíslovaný", horizon: "dnes", num: 7, source: "slack", link: "https://example.com/slack/1" }),
    task("a4", { title: "Odkaz bez zdroje", horizon: "tyden", num: 30, source: "", link: "https://example.com/x" }),
  ];

  test("staré úkoly dostanou čísla podle stáří, existující zůstanou", async ({ page }) => {
    await open(page, { seed: SEED_N });
    await expect(row(page, "Starší bez čísla").locator(".num")).toHaveText("#31");
    await expect(row(page, "Mladší bez čísla").locator(".num")).toHaveText("#32");
    await expect(row(page, "Už očíslovaný").locator(".num")).toHaveText("#7");
    await expect.poll(async () => (await dump(page))["tasks/a2"].num).toBe(32);
    const d = await dump(page);
    expect(d["tasks/a1"]).toMatchObject({ num: 31, updated_at: ago(1) });
    expect(d["tasks/a3"].num).toBe(7);
  });

  test("nový úkol dostane další číslo a zdroj ručně", async ({ page }) => {
    await open(page, { seed: SEED_N });
    await expect(row(page, "Mladší bez čísla").locator(".num")).toHaveText("#32");
    await page.getByLabel("Nový úkol").fill("Čerstvý úkol");
    await page.keyboard.press("Enter");
    await expect(row(page, "Čerstvý úkol").locator(".num")).toHaveText("#33");
    await expect(row(page, "Čerstvý úkol").locator(".meta")).toContainText("ručně");
    const saved = Object.values(await dump(page)).find((t) => t.title === "Čerstvý úkol");
    expect(saved).toMatchObject({ num: 33, source: "ručně" });
  });

  test("zdroj s odkazem v řádku: „Slack ↗“", async ({ page }) => {
    await open(page, { seed: SEED_N });
    const a = row(page, "Už očíslovaný").getByRole("link", { name: "Slack ↗" });
    await expect(a).toHaveAttribute("href", "https://example.com/slack/1");
    await tab(page, /Týden/).click();
    await expect(row(page, "Odkaz bez zdroje").getByRole("link", { name: "odkaz ↗" })).toBeVisible();
  });

  test("detail: změna zdroje a odkazu se uloží, ne-https se odmítne", async ({ page }) => {
    await open(page, { seed: SEED_N });
    const r = row(page, "Starší bez čísla");
    await r.getByRole("button", { name: "Starší bez čísla", exact: true }).click();
    await expect(r.locator(".srcrow .num")).toHaveText("#31");
    await r.getByLabel("Zdroj").selectOption("linear");
    await expect.poll(async () => (await dump(page))["tasks/a1"].source).toBe("linear");
    const link = r.getByLabel("Odkaz");
    await link.fill("javascript:alert(1)");
    await link.press("Enter");
    await expect(r.getByRole("alert")).toHaveText("Odkaz musí začínat https://");
    await expect(link).toHaveValue("javascript:alert(1)");
    expect((await dump(page))["tasks/a1"].link).toBe("");
    await link.fill("http://example.com");
    await link.press("Enter");
    await expect(r.getByRole("alert")).toBeVisible();
    await link.fill("https://example.com/linear/ABC-1");
    await link.press("Enter");
    await expect(r.getByRole("alert")).toHaveCount(0);
    await expect.poll(async () => (await dump(page))["tasks/a1"].link).toBe("https://example.com/linear/ABC-1");
    await expect(r.getByRole("link", { name: "Linear ↗" })).toHaveAttribute("href", "https://example.com/linear/ABC-1");
    await expect(link).toBeFocused();
    await link.fill("");
    await link.blur();
    await expect.poll(async () => (await dump(page))["tasks/a1"].link).toBe("");
  });

  test("neznámý zdroj se v nabídce zachová", async ({ page }) => {
    await open(page, { hash: "#tyden" });
    const r = row(page, "Úprava exportu do CSV");
    await r.getByRole("button", { name: "Úprava exportu do CSV", exact: true }).click();
    await expect(r.getByLabel("Zdroj")).toHaveValue("linear review");
  });

  test("hledání #N najde právě ten úkol", async ({ page }) => {
    await open(page, { seed: SEED_N });
    await expect(row(page, "Mladší bez čísla").locator(".num")).toHaveText("#32");
    await page.getByRole("searchbox", { name: "Hledat úkoly" }).fill("#7");
    await expect(page.locator("li.row")).toHaveCount(1);
    await expect(row(page, "Už očíslovaný")).toBeVisible();
    await page.getByRole("searchbox", { name: "Hledat úkoly" }).fill("#3");
    await expect(page.getByText("Nic nenalezeno pro „#3“.")).toBeVisible();
  });

  test("Kopírovat #N vloží číslo a název", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page, { seed: SEED_N });
    const r = row(page, "Už očíslovaný");
    await r.getByRole("button", { name: "Už očíslovaný", exact: true }).click();
    await r.getByRole("button", { name: "Kopírovat #7" }).click();
    await expect(r.getByRole("button", { name: "Zkopírováno" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("#7 Už očíslovaný");
  });

  test("K potvrzení: karta ukáže číslo", async ({ page }) => {
    await open(page, { hash: "#potvrdit" });
    await expect(page.locator("article.card.on .src")).toContainText(/#\d+ · Slack · před 12 dny/);
  });

  test("screenshot detailu a 360 px", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await open(page);
    const r = row(page, "Obnovit certifikát");
    await tab(page, /Týden/).click();
    await r.getByRole("button", { name: /Obnovit certifikát/ }).first().click();
    await expect(r.locator(".srcrow")).toBeVisible();
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: path.join(SHOTS, "desktop-detail-zdroj.png"), fullPage: true });
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});
