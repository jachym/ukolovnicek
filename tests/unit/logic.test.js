"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const L = require("../../app/logic.js");

const NOW = Date.parse("2026-12-14T09:00:00Z");
const t = (o) => ({ id: o.id || o.title, title: "x", horizon: "dnes", size: "stredni", status: "ok", source: "ručně", target: "osobni", link: "", note: "", due: "", created_at: "2026-12-14T08:00:00Z", updated_at: "2026-12-14T08:00:00Z", ...o });
const ids = (a) => a.map((x) => x.id);

const SAMPLE = [
  t({ id: "a", horizon: "hned" }),
  t({ id: "b", horizon: "dnes", size: "rychly" }),
  t({ id: "c", horizon: "dnes" }),
  t({ id: "d", horizon: "tyden" }),
  t({ id: "e", horizon: "sprint" }),
  t({ id: "f", horizon: "pristi" }),
  t({ id: "g", horizon: "pozdeji" }),
  t({ id: "h", horizon: "dnes", status: "hotovo" }),
  t({ id: "i", horizon: "dnes", status: "zruseno" }),
  t({ id: "j", horizon: "tyden", status: "navrzeno" }),
];

test("export do globalThis i module.exports", () => {
  assert.equal(globalThis.UkLogic, L);
  assert.equal(L.HORIZONS.length, 6);
  assert.deepEqual(L.VIEWS.map((v) => v.id), ["dnes", "potvrdit", "tyden", "sprint", "pozdeji", "hotovo", "vse"]);
});

test("normalize doplní chybějící pole starých dat", () => {
  const n = L.normalize({ id: "x", title: "Starý" });
  assert.equal(n.horizon, "pozdeji");
  assert.equal(n.size, "stredni");
  assert.equal(n.status, "ok");
  assert.equal(n.target, "osobni");
  assert.equal(n.note, "");
  assert.equal(n.description, "");
  assert.equal(n.id, "x");
  assert.equal(L.normalize({ description: "a\nb" }).description, "a\nb");
  assert.equal(L.normalize({ title: null }).title, "");
  assert.equal(L.normalize({ horizon: "neznamy" }).horizon, "pozdeji");
});

test("filterView – každý pohled", () => {
  assert.deepEqual(ids(L.filterView(SAMPLE, "dnes")), ["a", "b", "c"]);
  assert.deepEqual(ids(L.filterView(SAMPLE, "potvrdit")), ["j"]);
  assert.deepEqual(ids(L.filterView(SAMPLE, "tyden")), ["d", "j"]);
  assert.deepEqual(ids(L.filterView(SAMPLE, "sprint")), ["e"]);
  assert.deepEqual(ids(L.filterView(SAMPLE, "pozdeji")), ["f", "g"]);
  assert.deepEqual(ids(L.filterView(SAMPLE, "hotovo")), ["h"]);
  assert.deepEqual(ids(L.filterView(SAMPLE, "vse")), ["a", "b", "c", "d", "e", "f", "g", "j"]);
  assert.deepEqual(L.filterView(SAMPLE, "nic"), []);
  assert.deepEqual(L.filterView(null, "dnes"), []);
});

test("filterView – zrušené nejsou nikde", () => {
  for (const v of L.VIEWS) assert.ok(!ids(L.filterView(SAMPLE, v.id)).includes("i"));
});

test("filterView – dokument bez polí skončí v Později", () => {
  assert.deepEqual(ids(L.filterView([{ id: "old", title: "Starý" }], "pozdeji")), ["old"]);
});

test("sortTasks – horizont, velikost, termín, vytvoření", () => {
  const list = [
    t({ id: "4", horizon: "dnes", size: "velky" }),
    t({ id: "3", horizon: "dnes", size: "stredni", due: "" }),
    t({ id: "2", horizon: "dnes", size: "stredni", due: "2026-12-15" }),
    t({ id: "1b", horizon: "dnes", size: "rychly", created_at: "2026-12-14T09:00:00Z" }),
    t({ id: "1a", horizon: "dnes", size: "rychly", created_at: "2026-12-13T09:00:00Z" }),
    t({ id: "0", horizon: "hned", size: "velky" }),
  ];
  assert.deepEqual(ids(L.sortTasks(list)), ["0", "1a", "1b", "2", "3", "4"]);
  assert.equal(list[0].id, "4", "nemění vstup");
});

