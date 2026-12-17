/* Essentials — basics as expandable cards + emergency contacts (data/essentials.json) */
(function () {
  "use strict";
  const { renderers, api } = window.CG;

  const telHref = (p) => "tel:+1" + p.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  const telHrefShort = (p) => (p.replace(/\D/g, "").length <= 3 ? "tel:" + p : telHref(p));

  function contactRow(c, srcFallback) {
    const { L, esc, icon, t, srcTag } = api;
    const name = typeof c.name === "string" ? c.name : L(c.name);
    return '<li class="contact" data-search data-search-title="' + esc(name) + '">' +
      '<span class="contact-name">' + esc(name) + "</span>" +
      '<span class="contact-actions">' +
        (c.phone ? '<a class="contact-btn" href="' + telHrefShort(c.phone) + '" aria-label="' + esc(t("essentials.call", { name })) + ": " + esc(c.phone) + '">' +
          icon("phone") + "<span>" + esc(c.phone) + "</span></a>" : "") +
        (c.email ? '<a class="contact-btn is-mail" href="mailto:' + esc(c.email) + '">' + icon("mail") + "<span>" + esc(c.email) + "</span></a>" : "") +
      "</span>" +
      (c.src && !srcFallback ? srcTag(c.src) : "") +
      "</li>";
  }

  renderers.essentials = async function () {
    const { t, L, esc, icon, sectionHead, mixedBox, srcTag, loadJSON } = api;
    const [data, mixed] = await Promise.all([loadJSON("data/essentials.json"), loadJSON("data/mixed.json")]);
    const C = data.contacts;

    const contacts =
      '<section class="contacts band-dark" id="essentials-contacts" aria-labelledby="essentials-contacts-title"><div class="section-inner">' +
        '<p class="label">' + esc(t("essentials.contactsLabel")) + "</p>" +
        '<h2 id="essentials-contacts-title">' + esc(t("essentials.contactsTitle")) + "</h2>" +
        '<h3 class="contacts-sub">' + esc(L(C.duty.title)) + "</h3>" +
        '<p class="duty-note">' + icon("phone") + "<span>" + esc(L(C.duty.note)) + srcTag(C.duty.src) + "</span></p>" +
        '<div class="contacts-cols">' +
          '<div><h3 class="contacts-sub">' + esc(L(C.offices.title)) + '</h3><ul class="contact-list">' +
            C.offices.items.map((c) => contactRow(c)).join("") + "</ul></div>" +
          '<div><h3 class="contacts-sub">' + esc(L(C.emergency.title)) + '</h3><ul class="contact-list is-emergency">' +
            C.emergency.items.map((c) => contactRow(c, true)).join("") + "</ul>" + srcTag(C.emergency.src) + "</div>" +
        "</div>" +
      "</div></section>";

    const cards = data.cards.map((c) => {
      const pts = c.points.map((p) => "<li>" + esc(L(p.text)) + srcTag(p.src) + "</li>").join("");
      const steps = c.steps ? '<div class="ladder"><p class="ladder-title">' + esc(L(c.steps.title)) + "</p><ol>" +
        c.steps.items.map((s) => "<li>" + esc(L(s)) + "</li>").join("") + "</ol>" + srcTag(c.steps.src) + "</div>" : "";
      const mx = (c.mixed || []).map((k) => mixedBox(mixed[k], k)).join("");
      const tables = (c.tables || []).map((tb) =>
        '<table class="grade-table"><caption>' + esc(L(tb.title)) + "</caption><thead><tr>" +
        tb.head.map((h) => '<th scope="col">' + esc(L(h)) + "</th>").join("") + "</tr></thead><tbody>" +
        tb.rows.map((r) => "<tr>" + r.map((v, i) => (i === 0 ? '<th scope="row">' : "<td>") + esc(v) + (i === 0 ? "</th>" : "</td>")).join("") + "</tr>").join("") +
        "</tbody></table>").join("");
      const tableWrap = tables ? '<div class="grade-tables">' + tables + "</div>" + srcTag(c.tablesSrc) : "";
      const link = c.link ? '<a class="check-link" href="' + c.link.href + '">' + esc(L(c.link)) + icon("chevron-right") + "</a>" : "";
      return '<details class="ess-card" id="essentials-' + c.id + '" data-search data-search-title="' + esc(L(c.title) + " — " + L(c.big)) + '">' +
        "<summary>" + icon(c.icon, "ess-icon") +
          '<span class="ess-text"><span class="ess-title">' + esc(L(c.title)) + '</span><span class="ess-big">' + esc(L(c.big)) + "</span></span>" +
          icon("chevron-right", "ess-chev") +
        "</summary>" +
        '<div class="ess-body"><ul class="ess-points">' + pts + "</ul>" + tableWrap + steps + mx + link + "</div>" +
      "</details>";
    }).join("");

    return '<div class="section-inner">' +
      sectionHead("essentials", t("essentials.label"), t("essentials.lead")) +
      '<div class="ess-grid">' + cards + "</div>" +
      "</div>" + contacts;
  };

  // Opening a card via search or a deep link: expand it.
  function openFromHash() {
    const m = location.hash.match(/^#essentials\/(.+)$/);
    if (!m) return;
    const el = document.getElementById(m[1]) || document.getElementById("essentials-" + m[1]);
    const d = el && (el.matches("details") ? el : el.closest("details"));
    if (d) d.open = true;
  }
  renderers.essentials.after = function (root) {
    openFromHash();
    if (root.dataset.wired) return;
    root.dataset.wired = "1";
    window.addEventListener("hashchange", openFromHash);
  };
})();
