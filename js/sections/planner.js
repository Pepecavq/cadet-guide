/* Course planner — a simulator built only from the 2026-2027 Academic Guide (data/courses.json).
   Plan, settings and credits from a previous school are saved in localStorage ("planner"). Nothing is sent anywhere.
   "Link to my plan" puts the plan in the URL fragment (#planner/share-…), which browsers never send to the server.
   A placement is { id, g, s, p }: s = 1 or 2 for a semester course, "y" for a full-year course,
   "m" for a full-year course joined mid-year (semester 2 only); p = class slot 1..7 on the board (0 = no class period). */
(function () {
  "use strict";
  const { renderers, api } = window.CG;
  const KEY = "planner";
  const GRADES = [9, 10, 11, 12];
  const PRIOR_AREAS = ["english", "math", "social", "science", "lang", "pe", "tech", "arts", "other"];
  const PRIOR_COURSES = ["alg1", "geo", "alg2", "bio", "chem", "physics", "ushist", "health", "eng10", "spa1", "spa2", "spa3", "ger1", "ger2", "introcs", "pfin", "ccp", "lead1", "apsem"];
  const REPEAT = new Set(["photo", "choir", "theater", "foundalg"]);

  let D = null, byId = {}, mixed = {}, root = null;
  let S = null;            // saved state
  const F = { year: 0, pq: "", other: false, cell: null, openCats: new Set(), openC: "" }; // board view (not saved)

  const defaults = () => ({ cls: 2028, start: "9-1", dip: "cp", plan: [], prior: {}, done: [], seasons: 0, colHon: false });
  function load() {
    const s = Object.assign(defaults(), api.store.get(KEY, {}) || {});
    if (!Array.isArray(s.plan)) s.plan = [];
    s.plan = s.plan.filter((p) => byId[p.id] && GRADES.includes(p.g));
    if (!Array.isArray(s.done)) s.done = [];
    if (!s.prior || typeof s.prior !== "object") s.prior = {};
    if (!Object.prototype.hasOwnProperty.call(D.diplomas, s.dip)) s.dip = "cp";
    if (![2027, 2028, 2029, 2030].includes(s.cls)) s.cls = 2028;
    if (!/^(9|10|11|12)-[12]$/.test(s.start)) s.start = "9-1";
    return s;
  }
  const save = () => api.store.set(KEY, S);

  /* ---------- Likes (kept apart from the plan, so loading a shared plan keeps them) ---------- */
  const LIKES = "planner-likes";
  // Tabler "heart" outline drawn inline so the liked state can fill it
  const HEART = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572"/></svg>';
  let likes = new Set();
  function loadLikes() {
    const a = api.store.get(LIKES, []);
    likes = new Set(Array.isArray(a) ? a.filter((id) => byId[id]) : []);
  }
  const byLike = (list, get) => list.slice().sort((x, y) => (likes.has(get(y).id) ? 1 : 0) - (likes.has(get(x).id) ? 1 : 0));
  function likeBtn(c) {
    const { t, esc, icon } = api, on = likes.has(c.id);
    return '<button type="button" class="pl-like" data-like="' + c.id + '" aria-pressed="' + on + '" aria-label="' + esc(t("planner.likeThis", { c: c.n })) + '">' + HEART + "</button>";
  }

  /* ---------- Semesters in the plan ---------- */
  const semKey = (g, s) => g + "-" + s;
  function semesters() {
    const [g0, s0] = S.start.split("-").map(Number);
    const out = [];
    GRADES.forEach((g) => [1, 2].forEach((s) => { if (g > g0 || (g === g0 && s >= s0)) out.push({ g, s, key: semKey(g, s) }); }));
    return out;
  }
  const semIndex = (g, s) => (g - 9) * 2 + (s - 1);
  const inPlan = (g, s) => semesters().some((x) => x.g === g && x.s === s);
  function span(p) { // [startIndex, endIndex]
    if (p.s === "y") return [semIndex(p.g, 1), semIndex(p.g, 2)];
    if (p.s === "m") return [semIndex(p.g, 2), semIndex(p.g, 2)];
    return [semIndex(p.g, p.s), semIndex(p.g, p.s)];
  }
  const covers = (p, g, s) => { const [a, b] = span(p); const i = semIndex(g, s); return i >= a && i <= b; };
  function credit(p) {
    const c = byId[p.id];
    if (c.nocr) return 0;
    return p.s === "m" ? c.cr / 2 : c.cr;
  }
  function schoolYear(g) { // e.g. Class of 2028, grade 11 -> "2026-27"
    const y = S.cls - (13 - g);
    return y + "-" + String(y + 1).slice(2);
  }

  /* ---------- Prerequisites ---------- */
  function prereqMissing(p) {
    const c = byId[p.id];
    if (!c.pids) return [];
    const [start] = span(p);
    const missing = [];
    c.pids.forEach((grp) => {
      const conc = grp[0] === "c";
      const ids = conc ? grp.slice(1) : grp;
      const ok = ids.some((id) => S.done.includes(id) || S.plan.some((q) => q !== p && q.id === id && (conc ? span(q)[0] <= span(p)[1] : span(q)[1] < start)));
      if (!ok) missing.push(ids.map((id) => byId[id].n).join(" / "));
    });
    return missing;
  }

  /* ---------- Warnings for a placed class ---------- */
  function warnings(p) {
    const { t, L } = api, c = byId[p.id], w = [];
    if (!c.g.includes(p.g)) w.push({ k: "warn", text: t("planner.wGrade", { g: c.g.map(gradeName).join(", ") }) });
    if (p.s === "m") {
      w.push({ k: "warn", text: t("planner.wMid") });
      if (c.lv === "ap") w.push({ k: "bad", text: t("planner.wMidAP") });
    }
    prereqMissing(p).forEach((m) => w.push({ k: "warn", text: t("planner.wPre", { c: m }) }));
    if (c.min) w.push({ k: "info", text: L(c.min) });
    if (c.fee) w.push({ k: "fee", text: L(D.fees[c.fee]) });
    return w;
  }
  const gradeName = (g) => api.t("planner.grade." + g);

  /* ---------- Credits and requirements ---------- */
  function prior(a) { const v = parseFloat(S.prior[a]); return isFinite(v) && v > 0 ? v : 0; }
  function areaCredits(area) {
    let n = prior(area);
    S.plan.forEach((p) => { if (byId[p.id].a === area) n += credit(p); });
    if (area === "pe") n += Math.min(2, S.seasons || 0) * 0.5;
    return n;
  }
  function honorsCredits(area) {
    let n = 0;
    S.plan.forEach((p) => {
      const c = byId[p.id];
      if (c.a !== area) return;
      if (c.hon || (S.colHon && c.lv === "c")) n += credit(p);
    });
    return n;
  }
  function totalCredits() {
    let n = PRIOR_AREAS.reduce((s, a) => s + prior(a), 0);
    S.plan.forEach((p) => { n += credit(p); });
    return n + Math.min(2, S.seasons || 0) * 0.5;
  }
  const has = (...ids) => ids.some((id) => S.done.includes(id) || S.plan.some((p) => p.id === id));
  const hasAll = (...ids) => ids.every((id) => S.plan.some((p) => p.id === id));

  function langCredits() {
    const per = {};
    S.plan.forEach((p) => {
      const c = byId[p.id];
      if (c.a !== "lang") return;
      const k = /^spa|apspa/.test(c.id) ? "Spanish" : "German";
      per[k] = (per[k] || 0) + credit(p);
    });
    const best = Math.max(0, ...Object.values(per));
    return best + prior("lang");
  }

  /* Returns [{id, label, st: ok|warn|miss, detail, mixed?}] */
  function checklist() {
    const { t } = api, dip = D.diplomas[S.dip], out = [];
    const item = (id, label, st, detail, extra) => out.push(Object.assign({ id, label, st, detail }, extra || {}));
    const fmt = (n) => (Math.round(n * 100) / 100).toString();

    // English every year at SJNA
    const years = [...new Set(semesters().map((x) => x.g))];
    const short = years.filter((g) => {
      const sems = semesters().filter((x) => x.g === g).length;
      let n = 0;
      S.plan.forEach((p) => { if (p.g === g && byId[p.id].a === "english") n += credit(p); });
      return n + 1e-9 < sems * 0.5;
    });
    item("engyear", t("planner.rEngYear"), short.length ? "miss" : "ok", short.length ? t("planner.rMissingIn", { x: short.map(gradeName).join(", ") }) : "");

    Object.entries(dip.areas).forEach(([a, min]) => {
      const got = a === "lang" ? langCredits() : areaCredits(a);
      item("area-" + a, t("planner.rArea", { area: api.L(D.areas[a]), n: min.toFixed(1) }) + (a === "lang" ? " " + t("planner.rSameLang") : ""),
        got + 1e-9 >= min ? "ok" : "miss", fmt(got) + " / " + fmt(min));
    });
    Object.entries(dip.honors || {}).forEach(([a, min]) => {
      const got = honorsCredits(a);
      item("hon-" + a, t("planner.rHonors", { area: api.L(D.areas[a]), n: min.toFixed(1) }), got + 1e-9 >= min ? "ok" : "miss", fmt(got) + " / " + fmt(min));
    });

    item("alg1", t("planner.rAlg1"), has("alg1", "geo", "geoh", "alg2", "alg2h") ? "ok" : "miss", t("planner.rAlg1Note"));
    item("geo", "Geometry", has("geo", "geoh") ? "ok" : "miss", "");
    item("alg2", "Algebra 2", has("alg2", "alg2h") ? "ok" : "miss", "");
    if (S.dip === "stem") {
      const ap = has("apprecalc", "apcalc"), col = has("cfinite", "cstats");
      item("stemmath", "AP Precalculus " + t("planner.or") + " AP Calculus AB", ap ? "ok" : col ? "warn" : "miss", col && !ap ? t("planner.rCollegeMath") : "", { mixed: "stem-math" });
    }
    const ush = has("ushist"), his = hasAll("his101", "his102");
    item("ush", "U.S. History", ush ? "ok" : his ? "warn" : "miss", his && !ush ? t("planner.rHis") : t("planner.rUshNote"));
    item("bio", "Biology", has("bio", "bioh") ? "ok" : "miss", "");
    item("chemphys", "Chemistry " + t("planner.or") + " Physics", has("chem", "chemh", "physics", "apchem", "apphys1") ? "ok" : "miss", "");
    item("health", t("planner.rHealth"), has("health") ? "ok" : "miss", "");
    if (S.dip === "stem") {
      const prog = S.plan.some((p) => byId[p.id].tag === "prog") || S.done.includes("introcs");
      const eng = S.plan.some((p) => byId[p.id].tag === "eng");
      const apcs = S.plan.some((p) => byId[p.id].tag === "apcs");
      item("techstem", t("planner.rTechStem"), apcs || (prog && eng) ? "warn" : "miss", t("planner.rTechNote"));
    }
    item("ccp", "College & Career Planning (0.5)", has("ccp") ? "ok" : "miss", t("planner.rCcpNote"));
    if (S.cls >= 2028) {
      const pf = has("pfin"), cpf = has("cpfin");
      item("pfin", "Personal Finance (0.5)", pf ? "ok" : cpf ? "warn" : "miss", cpf && !pf ? t("planner.rCpfin") : t("planner.rPfNote"));
    }
    item("jrotc", t("planner.rJrotc"), areaCredits("jrotc") + 1e-9 >= 1 || S.done.includes("lead1") ? "ok" : "miss", t("planner.rJrotcNote"));
    const tot = totalCredits();
    item("total", t("planner.rTotal", { n: D.total }), tot + 1e-9 >= D.total ? "ok" : "miss", fmt(tot) + " / " + D.total);
    return out;
  }

  /* ---------- Board: periods ---------- */
  /* Each placement also has p: the class slot 1..7 it uses (0 for a course that uses no class period). */
  const PER = () => D.periods;
  const at = (g, s, per) => S.plan.find((q) => q.p === per && covers(q, g, s));
  function firstFree(g, sems) {
    for (let per = 1; per <= PER(); per++) if (sems.every((s) => !at(g, s, per))) return per;
    return null;
  }
  function fixPeriods(plan) { // older plans had no slot: give each one the first free slot
    const keep = [];
    const save0 = S.plan;
    S.plan = keep;
    plan.forEach((q) => {
      if (!byId[q.id]) return;
      const c = byId[q.id];
      if (c.nop) { keep.push(Object.assign({}, q, { p: 0 })); return; }
      const sems = q.s === "y" ? [1, 2] : q.s === "m" ? [2] : [q.s];
      let per = Number(q.p);
      if (!(per >= 1 && per <= PER()) || sems.some((s) => at(q.g, s, per))) per = firstFree(q.g, sems);
      if (per) keep.push({ id: q.id, g: q.g, s: q.s, p: per });
    });
    S.plan = save0;
    return keep;
  }

  /* How course c would go into cell (g, s, per), or a reason it can't. */
  function fit(c, g, s, per) {
    if (!REPEAT.has(c.id) && S.plan.some((q) => q.id === c.id)) return { no: "dup" };
    if (c.len === "s") {
      if (!c.sem.includes(s)) return { no: "sem" };
      if (c.nop) return S.plan.some((q) => q.id === c.id && q.g === g && q.s === s) ? { no: "dup" } : { s, p: 0 };
      if (at(g, s, per)) return { no: "busy" };
      if (S.plan.some((q) => q.id === c.id && covers(q, g, s))) return { no: "dup" };
      return { s, p: per };
    }
    const both = inPlan(g, 1) && inPlan(g, 2);
    const mode = both ? "y" : inPlan(g, 2) ? "m" : null;
    if (!mode) return { no: "sem" };
    if (c.nop) return { s: mode, p: 0 };
    if (mode === "y" && (at(g, 1, per) || at(g, 2, per))) return { no: "busy" };
    if (mode === "m" && at(g, 2, per)) return { no: "busy" };
    return { s: mode, p: per };
  }

  function place(id, g, s, per) {
    const q = { id, g, s, p: per };
    S.plan.push(q);
    save();
    return q;
  }
  function removeAt(g, s, per) {
    const q = at(g, s, per);
    if (q) { S.plan.splice(S.plan.indexOf(q), 1); save(); }
    return q;
  }
  /* Route and swaps: a course into the first slot that fits. */
  function placeBest(id, g, prefSem, prefPer) {
    const c = byId[id];
    const sems = c.len === "y" ? [1] : [prefSem, ...c.sem].filter((s) => s && c.sem.includes(s) && inPlan(g, s));
    if (c.len === "y" && !inPlan(g, 1)) sems[0] = 2;
    for (const s of sems) {
      const pers = [prefPer, ...Array.from({ length: PER() }, (_, i) => i + 1)].filter(Boolean);
      for (const per of pers) {
        const f = fit(c, g, s, per);
        if (!f.no) return place(id, g, f.s, f.p);
      }
    }
    return null;
  }

  /* ---------- "Link to my plan": the plan travels in the URL fragment (after #), which browsers never send to a server. ---------- */
  const SHARE = "share-";
  function encodePlan() {
    const o = { v: 2, c: S.cls, st: S.start, d: S.dip, p: S.plan.map((p) => p.id + "." + p.g + "." + p.s + "." + p.p).join(","),
      pr: S.prior, dn: S.done, se: S.seasons || 0, ch: S.colHon ? 1 : 0 };
    return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodePlan(code) {
    try {
      const b = code.replace(/-/g, "+").replace(/_/g, "/");
      const o = JSON.parse(decodeURIComponent(escape(atob(b + "===".slice((b.length + 3) % 4)))));
      if (!o || (o.v !== 1 && o.v !== 2)) return null;
      const s = defaults();
      if ([2027, 2028, 2029, 2030].includes(Number(o.c))) s.cls = Number(o.c);
      if (/^(9|10|11|12)-[12]$/.test(o.st)) s.start = o.st;
      if (Object.prototype.hasOwnProperty.call(D.diplomas, o.d)) s.dip = o.d;
      String(o.p || "").split(",").filter(Boolean).forEach((x) => {
        const [id, g, sem, per] = x.split(".");
        const gi = Number(g);
        if (!byId[id] || !GRADES.includes(gi)) return;
        const sv = sem === "y" || sem === "m" ? sem : Number(sem);
        if (![1, 2, "y", "m"].includes(sv)) return;
        if ((sv === "y" || sv === "m") !== (byId[id].len === "y")) return;
        s.plan.push({ id, g: gi, s: sv, p: Number(per) || 0 });
      });
      if (o.pr && typeof o.pr === "object") PRIOR_AREAS.forEach((a) => { const v = parseFloat(o.pr[a]); if (isFinite(v) && v > 0) s.prior[a] = Math.min(20, v); });
      if (Array.isArray(o.dn)) s.done = o.dn.filter((id) => PRIOR_COURSES.includes(id));
      s.seasons = [0, 1, 2].includes(Number(o.se)) ? Number(o.se) : 0;
      s.colHon = !!o.ch;
      const cur = S;
      S = s;
      s.plan = fixPeriods(s.plan);
      S = cur;
      return s;
    } catch (e) { return null; }
  }
  function shareUrl() {
    return location.href.split("#")[0] + "#planner/" + SHARE + encodePlan();
  }
  let pending = null;
  function checkShared() {
    const m = location.hash.match(/^#planner\/share-([A-Za-z0-9_-]+)$/);
    if (!m) return;
    const box = root.querySelector("#pl-import");
    const { t, esc, icon } = api;
    history.replaceState(null, "", location.pathname + location.search + "#planner");
    pending = decodePlan(m[1]);
    if (!pending) {
      box.innerHTML = '<p class="pl-t-note">' + icon("alert-triangle") + "<span>" + esc(t("planner.importBad")) + "</span></p>";
      box.hidden = false;
      return;
    }
    const n = pending.plan.length;
    box.innerHTML = '<h4 id="pl-import-h">' + icon("link") + esc(t("planner.importTitle")) + "</h4>" +
      "<p>" + esc(t("planner.importText", { n, dip: api.L(D.diplomas[pending.dip].name), cls: pending.cls })) + "</p>" +
      (S.plan.length ? '<p class="pl-t-note small">' + icon("alert-triangle") + esc(t("planner.importWarn")) + "</p>" : "") +
      '<div class="pl-actions"><button type="button" class="btn btn-small btn-solid" id="pl-import-yes">' + icon("check") + esc(t("planner.importLoad")) + "</button>" +
      '<button type="button" class="btn btn-small" id="pl-import-no">' + icon("x") + esc(t("planner.importCancel")) + "</button></div>";
    box.hidden = false;
    requestAnimationFrame(() => { box.scrollIntoView({ block: "center" }); const h = box.querySelector("h4"); h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); });
  }
  function closeImport() {
    pending = null;
    const box = root.querySelector("#pl-import");
    box.hidden = true; box.innerHTML = "";
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  async function copyPlan() {
    status(api.t((await copyText(planText())) ? "planner.copied" : "planner.copyFail"));
  }

  /* ---------- Small pieces ---------- */
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fmt = (n) => (Math.round(n * 100) / 100).toString();
  function lvBadge(c) {
    if (c.lv === "ap") return '<span class="pl-b pl-b-ap">AP</span>';
    if (c.lv === "h") return '<span class="pl-b pl-b-h">Honors</span>';
    if (c.lv === "c") return '<span class="pl-b pl-b-c">College</span>';
    return "";
  }
  function badgeRow(c) {
    const { t, esc } = api, b = [];
    b.push('<span class="pl-b">' + esc(c.nocr ? t("planner.noCredit") : c.cr + " cr") + "</span>");
    b.push('<span class="pl-b">' + esc(c.len === "y" ? t("planner.fullYear") : c.sem.length === 2 ? t("planner.semEither") : t("planner.semOnly", { s: c.sem[0] })) + "</span>");
    b.push(lvBadge(c));
    if (c.fee) b.push('<span class="pl-b pl-b-fee">' + esc(t("planner.fee")) + "</span>");
    if (c.pf) b.push('<span class="pl-b">' + esc(t("planner.passFail")) + "</span>");
    b.push('<span class="pl-b pl-b-g">' + esc(c.g.map(gradeName).join(" · ")) + "</span>");
    return '<div class="pl-badges">' + b.join("") + "</div>";
  }
  function courseFacts(c) {
    const { t, L, esc } = api, more = [];
    if (c.pre) more.push("<li><strong>" + esc(t("planner.prereq")) + ":</strong> " + esc(L(c.pre)) + "</li>");
    if (c.min) more.push("<li><strong>" + esc(t("planner.minimum")) + ":</strong> " + esc(L(c.min)) + "</li>");
    if (c.fee) more.push("<li><strong>" + esc(t("planner.fee")) + ":</strong> " + esc(L(D.fees[c.fee])) + "</li>");
    (c.notes || []).forEach((n) => more.push("<li>" + esc(L(n)) + "</li>"));
    return more.length ? '<ul class="pl-more">' + more.join("") + "</ul>" : "";
  }
  const semName = (g, s) => api.t("planner.semLabel", { g: gradeName(g), s });

  /* ---------- Settings ---------- */
  function settingsHtml() {
    const { t, L, esc } = api;
    const startOpts = [];
    GRADES.forEach((g) => [1, 2].forEach((s) => startOpts.push('<option value="' + g + "-" + s + '"' + (S.start === g + "-" + s ? " selected" : "") + ">" + esc(semName(g, s)) + "</option>")));
    return '<div class="pl-settings card">' +
      '<label><span>' + esc(t("planner.classOf")) + '</span><select id="pl-cls">' + [2027, 2028, 2029, 2030].map((y) => "<option" + (S.cls === y ? " selected" : "") + ">" + y + "</option>").join("") + "</select></label>" +
      '<label><span>' + esc(t("planner.startAt")) + '</span><select id="pl-start">' + startOpts.join("") + "</select></label>" +
      '<label><span>' + esc(t("planner.diploma")) + '</span><select id="pl-dip">' + Object.entries(D.diplomas).map(([k, d]) => '<option value="' + k + '"' + (S.dip === k ? " selected" : "") + ">" + esc(L(d.name)) + "</option>").join("") + "</select></label>" +
      "</div>";
  }

  /* ---------- Board ---------- */
  const years = () => [...new Set(semesters().map((x) => x.g))];
  function yearStats(g) {
    let cr = 0, used = 0, max = 0;
    [1, 2].forEach((s) => {
      if (!inPlan(g, s)) return;
      max += PER();
      for (let per = 1; per <= PER(); per++) if (at(g, s, per)) used++;
    });
    S.plan.forEach((q) => { if (q.g === g) cr += credit(q); });
    return { cr, used, max };
  }
  function tabsHtml() {
    const { t, esc } = api;
    return '<div class="pl-years" role="group" aria-label="' + esc(t("planner.yearTabs")) + '">' + years().map((g) => {
      const st = yearStats(g), on = g === F.year, full = st.used >= st.max;
      return '<button type="button" class="pl-year' + (on ? " is-on" : "") + (full ? " is-full" : "") + '" data-year="' + g + '" aria-pressed="' + on + '">' +
        '<span class="pl-year-g">' + esc(gradeName(g)) + "</span>" +
        '<span class="pl-year-n">' + st.used + "/" + st.max + "</span>" +
        '<span class="pl-year-bar" aria-hidden="true"><span style="width:' + (st.max ? (st.used / st.max) * 100 : 0) + '%"></span></span>' +
        "</button>";
    }).join("") + "</div>";
  }
  function cellBtn(q, g, s, per, span) {
    const { t, esc } = api, c = byId[q.id], w = warnings(q);
    const warn = w.some((x) => x.k === "warn" || x.k === "bad");
    const tag = q.s === "y" ? t("planner.fullYear") : q.s === "m" ? t("planner.midShort") : "";
    return '<button type="button" class="pl-cell is-filled pl-a-' + c.a + (span ? " is-span" : "") + (warn ? " has-warn" : "") + '" data-cell="' + g + "|" + s + "|" + per + '" ' +
      'aria-label="' + esc(t("planner.cellAria", { where: semName(g, s), n: per, c: c.n }) + (warn ? " — " + t("planner.hasWarn") : "")) + '">' +
      '<span class="pl-cell-name" lang="en">' + esc(c.n) + "</span>" +
      '<span class="pl-cell-meta">' + (tag ? esc(tag) + " · " : "") + esc(c.nocr ? t("planner.noCredit") : fmt(credit(q)) + " cr") + lvBadge(c) + "</span>" +
      (warn ? '<span class="pl-cell-warn" aria-hidden="true">' + api.icon("alert-triangle") + "</span>" : "") +
      "</button>";
  }
  function boardHtml() {
    const { t, esc, icon } = api, g = F.year;
    const s1 = inPlan(g, 1), s2 = inPlan(g, 2), st = yearStats(g);
    let rows = "";
    for (let per = 1; per <= PER(); per++) {
      let cells = "";
      const y = at(g, 1, per) && at(g, 1, per).s === "y" ? at(g, 1, per) : null;
      if (y) cells = cellBtn(y, g, 1, per, true);
      else {
        [1, 2].forEach((s) => {
          if (!inPlan(g, s)) { cells += '<div class="pl-cell is-off" aria-hidden="true"></div>'; return; }
          const q = at(g, s, per);
          cells += q ? cellBtn(q, g, s, per, false) :
            '<button type="button" class="pl-cell is-empty" data-cell="' + g + "|" + s + "|" + per + '" aria-label="' + esc(t("planner.cellEmptyAria", { where: semName(g, s), n: per })) + '">' + icon("plus") + "<span>" + esc(t("planner.emptyCell")) + "</span></button>";
        });
      }
      rows += '<div class="pl-row"><span class="pl-per">' + esc(t("planner.classN", { n: per })) + "</span>" + cells + "</div>";
    }
    const extra = S.plan.filter((q) => q.g === g && q.p === 0);
    if (extra.length) {
      rows += '<div class="pl-row pl-row-extra"><span class="pl-per">' + esc(t("planner.noPeriodRow")) + '</span><div class="pl-extra">' +
        extra.map((q) => cellBtn(q, g, q.s === "y" || q.s === "m" ? 2 : q.s, 0, false).replace('data-cell="', 'data-extra="' + q.id + '" data-cell="')).join("") + "</div></div>";
    }
    return tabsHtml() +
      '<div class="pl-board card" role="region" aria-label="' + esc(t("planner.boardAria", { g: gradeName(g) })) + '">' +
        '<p class="pl-board-info">' + esc(t("planner.yearInfo", { y: schoolYear(g), cr: fmt(st.cr), n: st.used, max: st.max })) + "</p>" +
        '<div class="pl-row pl-row-head"><span class="pl-per"></span>' +
          '<span class="pl-colh">' + esc(t("planner.sem")) + " 1" + (s1 ? "" : '<small>' + esc(t("planner.notYet")) + "</small>") + "</span>" +
          '<span class="pl-colh">' + esc(t("planner.sem")) + " 2" + (s2 ? "" : "") + "</span></div>" +
        rows +
      "</div>";
  }

  /* ---------- Progress ---------- */
  const AREA_ORDER = ["english", "math", "social", "science", "lang", "pe", "tech", "arts"];
  function progressHtml() {
    const { t, L, esc, icon } = api;
    const list = checklist(), dip = D.diplomas[S.dip];
    const met = list.filter((x) => x.st === "ok").length;
    const tot = totalCredits();
    const bar = (id, label, got, min, extra) => {
      const ok = got + 1e-9 >= min, pct = Math.min(100, (got / min) * 100);
      return '<li class="pl-pbar' + (ok ? " is-ok" : "") + (extra || "") + '" data-bar="' + id + '"><p><span>' + (ok ? icon("check") : "") + esc(label) + "</span><strong>" + fmt(got) + " / " + fmt(min) + "</strong></p>" +
        '<div class="pl-track" role="img" aria-label="' + esc(label + ": " + fmt(got) + " / " + fmt(min)) + '"><span style="width:' + pct + '%"></span></div></li>';
    };
    const areas = AREA_ORDER.filter((a) => dip.areas[a]).map((a) => bar("a-" + a, L(D.areas[a]) + (a === "lang" ? " " + t("planner.rSameLang") : ""), a === "lang" ? langCredits() : areaCredits(a), dip.areas[a])).join("") +
      bar("a-jrotc", "JROTC", areaCredits("jrotc") + (S.done.includes("lead1") ? 1 : 0), 1);
    const hon = Object.entries(dip.honors || {}).map(([a, min]) => bar("h-" + a, t("planner.honorsIn", { area: L(D.areas[a]) }), honorsCredits(a), min, " is-hon")).join("");
    const must = list.filter((x) => !/^(area-|hon-|total$|engyear$)/.test(x.id));
    const stIc = { ok: "check", warn: "alert-triangle", miss: "x" }, stTx = { ok: t("planner.stOk"), warn: t("planner.stWarn"), miss: t("planner.stMiss") };
    const chips = '<ul class="pl-chips">' + list.filter((x) => x.id === "engyear").concat(must).map((x) =>
      '<li class="pl-chip pl-st-' + x.st + '">' + icon(stIc[x.st]) + '<span class="visually-hidden">' + esc(stTx[x.st]) + ": </span><span>" + esc(x.label) + "</span></li>").join("") + "</ul>";
    const full = '<ul class="pl-checklist">' + list.map((x) =>
      '<li class="pl-st-' + x.st + '"><span class="pl-st-ic">' + icon(stIc[x.st]) + '<span class="visually-hidden">' + esc(stTx[x.st]) + ": </span></span>" +
      '<div><span class="pl-ck-label">' + esc(x.label) + "</span>" + (x.detail ? '<span class="pl-ck-detail">' + esc(x.detail) + "</span>" : "") +
      (x.mixed ? api.mixedBox(mixed[x.mixed], x.mixed) : "") + "</div></li>").join("") + "</ul>";
    return '<div class="pl-score">' +
        '<div class="pl-score-main"><span class="pl-score-n">' + fmt(tot) + "<small>/" + D.total + "</small></span><span>" + esc(t("planner.sumCredits")) + "</span></div>" +
        '<div class="pl-score-main"><span class="pl-score-n">' + met + "<small>/" + list.length + "</small></span><span>" + esc(t("planner.sumMet")) + "</span></div>" +
      "</div>" +
      '<ul class="pl-pbars">' + bar("total", t("planner.toward25"), tot, D.total, " is-total") + "</ul>" +
      '<h4 class="pl-h4">' + esc(t("planner.areasTitle")) + '</h4><ul class="pl-pbars">' + areas + "</ul>" +
      (hon ? '<h4 class="pl-h4">' + esc(t("planner.honorsTitle")) + '</h4><ul class="pl-pbars">' + hon + "</ul>" +
        '<label class="pl-check"><input type="checkbox" id="pl-colhon"' + (S.colHon ? " checked" : "") + "> <span>" + esc(t("planner.colHon")) + "</span></label>" : "") +
      '<h4 class="pl-h4">' + esc(t("planner.mustTitle")) + "</h4>" + chips +
      '<p class="pl-gpa">' + icon("info-circle") + "<span>" + esc(t("planner.gpaLine", { gpa: dip.gpa })) + "</span></p>" +
      '<details class="pl-fold" id="pl-fulllist"><summary><span>' + icon("list-check") + esc(t("planner.detailsTitle")) + "</span>" + icon("chevron-right", "ess-chev") + "</summary>" + full +
        (dip.honors ? '<p class="pl-t-note small">' + icon("info-circle") + "<span>" + esc(t("planner.colHonNote")) + "</span></p>" : "") + "</details>";
  }
  function hudHtml() {
    const { t, esc } = api, list = checklist(), tot = totalCredits();
    const met = list.filter((x) => x.st === "ok").length;
    return '<a class="pl-hud" href="#planner/progress">' +
      '<span class="pl-hud-n"><strong>' + fmt(tot) + "</strong>/" + D.total + " cr</span>" +
      '<span class="pl-hud-track" aria-hidden="true"><span style="width:' + Math.min(100, (tot / D.total) * 100) + '%"></span></span>' +
      '<span class="pl-hud-n"><strong>' + met + "</strong>/" + list.length + " " + esc(t("planner.hudReq")) + "</span>" +
      '<span class="visually-hidden">' + esc(t("planner.hudSee")) + "</span></a>";
  }

  /* ---------- Tools (folded) ---------- */
  function priorHtml() {
    const { t, L, esc } = api, dip = D.diplomas[S.dip];
    const rows = AREA_ORDER.concat(["other"]).map((a) => '<label class="pl-prior-row"><span>' + esc(a === "other" ? t("planner.otherCredits") : L(D.areas[a])) + "</span>" +
      '<input type="number" inputmode="decimal" min="0" max="20" step="0.5" class="pl-prior" data-prior="' + a + '" value="' + (S.prior[a] || "") + '" aria-label="' + esc(t("planner.priorFor", { area: a === "other" ? t("planner.otherCredits") : L(D.areas[a]) })) + '"></label>').join("");
    return '<p class="pl-t-note small">' + api.icon("info-circle") + "<span>" + esc(t("planner.priorNote")) + "</span></p>" +
      '<div class="pl-prior-grid">' + rows + "</div>" +
      '<label class="pl-prior-row pl-seasons"><span>' + esc(t("planner.seasons")) + '</span><select id="pl-seasons">' + [0, 1, 2].map((n) => "<option" + (Number(S.seasons) === n ? " selected" : "") + ">" + n + "</option>").join("") + "</select></label>" +
      '<p class="pl-where-h">' + esc(t("planner.beforeTitle")) + '</p><p class="pl-t-note small">' + esc(t("planner.beforeLead")) + "</p>" +
      '<div class="pl-done-grid">' + PRIOR_COURSES.map((id) =>
        '<label class="pl-check"><input type="checkbox" data-done="' + id + '"' + (S.done.includes(id) ? " checked" : "") + '> <span lang="en">' + esc(byId[id].n) + "</span></label>").join("") + "</div>" +
      (dip ? "" : "");
  }
  const fold = (id, ic, title, body, cls) => '<details class="card pl-fold' + (cls ? " " + cls : "") + '" id="' + id + '"><summary><span>' + api.icon(ic) + api.esc(title) + "</span>" + api.icon("chevron-right", "ess-chev") + "</summary>" + body + "</details>";

  /* ---------- Picker and course dialog ---------- */
  let dlg = null, dlgReturn = null;
  function openDialog(html, label) {
    dlg.innerHTML = html;
    dlg.setAttribute("aria-label", label);
    dlgReturn = document.activeElement;
    if (!dlg.open) { if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", ""); }
    const first = dlg.querySelector("[data-autofocus]") || dlg.querySelector("button");
    if (first) first.focus();
  }
  function closeDialog() { if (dlg.open) dlg.close(); }

  /* Explanation of a course: Spanish summary (with the guide's original text folded) or the guide's English text */
  function descHtml(c) {
    if (!c.d) return "";
    return '<p class="pl-desc">' + api.esc(api.lang === "es" && c.d.es ? c.d.es : c.d.en) + "</p>" +
      '<p class="pl-desc-src">' + api.esc(api.t("planner.descSrc")) + "</p>";
  }
  const AREA_LIST = () => [...new Set(D.courses.map((c) => c.a))];

  function pickerHtml() {
    const { t, L, esc, icon } = api, [g, s, per] = F.cell;
    const fold = (x) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const q = fold(F.pq.trim());
    // Guide's path for this grade, unless the class or one of its listed alternatives is already planned
    const rec = new Set((D.route[String(g)] || []).map((e) => e.split(":")[0])
      .filter((id) => !(D.swap[id] || []).some((opt) => opt.split("+").some((x) => S.plan.some((q) => q.id === x)))));
    const fits = [];
    let hiddenN = 0, otherN = 0;
    D.courses.forEach((c) => {
      const f = fit(c, g, s, per);
      if (f.no) { hiddenN++; return; }
      if (q && !fold(c.n + " " + L(D.areas[c.a]) + " " + (c.d ? c.d.es + " " + c.d.en : "")).includes(q)) return;
      if (!F.other && !c.g.includes(g)) { otherN++; return; }
      fits.push({ c, f });
    });
    const item = ({ c, f }, pfx) => {
      const miss = prereqMissing({ id: c.id, g, s: f.s, p: f.p });
      const off = !c.g.includes(g);
      const note = [];
      if (f.s === "y") note.push(t("planner.fullYear"));
      if (f.s === "m") note.push(t("planner.midShort"));
      if (f.p === 0) note.push(t("planner.noPeriod"));
      const open = F.openC === pfx + c.id;
      return '<li class="pl-pi' + (off || miss.length ? " is-caution" : "") + '">' +
        '<div class="pl-pi-row">' +
          '<button type="button" class="pl-pi-toggle" data-info="' + pfx + c.id + '" aria-expanded="' + open + '" aria-controls="pl-pi-' + pfx + c.id + '">' +
            '<span class="pl-pick-top"><span class="pl-pick-name" lang="en">' + esc(c.n) + "</span>" + lvBadge(c) + '<span class="pl-b">' + esc(c.nocr ? t("planner.noCredit") : c.cr + " cr") + "</span></span>" +
            (note.length ? '<span class="pl-pick-sub">' + esc(note.join(" · ")) + "</span>" : "") +
            (miss.length ? '<span class="pl-pick-warn">' + icon("alert-triangle") + esc(t("planner.needs", { c: miss.join(", ") })) + "</span>" : "") +
            (off ? '<span class="pl-pick-warn">' + icon("alert-triangle") + esc(t("planner.offGradeShort", { g: c.g.map(gradeName).join(", ") })) + "</span>" : "") +
            '<span class="pl-pi-more">' + esc(t(open ? "planner.lessInfo" : "planner.moreInfo")) + icon("chevron-down", "pl-pi-chev") + "</span>" +
          "</button>" +
          likeBtn(c) +
          '<button type="button" class="pl-pi-add" data-pick="' + c.id + '" aria-label="' + esc(t("planner.addThis", { c: c.n })) + '">' + icon("plus") + "<span>" + esc(t("planner.addShort")) + "</span></button>" +
        "</div>" +
        '<div class="pl-pi-body" id="pl-pi-' + pfx + c.id + '"' + (open ? "" : " hidden") + ">" + descHtml(c) + badgeRow(c) + courseFacts(c) + "</div>" +
      "</li>";
    };
    pickItem = item; lastFits = fits;
    const recList = q ? [] : fits.filter((x) => rec.has(x.c.id));
    let groups = "";
    if (recList.length) groups += '<section class="pl-rec"><h3 class="pl-pick-h">' + icon("route") + esc(t("planner.pickRec", { g: gradeName(g) })) + '</h3><ul class="pl-picks">' + recList.map((x) => item(x, "r-")).join("") + "</ul></section>";
    AREA_LIST().forEach((a) => {
      const inA = byLike(fits.filter((x) => x.c.a === a), (x) => x.c);
      if (!inA.length) return;
      const open = !!q || F.openCats.has(a);
      groups += '<details class="pl-cat pl-a-' + a + '" data-cat="' + a + '"' + (open ? " open" : "") + ">" +
        '<summary><span class="pl-cat-dot" aria-hidden="true"></span><span class="pl-cat-name">' + esc(L(D.areas[a])) + '</span><span class="pl-cat-n">' + inA.length + "</span>" + icon("chevron-down", "pl-cat-chev") + "</summary>" +
        '<ul class="pl-picks">' + inA.map((x) => item(x, "")).join("") + "</ul></details>";
    });
    if (!fits.length) groups = '<p class="pl-t-note">' + esc(t("planner.pickNone")) + "</p>";
    groups += '<section class="pl-likes" id="pl-likes">' + likesHtml(fits) + "</section>";
    return '<div class="pl-dlg-head"><div><p class="pl-dlg-kicker">' + esc(t("planner.pickWhere", { g: gradeName(g), s, n: per })) + "</p>" +
        '<h2 class="pl-dlg-title">' + esc(t("planner.pickTitle")) + "</h2></div>" +
        '<button type="button" class="pl-dlg-x" data-close aria-label="' + esc(t("planner.close")) + '">' + icon("x") + "</button></div>" +
      '<div class="pl-dlg-tools">' +
        '<label class="pl-pick-search"><span class="visually-hidden">' + esc(t("planner.search")) + "</span>" + icon("search") + '<input type="search" id="pl-pq" autocomplete="off" placeholder="' + esc(t("planner.search")) + '" value="' + esc(F.pq) + '"></label>' +
        '<label class="pl-check pl-other"><input type="checkbox" id="pl-other"' + (F.other ? " checked" : "") + "> <span>" + esc(t("planner.showOther")) + "</span></label>" +
      "</div>" +
      '<div class="pl-dlg-body" id="pl-pick-list"><p class="pl-pick-lead">' + esc(t("planner.pickLead")) + "</p>" + groups +
        (!F.other && otherN ? '<p class="pl-t-note small">' + icon("info-circle") + "<span>" + esc(t("planner.otherHidden", { n: otherN })) + "</span></p>" : "") +
        '<p class="pl-t-note small">' + icon("info-circle") + "<span>" + esc(t("planner.pickHidden", { n: hiddenN })) + "</span></p></div>";
  }
  // "Your likes" at the end of the picker: liked classes that fit this square
  function likesHtml(fits) {
    const { t, esc, icon } = api;
    const here = fits.filter((x) => likes.has(x.c.id));
    const away = likes.size - here.length;
    return '<h3 class="pl-pick-h">' + icon("heart") + esc(t("planner.likesTitle")) + '<span class="pl-cat-n">' + likes.size + "</span></h3>" +
      (here.length ? '<ul class="pl-picks">' + here.map((x) => pickItem(x, "l-")).join("") + "</ul>" : "") +
      (!likes.size ? '<p class="pl-t-note small">' + icon("info-circle") + "<span>" + esc(t("planner.likesEmpty")) + "</span></p>" : "") +
      (away > 0 ? '<p class="pl-t-note small">' + icon("info-circle") + "<span>" + esc(t("planner.likesAway", { n: away })) + "</span></p>" : "");
  }
  let pickItem = null, lastFits = [];
  function refreshPicker() {
    const body = dlg.querySelector("#pl-pick-list");
    if (!body) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = pickerHtml();
    body.innerHTML = tmp.querySelector("#pl-pick-list").innerHTML;
  }
  function openPicker(g, s, per) {
    F.cell = [g, s, per]; F.pq = ""; F.other = false; F.openCats = new Set(); F.openC = "";
    openDialog(pickerHtml(), api.t("planner.pickTitle"));
    const inp = dlg.querySelector("#pl-pq");
    if (inp && !window.matchMedia("(pointer: coarse)").matches) inp.focus();
  }

  function courseDlgHtml(q) {
    const { t, L, esc, icon } = api, c = byId[q.id], w = warnings(q);
    const swaps = (D.swap[q.id] || []).filter((opt) => opt.split("+").every((id) => !S.plan.some((x) => x.id === id)));
    const where = q.s === "y" ? t("planner.yearLabel", { g: gradeName(q.g) }) : q.s === "m" ? t("planner.midLabel", { g: gradeName(q.g) }) : semName(q.g, q.s);
    return '<div class="pl-dlg-head"><div><p class="pl-dlg-kicker">' + esc(L(D.areas[c.a])) + " · " + esc(where) + (q.p ? " · " + esc(t("planner.classN", { n: q.p })) : "") + "</p>" +
        '<h2 class="pl-dlg-title" lang="en">' + esc(c.n) + "</h2></div>" +
        '<button type="button" class="pl-dlg-x" data-close aria-label="' + esc(t("planner.close")) + '">' + icon("x") + "</button></div>" +
      '<div class="pl-dlg-body">' + badgeRow(c) +
        (w.length ? '<ul class="pl-warn">' + w.map((x) => '<li class="pl-w-' + x.k + '">' + icon(x.k === "fee" ? "coin" : x.k === "info" ? "info-circle" : "alert-triangle") + "<span>" + esc(x.text) + "</span></li>").join("") + "</ul>" : "") +
        courseFacts(c) +
        (swaps.length ? '<p class="pl-where-h">' + esc(t("planner.swapTo")) + '</p><div class="pl-swap">' + swaps.map((opt) =>
          '<button type="button" class="pl-swap-btn" data-swap="' + opt + '" lang="en">' + icon("arrows-exchange") + esc(opt.split("+").map((id) => byId[id].n).join(" + ")) + "</button>").join("") + "</div>" : "") +
        '<div class="pl-dlg-actions">' +
          (q.p ? '<button type="button" class="btn btn-small" data-change>' + icon("arrows-exchange") + esc(t("planner.change")) + "</button>" : "") +
          '<button type="button" class="btn btn-small pl-danger" data-remove>' + icon("trash") + esc(t("planner.removeBtn")) + "</button>" +
        "</div></div>";
  }
  let current = null; // placement shown in the course dialog
  function openCourse(q) {
    current = q;
    openDialog(courseDlgHtml(q), byId[q.id].n);
  }

  /* ---------- Toast ---------- */
  function status(msg, good) {
    const el = root.querySelector("#pl-toast");
    el.innerHTML = (good ? api.icon("check") : "") + "<span>" + api.esc(msg) + "</span>";
    el.classList.toggle("is-good", !!good);
    el.classList.add("is-on");
    clearTimeout(status.tm);
    status.tm = setTimeout(() => { el.classList.remove("is-on"); }, 3800);
  }

  /* ---------- Catalog by category (read only) ---------- */
  function catalogHtml() {
    const { t, L, esc, icon } = api;
    return '<div class="pl-catalog-menu">' + AREA_LIST().map((a) => {
      const list = byLike(D.courses.filter((c) => c.a === a), (c) => c);
      return '<details class="pl-cat pl-a-' + a + '" id="planner-cat-' + a + '">' +
        '<summary><span class="pl-cat-dot" aria-hidden="true"></span><span class="pl-cat-name">' + esc(L(D.areas[a])) + '</span><span class="pl-cat-n">' + list.length + "</span>" + icon("chevron-down", "pl-cat-chev") + "</summary>" +
        '<ul class="pl-cat-list">' + list.map((c) =>
          '<li class="pl-cat-item">' + likeBtn(c) + '<details class="pl-course-d" id="planner-c-' + c.id + '" data-search data-search-title="' + esc(c.n) + '" data-search-extra="' + esc(L(D.areas[c.a]) + " " + (c.d ? (api.lang === "es" ? c.d.es : c.d.en) : "")) + '">' +
            '<summary><span class="pl-pick-name" lang="en">' + esc(c.n) + "</span>" + lvBadge(c) +
              '<span class="pl-b">' + esc(c.nocr ? t("planner.noCredit") : c.cr + " cr") + "</span>" + icon("chevron-down", "pl-cat-chev") + "</summary>" +
            '<div class="pl-course-body">' + descHtml(c) + badgeRow(c) + courseFacts(c) + "</div></details></li>").join("") +
        "</ul></details>";
    }).join("") + "</div>";
  }

  /* ---------- Section ---------- */
  renderers.planner = async function () {
    const { t, esc, icon, sectionHead, srcTag, mixedBox, loadJSON } = api;
    [D, mixed] = await Promise.all([loadJSON("data/courses.json"), loadJSON("data/mixed.json")]);
    byId = {};
    D.courses.forEach((c) => { byId[c.id] = c; });
    S = load();
    loadLikes();
    S.plan = fixPeriods(S.plan);
    F.year = 0;

    const whereBody = "<p>" + esc(t("planner.whereSame")) + "</p>" +
      '<p class="pl-where-h">' + esc(t("planner.whereLostTitle")) + "</p><ul>" + ["whereLost1", "whereLost2", "whereLost3"].map((k) => "<li>" + esc(t("planner." + k)) + "</li>").join("") + "</ul>" +
      '<p class="pl-where-h">' + esc(t("planner.whereKeepTitle")) + "</p><p>" + esc(t("planner.whereKeep")) + "</p><ul>" + ["whereKeep1", "whereKeep2", "whereKeep3"].map((k) => "<li>" + esc(t("planner." + k)) + "</li>").join("") + "</ul>" +
      '<p class="pl-t-note small">' + icon("info-circle") + "<span>" + esc(t("planner.whereAgain")) + "</span></p>";
    const shareBody =
      '<p class="pl-link-lead">' + icon("lock") + "<span>" + esc(t("planner.linkLead")) + "</span></p>" +
      '<label class="pl-link-field"><span>' + esc(t("planner.linkLabel")) + '</span><input type="text" id="pl-link-url" readonly></label>' +
      '<div class="pl-actions">' +
        '<button type="button" class="btn btn-small btn-solid" id="pl-link-copy">' + icon("copy") + esc(t("planner.linkCopy")) + "</button>" +
        '<button type="button" class="btn btn-small" id="pl-link-share" hidden>' + icon("share") + esc(t("planner.linkShare")) + "</button>" +
        '<button type="button" class="btn btn-small" id="pl-copy">' + icon("copy") + esc(t("planner.copy")) + "</button>" +
      "</div>" +
      '<p class="pl-t-note small">' + icon("info-circle") + "<span>" + esc(t("planner.linkNote")) + "</span></p>" +
      '<h4 class="pl-h4" id="planner-where">' + icon("device-floppy") + esc(t("planner.whereTitle")) + "</h4>" + whereBody;
    const notesBody = '<ul class="pl-notes-list">' + ["n1", "n2", "n3", "n4", "n5", "n6"].map((k) => "<li data-search>" + esc(t("planner." + k)) + "</li>").join("") + "</ul>" +
      srcTag(D.src + " (p.2–3, department pages)") + mixedBox(mixed["honors-diplomas"], "honors-diplomas");

    return '<div class="section-inner">' + sectionHead("planner", t("planner.label"), t("planner.lead")) +
      '<p class="notice" role="note">' + icon("alert-triangle") + "<span>" + esc(t("planner.disclaimer")) + "</span></p>" +
      '<div id="pl-import" class="pl-import card" role="region" aria-labelledby="pl-import-h" hidden></div>' +
      '<div id="pl-settings-wrap">' + settingsHtml() + "</div>" +
      '<div class="pl-game">' +
        '<div class="pl-play">' +
          '<div id="pl-hud-wrap" class="pl-hud-wrap"></div>' +
          '<div class="pl-play-head"><h3 id="planner-schedule">' + icon("calendar-event") + esc(t("planner.boardTitle")) + "</h3>" +
            '<div class="pl-actions">' +
              '<button type="button" class="btn btn-small btn-solid" id="pl-route">' + icon("route") + esc(t("planner.route")) + "</button>" +
              '<button type="button" class="btn btn-small" id="pl-clear">' + icon("trash") + esc(t("planner.clear")) + "</button>" +
            "</div></div>" +
          '<p class="pl-hint">' + icon("hand-click") + "<span>" + esc(t("planner.boardHint")) + "</span></p>" +
          '<div id="pl-board"></div>' +
          srcTag("Academic Guide · Student Handbook (p.7) · Daily Schedule") +
        "</div>" +
        '<aside class="pl-side card" aria-labelledby="planner-progress"><h3 id="planner-progress">' + icon("trophy") + esc(t("planner.progressTitle")) + '</h3><div id="pl-progress"></div></aside>' +
      "</div>" +
      '<h3 id="planner-catalog">' + esc(t("planner.catalogTitle")) + "</h3>" +
      '<p class="lead-sm">' + esc(t("planner.catalogLead")) + "</p>" + catalogHtml() + srcTag(D.src) +
      '<h3 id="planner-tools">' + icon("tool") + esc(t("planner.moreTitle")) + "</h3>" +
      fold("planner-share", "link", t("planner.shareTitle"), shareBody) +
      fold("planner-before", "history", t("planner.priorTitle"), '<div id="pl-prior"></div>') +

      fold("planner-notes", "info-circle", t("planner.notesTitle"), notesBody) +
      '<dialog class="pl-dialog" id="pl-dialog"></dialog>' +
      '<div class="pl-toast" id="pl-toast" role="status" aria-live="polite"></div>' +
    "</div>";
  };

  /* ---------- Updates ---------- */
  let lastOk = null;
  function refresh(opts) {
    if (!root) return;
    const ys = years();
    if (!ys.includes(F.year)) F.year = ys.find((g) => yearStats(g).used < yearStats(g).max) || ys[0];
    root.querySelector("#pl-board").innerHTML = boardHtml();
    const prog = root.querySelector("#pl-progress");
    const old = {};
    prog.querySelectorAll("[data-bar] .pl-track span").forEach((s) => { old[s.closest("[data-bar]").dataset.bar] = s.style.width; });
    const fullOpen = prog.querySelector("#pl-fulllist") && prog.querySelector("#pl-fulllist").open;
    prog.innerHTML = progressHtml();
    if (fullOpen) prog.querySelector("#pl-fulllist").open = true;
    if (!reduced()) { // animate bars from their old width
      prog.querySelectorAll("[data-bar] .pl-track span").forEach((s) => {
        const k = s.closest("[data-bar]").dataset.bar;
        if (old[k] === undefined || old[k] === s.style.width) return;
        const to = s.style.width;
        s.style.width = old[k];
        requestAnimationFrame(() => requestAnimationFrame(() => { s.style.width = to; }));
      });
    }
    root.querySelector("#pl-hud-wrap").innerHTML = hudHtml();
    const pr = root.querySelector("#pl-prior");
    if (!pr.contains(document.activeElement)) pr.innerHTML = priorHtml();
    const linkUrl = root.querySelector("#pl-link-url");
    if (linkUrl) linkUrl.value = shareUrl();
    // Newly met requirements
    const okNow = new Set(checklist().filter((x) => x.st === "ok").map((x) => x.id));
    if (lastOk && opts && opts.celebrate) {
      const fresh = checklist().filter((x) => x.st === "ok" && !lastOk.has(x.id) && x.id !== "total");
      if (fresh.length) status(api.t("planner.toastDone", { r: fresh.map((x) => x.label).join(" · ") }), true);
      fresh.forEach((x) => {
        const m = x.id.match(/^(area|hon)-(.+)$/);
        const el = m && prog.querySelector('[data-bar="' + (m[1] === "area" ? "a-" : "h-") + m[2] + '"]');
        if (el && !reduced()) el.classList.add("is-pop");
      });
    }
    lastOk = okNow;
  }
  function pop(q) {
    if (reduced() || !q) return;
    const sel = q.p ? '[data-cell="' + q.g + "|" + (q.s === "y" ? 1 : q.s === "m" ? 2 : q.s) + "|" + q.p + '"]' : '[data-extra="' + q.id + '"]';
    const el = root.querySelector(sel);
    if (el) el.classList.add("is-pop");
  }
  function focusCell(g, s, per) {
    const el = root.querySelector('[data-cell="' + g + "|" + s + "|" + per + '"]') || root.querySelector('[data-cell="' + g + "|1|" + per + '"]');
    if (el) el.focus({ preventScroll: true });
  }

  function loadRoute() {
    if (S.plan.length && !window.confirm(api.t("planner.confirmReplace"))) return;
    S.plan = [];
    years().forEach((g) => {
      (D.route[String(g)] || []).forEach((entry) => {
        const [id, sem] = entry.split(":");
        if (S.done.includes(id)) return;
        placeBest(id, g, sem ? Number(sem) : null);
      });
    });
    save();
    refresh({ celebrate: true });
    status(api.t("planner.routeDone"), true);
  }

  function planText() {
    const { t, L } = api;
    const lines = [t("planner.copyTitle"), "Class of " + S.cls + " · " + L(D.diplomas[S.dip].name), ""];
    semesters().forEach((x) => {
      const items = S.plan.filter((p) => covers(p, x.g, x.s)).sort((a, b) => (a.p || 99) - (b.p || 99));
      lines.push(semName(x.g, x.s) + " (" + schoolYear(x.g) + "):");
      if (!items.length) lines.push("  —");
      items.forEach((p) => {
        const c = byId[p.id];
        lines.push("  " + (p.p ? p.p + "." : "•") + " " + c.n + " (" + (p.s === "y" ? t("planner.fullYear") : p.s === "m" ? t("planner.midShort") : t("planner.semShort", { s: p.s })) + ", " + credit(p) + " cr)");
      });
    });
    lines.push("", t("planner.sumCredits") + ": " + fmt(totalCredits()) + " / " + D.total);
    const miss = checklist().filter((x) => x.st !== "ok");
    lines.push("", t("planner.copyMissing") + ":");
    if (!miss.length) lines.push("  " + t("planner.copyNone"));
    miss.forEach((x) => lines.push("  " + (x.st === "warn" ? "?" : "✗") + " " + x.label + (x.detail ? " — " + x.detail : "")));
    lines.push("", t("planner.disclaimer"), t("disclaimer"));
    return lines.join("\n");
  }

  function showCatalogCourse() {
    const m = location.hash.match(/^#planner\/(planner-c-[\w-]+|c-[\w-]+)/);
    if (!m) return;
    const card = root.querySelector("#" + (m[1].startsWith("planner-") ? m[1] : "planner-" + m[1]));
    if (!card) return;
    const cat = card.closest(".pl-cat");
    if (cat) cat.open = true;
    card.open = true;
    requestAnimationFrame(() => card.scrollIntoView({ block: "start" }));
  }

  function onDialogClose() {
    current = null;
    if (F.restore) { S.plan.push(F.restore); F.restore = null; refresh(); }
    if (dlgReturn && dlgReturn.isConnected && dlgReturn.focus) dlgReturn.focus();
    dlgReturn = null;
  }

  renderers.planner.after = function (el) {
    root = el;
    dlg = el.querySelector("#pl-dialog");
    lastOk = null;
    dlg.addEventListener("close", onDialogClose);
    refresh();
    checkShared();
    showCatalogCourse();
    if (el.dataset.wired) return;
    el.dataset.wired = "1";

    el.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (e.target === dlg) { closeDialog(); return; } // click on the backdrop
      if (!b || !el.contains(b)) return;
      const inDlg = dlg.contains(b);

      if (b.dataset.year) { F.year = Number(b.dataset.year); refresh(); root.querySelector('[data-year="' + F.year + '"]').focus(); return; }
      if (b.dataset.cell && !inDlg) {
        const [g, s, per] = b.dataset.cell.split("|").map(Number);
        if (b.classList.contains("is-empty")) openPicker(g, s, per);
        else {
          const q = b.dataset.extra ? S.plan.find((x) => x.id === b.dataset.extra && x.g === g && x.p === 0) : at(g, s, per);
          if (q) openCourse(q);
        }
        return;
      }
      if (b.dataset.like) {
        const id = b.dataset.like, on = !likes.has(id);
        if (on) likes.add(id); else likes.delete(id);
        api.store.set(LIKES, [...likes]);
        el.querySelectorAll('[data-like="' + id + '"]').forEach((x) => x.setAttribute("aria-pressed", String(on)));
        const box = dlg.querySelector("#pl-likes");
        if (box && dlg.open && F.cell) box.innerHTML = likesHtml(lastFits);
        if (!b.isConnected) { const again = el.querySelector('[data-like="' + id + '"]'); if (again) again.focus(); }
        status(api.t(on ? "planner.liked" : "planner.unliked", { c: byId[id].n }), on);
        return;
      }
      if (inDlg) {
        if (b.hasAttribute("data-close")) { closeDialog(); return; }
        if (b.dataset.info) {
          const body = dlg.querySelector("#pl-pi-" + b.dataset.info), open = body.hidden;
          dlg.querySelectorAll(".pl-pi-body").forEach((x) => { x.hidden = true; });
          dlg.querySelectorAll("[data-info]").forEach((x) => {
            x.setAttribute("aria-expanded", "false");
            x.querySelector(".pl-pi-more").firstChild.textContent = api.t("planner.moreInfo");
          });
          body.hidden = !open;
          b.setAttribute("aria-expanded", String(open));
          b.querySelector(".pl-pi-more").firstChild.textContent = api.t(open ? "planner.lessInfo" : "planner.moreInfo");
          F.openC = open ? b.dataset.info : "";
          return;
        }
        if (b.dataset.pick) {
          const [g, s, per] = F.cell, c = byId[b.dataset.pick], f = fit(c, g, s, per);
          if (f.no) return;
          F.restore = null;
          const q = place(c.id, g, f.s, f.p);
          dlgReturn = null;
          closeDialog();
          refresh({ celebrate: true });
          pop(q);
          if (!root.querySelector("#pl-toast").classList.contains("is-good")) status(api.t("planner.added", { c: c.n }));
          focusCell(g, s, per);
          return;
        }
        if (b.hasAttribute("data-remove") && current) {
          const q = current, c = byId[q.id];
          S.plan.splice(S.plan.indexOf(q), 1);
          save();
          dlgReturn = null;
          closeDialog();
          refresh();
          status(api.t("planner.removed", { c: c.n }));
          if (q.p) focusCell(q.g, q.s === "m" ? 2 : q.s === "y" ? 1 : q.s, q.p);
          return;
        }
        if (b.hasAttribute("data-change") && current) {
          const q = current;
          S.plan.splice(S.plan.indexOf(q), 1);
          refresh();
          openPicker(q.g, q.s === "m" ? 2 : q.s === "y" ? 1 : q.s, q.p);
          F.restore = q; // put it back if the picker is closed without choosing
          return;
        }
        if (b.dataset.swap && current) {
          const q = current, parts = b.dataset.swap.split("+");
          S.plan.splice(S.plan.indexOf(q), 1);
          const placed = parts.map((pid, i) => placeBest(pid, q.g, parts.length > 1 ? i + 1 : q.s === 2 ? 2 : 1, q.p || null)).filter(Boolean);
          save();
          dlgReturn = null;
          closeDialog();
          refresh({ celebrate: true });
          placed.forEach(pop);
          status(api.t("planner.swapped", { c: parts.map((x) => byId[x].n).join(" + ") }), true);
          if (placed[0] && placed[0].p) focusCell(placed[0].g, placed[0].s === "m" ? 2 : placed[0].s === "y" ? 1 : placed[0].s, placed[0].p);
          return;
        }
        return;
      }
      if (b.id === "pl-link-copy") {
        const url = shareUrl();
        root.querySelector("#pl-link-url").value = url;
        copyText(url).then((ok) => status(api.t(ok ? "planner.linkCopied" : "planner.copyFail"), ok));
      } else if (b.id === "pl-link-share") {
        navigator.share({ title: api.t("planner.copyTitle"), url: shareUrl() }).catch(() => {});
      } else if (b.id === "pl-import-yes" && pending) {
        S = pending;
        save();
        closeImport();
        root.querySelector("#pl-settings-wrap").innerHTML = settingsHtml();
        F.year = 0;
        lastOk = null;
        refresh();
        status(api.t("planner.importDone"), true);
        const h = root.querySelector("#planner-schedule");
        h.setAttribute("tabindex", "-1");
        h.scrollIntoView({ block: "start" });
        h.focus({ preventScroll: true });
      } else if (b.id === "pl-import-no") {
        closeImport();
        status(api.t("planner.importCanceled"));
      } else if (b.id === "pl-route") loadRoute();
      else if (b.id === "pl-copy") copyPlan();
      else if (b.id === "pl-clear") {
        if (!S.plan.length || window.confirm(api.t("planner.confirmClear"))) { S.plan = []; save(); refresh(); status(api.t("planner.cleared")); }
      }
    });

    el.addEventListener("toggle", (e) => {
      const cat = e.target.dataset && e.target.dataset.cat;
      if (cat && dlg.contains(e.target) && !F.pq.trim()) { if (e.target.open) F.openCats.add(cat); else F.openCats.delete(cat); }
      if (e.target.id === "planner-share" && e.target.open) {
        root.querySelector("#pl-link-url").value = shareUrl();
        root.querySelector("#pl-link-share").hidden = !navigator.share;
      }
    }, true);

    el.addEventListener("change", (e) => {
      const x = e.target;
      if (x.id === "pl-cls") { S.cls = Number(x.value); save(); refresh(); }
      else if (x.id === "pl-dip") { S.dip = x.value; save(); lastOk = null; refresh(); }
      else if (x.id === "pl-seasons") { S.seasons = Number(x.value); save(); refresh({ celebrate: true }); }
      else if (x.id === "pl-start") {
        S.start = x.value;
        const before = S.plan.length;
        S.plan = S.plan.filter((p) => semesters().some((q) => covers(p, q.g, q.s)) && (p.s !== "y" || inPlan(p.g, 1)));
        const dropped = before - S.plan.length;
        save(); refresh();
        if (dropped) status(api.t("planner.droppedN", { n: dropped }));
      } else if (x.id === "pl-colhon") { S.colHon = x.checked; save(); refresh({ celebrate: true }); root.querySelector("#pl-colhon").focus(); }
      else if (x.dataset.done) {
        const id = x.dataset.done;
        S.done = S.done.filter((d) => d !== id);
        if (x.checked) S.done.push(id);
        save(); refresh({ celebrate: true });
      } else if (x.classList.contains("pl-prior")) {
        const v = parseFloat(x.value);
        if (isFinite(v) && v > 0) S.prior[x.dataset.prior] = Math.min(20, Math.round(v * 4) / 4); else delete S.prior[x.dataset.prior];
        save(); refresh({ celebrate: true });
      }
    });
    el.addEventListener("input", (e) => { if (e.target.id === "pl-pq") { F.pq = e.target.value; refreshPicker(); } });
    el.addEventListener("change", (e) => { if (e.target.id === "pl-other") { F.other = e.target.checked; refreshPicker(); } });

    window.addEventListener("hashchange", () => {
      if (location.hash.startsWith("#planner/" + SHARE)) { checkShared(); return; }
      showCatalogCourse();
    });
  };
})();