test("sortTasks – hotovo podle updated_at sestupně", () => {
  const list = [t({ id: "s", updated_at: "2026-12-01T00:00:00Z" }), t({ id: "n", updated_at: "2026-12-10T00:00:00Z" })];
  assert.deepEqual(ids(L.sortTasks(list, "hotovo")), ["n", "s"]);
});

test("groupToday – rychlé, dnes, až bude čas", () => {
  const g = L.groupToday([...SAMPLE, t({ id: "d2", horizon: "tyden" }), t({ id: "d3", horizon: "tyden" }), t({ id: "d4", horizon: "tyden" })]);
  assert.deepEqual(ids(g.quick), ["a", "b"]);
  assert.deepEqual(ids(g.today), ["c"]);
  assert.equal(g.later.length, 3);
  assert.ok(g.later.every((x) => x.horizon === "tyden"));
  assert.deepEqual(L.groupToday([]), { quick: [], today: [], later: [] });
});

test("groupByHorizon – otevřené úkoly po horizontech", () => {
  const g = L.groupByHorizon(SAMPLE);
  assert.deepEqual(g.map((x) => x.id), ["hned", "dnes", "tyden", "sprint", "pristi", "pozdeji"]);
  assert.deepEqual(ids(g[1].tasks), ["b", "c"]);
  assert.deepEqual(ids(g[2].tasks), ["d", "j"]);
  assert.equal(g[0].label, "Hned");
  assert.deepEqual(L.groupByHorizon([t({ id: "z", horizon: "sprint" }), t({ id: "y", status: "hotovo" })]).map((x) => x.id), ["sprint"]);
  assert.deepEqual(L.groupByHorizon([]), []);
});

test("counts", () => {
  assert.deepEqual(L.counts(SAMPLE), { dnes: 3, potvrdit: 1, tyden: 2, sprint: 1, pozdeji: 2, hotovo: 1, vse: 8, rychle: 1 });
  assert.equal(L.counts([]).dnes, 0);
});

test("isStale – nehotový starší než 7 dní", () => {
  assert.equal(L.isStale(t({ created_at: "2026-12-01T09:00:00Z" }), NOW), true);
  assert.equal(L.isStale(t({ created_at: "2026-12-10T09:00:00Z" }), NOW), false);
  assert.equal(L.isStale(t({ created_at: "2026-12-01T09:00:00Z", status: "hotovo" }), NOW), false);
  assert.equal(L.isStale(t({ created_at: "" }), NOW), false);
  assert.equal(L.isStale(null, NOW), false);
  assert.equal(L.isStale(t({ created_at: "2026-12-01T09:00:00Z" }), new Date(NOW)), true);
});

test("fmtDue", () => {
  assert.equal(L.fmtDue("2026-12-04"), "4. 12.");
  assert.equal(L.fmtDue(""), "");
  assert.equal(L.fmtDue(undefined), "");
  assert.equal(L.fmtDue("zítra"), "");
});

test("fmtAge", () => {
  assert.equal(L.fmtAge("2026-12-14T08:00:00Z", NOW), "dnes");
  assert.equal(L.fmtAge("2026-12-13T08:00:00Z", NOW), "včera");
  assert.equal(L.fmtAge("2026-12-02T08:00:00Z", NOW), "před 12 dny");
  assert.equal(L.fmtAge("", NOW), "");
});

test("plural", () => {
  const p = (n) => L.plural(n, "úkol", "úkoly", "úkolů");
  assert.deepEqual([0, 1, 2, 4, 5, 11].map(p), ["úkolů", "úkol", "úkoly", "úkoly", "úkolů", "úkolů"]);
});

test("safeLink – jen https", () => {
  assert.equal(L.safeLink("https://example.com/a"), "https://example.com/a");
  assert.equal(L.safeLink("http://example.com"), "");
  assert.equal(L.safeLink("javascript:alert(1)"), "");
  assert.equal(L.safeLink(null), "");
});

test("isReview", () => {
  assert.equal(L.isReview({ source: "linear review" }), true);
  assert.equal(L.isReview({ source: "Review fronta" }), true);
  assert.equal(L.isReview({ source: "slack" }), false);
  assert.equal(L.isReview({}), false);
});

