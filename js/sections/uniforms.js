/* Uniforms — five daily uniforms with generic illustrations, Campus Store issue, habits (data/uniforms.json).
   Illustrations are deliberately generic silhouettes: the documents do not describe how each uniform is worn. */
(function () {
  "use strict";
  const { renderers, api } = window.CG;

  // Colors per illustration: [top, bottom, shoes, extra]
  const PALETTE = {
    classa: { top: "#8d929a", trim: "#6f747c", bottom: "#8d929a", shoes: "#111", skin: "#d9b89a" },
    classb: { top: "#ffffff", trim: "#c9ced6", bottom: "#8d929a", shoes: "#111", skin: "#d9b89a" },
    khaki:  { top: "#1b1b1b", trim: "#333", bottom: "#c3a978", shoes: "#111", skin: "#d9b89a" },
    ocp:    { top: "url(#camo)", trim: "#7d7659", bottom: "url(#camo)", shoes: "#8a6f4e", skin: "#d9b89a" },
    ptu:    { top: "#9aa0a8", trim: "#80868e", bottom: "#151515", shoes: "#f4f4f4", skin: "#d9b89a", shorts: true }
  };

  function figure(art, title) {
    const c = PALETTE[art];
    const legs = c.shorts
      ? '<path d="M44 108 h14 v30 h-14z M62 108 h14 v30 h-14z" fill="' + c.skin + '"/>' +
        '<path d="M40 100 h40 v26 h-18 l-2 -8 l-2 8 h-18z" fill="' + c.bottom + '"/>' +
        '<path d="M42 138 h17 v8 h-20 z M61 138 h17 l3 8 h-20z" fill="' + c.shoes + '" stroke="#555" stroke-width="1"/>'
      : '<path d="M41 100 h38 l-2 46 h-15 l-2 -38 l-2 38 h-15z" fill="' + c.bottom + '" stroke="' + c.trim + '" stroke-width="1"/>' +
        '<path d="M42 146 h17 v7 h-20z M61 146 h17 l3 7 h-20z" fill="' + c.shoes + '"/>';
    return '<svg class="uni-svg" viewBox="0 0 120 160" role="img" aria-label="' + api.esc(title) + '">' +
      (art !== "ocp" ? "" : '<defs><pattern id="camo" width="16" height="16" patternUnits="userSpaceOnUse">' +
        '<rect width="16" height="16" fill="#b9ae8a"/><path d="M0 3 q4 -3 8 1 t8 0 v4 q-5 3 -9 0 t-7 1z" fill="#8b8466"/>' +
        '<path d="M2 11 q3 -2 6 0 t6 -1 v3 q-4 2 -7 0 t-5 1z" fill="#6e6a52"/><circle cx="12" cy="6" r="1.6" fill="#d2c8a6"/></pattern></defs>') +
      legs +
      // torso + arms
      '<path d="M38 46 q22 -8 44 0 l12 40 l-9 3 l-8 -26 l1 40 h-38 l1 -40 l-8 26 l-9 -3z" fill="' + c.top + '" stroke="' + c.trim + '" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M86 89 l9 -3 l2 6 l-9 3z M34 89 l-9 -3 l-2 6 l9 3z" fill="' + c.skin + '"/>' +
      // neck + head
      '<rect x="54" y="36" width="12" height="10" rx="3" fill="' + c.skin + '"/>' +
      '<circle cx="60" cy="25" r="13" fill="' + c.skin + '"/>' +
      '<path d="M47 23 q2 -13 13 -13 q11 0 13 13 q-6 -6 -13 -6 q-7 0 -13 6z" fill="#3a2e26"/>' +
      (art === "classb" || art === "classa" ? '<path d="M52 46 l8 9 l8 -9" fill="none" stroke="' + c.trim + '" stroke-width="2"/>' : "") +
      (art === "khaki" ? '<path d="M53 46 l7 7 l7 -7" fill="none" stroke="#555" stroke-width="2"/>' : "") +
      "</svg>";
  }

  renderers.uniforms = async function () {
    const { t, L, esc, icon, sectionHead, srcTag, loadJSON } = api;
    const U = await loadJSON("data/uniforms.json");

    const cards = U.uniforms.map((u) =>
      '<article class="uni-card" id="uniforms-' + u.id + '" data-search data-search-title="' + esc(L(u.name) + " — " + L(u.aka)) + '">' +
        '<figure class="uni-fig">' + figure(u.art, L(u.name) + " — " + t("uniforms.illustration")) +
          "<figcaption>" + esc(t("uniforms.illustration")) + "</figcaption></figure>" +
        '<div class="uni-text"><h4>' + esc(L(u.name)) + '</h4><p class="uni-aka">' + esc(L(u.aka)) + "</p>" +
          "<ul>" + u.facts.map((f) => "<li>" + esc(L(f.text)) + srcTag(f.src) + "</li>").join("") + "</ul></div>" +
      "</article>").join("");

    const store = U.store.map((g) => {
      return '<details class="store-group" data-search data-search-title="' + esc(t("uniforms.store") + " · " + L(g.group)) + '">' +
        "<summary><span>" + esc(L(g.group)) + '</span>' + icon("chevron-right", "ess-chev") + "</summary>" +
        "<ul>" + g.items.map((x) => "<li>" + esc(L(x)) + "</li>").join("") + "</ul></details>";
    }).join("");

    const habit = (key, list, ic) => '<div class="card habit-card"><h4>' + icon(ic) + esc(t(key)) + "</h4><ul>" +
      list.map((f) => "<li data-search>" + esc(L(f.text)) + srcTag(f.src) + "</li>").join("") + "</ul></div>";

    return '<div class="section-inner">' +
      sectionHead("uniforms", t("uniforms.label"), t("uniforms.lead")) +
      '<p class="uni-weekly" data-search>' + icon("news") + "<span>" + esc(t("uniforms.weekly")) + srcTag("Student Handbook") + "</span></p>" +
      '<h3 id="uniforms-five">' + esc(t("uniforms.five")) + "</h3>" +
      '<p class="reg1-note">' + icon("info-square-rounded") + "<span>" + esc(t("uniforms.reg1")) + "</span></p>" +
      '<div class="uni-grid">' + cards + "</div>" +
    "</div>" +
    '<div class="band-alt"><div class="section-inner">' +
      '<h3 id="uniforms-store">' + esc(t("uniforms.store")) + "</h3>" +
      '<p class="lead-sm">' + esc(t("uniforms.storeLead")) + srcTag(U.storeSrc) + "</p>" +
      '<div class="store-grid">' + store + "</div>" +
      '<h3 id="uniforms-habits">' + esc(t("uniforms.habits")) + "</h3>" +
      '<div class="habit-grid">' +
        habit("uniforms.hUniform", U.habits.uniform, "shirt") +
        habit("uniforms.hRoom", U.habits.room, "bed") +
        habit("uniforms.hDorm", U.habits.dorm, "home") +
      "</div>" +
    "</div></div>";
  };
})();
