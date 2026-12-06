(function () {
  const $ = (id) => document.getElementById(id);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CHECK = '<svg class="svg-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  let all = [], details = [];

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0) + "%";

  // ---- Filter chips ----
  const chip = (name, id, label) => `
    <label class="chip"><input type="radio" name="${name}" value="${id}" />
      <span class="face"><span class="check">${CHECK}</span>${label}</span></label>`;
  $("filter-gender").innerHTML = [chip("fg", "all", "Everyone")].concat(GENDERS.map((g) => chip("fg", g.id, g.label))).join("");
  $("filter-age").innerHTML = [chip("fa", "all", "All ages")].concat(AGE_GROUPS.map((g) => chip("fa", g.id, g.label))).join("");

  const getFilter = (name) => (document.querySelector(`input[name=${name}]:checked`) || {}).value || "all";
  function setFilter(name, value) {
    const el = document.querySelector(`input[name=${name}][value="${CSS.escape(value)}"]`) ||
               document.querySelector(`input[name=${name}][value=all]`);
    el.checked = true;
  }

  // Restore filters from the URL, e.g. results.html?gender=male&age=20-29
  const params = new URLSearchParams(location.search);
  setFilter("fg", params.get("gender") || "all");
  setFilter("fa", params.get("age") || "all");

  // ---- Data helpers ----
  function matches(r, gender, age) {
    if (gender !== "all" && r.gender !== gender) return false;
    if (age !== "all") {
      const grp = ageGroupOf(r.age);
      if (!grp || grp.id !== age) return false;
    }
    return true;
  }
  // Each row is a group: { gender, age, gift, n } where n = number of answers.
  // Rows with a gift id that's no longer in js/gifts.js are ignored everywhere.
  const known = (r) => Boolean(giftById(r.gift));
  const countOf = (rows) => rows.reduce((s, r) => s + r.n, 0);
  function rankGifts(rows) {
    const counts = {};
    rows.forEach((r) => (counts[r.gift] = (counts[r.gift] || 0) + r.n));
    return Object.entries(counts)
      .map(([id, n]) => ({ gift: giftById(id), n }))
      .sort((a, b) => b.n - a.n || a.gift.label.localeCompare(b.gift.label));
  }
  // Median age, weighting each age by how many answers it has.
  function median(rows) {
    const total = countOf(rows);
    if (!total) return null;
    const s = [...rows].sort((a, b) => a.age - b.age);
    const at = (k) => { let c = 0; for (const r of s) { c += r.n; if (c > k) return r.age; } };
    return total % 2 ? at((total - 1) / 2) : Math.round((at(total / 2 - 1) + at(total / 2)) / 2);
  }
  function groupName(gender, age) {
    const g = gender === "all" ? "everyone" : GENDERS.find((x) => x.id === gender).label.toLowerCase();
    const a = age === "all" ? "" : ", age " + AGE_GROUPS.find((x) => x.id === age).label;
    return g + a;
  }

  // ---- Render ----
  function render() {
    const gender = getFilter("fg"), age = getFilter("fa");
    const rows = all.filter((r) => matches(r, gender, age));
    const ranked = rankGifts(rows);
    const total = countOf(rows);

    const qs = new URLSearchParams();
    if (gender !== "all") qs.set("gender", gender);
    if (age !== "all") qs.set("age", age);
    history.replaceState(null, "", qs.toString() ? "?" + qs : location.pathname);
    $("reset-filters").hidden = gender === "all" && age === "all";

    $("stat-count").textContent = total.toLocaleString();
    $("stat-top").innerHTML = ranked[0]
      ? `<span aria-hidden="true">${ranked[0].gift.icon}</span> <span class="gradient-text">${esc(ranked[0].gift.label)}</span>`
      : "–";
    const med = median(rows);
    $("stat-age").textContent = med === null ? "–" : med;

    $("chart-title").textContent = "Top gifts for " + groupName(gender, age);
    $("chart-empty").hidden = total > 0;
    $("donut-chart").style.display = total > 0 && $("bar-table").hidden ? "" : "none";
    renderDonut(ranked, total);

    $("bar-table").querySelector("tbody").innerHTML = ranked
      .map((d, i) => `<tr><td>${i + 1}</td><td>${d.gift.icon} ${esc(d.gift.label)}</td><td class="num">${d.n}</td><td class="num">${pct(d.n, total)}</td></tr>`)
      .join("");

    renderWishes(gender, age);
    renderMatrix(gender, age);
  }

  // Named wishes ("iPhone 16") for the current filter, merged ignoring case, spaces and punctuation.
  // The label shown is the spelling most people used.
  function renderWishes(gender, age) {
    const map = new Map();
    details.filter((r) => matches(r, gender, age)).forEach((r) => {
      const k = r.gift + "|" + normalizeWish(r.detail);
      const w = map.get(k) || { gift: giftById(r.gift), n: 0, spellings: {} };
      w.n += r.n;
      w.spellings[r.detail] = (w.spellings[r.detail] || 0) + r.n;
      map.set(k, w);
    });
    const top = [...map.values()]
      .map((w) => ({ ...w, label: Object.entries(w.spellings).sort((a, b) => b[1] - a[1])[0][0] }))
      .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
      .slice(0, 10);
    const max = top.length ? top[0].n : 1;
    $("wishes-title").textContent = "Specific wishes for " + groupName(gender, age);
    $("wishes-empty").hidden = top.length > 0;
    $("wishes").innerHTML = top.map((w, i) => `
      <li style="--w:${(w.n / max) * 100}%; --i:${i}">
        <span class="rank">${i + 1}</span>
        <span class="wish"><span class="wish-name">${esc(w.label)}</span>
          <span class="wish-cat"><span aria-hidden="true">${w.gift.icon}</span> ${esc(w.gift.label)}</span></span>
        <span class="val">${w.n}<span class="sr-only"> ${w.n === 1 ? "person" : "people"}</span></span>
        <span class="wish-bar" aria-hidden="true"></span>
      </li>`).join("");
  }

  function renderMatrix(selGender, selAge) {
    const head = `<thead><tr><th>Age</th>${GENDERS.map((g) => `<th>${g.label}</th>`).join("")}</tr></thead>`;
    const body = AGE_GROUPS.map((a) => {
      const cells = GENDERS.map((g) => {
        const rows = all.filter((r) => matches(r, g.id, a.id));
        const n = countOf(rows);
        const top = rankGifts(rows)[0];
        const active = selGender === g.id && selAge === a.id ? " active" : "";
        if (!top) return `<td class="cell empty-cell${active}"><button type="button" data-g="${g.id}" data-a="${a.id}" aria-label="${g.label}, ${a.label}: no answers yet">–</button></td>`;
        return `<td class="cell${active}"><button type="button" data-g="${g.id}" data-a="${a.id}"
            aria-label="${g.label}, ${a.label}: top gift ${esc(top.gift.label)}, ${pct(top.n, n)} of ${n}">
            <span class="cell-gift">${top.gift.icon} ${esc(top.gift.label)}</span>
            <span class="cell-meta">${pct(top.n, n)} of ${n}</span></button></td>`;
      }).join("");
      return `<tr><th scope="row">${a.label}</th>${cells}</tr>`;
    }).join("");
    $("matrix").innerHTML = head + `<tbody>${body}</tbody>`;
  }

  // ---- Donut chart ----
  // At most 8 slices: if there are more gifts, show the top 7 and fold the rest into "Other".
  // Colors follow the gift, not its rank: a gift that stays on screen keeps its color when filters change.
  const SIZE = 260, STROKE = 30, R = SIZE / 2 - STROKE / 2, C = 2 * Math.PI * R, GAP = 2;
  const slotOf = new Map();
  let slices = [], sliceTotal = 0, activeKey = null;

  function assignColors(ids) {
    for (const id of [...slotOf.keys()]) if (!ids.includes(id)) slotOf.delete(id);
    const used = new Set(slotOf.values());
    ids.forEach((id) => {
      if (slotOf.has(id)) return;
      let s = 1;
      while (used.has(s)) s++;
      slotOf.set(id, s);
      used.add(s);
    });
  }

  function renderDonut(ranked, total) {
    const shown = ranked.length <= 8 ? ranked : ranked.slice(0, 7);
    assignColors(shown.map((d) => d.gift.id));
    slices = shown.map((d, i) => ({
      key: d.gift.id, rank: i + 1, icon: d.gift.icon, label: d.gift.label, n: d.n,
      color: `var(--cat-${slotOf.get(d.gift.id)})`,
    }));
    if (ranked.length > 8) {
      const rest = ranked.slice(7);
      slices.push({
        key: "other", rank: "", icon: "", label: `Other (${rest.length} gifts)`,
        n: rest.reduce((s, d) => s + d.n, 0), color: "var(--cat-other)",
      });
    }
    sliceTotal = total;
    activeKey = null;

    // Segments
    let start = 0;
    const gap = slices.length > 1 ? GAP : 0;
    const segs = slices.map((s, i) => {
      const len = (s.n / total) * C;
      const out = { s, i, len: Math.max(len - gap, 0.5), offset: -start };
      start += len;
      return out;
    });
    const svg = $("donut").querySelector("svg");
    svg.innerHTML =
      `<circle class="track" cx="${SIZE / 2}" cy="${SIZE / 2}" r="${R}" fill="none" stroke-width="${STROKE}" />` +
      segs.map(({ s, i, offset }) =>
        `<circle class="seg" data-key="${s.key}" cx="${SIZE / 2}" cy="${SIZE / 2}" r="${R}" stroke="${s.color}"
           stroke-width="${STROKE}" stroke-dasharray="0 ${C}" stroke-dashoffset="${offset}"
           style="--c:${s.color}; transition-delay:${reduce ? 0 : i * 0.06}s,0s,0s,0s" />`).join("");
    // Draw the segments in.
    requestAnimationFrame(() => requestAnimationFrame(() =>
      svg.querySelectorAll(".seg").forEach((el, i) => el.setAttribute("stroke-dasharray", `${segs[i].len} ${C}`))));

    // Legend
    $("legend").innerHTML = slices.map((s, i) => `
      <li data-key="${s.key}" tabindex="0" style="--c:${s.color}; --i:${i}"
          aria-label="${s.rank ? "#" + s.rank + " " : ""}${esc(s.label)}: ${s.n} votes, ${pct(s.n, total)}">
        <span class="dot"></span>
        <span class="rank">${s.rank}</span>
        <span class="name">${s.icon ? `<span aria-hidden="true">${s.icon}</span> ` : ""}${esc(s.label)}</span>
        <span class="val">${s.n}</span>
        <span class="pct">${pct(s.n, total)}</span>
      </li>`).join("");

    setActive(null, true);
  }

  function setActive(key, force) {
    if (key === activeKey && !force) return;
    activeKey = key;
    $("donut").classList.toggle("has-active", !!key);
    document.querySelectorAll("#donut .seg, #legend li").forEach((el) => el.classList.toggle("active", el.dataset.key === key));
    const s = slices.find((x) => x.key === key);
    const center = $("donut-center");
    center.innerHTML = s
      ? `<div class="c-label">${s.icon ? s.icon + " " : ""}${esc(s.label)}</div>
         <div class="c-value">${s.n}</div><div class="c-sub">${pct(s.n, sliceTotal)}</div>`
      : `<div class="c-label">Responses</div><div class="c-value">${sliceTotal.toLocaleString()}</div>
         <div class="c-sub">${slices.length ? "hover a slice" : ""}</div>`;
    center.classList.remove("swap");
    void center.offsetWidth; // restart the swap animation
    center.classList.add("swap");
  }

  const keyOf = (e, sel) => { const el = e.target.closest && e.target.closest(sel); return el ? el.dataset.key : null; };
  $("donut").addEventListener("mouseover", (e) => { const k = keyOf(e, ".seg"); if (k) setActive(k); });
  $("donut").addEventListener("mouseleave", () => setActive(null));
  $("donut").addEventListener("click", (e) => { const k = keyOf(e, ".seg"); setActive(k === activeKey ? null : k); });
  $("legend").addEventListener("mouseover", (e) => { const k = keyOf(e, "li"); if (k) setActive(k); });
  $("legend").addEventListener("mouseleave", () => setActive(null));
  $("legend").addEventListener("focusin", (e) => setActive(keyOf(e, "li")));
  $("legend").addEventListener("focusout", () => setActive(null));

  // ---- Events ----
  document.querySelector(".filters").addEventListener("change", render);
  $("reset-filters").addEventListener("click", () => { setFilter("fg", "all"); setFilter("fa", "all"); render(); });
  $("matrix").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-g]");
    if (!b) return;
    setFilter("fg", b.dataset.g);
    setFilter("fa", b.dataset.a);
    render();
    $("chart-title").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  });
  $("toggle-table").addEventListener("click", (e) => {
    const showTable = $("bar-table").hidden;
    $("bar-table").hidden = !showTable;
    e.target.textContent = showTable ? "Show as chart" : "Show as table";
    e.target.setAttribute("aria-pressed", String(showTable));
    render();
  });

  // Cursor glow on every panel (mouse only).
  if (!reduce) {
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const panel = e.target.closest && e.target.closest(".panel");
      document.querySelectorAll(".panel").forEach((p) => {
        if (p !== panel) { p.style.removeProperty("--px"); return; }
        const b = p.getBoundingClientRect();
        p.style.setProperty("--px", e.clientX - b.left + "px");
        p.style.setProperty("--py", e.clientY - b.top + "px");
      });
    });

    // 3D tilt on each card under #results, same feel as the survey card.
    // Wider/taller cards tilt less so their edges don't swing too far.
    document.querySelectorAll("#results .panel").forEach((p) => {
      let tx = 0, ty = 0, rx = 0, ry = 0, raf = 0;
      const tick = () => {
        rx += (tx - rx) * 0.12;
        ry += (ty - ry) * 0.12;
        p.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
        raf = Math.abs(tx - rx) + Math.abs(ty - ry) > 0.01 ? requestAnimationFrame(tick) : 0;
        if (!raf && tx === 0 && ty === 0) p.style.transform = "";
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
      p.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const b = p.getBoundingClientRect();
        const mx = (e.clientX - b.left) / b.width, my = (e.clientY - b.top) / b.height;
        ty = (mx - 0.5) * 6 * Math.min(1, 540 / b.width);
        tx = (0.5 - my) * 4 * Math.min(1, 420 / b.height);
        kick();
      });
      p.addEventListener("pointerleave", () => { tx = ty = 0; kick(); });
    });
  }

  // ---- Load ----
  async function load() {
    try {
      [all, details] = await Promise.all([DataStore.fetchSummary(), DataStore.fetchDetails()]);
      all = all.filter(known);
      details = details.filter(known);
      $("results").hidden = false;
      $("status").hidden = all.length > 0;
      if (!all.length) $("status").innerHTML = 'No responses yet. <a href="index.html">Be the first to answer!</a>';
      render();
    } catch (err) {
      $("status").hidden = false;
      $("status").textContent = err.message || "Could not load results.";
    }
  }

  if (!DataStore.useSupabase) {
    $("demo-banner").hidden = false;
    $("seed-btn").addEventListener("click", () => { DataStore.seedDemoData(200); load(); });
    $("clear-btn").addEventListener("click", () => { DataStore.clearDemoData(); load(); });
  }

  load();
})();
