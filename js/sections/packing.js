/* Packing — checklist by group (progress + reset, saved in localStorage), Campus Store issue list,
   laptop requirements, prohibited items with icons (data/packing.json, data/uniforms.json). */
(function () {
  "use strict";
  const { renderers, api } = window.CG;
  const KEY = "packing.done";
  let data = null;

  renderers.packing = async function () {
    const { t, L, esc, icon, sectionHead, srcTag, mixedBox, loadJSON, store } = api;
    const [P, U, mixed] = await Promise.all([loadJSON("data/packing.json"), loadJSON("data/uniforms.json"), loadJSON("data/mixed.json")]);
    data = P;
    const done = new Set(store.get(KEY, []));
    const total = P.groups.reduce((n, g) => n + g.items.length, 0);

    const groups = P.groups.map((g) =>
      '<section class="pack-group card" id="packing-' + g.id + '"><div class="pack-head"><h4>' + icon(g.icon) + esc(L(g.title)) + '</h4><span class="pack-count" data-count="' + g.id + '"></span></div>' +
      '<ul class="checklist">' + g.items.map((it) => {
        const key = g.id + ":" + it.id, id = "pk-" + g.id + "-" + it.id;
        return '<li class="check-item" id="' + id + '-row" data-search data-search-title="' + esc(L(it.text).slice(0, 90)) + '">' +
          '<input type="checkbox" id="' + id + '" data-key="' + esc(key) + '"' + (done.has(key) ? " checked" : "") + ">" +
          '<label for="' + id + '"><span class="box" aria-hidden="true">' + icon("check") + '</span><span class="check-text">' + esc(L(it.text)) + "</span></label>" +
          (it.link ? '<a class="check-link" href="#packing/' + it.link + '">' + esc(t("packing.seeLaptop")) + icon("chevron-right") + "</a>" : "") +
          "</li>";
      }).join("") + "</ul></section>").join("");

    const storeList = '<details class="store-all card" id="packing-store"><summary><span>' + icon("package") + esc(t("packing.store")) + "</span>" + icon("chevron-right", "ess-chev") + "</summary>" +
      '<p class="lead-sm">' + esc(t("packing.storeLead")) + srcTag(U.storeSrc) + "</p>" +
      '<div class="store-cols">' + U.store.map((g) => "<div><h5>" + esc(L(g.group)) + "</h5><ul>" + g.items.map((x) => "<li>" + esc(L(x)) + "</li>").join("") + "</ul></div>").join("") + "</div>" +
      '<a class="check-link" href="#uniforms/store">' + esc(t("packing.toUniforms")) + icon("chevron-right") + "</a></details>";

    const spec = (rows) => '<table class="cost-table spec-table"><tbody>' + rows.map(([k, v]) => '<tr><th scope="row">' + esc(k === "Storage" ? t("packing.storage") : k) + "</th><td>" + esc(L(v)) + "</td></tr>").join("") + "</tbody></table>";
    const laptop = '<section class="card laptop-card" id="packing-laptop" data-search data-search-title="' + esc(t("packing.laptop")) + '"><h3>' + icon("device-laptop") + esc(t("packing.laptop")) + "</h3>" +
      '<div class="spec-cols"><div><h5>' + esc(t("packing.general")) + "</h5>" + spec(P.laptop.general) + "</div><div><h5>" + esc(t("packing.advanced")) + "</h5>" + spec(P.laptop.advanced) + "</div></div>" +
      "<ul>" + P.laptop.also.map((x) => "<li>" + esc(L(x)) + "</li>").join("") + "</ul>" + srcTag("Student Handbook") + "</section>";

    const banned = P.prohibited.map((c) =>
      '<div class="ban-group"><h4>' + esc(L(c.title)) + '</h4><ul class="ban-grid">' + c.items.map((x) =>
        '<li class="ban-item' + (x.mixed ? " has-mixed" : "") + '" data-search data-search-title="' + esc(L(x.text).slice(0, 90)) + '">' +
          '<span class="ban-ic" aria-hidden="true">' + icon(x.icon) + '<span class="ban-slash"></span></span>' +
          '<span class="ban-text">' + esc(L(x.text)) + srcTag(x.src) + "</span>" +
          (x.mixed ? mixedBox(mixed[x.mixed], x.mixed + "-pack") : "") + "</li>").join("") + "</ul></div>").join("");

    return '<div class="section-inner">' + sectionHead("packing", t("packing.label"), t("packing.lead")) +
      '<div class="progress-wrap">' +
        '<div class="progress-top"><span class="progress-label">' + esc(t("packing.packed")) + '</span><span id="pk-progress-text"></span></div>' +
        '<div class="progress" role="progressbar" aria-labelledby="pk-progress-text" aria-valuemin="0" aria-valuemax="' + total + '" id="pk-progress"><span></span></div>' +
        '<button type="button" class="btn btn-small" id="pk-reset">' + icon("refresh") + esc(t("common.reset")) + "</button>" +
      "</div>" +
      '<p class="hint">' + esc(t("packing.saved")) + "</p>" +
      '<div class="pack-grid">' + groups + "</div>" +
      '<div class="pack-notes card"><ul>' + P.notes.map((n) => "<li data-search>" + esc(L(n)) + "</li>").join("") + "</ul>" + srcTag(P.listSrc + " · Arrival Guide") + "</div>" +
      storeList + laptop +
    "</div>" +
    '<div class="band-alt"><div class="section-inner">' +
      '<h3 id="packing-prohibited">' + icon("ban") + esc(t("packing.prohibited")) + "</h3>" +
      '<p class="lead-sm">' + esc(t("packing.prohibitedLead")) + "</p>" + banned +
      '<div class="card pack-notes"><ul>' + P.extra.map((n) => "<li data-search>" + esc(L(n)) + "</li>").join("") + "</ul>" + srcTag("Student Handbook · Arrival Guide") + "</div>" +
    "</div></div>";
  };

  function update(root) {
    const { t, store } = api;
    const done = new Set(store.get(KEY, []));
    let all = 0, total = 0;
    data.groups.forEach((g) => {
      const n = g.items.filter((it) => done.has(g.id + ":" + it.id)).length;
      all += n; total += g.items.length;
      const el = root.querySelector('[data-count="' + g.id + '"]');
      if (el) { el.textContent = t("common.progress", { done: n, total: g.items.length }); el.classList.toggle("is-done", n === g.items.length); }
    });
    const bar = root.querySelector("#pk-progress");
    bar.setAttribute("aria-valuenow", all);
    bar.querySelector("span").style.width = (total ? (all / total) * 100 : 0) + "%";
    root.querySelector("#pk-progress-text").textContent = t("common.progress", { done: all, total });
  }

  renderers.packing.after = function (root) {
    const { t, store } = api;
    update(root);
    const m = location.hash.match(/^#packing\/(.+)$/);
    if (m && /store/.test(m[1])) { const d = root.querySelector("#packing-store"); if (d) d.open = true; }
    if (root.dataset.wired) return;
    root.dataset.wired = "1";
    root.addEventListener("change", (e) => {
      const cb = e.target.closest('input[type="checkbox"][data-key]');
      if (!cb) return;
      const done = new Set(store.get(KEY, []));
      cb.checked ? done.add(cb.dataset.key) : done.delete(cb.dataset.key);
      store.set(KEY, [...done]);
      update(root);
    });
    root.addEventListener("click", (e) => {
      if (!e.target.closest("#pk-reset")) return;
      if (window.confirm(t("common.resetConfirm"))) {
        store.set(KEY, []);
        root.querySelectorAll('input[type="checkbox"][data-key]').forEach((c) => { c.checked = false; });
        update(root);
      }
    });
    window.addEventListener("hashchange", () => {
      if (/^#packing\/.*store/.test(location.hash)) { const d = root.querySelector("#packing-store"); if (d) d.open = true; }
    });
  };
})();
