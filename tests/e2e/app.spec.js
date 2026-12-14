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
  task("h1", { title: "Objednat nové klávesnice", status: "hotovo", updated_at: ago(1) }),
  task("x1", { title: "Zrušený úkol", status: "zruseno" }),
];

/** Otevře aplikaci s mockem databáze. */
async function open(page, { seed = SEED, nullDb = false, hash = "" } = {}) {
  await page.clock.setFixedTime(NOW);
  await page.addInitScript(({ seed, nullDb }) => { window.__UK_SEED = seed; window.__UK_DB_NULL = nullDb; }, { seed, nullDb });
  await page.addInitScript({ path: MOCK });
  await page.goto("/index.html" + hash);
}
const row = (page, title) => page.locator("li.row", { hasText: title });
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
  await expect(tab(page, /Vše/)).toContainText("12");
  const heads = page.locator("#content h2");
  await expect(heads).toHaveText(["Hned · 1", "Dnes · 3", "Tento týden · 6", "Sprint · 1", "Dlouhodobě · 1"]);
  await expect(row(page, "Objednat nové klávesnice")).toHaveCount(0);
  await expect(row(page, "Zrušený úkol")).toHaveCount(0);
  await row(page, "Připravit ukázku pro sprint review").getByLabel("Horizont").selectOption("dnes");
  await expect(heads).toHaveText(["Hned · 1", "Dnes · 4", "Tento týden · 6", "Dlouhodobě · 1"]);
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