test("bySource – navržené podle zdroje", () => {
  const list = [t({ status: "navrzeno", source: "porada" }), t({ status: "navrzeno", source: "porada" }), t({ status: "navrzeno", source: "slack" }), t({ status: "ok", source: "slack" }), t({ status: "navrzeno", source: "" })];
  assert.deepEqual(L.bySource(list), [{ source: "porada", n: 2 }, { source: "jiné", n: 1 }, { source: "slack", n: 1 }]);
});

test("newTask – výchozí hodnoty a validace", () => {
  const n = L.newTask({ title: "  Zavolat  " }, NOW);
  assert.deepEqual(n, { title: "Zavolat", horizon: "dnes", size: "stredni", status: "ok", source: "ručně", target: "osobni", link: "", note: "", description: "", due: "", created_at: "2026-12-14T09:00:00.000Z", updated_at: "2026-12-14T09:00:00.000Z" });
  const m = L.newTask({ title: "A", horizon: "tyden", size: "rychly", link: "http://x", due: "2026-12-20", target: "jpd" }, NOW);
  assert.equal(m.horizon, "tyden");
  assert.equal(m.size, "rychly");
  assert.equal(m.link, "");
  assert.equal(m.due, "2026-12-20");
  assert.equal(m.target, "jpd");
  assert.equal(L.newTask({ title: "B", horizon: "zitra", due: "pátek" }, NOW).horizon, "dnes");
  assert.equal(L.newTask({ title: "C", description: "1. krok\n  detail\n\n" }, NOW).description, "1. krok\n  detail");
  assert.equal(L.newTask({ title: "   " }, NOW), null);
  assert.equal(L.newTask(null, NOW), null);
});

test("stepsPrompt – obsahuje název, popis a pravidla", () => {
  const p = L.stepsPrompt("  Nasadit server ", "ssh na stroj, pak `make deploy`\n");
  assert.match(p, /číslovaných kroků/);
  assert.match(p, /Nic nepřidávej/);
  assert.match(p, /Název úkolu: Nasadit server\n/);
  assert.match(p, /<<<\nssh na stroj, pak `make deploy`\n>>>$/);
  assert.match(L.stepsPrompt(null, undefined), /Název úkolu: \nPopis:\n<<<\n\n>>>/);
});

test("cleanSteps – odstraní ``` a okraje", () => {
  assert.equal(L.cleanSteps("  1. A\n2. B  \n"), "1. A\n2. B");
  assert.equal(L.cleanSteps("```text\n1. A\n2. B\n```"), "1. A\n2. B");
  assert.equal(L.cleanSteps("```\n1. A\n```"), "1. A");
  assert.equal(L.cleanSteps("1. A\r\n2. B"), "1. A\n2. B");
  assert.equal(L.cleanSteps(null), "");
});

test("fold: bez diakritiky a velikosti písmen", () => {
  assert.equal(L.fold("Úklid ŽLUŤOUČKÝ kůň"), "uklid zlutoucky kun");
  assert.equal(L.fold(null), "");
});

test("searchTasks: pole, více slov, hotové zvlášť, zrušené ne", () => {
  const T = [
    { id: "a", title: "Úklid sklepa", horizon: "tyden", status: "ok" },
    { id: "b", title: "Server", description: "Návod: restart služby nginx", horizon: "dnes", status: "ok" },
    { id: "c", title: "Poznámka", note: "připomenout úklid", status: "navrzeno" },
    { id: "d", title: "Zdroj", source: "e-mail review", status: "ok" },
    { id: "e", title: "Úklid půdy", status: "hotovo", updated_at: "2026-12-01T00:00:00Z" },
    { id: "f", title: "Úklid garáže", status: "hotovo", updated_at: "2026-12-10T00:00:00Z" },
    { id: "g", title: "Úklid zrušený", status: "zruseno" },
    { title: "starý dokument bez polí uklid" },
  ];
  assert.equal(L.searchTasks(T, ""), null);
  assert.equal(L.searchTasks(T, "   "), null);
  const r = L.searchTasks(T, "UKLID");
  assert.deepEqual(r.open.map((t) => t.id), ["a", "c", undefined]); // starý dokument bez id i polí
  assert.deepEqual(r.done.map((t) => t.id), ["f", "e"]);
  assert.deepEqual(L.searchTasks(T, "nginx").open.map((t) => t.id), ["b"]);
  assert.deepEqual(L.searchTasks(T, "review").open.map((t) => t.id), ["d"]);
  assert.deepEqual(L.searchTasks(T, "uklid sklep").open.map((t) => t.id), ["a"]);
  assert.deepEqual(L.searchTasks(T, "uklid nginx").open, []);
  assert.deepEqual(L.searchTasks(null, "x"), { open: [], done: [] });
});

