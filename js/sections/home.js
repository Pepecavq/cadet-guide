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
        '<a class="hb-count" id="home-count" href="#dates"><span class="hb-k">' + icon("hourglass") + esc(t("home.count.title")) + '</span><span class="hb-count-body"></span></a>' +
        quick.map((q) =>
          '<a class="hb-tile hb-' + q.v + '" href="' + q.href + '"><strong>' + esc(t(q.title)) + "</strong><span>" + esc(t(q.sub)) + "</span>" +
          icon("arrow-up-right", "hb-arrow") + "</a>").join("") +
        stats.map((s) => '<div class="hb-stat"><span class="hb-stat-n">' + s.n + "</span><span>" + esc(t(s.k)) + "</span></div>").join("") +
      "</div>" +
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
  function paintCount(root) {
    const box = root.querySelector("#home-count .hb-count-body");
    if (!box || !DATES) return;
    const { t, L, esc } = api, c = sjnClock();
    const dayNum = (y, m, d) => Date.UTC(y, m - 1, d) / 86400000;
    const today = dayNum(c.y, c.mo, c.d);
    const num = (s) => { const [y, m, d] = s.split("-").map(Number); return dayNum(y, m, d); };
    const ev = DATES.events.filter((e) => e.start).map((e) => ({ e, s: num(e.start), en: num(e.end || e.start) }))
      .filter((x) => x.en >= today).sort((a, b) => a.s - b.s)[0];
    const link = root.querySelector("#home-count");
    if (!ev) { box.innerHTML = '<span class="hb-count-none">' + esc(t("dates.noNext")) + "</span>"; return; }
    link.setAttribute("href", "#dates/" + ev.e.id);
    const loc = api.lang === "es" ? "es-MX" : "en-US";
    let when = new Intl.DateTimeFormat(loc, { timeZone: "UTC", weekday: "short", month: "long", day: "numeric", year: "numeric" }).format(new Date(ev.s * 86400000));
    when = when.charAt(0).toUpperCase() + when.slice(1);
    let body;
    if (ev.s <= today) body = '<strong class="hb-count-now">' + esc(t("home.count.now")) + "</strong>";
    else {
      const mins = (ev.s - today) * 1440 - c.min; // until 12:00 AM SJN time on the first day
      const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
      const unit = (n, k) => '<span class="hb-cu"><b>' + n + "</b><small>" + esc(t(k)) + "</small></span>";
      body = '<span class="hb-count-n" aria-label="' + esc(t("home.count.aria", { d, h, m })) + '">' + unit(d, "home.count.days") + unit(h, "home.count.hours") + unit(m, "home.count.min") + "</span>";
    }
    box.innerHTML = '<span class="hb-count-ev">' + esc(L(ev.e.title)) + '</span><span class="hb-count-when">' + esc(when) + "</span>" + body;
  }

  renderers.home.after = async function (root) {
    try {
      [SCHED, DATES] = await Promise.all([api.loadJSON("data/schedule.json"), api.loadJSON("data/dates.json")]);
    } catch (e) { return; }
    const tick = () => { if (document.hidden) return; paintNow(root); paintCount(root); };
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 20000);
    if (!root.dataset.nowWired) { root.dataset.nowWired = "1"; document.addEventListener("visibilitychange", tick); }
  };
})();
