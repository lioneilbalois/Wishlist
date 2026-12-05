// Data layer: the only file that knows where responses live.
// Uses Supabase's REST API when configured, otherwise localStorage.
(function () {
  const cfg = window.APP_CONFIG || {};
  const LOCAL_KEY = "wishlist_responses";
  const useSupabase = Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);

  function headers(extra) {
    return Object.assign(
      {
        apikey: cfg.SUPABASE_ANON_KEY,
        Authorization: "Bearer " + cfg.SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
      },
      extra || {}
    );
  }

  function readLocal() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_KEY)) || [];
    } catch {
      return [];
    }
  }

  async function submitResponse({ gender, age, gift }) {
    const row = { gender, age, gift };
    if (useSupabase) {
      const res = await fetch(cfg.SUPABASE_URL + "/rest/v1/responses", {
        method: "POST",
        headers: headers({ Prefer: "return=minimal" }),
        body: JSON.stringify(row),
      });
      if (!res.ok) throw new Error("Could not save your answer (" + res.status + ").");
      return;
    }
    const rows = readLocal();
    rows.push(Object.assign({ created_at: new Date().toISOString() }, row));
    localStorage.setItem(LOCAL_KEY, JSON.stringify(rows));
  }

  async function fetchResponses() {
    if (!useSupabase) return readLocal();
    // Page through results (Supabase caps a single response at 1000 rows by default).
    const pageSize = 1000;
    let all = [];
    for (let from = 0; ; from += pageSize) {
      const res = await fetch(
        cfg.SUPABASE_URL + "/rest/v1/responses?select=gender,age,gift,created_at&order=id",
        { headers: headers({ Range: from + "-" + (from + pageSize - 1) }) }
      );
      if (!res.ok) throw new Error("Could not load results (" + res.status + ").");
      const page = await res.json();
      all = all.concat(page);
      if (page.length < pageSize) break;
    }
    return all;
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

  window.DataStore = { useSupabase, submitResponse, fetchResponses, seedDemoData, clearDemoData };
})();
