/* Ranks & structure — SVG insignia (from the Beacon Notes rank chart), leadership phases,
   battalion org chart with duties (Beacon Notes p.5–6), unit and individual awards. */
(function () {
  "use strict";
  const { renderers, api } = window.CG;

  /* ---------- Insignia drawing ---------- */
  function insignia(a) {
    let s = '<svg class="ins-svg" viewBox="0 0 60 100" aria-hidden="true" focusable="false">';
    if (a.type === "officer") {
      s += '<path d="M8 97 V26 L30 4 L52 26 V97 Z" fill="#111" stroke="#555" stroke-width="1"/>' +
        '<circle cx="30" cy="22" r="5" fill="#fff"/>';
      const step = 16, start = 50 + (3 - a.n) * step / 2 + (a.n === 1 ? step / 2 : 0);
      for (let i = 0; i < a.n; i++) {
        const y = (a.n === 1 ? 72 : start + i * step);
        s += a.shape === "diamond"
          ? '<path d="M30 ' + (y - 7) + " L37 " + y + " L30 " + (y + 7) + " L23 " + y + ' Z" fill="#fff"/>'
          : '<circle cx="30" cy="' + y + '" r="' + (a.n === 1 ? 8 : 7) + '" fill="#fff"/>';
      }
    } else if (a.type === "enlisted") {
      s += '<rect x="5" y="3" width="50" height="94" fill="#111" stroke="#777" stroke-width="1"/>';
      const top = a.chev === 1 && !a.bars ? 38 : 16;
      for (let i = 0; i < a.chev; i++) {
        const y = top + i * 9;
        s += '<polyline points="7,' + (y + 17) + " 30," + y + " 53," + (y + 17) + '" fill="none" stroke="#fff" stroke-width="4.5" stroke-linejoin="miter"/>';
      }
      if (a.center === "star") s += '<path d="M30 42 l2.6 6.2 6.6 .5 -5 4.3 1.6 6.5 -5.8 -3.6 -5.8 3.6 1.6 -6.5 -5 -4.3 6.6 -.5z" fill="#bbb"/>';
      if (a.center === "diamond") s += '<path d="M30 42 L34.5 50 L30 58 L25.5 50 Z" fill="#fff"/>';
      if (a.center === "emblem") s += '<circle cx="30" cy="50" r="6.5" fill="none" stroke="#999" stroke-width="2"/><path d="M22 44 q3 6 0 12 M38 44 q-3 6 0 12" fill="none" stroke="#999" stroke-width="2"/>';
      const barTop = a.chev === 1 ? 46 : 64;
      for (let i = 0; i < a.bars; i++) s += '<rect x="7" y="' + (barTop + i * 10) + '" width="46" height="7" fill="#fff"/>';
    } else {
      s += '<rect x="5" y="3" width="50" height="94" fill="' + a.color + '" stroke="#777" stroke-width="1"/>';
    }
    return s + "</svg>";
  }

  window.CG.insignia = insignia;

  renderers.ranks = async function () {
    const { t, L, esc, icon, sectionHead, srcTag, loadJSON } = api;
    const R = await loadJSON("data/ranks.json");
    const phaseName = Object.fromEntries(R.phases.map((p) => [p.id, p.name]));

    const tile = (r) =>
      '<li><button type="button" class="ins-btn" data-rank="' + r.id + '" aria-pressed="false" data-search data-search-title="' + esc(r.name) + '">' +
        '<span class="ins-tile">' + insignia(r.art) + "</span>" +
        '<span class="ins-name">' + esc(r.name.replace(/^Cadet /, "")) + "</span>" +
        (r.days ? '<span class="ins-days">' + esc(t("ranks.days", { d: r.days })) + "</span>" : "") +
      "</button></li>";
    const group = (key, list, cls) =>
      '<div class="ins-group"><h4>' + esc(t(key)) + '</h4><ul class="ins-grid ' + cls + '">' + list.map(tile).join("") + "</ul></div>";

    const insigniaBlock =
      '<section class="ranks-block" id="ranks-insignia"><h3>' + esc(t("ranks.insignia")) + "</h3>" +
      '<p class="hint">' + esc(t("ranks.insigniaHint")) + "</p>" +
      '<div class="ins-layout"><div>' +
        group("ranks.first90", R.boards, "ins-boards") +
        group("ranks.enlisted", R.enlisted, "ins-enl") +
        group("ranks.officers", R.officers, "ins-off") +
      '</div><aside class="rank-detail card" id="rank-detail" aria-live="polite"><p class="muted">' + esc(t("ranks.insigniaHint")) + "</p></aside></div>" +
      srcTag("Beacon Notes") + "</section>";

    const phasesBlock =
      '<section class="ranks-block" id="ranks-phases"><h3>' + esc(t("ranks.phases")) + "</h3>" +
      '<ol class="phase-ladder">' + R.phases.map((p, i) =>
        '<li class="phase-' + p.id + '" data-search><span class="phase-n">' + (i + 1) + '</span><span class="phase-name">' + esc(p.name) + '</span><span class="phase-range">' + esc(p.range) + "</span></li>").join("") +
      "</ol>" + srcTag("Beacon Notes") +
      '<p class="promo" data-search>' + icon("stairs-up") + "<span>" + esc(t("ranks.promo")) + srcTag("Arrival Guide") + "</span></p></section>";

    const role = (k, label) => {
      const r = R.roles[k];
      const lab = label || r.abbr;
      return '<button type="button" class="org-box" data-role="' + k + '" aria-pressed="false" aria-label="' + esc(lab + " — " + r.name) + '">' + esc(lab) + "</button>";
    };
    const platoon = (n) =>
      '<div class="org-platoon"><div class="org-sub">' + esc(t("ranks.platoon", { n })) + "</div>" +
      role("pl", n + "PL") + '<span class="org-line"></span>' + role("psg") + '<span class="org-line"></span>' +
      '<div class="org-row">' + role("sl", "1SL") + role("sl", "2SL") + role("sl", "3SL") + "</div></div>";
    const company = (c) =>
      '<div class="org-company" data-company="' + c + '">' +
        '<div class="org-row">' + role("cocdr", c + " CO CDR") + "</div>" +
        '<div class="org-row">' + role("opsnco") + role("1sg", c + " 1SG") + role("acdnco") + "</div>" +
        '<div class="org-platoons">' + platoon(1) + platoon(2) + "</div></div>";

    const orgBlock =
      '<section class="ranks-block" id="ranks-org"><h3>' + esc(t("ranks.org")) + "</h3>" +
      '<p class="lead-sm">' + esc(t("ranks.orgLead")) + srcTag("Arrival Guide · Beacon Notes") + "</p>" +
      '<div class="org-layout"><div class="org-chart">' +
        '<div class="org-tier org-hq"><div class="org-sub">' + esc(t("ranks.hq")) + "</div>" +
          '<div class="org-row">' + role("1capt") + "</div>" + '<div class="org-row">' + role("xo") + role("csm") + "</div></div>" +
        '<div class="org-tier org-staff"><div class="org-sub">' + esc(t("ranks.staff")) + "</div>" +
          '<div class="org-row">' + ["s1", "s2", "s3", "s4", "s5"].map((k) => role(k)).join("") + "</div>" +
          '<div class="org-row">' + role("opssgm") + role("colorsgt") + "</div></div>" +
        '<div class="org-tier org-cos"><div class="org-sub">' + esc(t("ranks.companies")) + "</div>" +
          '<p class="org-same">' + esc(t("ranks.same")) + "</p>" +
          '<div class="co-tabs" role="group" aria-label="' + esc(t("ranks.companies")) + '">' +
            ["A", "B", "KING"].map((c, i) => '<button type="button" class="co-tab" data-co="' + c + '" aria-pressed="' + (i === 0) + '">' + esc(t("ranks.company", { c })) + "</button>").join("") +
          "</div>" + '<div class="org-co-wrap">' + company("A") + "</div></div>" +
      '</div><aside class="duty-panel card" id="duty-panel" aria-live="polite"><p class="muted">' + esc(t("ranks.dutyPick")) + "</p></aside></div>" +
      "</section>";

    const cupIcon = { drill: "flag-3", inspect: "shirt", fitness: "run", parade: "walk", academic: "school", overall: "trophy" };
    const awardsBlock =
      '<section class="ranks-block" id="ranks-awards"><h3>' + esc(t("ranks.awards")) + "</h3>" +
      "<h4>" + esc(t("ranks.cups")) + '</h4><div class="cup-grid">' +
      R.cups.map((c) => '<article class="cup-card card" data-search data-search-title="' + esc(c.name) + '">' + icon(cupIcon[c.id] || "trophy", "cup-ic") +
        "<h5>" + esc(c.name) + "</h5><p>" + esc(L(c.text)) + "</p></article>").join("") + "</div>" + srcTag("Beacon Notes") +
      "<h4>" + esc(t("ranks.indiv")) + '</h4><div class="indiv-grid">' +
        '<div class="card"><h5>' + icon("award") + esc(t("ranks.sjnaAwards")) + "</h5><ul>" + R.individual.sjna.map((x) => "<li data-search>" + esc(x) + "</li>").join("") + "</ul></div>" +
        '<div class="card"><h5>' + icon("award") + esc(t("ranks.jrotcAwards")) + "</h5><ul>" + R.individual.jrotc.map((x) => "<li data-search>" + esc(x) + "</li>").join("") + "</ul></div>" +
      '</div><p class="muted small">' + esc(t("ranks.indivNote")) + "</p>" + srcTag("Beacon Notes") + "</section>";

    const jumps = [["insignia", "ranks.insignia"], ["phases", "ranks.phases"], ["org", "ranks.org"], ["awards", "ranks.awards"]];
    const jumpNav = '<nav class="jump" aria-label="' + esc(t("ranks.jump")) + '"><span class="jump-label">' + esc(t("ranks.jump")) + ":</span>" +
      jumps.map(([id, k]) => '<a href="#ranks/' + id + '">' + esc(t(k)) + "</a>").join("") + "</nav>";

    renderers.ranks._data = { R, phaseName, company };
    return '<div class="section-inner">' + sectionHead("ranks", t("ranks.label"), t("ranks.lead")) + jumpNav +
      insigniaBlock + phasesBlock + "</div>" +
      '<div class="band-alt"><div class="section-inner">' + orgBlock + awardsBlock + "</div></div>";
  };

  renderers.ranks.after = function (root) {
    const { t, L, esc } = api;
    const { R, phaseName, company } = renderers.ranks._data;
    const all = [...R.boards, ...R.enlisted, ...R.officers];

    function showRank(id) {
      const r = all.find((x) => x.id === id); if (!r) return;
      root.querySelectorAll(".ins-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rank === id)));
      const ph = R.phases.find((p) => p.id === r.phase);
      root.querySelector("#rank-detail").innerHTML =
        '<div class="rd-head"><span class="ins-tile">' + insignia(r.art) + "</span><div><h4>" + esc(r.name) + "</h4>" +
        (r.days ? '<p class="rd-days">' + esc(t("ranks.days", { d: r.days })) + "</p>" : "") + "</div></div>" +
        '<p class="rd-label">' + esc(t("ranks.phase")) + "</p><p><strong>" + esc(phaseName[r.phase]) + "</strong> · " + esc(ph.range) + "</p>" +
        '<p class="rd-label">' + esc(t("ranks.looks")) + "</p><p>" + esc(L(r.look)) + "</p>";
      if (window.matchMedia("(max-width: 860px)").matches) root.querySelector("#rank-detail").scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    function showRole(btn) {
      const r = R.roles[btn.dataset.role];
      root.querySelectorAll(".org-box").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      const panel = root.querySelector("#duty-panel");
      panel.innerHTML = '<p class="rd-label">' + esc(btn.textContent) + "</p><h4>" + esc(r.name) + "</h4><p>" + esc(L(r.duty)) + "</p>";
      if (window.matchMedia("(max-width: 860px)").matches) panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    if (root.dataset.wired) return;
    root.dataset.wired = "1";
    root.addEventListener("click", (e) => {
      const ib = e.target.closest(".ins-btn"); if (ib) return showRank(ib.dataset.rank);
      const ob = e.target.closest(".org-box"); if (ob) return showRole(ob);
      const ct = e.target.closest(".co-tab");
      if (ct) {
        root.querySelectorAll(".co-tab").forEach((b) => b.setAttribute("aria-pressed", String(b === ct)));
        root.querySelector(".org-co-wrap").innerHTML = company(ct.dataset.co);
        root.querySelector("#duty-panel").innerHTML = '<p class="muted">' + esc(t("ranks.dutyPick")) + "</p>";
      }
    });
  };
})();
