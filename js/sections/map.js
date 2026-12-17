/* Campus map — illustrated SVG traced from the Arrival Guide campus map (same layout and labels,
   no invented streets), with numbered pins linked to building cards (data/map.json). */
(function () {
  "use strict";
  const { renderers, api } = window.CG;

  const R = (x, y, w, h, cls, extra) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" class="' + cls + '"' + (extra || "") + "/>";
  const T = (x, y, txt, cls, extra) => '<text x="' + x + '" y="' + y + '" class="' + (cls || "m-lbl") + '"' + (extra || "") + ">" + txt + "</text>";

  function baseMap() {
    let s = "";
    // fields west of Spanjer Street
    s += R(42, 222, 120, 58, "m-field") + T(102, 248, "PRICE DAVIS FIELD AT", "m-lbl m-c") + T(102, 258, "RICK LEONE STADIUM", "m-lbl m-c");
    s += '<path d="M42 290 A100 100 0 0 1 142 390 L42 390 Z" class="m-field"/>' + T(92, 372, "JIM DUGGAN FIELD", "m-lbl m-c");
    s += R(150, 300, 15, 45, "m-bld") + T(160, 322, "STURM-CARL BLDG", "m-lbl m-xs m-c", ' transform="rotate(90 160 322)"');
    s += '<path d="M40 405 A85 85 0 0 1 125 490 L40 490 Z" class="m-field"/>' + T(80, 470, "JV BASEBALL FIELD", "m-lbl m-c");
    s += '<rect x="135" y="392" width="137" height="68" rx="34" class="m-track"/>' + T(203, 430, "ADREANI TRACK", "m-lbl m-c");
    s += R(258, 470, 32, 17, "m-bld") + T(274, 481, "RAPPELLING TOWER", "m-lbl m-xs m-c");
    // blocks
    [[320, 240, 415, 98], [320, 357, 125, 213], [463, 357, 126, 98], [610, 357, 126, 98], [463, 474, 126, 98], [610, 474, 126, 98], [320, 590, 415, 130]]
      .forEach(([x, y, w, h]) => { s += R(x, y, w, h, "m-block"); });
    // streets
    s += R(303, 200, 14, 520, "m-road") + T(310, 400, "SPANJER STREET", "m-st m-c", ' transform="rotate(-90 310 400)"');
    s += R(317, 224, 421, 14, "m-road") + T(527, 234, "WISCONSIN AVENUE", "m-st m-c");
    s += R(738, 200, 14, 520, "m-road") + T(745, 460, "GENESEE STREET (HWY C)", "m-st m-c", ' transform="rotate(90 745 460)"');
    s += R(317, 341, 421, 14, "m-road") + T(420, 351, "ST. JOHN'S ROAD", "m-st m-c") + T(668, 351, "ST. JOHN'S ROAD", "m-st m-c");
    s += R(447, 355, 14, 105, "m-road") + T(454, 405, "SMYTHE LANE", "m-st m-xs m-c", ' transform="rotate(-90 454 405)"');
    s += R(591, 355, 16, 220, "m-road") + T(599, 430, "FARRAND LANE · VISITOR PARKING", "m-st m-xs m-c", ' transform="rotate(-90 599 430)"');
    s += R(461, 458, 130, 12, "m-path") + T(500, 467, "GUARD PATH", "m-st m-xs m-c");
    s += R(607, 458, 131, 12, "m-road") + T(672, 467, "CHURCH STREET", "m-st m-xs m-c");
    s += R(317, 574, 421, 14, "m-road") + T(527, 584, "EXETER STREET", "m-st m-c");
    // buildings & places (labels as on the school map)
    s += R(472, 362, 55, 23, "m-bld") + T(499, 371, "NOBLE VICTORY", "m-lbl m-xs m-c") + T(499, 379, "MEMORIAL CHAPEL", "m-lbl m-xs m-c");
    s += R(478, 388, 42, 16, "m-bld") + T(499, 398, "THE COLUMBARIUM", "m-lbl m-xxs m-c");
    s += '<path d="M545 388 H587 V450 H565 V406 H545 Z" class="m-bld"/>' + T(576, 435, "SMYTHE HALL", "m-lbl m-xs m-c", ' transform="rotate(90 576 435)"');
    s += R(663, 358, 20, 16, "m-bld") + T(673, 368, "CADET POST", "m-lbl m-xxs m-c");
    s += T(724, 366, "MAIN GATE", "m-lbl m-xxs m-c");
    s += R(620, 405, 75, 35, "m-bld") + T(657, 418, "FARRAND HALL", "m-lbl m-xs m-c") + T(657, 427, "GYMNASIUM", "m-lbl m-xs m-c");
    s += R(695, 382, 22, 58, "m-pool") + T(706, 411, "GERBER POOL", "m-lbl m-xs m-c", ' transform="rotate(90 706 411)"');
    s += '<rect x="325" y="430" width="80" height="75" class="m-parade"/>' + T(365, 462, "FIELD OF FLAGS &", "m-lbl m-xs m-c") + T(365, 471, "PARADE FIELD", "m-lbl m-xs m-c");
    s += R(421, 458, 20, 20, "m-bld") + T(431, 470, "FLAG POLE", "m-lbl m-xxs m-c");
    s += '<rect x="323" y="537" width="28" height="22" class="m-court"/>' + T(337, 550, "VOLLEYBALL", "m-lbl m-xxs m-c");
    s += R(356, 535, 86, 25, "m-bld") + T(399, 546, "SCOTT JOHNSTON/", "m-lbl m-xs m-c") + T(399, 555, "HAZELWOOD HALL", "m-lbl m-xs m-c");
    s += R(468, 488, 24, 40, "m-bld") + T(480, 508, "MEMORIAL HALL", "m-lbl m-xxs m-c", ' transform="rotate(90 480 508)"');
    s += R(565, 478, 21, 62, "m-bld") + T(575, 509, "DEKOVEN HALL", "m-lbl m-xs m-c", ' transform="rotate(90 575 509)"');
    s += T(522, 510, "Reception →", "m-lbl m-xs m-c");
    s += R(473, 532, 65, 28, "m-bld") + T(505, 544, "STANGELAND/", "m-lbl m-xs m-c") + T(505, 553, "CORD HALL", "m-lbl m-xs m-c");
    s += R(542, 540, 48, 22, "m-bld") + T(566, 550, "WELLES", "m-lbl m-xs m-c") + T(566, 558, "DINING HALL", "m-lbl m-xxs m-c");
    s += R(528, 563, 6, 6, "m-bld") + T(531, 571.5, "ADREANI MEMORIAL", "m-lbl m-xxs m-c");
    s += R(612, 478, 122, 92, "m-private") + T(673, 515, "PRIVATE PROPERTY OF", "m-lbl m-xs m-c") + T(673, 525, "ST. JOHN CHRYSOSTOM", "m-lbl m-xs m-c") + T(673, 535, "EPISCOPAL CHURCH", "m-lbl m-xs m-c") + T(673, 545, "AND CEMETERY", "m-lbl m-xs m-c");
    s += R(327, 598, 68, 42, "m-park") + T(361, 622, "STAFF PARKING", "m-lbl m-xs m-c");
    s += '<path d="M405 604 H420 V618 H440 V640 H405 Z" class="m-bld"/>' + T(424, 632, "MOUSO HALL", "m-lbl m-xxs m-c");
    s += R(395, 648, 45, 14, "m-bld") + T(417, 658, "CARPENTER SHOP", "m-lbl m-xxs m-c");
    s += R(472, 600, 38, 18, "m-bld") + T(491, 611, "BIRK INFIRMARY", "m-lbl m-xxs m-c");
    s += R(485, 621, 25, 22, "m-bld") + T(497, 634, "CAMPUS STORE", "m-lbl m-xxs m-c");
    s += R(515, 598, 70, 42, "m-court") + T(550, 622, "TENNIS COURTS", "m-lbl m-xs m-c");
    s += R(648, 645, 20, 30, "m-bld") + T(658, 660, "MAINT. BARNS", "m-lbl m-xxs m-c", ' transform="rotate(90 658 660)"');
    s += R(705, 605, 17, 32, "m-bld") + T(713, 621, "US POST OFFICE", "m-lbl m-xxs m-c", ' transform="rotate(90 713 621)"');
    // north arrow
    s += '<path d="M60 640 l6 -16 l6 16 l-6 -4 z" fill="#3b3f2c"/>' + T(66, 652, "N", "m-lbl m-c");
    return s;
  }

  renderers.map = async function () {
    const { t, L, esc, icon, sectionHead, srcTag, mixedBox, loadJSON } = api;
    const [M, mixed] = await Promise.all([loadJSON("data/map.json"), loadJSON("data/mixed.json")]);
    let n = 0;
    const nums = {};
    M.buildings.forEach((b) => { if (b.pin) nums[b.id] = ++n; });

    const pins = M.buildings.filter((b) => b.pin).map((b) =>
      '<a href="#map/' + b.id + '" class="m-pin" data-pin="' + b.id + '" aria-label="' + esc(nums[b.id] + ". " + b.name) + '">' +
        '<circle cx="' + b.pin[0] + '" cy="' + b.pin[1] + '" r="9"/>' +
        '<text x="' + b.pin[0] + '" y="' + (b.pin[1] + 3.6) + '" text-anchor="middle">' + nums[b.id] + "</text></a>").join("");

    const svg = '<svg class="campus-svg" viewBox="30 196 730 530" role="img" aria-labelledby="map-svg-title">' +
      '<title id="map-svg-title">' + esc(t("map.svgTitle")) + "</title>" + baseMap() + pins + "</svg>";

    const cards = M.buildings.map((b) =>
      '<article class="bld-card card" id="map-' + b.id + '" data-search data-search-title="' + esc(b.name) + '">' +
        '<header class="bld-head">' +
          (nums[b.id] ? '<span class="bld-num" aria-hidden="true">' + nums[b.id] + "</span>" : '<span class="bld-num bld-nopin" aria-hidden="true">' + api.icon("info-square-rounded") + "</span>") +
          '<div><h4>' + icon(b.icon, "bld-ic") + esc(b.name) + "</h4>" +
          '<p class="bld-meta">' + esc(t("map.kind." + b.kind)) + (b.num ? " · " + esc(t("map.schoolNum", { n: b.num })) : "") + "</p></div>" +
        "</header><ul>" +
        b.facts.map((f) => "<li>" + esc(L(f.text)) + api.srcTag(f.src) + "</li>").join("") + "</ul>" +
        (b.mixed ? mixedBox(mixed[b.mixed], b.mixed + "-map") : "") +
        (b.pin ? '<button type="button" class="btn btn-small show-pin" data-show="' + b.id + '" aria-label="' + esc(t("map.showOnMap") + ": " + b.name) + '">' + icon("map-pin-check") + esc(t("map.showOnMap")) + "</button>" : "") +
      "</article>").join("");

    return '<div class="section-inner">' + sectionHead("map", t("map.label"), t("map.lead")) +
      '<figure class="map-fig" id="map-campus"><div class="map-scroll" tabindex="0" aria-label="' + esc(t("map.scroll")) + '">' + svg + "</div>" +
        "<figcaption>" + esc(t("map.caption")) + srcTag("Arrival Guide") + "<br>" + esc(M.address) + "</figcaption></figure>" +
      '<p class="map-tour" data-search>' + icon("walk") + "<span>" + esc(t("map.tour")) + srcTag("Arrival Guide") + "</span></p>" +
    "</div>" +
    '<div class="band-alt"><div class="section-inner">' +
      '<h3 id="map-buildings">' + esc(t("map.buildings")) + "</h3>" +
      '<div class="bld-grid">' + cards + "</div>" +
      '<h3 id="map-evac">' + esc(t("map.evac")) + "</h3>" +
      '<div class="card evac-card"><ul>' + M.evac.map((f) => "<li data-search>" + icon("alert-triangle") + "<span>" + esc(L(f.text)) + srcTag(f.src) + "</span></li>").join("") + "</ul></div>" +
    "</div></div>";
  };

  renderers.map.after = function (root) {
    // On narrow screens the map scrolls sideways: center it on the main campus (or on a pin).
    function centerOn(x) {
      const sc = root.querySelector(".map-scroll");
      if (!sc || sc.scrollWidth <= sc.clientWidth) return;
      sc.scrollLeft = ((x - 30) / 730) * sc.scrollWidth - sc.clientWidth / 2;
    }
    requestAnimationFrame(() => requestAnimationFrame(() => centerOn(530)));
    function highlight(id, scrollTo) {
      const pin = root.querySelector('.m-pin[data-pin="' + id + '"] circle');
      if (pin) centerOn(+pin.getAttribute("cx"));
      root.querySelectorAll(".m-pin").forEach((p) => p.classList.toggle("is-active", p.dataset.pin === id));
      root.querySelectorAll(".bld-card").forEach((c) => c.classList.toggle("is-active", c.id === "map-" + id));
      if (scrollTo === "map") root.querySelector("#map-campus").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }
    function fromHash() {
      const m = location.hash.match(/^#map\/(.+)$/);
      if (m) highlight(m[1].replace(/^map-/, ""));
    }
    fromHash();
    if (root.dataset.wired) return;
    root.dataset.wired = "1";
    root.addEventListener("click", (e) => {
      const b = e.target.closest(".show-pin");
      if (b) highlight(b.dataset.show, "map");
    });
    window.addEventListener("hashchange", () => { if (location.hash.startsWith("#map")) fromHash(); });
  };
})();
