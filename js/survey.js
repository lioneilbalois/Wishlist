(function () {
  const $ = (id) => document.getElementById(id);
  const form = $("survey-form");
  const ageInput = $("age");
  const detailInput = $("gift-detail");
  const list = $("detail-list");
  const submitBtn = $("submit-btn");
  const card = $("card");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SPARK = ["#ffd166", "#ff9f6b", "#ff6b6b", "#22d3ee", "#ffffff"];
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  let sending = false;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  if (!DataStore.useSupabase) $("demo-banner").hidden = false;

  // ---- Build chips (real radio inputs, so keyboard + screen readers work) ----
  const chip = (name, id, label, emoji) => `
    <label class="chip"><input type="radio" name="${name}" value="${id}" />
      <span class="face"><span class="check">${CHECK}</span>${emoji ? `<span class="emoji" aria-hidden="true">${emoji}</span>` : ""}${label}</span>
    </label>`;
  $("gender-options").innerHTML = GENDERS.map((g) => chip("gender", g.id, g.label)).join("");
  $("gift-options").innerHTML = GIFTS.map((g) => chip("gift", g.id, g.label, g.icon)).join("");

  // Reveal the "which one exactly?" box once a gift is picked, with a matching example.
  function showDetail(giftId) {
    const g = giftById(giftId);
    const field = $("detail-field");
    const wasHidden = field.hidden;
    field.hidden = !g;
    if (g) detailInput.placeholder = "e.g. " + g.example;
    if (g && wasHidden && !reduce) field.animate([{ opacity: 0, translate: "0 -6px" }, { opacity: 1, translate: "0 0" }], { duration: 280, easing: "ease-out" });
    closeList();
  }

  // ---- "Which one exactly?" suggestions ----
  // Per gift: normalized key -> { label, n }. Starts with the starter ideas from gifts.js,
  // then adds what people have already named (n = how many). Matching ignores case,
  // spaces and punctuation (normalizeWish), so "h & m" finds "H&M".
  const pool = {};
  GIFTS.forEach((g) => {
    pool[g.id] = new Map();
    (GIFT_SUGGESTIONS[g.id] || []).forEach((label) => pool[g.id].set(normalizeWish(label), { label, n: 0 }));
  });
  // Merge in every wish people have named (loaded on start and again after each answer).
  // A starter idea keeps its own spelling; otherwise the most used spelling is shown.
  function loadSuggestions() {
    return DataStore.fetchSuggestions().then((rows) => {
      rows.forEach((r) => {
        const k = normalizeWish(r.detail);
        if (!k || !pool[r.gift]) return;
        const cur = pool[r.gift].get(k);
        pool[r.gift].set(k, { label: cur && cur.n === 0 ? cur.label : r.detail, n: r.n });
      });
      if (!list.hidden) openList();
    });
  }
  // Count a just-submitted wish right away, so it shows even before the reload finishes.
  function addOwnWish(gift, label) {
    const k = normalizeWish(label);
    if (!k || !pool[gift]) return;
    const cur = pool[gift].get(k);
    pool[gift].set(k, { label: cur ? cur.label : label, n: (cur ? cur.n : 0) + 1 });
  }
  loadSuggestions();

  let shown = [], active = -1;
  const currentGift = () => form.elements.gift.value;

  function suggestionsFor(gift, text) {
    const q = normalizeWish(text);
    return [...(pool[gift] || new Map()).entries()]
      .filter(([k]) => !q || k.includes(q))
      .map(([k, v]) => ({ k, ...v, starts: !q || k.startsWith(q) }))
      .sort((a, b) => b.starts - a.starts || b.n - a.n || a.label.localeCompare(b.label))
      .slice(0, 8);
  }

  function openList() {
    const q = normalizeWish(detailInput.value);
    shown = suggestionsFor(currentGift(), detailInput.value);
    // Nothing to offer, or the text already is the only match: keep it closed.
    if (!shown.length || (shown.length === 1 && shown[0].k === q)) return closeList();
    active = -1;
    list.innerHTML = shown.map((s, i) => `
      <li role="option" id="detail-opt-${i}" data-i="${i}" aria-selected="false">
        <span class="s-label">${esc(s.label)}</span>${s.n ? `<span class="s-count">${s.n} ${s.n === 1 ? "wish" : "wishes"}</span>` : ""}
      </li>`).join("");
    list.hidden = false;
    detailInput.setAttribute("aria-expanded", "true");
    detailInput.removeAttribute("aria-activedescendant");
  }
  function closeList() {
    list.hidden = true;
    active = -1;
    detailInput.setAttribute("aria-expanded", "false");
    detailInput.removeAttribute("aria-activedescendant");
  }
  function setActiveOption(i) {
    active = i;
    list.querySelectorAll("li").forEach((li, j) => li.setAttribute("aria-selected", String(j === i)));
    if (i < 0) return detailInput.removeAttribute("aria-activedescendant");
    detailInput.setAttribute("aria-activedescendant", "detail-opt-" + i);
    list.children[i].scrollIntoView({ block: "nearest" });
  }
  function choose(i) {
    detailInput.value = shown[i].label;
    clearDetailError();
    closeList();
  }
  function clearDetailError() {
    const hint = $("detail-hint");
    if (!hint.classList.contains("error")) return;
    hint.classList.remove("error");
    hint.textContent = "Type to search, or pick what others asked for.";
    detailInput.removeAttribute("aria-invalid");
  }

  detailInput.addEventListener("focus", openList);
  detailInput.addEventListener("input", () => {
    clearDetailError();
    openList();
  });
  detailInput.addEventListener("blur", closeList);
  detailInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (list.hidden) return openList();
      const d = e.key === "ArrowDown" ? 1 : -1;
      // Cycle through the options and back to "none" (-1, i.e. the typed text).
      const next = active + d;
      setActiveOption(next >= shown.length ? -1 : next < -1 ? shown.length - 1 : next);
    } else if (e.key === "Enter" && !list.hidden && active >= 0) {
      e.preventDefault(); // pick the suggestion instead of submitting the form
      choose(active);
    } else if (e.key === "Escape" && !list.hidden) {
      e.preventDefault();
      closeList();
    }
  });
  // pointerdown + preventDefault keeps focus in the input, so blur doesn't close the list first.
  list.addEventListener("pointerdown", (e) => e.preventDefault());
  list.addEventListener("click", (e) => {
    const li = e.target.closest("li[data-i]");
    if (li) choose(Number(li.dataset.i));
  });

  // What gets saved: tidied text, using the suggestion's spelling when it matches one
  // ("h & m" is saved as "H&M"), so the same wish is always counted together.
  function readDetail() {
    const text = detailInput.value.replace(/\s+/g, " ").trim().slice(0, 80);
    const hit = pool[currentGift()] && pool[currentGift()].get(normalizeWish(text));
    return hit ? hit.label : text;
  }

  // ---- State / progress ----
  function readAge() {
    const raw = ageInput.value.trim();
    if (!raw) return { age: null, ok: false, empty: true };
    const age = Number(raw);
    return { age, ok: Number.isInteger(age) && age >= 1 && age <= 120, empty: false };
  }

  function update() {
    const gender = form.elements.gender.value;
    const gift = form.elements.gift.value;
    const a = readAge();
    const done = [gender, a.ok, gift].filter(Boolean).length;

    $("progress-fill").style.width = (done / 3) * 100 + "%";
    $("progress-text").textContent = done + " / 3";

    const hint = $("age-hint");
    hint.classList.toggle("error", !a.empty && !a.ok);
    if (a.empty) hint.textContent = "Type your age, or use the buttons.";
    else if (!a.ok) hint.textContent = "Please enter a whole number from 1 to 120.";
    else hint.innerHTML = `<strong>${a.age}</strong> · you're in the ${ageGroupOf(a.age).label} group`;

    if (!sending) {
      submitBtn.disabled = done < 3;
      const missing = [!gender && "gender", !a.ok && "age", !gift && "gift"].filter(Boolean);
      $("submit-label").textContent =
        done === 3 ? "Submit my wish" : done === 0 ? "Answer all 3 to submit" : "Still need your " + missing.join(" & ");
    }
  }

  // ---- Sparkle burst when a chip is picked ----
  function burst(faceEl) {
    if (reduce) return;
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * Math.PI * 2 + Math.random(), r = 24 + ((j * 13) % 16);
      const c = SPARK[j % SPARK.length];
      const s = document.createElement("span");
      s.className = "spark";
      s.style.background = c;
      s.style.boxShadow = `0 0 8px ${c}`;
      faceEl.appendChild(s);
      s.animate(
        [
          { transform: "translate(0,0) scale(1)", opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px) scale(0)`, opacity: 0 },
        ],
        { duration: 700, delay: 60, easing: "ease-out" }
      ).onfinish = () => s.remove();
    }
  }

  form.addEventListener("change", (e) => {
    if (e.target.type === "radio") burst(e.target.nextElementSibling);
    if (e.target.name === "gift") showDetail(e.target.value);
    $("submit-error").textContent = "";
    update();
  });
  ageInput.addEventListener("input", update);

  function stepAge(d) {
    const cur = Number(ageInput.value) || (d > 0 ? 17 : 19);
    ageInput.value = Math.min(120, Math.max(1, Math.round(cur) + d));
    update();
  }
  $("age-minus").addEventListener("click", () => stepAge(-1));
  $("age-plus").addEventListener("click", () => stepAge(1));

  // ---- Submit ----
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const gender = form.elements.gender.value;
    const gift = form.elements.gift.value;
    const a = readAge();
    if (!gender || !a.ok || !gift || sending) return;

    sending = true;
    submitBtn.disabled = true;
    submitBtn.classList.add("sending");
    $("submit-label").textContent = "Sending";
    try {
      const detail = readDetail();
      await DataStore.submitResponse({ gender, age: a.age, gift, detail });
      if (detail) addOwnWish(gift, detail);
      loadSuggestions();
      const g = giftById(gift);
      $("thanks-summary").textContent = `You picked ${g.icon} ${g.label}` + (detail ? `: ${detail}.` : ".");
      form.hidden = true;
      $("thanks").hidden = false;
    } catch (err) {
      if (err && err.code === "blocked_wish") {
        // Show it under the wish box, not the button, and put the cursor there to fix it.
        const hint = $("detail-hint");
        hint.textContent = err.message;
        hint.classList.add("error");
        detailInput.setAttribute("aria-invalid", "true");
        detailInput.focus();
        detailInput.select();
      } else {
        $("submit-error").textContent = (err && err.message) || "Couldn't send. Please try again.";
      }
    } finally {
      sending = false;
      submitBtn.classList.remove("sending");
      update();
    }
  });

  $("again-btn").addEventListener("click", () => {
    form.reset();
    clearDetailError();
    showDetail(null);
    $("thanks").hidden = true;
    form.hidden = false;
    update();
  });

  // ---- 3D tilt + cursor glow (mouse only, skipped for reduced motion) ----
  if (!reduce) {
    let tx = 0, ty = 0, rx = 0, ry = 0, raf = 0;
    const tick = () => {
      rx += (tx - rx) * 0.12;
      ry += (ty - ry) * 0.12;
      card.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      raf = Math.abs(tx - rx) + Math.abs(ty - ry) > 0.01 ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    card.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const b = card.getBoundingClientRect();
      const mx = (e.clientX - b.left) / b.width, my = (e.clientY - b.top) / b.height;
      ty = (mx - 0.5) * 6;   // -3..3 deg
      tx = (0.5 - my) * 4;   // -2..2 deg (card is tall, so keep it subtle)
      card.style.setProperty("--px", e.clientX - b.left + "px");
      card.style.setProperty("--py", e.clientY - b.top + "px");
      kick();
    });
    card.addEventListener("pointerleave", () => {
      tx = ty = 0;
      card.style.setProperty("--px", "-300px");
      card.style.setProperty("--py", "-300px");
      kick();
    });
  }

  update();
})();
