/* Cadet Guide 2026–27 — unofficial. Core: storage, i18n, router, navigation, search.
   Section content is rendered by functions registered in CG.renderers (see js/sections/*.js). */
(function () {
  "use strict";

  const ICONS = "assets/icons.svg";
  const LANGS = ["en", "es"];

  /* ---------- Storage (never throws) ---------- */
  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem("cg." + key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem("cg." + key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
    },
    remove(key) {
      try { localStorage.removeItem("cg." + key); } catch (e) { /* storage unavailable */ }
    }
  };

  /* ---------- Data loading ---------- */
  const cache = {};
  function loadJSON(path) {
    if (!cache[path]) {
      cache[path] = fetch(path, { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error("Could not load " + path);
        return r.json();
      });
    }
    return cache[path];
  }

  /* ---------- i18n ---------- */
  let lang = store.get("lang", "en");
  if (!LANGS.includes(lang)) lang = "en";
  let dict = {};
  let dictEn = {};

  function t(key, vars) {
    let s = dict[key];
    if (s === undefined) s = dictEn[key];
    if (s === undefined) return key;
    if (vars) Object.keys(vars).forEach((k) => { s = s.replace("{" + k + "}", vars[k]); });
    return s;
  }

  /* Pick the current language from a {en, es} object (or return a plain string). */
  function L(v) {
    if (v == null) return "";
    if (typeof v === "string") return v;
    return v[lang] != null ? v[lang] : v.en;
  }

  function applyI18n(root) {
    root.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll("[data-i18n-attr]").forEach((el) => {
      el.dataset.i18nAttr.split(";").forEach((pair) => {
        const [attr, key] = pair.split(":");
        if (attr && key) el.setAttribute(attr.trim(), t(key.trim()));
      });
    });
  }

  async function setLang(next, opts) {
    lang = next;
    store.set("lang", lang);
    dict = await loadJSON("i18n/" + lang + ".json");
    document.documentElement.lang = lang;
    document.title = t("site.docTitle");
    document.querySelectorAll(".lang-switch button").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
      b.setAttribute("aria-label", b.dataset.lang === "en" ? "English" : "Español");
    });
    applyI18n(document);
    buildNav();
    renderFooter();
    if (!opts || !opts.initial) {
      await renderSections();
      route(true);
    }
  }

  /* ---------- Helpers for renderers ---------- */
  function icon(name, cls) {
    return '<svg class="icon' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="' + ICONS + "#i-" + name + '"></use></svg>';
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function sectionHead(id, labelText, leadText) {
    return '<header class="section-head">' +
      (labelText ? '<p class="label">' + esc(labelText) + "</p>" : "") +
      '<h2 id="' + id + '-title" tabindex="-1">' + esc(t("nav." + id)) + "</h2>" +
      (leadText ? '<p class="lead">' + esc(leadText) + "</p>" : "") +
      "</header>";
  }

  /* ---------- Sections ---------- */
  let sections = [];
  const renderers = {};

  function placeholder(sec) {
    return '<div class="section-inner">' +
      sectionHead(sec.id, null, null) +
      '<p class="soon">' + icon("clock-hour-4") + "<span>" + esc(t("section.soon")) + "</span></p>" +
      "</div>";
  }

  async function renderSections() {
    const host = document.getElementById("sections");
    if (!host.children.length) {
      sections.forEach((sec) => {
        const el = document.createElement("section");
        el.id = sec.id;
        el.className = "section theme-" + sec.theme;
        el.setAttribute("aria-labelledby", sec.id + "-title");
        el.hidden = true;
        host.appendChild(el);
      });
    }
    for (const sec of sections) {
      const el = document.getElementById(sec.id);
      const fn = renderers[sec.id];
      try {
        el.innerHTML = fn ? await fn(sec, api) : placeholder(sec);
      } catch (err) {
        console.error(err);
        el.innerHTML = placeholder(sec);
      }
      applyI18n(el);
      if (fn && fn.after) fn.after(el, api);
    }
    buildSearchIndex();
  }

  /* ---------- Navigation ---------- */
  function navLink(sec, short) {
    return '<a href="#' + sec.id + '" data-nav="' + sec.id + '">' + icon(sec.icon) +
      "<span>" + esc(t((short ? "nav.short." : "nav.") + sec.id)) + "</span></a>";
  }

  function buildNav() {
    document.getElementById("side-nav-list").innerHTML =
      sections.map((s) => "<li>" + navLink(s, false) + "</li>").join("");
    document.getElementById("bottom-nav-list").innerHTML =
      sections.filter((s) => s.bottomBar).map((s) => "<li>" + navLink(s, true) + "</li>").join("");
    markActive(currentSection());
  }

  function markActive(id) {
    document.querySelectorAll("[data-nav]").forEach((a) => {
      if (a.dataset.nav === id) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  /* ---------- Router: #section or #section/anchor ---------- */
  function parseHash() {
    let raw = location.hash.replace(/^#/, "");
    try { raw = decodeURIComponent(raw); } catch (e) { /* malformed link: use it as is */ }
    const [id, anchor] = raw.split("/");
    const known = sections.some((s) => s.id === id);
    return { id: known ? id : "home", anchor: known ? anchor : null };
  }
  function currentSection() { return parseHash().id; }

  let firstRoute = true;
  function route(keepScroll) {
    const { id, anchor } = parseHash();
    sections.forEach((s) => { document.getElementById(s.id).hidden = s.id !== id; });
    markActive(id);
    closeDrawer(false);
    const sec = document.getElementById(id);
    if (anchor) {
      const target = document.getElementById(id + "-" + anchor) || document.getElementById(anchor);
      if (target) {
        requestAnimationFrame(() => {
          target.scrollIntoView({ block: "start" });
          if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
          target.focus({ preventScroll: true });
        });
      }
    } else if (!keepScroll) {
      window.scrollTo(0, 0);
      if (!firstRoute) {
        const h = sec.querySelector("h1, h2");
        if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
      }
    }
    firstRoute = false;
  }

  /* ---------- Mobile drawer ---------- */
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("drawer-backdrop");
  const menuOpen = document.getElementById("menu-open");
  const mqMobile = window.matchMedia("(max-width: 860px)");

  function openDrawer() {
    sidebar.classList.add("is-open");
    backdrop.hidden = false;
    menuOpen.setAttribute("aria-expanded", "true");
    sidebar.setAttribute("role", "dialog");
    sidebar.setAttribute("aria-modal", "true");
    document.getElementById("menu-close").focus();
  }
  function closeDrawer(returnFocus) {
    if (!sidebar.classList.contains("is-open")) return;
    sidebar.classList.remove("is-open");
    backdrop.hidden = true;
    menuOpen.setAttribute("aria-expanded", "false");
    sidebar.removeAttribute("role");
    sidebar.removeAttribute("aria-modal");
    if (returnFocus) menuOpen.focus();
  }
  menuOpen.addEventListener("click", openDrawer);
  document.getElementById("menu-close").addEventListener("click", () => closeDrawer(true));
  backdrop.addEventListener("click", () => closeDrawer(true));
  sidebar.addEventListener("keydown", (e) => {
    if (!mqMobile.matches || !sidebar.classList.contains("is-open")) return;
    if (e.key === "Escape") { closeDrawer(true); return; }
    if (e.key === "Tab") { // keep focus inside the drawer
      const f = [...sidebar.querySelectorAll("a[href], button")].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ---------- Search ---------- */
  let index = [];
  const norm = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  /* Indexes every element marked data-search (title in data-search-title) plus every h2/h3,
     across all rendered sections, in the current language. */
  function buildSearchIndex() {
    index = [];
    let n = 0;
    sections.forEach((sec) => {
      const el = document.getElementById(sec.id);
      const secName = t("nav." + sec.id);
      el.querySelectorAll("[data-search], h2, h3").forEach((node) => {
        if (!node.id) node.id = sec.id + "-s" + (n++);
        const text = node.textContent.replace(/\s+/g, " ").trim();
        if (!text) return;
        const title = node.dataset.searchTitle || (node.matches("h2, h3") ? text : text.slice(0, 80));
        index.push({ sec: sec.id, secName, anchor: node.id, title, text, hay: norm(title + " " + text + " " + (node.dataset.searchExtra || "")) });
      });
    });
  }

  function highlight(text, terms) {
    let out = esc(text);
    terms.forEach((term) => {
      if (term.length < 2) return;
      const re = new RegExp("(" + term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
      out = out.replace(re, "<mark>$1</mark>");
    });
    return out;
  }

  function snippet(text, q) {
    const i = norm(text).indexOf(q);
    if (i < 0) return text.slice(0, 140) + (text.length > 140 ? "…" : "");
    const start = Math.max(0, i - 50);
    return (start ? "…" : "") + text.slice(start, start + 150) + (start + 150 < text.length ? "…" : "");
  }

  const dlg = document.getElementById("search-dialog");
  const input = document.getElementById("search-input");
  const results = document.getElementById("search-results");
  const status = document.getElementById("search-status");

  function runSearch() {
    const q = norm(input.value.trim());
    results.innerHTML = "";
    if (q.length < 2) { status.textContent = t("search.hint"); return; }
    const terms = q.split(/\s+/).filter(Boolean);
    const hits = index.filter((it) => terms.every((term) => it.hay.includes(term)));
    hits.sort((a, b) => (norm(b.title).includes(terms[0]) ? 1 : 0) - (norm(a.title).includes(terms[0]) ? 1 : 0));
    status.textContent = !hits.length ? t("search.none") : hits.length === 1 ? t("search.one") : t("search.count", { n: hits.length });
    results.innerHTML = hits.slice(0, 40).map((h) => {
      const anchor = h.anchor.startsWith(h.sec + "-") ? h.anchor.slice(h.sec.length + 1) : h.anchor;
      return '<li><a href="#' + h.sec + "/" + encodeURIComponent(anchor) + '">' +
        '<span class="r-section">' + esc(h.secName) + "</span>" +
        '<span class="r-title">' + highlight(h.title, terms) + "</span>" +
        (h.text !== h.title ? '<span class="r-snippet">' + highlight(snippet(h.text, terms[0]), terms) + "</span>" : "") +
        "</a></li>";
    }).join("");
  }

  let searchReturn = null;
  function openSearch() {
    searchReturn = document.activeElement;
    closeDrawer(false);
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    input.focus();
    input.select();
    runSearch();
  }
  function closeSearch() {
    if (dlg.open) dlg.close();
  }
  dlg.addEventListener("close", () => { if (searchReturn && searchReturn.focus) searchReturn.focus(); });
  input.addEventListener("input", runSearch);
  document.getElementById("search-close").addEventListener("click", closeSearch);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) closeSearch(); });
  results.addEventListener("click", (e) => {
    if (e.target.closest("a")) { searchReturn = null; closeSearch(); }
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-open-search]")) openSearch();
  });
  document.addEventListener("keydown", (e) => {
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (e.key === "/" && !dlg.open && !/INPUT|TEXTAREA|SELECT/.test(tag)) { e.preventDefault(); openSearch(); }
  });

  /* ---------- Footer ---------- */
  let meta = null;
  function renderFooter() {
    if (!meta) return;
    document.getElementById("footer-docs").innerHTML = meta.documents.map((d) => "<li>" + esc(d) + "</li>").join("");
    const time = document.getElementById("footer-updated");
    time.dateTime = meta.lastUpdated;
    const [y, m, d] = meta.lastUpdated.split("-").map(Number);
    time.textContent = new Date(y, m - 1, d).toLocaleDateString(lang === "es" ? "es-MX" : "en-US", { year: "numeric", month: "long", day: "numeric" });
  }

  /* ---------- Language buttons ---------- */
  document.querySelectorAll(".lang-switch button").forEach((b) => {
    b.addEventListener("click", () => { if (b.dataset.lang !== lang) setLang(b.dataset.lang); });
  });

  /* ---------- "Mixed information" box (entries live in data/mixed.json) ---------- */
  function mixedBox(entry, id) {
    if (!entry) return "";
    return '<aside class="mixed" id="mixed-' + esc(id) + '" data-search data-search-title="' +
      esc(t("common.mixedTitle") + ": " + L(entry.topic)) + '">' +
      '<p class="mixed-head">' + icon("alert-triangle") + "<span><strong>" + esc(t("common.mixedTitle")) + ":</strong> " +
      esc(t("common.mixedText")) + "</span></p>" +
      '<p class="mixed-topic">' + esc(L(entry.topic)) + "</p>" +
      '<dl class="mixed-list">' + entry.sources.map((s) =>
        "<div><dt>" + esc(s.doc) + "</dt><dd>" + esc(L(s.text)) + "</dd></div>").join("") + "</dl>" +
      "</aside>";
  }

  /* Source tag shown under facts, so readers (and teachers) can check the document. */
  function srcTag(src) {
    return src ? '<span class="src">' + esc(t("common.source")) + ": " + esc(src) + "</span>"
               : '<span class="src">' + esc(t("common.guideTip")) + "</span>";
  }

  /* ---------- Public API for section scripts ---------- */
  const api = { t, L, esc, icon, store, loadJSON, sectionHead, mixedBox, srcTag, get lang() { return lang; }, get sections() { return sections; } };
  window.CG = { renderers, api };

  /* ---------- Boot ---------- */
  async function boot() {
    try {
      [sections, meta, dictEn] = await Promise.all([
        loadJSON("data/sections.json"),
        loadJSON("data/meta.json"),
        loadJSON("i18n/en.json")
      ]);
      await setLang(lang, { initial: true });
      await renderSections();
      route();
      window.addEventListener("hashchange", () => route());
    } catch (err) {
      console.error(err);
      document.getElementById("sections").innerHTML =
        '<div class="section-inner" style="color:#fff">The guide could not load its data files. ' +
        "If you opened index.html directly, serve the folder with a local web server instead.</div>";
    }
  }

  /* ---------- Offline: cache the guide on this device (sw.js). Needs http(s); skipped for file://. ---------- */
  function setupOffline() {
    if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
    const note = document.getElementById("footer-offline");
    const offlineBar = document.getElementById("offline-bar");
    const showStatus = () => { if (offlineBar) offlineBar.hidden = navigator.onLine; };
    window.addEventListener("online", showStatus);
    window.addEventListener("offline", showStatus);
    showStatus();
    // A newer version took over while this page was open: offer a one-tap reload.
    const hadController = !!navigator.serviceWorker.controller;
    const bar = document.getElementById("update-bar");
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || !bar) return;
      if (document.hidden) { location.reload(); return; } // nobody is looking: just load the new version
      bar.hidden = false;
    });
    const btn = document.getElementById("update-btn");
    if (btn) btn.addEventListener("click", () => location.reload());
    navigator.serviceWorker.register("sw.js").then((reg) => {
      // Phones keep tabs open for days: look for a new version whenever the guide comes back to the screen.
      document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
      return navigator.serviceWorker.ready;
    }).then(() => {
      if (note) note.hidden = false;
    }).catch((err) => console.warn("Offline mode unavailable:", err));
  }

  // Section scripts are loaded after this file and register their renderers first.
  window.addEventListener("DOMContentLoaded", () => { boot(); setupOffline(); });
})();
