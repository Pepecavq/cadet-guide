/* Travel — request rules, cost cards, airport pick-up maps, unaccompanied minors, rideshare, exams (data/travel.json). */
(function () {
  "use strict";
  const { renderers, api } = window.CG;

  renderers.travel = async function () {
    const { t, L, esc, icon, sectionHead, srcTag, mixedBox, loadJSON } = api;
    const [T, mixed] = await Promise.all([loadJSON("data/travel.json"), loadJSON("data/mixed.json")]);
    const TD = "Transportation Details (4 DEC 26)";

    const jumps = [["rules", "travel.rules"], ["costs", "travel.costs"], ["airports", "travel.airports"], ["um", "travel.um"], ["ride", "travel.ride"]];
    const jumpNav = '<nav class="jump" aria-label="' + esc(t("travel.jump")) + '"><span class="jump-label">' + esc(t("travel.jump")) + ":</span>" +
      jumps.map(([id, k]) => '<a href="#travel/' + id + '">' + esc(t(k)) + "</a>").join("") + "</nav>";

    const rules = '<section class="tv-block" id="travel-rules"><h3>' + esc(t("travel.rules")) + '</h3><ol class="tv-rules">' +
      T.rules.map((r, i) => '<li data-search' + (r.mixed ? ' class="tv-wide"' : '') + '><span class="tv-n">' + (i + 1) + "</span><div><p>" + esc(L(r.text)) + srcTag(r.src) + "</p>" +
        (r.mixed ? mixedBox(mixed[r.mixed], r.mixed + "-travel") : "") + "</div></li>").join("") + "</ol>" +
      '<div class="tv-exams card" id="travel-exams" data-search><h4>' + icon("school") + esc(t("travel.exams")) + "</h4><p>" + esc(L(T.exams.text)) + srcTag(T.exams.src) + "</p></div></section>";

    const table = (c, ic) => '<article class="cost-card card" data-search data-search-title="' + esc(L(c.title)) + '"><h4>' + icon(ic) + esc(L(c.title)) + "</h4>" +
      '<p class="cost-note">' + esc(L(c.note)) + "</p>" +
      '<table class="cost-table"><tbody>' + c.rows.map(([a, b]) => '<tr><th scope="row">' + esc(L(a)) + "</th><td>" + esc(L(b)) + "</td></tr>").join("") + "</tbody></table>" +
      (c.foot ? '<p class="cost-foot">' + esc(L(c.foot)) + "</p>" : "") + srcTag(TD) + "</article>";
    const coach = '<article class="cost-card card" data-search data-search-title="Coach USA"><h4>' + icon("cash") + esc(L(T.coach.title)) + "</h4><ul>" +
      T.coach.items.map((x) => "<li>" + esc(L(x)) + "</li>").join("") + "</ul>" + srcTag(TD) + "</article>";
    const costs = '<section class="tv-block" id="travel-costs"><h3>' + esc(t("travel.costs")) + '</h3><p class="lead-sm">' + esc(t("travel.costsLead")) + "</p>" +
      '<div class="cost-grid">' + table(T.sjn, "building") + table(T.chicago, "plane") + coach + "</div></section>";

    const airports = '<section class="tv-block" id="travel-airports"><h3>' + esc(t("travel.airports")) + '</h3><p class="lead-sm">' + esc(t("travel.airportsLead")) + "</p>" +
      '<div class="air-grid">' + T.airports.map((a) =>
        '<figure class="air-card card" id="travel-' + a.id + '" data-search data-search-title="' + esc(L(a.title)) + '"><h4>' + icon("map-pin-check") + esc(L(a.title)) + "</h4>" +
          '<figcaption><p class="air-note">' + esc(L(a.note)) + "</p>" + '<p class="air-where">' + esc(L(a.alt)) + "</p>" + srcTag(a.src) + "</figcaption></figure>").join("") +
      "</div></section>";

    const list = (id, key, items, ic) => '<section class="tv-block" id="travel-' + id + '"><div class="card tv-list"><h3>' + icon(ic) + esc(t(key)) + "</h3><ul>" +
      items.map((x) => "<li data-search>" + esc(L(x)) + "</li>").join("") + "</ul>" + srcTag(TD) + "</div></section>";

    const phone = T.contact.phone.replace(/\D/g, "");
    const contact = '<div class="tv-contact card" data-search><h4>' + icon("phone") + esc(t("travel.contact")) + "</h4>" +
      '<div class="tv-contact-btns"><a class="btn" href="tel:+1' + phone + '" aria-label="' + esc(t("travel.callT")) + '">' + icon("phone") + esc(T.contact.phone) + "</a>" +
      '<a class="btn" href="mailto:' + T.contact.email + '" aria-label="' + esc(t("travel.emailT")) + '">' + icon("mail") + esc(T.contact.email) + "</a></div>" + srcTag(TD) + "</div>";

    return '<div class="section-inner">' + sectionHead("travel", t("travel.label"), t("travel.lead")) + jumpNav + rules + costs + "</div>" +
      '<div class="band-alt"><div class="section-inner">' + airports +
        '<div class="tv-two">' + list("um", "travel.um", T.um, "user-star") + list("ride", "travel.ride", T.ride, "alert-triangle") + "</div>" +
        contact + "</div></div>";
  };
})();