test("snippet: úryvek kolem shody", () => {
  const long = "Začátek " + "x".repeat(100) + " restart Služby nginx " + "y".repeat(100);
  const s = L.snippet(long, "sluzby", 40);
  assert.ok(s.startsWith("…") && s.endsWith("…"), s);
  assert.ok(s.includes("Služby"), s);
  assert.equal(L.snippet("Krátký text", "kratky"), "Krátký text");
  assert.equal(L.snippet("řádek\n\ndruhý", "druhy"), "řádek druhý");
  assert.equal(L.snippet("text", "nic"), "");
  assert.equal(L.snippet(null, "x"), "");
});

test("nextNum: max + 1, neplatná čísla ignoruje", () => {
  assert.equal(L.nextNum([]), 1);
  assert.equal(L.nextNum(null), 1);
  assert.equal(L.nextNum([{ num: 3 }, { num: 7 }, {}, { num: "9" }, { num: -1 }, { num: 2.5 }, null]), 8);
});

test("assignNums: jen úkoly bez čísla, podle stáří, navazuje na max", () => {
  const T = [
    { id: "b", created_at: "2026-12-02T00:00:00Z" },
    { id: "a", num: 5, created_at: "2026-12-05T00:00:00Z" },
    { id: "c", created_at: "2026-12-01T00:00:00Z" },
    { id: "e" },
    { id: "d", num: "x", created_at: "2026-12-01T00:00:00Z" },
    { title: "bez id" },
  ];
  assert.deepEqual(L.assignNums(T), [
    { id: "e", num: 6 },
    { id: "c", num: 7 },
    { id: "d", num: 8 },
    { id: "b", num: 9 },
  ]);
  assert.deepEqual(L.assignNums([{ id: "a", num: 1 }]), []);
  assert.deepEqual(L.assignNums(null), []);
});

test("fmtNum, normalize num, sourceLabel, SOURCES", () => {
  assert.equal(L.fmtNum({ num: 12 }), "#12");
  assert.equal(L.fmtNum({ num: 0 }), "");
  assert.equal(L.fmtNum({}), "");
  assert.equal(L.fmtNum(null), "");
  assert.equal(L.normalize({ num: 4 }).num, 4);
  assert.equal(L.normalize({ num: "4" }).num, null);
  assert.equal(L.normalize({}).num, null);
  assert.equal(L.sourceLabel("slack"), "Slack");
  assert.equal(L.sourceLabel("linear review"), "linear review");
  assert.equal(L.sourceLabel(undefined), "");
  assert.ok(L.SOURCES.some((s) => s.id === "ručně"));
});

test("newTask: číslo jen když je platné", () => {
  const now = new Date("2026-12-14T09:00:00Z");
  assert.equal(L.newTask({ title: "A" }, now, 7).num, 7);
  assert.equal("num" in L.newTask({ title: "A" }, now), false);
  assert.equal("num" in L.newTask({ title: "A" }, now, 0), false);
  assert.equal(L.newTask({ title: "A" }, now).source, "ručně");
});

test("searchTasks: podle čísla", () => {
  const T = [
    { id: "a", title: "První", num: 3 },
    { id: "b", title: "Druhý", num: 30 },
    { id: "c", title: "Verze 3 aplikace", num: 4 },
  ];
  assert.deepEqual(L.searchTasks(T, "#3").open.map((t) => t.id), ["a"]);
  assert.deepEqual(L.searchTasks(T, "#30").open.map((t) => t.id), ["b"]);
  assert.deepEqual(L.searchTasks(T, "3").open.map((t) => t.id).sort(), ["a", "c"]);
  assert.deepEqual(L.searchTasks(T, "#99").open, []);
});
