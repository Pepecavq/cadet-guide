/* Home section — varsity × bento grid */
(function () {
  "use strict";
  const { renderers, api } = window.CG;

  renderers.home = function () {
    const { t, esc, icon, sections } = api;

    const quick = [
      { href: "#new", title: "home.quick.new", sub: "home.quick.new.sub", v: "gold" },
      { href: "#planner", title: "home.quick.planner", sub: "home.quick.planner.sub", v: "maroon" },
      { href: "#beacon", title: "home.quick.beacon", sub: "home.quick.beacon.sub", v: "navy" },
      { href: "#packing", title: "home.quick.packing", sub: "home.quick.packing.sub", v: "cream" },
      { href: "#essentials/contacts", title: "home.quick.contacts", sub: "home.quick.contacts.sub", v: "alert" }
    ];
    const stats = [
      { n: "143", k: "home.stat.corps" },
      { n: "7", k: "home.stat.periods" },
      { n: "25", k: "home.stat.credits" }
    ];

    const tiles = sections.filter((s) => s.id !== "home").map((s, i) =>
      '<li><a href="#' + s.id + '"><span class="hb-num" aria-hidden="true">' + String(i + 1).padStart(2, "0") + "</span>" +
      "<span>" + esc(t("nav." + s.id)) + "</span></a></li>").join("");

    return '<div class="section-inner hb-wrap">' +
      '<div class="hb-grid">' +
        '<div class="hb-hero">' +
          '<span class="hb-hero-art" aria-hidden="true">143</span>' +
          '<div class="hb-hero-text">' +
            '<p class="label">' + esc(t("home.label")) + "</p>" +
            '<h1 id="home-title" tabindex="-1">' + esc(t("home.title")) + "</h1>" +
            '<p class="motto">' + esc(t("home.motto")) + "</p>" +
          "</div>" +
          '<span class="hb-patch" aria-hidden="true"><span>SJN</span><small>26–27</small></span>' +
        "</div>" +
        '<div class="hb-intro"><p>' + esc(t("home.intro")) + '</p><p class="hb-disc">' + esc(t("disclaimer")) + "</p></div>" +
        quick.map((q) =>
          '<a class="hb-tile hb-' + q.v + '" href="' + q.href + '"><strong>' + esc(t(q.title)) + "</strong><span>" + esc(t(q.sub)) + "</span>" +
          icon("arrow-up-right", "hb-arrow") + "</a>").join("") +
        stats.map((s) => '<div class="hb-stat"><span class="hb-stat-n">' + s.n + "</span><span>" + esc(t(s.k)) + "</span></div>").join("") +
      "</div>" +
      '<h2 class="hb-h2">' + esc(t("home.sectionsTitle")) + "</h2>" +
      '<ul class="hb-sections">' + tiles + "</ul>" +
    "</div>";
  };
})();
