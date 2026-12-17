/* Rules — demerits chart, GPA privileges, grooming, passes, phone, off-limits (data/rules.json) */
(function () {
  "use strict";
  const { renderers, api } = window.CG;

  renderers.rules = async function () {
    const { t, L, esc, icon, sectionHead, mixedBox, srcTag, loadJSON } = api;
    const [R, mixed, ess] = await Promise.all([loadJSON("data/rules.json"), loadJSON("data/mixed.json"), loadJSON("data/essentials.json")]);
    const D = R.demerits;
    const max = D.srb;

    const jumps = [["demerits", "rules.demerits"], ["gpa", "rules.gpa"], ["hair", "rules.hair"], ["passes", "rules.passes"], ["phone", "rules.phone"], ["offlimits", "rules.offlimits"]];
    const jumpNav = '<nav class="jump" aria-label="' + esc(t("rules.jump")) + '"><span class="jump-label">' + esc(t("rules.jump")) + ":</span>" +
      jumps.map(([id, k]) => '<a href="#rules/' + id + '">' + esc(t(k)) + "</a>").join("") + "</nav>";

    // Bar chart: demerits per offense against the SRB line (15).
    const bars = D.classes.map((c) => {
      const pct = (c.points / max) * 100;
      const per = t(c.points === 1 ? "rules.perOffense" : "rules.perOffensePl", { n: c.points });
      return '<div class="bar-row">' +
        '<span class="bar-name">' + esc(L(c.name)) + "</span>" +
        '<span class="bar-track"><span class="bar bar-' + c.id + '" style="width:' + pct + '%"><span class="bar-val">' + c.points + "</span></span></span>" +
        '<span class="bar-per">' + esc(per) + "</span>" +
      "</div>";
    }).join("");
    const ticks = [0, 5, 10, 15].map((n) => '<span class="tick' + (n === max ? " tick-srb" : "") + '" style="left:' + (n / max) * 100 + '%">' + (n === max ? esc(t("rules.srbLine", { n })) : n) + "</span>").join("");
    const chart = '<figure class="demerit-chart" role="group" aria-label="' + esc(t("rules.chartCaption")) + '">' +
      '<div class="bars">' + bars +
        '<div class="bar-row bar-axis" aria-hidden="true"><span></span><span class="axis-track">' + ticks + "</span><span></span></div>" +
      "</div>" +
      '<figcaption>' + esc(t("rules.chartCaption")) + " " + srcTag("Student Handbook") + "</figcaption></figure>";

    const toSrb = '<div class="to-srb"><p class="to-srb-title">' + esc(t("rules.toSrb")) + "</p><ul>" +
      D.classes.map((c) => "<li><strong>" + Math.ceil(max / c.points) + "×</strong> " + esc(L(c.name)) + "</li>").join("") + "</ul></div>";

    const classCards = D.classes.map((c) =>
      '<details class="offense-card offense-' + c.id + '" id="rules-class-' + c.id + '" data-search data-search-title="' + esc(L(c.name) + " — " + L(c.kind)) + '">' +
        '<summary><span class="off-points">' + c.points + '</span><span class="off-text"><span class="off-name">' + esc(L(c.name)) + '</span><span class="off-kind">' + esc(L(c.kind)) + "</span></span>" + icon("chevron-right", "ess-chev") + "</summary>" +
        '<div class="off-body">' +
          '<p class="off-sub">' + esc(t("rules.fromHandbook")) + "</p><ul>" + c.handbook.map((x) => "<li>" + esc(L(x)) + "</li>").join("") + "</ul>" +
          '<p class="off-sub">' + esc(t("rules.fromBeacon")) + "</p><ul>" + c.beacon.map((x) => "<li>" + esc(L(x)) + "</li>").join("") + "</ul>" +
          '<p class="off-note">' + esc(t("rules.examplesNote")) + "</p>" +
          (c.mixed ? mixedBox(mixed[c.mixed], c.mixed) : "") +
        "</div></details>").join("");

    const facts = "<ul class=\"facts\">" + D.facts.map((f) => "<li data-search>" + esc(L(f.text)) + srcTag(f.src) + "</li>").join("") + "</ul>";
    const corrective = '<div class="card corrective" data-search data-search-title="' + esc(t("rules.corrective")) + '"><h4>' + esc(t("rules.corrective")) + "</h4><ul>" +
      D.corrective.items.map((x) => "<li>" + esc(L(x)) + "</li>").join("") + "</ul>" + srcTag(D.corrective.src) + "</div>";

    const gpa = '<div class="gpa-grid">' + R.gpa.tiers.map((tier, i) =>
      '<div class="gpa-tier tier-' + i + '" data-search data-search-title="' + esc(t("rules.gpa") + " · " + tier.range) + '">' +
        '<p class="gpa-range"><span>' + esc(t("rules.gpaCol")) + "</span>" + esc(tier.range) + "</p>" +
        "<ul>" + tier.items.map((x) => "<li>" + icon("check") + "<span>" + esc(L(x)) + "</span></li>").join("") + "</ul></div>").join("") + "</div>" +
      '<p class="small-note">' + esc(L(R.gpa.note)) + " " + srcTag(R.gpa.src) + "</p>";

    const hair = '<p class="lead-sm">' + esc(L(R.hair.intro)) + srcTag(R.hair.introSrc) + '</p><div class="hair-grid">' +
      R.hair.groups.map((g) => '<div class="card hair-card" data-search data-search-title="' + esc(t("rules.hair") + " · " + L(g.title)) + '"><h4>' + esc(L(g.title)) + "</h4><ul>" +
        g.items.map((x) => "<li>" + esc(L(x)) + "</li>").join("") + "</ul>" + srcTag(g.src) + "</div>").join("") + "</div>";

    const P = R.passes;
    const passes = '<div class="pass-grid">' + P.items.map((p) =>
      '<div class="pass-card" data-search data-search-title="' + esc(L(p.name)) + '">' +
        '<div class="pass-head">' + icon(p.icon) + "<h4>" + esc(L(p.name)) + '</h4><span class="pass-len">' + esc(L(p.length)) + "</span></div>" +
        "<dl>" +
          "<div><dt>" + esc(t("rules.when")) + "</dt><dd>" + esc(L(p.when)) + "</dd></div>" +
          "<div><dt>" + esc(t("rules.who")) + "</dt><dd>" + esc(L(p.who)) + "</dd></div>" +
          "<div><dt>" + esc(t("rules.wear")) + "</dt><dd>" + esc(L(p.wear)) + "</dd></div>" +
        "</dl></div>").join("") + "</div>" +
      '<div class="card pass-rules"><h4>' + esc(t("rules.passRules")) + "</h4><ul>" +
        P.rules.map((x) => "<li data-search>" + esc(L(x)) + "</li>").join("") + "</ul>" + srcTag(P.src) + "</div>";

    const ph = ess.cards.find((c) => c.id === "phone");
    const phone = '<div class="card phone-card"><p class="phone-big">' + icon("device-mobile") + esc(L(ph.big)) + "</p><ul>" +
      ph.points.map((p) => "<li data-search>" + esc(L(p.text)) + srcTag(p.src) + "</li>").join("") + "</ul>" +
      '<div class="ladder"><p class="ladder-title">' + esc(L(ph.steps.title)) + '</p><ol class="ladder-steps">' +
        ph.steps.items.map((s, i) => '<li><span class="step-n">' + (i + 1) + "</span><span>" + esc(L(s).replace(/^[^:]{1,6}:\s*/, "")) + "</span></li>").join("") + "</ol>" + srcTag(ph.steps.src) + "</div></div>";

    const block = (id, key, body, lead) =>
      '<section class="rules-block" id="rules-' + id + '" aria-labelledby="rules-' + id + '-title">' +
        '<h3 id="rules-' + id + '-title">' + esc(t(key)) + "</h3>" + (lead ? '<p class="lead-sm">' + esc(lead) + "</p>" : "") + body + "</section>";

    return '<div class="section-inner">' +
      sectionHead("rules", t("rules.label"), t("rules.lead")) + jumpNav +
      block("demerits", "rules.demerits", '<div class="chart-wrap">' + chart + toSrb + "</div>" + '<div class="offense-grid">' + classCards + "</div>" + facts + corrective, t("rules.demeritsLead")) +
      block("gpa", "rules.gpa", gpa) +
      block("hair", "rules.hair", hair) +
      block("passes", "rules.passes", passes) +
      block("phone", "rules.phone", phone) +
      block("offlimits", "rules.offlimits", '<p class="card offlimits" data-search>' + icon("ban") + "<span>" + esc(L(R.offlimits.text)) + srcTag(R.offlimits.src) + "</span></p>") +
    "</div>";
  };

  function openFromHash() {
    const m = location.hash.match(/^#rules\/(.+)$/);
    if (!m) return;
    const el = document.getElementById(m[1]) || document.getElementById("rules-" + m[1]);
    const d = el && el.closest("details");
    if (d) d.open = true;
  }
  renderers.rules.after = function (root) {
    openFromHash();
    if (root.dataset.wired) return;
    root.dataset.wired = "1";
    window.addEventListener("hashchange", openFromHash);
  };
})();
