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
        '<a class="hb-now" id="home-now" href="#schedule"><span class="hb-k">' + icon("clock") + esc(t("home.now.title")) + '</span><span class="hb-now-body"></span></a>' +
        '<div class="hb-count" id="home-count">' +
          '<div class="hb-count-top"><span class="hb-k">' + icon("hourglass") + esc(t("home.count.title")) + "</span>" +
            '<button type="button" class="hb-count-edit" id="home-count-edit" aria-haspopup="dialog">' + icon("pencil") + "<span>" + esc(t("home.count.change")) + "</span></button></div>" +
          '<a class="hb-count-link" href="#dates"><span class="hb-count-body"></span></a>' +
          '<span class="visually-hidden" id="home-count-live" aria-live="polite"></span>' +
        "</div>" +
        quick.map((q) =>
          '<a class="hb-tile hb-' + q.v + '" href="' + q.href + '"><strong>' + esc(t(q.title)) + "</strong><span>" + esc(t(q.sub)) + "</span>" +
          icon("arrow-up-right", "hb-arrow") + "</a>").join("") +
        stats.map((s) => '<div class="hb-stat"><span class="hb-stat-n">' + s.n + "</span><span>" + esc(t(s.k)) + "</span></div>").join("") +
      "</div>" +
      '<dialog class="cd-dialog" id="home-count-dlg" aria-labelledby="cd-title"></dialog>' +
      '<h2 class="hb-h2">' + esc(t("home.sectionsTitle")) + "</h2>" +
      '<ul class="hb-sections">' + tiles + "</ul>" +
    "</div>";
  };

  /* ---------- "Right now" and countdown: always in SJN time (US Central), updated every 20 s ---------- */
  const TZ = "America/Chicago";
  let timer = null, SCHED = null, DATES = null;

  function sjnClock() {
    const p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; });
    return { wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday), y: +p.year, mo: +p.month, d: +p.day, min: (+p.hour % 24) * 60 + +p.minute };
  }
  function toMin(str) {
    const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(str || "").trim());
    if (!m) return null;
    let h = +m[1] % 12; if (m[3].toUpperCase() === "PM") h += 12;
    return h * 60 + +m[2];
  }
  // A day's items as [{start, end, label, startTxt, endTxt}], times in minutes; ends at or after midnight become 1440+
  function dayItems(wd) {
    const day = SCHED.days.find((d) => d.js.includes(wd));
    if (!day) return [];
    let last = 0;
    const out = day.items.map((it) => {
      let st = toMin(it.start);
      if (st < last) st += 1440;
      last = st;
      let en = it.end ? toMin(it.end) : null;
      if (en !== null && en <= st) en += 1440;
      return { start: st, end: en, label: it.label, startTxt: it.start, endTxt: it.end };
    });
    // Merge items that start at the same time ("A + B")
    const merged = [];
    out.forEach((x) => {
      const prev = merged[merged.length - 1];
      if (prev && prev.start === x.start) { prev.labels.push(x.label); if (x.end !== null) { prev.end = x.end; prev.endTxt = x.endTxt; } }
      else merged.push(Object.assign({ labels: [x.label] }, x));
    });
    return merged;
  }
  function nowState(c) {
    const today = dayItems(c.wd), yest = dayItems((c.wd + 6) % 7), tomorrow = dayItems((c.wd + 1) % 7);
    // Still inside yesterday's last block (e.g. Saturday lights out at 12:00 AM)?
    const yl = yest[yest.length - 1];
    if (yl && yl.end && yl.end > 1440 && c.min < yl.end - 1440) return { cur: yl, endMin: yl.end - 1440, next: today[0] };
    let i = -1;
    today.forEach((x, k) => { if (x.start <= c.min) i = k; });
    if (i < 0) return { cur: yl ? Object.assign({}, yl, { night: true }) : null, endMin: today[0] ? today[0].start : null, next: today[0] };
    const cur = today[i], nxt = today[i + 1] || Object.assign({}, tomorrow[0] || {}, { tomorrow: true });
    const nxtStart = nxt.tomorrow ? (nxt.start != null ? nxt.start + 1440 : null) : nxt.start;
    if (cur.end !== null && c.min >= cur.end) return { gap: true, endMin: nxtStart, next: nxt };
    const endMin = cur.end !== null ? cur.end : nxtStart;
    return { cur, endMin, endTxt: cur.end !== null ? cur.endTxt : (nxt.tomorrow ? null : nxt.startTxt), next: nxt };
  }
  function left(n) {
    const t = api.t;
    if (n == null || n < 0) return "";
    return n >= 60 ? t("home.now.leftH", { h: Math.floor(n / 60), m: n % 60 }) : t("home.now.left", { n });
  }
  function paintNow(root) {
    const box = root.querySelector("#home-now .hb-now-body");
    if (!box || !SCHED) return;
    const { t, L, esc } = api, c = sjnClock(), st = nowState(c);
    const loc = api.lang === "es" ? "es-MX" : "en-US";
    let clock = new Intl.DateTimeFormat(loc, { timeZone: TZ, weekday: "long", hour: "numeric", minute: "2-digit" }).format(new Date());
    clock = clock.charAt(0).toUpperCase() + clock.slice(1);
    const name = st.gap ? t("home.now.between") : st.cur ? st.cur.labels.map(L).join(" + ") : "—";
    const until = st.endMin != null ? st.endMin : null;
    // progress through the current block (blocks can run past midnight)
    let from = st.cur ? st.cur.start : null, at = c.min;
    if (from != null && st.cur.night) from -= 1440;
    if (from != null && from >= 1440) { from -= 1440; }
    const pct = from != null && until != null && until > from ? Math.min(100, Math.max(0, ((at - from) / (until - from)) * 100)) : null;
    const nx = st.next && st.next.labels ? st.next : null;
    box.innerHTML =
      '<span class="hb-now-clock">' + esc(t("home.now.clock", { t: clock })) + "</span>" +
      '<strong class="hb-now-name">' + esc(name) + "</strong>" +
      (until != null ? '<span class="hb-now-left">' + esc(left(until - c.min)) + "</span>" : "") +
      (pct != null ? '<span class="hb-now-bar" aria-hidden="true"><span style="width:' + pct.toFixed(1) + '%"></span></span>' : "") +
      (nx ? '<span class="hb-now-next">' + esc(t(nx.tomorrow ? "home.now.nextTomorrow" : "home.now.next", { x: nx.labels.map(L).join(" + "), t: nx.startTxt })) + "</span>" : "") +
      '<span class="hb-now-note">' + esc(t("home.now.note")) + "</span>";
  }
  /* ---------- Countdown: the next date by default, or one the cadet picks (saved on this device) ---------- */
  const COUNT_KEY = "home.count";
  const RECOMMENDED = ["fallfam", "homecoming", "thanksgiving", "nov30", "exams1", "winter", "christmas", "breakends", "sem2", "midterm", "midwinter", "spring", "springends", "apr5", "springfam", "prom", "examsSr", "commencement", "examsUc", "awards"];
  const dayNum = (y, m, d) => Date.UTC(y, m - 1, d) / 86400000;
  const num = (s) => { const [y, m, d] = s.split("-").map(Number); return dayNum(y, m, d); };
  const todayNum = () => { const c = sjnClock(); return dayNum(c.y, c.mo, c.d); };
  function fmtDay(n, opts) {
    const loc = api.lang === "es" ? "es-MX" : "en-US";
    const s = new Intl.DateTimeFormat(loc, Object.assign({ timeZone: "UTC" }, opts)).format(new Date(n * 86400000));
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  // Dated events that have not ended yet, soonest first
  function upcoming() {
    const today = todayNum();
    return DATES.events.filter((e) => e.start).map((e) => ({ e, s: num(e.start), en: num(e.end || e.start) }))
      .filter((x) => x.en >= today).sort((a, b) => a.s - b.s || a.en - b.en);
  }
  function readChoice() {
    const c = api.store.get(COUNT_KEY, null);
    if (!c || typeof c !== "object") return { type: "auto" };
    if (c.type === "ev" && typeof c.id === "string") return c;
    if (c.type === "custom" && /^\d{4}-\d{2}-\d{2}$/.test(c.date)) return { type: "custom", date: c.date, name: String(c.name || "").slice(0, 40) };
    return { type: "auto" };
  }
  // What the card shows: {title, s, en, href, custom}
  function target() {
    const ch = readChoice(), list = upcoming();
    if (ch.type === "ev") {
      const x = list.find((y) => y.e.id === ch.id);
      if (x) return { title: api.L(x.e.title), s: x.s, en: x.en, href: "#dates/" + x.e.id };
    }
    if (ch.type === "custom") {
      const n = num(ch.date);
      return { title: ch.name || api.t("home.count.myDay"), s: n, en: n, href: "#dates", custom: true };
    }
    const x = list[0];
    return x ? { title: api.L(x.e.title), s: x.s, en: x.en, href: "#dates/" + x.e.id } : null;
  }
  function paintCount(root) {
    const box = root.querySelector("#home-count .hb-count-body");
    if (!box || !DATES) return;
    const { t, esc } = api, c = sjnClock(), today = todayNum();
    const tg = target();
    const link = root.querySelector("#home-count .hb-count-link");
    if (!tg) { box.innerHTML = '<span class="hb-count-none">' + esc(t("dates.noNext")) + "</span>"; return; }
    link.setAttribute("href", tg.href);
    const when = fmtDay(tg.s, { weekday: "short", month: "long", day: "numeric", year: "numeric" });
    let body;
    if (tg.custom && tg.en < today) body = '<strong class="hb-count-now">' + esc(t("home.count.passed")) + "</strong>";
    else if (tg.s <= today) body = '<strong class="hb-count-now">' + esc(t(tg.custom ? "home.count.today" : "home.count.now")) + "</strong>";
    else {
      const mins = (tg.s - today) * 1440 - c.min; // until 12:00 AM SJN time on the first day
      const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
      const unit = (n, k) => '<span class="hb-cu"><b>' + n + "</b><small>" + esc(t(k)) + "</small></span>";
      body = '<span class="hb-count-n" aria-label="' + esc(t("home.count.aria", { d, h, m })) + '">' + unit(d, "home.count.days") + unit(h, "home.count.hours") + unit(m, "home.count.min") + "</span>";
    }
    box.innerHTML = '<span class="hb-count-ev">' + esc(tg.title) + '</span><span class="hb-count-when">' + esc(when) + "</span>" + body;
  }

  /* ---------- Countdown picker ---------- */
  function pickerHtml() {
    const { t, L, esc, icon } = api;
    const ch = readChoice(), list = upcoming();
    const sel = (on) => ' aria-pressed="' + on + '"';
    const opt = (x) => '<button type="button" class="cd-opt" data-ev="' + x.e.id + '"' + sel(ch.type === "ev" && ch.id === x.e.id) + ">" +
      '<span class="cd-opt-t">' + esc(L(x.e.title)) + '</span><span class="cd-opt-d">' + esc(fmtDay(x.s, { month: "short", day: "numeric", year: "numeric" })) + "</span></button>";
    const rec = RECOMMENDED.map((id) => list.find((x) => x.e.id === id)).filter(Boolean).sort((a, b) => a.s - b.s);
    const recIds = new Set(rec.map((x) => x.e.id));
    const rest = list.filter((x) => !recIds.has(x.e.id));
    return '<div class="cd-head"><h2 id="cd-title">' + icon("hourglass") + esc(t("home.count.pickTitle")) + "</h2>" +
        '<button type="button" class="cd-close" data-cd-close aria-label="' + esc(t("home.count.close")) + '">' + icon("x") + "</button></div>" +
      '<div class="cd-body">' +
        '<button type="button" class="cd-opt cd-auto" data-auto' + sel(ch.type === "auto") + '><span class="cd-opt-t">' + esc(t("home.count.auto")) + '</span><span class="cd-opt-d">' + esc(t("home.count.autoSub")) + "</span></button>" +
        '<h3 class="cd-h">' + icon("calendar-event") + esc(t("home.count.anyDay")) + "</h3>" +
        '<div id="cd-cal"></div>' +
        (rec.length ? '<h3 class="cd-h">' + icon("award") + esc(t("home.count.rec")) + '</h3><div class="cd-grid">' + rec.map(opt).join("") + "</div>" : "") +
        (rest.length ? '<details class="cd-all"><summary>' + icon("calendar-event") + esc(t("home.count.all")) + " (" + rest.length + ")</summary>" +
          '<div class="cd-grid">' + rest.map(opt).join("") + "</div></details>" : "") +
        '<p class="cd-note">' + esc(t("home.count.saved")) + "</p>" +
      "</div>";
  }
  const isoToday = () => { const c = sjnClock(); return c.y + "-" + String(c.mo).padStart(2, "0") + "-" + String(c.d).padStart(2, "0"); };
  function dayInfo(day, evs, fmt) {
    const { t, L, esc, icon } = api, ch = readChoice();
    const list = evs.map((e) => '<button type="button" class="cd-opt" data-ev="' + e.id + '" aria-pressed="' + (ch.type === "ev" && ch.id === e.id) + '">' +
      '<span class="cd-opt-t">' + esc(L(e.title)) + '</span><span class="cd-opt-d">' + esc(t("home.count.followEv")) + "</span></button>").join("");
    return '<p class="cal-day-h">' + esc(fmt(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })) + "</p>" +
      (list ? '<div class="cd-grid">' + list + "</div>" : "") +
      '<form class="cd-custom" id="cd-custom" novalidate><input type="hidden" id="cd-date" value="' + day + '">' +
        '<label for="cd-name">' + esc(t("home.count.nameLabel")) + '</label><input type="text" id="cd-name" maxlength="40" autocomplete="off" placeholder="' + esc(t("home.count.namePh")) + '" value="' + (ch.type === "custom" && ch.date === day ? esc(ch.name) : "") + '">' +
        '<p class="cd-err" id="cd-err" role="alert"></p>' +
        '<button type="submit" class="btn btn-solid">' + icon("check") + esc(t("home.count.useDay")) + "</button></form>";
  }
  function mountCal(dlg) {
    const host = dlg.querySelector("#cd-cal");
    if (!host || !window.CG.calendar) return;
    const ch = readChoice();
    window.CG.calendar(host, {
      events: DATES.events, noSchool: DATES.noSchool, today: isoToday(), minDay: isoToday(), idPrefix: "cd-cal", maxYM: "2027-08",
      selected: ch.type === "custom" ? ch.date : null, dayInfo, hint: api.t("home.count.calHint")
    });
  }
  function wirePicker(root) {
    const dlg = root.querySelector("#home-count-dlg"), btn = root.querySelector("#home-count-edit");
    if (!dlg || !btn) return;
    // Older browsers (e.g. old iPhones) have no <dialog>: show it as a plain overlay instead.
    if (typeof dlg.showModal !== "function") {
      dlg.classList.add("cd-fallback");
      dlg.showModal = () => { dlg.setAttribute("open", ""); document.body.classList.add("cd-lock"); };
      dlg.close = () => { dlg.removeAttribute("open"); document.body.classList.remove("cd-lock"); };
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && dlg.hasAttribute("open")) dlg.close(); });
    }
    const done = (choice, msg) => {
      api.store.set(COUNT_KEY, choice);
      dlg.close();
      paintCount(root);
      btn.focus();
      const live = root.querySelector("#home-count-live");
      if (live) live.textContent = msg;
    };
    btn.addEventListener("click", () => { dlg.innerHTML = pickerHtml(); mountCal(dlg); dlg.showModal(); const f = dlg.querySelector('[aria-pressed="true"]') || dlg.querySelector(".cd-opt"); if (f) f.focus(); });
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) return dlg.close(); // click on the backdrop
      const b = e.target.closest("button");
      if (!b) return;
      if ("cdClose" in b.dataset) return dlg.close();
      if ("auto" in b.dataset) return done({ type: "auto" }, api.t("home.count.setAuto"));
      if (b.dataset.ev) {
        const ev = DATES.events.find((x) => x.id === b.dataset.ev);
        return done({ type: "ev", id: b.dataset.ev }, api.t("home.count.set", { x: api.L(ev.title) }));
      }
    });
    dlg.addEventListener("submit", (e) => {
      e.preventDefault();
      const date = dlg.querySelector("#cd-date").value, name = dlg.querySelector("#cd-name").value.trim().slice(0, 40);
      const c = sjnClock();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { dlg.querySelector("#cd-err").textContent = api.t("home.count.errDate"); return dlg.querySelector("#cd-date").focus(); }
      if (num(date) < dayNum(c.y, c.mo, c.d)) { dlg.querySelector("#cd-err").textContent = api.t("home.count.errPast"); return dlg.querySelector("#cd-date").focus(); }
      done({ type: "custom", date, name }, api.t("home.count.set", { x: name || api.t("home.count.myDay") }));
    });
  }

  renderers.home.after = async function (root) {
    try {
      [SCHED, DATES] = await Promise.all([api.loadJSON("data/schedule.json"), api.loadJSON("data/dates.json")]);
    } catch (e) { return; }
    wirePicker(root);
    const tick = () => { if (document.hidden) return; paintNow(root); paintCount(root); };
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 20000);
    if (!root.dataset.nowWired) { root.dataset.nowWired = "1"; document.addEventListener("visibilitychange", tick); }
  };
})();
