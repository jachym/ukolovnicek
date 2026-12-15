/* In-memory náhrada claude.use("db") pro E2E testy.
   Injektuje se přes page.addInitScript({ path }) před načtením stránky.
   Nastavení (přes dřívější addInitScript):
     window.__UK_SEED    – pole dokumentů {id, ...pole}
     window.__UK_DB_NULL – true → claude.use("db") vrátí null
     window.__UK_SAMPLE  – text odpovědi Clauda; bez něj claude.use("sample") vrátí null
     window.__UK_SAMPLE_ERR – kód chyby (např. "rate_limited"), kterou sample vyhodí
   Volání Clauda se zapisují do window.__UK_SAMPLE_CALLS. */
(function () {
  "use strict";
  const store = new Map();
  const listeners = new Set();
  const clone = (o) => JSON.parse(JSON.stringify(o));

  for (const d of window.__UK_SEED || []) {
    const { id, ...data } = d;
    store.set("tasks/" + id, clone(data));
  }

  function snapshot(col) {
    const docs = [];
    for (const [path, data] of store) {
      const [c, id] = path.split("/");
      if (c === col) docs.push({ id, data: () => clone(data) });
    }
    return { docs, size: docs.length, empty: docs.length === 0, metadata: { fromCache: false } };
  }
  function emit() {
    for (const l of listeners) queueMicrotask(() => l.cb(snapshot(l.col)));
  }

  const db = {
    collection(col) {
      return {
        onSnapshot(cb, _err) {
          const l = { col, cb };
          listeners.add(l);
          queueMicrotask(() => cb(snapshot(col)));
          return () => listeners.delete(l);
        },
        async get() { return snapshot(col); },
      };
    },
    doc(path) {
      return {
        async get() {
          const d = store.get(path);
          return { id: path.split("/")[1], exists: !!d, data: () => (d ? clone(d) : undefined) };
        },
        async set(data) { store.set(path, clone(data)); emit(); },
        async update(patch) {
          if (!store.has(path)) throw new Error("Dokument neexistuje: " + path);
          store.set(path, Object.assign(store.get(path), clone(patch)));
          emit();
        },
        async delete() { store.delete(path); emit(); },
      };
    },
  };

  window.__UK_DB = { dump: () => Object.fromEntries([...store].map(([k, v]) => [k, clone(v)])) };
  window.__UK_SAMPLE_CALLS = [];
  async function sample(input, opts) {
    window.__UK_SAMPLE_CALLS.push({ input, opts: opts ? { modelTier: opts.modelTier } : null });
    await new Promise((r) => setTimeout(r, 50));
    if (window.__UK_SAMPLE_ERR) throw Object.assign(new Error("mock"), { code: window.__UK_SAMPLE_ERR });
    return { text: window.__UK_SAMPLE, truncated: false };
  }

  window.claude = {
    async use(name) {
      if (name === "db") return window.__UK_DB_NULL ? null : db;
      if (name === "sample") return window.__UK_SAMPLE === undefined ? null : sample;
      return null;
    },
  };
})();
