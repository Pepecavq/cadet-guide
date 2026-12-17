/* Daily schedule — day selector + timeline (data/schedule.json). High school times only. */
(function () {
  "use strict";
  const { renderers, api } = window.CG;
  const KEY = "schedule.day";
  const ICON = {
    wake: "alarm", formation: "flag-3", meal: "soup", class: "book-2", chapel: "building-church",
    activity: "users-group", accountability: "flag", sport: "run", personal: "sun-high", study: "school", lights: "moon"
  };
  let data, mixed;

  function todayId() {
    const js = new Date().getDay();
    const d = data.days.find((x) => x.js.includes(js));
    return d ? d.id : data.days[0].id;
  }

  function dayPanel(day, isToday) {
    const { L, esc, icon, mixedBox, srcTag } = api;
    const rows = day.items.map((it) => {
      const hl = it.kind === "formation" || it.kind === "accountability" || it.kind === "lights";
      const time = esc(it.start) + (it.end ? "<span class=\"tl-end\">– " + esc(it.end) + "</span>" : "");
      return '<li class="tl-item kind-' + it.kind + (hl ? " is-key" : "") + '" data-search data-search-title="' +
          esc(L(day.label) + " · " + it.start + " · " + L(it.label)) + '">' +
        '<span class="tl-time">' + time + "</span>" +
        '<span class="tl-dot" aria-hidden="true">' + icon(ICON[it.kind] || "clock-hour-4") + "</span>" +
        '<span class="tl-body"><span class="tl-label">' + esc(L(it.label)) + "</span>" +
          (it.note ? '<span class="tl-note">' + esc(L(it.note)) + srcTag(it.src) + "</span>" : "") +
        "</span>" +
        (it.mixed && mixed[it.mixed] ? mixedBox(mixed[it.mixed], it.mixed + "-" + day.id) : "") +
        "</li>";
    }).join("");
    return '<div class="day-panel" role="tabpanel" id="schedule-panel-' + day.id + '" aria-labelledby="schedule-tab-' + day.id + '">' +
      '<h3 class="day-title">' + esc(L(day.label)) + (isToday ? ' <span class="today-badge">' + esc(api.t("schedule.today")) + "</span>" : "") + "</h3>" +
      '<ol class="timeline">' + rows + "</ol></div>";
  }

  renderers.schedule = async function () {
    const { t, L, esc, sectionHead, srcTag } = api;
    [data, mixed] = await Promise.all([api.loadJSON("data/schedule.json"), api.loadJSON("data/mixed.json")]);
    const today = todayId();
    const sel = api.store.get(KEY, today);
    const current = data.days.some((d) => d.id === sel) ? sel : today;

    const tabs = data.days.map((d) =>
      '<button type="button" role="tab" class="day-tab" id="schedule-tab-' + d.id + '" aria-controls="schedule-panel-' + d.id + '"' +
      ' aria-selected="' + (d.id === current) + '" tabindex="' + (d.id === current ? 0 : -1) + '" data-day="' + d.id + '"' +
      ' aria-label="' + esc(L(d.label) + (d.id === today ? " (" + t("schedule.today") + ")" : "")) + '">' +
      '<span class="day-long">' + esc(L(d.label)) + '</span><span class="day-short" aria-hidden="true">' + esc(L(d.short)) + "</span>" +
      (d.id === today ? '<span class="day-today">' + esc(t("schedule.today")) + "</span>" : "") +
      "</button>").join("");

    const panels = data.days.map((d) => {
      const html = dayPanel(d, d.id === today);
      return d.id === current ? html : html.replace('class="day-panel"', 'class="day-panel" hidden');
    }).join("");

    return '<div class="section-inner">' +
      sectionHead("schedule", t("schedule.label"), t("schedule.lead")) +
      '<div class="day-tabs" role="tablist" aria-label="' + esc(t("schedule.days")) + '">' + tabs + "</div>" +
      '<p class="legend"><span class="legend-label">' + esc(t("schedule.legend")) + ':</span> <span class="lg lg-form">' + esc(t("schedule.legendForm")) +
        '</span> <span class="lg lg-acc">' + esc(t("schedule.legendAcc")) + "</span></p>" +
      panels +
      '<p class="sched-src">' + esc(t("schedule.source")) + "</p>" +
      '<section class="card sched-notes" aria-labelledby="schedule-notes-title"><h3 id="schedule-notes-title">' + esc(t("schedule.notesTitle")) + "</h3><ul>" +
        data.notes.map((n) => "<li data-search>" + esc(L(n.text)) + srcTag(n.src) + "</li>").join("") + "</ul></section>" +
    "</div>";
  }

  function show(root, id, focus) {
    api.store.set(KEY, id);
    root.querySelectorAll(".day-tab").forEach((b) => {
      const on = b.dataset.day === id;
      b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    root.querySelectorAll(".day-panel").forEach((p) => { p.hidden = p.id !== "schedule-panel-" + id; });
  }

  function openFromHash(root) {
    const m = location.hash.match(/^#schedule\/(.+)$/);
    if (!m) return;
    const el = document.getElementById(decodeURIComponent(m[1])) || document.getElementById("schedule-" + decodeURIComponent(m[1]));
    const p = el && el.closest(".day-panel");
    if (p) show(root, p.id.replace("schedule-panel-", ""), false);
  }

  renderers.schedule.after = function (root) {
    openFromHash(root);
    if (root.dataset.wired) return;
    root.dataset.wired = "1";
    root.addEventListener("click", (e) => {
      const b = e.target.closest(".day-tab");
      if (b) show(root, b.dataset.day, false);
    });
    root.addEventListener("keydown", (e) => {
      const tabs = [...root.querySelectorAll(".day-tab")];
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      let n = null;
      if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
      if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
      if (e.key === "Home") n = 0;
      if (e.key === "End") n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); show(root, tabs[n].dataset.day, true); }
    });
    window.addEventListener("hashchange", () => openFromHash(root));
  };
})();
