// Data layer: the only file that knows where responses live.
// Uses Supabase when js/config.js has keys, otherwise this browser's localStorage ("demo mode").
//
// Both modes give the results page the same shape:
//   [{ gender: "male", age: 24, gift: "games", n: 3 }, ...]   // n = number of answers
// and, for the optional "which one exactly?" answers:
//   [{ gender: "male", age: 24, gift: "books", detail: "Percy Jackson", n: 2 }, ...]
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

  // A wish refused by the blocked-words check in schema.sql. survey.js looks for this code.
  const BLOCKED = "blocked_wish";

  async function explain(res, action) {
    let detail = "";
    try { detail = (await res.json()).message || ""; } catch {}
    if (detail === BLOCKED) return BLOCKED;
    if (res.status === 401 || res.status === 403) return `Could not ${action}: the Supabase key was rejected. Check js/config.js.`;
    if (res.status === 404 || /does not exist|schema cache/i.test(detail))
      return `Could not ${action}: the database isn't set up yet. Run supabase/schema.sql in Supabase.`;
    return `Could not ${action} (${res.status}${detail ? ": " + detail : ""}).`;
  }

  function readLocal() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || []; } catch { return []; }
  }

  // Specific wishes are public free text, so only show ones that at least this many
  // people named (case, spaces and punctuation ignored). Keep in step with results_details() in schema.sql.
  const MIN_MENTIONS = 2;

  function summarizeDetails(rows, minMentions) {
    const total = new Map(), map = new Map();
    rows.forEach((r) => {
      if (!r.gift_detail || !normalizeWish(r.gift_detail)) return;
      const d = r.gift + "|" + normalizeWish(r.gift_detail);
      total.set(d, (total.get(d) || 0) + 1);
      const k = r.gender + "|" + r.age + "|" + d;
      const cur = map.get(k);
      if (cur) cur.n++;
      else map.set(k, { gender: r.gender, age: r.age, gift: r.gift, detail: r.gift_detail.trim(), key: d, n: 1 });
    });
    return [...map.values()].filter((r) => total.get(r.key) >= minMentions).map(({ key, ...r }) => r);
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

  async function submitResponse({ gender, age, gift, detail }) {
    const row = { gender, age, gift };
    if (detail) row.gift_detail = detail;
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
      if (!res.ok) {
        const msg = await explain(res, "save your answer");
        if (msg === BLOCKED) throw Object.assign(new Error("Please keep your wish kind. Try different words, or leave it empty."), { code: BLOCKED });
        throw new Error(msg);
      }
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

  // Returns named wishes (see shape at top of file). Never throws: on any problem it
  // returns [] so the rest of the results page still works.
  async function fetchDetails() {
    if (!useSupabase) return summarizeDetails(readLocal(), MIN_MENTIONS);
    try {
      const res = await fetch(url + "/rest/v1/rpc/results_details", { method: "POST", headers: headers(), body: "{}" });
      if (!res.ok) return [];
      const data = await res.json();
      return data.map((r) => ({ gender: r.gender, age: Number(r.age), gift: r.gift, detail: r.detail, n: Number(r.n) }));
    } catch {
      return [];
    }
  }

  // Every wish already named, for the survey's suggestions dropdown:
  //   [{ gift: "gadgets", detail: "PS5", n: 3 }, ...]
  // Unlike fetchDetails there is no minimum, so a wish named once is suggested too.
  // Never throws: on any problem it returns [] and the dropdown shows only the starter ideas.
  async function fetchSuggestions() {
    if (!useSupabase) {
      const counts = new Map();
      summarizeDetails(readLocal(), 1).forEach((r) => {
        const k = r.gift + "|" + normalizeWish(r.detail);
        const c = counts.get(k) || { gift: r.gift, detail: r.detail, n: 0 };
        c.n += r.n;
        counts.set(k, c);
      });
      return [...counts.values()];
    }
    try {
      const res = await fetch(url + "/rest/v1/rpc/wish_suggestions", { method: "POST", headers: headers(), body: "{}" });
      if (!res.ok) return [];
      return (await res.json()).map((r) => ({ gift: r.gift, detail: r.detail, n: Number(r.n) }));
    } catch {
      return [];
    }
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
      const gift = pool[Math.floor(Math.random() * pool.length)];
      const ideas = SAMPLE_DETAILS[gift] || [];
      const row = { gender, age, gift, created_at: new Date().toISOString() };
      if (ideas.length && Math.random() < 0.6) row.gift_detail = ideas[Math.floor(Math.random() * ideas.length)];
      rows.push(row);
    }
    localStorage.setItem(LOCAL_KEY, JSON.stringify(rows));
  }
  const SAMPLE_DETAILS = {
    gadgets: ["iPhone 16", "AirPods Pro", "Nintendo Switch 2", "iPad"],
    clothing: ["H&M", "H & M", "h&m", "Uniqlo"],
    books: ["Percy Jackson series", "Harry Potter box set", "Atomic Habits"],
    games: ["Minecraft", "EA Sports FC 25", "Zelda: Tears of the Kingdom"],
    shoes: ["Nike Air Force 1", "Adidas Samba"],
    toys: ["LEGO Millennium Falcon", "Squishmallow"],
    beauty: ["Dyson Airwrap", "a skincare set"],
    experiences: ["a trip to Japan", "concert tickets"],
  };
  function clearDemoData() {
    localStorage.removeItem(LOCAL_KEY);
  }

  window.DataStore = { useSupabase, submitResponse, fetchSummary, fetchDetails, fetchSuggestions, seedDemoData, clearDemoData };
})();
