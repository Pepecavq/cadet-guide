/* Academics — everything about studying in one place (data/academics.json) */
(function () {
  "use strict";
  const { renderers, api } = window.CG;
  let data = null;

  function tierBody(tier) {
    const { L, esc, icon } = api;
    return '<ul class="st-gpa-list">' + tier.items.map((it) =>
      "<li>" + icon("check") + "<span>" + esc(L(it)) + "</span></li>").join("") + "</ul>";
  }

  function card(c, mixed) {
    const { L, esc, icon, srcTag, mixedBox } = api;
    const pts = (c.points || []).map((p) => "<li>" + esc(L(p.text)) + srcTag(p.src) + "</li>").join("");
    const lists = c.lists ? '<div class="st-lists">' + c.lists.map((l) =>
      '<div class="st-list"><p class="ladder-title">' + esc(L(l.title)) + "</p><ul>" +
      l.items.map((it) => "<li>" + esc(L(it)) + "</li>").join("") + "</ul></div>").join("") + "</div>" + srcTag(c.listsSrc) : "";
    const steps = c.steps ? '<div class="ladder"><p class="ladder-title">' + esc(L(c.steps.title)) + "</p><ol>" +
      c.steps.items.map((s) => "<li>" + esc(L(s)) + "</li>").join("") + "</ol>" + srcTag(c.steps.src) + "</div>" : "";
    const mx = (c.mixed || []).filter((k) => mixed[k]).map((k) => mixedBox(mixed[k], k)).join("");
    const link = c.link ? '<a class="check-link" href="' + c.link.href + '">' + esc(L(c.link)) + icon("chevron-right") + "</a>" : "";
    return '<details class="ess-card" id="academics-' + c.id + '" data-search data-search-title="' + esc(L(c.title) + " — " + L(c.big)) + '">' +
      "<summary>" + icon(c.icon, "ess-icon") +
        '<span class="ess-text"><span class="ess-title">' + esc(L(c.title)) + '</span><span class="ess-big">' + esc(L(c.big)) + "</span></span>" +
        icon("chevron-right", "ess-chev") +
      "</summary>" +
      '<div class="ess-body">' + (pts ? '<ul class="ess-points">' + pts + "</ul>" : "") + lists + steps + mx + link + "</div>" +
    "</details>";
  }

  renderers.academics = async function () {
    const { t, esc, icon, sectionHead, srcTag, loadJSON } = api;
    const [d, mixed] = await Promise.all([loadJSON("data/academics.json"), loadJSON("data/mixed.json")]);
    data = d;
    const es = api.lang === "es";

    const tiers = d.gpa.tiers.map((tr) =>
      '<button type="button" class="st-gpa-btn" aria-pressed="false" data-tier="' + tr.id + '">' +
        '<span class="st-gpa-k">GPA</span><span class="st-gpa-v">' + esc(es ? tr.rangeEs : tr.range) + "</span></button>").join("");

    const gpa =
      '<section class="st-gpa" id="academics-gpa" aria-labelledby="academics-gpa-title" data-search data-search-title="' + esc(t("academics.gpaTitle")) + '">' +
        '<h3 id="academics-gpa-title">' + icon("award") + esc(t("academics.gpaTitle")) + "</h3>" +
        '<p class="st-gpa-lead">' + esc(t("academics.gpaLead")) + "</p>" +
        '<div class="st-gpa-btns" role="group" aria-label="' + esc(t("academics.gpaPick")) + '">' + tiers + "</div>" +
        '<div class="st-gpa-out" id="academics-gpa-out" aria-live="polite"><p class="st-gpa-hint">' + esc(t("academics.gpaHint")) + "</p></div>" +
        srcTag(d.gpa.src) +
      "</section>";

    const plan =
      '<div class="st-plan">' +
        '<a class="st-plan-btn" href="#planner">' + icon("calendar-stats") +
          '<span><strong>' + esc(t("academics.planTitle")) + "</strong><span>" + esc(t("academics.planSub")) + "</span></span>" + icon("chevron-right") + "</a>" +
        '<a class="st-plan-btn" href="#planner/planner-catalog">' + icon("books") +
          '<span><strong>' + esc(t("academics.catTitle")) + "</strong><span>" + esc(t("academics.catSub")) + "</span></span>" + icon("chevron-right") + "</a>" +
      "</div>";

    return '<div class="section-inner">' +
      sectionHead("academics", t("academics.label"), t("academics.lead")) +
      gpa +
      '<div class="ess-grid st-grid">' + d.cards.map((c) => card(c, mixed)).join("") + "</div>" +
      plan +
    "</div>";
  };

  // Opening a card via search or a deep link: expand it.
  function openFromHash() {
    const m = location.hash.match(/^#academics\/(.+)$/);
    if (!m) return;
    const el = document.getElementById(m[1]) || document.getElementById("academics-" + m[1]);
    const d = el && (el.matches("details") ? el : el.closest("details"));
    if (d) d.open = true;
  }

  renderers.academics.after = function (root) {
    openFromHash();
    if (!root.dataset.wired) {
      root.dataset.wired = "1";
      window.addEventListener("hashchange", openFromHash);
    }
    const out = root.querySelector("#academics-gpa-out");
    root.querySelectorAll(".st-gpa-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const on = b.getAttribute("aria-pressed") !== "true";
        root.querySelectorAll(".st-gpa-btn").forEach((x) => x.setAttribute("aria-pressed", "false"));
        if (on) {
          b.setAttribute("aria-pressed", "true");
          const tier = data.gpa.tiers.find((x) => x.id === b.dataset.tier);
          out.innerHTML = tierBody(tier);
        } else {
          out.innerHTML = '<p class="st-gpa-hint">' + api.esc(api.t("academics.gpaHint")) + "</p>";
        }
      });
    });
  };
})();
