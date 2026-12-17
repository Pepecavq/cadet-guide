/* "I'm new" — step-by-step path with saved checklists (data/new.json) */
(function () {
  "use strict";
  const { renderers, api } = window.CG;
  const KEY_DONE = "new.done";   // array of "stepId:itemId"
  const KEY_STEP = "new.step";   // index of the open step

  let data = null;
  let mixed = null;

  function render() {
    const { t, L, esc, icon, sectionHead, mixedBox, srcTag, store } = api;
    const done = new Set(store.get(KEY_DONE, []));
    const open = Math.min(store.get(KEY_STEP, 0), data.steps.length - 1);
    const total = data.steps.reduce((n, s) => n + s.items.length, 0);

    const tabs = data.steps.map((s, i) =>
      '<button type="button" role="tab" class="step-tab" id="new-tab-' + s.id + '" aria-controls="new-panel-' + s.id + '"' +
      ' aria-selected="' + (i === open) + '" tabindex="' + (i === open ? 0 : -1) + '" data-step="' + i + '">' +
        '<span class="step-num" aria-hidden="true">' + (i + 1) + "</span>" +
        '<span class="step-text"><span class="step-kicker">' + esc(t("new.step", { n: i + 1 })) + "</span>" +
        '<span class="step-name">' + esc(L(s.title)) + "</span>" +
        '<span class="step-count" data-count="' + s.id + '"></span></span>' +
      "</button>").join("");

    const panels = data.steps.map((s, i) => {
      const items = s.items.map((it) => {
        const key = s.id + ":" + it.id;
        const id = "new-" + s.id + "-" + it.id;
        return '<li class="check-item" data-search data-search-title="' + esc(L(it.text).slice(0, 90)) + '" id="' + id + '-row">' +
          '<input type="checkbox" id="' + id + '" data-key="' + esc(key) + '"' + (done.has(key) ? " checked" : "") + ">" +
          '<label for="' + id + '"><span class="box" aria-hidden="true">' + icon("check") + "</span>" +
          '<span class="check-text">' + esc(L(it.text)) + srcTag(it.src) + "</span></label>" +
          (it.link ? '<a class="check-link" href="' + it.link.href + '">' + esc(L(it.link)) + icon("chevron-right") + "</a>" : "") +
          (it.mixed && mixed[it.mixed] ? mixedBox(mixed[it.mixed], it.mixed) : "") +
          "</li>";
      }).join("");
      return '<div class="step-panel" role="tabpanel" id="new-panel-' + s.id + '" aria-labelledby="new-tab-' + s.id + '"' +
        (i === open ? "" : " hidden") + ">" +
        '<div class="panel-head">' + icon(s.icon, "panel-icon") +
          '<div><h3>' + esc(L(s.title)) + '</h3><p class="when">' + esc(L(s.when)) + "</p></div>" +
          '<p class="panel-count" data-count="' + s.id + '"></p>' +
        "</div>" +
        '<ul class="checklist">' + items + "</ul>" +
        (s.note ? '<p class="step-note" data-search>' + icon("flag") + "<span>" + esc(L(s.note)) + srcTag(s.noteSrc) + "</span></p>" : "") +
        '<div class="step-nav">' +
          (i > 0 ? '<button type="button" class="btn" data-go="' + (i - 1) + '">' + esc(t("common.prev")) + "</button>" : "<span></span>") +
          (i < data.steps.length - 1 ? '<button type="button" class="btn btn-solid" data-go="' + (i + 1) + '">' + esc(t("common.next")) + ": " + esc(L(data.steps[i + 1].title)) + icon("chevron-right") + "</button>" : "") +
        "</div>" +
      "</div>";
    }).join("");

    const mid = data.midyear;
    return '<div class="section-inner">' +
      sectionHead("new", t("new.label"), t("new.lead")) +
      '<div class="progress-wrap">' +
        '<div class="progress-top"><span class="progress-label">' + esc(t("new.overall")) + '</span><span id="new-progress-text"></span></div>' +
        '<div class="progress" role="progressbar" aria-labelledby="new-progress-text" aria-valuemin="0" aria-valuemax="' + total + '" id="new-progress"><span></span></div>' +
        '<button type="button" class="btn btn-small" id="new-reset">' + icon("refresh") + esc(t("common.reset")) + "</button>" +
      "</div>" +
      '<div class="stepper" role="tablist" aria-label="' + esc(t("new.steps")) + '">' + tabs + "</div>" +
      panels +
      '<section class="card midyear" aria-labelledby="new-midyear-title">' +
        '<h3 id="new-midyear-title">' + icon("calendar-event") + " " + esc(L(mid.title)) + "</h3>" +
        "<ul>" + mid.items.map((it) => '<li data-search>' + esc(L(it.text)) + srcTag(it.src) + "</li>").join("") + "</ul>" +
      "</section>" +
    "</div>";
  }

  function updateCounts(root) {
    const { t, store } = api;
    const done = new Set(store.get(KEY_DONE, []));
    let all = 0, total = 0;
    data.steps.forEach((s) => {
      const n = s.items.filter((it) => done.has(s.id + ":" + it.id)).length;
      all += n; total += s.items.length;
      root.querySelectorAll('[data-count="' + s.id + '"]').forEach((el) => { el.textContent = t("common.progress", { done: n, total: s.items.length }); });
      const tab = root.querySelector("#new-tab-" + s.id);
      if (tab) tab.classList.toggle("is-done", n === s.items.length);
    });
    const bar = root.querySelector("#new-progress");
    bar.setAttribute("aria-valuenow", all);
    bar.querySelector("span").style.width = (total ? (all / total) * 100 : 0) + "%";
    root.querySelector("#new-progress-text").textContent = t("common.progress", { done: all, total });
  }

  function showStep(root, i, focusTab) {
    api.store.set(KEY_STEP, i);
    root.querySelectorAll(".step-tab").forEach((tab, k) => {
      tab.setAttribute("aria-selected", String(k === i));
      tab.tabIndex = k === i ? 0 : -1;
      if (k === i && focusTab) tab.focus();
    });
    root.querySelectorAll(".step-panel").forEach((p, k) => { p.hidden = k !== i; });
  }

  renderers.new = async function () {
    [data, mixed] = await Promise.all([api.loadJSON("data/new.json"), api.loadJSON("data/mixed.json")]);
    return render();
  };

  renderers.new.after = function (root) {
    const { store, t } = api;
    updateCounts(root);
    openFromHash(root);
    if (root.dataset.wired) return; // listeners are delegated on the section element, attach once
    root.dataset.wired = "1";

    root.addEventListener("change", (e) => {
      const cb = e.target.closest('input[type="checkbox"][data-key]');
      if (!cb) return;
      const done = new Set(store.get(KEY_DONE, []));
      if (cb.checked) done.add(cb.dataset.key); else done.delete(cb.dataset.key);
      store.set(KEY_DONE, [...done]);
      updateCounts(root);
    });

    root.addEventListener("click", (e) => {
      const tab = e.target.closest(".step-tab");
      if (tab) { showStep(root, Number(tab.dataset.step), false); return; }
      const go = e.target.closest("[data-go]");
      if (go) {
        showStep(root, Number(go.dataset.go), true);
        root.querySelector(".stepper").scrollIntoView({ block: "start" });
        return;
      }
      if (e.target.closest("#new-reset")) {
        if (window.confirm(t("common.resetConfirm"))) {
          store.set(KEY_DONE, []);
          root.querySelectorAll('input[type="checkbox"][data-key]').forEach((c) => { c.checked = false; });
          updateCounts(root);
        }
      }
    });

    // Arrow keys move between tabs (WAI-ARIA tabs pattern).
    root.addEventListener("keydown", (e) => {
      const tabs = [...root.querySelectorAll(".step-tab")];
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      let n = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % tabs.length;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
      if (e.key === "Home") n = 0;
      if (e.key === "End") n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); showStep(root, n, true); }
    });

    // A search result inside a hidden step opens that step first.
    window.addEventListener("hashchange", () => openFromHash(root));
  };

  // A search result can point inside a hidden step: open that step first.
  // (route() scrolls on the next animation frame, so unhiding here is in time.)
  function openFromHash(root) {
    const m = location.hash.match(/^#new\/(.+)$/);
    if (!m) return;
    const target = document.getElementById(decodeURIComponent(m[1])) || document.getElementById("new-" + decodeURIComponent(m[1]));
    const panel = target && target.closest(".step-panel");
    if (!panel) return;
    const i = [...root.querySelectorAll(".step-panel")].indexOf(panel);
    if (i >= 0) showStep(root, i, false);
  }
})();
