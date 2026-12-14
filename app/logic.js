/* Úkolovníček – čisté funkce (bez DOM a bez claude.*).
   V prohlížeči: globalThis.UkLogic, v Node: module.exports. */
(function () {
  "use strict";

  const HORIZONS = [
    { id: "hned", label: "Hned" },
    { id: "dnes", label: "Dnes" },
    { id: "tyden", label: "Tento týden" },
    { id: "sprint", label: "Sprint" },
    { id: "pristi", label: "Příští sprint" },
    { id: "pozdeji", label: "Dlouhodobě" },
  ];
  const SIZES = [
    { id: "rychly", label: "rychlý" },
    { id: "stredni", label: "střední" },
    { id: "velky", label: "velký" },
  ];
  const TARGETS = { linear: "Linear", osobni: "osobní", jpd: "JPD" };
  const STATUSES = ["navrzeno", "ok", "hotovo", "zruseno"];
  /** Nabízené zdroje; jiná uložená hodnota (např. „linear review“) se zachová. */
  const SOURCES = [
    { id: "ručně", label: "ručně" },
    { id: "slack", label: "Slack" },
    { id: "porada", label: "porada" },
    { id: "linear", label: "Linear" },
    { id: "e-mail", label: "e-mail" },
    { id: "google-chat", label: "Google Chat" },
  ];
  const VIEWS = [
    { id: "dnes", label: "Dnes", key: "d" },
    { id: "potvrdit", label: "K potvrzení", key: "p" },
    { id: "tyden", label: "Týden", key: "t" },
    { id: "sprint", label: "Sprint", key: "s" },
    { id: "pozdeji", label: "Později", key: null },
    { id: "hotovo", label: "Hotovo", key: null },
    { id: "vse", label: "Vše", key: "v" },
  ];
  const STALE_DAYS = 7;
  const DAY = 86400000;

  const HO = Object.fromEntries(HORIZONS.map((h, i) => [h.id, i]));
  const SO = Object.fromEntries(SIZES.map((s, i) => [s.id, i]));
  const HL = Object.fromEntries(HORIZONS.map((h) => [h.id, h.label]));
  const SL = Object.fromEntries(SIZES.map((s) => [s.id, s.label]));

  const str = (v) => (v == null ? "" : String(v));
  const ms = (now) => (now instanceof Date ? now.getTime() : Number(now));

  /** Doplní chybějící/neplatná pole starých dokumentů. Jen pro zobrazení, nezapisuje se. */
  function normalize(t) {
    const o = Object.assign({}, t);
    o.title = str(o.title);
    if (!(o.horizon in HO)) o.horizon = "pozdeji";
    if (!(o.size in SO)) o.size = "stredni";
    if (!STATUSES.includes(o.status)) o.status = "ok";
    if (!(o.target in TARGETS)) o.target = "osobni";
    for (const k of ["source", "link", "note", "description", "due", "created_at", "updated_at"]) o[k] = str(o[k]);
    o.num = validNum(o.num);
    return o;
  }

  const validNum = (n) => (Number.isInteger(n) && n > 0 ? n : null);

  /** Další volné číslo úkolu: max + 1, prázdné → 1. */
  function nextNum(tasks) {
    let m = 0;
    for (const t of tasks || []) {
      const n = validNum(t && t.num);
      if (n && n > m) m = n;
    }
    return m + 1;
  }

  /** Čísla pro úkoly bez platného num, podle stáří (created_at, pak id): [{id, num}]. */
  function assignNums(tasks) {
    let n = nextNum(tasks);
    return (tasks || [])
      .filter((t) => t && t.id && !validNum(t.num))
      .sort((a, b) => str(a.created_at).localeCompare(str(b.created_at)) || str(a.id).localeCompare(str(b.id)))
      .map((t) => ({ id: t.id, num: n++ }));
  }

  /** "#12" nebo "". */
  function fmtNum(t) {
    const n = validNum(t && t.num);
    return n ? "#" + n : "";
  }

  /** Popisek zdroje: známé hodnoty hezky, ostatní tak, jak jsou. */
  function sourceLabel(s) {
    const f = SOURCES.find((x) => x.id === str(s));
    return f ? f.label : str(s);
  }

  const isOpen = (t) => t.status !== "hotovo" && t.status !== "zruseno";

  const VIEW_FILTERS = {
    dnes: (t) => isOpen(t) && (t.horizon === "hned" || t.horizon === "dnes"),
    potvrdit: (t) => t.status === "navrzeno",
    tyden: (t) => isOpen(t) && t.horizon === "tyden",
    sprint: (t) => isOpen(t) && t.horizon === "sprint",
    pozdeji: (t) => isOpen(t) && (t.horizon === "pristi" || t.horizon === "pozdeji"),
    hotovo: (t) => t.status === "hotovo",
    vse: isOpen,
  };

  /** Úkoly pro pohled; neznámý pohled → []. Vstup se normalizuje. */
  function filterView(tasks, view) {
    const f = VIEW_FILTERS[view];
    if (!f) return [];
    return (tasks || []).map(normalize).filter(f);
  }

  /** Nová seřazená kopie: horizont → velikost → termín → vytvoření. Hotovo: nejnovější nahoře. */
  function sortTasks(tasks, view) {
    const a = (tasks || []).slice();
    if (view === "hotovo") return a.sort((x, y) => str(y.updated_at).localeCompare(str(x.updated_at)));
    return a.sort(
      (x, y) =>
        (HO[x.horizon] ?? 9) - (HO[y.horizon] ?? 9) ||
        (SO[x.size] ?? 1) - (SO[y.size] ?? 1) ||
        (str(x.due) || "9").localeCompare(str(y.due) || "9") ||
        str(x.created_at).localeCompare(str(y.created_at))
    );
  }

  /** Pohled Dnes: rychlé (hned nebo rychlý), zbytek dnes, a 3 úkoly z týdne na „až bude čas“. */
  function groupToday(tasks) {
    const list = sortTasks(filterView(tasks, "dnes"));
    const isQuick = (t) => t.horizon === "hned" || t.size === "rychly";
    return {
      quick: list.filter(isQuick),
      today: list.filter((t) => !isQuick(t)),
      later: sortTasks(filterView(tasks, "tyden")).slice(0, 3),
    };
  }

  /** Přehled všech otevřených úkolů po horizontech: [{id, label, tasks}], prázdné horizonty vynechá. */
  function groupByHorizon(tasks) {
    const list = sortTasks(filterView(tasks, "vse"));
    return HORIZONS.map((h) => ({ id: h.id, label: h.label, tasks: list.filter((t) => t.horizon === h.id) })).filter((g) => g.tasks.length);
  }

  /** Počty pro záložky a hlavičku. */
  function counts(tasks) {
    const c = {};
    for (const v of VIEWS) c[v.id] = filterView(tasks, v.id).length;
    c.rychle = filterView(tasks, "dnes").filter((t) => t.size === "rychly").length;
    return c;
  }

  /** Nehotový úkol starší než 7 dní. */
  function isStale(task, now) {
    if (!task || !isOpen(normalize(task))) return false;
    const c = Date.parse(task.created_at);
    if (Number.isNaN(c)) return false;
    return ms(now) - c > STALE_DAYS * DAY;
  }

  /** "2026-12-14" → "14. 12."; jinak "". */
  function fmtDue(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(s));
    if (!m) return "";
    return Number(m[3]) + ". " + Number(m[2]) + ".";
  }

  /** Stáří: "dnes", "včera", "před N dny". */
  function fmtAge(iso, now) {
    const c = Date.parse(iso);
    if (Number.isNaN(c)) return "";
    const d = Math.floor((ms(now) - c) / DAY);
    if (d <= 0) return "dnes";
    if (d === 1) return "včera";
    return "před " + d + " dny";
  }

  /** České skloňování: plural(3, "úkol", "úkoly", "úkolů") → "úkoly". */
  function plural(n, one, few, many) {
    if (n === 1) return one;
    if (n >= 2 && n <= 4) return few;
    return many;
  }

  /** Jen https:// odkazy, jinak "". */
  function safeLink(url) {
    const u = str(url).trim();
    return /^https:\/\/[^\s]+$/i.test(u) ? u : "";
  }

  const isReview = (t) => /review/i.test(str(t && t.source));

  /** Navržené úkoly podle zdroje, sestupně: [{source, n}]. */
  function bySource(tasks) {
    const m = new Map();
    for (const t of filterView(tasks, "potvrdit")) {
      const s = t.source || "jiné";
      m.set(s, (m.get(s) || 0) + 1);
    }
    return [...m].map(([source, n]) => ({ source, n })).sort((a, b) => b.n - a.n || a.source.localeCompare(b.source));
  }

  /** Nový dokument úkolu podle datového modelu. Vrací null pro prázdný název. */
  function newTask(input, now, num) {
    const i = input || {};
    const title = str(i.title).trim();
    if (!title) return null;
    const ts = new Date(ms(now)).toISOString();
    return {
      title,
      horizon: i.horizon in HO ? i.horizon : "dnes",
      size: i.size in SO ? i.size : "stredni",
      status: STATUSES.includes(i.status) ? i.status : "ok",
      source: str(i.source).trim() || "ručně",
      target: i.target in TARGETS ? i.target : "osobni",
      link: safeLink(i.link),
      note: str(i.note).trim(),
      description: str(i.description).replace(/\s+$/, ""),
      due: fmtDue(i.due) ? str(i.due) : "",
      ...(validNum(num) ? { num } : {}),
      created_at: ts,
      updated_at: ts,
    };
  }

  /** Pokyn pro Clauda: přepsat popis úkolu do jasných číslovaných kroků. */
  function stepsPrompt(title, description) {
    return [
      "Přepiš popis úkolu do jasných, číslovaných kroků v češtině.",
      "Pravidla:",
      "- Nic nepřidávej a nic nevynechávej; každá informace z původního textu musí zůstat.",
      "- Příkazy, cesty, odkazy, čísla a názvy zachovej přesně, jak jsou.",
      "- Jeden krok = jedna činnost, začni slovesem. Podrobnosti dej na další řádek odsazený dvěma mezerami.",
      "- Pokud text obsahuje poznámky, které nejsou kroky, dej je na konec pod řádek „Poznámky:“.",
      "- Vrať jen výsledný text: bez úvodu, bez závěru, bez Markdownu kolem (žádné ```).",
      "",
      "Název úkolu: " + str(title).trim(),
      "Popis:",
      "<<<",
      str(description).trim(),
      ">>>",
    ].join("\n");
  }

  /** Očistí odpověď Clauda: obalující ``` a prázdné okraje. */
  function cleanSteps(text) {
    let t = str(text).replace(/\r\n/g, "\n").trim();
    const m = /^```[^\n]*\n([\s\S]*?)\n?```$/.exec(t);
    if (m) t = m[1].trim();
    return t;
  }

  /** Pro hledání: malá písmena, bez diakritiky. */
  function fold(s) {
    return str(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  }

  const SEARCH_FIELDS = ["title", "description", "note", "source"];
  const words = (q) => fold(q).split(/\s+/).filter(Boolean);

  /** Hledání přes název, popis, poznámku a zdroj. Všechna slova musí být nalezena. Prázdný dotaz → null. */
  function searchTasks(tasks, query) {
    const ws = words(query);
    if (!ws.length) return null;
    const hits = (tasks || []).map(normalize).filter((t) => {
      if (t.status === "zruseno") return false;
      const hay = SEARCH_FIELDS.map((k) => fold(t[k])).join("\n");
      return ws.every((w) => {
        const m = /^(#?)(\d+)$/.exec(w);
        if (m && t.num === Number(m[2])) return true;
        return !(m && m[1]) && hay.includes(w);
      });
    });
    return {
      open: sortTasks(hits.filter(isOpen)),
      done: sortTasks(hits.filter((t) => t.status === "hotovo"), "hotovo"),
    };
  }

  /** Úryvek textu kolem první shody některého slova dotazu; bez shody "". */
  function snippet(text, query, len = 80) {
    const t = str(text).replace(/\s+/g, " ").trim();
    const f = fold(t);
    let at = -1;
    for (const w of words(query)) {
      const i = f.indexOf(w);
      if (i >= 0 && (at < 0 || i < at)) at = i;
    }
    if (at < 0) return "";
    const start = Math.max(0, at - Math.floor(len / 3));
    const end = Math.min(t.length, start + len);
    return (start > 0 ? "…" : "") + t.slice(start, end).trim() + (end < t.length ? "…" : "");
  }

  const UkLogic = {
    HORIZONS, SIZES, TARGETS, STATUSES, SOURCES, VIEWS, STALE_DAYS, HL, SL,
    normalize, filterView, sortTasks, groupToday, groupByHorizon, counts, isStale,
    fmtDue, fmtAge, plural, safeLink, isReview, bySource, newTask, stepsPrompt, cleanSteps,
    fold, searchTasks, snippet, nextNum, assignNums, fmtNum, sourceLabel,
  };
  globalThis.UkLogic = UkLogic;
  if (typeof module !== "undefined" && module.exports) module.exports = UkLogic;
})();
