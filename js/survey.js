(function () {
  const $ = (id) => document.getElementById(id);
  const form = $("survey-form");
  const ageInput = $("age");
  const submitBtn = $("submit-btn");
  const card = $("card");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SPARK = ["#ffd166", "#ff9f6b", "#ff6b6b", "#22d3ee", "#ffffff"];
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  let sending = false;

  if (!DataStore.useSupabase) $("demo-banner").hidden = false;

  // ---- Build chips (real radio inputs, so keyboard + screen readers work) ----
  const chip = (name, id, label, emoji) => `
    <label class="chip"><input type="radio" name="${name}" value="${id}" />
      <span class="face"><span class="check">${CHECK}</span>${emoji ? `<span class="emoji" aria-hidden="true">${emoji}</span>` : ""}${label}</span>
    </label>`;
  $("gender-options").innerHTML = GENDERS.map((g) => chip("gender", g.id, g.label)).join("");
  $("gift-options").innerHTML = GIFTS.map((g) => chip("gift", g.id, g.label, g.icon)).join("");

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
      await DataStore.submitResponse({ gender, age: a.age, gift });
      const g = giftById(gift);
      $("thanks-summary").textContent = `You picked ${g.icon} ${g.label}.`;
      form.hidden = true;
      $("thanks").hidden = false;
    } catch (err) {
      $("submit-error").textContent = (err && err.message) || "Couldn't send. Please try again.";
    } finally {
      sending = false;
      submitBtn.classList.remove("sending");
      update();
    }
  });

  $("again-btn").addEventListener("click", () => {
    form.reset();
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
