// Data layer: the only file that knows where responses live.
// Uses Supabase when js/config.js has keys, otherwise this browser's localStorage ("demo mode").
//
// Both modes give the results page the same shape:
//   [{ gender: "male", age: 24, gift: "games", n: 3 }, ...]   // n = number of answers
(function () {
  const cfg = window.APP_CONFIG || {};
  const LOCAL_KEY = "wishlist_responses";
  const url = (cfg.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (cfg.SUPABASE_ANON_KEY || "").trim();
  const useSupabase = Boolean(url && key);

  function headers(extra) {
    const h = { apikey: key, "Content-Type": "application/json" };
    // Legacy anon keys are JWTs and also go in Authorization; new publishable keys (sb_publishable_…) don't.
    if (key.startsWith("eyJ")) h.Authorization = "Bearer " + key;
    return Object.assign(h, extra || {});
  }

  async function explain(res, action) {
    let detail = "";
    try { detail = (await res.json()).message || ""; } catch {}
    if (res.status === 401 || res.status === 403) return `Could not ${action}: the Supabase key was rejected. Check js/config.js.`;
    if (res.status === 404 || /does not exist|schema cache/i.test(detail))
      return `Could not ${action}: the database isn't set up yet. Run supabase/schema.sql in Supabase.`;
    return `Could not ${action} (${res.status}${detail ? ": " + detail : ""}).`;
  }

  function readLocal() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || []; } catch { return []; }
  }

  function summarize(rows) {
    const map = new Map();
    rows.forEach((r) => {
      const k = r.gender + "|" + r.age + "|" + r.gift;
      const cur = map.get(k);
      if (cur) cur.n++;
      else map.set(k, { gender: r.gender, age: r.age, gift: r.gift, n: 1 });
    });
    return [...map.values()];
  }

  async function submitResponse({ gender, age, gift }) {
    const row = { gender, age, gift };
    if (useSupabase) {
      let res;
      try {
        res = await fetch(url + "/rest/v1/responses", {
          method: "POST",
          headers: headers({ Prefer: "return=minimal" }),
          body: JSON.stringify(row),
        });
      } catch {
        throw new Error("Could not reach the server. Check your connection and try again.");
      }
      if (!res.ok) throw new Error(await explain(res, "save your answer"));
      return;
    }
    const rows = readLocal();
    rows.push(Object.assign({ created_at: new Date().toISOString() }, row));
    localStorage.setItem(LOCAL_KEY, JSON.stringify(rows));
  }

  // Returns grouped counts (see shape at top of file).
  async function fetchSummary() {
    if (!useSupabase) return summarize(readLocal());
    let res;
    try {
      res = await fetch(url + "/rest/v1/rpc/results_summary", { method: "POST", headers: headers(), body: "{}" });
    } catch {
      throw new Error("Could not reach the server. Check your connection and reload.");
    }
    if (!res.ok) throw new Error(await explain(res, "load results"));
    const data = await res.json();
    return data.map((r) => ({ gender: r.gender, age: Number(r.age), gift: r.gift, n: Number(r.n) }));
  }

  // Demo helpers (localStorage mode only).
  function seedDemoData(n) {
    const g = window.GIFTS, genders = ["male", "female", "male", "female", "other", "undisclosed"];
    const rows = readLocal();
    for (let i = 0; i < n; i++) {
      const gender = genders[Math.floor(Math.random() * genders.length)];
      const age = 8 + Math.floor(Math.random() * 60);
      // Skew picks a little by gender/age so the analytics have something to show.
      let pool = g.map((x) => x.id);
      if (gender === "male") pool = pool.concat(["gadgets", "games", "games", "sports", "shoes"]);
      if (gender === "female") pool = pool.concat(["beauty", "jewelry", "clothing", "experiences", "books"]);
      if (age < 13) pool = pool.concat(["toys", "toys", "games", "food"]);
      if (age >= 40) pool = pool.concat(["home", "experiences", "books", "giftcard"]);
      rows.push({ gender, age, gift: pool[Math.floor(Math.random() * pool.length)], created_at: new Date().toISOString() });
    }
    localStorage.setItem(LOCAL_KEY, JSON.stringify(rows));
  }
  function clearDemoData() {
    localStorage.removeItem(LOCAL_KEY);
  }

  window.DataStore = { useSupabase, submitResponse, fetchSummary, seedDemoData, clearDemoData };
})();
